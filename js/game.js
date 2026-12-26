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
  const puzzle = { solved: false };
  const flags = { scroll: false, menuUnlocked: false }; // menuUnlocked: Scroll, Inventory and Map stay "?" until X's tour starts
  let nearRock = null, wantLook = false;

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
    cam.y = Math.max(0, Math.min(World.H - VH, Math.round(p.y) - VH / 2));
  }

  function enter(x, y) {
    build();
    p.x = x === undefined ? World.spawn.x : x;
    p.y = y === undefined ? World.spawn.y : y;
    p.dir = 3; p.frame = 0; p.walk = 0; p.moving = false; p.pose = null;
    for (const k of Object.keys(actors)) delete actors[k];
    keys = {}; dust = []; prints = []; lastFrame = 0;
    puzzle.solved = false; flags.scroll = false; flags.menuUnlocked = false;
    snapCamera();
    active = true;
    Sound.setMusicLevel(0.4);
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

  function leave() {
    Cutscene.stop();
    active = false;
    keys = {};
    Sound.stopWaves();
    Sound.setMusicLevel(1);
  }

  function init() {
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
    // the shell rock: press E when you're next to it
    const rock = World.objects.find((o) => o.special === 'shells');
    nearRock = rock && !locked && !puzzle.solved && Math.hypot(p.x - rock.x, p.y - rock.y) < 22 ? rock : null;
    if (wantLook && nearRock) { Cutscene.play(ShellPuzzle); }
    wantLook = false;
    for (const id in actors) {
      const a = actors[id];
      if (a.moving) { a.t += dt; a.frame = Math.floor(a.t * 8) % 2; } else { a.t = 0; a.frame = 0; }
    }
    const dx = locked ? 0 : (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    const dy = locked ? 0 : (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
    p.moving = dx !== 0 || dy !== 0;
    if (p.moving) {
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
    for (const id in actors) list.push({ type: 'actor', id, x: actors[id].x, y: actors[id].y });
    list.sort((a, b) => a.y - b.y);
    for (const o of list) {
      let img, fx, fy;
      if (o.type === 'player') {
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
      } else if (o.type === 'palm') {
        img = spr.palm[Math.floor(t * 2 + o.phase) % 4]; [fx, fy] = spr.feet.palm;
      } else if (o.type === 'tree') {
        img = spr.tree[o.variant][Math.floor(t * 1.5 + o.phase) % 4]; [fx, fy] = spr.feet.tree;
      } else {
        img = spr[o.type]; [fx, fy] = spr.feet[o.type];
      }
      g.drawImage(img, Math.round(o.x) - fx - cx, Math.round(o.y) - fy - cy);
      if (o.special === 'shells') {
        // shells on top of the rock: three white-and-blue, four red
        const rx = Math.round(o.x) - cx, ry = Math.round(o.y) - cy;
        g.fillStyle = '#f4f7ff';
        for (const [dx, dy] of [[-5, -7], [0, -9], [4, -6]]) g.fillRect(rx + dx, ry + dy, 2, 2);
        g.fillStyle = '#3b6fe0';
        for (const [dx, dy] of [[-5, -7], [0, -9], [4, -6]]) g.fillRect(rx + dx, ry + dy, 1, 1);
        g.fillStyle = '#e0453d';
        for (const [dx, dy] of [[-3, -5], [2, -7], [5, -4], [-1, -4]]) g.fillRect(rx + dx, ry + dy, 2, 2);
      }
    }

    for (const d of dust) {
      g.globalAlpha = 1 - d.age / 0.45;
      g.fillStyle = '#f7ecc4';
      const s = d.age < 0.2 ? 3 : 2;
      g.fillRect(Math.round(d.x) - cx, Math.round(d.y) - cy, s, s);
    }
    g.globalAlpha = 1;
    if (nearRock) {
      const ry = Math.round(nearRock.y) - cy - 24 + (Math.floor(t * 3) % 2);
      PixelFont.draw(g, 'E: Look closer', Math.round(nearRock.x) - cx, ry, { align: 'center', color: '#ffffff', shadow: '#0a0e26', so: 1 });
    }
  }

  return {
    init, enter, leave, update, draw,
    isActive: () => active,
    clearKeys: () => { keys = {}; },
    p, actors, puzzle, flags, dirToward, findStand, showActor, moveActor,
    canStandAt: canStand,
    setPose(pose) { p.pose = pose; },
    faceActor(id, dir) { if (actors[id]) actors[id].dir = dir; },
    facePlayer(dir) { p.dir = dir; },
    _test: { p, canStand, keys: () => keys, setKeys: (k) => { keys = k; }, build },
  };
})();
