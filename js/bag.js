// Bag: what you can do with the things you carry. Click one in the inventory (or pick it with the arrows and press Enter).
//  - the menus and your own thoughts happen inside the inventory screen: Options hands keys and clicks here first
//  - throwing, the practical joke and the weightlifting are scenes in the world
// Your own thoughts use the bar at the top without X's picture. Line numbers are 350 and up, choices have none.
// Kept in the save: flags.starBack (the starfish is back in the pool), flags.bitten (teeth marks), progress.nut (where the
// coconut you threw is lying, or null).
const Bag = (() => {
  const LUCK = 0.05;                                       // how often a thrown coconut finds Puff
  const LEAVE = { label: 'Leave', do: () => shut() };
  const F = () => Game.flags, P = () => Game.progress;
  const away = () => World.place !== 'island';                // the pool and Puff are only on the island
  const has = (id) => P().items.includes(id);
  const lose = (id) => { P().items = P().items.filter((i) => i !== id); };

  // ---- the menus ----
  const MENUS = {
    starfish: () => [LEAVE,
      { label: 'Throw away', do: () => (away() ? think(451, PORT_LINES[451]) : leaveFor(throwStar())) },
      { label: 'Use', do: () => think(350, "Use for what? A true philosopher's dilemma: What could you use a starfish for?") },
      { label: 'Eat', do: () => ask(351, 'It looks unappetizing. Eat anyway?', [
        { label: 'On second thought...', do: () => shut() },
        { label: 'Yum!', do: () => think(352, "It's too weird and bumpy. You put it back.") }]) }],
    coconut: () => [LEAVE,
      { label: 'Throw away', do: () => leaveFor(throwNut()) },
      { label: 'Use', do: () => ask(353, 'Use for what?', [
        { label: 'Practical joke', do: joke },
        { label: 'Food', do: eatNut },
        { label: 'Lifting weights', do: () => leaveFor(lift()) },
        { label: "I don't want to use this coconut anymore", do: () => shut() }]) },
      { label: 'Eat', do: eatNut }],
  };
  function eatNut() {
    ask(354, 'It looks hairy and feels hard. Eat anyway?', [
      { label: 'No pain no gain', do: () => { F().bitten = true; Sound.crunch(); think(355, 'Ow!'); } },
      { label: 'On second thought...', do: () => shut() }]);
  }
  function joke() {
    if (away()) think(452, PORT_LINES[452]);
    else if (!F().foe) think(356, "X wouldn't find it funny. There's nobody else around to joke with.");
    else if (F().foe === 1) think(357, "Not while he's in front of the boat.");
    else leaveFor(bonk());
  }

  // m: the open menu or thought. id: whose; list: the choices (none for a plain thought); text: your thought, if any
  let m = null, sel = 0, rects = [];
  function shut() { m = null; }
  function open(id) {
    // looking is always fine; doing something isn't while a scene or a fight is going on
    if (!MENUS[id] || Cutscene.isActive() || Options.isGuided()) { Sound.deny(); return false; }
    Sound.select();
    m = { id, list: MENUS[id]() }; sel = 0; rects = [];
    return true;
  }
  const say = (o) => { m = Object.assign({ id: m.id, shown: 0, last: null }, o); sel = 0; rects = []; };
  const think = (n, text) => say({ n, text: Dialogue.plain(text) });
  const ask = (n, text, list) => say({ n, text, list });
  function leaveFor(scene) { shut(); Options.close(); Cutscene.play(scene); }
  function pick(i) { const it = m.list[i]; if (it) { Sound.select(); it.do(); } }
  // on to the next thing: the rest of the sentence first, then close the thought
  function next() { if (m.shown < m.text.length) m.shown = m.text.length; else { Sound.select(); shut(); } }

  // the same kind of thought in the middle of a scene, with nothing else open: a step for cutscene.js, drawn by drawMind
  let mind = null;
  const wonder = (n, text) => ({ init() { Sound.select(); mind = { n, text: Dialogue.plain(text), shown: 0, last: null }; }, update: () => !mind });
  const wondering = () => !!mind && Cutscene.isActive() && !Options.isOpen();
  function onward() { if (mind.shown < mind.text.length) mind.shown = mind.text.length; else { Sound.select(); mind = null; } }
  function drawMind(g, t) { if (mind) { UI.frame(g, 6, 4, 308, 34); drawThought(g, t, mind); } }

  function key(c) {
    if (!m) return false;
    if (c === 'Escape' || c === 'Backspace' || c === 'KeyX' || c === 'Tab') { Sound.back(); shut(); return true; }
    const go = c === 'Enter' || c === 'NumpadEnter' || c === 'Space' || c === 'KeyZ';
    if (!m.list) { if (go) next(); return true; }
    if (go) pick(sel);
    else if (c === 'ArrowUp' || c === 'KeyW') { sel = (sel + m.list.length - 1) % m.list.length; Sound.move(); }
    else if (c === 'ArrowDown' || c === 'KeyS') { sel = (sel + 1) % m.list.length; Sound.move(); }
    return true;
  }
  const over = (p) => rects.find((r) => p.x >= r.x && p.x < r.x + r.w && p.y >= r.y - 2 && p.y < r.y + r.h + 1);
  function move(p) {
    if (!m.list) return 'pointer';
    const r = over(p);
    if (r && r.idx !== sel) { sel = r.idx; Sound.move(); }
    return r ? 'pointer' : 'default';
  }
  function down(p) {
    if (!m.list) { next(); return; }
    const r = over(p);
    if (r) { sel = r.idx; pick(r.idx); } else { Sound.back(); shut(); }
  }
  // your thought, in the bar at the top
  function drawThought(g, t, q = m) {
    if (q.last !== null) q.shown = Math.min(q.text.length, q.shown + Math.max(0, t - q.last) * 45);
    q.last = t;
    let n = Math.floor(q.shown);
    const lines = [''], sh = { color: '#ffffff', shadow: '#0a0e26', so: 0.75, scale: 0.75 };
    for (const w of q.text.split(' ')) { const l = lines.length - 1; if ((lines[l] + ' ' + w).trim().length > 62) lines.push(w); else lines[l] = (lines[l] + ' ' + w).trim(); }
    lines.forEach((ln, i) => { PixelFont.draw(g, ln.slice(0, Math.max(0, n)), 16, (lines.length > 1 ? 13 : 18) + i * 9, sh); n -= ln.length + 1; });
    if (/[?&]lines\b/.test(location.search)) PixelFont.draw(g, String(q.n), 310, 7, { align: 'right', color: '#6f7aa8' });
    if (!q.list && q.shown >= q.text.length && Math.floor(t * 2.5) % 2 === 0) { g.fillStyle = '#ffd23f'; g.fillRect(302, 30, 5, 1); g.fillRect(303, 31, 3, 1); g.fillRect(304, 32, 1, 1); }
  }
  function drawMenu(g, t) {
    rects = [];
    if (m && m.list) rects = UI.list(g, t, m.list.map((it) => ({ label: it.label, enabled: true })), sel, 48).rects;
  }

  // ---- things flying through the world ----
  // fly: what's in the air, in your hand or lying there as a gift ({ x, y, up, spin, id, still, inHand }); bits: little splashes and stars
  // hand: where your raised hand is, from your feet ({ x, up, lean: [x, y], bow }), or null when your arms hang down
  let fly = null, bits = [], held = false, hand = null;
  const small = {};
  function picture(id) {
    if (id === 'starfish') return Content.starfish(5);
    if (!F().bitten) return Content.coconut(3);
    if (!small.bitten) {                                   // a pale bite out of the top right, two teeth wide
      const c = small.bitten = document.createElement('canvas'), n = Content.coconut(3); c.width = n.width; c.height = n.height;
      const g = c.getContext('2d'); g.drawImage(n, 0, 0);
      g.fillStyle = '#f6e6c4'; g.fillRect(5, 2, 2, 2); g.fillRect(4, 1, 1, 1); g.fillRect(7, 4, 1, 1);
      g.fillStyle = '#3a220d'; g.fillRect(6, 1, 1, 1); g.fillRect(7, 3, 1, 1); g.fillRect(4, 3, 1, 1); g.fillRect(5, 4, 1, 1);
    }
    return small.bitten;
  }
  const ease = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
  const AHEAD = [[0, 1], [-1, 0], [1, 0], [0, -1]];        // by p.dir
  function burst(x, y, up, col, n, force) {
    for (let i = 0; i < n; i++) { const a = (i + (i * 7 % 5) * 0.12) / n * Math.PI * 2, f = force * (0.75 + (i * 5 % 4) * 0.15); bits.push({ x: x + Math.cos(a) * 2, y, up, vx: Math.cos(a) * f, vu: f * (0.9 + (i % 3) * 0.35), col, t: 0 }); }
  }
  function tick(dt) {
    for (const b of bits) { b.t += dt; b.x += b.vx * dt; b.up += b.vu * dt; b.vu -= 130 * dt; }
    bits = bits.filter((b) => b.t < 0.7 && b.up > -2);
  }
  // put what you're holding where your hand is
  function carry() { const p = Game.p; if (fly && hand) { fly.x = p.x + hand.x; fly.y = p.y + 1; fly.up = hand.up; } }
  // a step for a scene: your hand moves from where it is to `to`
  const reach = (to, secs) => { let u = 0, a; return { init() { a = hand; }, update(dt) {
    u = Math.min(1, u + dt / secs); const k = ease(u), m = (p, q) => p + (q - p) * k;
    hand = { x: m(a.x, to.x), up: m(a.up, to.up), lean: k > 0.5 ? to.lean : a.lean, bow: k > 0.5 ? to.bow : a.bow };
    carry(); tick(dt);
    return u >= 1;
  } }; };
  // you hold it up, lean back, and let go
  function* windUp(D, id) {
    const p = Game.p, [vx, vy] = AHEAD[p.dir], side = vx ? -vx * 4 : 6;
    hand = { x: side, up: 9, lean: [0, 0] }; fly = { id, x: p.x, y: p.y, up: 9, spin: 0, inHand: true }; carry();
    yield reach({ x: side, up: 20, lean: [0, 0] }, 0.22);
    yield D.wait(0.3);
    yield reach({ x: side - vx * 5, up: 16 - vy * 2, lean: [-vx * 2, -vy] }, 0.24);
    yield D.wait(0.1);
    yield reach({ x: side + vx * 13, up: 17 - vy * 4, lean: [vx * 2, vy] }, 0.07);
    fly.inHand = false;
  }
  // a step for a scene: what you just let go of flies to a place and comes down there. Far away, the view goes with it.
  function toss(to, toUp) {
    const from = { x: fly.x, y: fly.y, up: fly.up }, dx = to.x - from.x, dy = to.y - from.y, dist = Math.hypot(dx, dy);
    const secs = Math.min(2.6, 0.6 + dist / 170), high = Math.min(48, 20 + dist * 0.2), far = Math.abs(dx) > 110 || Math.abs(dy) > 55;
    let u = 0;
    return {
      init() { Sound.toss(); if (far) Game.watch(fly); },
      update(dt) {
        u = Math.min(1, u + dt / secs);
        if (hand && u * secs > 0.25) hand = null;          // your arm comes down again
        fly.x = from.x + dx * u; fly.y = from.y + dy * u;
        fly.up = from.up + ((toUp || 0) - from.up) * u + Math.sin(u * Math.PI) * high; fly.spin += dt * 11;
        return u >= 1;
      },
    };
  }
  // it hits the ground at (from), hops twice and rolls on to `to`
  function tumble(to) {
    const from = { x: fly.x, y: fly.y }, HOPS = [[0.34, 11], [0.24, 5]], ROLL = 0.55, all = HOPS[0][0] + HOPS[1][0] + ROLL, way = to.x < from.x ? -1 : 1;
    let t = 0, n = 0;
    const touch = () => { Sound.thud(); burst(fly.x, fly.y, 1, World.surfaceAt(fly.x, fly.y) === 'grass' ? '#86e07a' : '#f7ecc4', 6, n ? 9 : 16); };
    return { init: touch, update(dt) {
      t = Math.min(all, t + dt); tick(dt);
      const v = t / all, k = 1 - (1 - v) * (1 - v);        // slower and slower
      fly.x = from.x + (to.x - from.x) * k; fly.y = from.y + (to.y - from.y) * k; fly.spin += way * dt * 12 * (1 - v);
      let s = t, h = 0, i = 0;
      while (i < HOPS.length && s > HOPS[i][0]) s -= HOPS[i++][0];
      if (i < HOPS.length) h = Math.sin(s / HOPS[i][0] * Math.PI) * HOPS[i][1];
      if (i > n) { n = i; if (n <= HOPS.length) touch(); }
      fly.up = h;
      return t >= all;
    } };
  }
  const linger = (s) => ({ t: 0, update(dt) { this.t += dt; tick(dt); return this.t >= s; } });
  // the view travels back to you
  const back = () => ({ at: null, update(dt) {
    if (!this.at) { const c = Game.watched(); if (!c) return true; this.at = { x: c.x, y: c.y }; this.v = Math.max(160, Math.hypot(c.x - Game.p.x, c.y - Game.p.y) / 0.8); Game.watch(this.at); }
    tick(dt);
    const dx = Game.p.x - this.at.x, dy = Game.p.y - this.at.y, d = Math.hypot(dx, dy);
    if (d <= this.v * dt) { Game.watch(null); return true; }
    this.at.x += dx / d * this.v * dt; this.at.y += dy / d * this.v * dt;
    return false;
  } });
  // nothing in the air or in your hands any more
  function clear() { fly = null; bits = []; held = false; hand = null; }
  // however one of these scenes ends
  function tidy() { clear(); L = null; Game.watch(null); Encounter.end(); Encounter.calm(); }

  // the starfish goes home. It counts as gone from the moment you decide to throw it.
  function throwStar() {
    return {
      finalState: tidy,
      run: function* (D) {
        const o = World.objects.find((q) => q.special === 'tide'), p = Game.p;
        lose('starfish'); F().starBack = true;
        D.facePlayer(Game.dirToward(p.x, p.y, o.x, o.y));
        yield* windUp(D, 'starfish');
        yield toss({ x: o.x, y: o.y - 1 });
        fly = null; Sound.plop(); burst(o.x, o.y - 1, 2, '#ffffff', 12, 34); burst(o.x, o.y - 1, 2, '#7fd8f7', 8, 20); Fx.ring(o.x, o.y - 2, 1); Fx.ring(o.x, o.y - 2, 1.5, 0.18);
        yield linger(1.1);
        yield back();
      },
    };
  }

  // ---- where things come to lie ----
  // would something this small be out of sight here, behind a trunk, a crown or a rock?
  const TALL = { palm: [21, 46], tree: [14, 34], rock: [10, 13], bush: [10, 13], pool: [14, 10], crate: [9, 20], barrel: [6, 11], sacks: [9, 12], pots: [10, 12], stall: [24, 40], bell: [10, 31] };
  const hidden = (x, y) => World.objects.some((o) => { const [w, h] = TALL[o.type] || [0, 0]; return Math.abs(o.x - x) < w + 3 && o.y >= y - 1 && o.y - y < h; });
  const clearAt = (x, y) => Game.canStandAt(x, y) && !hidden(x, y);

  // where a thrown coconut comes down: a stone's throw ahead of you, on sand if there is any, and not on top of anything
  // you'd rather press E at
  function landing() {
    const p = Game.p, d = Voyage.dock(), ahead = [Math.PI / 2, Math.PI, 0, -Math.PI / 2][p.dir], busy = World.objects.filter((o) => o.special).concat(Object.values(Game.actors), Game.xHome(), { x: d.x, y: d.shoreY }, { x: d.x - 26, y: d.shoreY - 3 });      // the last two: where the boat and Puff are, or will be
    let best = null, bs = -1e9;
    for (let r = 44; r <= 76; r += 8) for (let k = 0; k < 24; k++) {
      const off = k * Math.PI / 12, x = Math.round(p.x + Math.cos(ahead + off) * r), y = Math.round(p.y + Math.sin(ahead + off) * r * 0.8);
      if (!Game.canStandAt(x, y)) continue;
      const turn = Math.min(off, Math.PI * 2 - off), near = Math.min(...busy.map((o) => Math.hypot(o.x - x, o.y - y)));
      const s = -turn * 12 + (World.surfaceAt(x, y) === 'sand' ? 30 : 0) - (near < 42 ? 200 - near : 0) - (hidden(x, y) ? 400 : 0) + Math.random() * 8;
      if (s > bs) { bs = s; best = { x, y }; }
    }
    return best || Game.findStand(p.x, p.y);
  }
  // the last stretch before `to` it can bounce and roll along: where it first touches the ground
  function touchdown(to) {
    const p = Game.p, d = Math.hypot(to.x - p.x, to.y - p.y) || 1, vx = (to.x - p.x) / d, vy = (to.y - p.y) / d;
    let k = 0;
    while (k < Math.min(24, d - 16) && Game.canStandAt(to.x - vx * (k + 1), to.y - vy * (k + 1))) k++;
    return { x: to.x - vx * k, y: to.y - vy * k };
  }
  let luck = () => Math.random() < LUCK;
  function throwNut() {
    return {
      finalState: tidy,
      run: function* (D) {
        const p = Game.p, foe = Encounter.at(), hit = F().foe === 2 && !!foe && luck();
        lose('coconut');
        const to = hit ? { x: foe.x, y: foe.y + 1 } : landing();
        const rest = hit ? Game.findStand(foe.x - 24, foe.y - 6) : to;               // off his head and onto the sand
        P().nut = { x: Math.round(rest.x), y: Math.round(rest.y), place: World.place };
        D.facePlayer(Game.dirToward(p.x, p.y, to.x, to.y));
        yield* windUp(D, 'coconut');
        yield toss(hit ? to : touchdown(to), hit ? 8 : 0);
        if (!hit) {
          yield tumble(P().nut);
          fly = null;                                      // from here on it's the one lying there
          yield linger(0.6);
          yield back();
          return;
        }
        clonk(foe);
        yield linger(0.12);                                // right on his head
        const h = fly; let u = 0;
        yield { update(dt) { u = Math.min(1, u + dt / 0.55); tick(dt); h.x = to.x + (P().nut.x - to.x) * u; h.y = to.y + (P().nut.y - to.y) * u; h.up = 8 * (1 - u) + Math.sin(u * Math.PI) * 18; h.spin -= dt * 11; return u >= 1; } };
        fly = null; Sound.thud();
        yield* wake(D, true);
      },
    };
  }
  function clonk(foe) { Sound.bonk(); burst(foe.x, foe.y, 12, '#ffe14a', 7, 24); Encounter.hurt(); }

  // he gets up. come: you're somewhere else, so he comes to you
  function* wake(D, come) {
    const foe = Encounter.at();
    yield linger(0.6);
    yield Encounter.rise();
    yield D.say(358, 'Puff', 'mad', 'Hey! That was mean!');
    yield D.hide();
    const p = Game.p, away = Math.hypot(foe.x - p.x, foe.y - p.y) > 60;
    if (come && away) {
      const a = { x: foe.x, y: foe.y }, side = foe.x < p.x ? -20 : 20, secs = Math.min(1.8, 0.4 + Math.hypot(a.x - p.x, a.y - p.y) / 260); let u = 0;
      Game.watch(foe);
      yield { update(dt) {
        u = Math.min(1, u + dt / secs);
        foe.x = a.x + (p.x + side - a.x) * u; foe.y = a.y + (p.y - a.y) * u; foe.up = Math.abs(Math.sin(u * secs * 9)) * 10;
        return u >= 1;
      } };
      D.facePlayer(side < 0 ? 1 : 2);
      yield D.wait(0.3);
    }
    yield* Encounter.fight(D, Encounter.MAD, { mad: true, away: come && away });
  }

  // walk up to the scrap with the coconut in your hand
  function bonk() {
    return {
      finalState: tidy,
      run: function* (D) {
        const foe = Encounter.at(), p = Game.p, to = Game.findStand(foe.x - 19, foe.y - 1), way = Game.route(p, to);
        let far = 0, a = p;
        for (const q of way) { far += Math.hypot(q.x - a.x, q.y - a.y); a = q; }
        held = true;
        if (far > 170) {                                     // a long way round: you set off, and then you're nearly there
          let t = 0;
          yield { update(dt) { t += dt; D.setFade(Math.max(0, Math.min(1, (t - 0.5) / 0.4))); Game.followPlayer(way, 60, dt); return t >= 0.9; } };
          let left = 60;
          const rest = [to];
          for (let i = way.length - 2; i >= 0 && left > 0; i--) rest.unshift(way[i]), left -= Math.hypot(way[i].x - way[i + 1].x, way[i].y - way[i + 1].y);
          const s = rest.length > 1 ? rest.shift() : Game.findStand(to.x - 30, to.y - 10), n = rest[0], d = Math.hypot(n.x - s.x, n.y - s.y), k = left < 0 && d > 0 ? Math.min(1, -left / d) : 0;
          p.x = s.x + (n.x - s.x) * k; p.y = s.y + (n.y - s.y) * k;
          way.splice(0, way.length, ...rest);
          yield D.fade(0, 0.35);
        }
        yield { update: (dt) => Game.followPlayer(way, 60, dt) };
        D.facePlayer(2);
        yield D.wait(0.6);
        // up it goes, and down
        held = false; fly = { id: 'coconut', x: p.x + 1, y: p.y + 1, up: 22, spin: 0, inHand: true }; hand = { x: 1, up: 22, lean: [0, 0] };
        let u = 0;
        yield { update(dt) { u = Math.min(1, u + dt / 0.35); fly.up = 21 + u * 5; hand.up = fly.up; return u >= 1; } };
        yield D.wait(0.35);
        const x0 = fly.x; u = 0;
        yield { update(dt) { u = Math.min(1, u + dt / 0.12); fly.x = x0 + (foe.x - x0) * u; fly.up = 26 - 17 * u * u; hand = { x: Math.min(12, fly.x - p.x), up: Math.max(14, fly.up), lean: [2, 0] }; return u >= 1; } };
        clonk(foe);
        yield linger(0.25);
        fly = null; hand = null;
        yield* wake(D, false);
      },
    };
  }

  // ---- picking things up off the ground ----
  const here = () => { const n = P().nut; return n && (n.place || 'island') === World.place ? n : null; };      // it stays in the place where you threw it
  const nutAt = (p) => { const n = here(); return n ? Math.hypot(n.x - p.x, n.y - p.y) : 1e9; };
  // where to stand so that your hand can get to something: beside it, or just off its corner when it's above or below you
  function beside(it, from) {
    const dx = it.x - from.x, dy = it.y - from.y;
    if (Math.abs(dx) >= Math.abs(dy)) return { x: it.x - (dx < 0 ? -11 : 11), y: it.y - Math.max(-3, Math.min(3, dy)), dir: dx < 0 ? 1 : 2 };
    return { x: it.x - 7, y: it.y - (dy < 0 ? -6 : 5), dir: dy < 0 ? 3 : 0 };
  }
  const beat = (s) => Math.floor(s * 20) / 20;              // your arm moves in steps
  // bend down until your hand is on it, take it, hold it up to look at. keep: and stay like that (the item box is next); otherwise it goes into the menu
  function* scoop(D, keep) {
    const p = Game.p, stay = fly;
    fly = null;
    yield D.call(() => { fly = stay; });
    const at = beside(stay, p), way = Math.hypot(at.x - p.x, at.y - p.y);
    if (way > 1.5 && way < 16 && walkable(p, at, 0) && Game.canStandAt(at.x, at.y)) yield { t: 0, update(dt) { this.t += dt; const there = Game.followPlayer([at], 75, dt); p.dir = at.dir; return there || this.t > 0.4; } };      // half a step
    D.facePlayer(at.dir);
    const dx = fly.x - p.x, dy = fly.y - p.y, [vx] = AHEAD[p.dir], side = vx * 7 || 6, rest = vx * 3 || 6;      // held up in front of you, so it never passes over your face
    const down = { x: Math.max(-11, Math.min(11, dx)), up: Math.max(-3, Math.min(9, 3 - dy)), lean: [Math.sign(vx), 0], bow: true };
    hand = { x: rest, up: 8, lean: [0, 0] };
    yield { t: 0, update(dt) { this.t += dt; const k = ease(beat(this.t) / 0.2); hand = { x: rest + (down.x - rest) * k, up: 8 + (down.up - 8) * k, lean: k > 0.5 ? down.lean : [0, 0], bow: k > 0.3 }; return this.t >= 0.25; } };
    yield D.wait(0.1);
    Sound.select();
    const a = { x: fly.x, y: fly.y, up: fly.up };
    fly.inHand = true;
    yield { t: 0, update(dt) {                             // up it comes, from where it lay to over your head: a little too far, and back
      this.t += dt; const s = beat(this.t), k = ease(s / 0.25), high = s >= 0.25 && s < 0.35 ? 2 : 0;
      hand = { x: down.x + (side - down.x) * k, up: down.up + (20 - down.up) * k + high, lean: [0, 0], bow: k < 0.4 };
      fly.x = a.x + (p.x + hand.x - a.x) * k; fly.y = Math.max(p.y + 1, a.y + (p.y + 1 - a.y) * k); fly.up = a.up + (hand.up - a.up) * k + (fly.y - a.y) * (1 - k);
      return this.t >= 0.4;
    } };
    yield D.wait(0.26);
    if (keep) return;
    yield { t: 0, update(dt) { this.t += dt; hand = { x: side, up: 18, lean: [0, 0] }; carry(); return this.t >= 0.08; } };     // a small dip, and off it goes
    const img = picture(fly.id), [sx, sy] = Game.onScreen(fly.x, fly.y);
    Stow.start(img, sx, sy - 4 - Math.round(fly.up));
    fly = null;
    yield { t: 0, update(dt) { this.t += dt; hand = this.t < 0.12 ? { x: side - 1, up: 21, lean: [0, 0] } : this.t < 0.2 ? { x: rest, up: 13, lean: [0, 0] } : null; return Stow.update(dt); } };
    hand = null;
  }
  // the box with it in is closing: it goes from there into the menu, so your hand is empty
  function handOver() { if (fly && fly.inHand) { fly = null; hand = null; } }
  // walk up to the coconut you threw and take it back. It's yours again from the moment you press E.
  function pickUp() {
    const n = P().nut;
    return {
      finalState: tidy,
      run: function* (D) {
        fly = { id: 'coconut', x: n.x, y: n.y, up: 0, spin: 0 };
        P().nut = null; if (!has('coconut')) P().items.push('coconut');
        yield* scoop(D);
      },
    };
  }

  // something you're about to be given is lying on the sand near you: you see it, walk over and pick it up.
  // fromSea: it's about to come in on a little wave, so it lies where a wave can get to it without going through you or the pool
  const walkable = (a, b, stop) => { const d = Math.hypot(b.x - a.x, b.y - a.y); for (let q = 0; q <= d - stop; q += 2) if (!Game.canStandAt(a.x + (b.x - a.x) * q / d, a.y + (b.y - a.y) * q / d)) return false; return true; };
  function layOut(id, by, fromSea) {
    const p = Game.p, X = Game.actors.x, o = World.objects.find((q) => q.special === by);
    let best = null, bs = -1e9;
    for (let r = 18; r <= 60; r += 3) for (let k = 0; k < 32; k++) {
      const x = Math.round(p.x + Math.cos(k * Math.PI / 16) * r), y = Math.round(p.y + Math.sin(k * Math.PI / 16) * r);
      if (!clearAt(x, y) || (X && Math.hypot(X.x - x, X.y - y) < 20)) continue;
      const sea = fromSea ? seaFrom(x, y, o) : null;
      const s = (World.surfaceAt(x, y) === 'sand' ? 60 : 0) - r - Math.hypot(o.x - x, o.y - y) * 0.7 - (y < p.y && Math.abs(x - p.x) < 12 ? 40 : 0) - (fromSea ? (sea ? World.distToWater(x, y) * 0.5 : 100) : 0) - (walkable(p, { x, y }, 10) ? 0 : 70);
      if (s > bs) { bs = s; best = { x, y, sea }; }
    }
    if (!best) best = Game.findStand(p.x + 14, p.y + 4);
    fly = { id, x: best.x, y: best.y, up: 0, spin: 0, sea: best.sea };
  }
  // the nearest bit of open water with a straight way to (x, y), or null
  function seaFrom(x, y, pool) {
    const p = Game.p;
    for (let r = 4; r <= 44; r += 2) for (let k = 0; k < 32; k++) {
      const vx = Math.cos(k * Math.PI / 16), vy = Math.sin(k * Math.PI / 16);
      if (!World.isWater(Math.round(x + vx * r), Math.round(y + vy * r))) continue;
      let ok = true;
      for (let q = 0; q <= r + 8 && ok; q += 2) { const ax = x + vx * q, ay = y + vy * q; ok = !(Math.abs(ax - p.x) < 12 && ay > p.y - 20 && ay < p.y + 9) && Math.hypot(ax - pool.x, (ay - pool.y) * 1.4) > 15; }
      if (ok) return { x: x + vx * (r + 8), y: y + vy * (r + 8) };
    }
    return null;
  }
  function* find(D) {
    const p = Game.p, g = fly, end = { x: g.x, y: g.y }, sea = g.sea;
    if (sea) {
      g.x = sea.x; g.y = sea.y; g.wet = true;
      let u = 0, n = 0; Sound.splash(0.7);
      yield { update(dt) {
        u = Math.min(1, u + dt / 1.2); tick(dt); const k = 1 - (1 - u) * (1 - u);
        g.x = sea.x + (end.x - sea.x) * k; g.y = sea.y + (end.y - sea.y) * k; g.foam = 1 - u; g.spin = (1 - k) * -5;
        if (u > n * 0.2) { n++; burst(g.x, g.y, 1, '#ffffff', 5, 14); if (World.isWater(Math.round(g.x), Math.round(g.y))) Fx.ring(g.x, g.y, 1); }
        return u >= 1;
      } };
      g.wet = false; g.foam = 0; g.spin = 0;
    }
    yield linger(0.9);                                     // there it is
    const b = beside(g, p), to = Game.findStand(b.x, b.y), way = Game.route(p, to);
    yield { t: 0, update(dt) { this.t += dt; return Game.followPlayer(way, 60, dt) || this.t > 4; } };
    yield D.wait(0.1);
    yield* scoop(D, true);
  }

  // ---- lifting weights ----
  // How fast you tap decides which way the coconut goes: from UP taps a second it rises, between HOLD and UP it stays
  // where it is, slower than that it sinks. CURLS times to the top and you're done.
  const CURLS = 10, HOLD = 4.75, UP = 6.6;
  let L = null;                                             // { a: how far up, 0-1; n: curls done; down: on the way back; taps; clock; over; low: sinking, 0-1 }
  let lastTap = -1e9;
  function tap() { if (L && !L.over && !Options.isOpen()) { L.taps.push(L.clock); if (!L.down) Sound.move(); } }
  // taps a second over the last second, dropping as soon as you stop
  function rate() {
    L.taps = L.taps.filter((q) => q > L.clock - 1.05);
    const k = L.taps.length;
    if (k < 3) return k;
    return 1 / Math.max((L.taps[k - 1] - L.taps[0]) / (k - 1), (L.clock - L.taps[k - 1]) * 0.7);
  }
  function lift() {
    return {
      finalState: tidy,
      run: function* (D) {
        yield D.fade(1, 0.25);
        L = { a: 0, n: 0, down: false, taps: [], clock: 0, over: 0, low: 0 };
        yield D.overlay(drawLift);
        yield D.fade(0, 0.25);
        yield { update(dt) {
          L.clock += dt;
          const was = L.a;
          const r = rate();
          if (L.over) { L.over += dt; return L.over > 2; }
          if (L.down) { L.a = Math.max(0, L.a - 1.7 * dt); if (L.a <= 0) L.down = false; }
          else {
            L.a += (r >= UP ? 0.4 + (r - UP) * 0.16 : r >= HOLD ? 0 : -0.12 * (HOLD - r) - 0.1) * dt;
            L.a = Math.max(0, L.a);
            if (L.a >= 1) { L.a = 1; L.n++; if (L.n >= CURLS) { L.over = 0.001; Sound.gold(); } else { L.down = true; Sound.select(); } }
          }
          L.low = Math.max(0, Math.min(1, L.low + (L.a < was ? 7 : -7) * dt));   // on the way down the muscles let go a little
          return false;
        } };
        yield D.fade(1, 0.25);
        L = null;
        yield D.overlay(null);
        yield D.fade(0, 0.25);
      },
    };
  }
  // a limb: a thick line with round ends, dark edge first
  function limb(g, pts, col, light) {
    for (const pass of [0, 1, 2]) for (const [x0, y0, r0, x1, y1, r1] of pts) {
      const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 2));
      for (let i = 0; i <= n; i++) {
        const u = i / n, x = x0 + (x1 - x0) * u - (pass === 2 ? 3 : 0), y = y0 + (y1 - y0) * u - (pass === 2 ? 3 : 0), r = (r0 + (r1 - r0) * u) * (pass === 2 ? 0.45 : 1) + (pass ? 0 : 2);
        g.fillStyle = pass === 0 ? '#2a1708' : pass === 1 ? col : light;
        for (let j = -Math.floor(r / 2); j <= r / 2; j++) { const w = Math.round(Math.sqrt(Math.max(0, r * r - j * j * 4)) / 2) * 2; g.fillRect(Math.round(x / 2) * 2 - w, Math.round(y / 2) * 2 + j * 2, w * 2, 2); }
      }
    }
  }
  // Your bent arm, on a grid of 2-pixel squares, from the shoulder S to the elbow E to the hand H. Everything about the
  // muscles comes from how far the elbow is bent (in 8 steps): the biceps gets shorter and taller and moves up the arm,
  // keeping its size; the triceps underneath goes from long and firm to slack; the forearm fills out next to the elbow.
  const STAGES = 8, BENT = 1.4;                             // BENT: the angle at the top of a curl
  const SKIN = '#f5c9a0', LIT = '#ffe0c2', SHADE = '#d99f74', EDGE = '#2a1708';
  const hump = (s, mid, half) => { const d = (s - mid) / half; return Math.abs(d) < 1 ? (1 - d * d) * (1 - d * d * 0.35) : 0; };
  function muscles(S, E, H, low, extra) {
    const bend = Math.atan2(E[1] - S[1], E[0] - S[0]) - Math.atan2(H[1] - E[1], H[0] - E[0]);
    const k = Math.round(Math.max(0, Math.min(1, bend / BENT)) * (1 - 0.16 * low) * STAGES) / STAGES;
    const tall = 4.6 + 10.7 * k, half = 6.2 / (tall + 9.5);   // taller means shorter, so there's always as much of it; half: half its length, as a share of the upper arm
    return { bend, k, half, mid: 0.66 - 0.1 * k, tall: tall + extra };
  }
  function arm(g, S, E, H, low, extra) {
    const m = muscles(S, E, H, low, extra), k = m.k, late = Math.max(0, k - 0.5) * 2;
    const ux = E[0] - S[0], uy = E[1] - S[1], ul = Math.hypot(ux, uy), fx = H[0] - E[0], fy = H[1] - E[1], fl = Math.hypot(fx, fy);
    const top = (s) => 18 - s * (6 + 2 * k) + m.tall * hump(s, m.mid, m.half);
    const under = (s) => 18 - s * 6.5 + (2 + 3 * k) * hump(s, 0.5 + 0.06 * k, 0.46 - 0.12 * k);
    const inner = (s) => 12 - s * 4 + (2 + 3.5 * late) * hump(s, 0.27, 0.36);
    const outer = (s) => 12 - s * 4 + (2.5 + 1.5 * late) * hump(s, 0.25, 0.4);
    const x0 = 40, y0 = 20, W = 100, h = 76, cells = new Uint8Array(W * h);
    for (let j = 1; j < h - 1; j++) for (let i = 1; i < W - 1; i++) {
      const x = x0 + i * 2 + 1, y = y0 + j * 2 + 1; let c = 0;
      const ax = x - S[0], ay = y - S[1], s = (ax * ux + ay * uy) / ul / ul, d = (ay * ux - ax * uy) / ul;     // d: below the bone
      if (s >= 0 && s <= 1 && (d < 0 ? -d <= top(s) : d <= under(s))) {
        c = 1;
        if (d < 0 && -d > top(s) - 9 - k * 2 && -d < top(s) - 3 && s < m.mid + m.half * 0.55) c = 2;
        const q = (s - m.mid) / m.half, line = 1 - k * 3 + q * q * 9;      // the lower edge of the biceps, once it stands out
        if (k > 0.3 && q > -0.6 && q < 0.95 && Math.abs(-d - line) < 1.1) c = 3;
        if (d > under(s) - 3) c = 3;
      }
      const bx = x - E[0], by = y - E[1], u = (bx * fx + by * fy) / fl / fl, e = (by * fx - bx * fy) / fl;
      const r = Math.hypot(bx, by);
      if (r <= 12 && !c) c = by > 7 ? 3 : 1;
      if (u >= 0 && u <= 1 && (e < 0 ? -e <= inner(u) : e <= outer(u))) {
        if (c !== 3 || u > 0.15) c = e > outer(u) - 3 ? 3 : e < 0 && -e > inner(u) - 8 && -e < inner(u) - 2 && u > 0.16 ? 2 : 1;
      }
      const hr = Math.hypot(x - H[0], y - H[1]); if (hr <= 9 && !c) c = 1;
      cells[j * W + i] = c;
    }
    const COL = [null, SKIN, LIT, SHADE, EDGE];
    for (let j = 1; j < h - 1; j++) for (let i = 1; i < W - 1; i++) { const n = j * W + i; if (!cells[n] && [n - 1, n + 1, n - W, n + W].some((o) => cells[o] > 0 && cells[o] < 4)) cells[n] = 4; }
    for (let j = 0; j < h; j++) for (let i = 0; i < W;) {
      const c = cells[j * W + i]; let w = 1; while (i + w < W && cells[j * W + i + w] === c) w++;
      if (c) { g.fillStyle = COL[c]; g.fillRect(x0 + i * 2, y0 + j * 2, w * 2, 2); }
      i += w;
    }
  }
  function drawLift(g, t) {
    if (!L) return;
    g.fillStyle = '#8fd3f7'; g.fillRect(0, 0, 320, 70);
    g.fillStyle = '#b5e5fb'; g.fillRect(0, 58, 320, 12);
    ['#2f86d6', '#3a9ae0', '#46b2ea', '#5cc8f2'].forEach((c, i) => { g.fillStyle = c; g.fillRect(0, 70 + [0, 8, 20, 34][i], 320, 60); });
    g.fillStyle = 'rgba(214,240,255,0.7)';
    for (let i = 0; i < 24; i++) g.fillRect(Math.round((i * 53 + L.clock * (3 + i % 3)) % 340) - 10, 73 + (i * 11) % 44, 4 + (i % 3) * 2, 1);
    g.fillStyle = '#e8f6ff'; g.fillRect(0, 122, 320, 4);
    g.fillStyle = '#f2d78b'; g.fillRect(0, 126, 320, 54);
    g.fillStyle = '#e3c270'; for (let i = 0; i < 34; i++) g.fillRect((i * 79) % 320, 130 + (i * 37) % 48, 2 + (i % 3), 1);
    // your arm: the shoulder at the left edge, the elbow resting, the forearm swinging up with the coconut in your hand
    const r = L.over ? 0 : rate(), strain = !L.down && !L.over && r > 3 ? Math.sin(L.clock * 55) * 0.8 : 0;
    const a = (50 - L.a * 116) * Math.PI / 180, ex = 142, ey = 108 + strain, hx = ex + Math.cos(a) * 66, hy = ey + Math.sin(a) * 66 * (a > 0 ? 0.72 : 1);
    const nut = Content.sprite(F().bitten ? 'bitten' : 'coconut');
    // hanging nearly straight the elbow drops into line; working hard, or worn out by the last few, the muscle trembles by one square
    const slack = Math.max(0, 1 - L.a / 0.4), tired = L.n >= CURLS - 3 && !L.over;
    const shake = (r > UP && !L.down && !L.over && Math.floor(L.clock * 16) % 2) || (tired && Math.floor(L.clock * 9) % 2) ? 1.6 : 0;
    arm(g, [56, 91], [ex - 6 * slack, ey + 12 * slack].map((v) => Math.round(v / 2) * 2), [hx, hy], L.low, shake);
    limb(g, [[8, 90, 34, 58, 90, 26]], '#3aa0e8', '#7cc4f5');
    g.drawImage(nut, Math.round(hx - 27), Math.round(hy - 40), 56, 52);
    limb(g, [[hx - 9, hy + 5, 5, hx + 11, hy + 5, 5]], '#f5c9a0', '#ffe0c2');
    if (L.over) for (let i = 0; i < 10; i++) { const q = i / 10 * Math.PI * 2, d = 34 + L.over * 22; if (L.over < 1.4) { g.fillStyle = i % 2 ? '#ffd23f' : '#ffffff'; g.fillRect(Math.round(hx + Math.cos(q) * d), Math.round(hy - 14 + Math.sin(q) * d), 3, 3); } }
    UI.frame(g, 26, 6, 64, 22);                             // clear of the coconut at the top
    PixelFont.draw(g, L.n + '/' + CURLS, 58, 12, { align: 'center', color: L.over ? '#ffd23f' : '#ffffff', shadow: '#0a0e26', so: 1.5, scale: 1.5 });
    if (!L.over) PixelFont.draw(g, 'Tap Space or click, fast', 160, 168, { align: 'center', color: '#ffffff', shadow: '#5b3818', so: 1 });
  }

  // ---- drawing and wiring ----
  // one of your things at a spot on the ground, `up` above it, turned in eighths
  function drawThing(g, id, x, y, up, spin) {
    const img = picture(id);
    g.save(); g.translate(x, y - 4 - Math.round(up)); g.rotate(Math.round((spin || 0) / (Math.PI / 4)) * Math.PI / 4); g.drawImage(img, -Math.floor(img.width / 2), -Math.floor(img.height / 2)); g.restore();
  }
  // its shadow gets smaller and fainter the higher it is
  function drawShadow(g, x, y, up) {
    const w = up > 30 ? 2 : up > 8 ? 3 : 5;
    g.fillStyle = 'rgba(50,35,15,' + (up > 30 ? 0.3 : 0.42) + ')'; g.fillRect(x - w, y - 1, w * 2 + 1, 2); g.fillRect(x - w + 1, y - 2, w * 2 - 1, 4);
  }
  // everything here that stands or flies in the world, sorted with the rest by its feet. What's in the air goes over everything.
  function things() {
    const out = [], n = here(), OVER = 1000;
    if (n && !(fly && fly.id === 'coconut')) out.push({ type: 'react', x: n.x, y: n.y, draw(g, x, y) { drawShadow(g, x, y, 0); drawThing(g, 'coconut', x, y, 0, 0); } });
    if (held) out.push({ type: 'react', x: Game.p.x, y: Game.p.y + 1, draw(g, x, y) { drawThing(g, 'coconut', x + (AHEAD[Game.p.dir][0] ? -AHEAD[Game.p.dir][0] * 3 : 5), y, 20, 0); } });
    if (fly) {
      const f = fly, high = f.up > (f.inHand ? 11 : 3) ? OVER : 0;
      if (!f.inHand && !f.wet) out.push({ type: 'react', x: f.x, y: f.y, draw(g, x, y) { drawShadow(g, x, y, f.up); } });
      out.push({ type: 'react', x: f.x, y: f.y + 0.1 + high, draw(g, x, y) {
        y -= high;
        drawThing(g, f.id, x, y, f.up, f.spin);
        if (f.foam) { g.fillStyle = '#ffffff'; g.fillRect(x - 8, y, 17, 1); g.fillRect(x - 6, y + 1, 13, 1); g.fillStyle = '#bfe3ff'; g.fillRect(x - 5, y + 2, 11, 1); }
      } });
    }
    for (const b of bits) out.push({ type: 'react', x: b.x, y: b.y + 3, draw(g, x, y) { const s = b.t < 0.32 ? 2 : 1; g.fillStyle = b.col; g.fillRect(x, y - 3 - Math.round(b.up), s, s); } });
    return out;
  }
  // You, with one arm up. Returns false when both arms hang down, and Game draws you as usual. (x, y): the frame's top left corner.
  const armless = {};
  function body(frames, dir, f) {
    const k = dir * 4 + f;
    if (armless[k]) return armless[k];
    const c = armless[k] = document.createElement('canvas'); c.width = 16; c.height = 20;
    const g = c.getContext('2d'); g.drawImage(frames[dir][f], 0, 0);
    if (dir === 0 || dir === 3) { g.clearRect(12, 8, 4, 8); g.fillStyle = '#1a1a2e'; g.fillRect(12, 9, 1, 5); }
    else { g.fillStyle = '#3aa0e8'; g.fillRect(5, 9, 6, 4); g.fillStyle = '#2a7ac0'; g.fillRect(5, 13, 6, 1); }
    return c;
  }
  function drawPlayer(g, frames, x, y) {
    const p = Game.p, h = hand || (held ? { x: AHEAD[p.dir][0] ? -AHEAD[p.dir][0] * 3 : 5, up: 20, lean: [0, 0] } : null);
    if (!h) return false;
    const img = body(frames, p.dir, p.frame), [lx, ly] = h.lean || [0, 0], low = h.bow ? 2 : 0;
    g.drawImage(img, 0, 14, 16, 6, x, y + 14, 16, 6);                      // your feet stay where they are
    g.drawImage(img, 0, 9, 16, 6, x + lx, y + 9 + (low ? 1 : 0), 16, 6);
    g.drawImage(img, 0, 0, 16, 9, x + lx + (h.bow ? AHEAD[p.dir][0] : 0), y + ly + low, 16, 9);
    const sx = x + 8 + lx + (AHEAD[p.dir][0] ? 0 : 4), sy = y + 10 + low / 2, hx = x + 8 + h.x, hy = y + 18 - h.up + 1, n = Math.max(1, Math.round(Math.hypot(hx - sx, hy - sy)));
    for (const pass of [0, 1]) for (let i = 0; i <= n; i++) {
      const ax = Math.round(sx + (hx - sx) * i / n), ay = Math.round(sy + (hy - sy) * i / n);
      if (!pass) { g.fillStyle = '#1a1a2e'; g.fillRect(ax - 1, ay - 1, 4, 4); }
      else { g.fillStyle = i > n - 3 ? '#f5c9a0' : '#3aa0e8'; g.fillRect(ax, ay, 2, 2); }
    }
    return true;
  }

  function init() {
    // capture, here too: the key that closes the options menu isn't also a press for the thought
    addEventListener('keydown', (e) => {
      if (!wondering() || !['Enter', 'NumpadEnter', 'Space', 'KeyZ', 'KeyE'].includes(e.code)) return;
      if (!e.repeat) onward();
      e.preventDefault(); e.stopImmediatePropagation();
    }, true);
    addEventListener('keydown', (e) => {
      if (e.code !== 'Space') return;
      if (L && !Options.isOpen()) { if (!e.repeat) tap(); lastTap = performance.now(); e.preventDefault(); }
      else if (!L && performance.now() - lastTap < 700) { lastTap = performance.now(); e.preventDefault(); e.stopImmediatePropagation(); }     // still tapping after the last curl: that isn't you pressing E
    });
    // capture: before the options menu reacts, so the click that closes the menu isn't also a tap
    addEventListener('mousedown', (e) => {
      if ((!L && !mind) || !Cutscene.isActive() || Options.isOpen() || !e.target.getBoundingClientRect) return;
      const r = e.target.getBoundingClientRect();
      if (!Options.inButton({ x: (e.clientX - r.left) * 320 / r.width, y: (e.clientY - r.top) * 180 / r.height })) { if (mind) onward(); else tap(); }
    }, true);
  }

  return {
    init, open, key, move, down, shut, drawThought, wonder, drawMind, forget() { mind = null; }, drawMenu, things, drawPlayer, nutAt, pickUp, layOut, find, handOver, clear,
    isOpen: () => !!m, thinking: () => !!(m && m.text),
    lifting: () => !!L,
    // the sixth starfish: back in the pool, once it has landed
    starBack: () => !!F().starBack && !(fly && fly.id === 'starfish'),
    name: (id) => (id === 'coconut' && F().bitten ? 'Coconut with teeth marks' : Content.items[id].name),
    sprite: (id) => Content.sprite(id === 'coconut' && F().bitten ? 'bitten' : id),
    reset() { m = mind = null; clear(); L = null; },
    _test: { menu: () => m, mind: () => mind, weights: () => L, muscles, setLuck(f) { luck = f; }, throwNut, throwStar, bonk, lift, rate },
  };
})();
