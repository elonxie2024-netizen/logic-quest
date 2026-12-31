// Runs a scripted scene. A script is a generator function: each `yield` hands over a step
// (say, choose, walk, wait, fade...) and the scene continues when that step finishes.
const Cutscene = (() => {
  let gen = null, task = null, active = false, fade = 0, hints = 1;
  let def = null, scene = null, overlay = null;

  // ---- steps a script can yield ----
  const D = {
    say: (n, who, face, text) => ({
      init() { Dialogue.say({ n, who, face, text }); },
      update() { return Dialogue.consumed(); },
    }),
    stage: (n, face, text) => ({
      init() { Dialogue.say({ n, stage: true, face, text }); },
      update() { return Dialogue.consumed(); },
    }),
    choose: (options, prompt) => ({
      result: -1,
      init() { Dialogue.choose(options, prompt); },
      update() {
        const p = Dialogue.picked();
        if (p < 0) return false;
        this.result = p;
        return true;
      },
    }),
    wait: (s) => ({ t: 0, update(dt) { this.t += dt; return this.t >= s; } }),
    fade: (to, s) => ({
      t: 0, from: 0,
      init() { this.from = fade; },
      update(dt) { this.t += dt; const k = Math.min(1, this.t / s); fade = this.from + (to - this.from) * k; return k >= 1; },
    }),
    walk: (id, x, y, speed) => ({ update(dt) { return Game.moveActor(id, x, y, speed, dt); } }),
    hide: () => ({ update() { Dialogue.hide(); return true; } }),
    overlay: (fn) => ({ update() { overlay = fn; return true; } }),
    sayPassive: (n, who, face, text) => ({ update() { Dialogue.say({ n, who, face, text, passive: true }); return true; } }),
    waitOptions: () => ({ update() { return Options.isOpen(); } }),
    guide: () => ({ init() { Guide.start(); }, update(dt) { return Guide.update(dt); } }),
    itemGet: (item) => ({
      init() { ItemGet.start(item); overlay = ItemGet.draw; },
      update(dt) { return ItemGet.update(dt); },
    }),
    ask: (prompt) => ({
      result: null,
      init() { Dialogue.ask(prompt); },
      update() { const a = Dialogue.takeAnswer(); if (a === null) return false; this.result = a; return true; },
    }),
    quiz: (prompt, options) => ({
      result: null,
      init() { Dialogue.quiz(prompt, options); },
      update() { const a = Dialogue.takeAnswer(); if (a === null) return false; this.result = a; return true; },
    }),
    call: (fn) => ({ update() { fn(); return true; } }),
    // instant, non-yielding helpers
    setFade(v) { fade = v; },
    setHints(v) { hints = v; },                          // the Esc hint and the menu button go dark with the picture (Esc still works)
    setPose: (p) => Game.setPose(p),
    showActor: (id, x, y, dir) => Game.showActor(id, x, y, dir),
    faceActor: (id, dir) => Game.faceActor(id, dir),
    facePlayer: (dir) => Game.facePlayer(dir),
  };

  function sceneInfo() {
    const px = Game.p.x, py = Game.p.y;
    let from = null;
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [-1, -1], [1, -1]]) {
      const L = Math.hypot(dx, dy);
      let ok = true;
      for (let d = 20; d <= 96; d += 4) if (!Game.canStandAt(px + dx / L * d, py + dy / L * d)) { ok = false; break; }
      if (ok) { from = { x: px + dx / L * 96, y: py + dy / L * 96, ux: dx / L, uy: dy / L }; break; }
    }
    if (!from) from = { x: px + 50, y: py - 40, ux: 0.78, uy: -0.62 };
    const meet = Game.findStand(px + from.ux * 26, py + from.uy * 26);
    const shore = Game.xHome();
    return { player: { x: px, y: py }, from, meet, shore };
  }

  function step(v) {
    const r = gen.next(v);
    if (r.done) { finish(); return; }
    task = r.value;
    if (task.init) task.init();
  }

  // take the scene's things off the screen
  function clear() {
    gen = null; task = null; fade = 0; hints = 1; overlay = null; ItemGet.cancel(); Guide.reset();
    Dialogue.hide();
    Game.setPose(null); Game.watch(null);
    if (Game.actors.x) Game.actors.x.paper = false;      // in case the scene was skipped while he held the page
  }

  function finish() {
    active = false; clear();
    if (def && def.finalState) def.finalState(scene, Game);
    const at = Game.findStand(Game.p.x, Game.p.y);       // a scene walks you through things; never leave you stuck inside one
    Game.p.x = at.x; Game.p.y = at.y;
  }

  return {
    D,
    play(d) {
      if (Game.flags.introDone) Dialogue.speaker(World.place === 'island' ? 'X' : '', 'normal');   // or a choice without a line would keep the last speaker's picture
      def = d; scene = sceneInfo(); active = true; fade = 0; hints = 1;
      gen = def.run(D, scene);
      task = null;
      step();
    },
    update(dt) {
      if (!active) return;
      Dialogue.update(dt);
      if (task && task.update(dt)) { const r = task.result; task = null; step(r); }
    },
    // a scene with a question in it (skipTo) goes on from the question; any other ends here
    skip() {
      if (!active) return;
      const rest = def.skipTo && def.skipTo();
      if (!rest) { finish(); return; }
      clear(); Dialogue.speaker(World.place === 'island' ? 'X' : '', 'normal');
      gen = rest(D, scene); step();
    },
    leaving: () => active && !!def.leaving && def.leaving(),   // a question is waiting, so there's nothing to skip: getting out means leaving it
    stop() { active = false; gen = null; task = null; fade = 0; hints = 1; overlay = null; ItemGet.cancel(); Guide.reset(); Dialogue.hide(); Game.watch(null); },
    isActive: () => active,
    hints: () => (active ? hints : 1),
    startedAt: () => scene.player,                       // where you stood when the scene began
    draw(g, t) {
      if (fade > 0) { g.fillStyle = 'rgba(0,0,0,' + fade.toFixed(3) + ')'; g.fillRect(0, 0, 320, 180); }
      if (!active) return;
      if (overlay) { overlay(g, t); Problems.cheer(g); }
      Dialogue.draw(g, t);
      if (Options.isOpen() || hints <= 0) return;        // the menu has its own hints
      g.globalAlpha = hints;
      PixelFont.draw(g, Encounter.fighting() || Bag.lifting() ? 'Esc: options' : Cutscene.leaving() ? 'Esc: options / leave' : 'Esc: options / skip', 317, 4, { align: 'right', color: '#ffffff', outline: '#0a0e26' });
      g.globalAlpha = 1;
    },
  };
})();
