// The walkable tutorial island: movement, collision, camera, and ambient animation.
const Game = (() => {
  const VW = 320, VH = 180;
  const SPEED = 60; // px per second (3.75 tiles/s): exactly one pixel per frame at 60 fps
  const WALK = 'walk'; // as a speed for moveActor, walkPlayer and the follow functions: exactly how fast you walk yourself
  const KEYMAP = {
    ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  };

  let spr = null, built = false, active = false;
  let keys = {};
  const p = { x: 0, y: 0, dir: 3, frame: 0, walk: 0, moving: false, pose: null };
  const actors = {}; // other characters in the world, e.g. X: { x, y, dir, moving, t, frame }
  const cam = { x: 0, y: 0 };
  let dust = [], prints = [], dustSide = 1, lastFrame = 0, idle = 0;      // idle: seconds you've been standing
  const progress = { solved: {}, entries: [], items: [], money: 0, best: {}, notes: {}, seen: {}, nut: null }; // what you've solved, the scroll's pages (by id) and your items (by id)
  const flags = { scroll: false, menuUnlocked: false, introDone: false, boatShown: false, foe: 0, fought: false, starBack: false, bitten: false, landed: false }; // landed: you have been to the mainland, so later trips are short. fought: a fight with Puff has begun at least once. boatShown: X has brought his boat in. menuUnlocked: Scroll, Inventory and Map stay "?" until X's tour starts
  let nearSpot = null, nearX = null, nearBoat = false, nearFoe = false, nearNut = false, wantLook = false, auto = false; // auto: a scene is walking the player
  let stepped = false;                                     // you just got off the boat at the dock: no prompts until you have walked away from it
  let tilt = 0, tiltTo = 0; // a scene can slide the view down toward the water, clear of the dialogue box
  // or down to a fixed height, even past the edge of the map (it's all water there). from, to: how far below the usual view; k: 0 to 1 on the way
  const DIP = 1.3, dip = { from: 0, to: 0, k: 1 }, dipNow = () => dip.from + (dip.to - dip.from) * dip.k * dip.k * (3 - 2 * dip.k);
  const undip = () => { dip.from = dip.to = 0; dip.k = 1; };
  const usualY = (y, off) => Math.max(0, Math.min(World.H - VH, Math.round(y) - VH / 2 + World.lift + Math.round(off)));
  let watching = null;      // a scene can have the view follow something else: anything with an x and y

  function build() {
    if (built) return;
    World.build();
    spr = Sprites.build();
    built = true;
  }

  function canStand(x, y) {
    const pts = [[-4, -4], [0, -4], [4, -4], [-4, 0], [0, 0], [4, 0]];
    for (const [ox, oy] of pts) if (!World.walk(Math.floor(x + ox), Math.floor(y + oy))) return false;
    const l = x - 4, r = x + 4, t = y - 4, b = y;
    for (const c of World.colliders) {
      if (!c.soft && r > c.x && l < c.x + c.w && b > c.y && t < c.y + c.h) return false;
    }
    return true;
  }

  // The camera sits on whole pixels, tied to the player's whole-pixel position, so the player
  // and the world always move together and nothing shimmers.
  function snapCamera() {
    const c = watching || p;
    cam.x = Math.max(0, Math.min(World.W - VW, Math.round(c.x) - VW / 2));
    cam.y = usualY(c.y, tilt) + Math.round(dipNow());
  }

  function enter(x, y) {
    build();
    World.go('island'); curtain = 0;
    p.x = x === undefined ? World.spawn.x : x;
    p.y = y === undefined ? World.spawn.y : y;
    p.dir = 3; p.frame = 0; p.walk = 0; p.moving = false; p.pose = null;
    for (const k of Object.keys(actors)) delete actors[k];
    keys = {}; dust = []; prints = []; Fx.clear(); lastFrame = 0;
    xWay = null;
    progress.solved = {}; progress.entries = []; progress.items = []; progress.money = 0; progress.best = {}; progress.notes = {}; progress.seen = {}; progress.nut = null;
    flags.scroll = false; flags.menuUnlocked = false; flags.introDone = false; flags.boatShown = false; flags.foe = 0; flags.fought = false; flags.starBack = false; flags.bitten = false; flags.landed = false;
    Birds.settle(); Fish.reset();
    Voyage.reset(); Talk.reset(); Encounter.reset(); Problems.reset(); Reactions.reset(); Bag.reset(); watching = null; Options.setHighlight(false);
    tilt = tiltTo = 0; undip();
    snapCamera();
    active = true;
    Sound.setMusicLevel(0.42); Sound.setPlace('island');
    Sound.startWaves();
  }

  // ---- going from one place to another ----
  // You stand at (x, y) there, or by the boat. Everything that belongs to the place you left stays behind.
  let curtain = 0;                                         // the picture coming back after a crossing, 1 = black
  function go(place, x, y) {
    World.go(place);
    for (const k of Object.keys(actors)) delete actors[k];
    xWay = null; dust = []; prints = []; Fx.clear(); watching = null; tilt = tiltTo = 0; undip(); p.pose = null;
    Reactions.reset(); Bag.clear(); Talk.reset();
    const d = Voyage.dock();
    let at = x === undefined ? findStand(d.x, d.shoreY - 4) : findStand(x, y);
    if (!canStand(at.x, at.y)) at = findStand(d.x, d.shoreY - 4);
    stepped = place === 'port' && x === undefined;
    p.x = at.x; p.y = at.y; p.dir = place === 'port' ? 3 : 0; p.walk = 0; p.frame = 0;
    if (place === 'island' && flags.introDone) { const s = xHome(); showActor('x', s.x, s.y, dirToward(s.x, s.y, p.x, p.y)); }
    Voyage.restore(); Encounter.stand();
    Sound.setPlace(place); Sound.hush(1);
    if (place === 'port') { flags.landed = true; Sound.startHarbor(true); } else Sound.stopHarbor();
    if (World.enter) World.enter();
    Birds.settle(); Fish.reset();
    snapCamera();
  }

  // ---- helpers for scripted scenes ----
  const dirToward = (x0, y0, x1, y1) => {
    const dx = x1 - x0, dy = y1 - y0;
    return Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 1 : 2) : (dy < 0 ? 3 : 0);
  };
  function findStand(x, y) {
    if (canStand(x, y)) return { x, y };
    for (let r = 2; r <= 30; r += 2) {
      for (let a = 0; a < 16; a++) {
        const nx = x + Math.cos(a * Math.PI / 8) * r, ny = y + Math.sin(a * Math.PI / 8) * r;
        if (canStand(nx, ny)) return { x: nx, y: ny };
      }
    }
    return { x, y };
  }
  // ---- finding a way round the island ----
  // A path from a to b that never crosses water or bumps into anything, keeping to the sand where it can.
  // Returns the corners to walk through, ending exactly at b.
  const CELL = 4;
  const grids = {};                                        // one for each place
  function buildGrid() {
    const w = Math.ceil(World.W / CELL), h = Math.ceil(World.H / CELL), cost = new Float32Array(w * h);      // 0 = blocked
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (canStand(x * CELL, y * CELL)) cost[y * w + x] = World.surfaceAt(x * CELL, y * CELL) === 'sand' ? 1 : 4;
    return (grids[World.place] = { w, h, cost });
  }
  function route(a, b) {
    const { w, h, cost } = grids[World.place] || buildGrid();
    const cell = (q) => {                                                   // the closest open cell
      let best = -1, bd = 1e9;
      const cx = Math.round(q.x / CELL), cy = Math.round(q.y / CELL);
      for (let y = Math.max(0, cy - 10); y <= Math.min(h - 1, cy + 10); y++) for (let x = Math.max(0, cx - 10); x <= Math.min(w - 1, cx + 10); x++) {
        const d = Math.hypot(x * CELL - q.x, y * CELL - q.y);
        if (cost[y * w + x] && d < bd) { bd = d; best = y * w + x; }
      }
      return best;
    };
    const from = cell(b), to = cell(a);                                     // searched backwards, so following the links leads to b
    if (from < 0 || to < 0) return [{ x: b.x, y: b.y }];
    const dist = new Float32Array(w * h).fill(1e9), next = new Int32Array(w * h).fill(-1), queue = [[from]];     // queue: cells by rounded distance
    dist[from] = 0;
    for (let k = 0; k < queue.length; k++) for (const i of queue[k] || []) {
      if (Math.floor(dist[i]) !== k) continue;
      const x = i % w, y = (i / w) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy, n = ny * w + nx;
        if ((!dx && !dy) || nx < 0 || ny < 0 || nx >= w || ny >= h || !cost[n]) continue;
        if (dx && dy && (!cost[y * w + nx] || !cost[ny * w + x])) continue;            // no cutting corners
        if (!canStand((x + dx / 2) * CELL, (y + dy / 2) * CELL)) continue;                 // nothing thin in between
        const d = dist[i] + (dx && dy ? 1.42 : 1) * cost[n];
        if (d < dist[n] - 1e-3) { dist[n] = d; next[n] = i; const q = Math.floor(d); (queue[q] = queue[q] || []).push(n); }
      }
    }
    if (next[to] < 0 && to !== from) return [{ x: b.x, y: b.y }];
    const cells = [];
    for (let i = to; i >= 0; i = next[i]) cells.push({ x: (i % w) * CELL, y: ((i / w) | 0) * CELL, c: cost[i] });
    // pull the zigzag straight wherever the straight line is just as open and no grassier
    const open = (p0, p1, most) => {
      const n = Math.ceil(Math.hypot(p1.x - p0.x, p1.y - p0.y));
      for (let i = 0; i <= n; i++) {
        const x = p0.x + (p1.x - p0.x) * i / n, y = p0.y + (p1.y - p0.y) * i / n;
        if (!canStand(x, y) || (most < 2 && World.surfaceAt(x, y) !== 'sand')) return false;
      }
      return true;
    };
    const out = [];
    for (let i = 0; i < cells.length - 1;) {
      let j = i + 1, most = cells[j].c;
      for (let k = i + 2, m = Math.max(most, cells[k] ? cells[k].c : 0); k < cells.length; k++, m = Math.max(m, cells[k] ? cells[k].c : 0)) { if (!open(cells[i], cells[k], m)) break; j = k; }
      out.push({ x: cells[j].x, y: cells[j].y });
      i = j;
    }
    out.push({ x: b.x, y: b.y });
    return out;
  }
  // walk X (or the player) along a route; true once there. The route is used up as it goes.
  function followActor(id, way, speed, dt) {
    while (way.length && moveActor(id, way[0].x, way[0].y, speed, dt)) { way.shift(); if (way.length) { actors[id].moving = true; return false; } }
    return !way.length;
  }
  function followPlayer(way, speed, dt) {
    if (way.length && walkPlayer(way[0].x, way[0].y, speed, dt)) way.shift();
    return !way.length;
  }

  // Where X waits: next to whatever comes next. Going round the coast that's the shell rock, the tide pool, the palms,
  // and then the shell rock again, a few steps from the boat.
  function xSpot() {
    const S = progress.solved;
    return S.palms || !S.shells ? 'shells' : S.tide ? 'palms' : 'tide';
  }
  // just past the thing, so you reach it before him and he isn't in the way. via (shell rock only): the way around the back of the rock
  const homes = {};
  function xHome() {
    if (World.place !== 'island') return { x: p.x, y: p.y, via: { x: p.x, y: p.y } };      // he stays on the island
    const id = xSpot();
    if (!homes[id]) {
      const r = World.objects.find((o) => o.special === id);
      const [dx, dy] = { shells: [21, 0], tide: [30, -18], palms: [-46, -18] }[id], at = findStand(r.x + dx, r.y + dy);
      homes[id] = { x: at.x, y: at.y, via: { x: r.x, y: r.y - 13 } };
    }
    return homes[id];
  }
  // While you're free to walk, X heads for his next spot on his own whenever he isn't there. Nothing has to send him,
  // so it comes out right however the last scene ended.
  let xWay = null;
  function updateX(dt, locked) {
    const a = actors.x;
    if (!a || !flags.introDone || locked) { if (xWay) { xWay = null; if (a) a.moving = false; } return; }
    const s = xHome();
    if (!xWay) {
      if (Math.hypot(a.x - s.x, a.y - s.y) < 1) return;
      xWay = route(a, s);
    }
    if (followActor('x', xWay, WALK, dt)) { xWay = null; a.dir = dirToward(a.x, a.y, p.x, p.y); }
  }
  // a puzzle is starting and he's still on his way: he's there
  function settleX() {
    const a = actors.x, s = xHome();
    if (a && flags.introDone && Math.hypot(a.x - s.x, a.y - s.y) >= 1) { xWay = null; showActor('x', s.x, s.y, dirToward(s.x, s.y, p.x, p.y)); }
  }
  function showActor(id, x, y, dir) { actors[id] = { x, y, dir: dir || 0, moving: false, t: 0, frame: 0 }; }
  // how far one step goes toward (dx, dy). Your own diagonals are not slowed down (see update), so neither are these.
  const stride = (speed, dx, dy, dt) => (speed === WALK ? SPEED * Math.hypot(dx, dy) / Math.max(Math.abs(dx), Math.abs(dy), 1e-6) : speed) * dt;
  function moveActor(id, x, y, speed, dt) {
    const a = actors[id];
    if (!a) return true;
    const dx = x - a.x, dy = y - a.y, dist = Math.hypot(dx, dy), by = stride(speed, dx, dy, dt);
    if (dist <= by) { a.x = x; a.y = y; a.moving = false; return true; }
    a.x += dx / dist * by;
    a.y += dy / dist * by;
    a.dir = dirToward(0, 0, dx, dy);
    a.moving = true;
    return false;
  }

  // walk the player for a scene (straight line, no collision); true once there
  function walkPlayer(x, y, speed, dt) {
    const dx = x - p.x, dy = y - p.y, dist = Math.hypot(dx, dy), by = stride(speed, dx, dy, dt);
    if (dist <= by) { p.x = x; p.y = y; return true; }
    p.x += dx / dist * by; p.y += dy / dist * by;
    p.dir = dirToward(0, 0, dx, dy);
    auto = true;
    return false;
  }

  // restore a saved game (called right after enter): your place, what you have solved, and X waiting at the next spot
  function load(d) {
    const there = d.place === 'port', from = there ? { x: d.x, y: d.y } : World.fromSave(d), at = there ? from : findStand(from.x, from.y);     // a save holds whole pixels, which can land just inside a rock; one from the older, bigger island is moved to match
    p.x = at.x; p.y = at.y;
    Object.assign(flags, d.flags);
    progress.solved = Object.assign({}, d.solved);
    progress.entries = (d.entries || []).slice();
    progress.items = (d.items || []).slice();
    progress.money = d.money || 0;
    progress.best = Object.assign({}, d.best);
    progress.notes = JSON.parse(JSON.stringify(d.notes || {}));
    progress.seen = Object.assign({}, d.seen);
    progress.nut = d.nut && !progress.items.includes('coconut') ? Object.assign({}, d.nut.place === 'port' ? { x: d.nut.x, y: d.nut.y } : findStand(d.nut.x, d.nut.y), { place: d.nut.place || 'island' }) : null;
    if (!d.flags.foe) { flags.foe = 0; flags.boatShown = false; }     // saved before Puff existed: the boat scene plays again, with it in
    if (flags.foe && d.flags.fought === undefined) flags.fought = true;
    if (progress.solved.shells) flags.scroll = flags.menuUnlocked = true;   // older saves could have the scroll with the menu still locked

    if (flags.introDone) {
      const s = xHome();
      showActor('x', s.x, s.y, dirToward(s.x, s.y, p.x, p.y));
    }
    Voyage.restore(); Encounter.stand();
    if (there) go('port', d.x, d.y);
    snapCamera();
  }

  function leave() {
    Cutscene.stop(); Encounter.end();
    active = false;
    keys = {};
    Sound.stopWaves(); Sound.stopHarbor();
    Sound.setPlace('island'); Sound.setMusicLevel(0.8);
  }

  function init() {
    Encounter.init();                    // before Options, so a key that closes the menu isn't also typed into the fight
    Bag.init();
    addEventListener('keydown', (e) => {
      if (!active || Options.isOpen()) return;
      const k = KEYMAP[e.code];
      if (k) { keys[k] = true; e.preventDefault(); }
      if ((e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Space') && !e.repeat && !Cutscene.isActive()) wantLook = true;
    });
    addEventListener('keyup', (e) => {
      const k = KEYMAP[e.code];
      if (k) keys[k] = false;
    });
    addEventListener('blur', () => { keys = {}; });
  }

  // everything is solved and X has something to show you: the arrow points at him
  const xCalls = () => !!progress.solved.palms && !flags.foe && !!actors.x;

  function update(dt) {
    if (Cutscene.isActive()) Cutscene.update(dt);
    curtain = Math.max(0, curtain - dt * 1.4);
    const locked = Cutscene.isActive(); // during a scene the player can't walk
    // a spot that holds a problem: press E when you're next to it
    // spots stay usable before and after they're solved (X just comments). The closest thing wins, spot or X.
    nearSpot = null; nearX = null; nearBoat = false; nearFoe = false; nearNut = false;
    if (!locked) {
      let best = 1e9;
      for (const o of World.objects) {
        const d = o.special && Problems.defs[o.special];
        const dist = d ? Math.hypot(p.x - o.x, p.y - o.y) : 1e9;
        if (dist < (d && d.reach || 22) && dist < best) { nearSpot = o; best = dist; }
      }
      if (flags.introDone && actors.x) {
        const dist = Math.hypot(p.x - actors.x.x, p.y - actors.x.y);
        if (dist > 60) Talk.reset();                                  // you walked off: asking again later is a fresh question
        // while the arrow is on him he comes before a puzzle spot that happens to be nearer
        if (dist < 22 && (dist < best || xCalls())) { nearX = actors.x; nearSpot = null; best = dist; }
      }
      if (Voyage.distance(p) >= 40) stepped = false;
      if (!stepped && Voyage.distance(p) < Math.min(28, best)) { nearBoat = true; nearSpot = null; nearX = null; best = Voyage.distance(p); }
      if (Encounter.distance(p) < Math.min(20, best)) { nearFoe = true; nearBoat = false; nearSpot = null; nearX = null; }
      if (Bag.nutAt(p) < 16) { nearNut = true; nearFoe = nearBoat = false; nearSpot = nearX = null; }
    }
    if (!locked && Encounter.bump(p)) Cutscene.play(Encounter.again());
    else if (wantLook && nearNut) { Cutscene.play(Bag.pickUp()); nearNut = false; }
    else if (wantLook && nearFoe) Cutscene.play(flags.foe === 2 ? Encounter.visit() : Encounter.again());
    else if (wantLook && nearSpot) Cutscene.play(Problems.player(nearSpot.special));
    else if (wantLook && nearX) Cutscene.play(progress.solved.palms && !flags.foe ? Voyage.show() : Talk.chat());
    else if (wantLook && nearBoat) Cutscene.play(Voyage.board());
    else if (stepped) { /* nothing to press yet */ }
    else if (wantLook && !locked && World.press && World.press()) { /* someone answered */ }
    else if (wantLook && !locked) Reactions.look();                  // an ordinary tree, rock, bush or the water
    wantLook = false;
    Reactions.update(dt, Cutscene.isActive());
    if (World.update) World.update(dt, Cutscene.isActive());
    Birds.update(dt, Cutscene.isActive()); Fish.update(dt, Cutscene.isActive(), cam);
    updateX(dt, Cutscene.isActive());
    for (const id in actors) {
      const a = actors[id];
      if (a.moving) { a.t += dt; a.frame = Math.floor(a.t * 8) % 2; } else { a.t = 0; a.frame = 0; }
    }
    const still = locked || Reactions.busy();
    const dx = still ? 0 : (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    const dy = still ? 0 : (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
    p.moving = dx !== 0 || dy !== 0;
    if (auto) {
      auto = false; p.moving = true;
      p.walk += dt;
      p.frame = Math.floor(p.walk * 8) % 4;
    } else if (p.moving) {
      // Diagonals are not slowed down: whole pixels on both axes every frame keep the motion even.
      const vx = dx * SPEED, vy = dy * SPEED;
      if (dx !== 0 && dy === 0) p.dir = dx < 0 ? 1 : 2;
      else if (dy !== 0 && dx === 0) p.dir = dy > 0 ? 0 : 3;
      else if (p.dir === 1 || p.dir === 2) p.dir = dx < 0 ? 1 : 2; // diagonal: face the way you're moving sideways
      else if ((p.dir === 3 && dy > 0) || (p.dir === 0 && dy < 0)) p.dir = dy > 0 ? 0 : 3; // or up/down if that flipped
      let nx = p.x + vx * dt;
      if (canStand(nx, p.y)) p.x = nx;
      let ny = p.y + vy * dt;
      if (canStand(p.x, ny)) p.y = ny;
      p.walk += dt;
      p.frame = Math.floor(p.walk * 8) % 4;
    } else {
      p.walk = 0;
      p.frame = 0;
    }

    idle = p.moving || still ? 0 : idle + dt;

    // footsteps: dust, prints, sound on each step
    if (p.moving && p.frame !== lastFrame && (p.frame === 1 || p.frame === 3)) {
      const surface = World.surfaceAt(p.x, p.y);
      Sound.step(surface);
      if (surface !== 'grass' && surface !== 'wood') {
        for (let i = 0; i < 3; i++) {
          dust.push({ x: p.x + (Math.random() - 0.5) * 6, y: p.y - 1, vx: (Math.random() - 0.5) * 14, vy: -6 - Math.random() * 8, age: 0 });
        }
        dustSide = -dustSide;
        if (surface === 'sand') prints.push({ x: Math.round(p.x + dustSide * 2 - 1), y: Math.round(p.y - 2), age: 0 });
      }
    }
    lastFrame = p.frame;

    for (const d of dust) { d.age += dt; d.x += d.vx * dt; d.y += d.vy * dt; }
    dust = dust.filter((d) => d.age < 0.45);
    Fx.update(dt, cam);
    for (const f of prints) f.age += dt;
    prints = prints.filter((f) => f.age < 4);

    tilt += Math.max(-40 * dt, Math.min(40 * dt, tiltTo - tilt));
    if (dip.k < 1) dip.k = Math.min(1, dip.k + dt / DIP);
    snapCamera();
  }

  function drawWaterDashes(g, t, cx, cy) {
    const r0 = Math.floor(cy / 7) - 1, r1 = Math.ceil((cy + VH) / 7), span = World.W + 30, gap = span / 14;
    g.fillStyle = 'rgba(190,232,255,0.5)';
    for (let r = r0; r <= r1; r++) {
      const y = r * 7 + ((r * 3) % 5);
      if (y < cy || y >= cy + VH) continue;
      const speed = 3 + ((r * 5 + 8) % 4) * 1.5;                       // a whole row drifts together, so its dashes never run into each other
      for (let k = 0; k < 14; k++) {
        const h = World.tools.hash(k, r, 83), w = 4 + ((k + r + 3) % 3) * 2;
        const x = Math.floor((k * gap + h * (gap - 12) + r * 31 + 620 + t * speed) % span) - 15;
        if (x < cx - 8 || x > cx + VW) continue;
        if (!World.isWater(x, y) || World.distToLand(x, y) < 10 || World.distToLand(x + w, y) < 10) continue;
        g.fillRect(x - cx, y - cy, w, 1);
      }
    }
  }

  function drawTufts(g, t, cx, cy) {
    for (const f of World.tufts) {
      if (f.x < cx - 6 || f.x > cx + VW + 6 || f.y < cy - 6 || f.y > cy + VH + 6) continue;
      const l = Fx.push(f.x, f.y) ? 1 : Math.floor(t * 2.5 + f.phase) % 3 - 1;
      const x = f.x - cx, y = f.y - cy;
      g.fillStyle = '#3c9d4a';
      g.fillRect(x - 2, y - 2, 1, 2); g.fillRect(x, y - 3, 1, 3); g.fillRect(x + 2, y - 2, 1, 2);
      g.fillStyle = '#86e07a';
      g.fillRect(x - 2 + l, y - 3, 1, 1); g.fillRect(x + l, y - 4, 1, 1); g.fillRect(x + 2 + l, y - 3, 1, 1);
    }
  }

  function draw(g, t) {
    g.imageSmoothingEnabled = false;
    const cx = Math.round(cam.x), cy = Math.round(cam.y);
    if (cy > World.H - VH) { g.fillStyle = '#3189cc'; g.fillRect(0, World.H - cy, VW, VH); }      // open water below the map
    g.drawImage(World.ground, cx, cy, VW, VH, 0, 0, VW, VH);
    Fish.draw(g, cx, cy);                                  // under the foam, the ripples and the boats
    g.drawImage(World.foam[Math.floor(t * 4.5) % World.foam.length], cx, cy, VW, VH, 0, 0, VW, VH);
    drawWaterDashes(g, t, cx, cy);

    for (const f of prints) {
      g.globalAlpha = Math.max(0, 0.5 * (1 - f.age / 4));
      g.fillStyle = '#b8963f';
      g.fillRect(f.x - cx, f.y - cy, 2, 2);
    }
    g.globalAlpha = 1;
    drawTufts(g, t, cx, cy);
    Fx.under(g, cx, cy);

    // everything standing on the ground is sorted by its feet so walking behind trees works
    const list = [];
    for (const o of World.objects) {
      if (o.x < cx - 40 || o.x > cx + VW + 40 || o.y < cy - 8 || o.y > cy + VH + 50) continue;
      list.push(o);
    }
    list.push({ type: 'player', x: p.x, y: p.y });
    if (Voyage.boat()) list.push({ type: 'boat', x: Voyage.boat().x, y: Voyage.boat().y });
    for (const id in actors) list.push({ type: 'actor', id, x: actors[id].x, y: actors[id].y });
    if (Encounter.at()) list.push({ type: 'foe', x: Encounter.at().x, y: Encounter.at().y });
    list.push(...Reactions.things(), ...Bag.things());
    if (World.things) list.push(...World.things(t));
    list.sort((a, b) => a.y - b.y);
    const sway = (o, speed) => { const k = Reactions.frame(o); return k === null ? Fx.lean(o.x, o.y, t, speed) + 1 : k; };      // 3: leaning hard, in a gust   // the wind, or you shaking it
    for (const o of list) {
      let img, fx, fy;
      if (o.draw) { o.draw(g, Math.round(o.x) - cx, Math.round(o.y) - cy, t); continue; }
      if (o.type === 'boat') { Voyage.drawBoat(g, Math.round(o.x) - cx, Math.round(o.y) - cy, t, spr); continue; }
      if (o.type === 'foe') { Encounter.drawWorld(g, Math.round(o.x) - cx, Math.round(o.y) - cy, t); continue; }
      if (o.type === 'player') {
        if (p.pose === 'hidden') continue;
        if (p.pose === 'lying') { img = spr.lying; fx = 15; fy = 11; }
        else {
          g.drawImage(spr.playerShadow, Math.round(p.x) - 8 - cx, Math.round(p.y) - 3 - cy);
          if (!p.pose && (Bag.drawPlayer(g, spr.player, Math.round(p.x) - 8 - cx, Math.round(p.y) - 18 - cy) || Reactions.drawPlayer(g, spr.player, Math.round(p.x) - 8 - cx, Math.round(p.y) - 18 - cy))) continue;
          if (p.pose === 'sit') { img = spr.sit; fx = 8; fy = 18; }
          else if (!p.moving && !p.pose) { img = spr.idle[p.dir][(idle > 1.4 && (idle - 1.4) % 2.4 < 1.1 ? 1 : 0) + (Fx.blink(1, t) ? 2 : 0)]; fx = 8; fy = 18; }      // standing: a slow breath, now and then a blink
          else { img = spr.player[p.dir][p.frame]; fx = 8; fy = 18; }
        }
      } else if (o.type === 'actor') {
        const a = actors[o.id];
        g.drawImage(spr.xShadow, Math.round(a.x) - 8 - cx, Math.round(a.y) - 4 - cy);
        img = Fx.blink(9, t) ? spr.xShut : spr.x; fx = 10; fy = 19 + (a.frame ? 1 : 0); // X bobs as it walks
      } else if (o.type === 'pool') {
        Problems.drawObject(g, o, Math.round(o.x) - cx, Math.round(o.y) - cy);
        continue;
      } else if (o.type === 'palm') {
        img = spr.palm[sway(o, 2)]; [fx, fy] = spr.feet.palm;
      } else if (o.type === 'tree') {
        img = spr.tree[o.variant][sway(o, 1.5)]; [fx, fy] = spr.feet.tree;
      } else {
        img = spr[o.type]; [fx, fy] = spr.feet[o.type]; fx -= Reactions.nudge(o);
      }
      g.drawImage(img, Math.round(o.x) - fx - cx, Math.round(o.y) - fy - cy);
      if (o.type === 'actor') {
        const a = actors[o.id], ax = Math.round(a.x) - cx, ay = Math.round(a.y) - cy;
        if (a.paper) {                                                 // a torn scrap held up in front of him
          g.fillStyle = '#4a2f10'; g.fillRect(ax - 5, ay - 11, 11, 11);
          g.fillStyle = '#ddb85f'; g.fillRect(ax - 4, ay - 10, 9, 2); g.fillRect(ax - 4, ay - 3, 9, 2);
          g.fillStyle = '#f2e2ae'; g.fillRect(ax - 3, ay - 8, 7, 5);
          g.fillStyle = '#4a2f10'; g.fillRect(ax + 3, ay - 6, 1, 1);
        }
      }
      if (o.special || o.coco) Problems.drawObject(g, o, Math.round(o.x) - cx, Math.round(o.y) - cy, [-1, 0, 1, 2][o.type === 'palm' ? sway(o, 2) : 0]);
    }

    if (World.over) World.over(g, t, cx, cy);
    Reactions.drawBits(g, cx, cy);
    Fx.over(g, cx, cy);
    for (const d of dust) {
      g.globalAlpha = 1 - d.age / 0.45;
      g.fillStyle = '#f7ecc4';
      const s = d.age < 0.2 ? 3 : 2;
      g.fillRect(Math.round(d.x) - cx, Math.round(d.y) - cy, s, s);
    }
    g.globalAlpha = 1;
    // a yellow arrow bobs over the puzzle that's ready to solve; up close the E prompt takes its place. While that
    // puzzle is off screen the arrow waits at the edge, pointing the way, and turns downward right where it is
    // once the real spot scrolls into view.
    if (!Cutscene.isActive()) {
      const targets = World.objects.filter((o) => o.special && o !== nearSpot && Problems.available(o.special)).map((o) => ({ x: o.x, y: o.y, lift: o.type === 'palm' ? 45 : 24 }));
      if (flags.foe === 1 && Encounter.at() && !nearFoe) targets.push({ x: Encounter.at().x, y: Encounter.at().y, lift: 36 });   // Puff is still in front of the boat
      if (xCalls() && !nearX) targets.push({ x: actors.x.x, y: actors.x.y, lift: 30 });           // everything is solved: X has something to show you
      const who = World.caller && World.caller(); if (who) targets.push({ x: who.x, y: who.y, lift: 30 });      // someone at the dock wants a word
      for (const o of targets) {
        const x = Math.round(o.x) - cx, y = Math.round(o.y) - cy - o.lift;
        const ax = Math.max(12, Math.min(VW - 12, x)), below = o.y - cy < 44;   // below: too high up for the arrow to fit over it
        const ay = below ? Math.max(34, Math.round(o.y) - cy + 10) : Math.max(34, Math.min(VH - 14, y));                      // 34: clear of the options button
        const dir = x < ax ? 'left' : x > ax ? 'right' : below ? 'up' : 'down';
        UI.arrow(g, ax, ay, dir, Math.round(Math.sin(t * 4) * 2));
      }
    }
    if (World.front) World.front(g, t, cx, cy);
    if (nearSpot) {
      const ry = Math.round(nearSpot.y) - cy - (nearSpot.type === 'palm' ? 45 : 24) + (Math.floor(t * 3) % 2);
      PixelFont.draw(g, Problems.defs[nearSpot.special].prompt, Math.round(nearSpot.x) - cx, ry, { align: 'center', color: '#ffffff', outline: '#0a0e26' });
    }
    if (nearNut) PixelFont.draw(g, 'E: Pick up', Math.round(progress.nut.x) - cx, Math.round(progress.nut.y) - cy - 20 + (Math.floor(t * 3) % 2), { align: 'center', color: '#ffffff', outline: '#0a0e26' });
    if (nearBoat) {
      const b = Voyage.boat();
      PixelFont.draw(g, 'E: Get in', Math.round(b.x) - cx, Math.round(b.y) - cy + (World.place === 'port' ? 3 : 8) + (Math.floor(t * 3) % 2), { align: 'center', color: '#ffffff', outline: '#0a0e26' });
    }
    if (nearFoe && !Cutscene.isActive()) {
      const f = Encounter.at();
      PixelFont.draw(g, 'E: Talk', Math.round(f.x) - cx, Math.round(f.y) - cy - (flags.foe === 2 ? 22 : 38) + (Math.floor(t * 3) % 2), { align: 'center', color: '#ffffff', outline: '#0a0e26' });
    }
    if (nearX) {
      const ry = Math.round(nearX.y) - cy - 34 + (Math.floor(t * 3) % 2);
      PixelFont.draw(g, 'E: Talk', Math.round(nearX.x) - cx, ry, { align: 'center', color: '#ffffff', outline: '#0a0e26' });
    }
    if (curtain > 0) { g.fillStyle = 'rgba(0,0,0,' + Math.min(1, curtain).toFixed(3) + ')'; g.fillRect(0, 0, VW, VH); }
  }

  return {
    init, enter, leave, load, update, draw, go,
    curtain(v) { curtain = v; },                           // above 1: a moment of black first
    dark: () => curtain > 0,
    busyPrompt: () => nearNut || nearBoat || stepped,                 // something more important is already asking for E
    isActive: () => active,
    clearKeys: () => { keys = {}; },
    p, actors, progress, flags, dirToward, findStand, xHome, showActor, moveActor, walkPlayer,
    onScreen: (x, y) => [Math.round(x) - Math.round(cam.x), Math.round(y) - Math.round(cam.y)],
    WALK, route, followActor, followPlayer, settleX,
    sprites: () => spr,
    tiltView(px) { tiltTo = px; },
    // ease the view down until its top is at y; null: back to where it usually is
    lookDown(y) { const to = y === null ? 0 : y - usualY(p.y, 0); if (to === dip.to) return; dip.from = dipNow(); dip.to = to; dip.k = 0; },
    watch(o) { watching = o; }, watched: () => watching,
    canStandAt: canStand,
    setPose(pose) { p.pose = pose; },
    faceActor(id, dir) { if (actors[id]) actors[id].dir = dir; },
    facePlayer(dir) { p.dir = dir; },
    _test: { p, canStand, keys: () => keys, setKeys: (k) => { keys = k; }, build },
  };
})();
