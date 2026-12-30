// Saving: the game saves itself every few seconds, whenever a scene ends and when you leave to the title screen
// or close the tab. Leaving in the middle of a scene keeps everything you had earned by then, and puts you back
// where you stood when the scene began.
const Save = (() => {
  const KEY = 'logicquest.save';
  const VERSION = 1;
  let timer = 0, flash = 0;

  function canSave() { return Game.isActive() && Game.flags.introDone && !Cutscene.isActive(); }

  function write() { return canSave() && store(Game.p); }

  // you're leaving, maybe in the middle of a scene (the opening has nothing to keep yet)
  function keep() {
    if (!Cutscene.isActive()) return write();
    if (!Game.isActive() || !Game.flags.introDone) return false;
    Problems.settle();
    return store(Cutscene.startedAt());
  }

  function store(at) {
    const F = Game.flags, foe = F.foe || (F.fought ? 1 : 0);          // once the fight has begun, Puff is on the beach
    const data = {
      v: VERSION, isle: World.ISLE, place: World.place,
      x: Math.round(at.x), y: Math.round(at.y),
      flags: { scroll: F.scroll, menuUnlocked: F.menuUnlocked || !!Game.progress.solved.shells, introDone: true, boatShown: foe === 2, foe, fought: F.fought, starBack: F.starBack, bitten: F.bitten, landed: F.landed },
      solved: Game.progress.solved, entries: Game.progress.entries, items: Game.progress.items,
      money: Game.progress.money, best: Game.progress.best, notes: Game.progress.notes, seen: Game.progress.seen, nut: Game.progress.nut,
    };
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { return false; }
    flash = 1.6;
    return true;
  }

  function read() {
    try {
      const d = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (!d || d.v !== VERSION || typeof d.x !== 'number' || typeof d.y !== 'number' || !d.flags) return null;
      return d;
    } catch (e) { return null; }
  }

  const has = () => !!read();
  function clear() { try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } }

  // called every frame by the main loop
  function tick(dt, wasInScene) {
    flash = Math.max(0, flash - dt);
    if (!Game.isActive()) { timer = 0; return; }
    timer += dt;
    if (timer >= 5 || (wasInScene && !Cutscene.isActive())) { timer = 0; write(); }
  }

  function draw(g) {
    if (flash <= 0 || Cutscene.isActive() || Options.isOpen()) return;        // it would sit on the edge of the box or panel down there
    g.globalAlpha = Math.min(1, flash * 2);
    PixelFont.draw(g, 'Saved', 316, 171, { align: 'right', color: '#ffffff', shadow: '#0a0e26', so: 1, scale: 0.75 });
    g.globalAlpha = 1;
  }

  addEventListener('beforeunload', keep);
  document.addEventListener('visibilitychange', () => { if (document.hidden) keep(); });

  return { write, keep, read, has, clear, tick, draw };
})();
