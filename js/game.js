// The walkable tutorial island: movement, collision, camera, and ambient animation.
const Game = (() => {
  const VW = 320, VH = 180;
  const SPEED = 60; // px per second (3.75 tiles/s): exactly one pixel per frame at 60 fps
  const KEYMAP = {
    ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  };

  let spr = null, built = false, active = false;
  let keys = {};
  const p = { x: 0, y: 0, dir: 3, frame: 0, walk: 0, moving: false, pose: null };
  const actors = {}; // other characters in the world, e.g. X: { x, y, dir, moving, t, frame }
  const cam = { x: 0, y: 0 };
  let dust = [], prints = [], dustSide = 1, lastFrame = 0;
  const progress = { solved: {}, entries: [], items: [], money: 0, best: {}, notes: {} }; // what you've solved, the scroll's pages (by id) and your items (by id)
  const flags = { scroll: false, menuUnlocked: false, introDone: false, boatShown: false, foe: 0, fought: false }; // fought: a fight with Puff has begun at least once. boatShown: X has brought his boat in. menuUnlocked: Scroll, Inventory and Map stay "?" until X's tour starts
  let nearSpot = null, nearX = null, nearBoat = false, nearFoe = false, wantLook = false, auto = false; // auto: a scene is walking the player
  let tilt = 0, tiltTo = 0; // a scene can slide the view down toward the water, clear of the dialogue box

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
      if (r > c.x && l < c.x + c.w && b > c.y && t < c.y + c.h) return false;
    }
    return true;
  }

  // The camera sits on whole pixels, tied to the player's whole-pixel position, so the player
  // and the world always move together and nothing shimmers.
  function snapCamera() {
    cam.x = Math.max(0, Math.min(World.W - VW, Math.round(p.x) - VW / 2));
    cam.y = Math.max(0, Math.min(World.H - VH, Math.round(p.y) - VH / 2 + Math.round(tilt)));
  }

  function enter(x, y) {
    build();
    p.x = x === undefined ? World.spawn.x : x;
    p.y = y === undefined ? World.spawn.y : y;
    p.dir = 3; p.frame = 0; p.walk = 0; p.moving = false; p.pose = null;
    for (const k of Object.keys(actors)) delete actors[k];
    keys = {}; dust = []; prints = []; lastFrame = 0;
    progress.solved = {}; progress.entries = []; progress.items = []; progress.money = 0; progress.best = {}; progress.notes = {};
    flags.scroll = false; flags.menuUnlocked = false; flags.introDone = false; flags.boatShown = false; flags.foe = 0; flags.fought = false;
    Voyage.reset(); Talk.reset(); Encounter.reset(); Problems.reset(); Options.setHighlight(false);
    tilt = tiltTo = 0;
    snapCamera();
    active = true;
    Sound.setMusicLevel(0.42);
    Sound.startWaves();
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
  // where X waits: just past the shell rock, so coming from where you woke up you reach the rock before him
  function xHome() {
    const r = World.objects.find((o) => o.special === 'shells');
    const at = findStand(r.x + 21, r.y);
    return { x: at.x, y: at.y, via: { x: r.x, y: r.y - 13 } };            // via: the way around the back of the rock
  }
  function showActor(id, x, y, dir) { actors[id] = { x, y, dir: dir || 0, moving: false, t: 0, frame: 0 }; }
  function moveActor(id, x, y, speed, dt) {
    const a = actors[id];
    if (!a) return true;
    const dx = x - a.x, dy = y - a.y, dist = Math.hypot(dx, dy);
    if (dist <= speed * dt) { a.x = x; a.y = y; a.moving = false; return true; }
    a.x += dx / dist * speed * dt;
    a.y += dy / dist * speed * dt;
    a.dir = dirToward(0, 0, dx, dy);
    a.moving = true;
    return false;
  }

  // walk the player for a scene (straight line, no collision); true once there
  function walkPlayer(x, y, speed, dt) {
    const dx = x - p.x, dy = y - p.y, dist = Math.hypot(dx, dy);
    if (dist <= speed * dt) { p.x = x; p.y = y; return true; }
    p.x += dx / dist * speed * dt; p.y += dy / dist * speed * dt;
    p.dir = dirToward(0, 0, dx, dy);
    auto = true;
    return false;
  }

  // restore a saved game (called right after enter): your place, what you've solved, and X back at the shore
  function load(d) {
    const at = findStand(d.x, d.y);                                    // a save holds whole pixels, which can land just inside a rock
    p.x = at.x; p.y = at.y;
    Object.assign(flags, d.flags);
    progress.solved = Object.assign({}, d.solved);
    progress.entries = (d.entries || []).slice();
    progress.items = (d.items || []).slice();
    progress.money = d.money || 0;
    progress.best = Object.assign({}, d.best);
    progress.notes = JSON.parse(JSON.stringify(d.notes || {}));
    if (!d.flags.foe) { flags.foe = 0; flags.boatShown = false; }     // saved before Puff existed: the boat scene plays again, with it in
    if (flags.foe && d.flags.fought === undefined) flags.fought = true;
    if (progress.solved.shells) flags.scroll = flags.menuUnlocked = true;   // older saves could have the scroll with the menu still locked

    if (flags.introDone) {
      const s = xHome();
      showActor('x', s.x, s.y, dirToward(s.x, s.y, p.x, p.y));
    }
    Voyage.restore(); Encounter.stand();
    snapCamera();
  }

  function leave() {
    Cutscene.stop(); Encounter.end();
    active = false;
    keys = {};
    Sound.stopWaves();
    Sound.setMusicLevel(0.8);
  }

  function init() {
    Encounter.init();                    // before Options, so a key that closes the menu isn't also typed into the fight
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

  function update(dt) {
    if (Cutscene.isActive()) Cutscene.update(dt);
    const locked = Cutscene.isActive(); // during a scene the player can't walk
    // a spot that holds a problem: press E when you're next to it
    // spots stay usable before and after they're solved (X just comments). The closest thing wins, spot or X.
    nearSpot = null; nearX = null; nearBoat = false; nearFoe = false;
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
        if (dist < 22 && dist < best) { nearX = actors.x; nearSpot = null; best = dist; }
      }
      if (Voyage.distance(p) < Math.min(28, best)) { nearBoat = true; nearSpot = null; nearX = null; best = Voyage.distance(p); }
      if (Encounter.distance(p) < Math.min(20, best)) { nearFoe = true; nearBoat = false; nearSpot = null; nearX = null; }
    }
    if (!locked && Encounter.bump(p)) Cutscene.play(Encounter.again());
    else if (wantLook && nearFoe) Cutscene.play(flags.foe === 2 ? Encounter.visit() : Encounter.again());
    else if (wantLook && nearSpot) Cutscene.play(Problems.player(nearSpot.special));
    else if (wantLook && nearX) Cutscene.play(progress.solved.palms && !flags.foe ? Voyage.show() : Talk.chat());
    else if (wantLook && nearBoat) Cutscene.play(Voyage.board());
    wantLook = false;
    for (const id in actors) {
      const a = actors[id];
      if (a.moving) { a.t += dt; a.frame = Math.floor(a.t * 8) % 2; } else { a.t = 0; a.frame = 0; }
    }
    const dx = locked ? 0 : (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    const dy = locked ? 0 : (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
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

    // footsteps: dust, prints, sound on each step
    if (p.moving && p.frame !== lastFrame && (p.frame === 1 || p.frame === 3)) {
      const surface = World.surfaceAt(p.x, p.y);
      Sound.step(surface);
      if (surface === 'sand') {
        for (let i = 0; i < 3; i++) {
          dust.push({ x: p.x + (Math.random() - 0.5) * 6, y: p.y - 1, vx: (Math.random() - 0.5) * 14, vy: -6 - Math.random() * 8, age: 0 });
        }
        dustSide = -dustSide;
        prints.push({ x: Math.round(p.x + dustSide * 2 - 1), y: Math.round(p.y - 2), age: 0 });
      }
    }
    lastFrame = p.frame;

    for (const d of dust) { d.age += dt; d.x += d.vx * dt; d.y += d.vy * dt; }
    dust = dust.filter((d) => d.age < 0.45);
    for (const f of prints) f.age += dt;
    prints = prints.filter((f) => f.age < 4);

    tilt += Math.max(-40 * dt, Math.min(40 * dt, tiltTo - tilt));
    snapCamera();
  }

  function drawWaterDashes(g, t, cx, cy) {
    const r0 = Math.floor(cy / 7) - 1, r1 = Math.ceil((cy + VH) / 7);
    g.fillStyle = 'rgba(190,232,255,0.5)';
    for (let r = r0; r <= r1; r++) {
      const y = r * 7 + ((r * 3) % 5);
      if (y < cy || y >= cy + VH) continue;
      for (let k = 0; k < 14; k++) {
        const speed = 3 + ((r * 5 + k) % 4) * 2;
        const x = Math.floor(((k * 47 + r * 31 + t * speed) % 670) - 15);
        if (x < cx - 8 || x > cx + VW) continue;
        if (!World.isWater(x, y) || World.distToLand(x, y) < 10) continue;
        g.fillRect(x - cx, y - cy, 4 + ((k + r) % 3) * 2, 1);
      }
    }
  }

  function drawTufts(g, t, cx, cy) {
    for (const f of World.tufts) {
      if (f.x < cx - 6 || f.x > cx + VW + 6 || f.y < cy - 6 || f.y > cy + VH + 6) continue;
      const k = Math.floor(t * 2.5 + f.phase) % 3, l = k - 1;
      const x = f.x - cx, y = f.y - cy;
      g.fillStyle = '#3c9d4a';
      g.fillRect(x - 2, y - 2, 1, 2); g.fillRect(x, y - 3, 1, 3); g.fillRect(x + 2, y - 2, 1, 2);
      g.fillStyle = '#86e07a';
      g.fillRect(x - 2 + l, y - 3, 1, 1); g.fillRect(x + l, y - 4, 1, 1); g.fillRect(x + 2 + l, y - 3, 1, 1);
    }
  }

  // a small yellow triangle with a dark edge, (x, y) at the middle of it, nudged by bob along the way it points
  function drawArrow(g, x, y, dir, bob) {
    const side = dir === 'left' || dir === 'right', back = dir === 'left' || dir === 'up';
    const px = (along, across, len, wide, col) => {            // along: 0 = the wide end .. 4 = the tip
      const p = back ? 3 - along - len : along - 2;
      g.fillStyle = col;
      if (side) g.fillRect(x + bob + p, y + across, len, wide); else g.fillRect(x + across, y + bob + p + 2, wide, len);
    };
    for (let i = 0; i < 6; i++) px(i - 1, i - 5, 2, 11 - i * 2, '#0a0e26');
    for (let i = 0; i < 5; i++) px(i, i - 4, 1, 9 - i * 2, i === 0 ? '#ffe98a' : '#ffd23f');
  }

  function draw(g, t) {
    g.imageSmoothingEnabled = false;
    const cx = Math.round(cam.x), cy = Math.round(cam.y);
    g.drawImage(World.ground, cx, cy, VW, VH, 0, 0, VW, VH);
    g.drawImage(World.foam[Math.floor(t * 4.5) % World.foam.length], cx, cy, VW, VH, 0, 0, VW, VH);
    drawWaterDashes(g, t, cx, cy);

    for (const f of prints) {
      g.globalAlpha = Math.max(0, 0.5 * (1 - f.age / 4));
      g.fillStyle = '#b8963f';
      g.fillRect(f.x - cx, f.y - cy, 2, 2);
    }
    g.globalAlpha = 1;
    drawTufts(g, t, cx, cy);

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
    list.sort((a, b) => a.y - b.y);
    for (const o of list) {
      let img, fx, fy;
      if (o.type === 'boat') { Voyage.drawBoat(g, Math.round(o.x) - cx, Math.round(o.y) - cy, t, spr); continue; }
      if (o.type === 'foe') { Encounter.drawWorld(g, Math.round(o.x) - cx, Math.round(o.y) - cy, t); continue; }
      if (o.type === 'player') {
        if (p.pose === 'hidden') continue;
        if (p.pose === 'lying') { img = spr.lying; fx = 15; fy = 11; }
        else {
          g.drawImage(spr.playerShadow, Math.round(p.x) - 8 - cx, Math.round(p.y) - 3 - cy);
          if (p.pose === 'sit') { img = spr.sit; fx = 8; fy = 18; }
          else { img = spr.player[p.dir][p.frame]; fx = 8; fy = 18; }
        }
      } else if (o.type === 'actor') {
        const a = actors[o.id];
        g.drawImage(spr.xShadow, Math.round(a.x) - 8 - cx, Math.round(a.y) - 4 - cy);
        img = spr.x; fx = 10; fy = 19 + (a.frame ? 1 : 0); // X bobs as it walks
      } else if (o.type === 'pool') {
        Problems.drawObject(g, o, Math.round(o.x) - cx, Math.round(o.y) - cy);
        continue;
      } else if (o.type === 'palm') {
        img = spr.palm[Math.floor(t * 2 + o.phase) % 4]; [fx, fy] = spr.feet.palm;
      } else if (o.type === 'tree') {
        img = spr.tree[o.variant][Math.floor(t * 1.5 + o.phase) % 4]; [fx, fy] = spr.feet.tree;
      } else {
        img = spr[o.type]; [fx, fy] = spr.feet[o.type];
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
      if (o.special || o.coco) Problems.drawObject(g, o, Math.round(o.x) - cx, Math.round(o.y) - cy, [-1, 0, 1, 0][Math.floor(t * 2 + o.phase) % 4]);
    }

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
      if (flags.foe === 1 && Encounter.at() && !nearFoe) targets.push({ x: Encounter.at().x, y: Encounter.at().y, lift: 36 });   // Puff still has the boat
      for (const o of targets) {
        const x = Math.round(o.x) - cx, y = Math.round(o.y) - cy - o.lift;
        const ax = Math.max(12, Math.min(VW - 12, x)), ay = Math.max(34, Math.min(VH - 14, y));   // 34: clear of the options button
        const dir = x < ax ? 'left' : x > ax ? 'right' : o.y - cy < 8 ? 'up' : 'down';
        drawArrow(g, ax, ay, dir, Math.round(Math.sin(t * 4) * 2));
      }
    }
    if (nearSpot) {
      const ry = Math.round(nearSpot.y) - cy - (nearSpot.type === 'palm' ? 45 : 24) + (Math.floor(t * 3) % 2);
      PixelFont.draw(g, Problems.defs[nearSpot.special].prompt, Math.round(nearSpot.x) - cx, ry, { align: 'center', color: '#ffffff', shadow: '#0a0e26', so: 1 });
    }
    if (nearBoat) {
      const b = Voyage.boat();
      PixelFont.draw(g, 'E: Get in', Math.round(b.x) - cx, Math.round(b.y) - cy + 8 + (Math.floor(t * 3) % 2), { align: 'center', color: '#ffffff', shadow: '#0a0e26', so: 1 });
    }
    if (nearFoe && !Cutscene.isActive()) {
      const f = Encounter.at();
      PixelFont.draw(g, 'E: Talk', Math.round(f.x) - cx, Math.round(f.y) - cy - (flags.foe === 2 ? 22 : 38) + (Math.floor(t * 3) % 2), { align: 'center', color: '#ffffff', shadow: '#0a0e26', so: 1 });
    }
    if (nearX) {
      const ry = Math.round(nearX.y) - cy - 34 + (Math.floor(t * 3) % 2);
      PixelFont.draw(g, 'E: Talk', Math.round(nearX.x) - cx, ry, { align: 'center', color: '#ffffff', shadow: '#0a0e26', so: 1 });
    }
  }

  return {
    init, enter, leave, load, update, draw,
    isActive: () => active,
    clearKeys: () => { keys = {}; },
    p, actors, progress, flags, dirToward, findStand, xHome, showActor, moveActor, walkPlayer,
    sprites: () => spr,
    tiltView(px) { tiltTo = px; },
    canStandAt: canStand,
    setPose(pose) { p.pose = pose; },
    faceActor(id, dir) { if (actors[id]) actors[id].dir = dir; },
    facePlayer(dir) { p.dir = dir; },
    _test: { p, canStand, keys: () => keys, setKeys: (k) => { keys = k; }, build },
  };
})();
