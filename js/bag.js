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
  const has = (id) => P().items.includes(id);
  const lose = (id) => { P().items = P().items.filter((i) => i !== id); };

  // ---- the menus ----
  const MENUS = {
    starfish: () => [LEAVE,
      { label: 'Throw away', do: () => leaveFor(throwStar()) },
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
    if (!F().foe) think(356, "X wouldn't find it funny. There's nobody else around to joke with.");
    else if (F().foe === 1) think(357, "Not while he's in front of the boat.");
    else leaveFor(bonk());
  }

  // m: the open menu or thought. id: whose; list: the choices (none for a plain thought); text: your thought, if any
  let m = null, sel = 0, rects = [], shown = 0, last = null;
  function shut() { m = null; }
  function open(id) {
    // looking is always fine; doing something isn't while a scene or a fight is going on
    if (!MENUS[id] || Cutscene.isActive() || Options.isGuided()) { Sound.deny(); return false; }
    Sound.select();
    m = { id, list: MENUS[id]() }; sel = 0; rects = [];
    return true;
  }
  const say = (o) => { m = Object.assign({ id: m.id }, o); sel = 0; rects = []; shown = 0; last = null; };
  const think = (n, text) => say({ n, text });
  const ask = (n, text, list) => say({ n, text, list });
  function leaveFor(scene) { shut(); Options.close(); Cutscene.play(scene); }
  function pick(i) { const it = m.list[i]; if (it) { Sound.select(); it.do(); } }
  // on to the next thing: the rest of the sentence first, then close the thought
  function next() { if (shown < m.text.length) shown = m.text.length; else { Sound.select(); shut(); } }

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
  function drawThought(g, t) {
    if (last !== null) shown = Math.min(m.text.length, shown + Math.max(0, t - last) * 45);
    last = t;
    let n = Math.floor(shown);
    const lines = [''], sh = { color: '#ffffff', shadow: '#0a0e26', so: 0.75, scale: 0.75 };
    for (const w of m.text.split(' ')) { const l = lines.length - 1; if ((lines[l] + ' ' + w).trim().length > 62) lines.push(w); else lines[l] = (lines[l] + ' ' + w).trim(); }
    lines.forEach((ln, i) => { PixelFont.draw(g, ln.slice(0, Math.max(0, n)), 16, (lines.length > 1 ? 13 : 18) + i * 9, sh); n -= ln.length + 1; });
    if (/[?&]lines\b/.test(location.search)) PixelFont.draw(g, String(m.n), 310, 7, { align: 'right', color: '#6f7aa8' });
    if (!m.list && shown >= m.text.length && Math.floor(t * 2.5) % 2 === 0) { g.fillStyle = '#ffd23f'; g.fillRect(302, 30, 5, 1); g.fillRect(303, 31, 3, 1); g.fillRect(304, 32, 1, 1); }
  }
  function drawMenu(g, t) {
    rects = [];
    if (m && m.list) rects = UI.list(g, t, m.list.map((it) => ({ label: it.label, enabled: true })), sel, 48).rects;
  }

  // ---- things flying through the world ----
  // fly: what's in the air ({ x, y, up, spin, id }); bits: little splashes and stars; landed: the starfish is in the water
  let fly = null, bits = [], held = false;
  const picture = (id) => (id === 'starfish' ? Content.starfish(5) : Content.coconut(3));
  function burst(x, y, up, col, n, force) {
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; bits.push({ x: x + Math.cos(a) * 2, y, up, vx: Math.cos(a) * force, vu: force * (0.9 + (i % 3) * 0.35), col, t: 0 }); }
  }
  function tick(dt) {
    for (const b of bits) { b.t += dt; b.x += b.vx * dt; b.up += b.vu * dt; b.vu -= 130 * dt; }
    bits = bits.filter((b) => b.t < 0.7 && b.up > -2);
  }
  // a step for a scene: `id` flies from one place to another and the view goes with it
  function toss(id, from, to, topUp, toUp) {
    const dist = Math.hypot(to.x - from.x, to.y - from.y), secs = Math.min(2.2, 0.45 + dist / 230), high = topUp || Math.min(70, 16 + dist * 0.25);
    let u = 0;
    return {
      init() { fly = { id, x: from.x, y: from.y, up: 14, spin: 0 }; Game.watch(fly); Sound.toss(); },
      update(dt) {
        u = Math.min(1, u + dt / secs);
        fly.x = from.x + (to.x - from.x) * u; fly.y = from.y + (to.y - from.y) * u;
        fly.up = 14 + ((toUp || 0) - 14) * u + Math.sin(u * Math.PI) * high; fly.spin += dt * 9;
        return u >= 1;
      },
    };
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
  // however one of these scenes ends
  function tidy() { fly = null; bits = []; held = false; L = null; Game.watch(null); Encounter.end(); Encounter.calm(); }

  // the starfish goes home. It counts as gone from the moment it leaves your hand.
  function throwStar() {
    return {
      finalState: tidy,
      run: function* (D) {
        const o = World.objects.find((q) => q.special === 'tide'), p = Game.p;
        lose('starfish'); F().starBack = true;
        fly = { id: 'starfish', x: p.x, y: p.y, up: 14, spin: 0 };
        D.facePlayer(Game.dirToward(p.x, p.y, o.x, o.y));
        yield D.wait(0.25);
        yield toss('starfish', { x: p.x, y: p.y }, { x: o.x, y: o.y - 2 });
        fly = null; Sound.plop(); burst(o.x, o.y, 2, '#d6f0ff', 9, 26);
        yield linger(1);
        yield back();
      },
    };
  }

  // where a thrown coconut comes down: a stone's throw ahead of you, on sand if there is any, and not on top of anything
  // you'd rather press E at
  function landing() {
    const p = Game.p, d = Voyage.dock(), ahead = [Math.PI / 2, Math.PI, 0, -Math.PI / 2][p.dir], busy = World.objects.filter((o) => o.special).concat(Object.values(Game.actors), Game.xHome(), { x: d.x, y: d.shoreY }, { x: d.x - 26, y: d.shoreY - 3 });      // the last two: where the boat and Puff are, or will be
    let best = null, bs = -1e9;
    for (let r = 44; r <= 76; r += 8) for (let k = 0; k < 24; k++) {
      const off = k * Math.PI / 12, x = Math.round(p.x + Math.cos(ahead + off) * r), y = Math.round(p.y + Math.sin(ahead + off) * r * 0.8);
      if (!Game.canStandAt(x, y)) continue;
      const turn = Math.min(off, Math.PI * 2 - off), near = Math.min(...busy.map((o) => Math.hypot(o.x - x, o.y - y)));
      const s = -turn * 12 + (World.surfaceAt(x, y) === 'sand' ? 30 : 0) - (near < 42 ? 200 - near : 0) + Math.random() * 8;
      if (s > bs) { bs = s; best = { x, y }; }
    }
    return best || Game.findStand(p.x, p.y);
  }
  let luck = () => Math.random() < LUCK;
  function throwNut() {
    return {
      finalState: tidy,
      run: function* (D) {
        const p = Game.p, foe = Encounter.at(), hit = F().foe === 2 && !!foe && luck();
        lose('coconut');
        const from = { x: p.x, y: p.y }, to = hit ? { x: foe.x, y: foe.y + 1 } : landing();
        const rest = hit ? Game.findStand(foe.x - 22, foe.y - 14) : to;               // off his head and onto the sand
        P().nut = { x: Math.round(rest.x), y: Math.round(rest.y) };
        fly = { id: 'coconut', x: p.x, y: p.y, up: 14, spin: 0 };
        D.facePlayer(Game.dirToward(p.x, p.y, to.x, to.y));
        yield D.wait(0.25);
        yield toss('coconut', from, to, 0, hit ? 9 : 0);
        if (!hit) {
          Sound.thud(); burst(to.x, to.y, 1, '#f7ecc4', 5, 14);
          fly = null;
          yield linger(0.5);
          yield back();
          return;
        }
        clonk(foe);
        const h = fly; let u = 0;
        yield { update(dt) { u = Math.min(1, u + dt / 0.5); tick(dt); h.x = to.x + (rest.x - to.x) * u; h.y = to.y + (rest.y - to.y) * u; h.up = 9 * (1 - u) + Math.sin(u * Math.PI) * 14; return u >= 1; } };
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
        held = false; fly = { id: 'coconut', x: p.x + 3, y: p.y + 2, up: 22, spin: 0 };
        let u = 0;
        yield { update(dt) { u = Math.min(1, u + dt / 0.35); fly.up = 22 + u * 7; return u >= 1; } };
        yield D.wait(0.35);
        const x0 = fly.x; u = 0;
        yield { update(dt) { u = Math.min(1, u + dt / 0.12); fly.x = x0 + (foe.x - x0) * u; fly.up = 29 - 20 * u * u; return u >= 1; } };
        clonk(foe);
        yield linger(0.25);
        fly = null;
        yield* wake(D, false);
      },
    };
  }

  // walk up to the coconut you threw and take it back
  const nutAt = (p) => { const n = P().nut; return n ? Math.hypot(n.x - p.x, n.y - p.y) : 1e9; };
  function pickUp() { P().nut = null; if (!has('coconut')) P().items.push('coconut'); Sound.select(); }

  // ---- lifting weights ----
  // How fast you tap decides which way the coconut goes: from UP taps a second it rises, between HOLD and UP it stays
  // where it is, slower than that it sinks. CURLS times to the top and you're done.
  const CURLS = 10, HOLD = 4.75, UP = 6.6;
  let L = null;                                             // { a: how far up, 0-1; n: curls done; down: on the way back; taps; clock; over }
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
        L = { a: 0, n: 0, down: false, taps: [], clock: 0, over: 0 };
        yield D.overlay(drawLift);
        yield D.fade(0, 0.25);
        yield { update(dt) {
          L.clock += dt;
          const r = rate();
          if (L.over) { L.over += dt; return L.over > 2; }
          if (L.down) { L.a = Math.max(0, L.a - 1.7 * dt); if (L.a <= 0) L.down = false; }
          else {
            L.a += (r >= UP ? 0.4 + (r - UP) * 0.16 : r >= HOLD ? 0 : -0.12 * (HOLD - r) - 0.1) * dt;
            L.a = Math.max(0, L.a);
            if (L.a >= 1) { L.a = 1; L.n++; if (L.n >= CURLS) { L.over = 0.001; Sound.gold(); } else { L.down = true; Sound.select(); } }
          }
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
    limb(g, [[62, 90, 21, 104, 93 - L.a * 5, 19 + L.a * 7], [104, 93 - L.a * 5, 19 + L.a * 7, ex, ey, 14]], '#f5c9a0', '#ffe0c2');
    limb(g, [[ex, ey, 14, hx, hy, 9]], '#f5c9a0', '#ffe0c2');
    limb(g, [[8, 90, 34, 58, 90, 26]], '#3aa0e8', '#7cc4f5');
    g.drawImage(nut, Math.round(hx - 27), Math.round(hy - 40), 56, 52);
    limb(g, [[hx - 9, hy + 5, 5, hx + 11, hy + 5, 5]], '#f5c9a0', '#ffe0c2');
    if (L.over) for (let i = 0; i < 10; i++) { const q = i / 10 * Math.PI * 2, d = 34 + L.over * 22; if (L.over < 1.4) { g.fillStyle = i % 2 ? '#ffd23f' : '#ffffff'; g.fillRect(Math.round(hx + Math.cos(q) * d), Math.round(hy - 14 + Math.sin(q) * d), 3, 3); } }
    UI.frame(g, 128, 6, 64, 22);
    PixelFont.draw(g, L.n + '/' + CURLS, 160, 12, { align: 'center', color: L.over ? '#ffd23f' : '#ffffff', shadow: '#0a0e26', so: 1.5, scale: 1.5 });
    if (!L.over) PixelFont.draw(g, 'Tap Space or click, fast', 160, 168, { align: 'center', color: '#ffffff', shadow: '#5b3818', so: 1 });
  }

  // ---- drawing and wiring ----
  // everything here that stands or flies in the world, sorted with the rest by its feet
  function things() {
    const out = [], n = P().nut;
    if (n && !(fly && fly.id === 'coconut')) out.push({ type: 'bag', x: n.x, y: n.y, draw(g, x, y) { g.fillStyle = 'rgba(90,60,20,0.3)'; g.fillRect(x - 4, y - 1, 8, 2); g.drawImage(picture('coconut'), x - 4, y - 8); } });
    if (held) out.push({ type: 'bag', x: Game.p.x, y: Game.p.y + 1, draw(g, x, y) { g.drawImage(picture('coconut'), x - 5, y - 27); } });
    if (fly) out.push({ type: 'bag', x: fly.x, y: fly.y + 2, draw(g, x, y) {
      const img = picture(fly.id), up = Math.round(fly.up);
      g.fillStyle = 'rgba(40,40,40,0.25)'; g.fillRect(x - 3, y - 3, 6, 2);
      g.save(); g.translate(x, y - 5 - up); g.rotate(Math.round(fly.spin / (Math.PI / 4)) * Math.PI / 4); g.drawImage(img, -Math.floor(img.width / 2), -Math.floor(img.height / 2)); g.restore();
    } });
    for (const b of bits) out.push({ type: 'bag', x: b.x, y: b.y + 3, draw(g, x, y) { g.fillStyle = b.col; g.fillRect(x, y - 3 - Math.round(b.up), 2, 2); } });
    return out;
  }

  function init() {
    addEventListener('keydown', (e) => {
      if (e.code !== 'Space') return;
      if (L && !Options.isOpen()) { if (!e.repeat) tap(); lastTap = performance.now(); e.preventDefault(); }
      else if (!L && performance.now() - lastTap < 700) { lastTap = performance.now(); e.preventDefault(); e.stopImmediatePropagation(); }     // still tapping after the last curl: that isn't you pressing E
    });
    // capture: before the options menu reacts, so the click that closes the menu isn't also a tap
    addEventListener('mousedown', (e) => {
      if (!L || Options.isOpen() || !e.target.getBoundingClientRect) return;
      const r = e.target.getBoundingClientRect();
      if (!Options.inButton({ x: (e.clientX - r.left) * 320 / r.width, y: (e.clientY - r.top) * 180 / r.height })) tap();
    }, true);
  }

  return {
    init, open, key, move, down, shut, drawThought, drawMenu, things, nutAt, pickUp,
    isOpen: () => !!m, thinking: () => !!(m && m.text), current: () => m && m.id,
    can: (id) => !!MENUS[id],
    lifting: () => !!L,
    // the sixth starfish: back in the pool, once it has landed
    starBack: () => !!F().starBack && !(fly && fly.id === 'starfish'),
    name: (id) => (id === 'coconut' && F().bitten ? 'Coconut with teeth marks' : Content.items[id].name),
    sprite: (id) => Content.sprite(id === 'coconut' && F().bitten ? 'bitten' : id),
    reset() { m = null; fly = null; bits = []; held = false; L = null; },
    _test: { menu: () => m, weights: () => L, setLuck(f) { luck = f; }, throwNut, throwStar, bonk, lift, rate },
  };
})();
