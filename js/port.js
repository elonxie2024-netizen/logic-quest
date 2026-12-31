// Port: the small dock on the mainland, as a place you can walk around in. It hands World everything the island hands it
// (ground, what you can walk on, objects, colliders), so walking, throwing, saving and reacting work here the same way.
//  - Port.world(): that description, built once; World.go('port') switches to it
//  - the people are in crowd.js, what they say in portlines.js
// Seen like the island, a little from above: the town and the red rock at the top, the big city across the inlet on the
// right, the street in the middle, the water at the bottom. The boat ties up at the end of the pier; the road ends at a gate.
const Port = (() => {
  const W = 640, H = 252;
  const BASE = 118, QUAY = 182, SEA = 189;                       // where the houses stand, the edge of the street, the waterline
  const PIER = { x0: 93, x1: 128, y1: 224 }, INLET = { x0: 346, x1: 536, y0: 86, y1: 109 };
  const GATE = { x: 590, w: 34 };
  const { mix, INK } = Folk;
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  let seed = 9;
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;

  // x: left side, w, h: the front wall. door/shop: how far in from the left. All of them have flat roofs you look down on
  const HOUSES = [
    { x: 16, w: 58, h: 40, col: '#e6b98a', paint: '#2f8f9d', door: 8, shop: 26, sw: 28, cloth: '#2f8f9d' },
    { x: 78, w: 44, h: 36, col: '#f0d9b0', paint: '#c8433a', door: 26 },
    { x: 128, w: 66, h: 43, col: '#d98f62', paint: '#3a6fb0', door: 44, shop: 6, sw: 32, cloth: '#c8433a' },
    { x: 200, w: 40, h: 37, col: '#f6e8cf', paint: '#7a4a86', door: 6 },
    { x: 243, w: 54, h: 41, col: '#e8c56e', paint: '#1f7a86', door: 34 },
    { x: 301, w: 42, h: 38, col: '#c9744e', paint: '#e0a030', door: 8 },
  ];
  const DOORS = HOUSES.map((h) => ({ x: h.x + h.door + 6, paint: h.paint }));

  let world = null, ground = null, stacks = [];
  const T = () => World.tools;

  // ---- the ground ----
  function paintGround(land, dLand, dQuay) {
    ground = mk(W, H);
    const g = ground.getContext('2d'), { vnoise, hash } = T();
    const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    // the water, darker further out
    const SEAS = ['#7cd0e4', '#5cc0e2', '#46acdf', '#3a9ad8', '#3189cc'].map((h) => h);
    const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x += 2) {
      if (land[y * W + x] && land[y * W + x + 1]) continue;
      const i = y * W + x, d = Math.min(dQuay[i], dLand[i] + 9 + 5 * vnoise(x, y, 20, 15)) / 13 + (y > SEA ? (vnoise(x, y, 36, 14) - 0.5) * 0.7 * Math.min(1, dLand[i] / 14) : 0) + (BAY[(y & 3) * 4 + ((x >> 1) & 3)] / 16 - 0.5) * 0.9;
      R(x, y, 2, 1, SEAS[Math.max(0, Math.min(4, Math.floor(d)))]);
    }
    // sand behind the houses, then red rock
    for (let y = 0; y < 120; y++) for (let x = 0; x < W; x += 1) if (x < INLET.x0 || x >= INLET.x1) { const n = vnoise(x, y * 2, 22, 5); R(x, y, 1, 1, hash(x, y, 4) < 0.05 ? '#c98a4c' : n > 0.6 ? '#e4ab66' : '#dca05c'); }
    rock(g, 0, 346, (x) => 14 + 17 * (vnoise(x, 3, 58, 3) - 0.4) + 7 * (vnoise(x, 9, 13, 4) - 0.5), (x) => 42 + 8 * (vnoise(x, 5, 40, 8) - 0.5));
    // the back street: just roofs and a strip of wall
    seed = 21;
    for (let x = 4; x < 334;) { const w = 24 + Math.floor(rnd() * 24), h = 12 + Math.floor(rnd() * 6), y = 70 - Math.floor(rnd() * 9), col = mix(['#f0d9b0', '#e6b98a', '#d98f62', '#e8c56e'][Math.floor(rnd() * 4)], '#e0a878', 0.4); roof(g, x, y, Math.min(w, 340 - x), h, 9, col, true); x += w + 3 + Math.floor(rnd() * 8); }
    cityAcross(g);
    // the street: worn slabs, sand blown over them, except where somebody keeps sweeping
    R(0, BASE, W, QUAY - BASE, '#e2bd88');
    for (let y = BASE, r = 0; y < QUAY; y += 7, r++) for (let x = -((r * 7) % 13); x < W; x += 13) {
      const n = hash(x, y, 7); R(x, y, 13, 7, n < 0.16 ? '#d9b27c' : n > 0.86 ? '#ecca98' : '#e2bd88'); R(x, y, 13, 1, '#d2a873'); R(x, y, 1, 7, '#d2a873'); if (n > 0.4) R(x + 2, y + 1, 6, 1, '#f0d3a2'); if (n > 0.7) R(x + 5, y + 4, 3, 1, '#cda06a');
    }
    for (let y = BASE; y < QUAY; y++) for (let x = 0; x < W; x++) { const n = vnoise(x, y * 1.6, 30, 12) - Math.max(0, 1 - Math.hypot((x - 318) / 62, (y - 141) / 40)) * 1.5; if (n > 0.66 && (n - 0.66) * 6 > BAY[(y & 3) * 4 + (x & 3)] / 16) R(x, y, 1, 1, '#efce96'); }
    R(0, BASE, W, 3, '#b98a60'); R(0, BASE + 3, W, 1, '#cfa06e'); for (let x = 0; x < W; x += 2) R(x, BASE + 4, 1, 1, '#cfa06e');                   // the shade under the walls
    // the low wall along the inlet
    R(INLET.x0 - 4, 107, INLET.x1 - INLET.x0 + 8, 12, INK); R(INLET.x0 - 4, 108, INLET.x1 - INLET.x0 + 8, 4, '#f0d4a4'); R(INLET.x0 - 4, 112, INLET.x1 - INLET.x0 + 8, 6, '#b8744e');
    for (let x = INLET.x0 - 4; x < INLET.x1 + 4; x += 10) { R(x, 112, 1, 6, '#8a5038'); R(x + 3, 114, 4, 1, '#d08c60'); }
    seed = 40; stacks = [];
    for (const h of HOUSES) house(g, h);
    gate(g);
    // the quay wall and its stone edge
    R(0, QUAY - 4, W, 4, '#f3dcae'); R(0, QUAY - 5, W, 1, '#c89c68'); for (let x = 0; x < W; x += 17) R(x, QUAY - 4, 1, 4, '#cfa878');
    R(0, QUAY, W, SEA - QUAY, '#a86a48'); R(0, QUAY, W, 1, '#6e4038'); R(0, SEA - 1, W, 1, '#5a3436');
    for (let r = 0; r < 2; r++) for (let x = r * 6; x < W; x += 12) { R(x, QUAY + 1 + r * 3, 1, 3, '#7e4a3a'); R(x + 3, QUAY + 2 + r * 3, 5, 1, '#c4845a'); }
    R(0, SEA, W, 3, 'rgba(24,60,110,0.35)');
    // red rock closes both ends of the street
    side(g, 0, 11, 1); side(g, 629, 640, -1);
    for (const [a, w] of [[0, 14], [630, 10]]) { R(a, 200, w, 1, INK); R(a, 201, w, 2, 'rgba(24,60,110,0.35)'); }     // where it goes into the water
    pier(g);
  }

  // a wall of red rock: rim(x) is its top edge, foot(x) its bottom; above the rim you see the flat top in the sun
  function rock(g, x0, x1, rim, foot) {
    const BAND = ['#b8482e', '#c65a36', '#cf6a3e', '#b8482e', '#a83e2c', '#c65a36', '#d97c48', '#c65a36'], { vnoise } = T();
    for (let x = x0; x < x1; x++) {
      const t = Math.round(rim(x)), b = Math.round(foot(x)), s = rim(x + 3) - rim(x - 3), edge = s > 1.4 ? 0.34 : s < -1.4 ? -0.18 : 0;
      for (let y = t; y < b; y++) { const n = vnoise(x + y * 0.25, y * 0.3, 7, 17), dark = n > 0.72 ? 0.3 : n < 0.2 ? -0.12 : edge * (y - t < 9 ? 1 : 0.3), c = BAND[Math.floor((y + Math.sin(x * 0.07) * 1.5 + 40) / 3) % 8]; g.fillStyle = y === t ? '#f7c288' : y === t + 1 ? '#e8965a' : dark > 0 ? mix(c, '#5a2038', dark) : dark < 0 ? mix(c, '#ffd9a0', -dark) : c; g.fillRect(x, y, 1, 1); }
      g.fillStyle = '#c98a4c'; g.fillRect(x, b, 1, 1); g.fillStyle = '#e8b06c'; g.fillRect(x, b + 1, 1, 2);
    }
  }
  function side(g, x0, x1, way) {
    const { vnoise } = T(), BAND = ['#b8482e', '#c65a36', '#cf6a3e', '#a83e2c'];
    for (let y = BASE - 12; y < 200; y++) {
      const e = Math.round(3 * (vnoise(2, y, 9, 30) - 0.5) * 2), a = way > 0 ? x0 : x0 + e, b = way > 0 ? x1 + e : x1, top = y < BASE - 6;
      g.fillStyle = top ? '#eda868' : BAND[Math.floor((y + 3) / 4) % 4]; g.fillRect(a, y, b - a, 1);
      if (top) continue;
      g.fillStyle = INK; g.fillRect(way > 0 ? b : a - 1, y, 1, 1); g.fillStyle = way > 0 ? '#7e3038' : '#f0a868'; g.fillRect(way > 0 ? b - 3 : a, y, 3, 1);
    }
  }

  // the flat top of a house and the wall under it. y: the foot of the wall, h: the wall, d: how deep the roof looks from here
  function roof(g, x, y, w, h, d, col, far) {
    const R = (a, b, c, e, k) => { g.fillStyle = k; g.fillRect(a, b, c, e); }, lt = mix(col, '#ffffff', 0.42), dk = mix(col, '#7a3a30', 0.36), t = y - h - d;
    R(x - 1, t - 1, w + 2, h + d + 1, far ? '#7a4438' : INK);
    R(x, t, w, d, lt); R(x + 2, t + 2, w - 4, d - 3, mix(col, '#a8704c', 0.35)); R(x + 2, t + 2, w - 4, 1, mix(col, '#7a3a30', 0.45)); R(x + 2, t + 2, 1, d - 3, mix(col, '#7a3a30', 0.45));
    R(x, y - h, w, h, col); R(x, y - h, w, 1, lt); R(x, y - h + 1, w, 1, dk); R(x + w - 3, y - h + 2, 3, h - 2, dk);
    if (far) for (let i = x + 4; i < x + w - 6; i += 8) R(i, y - h + 4, 3, 4, rnd() < 0.3 ? '#ffd98a' : '#7a4450');
  }
  function house(g, o) {
    const R = (a, b, c, e, k) => { g.fillStyle = k; g.fillRect(a, b, c, e); }, { x, w, h, col, paint } = o, y = BASE, D = 15, top = y - h, dk = mix(col, '#7a3a30', 0.36), lt = mix(col, '#ffffff', 0.42);
    roof(g, x, y, w, h, D, col);
    for (let i = 0; i < w * h / 70; i++) R(x + 2 + Math.floor(rnd() * (w - 8)), top + 3 + Math.floor(rnd() * (h - 6)), 3, 1, rnd() < 0.5 ? mix(col, dk, 0.4) : mix(col, lt, 0.5));
    for (let i = x + 4; i < x + w - 5; i += 7) { R(i, top + 3, 3, 2, '#6e4520'); R(i, top + 3, 1, 1, '#a87038'); }            // beam ends
    R(x, y - 4, w, 4, mix(col, '#8a5a40', 0.4));
    // on the roof: a hatch, a water jar, a rug laid out to dry, a chimney
    const rx = x + 6 + Math.floor(rnd() * (w - 34)), ry = top - D + 4;
    R(rx, ry, 9, 6, INK); R(rx + 1, ry + 1, 7, 4, '#8a5a30'); R(rx + 1, ry + 1, 7, 1, '#c08848');
    if (rnd() < 0.7) { const c = Folk.CLOTH[Math.floor(rnd() * 9)]; R(rx + 13, ry + 1, 10, 6, INK); R(rx + 14, ry + 2, 8, 4, c); R(rx + 14, ry + 3, 8, 1, '#fff4dc'); }
    const cx = x + w - 9; R(cx - 1, top - D - 5, 7, 12, INK); R(cx, top - D - 4, 5, 3, '#5a3028'); R(cx, top - D - 1, 5, 7, '#b8683f'); stacks.push([cx + 2, top - D - 4]);
    // upstairs
    for (let i = x + 5; i <= x + w - 14; i += 14) {
      const f = top + 8, lit = rnd() < 0.25; R(i - 1, f - 1, 9, 10, INK); R(i, f, 7, 8, lit ? '#ffd98a' : '#4a2c3a'); R(i + 3, f, 1, 8, INK); R(i, f, 2, 8, paint); R(i + 5, f, 2, 8, paint); R(i - 1, f + 9, 9, 1, lt);
      if (rnd() < 0.4) { R(i, f + 7, 7, 2, '#a8503a'); for (let q = 0; q < 3; q++) R(i + q * 2 + 1, f + 5, 1, 2, q % 2 ? '#d46a8a' : '#4f8a5a'); }
    }
    // the door, and a shop window with its goods under a striped awning
    const d = x + o.door; R(d - 1, y - 21, 14, 21, INK); R(d + 1, y - 22, 10, 1, INK); R(d, y - 20, 12, 20, mix(paint, INK, 0.2)); R(d + 1, y - 21, 10, 1, mix(paint, INK, 0.2)); R(d + 1, y - 19, 4, 17, paint); R(d + 7, y - 19, 4, 17, paint); R(d + 9, y - 10, 1, 2, '#ffd23f'); R(d - 1, y - 1, 14, 2, '#cfa878');
    if (o.shop !== undefined) {
      const s = x + o.shop, c = o.sw; R(s, y - 17, c, 13, INK); R(s + 1, y - 16, c - 2, 11, '#5b2f3a'); R(s - 1, y - 6, c + 2, 3, INK); R(s, y - 6, c, 2, '#c08848');
      for (let i = s + 2; i < s + c - 4; i += 5) { const q = Folk.CLOTH[Math.floor(rnd() * 9)]; R(i, y - 11, 4, 5, INK); R(i + 1, y - 10, 2, 4, q); }
      awning(g, s - 3, y - 24, c + 6, o.cloth);
    } else for (const i of [x + (o.door > 20 ? 7 : o.door + 18)]) if (i + 9 < x + w) { R(i - 1, y - 18, 11, 11, INK); R(i, y - 17, 9, 9, '#4a2c3a'); R(i + 4, y - 17, 1, 9, INK); R(i, y - 13, 9, 1, INK); R(i - 1, y - 7, 11, 2, lt); }
  }
  function awning(g, x, y, w, col) {
    for (let i = 0; i < w; i++) {
      const s = Math.floor(i / 4) % 2, c = s ? '#fff4dc' : col, e = i % 4 === 1 || i % 4 === 2 ? 1 : 0;
      g.fillStyle = INK; g.fillRect(x + i, y - 1, 1, 10 + e); g.fillStyle = mix(c, '#ffffff', 0.25); g.fillRect(x + i, y, 1, 1); g.fillStyle = c; g.fillRect(x + i, y + 1, 1, 5); g.fillStyle = mix(c, INK, 0.25); g.fillRect(x + i, y + 6, 1, 2 + e);
    }
    g.fillStyle = INK; g.fillRect(x - 1, y, 1, 8); g.fillRect(x + w, y, 1, 8);
  }
  // the closed gate: two stubby towers in the rock with heavy doors between them
  function gate(g) {
    const { vnoise } = T(), R = (a, b, c, e, k) => { g.fillStyle = k; g.fillRect(a, b, c, e); };
    rock(g, 536, W, (x) => 26 - Math.max(0, Math.min(1, (x - 540) / 40)) * 8 + 9 * (vnoise(x, 7, 26, 3) - 0.5) + 5 * (vnoise(x, 2, 9, 4) - 0.5) + Math.max(0, 546 - x) * 4, () => BASE - 1);
    const l = GATE.x - GATE.w / 2, r = GATE.x + GATE.w / 2;
    R(l - 1, 70, GATE.w + 2, 48, INK); R(l, 71, GATE.w, 8, '#e6b98a'); R(l, 71, GATE.w, 1, '#fff0d4'); R(l, 77, GATE.w, 2, '#b8744e');
    for (let i = l + 2; i < r - 2; i += 6) { R(i, 67, 4, 4, INK); R(i + 1, 68, 2, 3, '#f0d4a4'); }
    for (const s of [0, 1]) { const a = l + s * GATE.w / 2; R(a, 80, GATE.w / 2 - (s ? 0 : 1), 38, '#7a4a28'); for (let i = 0; i < 17; i += 4) R(a + i, 80, 1, 38, '#5b3418'); for (const y of [86, 100, 112]) { R(a, y, GATE.w / 2 - (s ? 0 : 1), 2, '#4a4658'); for (let i = 2; i < 16; i += 5) R(a + i, y, 1, 1, '#a8a4b8'); } }
    R(GATE.x - 5, 94, 10, 5, INK); R(GATE.x - 4, 95, 8, 3, '#8a7888'); R(GATE.x - 1, 96, 2, 3, INK);                    // barred
    for (const a of [l - 17, r + 1]) {
      roof(g, a, BASE, 16, 46, 10, '#f0d9b0'); for (let i = 0; i < 3; i++) R(a + 1 + i * 6, BASE - 60, 3, 4, '#f6e8cf');
      R(a + 5, 84, 5, 9, INK); R(a + 6, 85, 3, 7, '#4a2c3a'); R(a + 2, 98, 11, 12, INK); R(a + 3, 99, 9, 10, '#c8433a'); R(a + 6, 99, 3, 10, '#ffd23f'); R(a, BASE - 4, 16, 4, '#c08a60');
    }
  }
  function cityAcross(g) {
    const c = Harbor.city(), x0 = INLET.x0, w = INLET.x1 - x0;
    g.save(); g.beginPath(); g.rect(x0, 0, w, INLET.y1); g.clip();
    const sky = ['#8fd2e4', '#a8dae0', '#c8e0d4', '#e8dcba', '#f6d8a4']; for (let y = 0; y < 88; y++) { g.fillStyle = sky[Math.min(4, Math.floor(y / 11 + ((y % 2) ? 0.3 : 0)))]; g.fillRect(x0, y, w, 1); }
    g.drawImage(c, 208, 0, w, c.height, x0, INLET.y0 - 93, w, c.height);
    g.fillStyle = 'rgba(190,214,226,0.16)'; g.fillRect(x0, 0, w, INLET.y0);
    for (let j = 0; j < 14; j++) { g.globalAlpha = 0.34 * (1 - j / 15); g.drawImage(c, 208 + (j % 3) - 1, 90 - j * 3, w, 1, x0, INLET.y0 + 1 + j, w, 1); }        // lying in the water
    g.restore();
    g.fillStyle = INK; g.fillRect(x0 - 2, 34, 2, 76); 
  }
  function pier(g) {
    const R = (a, b, c, e, k) => { g.fillStyle = k; g.fillRect(a, b, c, e); }, { x0, x1, y1 } = PIER, w = x1 - x0;
    R(x0 - 3, QUAY + 4, w + 6, y1 - QUAY + 5, 'rgba(20,50,100,0.35)');
    R(x0 - 1, QUAY - 1, w + 2, y1 - QUAY + 7, INK);
    for (let y = QUAY - 1, n = 0; y < y1; y += 5, n++) { R(x0, y, w, 5, ['#c08a52', '#b47c46', '#cb965c'][n % 3]); R(x0, y + 4, w, 1, '#7a4a2c'); R(x0, y, w, 1, '#dba970'); R(x0 + 5 + (n * 7) % 20, y + 2, 7, 1, '#9a683a'); R(x0 + 2, y + 2, 1, 1, '#5a3420'); R(x1 - 3, y + 2, 1, 1, '#5a3420'); }
    R(x0, y1, w, 5, '#8f5c2e'); R(x0, y1, w, 1, '#dba970'); R(x0, y1 + 4, w, 1, '#5b3818');
  }

  // ---- things standing on it ----
  const thing = (type, x, y, box, draw, more) => Object.assign({ type, x, y, box, phase: Math.floor(rnd() * 4), variant: 0, draw }, more);
  const F = (g, x, y) => (a, b, w, h, c) => { g.fillStyle = c; g.fillRect(x + a, y + b, w, h); };
  function crate(x, y, high, col) {
    const c = col || '#c08848';
    return thing('crate', x, y, [-6, -5, 12, 5], function (g, sx, sy) {
      for (let i = 0; i < (high || 1); i++) { const R = F(g, sx + (i ? Reactions.nudge(this) : 0), sy - i * 9); R(-7, -11, 13, 12, INK); R(-6, -10, 11, 3, mix(c, '#ffffff', 0.4)); R(-6, -7, 11, 7, c); R(-6, -4, 11, 1, mix(c, INK, 0.35)); R(-5, -7, 1, 7, mix(c, INK, 0.35)); R(3, -7, 1, 7, mix(c, INK, 0.35)); }
    });
  }
  function barrel(x, y) {
    return thing('barrel', x, y, [-5, -4, 10, 4], function (g, sx, sy) { const R = F(g, sx + Reactions.nudge(this), sy); R(-5, -12, 10, 13, INK); R(-4, -11, 8, 3, '#c4844c'); R(-3, -10, 6, 1, '#6e4030'); R(-4, -8, 8, 8, '#9a5c34'); R(-3, -8, 2, 8, '#c4844c'); R(-4, -6, 8, 1, '#5a5468'); R(-4, -2, 8, 1, '#5a5468'); });
  }
  function sacks(x, y) {
    return thing('sacks', x, y, [-8, -4, 16, 4], function (g, sx, sy) { const R = F(g, sx, sy), n = Reactions.nudge(this); R(-8, -7, 9, 8, INK); R(0, -6, 9, 7, INK); R(-4 + n, -12, 9, 7, INK); R(-7, -6, 7, 6, '#d9bc8a'); R(1, -5, 7, 5, '#c9a878'); R(-3 + n, -11, 7, 5, '#e8d0a4'); R(-3 + n, -7, 7, 1, '#b8946a'); });
  }
  function pots(x, y) {
    return thing('pots', x, y, [-9, -4, 18, 4], function (g, sx, sy) { const n = Reactions.nudge(this); for (const [a, h, c] of [[-9, 10, '#c8604a'], [-2, 7, '#2f8f9d'], [4, 11, '#e0a030']]) { const R = F(g, sx + a + (a === -2 ? n : 0), sy); R(-1, -h, 8, h + 1, INK); R(1, -h - 2, 4, 2, INK); R(0, -h + 1, 6, h - 1, c); R(2, -h - 1, 2, 2, mix(c, INK, 0.3)); R(0, -h + 1, 1, h - 2, mix(c, '#ffffff', 0.5)); R(0, -Math.round(h / 2), 6, 1, mix(c, '#ffffff', 0.35)); } });
  }
  // washing between two poles; it moves in the wind and flaps when you touch it
  function laundry(x, y, w) {
    const cloth = ['#fff4dc', '#d46a8a', '#8fc4d4', '#e8c56e', '#fff4dc', '#7a9a6a'];
    return thing('laundry', x, y, [-1, -2, 2, 2], function (g, sx, sy, t) {
      const R = F(g, sx, sy), k = Reactions.frame(this), h = 23, air = Fx.wind(x, y, t), gust = Fx.push(x + w / 2, y);
      for (const a of [0, w]) { R(a - 1, -h - 2, 3, h + 3, INK); R(a, -h - 1, 1, h + 1, '#8a5a30'); }
      for (let i = 0; i <= w; i++) R(i, -h + 1 + Math.round(Math.sin(i / w * Math.PI) * 2), 1, 1, '#5b3818');
      cloth.forEach((c, i) => {
        const a = 4 + i * Math.floor((w - 6) / 6), l = 7 + (i * 5) % 4, y0 = -h + 2 + Math.round(Math.sin(a / w * Math.PI) * 2);
        for (let q = 0; q < l; q++) { const s = Math.round(k === null ? Math.sin(t * 1.8 + i * 0.9 - q * 0.35) * q * (0.05 + air * 0.13) + gust * q * 0.2 : (k - 1) * q * 0.4); R(a + s - 1, y0 + q, 7, 1, INK); R(a + s, y0 + q, 5, 1, q === l - 1 ? mix(c, INK, 0.25) : c); }
        R(a - 1, y0 + l, 7, 1, 'rgba(51,24,28,0.9)');
      });
    }, { span: w });
  }
  function bell(x, y) {
    return thing('bell', x, y, [-4, -3, 8, 3], function (g, sx, sy) {
      const R = F(g, sx, sy), s = Reactions.nudge(this) * 2; R(-6, -27, 3, 28, INK); R(4, -27, 3, 28, INK); R(-5, -26, 1, 26, '#8a5a30'); R(5, -26, 1, 26, '#8a5a30'); R(-9, -31, 19, 5, INK); R(-8, -30, 17, 3, '#c8604a'); R(-8, -30, 17, 1, '#e88a68');
      R(-3 + s, -24, 7, 8, INK); R(-4 + s, -18, 9, 3, INK); R(-2 + s, -24, 5, 6, '#e0a030'); R(-3 + s, -18, 7, 2, '#ffd23f'); R(-1 + s, -24, 1, 6, '#fff0a8'); R(0 - s, -15, 1, 2, INK);
    });
  }
  // the same pots in the same places on both stalls: [height, colour]
  const POTS = [[7, '#c8604a'], [5, '#2f8f9d'], [6, '#e0a030'], [5, '#c8604a'], [7, '#2f8f9d']];
  // a name on a board. lean: how far it drops for each pixel along; a leaning one steps down letter by letter
  function board(g, x, y, name, col, ink, lean) {
    const w = name.length * 6 + 4, down = (i) => Math.round(Math.max(0, Math.min(name.length - 1, Math.floor((i - 2) / 6))) * 6 * lean);
    for (let i = 0; i < w; i++) { const d = y + down(i); g.fillStyle = INK; g.fillRect(x + i, d, 1, 11); if (i && i < w - 1) { g.fillStyle = col; g.fillRect(x + i, d + 1, 1, 9); g.fillStyle = mix(col, '#ffffff', 0.35); g.fillRect(x + i, d + 1, 1, 1); } }
    [...name].forEach((c, i) => PixelFont.draw(g, c, x + 3 + i * 6, y + 2 + down(3 + i * 6), { color: ink }));
  }
  function stall(x, y, w, col, second) {
    return thing('stall', x, y, [-w / 2, -7, w, 7], (g, sx, sy) => {
      const R = F(g, sx - w / 2, sy); for (const a of [-1, w - 1]) { R(a, -34, 3, 35, INK); R(a + 1, -33, 1, 33, '#8a5a30'); }
      R(-2, -13, w + 4, 14, INK); R(-1, -12, w + 2, 5, '#d99a5e'); R(-1, -7, w + 2, 7, '#a8683c'); for (let i = 3; i < w; i += 7) R(i, -7, 1, 7, '#7a4628'); R(-1, -7, w + 2, 1, '#7a4628');
      POTS.forEach(([h, c], i) => { const a = i * 7 + 1; R(a - 1, -8 - h, 7, h + 1, INK); R(a + 1, -10 - h, 3, 2, INK); R(a, -7 - h, 5, h - 1, c); R(a + 1, -9 - h, 3, 1, mix(c, '#ffffff', 0.35)); R(a, -7 - h, 1, h - 2, mix(c, '#ffffff', 0.5)); R(a + 4, -7 - h, 1, h - 1, mix(c, INK, 0.3)); });
      awning(g, sx - w / 2 - 4, sy - 39, w + 8, col);
      if (!second) { board(g, sx - 14, sy - 41, 'JEFF', '#6b3f26', '#fff0c8', 0); return; }
      const s = Crowd.sign(); if (!s) return;                      // his own, put up in a hurry; it lets go of one nail, then falls behind the counter
      const u = s.fall || 0, late = Math.max(0, u - 0.35);
      g.save(); g.beginPath(); g.rect(sx - 40, sy - 70, 80, 57); g.clip();
      g.translate(sx - 13, sy - 42 + Math.round(150 * late * late) - (s.t < 0.07 ? 2 : 0)); g.rotate(Math.min(0.35, u) * 2.2);
      board(g, -1, -1, 'JAKE', '#e8c890', '#8a2a2a', 0.17); g.restore();
    });
  }
  const bollard = (x) => thing('post', x, QUAY - 2, null, (g, sx, sy) => { const R = F(g, sx, sy); R(-3, -7, 7, 8, INK); R(-2, -6, 5, 6, '#5a4a58'); R(-2, -6, 5, 1, '#a898a8'); R(-2, -3, 5, 1, '#33262e'); });
  // gulls standing about. Walk right up to them, or press E, and the whole group goes; after a while they're back
  function gull(x, y) {
    return thing('gull', x, y, null, function (g, sx, sy, t) {
      const o = this;
      if (o.fly) {
        const u = o.fly.t, k = o.fly.back ? Math.max(0, 1 - u / 1.6) : u, x2 = sx + Math.round(o.fly.vx * k), y2 = sy - Math.round(48 * k + 12 * k * k); if (o.fly.gone) return;
        const w = Math.floor(t * 9 + o.phase) % 2, R = F(g, x2, y2); R(-2, -4, 5, 2, INK); R(-1, -4, 3, 1, '#ffffff'); if (w) { R(-6, -7, 4, 2, '#ffffff'); R(3, -7, 4, 2, '#ffffff'); R(-6, -7, 1, 2, INK); R(6, -7, 1, 2, INK); } else { R(-6, -3, 4, 2, '#dfe6f0'); R(3, -3, 4, 2, '#dfe6f0'); } return;
      }
      const s = o.phase % 2 ? 1 : -1, peck = (t * 0.7 + o.phase * 0.37) % 1 < 0.16 ? 2 : 0, R = (a, b, w, h, c) => { g.fillStyle = c; g.fillRect(s > 0 ? sx + a : sx - a - w + 1, sy + b, w, h); };
      R(-3, 0, 6, 1, 'rgba(10,20,40,0.22)'); R(-4, -6, 7, 5, INK); R(1, -9 + peck, 4, 5, INK); R(5, -7 + peck, 2, 2, INK); R(-3, -5, 5, 3, '#ffffff'); R(-4, -5, 4, 2, '#a8b4c8'); R(2, -8 + peck, 2, 3, '#ffffff'); R(5, -7 + peck, 1, 1, '#ffa030'); R(3, -7 + peck, 1, 1, INK); R(-1, -1, 1, 2, '#e08a30'); R(1, -1, 1, 2, '#e08a30');
    }, { soft: true });
  }

  // the shadow at the foot of everything that stands still, a little to the right like the light. The palms and people have their own
  const FOOT = { crate: [[-7, 14]], barrel: [[-5, 11]], sacks: [[-8, 18]], pots: [[-10, 21]], post: [[-3, 8]], bell: [[-6, 4], [4, 4]], laundry: [[-1, 4]], stall: [[-20, 42]] };
  function shade(objs) {
    const g = ground.getContext('2d'); g.fillStyle = 'rgba(10,20,40,0.22)';
    for (const o of objs) for (const [a, w] of (FOOT[o.type] || []).concat(o.span ? [[o.span - 1, 4]] : [])) { const x = o.x + a, h = o.type === 'post' ? 0 : 1; g.fillRect(x, o.y - 1, w + 2, 2); if (h) g.fillRect(x + 1, o.y + 1, w, 1); }
  }

  function objects() {
    seed = 77;
    return [
      crate(26, 174, 2), crate(39, 175), crate(32, 179 - 14), barrel(17, 129), barrel(75, 128), crate(125, 129), sacks(66, 176), pots(196, 127), barrel(241, 128), crate(297, 129, 2), 
      crate(300, 176), barrel(312, 175), sacks(366, 176), crate(383, 175, 2), crate(396, 176), pots(343, 127), barrel(414, 130), barrel(424, 128), crate(472, 175), barrel(485, 176), sacks(536, 128), crate(552, 128, 2), crate(538, 176), crate(618, 175), barrel(616, 165),
      laundry(248, 126, 44), bell(143, 176), stall(383, 138, 36, '#c8433a', false), stall(448, 138, 36, '#2f8f9d', true),
      thing('palm', 354, 131, [-3, -3, 6, 3]), thing('palm', 512, 130, [-3, -3, 6, 3]), thing('palm', 82, 131, [-3, -3, 6, 3]),
      ...[60, 156, 220, 318, 430, 506, 574].map(bollard),
      ...[[328, 172], [337, 175], [345, 171], [498, 172], [512, 175], [98, 221], [521, 170]].map(([x, y]) => gull(x, y)),
    ];
  }

  // ---- the ferry: eight planks across the deck, three of them gone, and a crack down the side. x, y: its middle at the waterline ----
  const FERRY = { x: 193, y: 225, w: 88, missing: [2, 4, 5] };
  let ferryPic = null;
  function ferryPicture() {
    const w = FERRY.w, c = mk(w + 8, 52), g = c.getContext('2d'); g.translate(4, 4);
    const R = (x, y, a, b, k) => { g.fillStyle = k; g.fillRect(x, y, a, b); }, n = (w - 8) / 8, HULL = 20, D0 = HULL - 1;
    // the side, narrowing below; the deck seen from above
    for (let i = 0; i < 18; i++) { const q = Math.round(i * i * 0.025); R(q - 1, HULL + i, w - q * 2 + 2, 1, INK); R(q, HULL + i, w - q * 2, 1, i < 2 ? '#e8b060' : i === 5 || i === 6 ? '#c8433a' : i % 4 === 3 ? '#6e3c28' : '#96542f'); }
    R(-1, 0, w + 2, HULL + 2, INK); R(0, 1, w, HULL, '#b0743c'); R(0, 1, w, 2, '#e8b060'); R(0, D0, w, 2, '#e8b060');
    for (let i = 0; i < 8; i++) {
      const x = 4 + i * n;
      R(x, 4, n, 14, INK);
      if (FERRY.missing.includes(i)) { R(x + 1, 5, n - 1, 12, '#23344e'); R(x + 1, 10, n - 1, 7, '#2f6a9c'); R(x + 2, 12, 4, 1, '#8fd0ea'); R(x + 5, 15, 3, 1, '#8fd0ea'); R(x + 1, 8, n - 1, 2, '#5b3424'); }      // you see the beam and the water
      else { R(x + 1, 5, n - 1, 12, i % 2 ? '#d9a566' : '#e4b678'); R(x + 1, 5, 1, 12, '#f4d09a'); R(x + 3, 8, 1, 6, '#b98448'); R(x + 6, 7, 1, 4, '#b98448'); R(x + n / 2, 6, 1, 1, '#5a3420'); R(x + n / 2, 15, 1, 1, '#5a3420'); }
    }
    // the giant crack: from the rail to the water, splitting as it goes
    const line = (pts, thick) => { for (const pass of [0, 1]) for (let i = 0; i < pts.length - 1; i++) { const [ax, ay] = pts[i], [bx, by] = pts[i + 1], m = Math.max(Math.abs(bx - ax), Math.abs(by - ay)); for (let q = 0; q <= m; q++) { const x = Math.round(ax + (bx - ax) * q / m), y = Math.round(ay + (by - ay) * q / m); if (pass) R(x - (thick >> 1), y, thick, 1, '#0e070c'); else R(x - (thick >> 1) - 1, y, thick + 2, 1, '#f0c48c'); } } };
    line([[56, 25], [63, 26], [68, 24], [73, 27]], 1); line([[50, 30], [43, 31], [39, 34], [33, 33]], 1); line([[57, 33], [65, 34], [70, 32]], 1);
    line([[53, 18], [57, 22], [49, 26], [57, 30], [49, 33], [54, 37]], 4);
    for (const x of [1, w - 4]) { R(x - 1, -4, 5, 11, INK); R(x, -3, 3, 9, '#6e4520'); R(x, -3, 3, 1, '#c98d4e'); }
    return c;
  }
  function drawFerry(g, x, y, t) {
    if (!ferryPic) ferryPic = ferryPicture();
    const bob = Math.round(Math.sin(t * 1.3) * 0.8);
    g.fillStyle = 'rgba(16,40,90,0.4)'; g.fillRect(x - 40, y - 1, 80, 4);
    g.fillStyle = '#8a6a35'; for (let i = 0; i < 9; i++) { g.fillRect(x - 38 + Math.round(i * 0.2), y - 45 + i + (i > 4 ? bob : 0), 1, 1); g.fillRect(x + 28 + i, y - 45 + i + (i > 4 ? bob : 0), 1, 1); }
    g.drawImage(ferryPic, x - FERRY.w / 2 - 4, y - 41 + bob);
    g.fillStyle = 'rgba(232,246,255,0.85)'; const o = Math.floor(t * 2) % 2; g.fillRect(x - 36 + o, y + 1, 14, 1); g.fillRect(x + 12 - o, y + 1, 18, 1);
  }

  // ---- other boats: tied up along the quay, and two rowing by ----
  const BOATS = [[284, 222, 'c'], [336, 233, 'a'], [410, 224, 'e'], [468, 236, 'b'], [540, 224, 'd'], [48, 226, 'e2']];
  let pics = null;
  function drawSmall(g, p, x, y, t, i) {
    const bob = Math.round(Math.sin(t * 1.5 + i * 2) * 0.8);
    g.fillStyle = 'rgba(16,40,90,0.35)'; g.fillRect(x - 19, y - 1, 38, 2); g.fillRect(x - 16, y + 1, 32, 1); g.fillRect(x - 11, y + 2, 21, 1); g.drawImage(p.c, x - p.ax, y - p.ay + bob);
    g.fillStyle = 'rgba(232,246,255,0.8)'; const o = Math.floor(t * 2 + i) % 2; g.fillRect(x - 15 + o, y + 1, 9, 1); g.fillRect(x + 6 - o, y + 1, 8, 1);
  }
  let rowers = null;
  function things(t) {
    if (!pics) {
      const S = Harbor.small; pics = { a: S('#3a6fb0', '#e0a030'), b: S('#c8433a', '#fff0d4'), c: S('#2f8f9d'), d: S('#8a5a30'), e: S('#e0a030'), e2: S('#c8604a') };
      rowers = [Folk.make({ skin: Folk.SKIN[2], shirt: '#c8433a', trim: '#e0a030', hat: 'straw' }), Folk.make({ skin: Folk.SKIN[1], shirt: '#fff4dc', trim: '#7a4a86', hat: 'wrap' })];
    }
    const out = [{ x: FERRY.x, y: FERRY.y, draw: drawFerry }];
    BOATS.forEach(([x, y, p], i) => out.push({ x, y, draw: (g, sx, sy) => drawSmall(g, pics[p], sx, sy, t, i) }));
    [['d', 9, 248, 0], ['c', -7, 243, 330]].forEach(([p, v, y, at], i) => {
      const span = W + 120, x = ((at + v * t) % span + span) % span - 60;
      out.push({ x, y, draw(g, sx, sy) { g.save(); g.beginPath(); g.rect(0, 0, 320, sy - 8); g.clip(); Folk.draw(g, rowers[i], sx + (v > 0 ? 4 : -4), sy - 2, v > 0 ? 1 : 2, Math.floor(t * 2.2) % 2 ? 1 : 0, 'hold'); g.restore(); drawSmall(g, pics[p], sx, sy, t, i + 7);
        const way = v > 0 ? -1 : 1, on = Math.floor(t * 3); [6, 4, 2].forEach((w, q) => { g.fillStyle = ['#e8f6ff', '#bfe3ff', '#8fd6f4'][q]; g.fillRect(sx + way * (23 + q * 9 + on % 3) - (way < 0 ? w : 0), sy + 1 + (q + on) % 2, w, 1); });      // the wake
        g.fillStyle = '#8a5a30'; const o = Math.round(Math.sin(t * 4 + i) * 5); for (let q = 0; q < 14; q++) g.fillRect(sx + Math.round(o * q / 14), sy - 10 + q, 2, 1); } });
    });
    // little sails far out on the inlet
    [[INLET.x0 + 20, 4, 96, '#fff4dc'], [INLET.x0 + 100, -3, 102, '#e07a4a']].forEach(([at, v, y, c]) => { const n = INLET.x1 - INLET.x0 - 26, u = (((at - INLET.x0) + v * t) % (2 * n) + 2 * n) % (2 * n), x = INLET.x0 + 13 + (u < n ? u : 2 * n - u); out.push({ x, y, draw(g, sx, sy) { const R = F(g, sx, sy); R(-6, -3, 13, 3, '#6a3a34'); R(-5, 0, 11, 1, 'rgba(232,246,255,0.8)'); R(0, -12, 1, 10, '#5a2c30'); for (let i = 0; i < 8; i++) R(1, -11 + i, 1 + (i >> 1), 1, c); } }); });
    return out;
  }
  // over the houses: smoke, and pennants from roof to roof
  function drawOver(g, t, cx, cy) {
    for (let i = 0; i < stacks.length; i += 2) for (let k = 0; k < 4; k++) {
      const u = (t * 0.15 + k / 4 + i * 0.13) % 1, r = 1.5 + u * 4, x = stacks[i][0] + Math.sin(u * 5 + i) * 2 + u * 9 - cx, y = stacks[i][1] - u * 22 - cy;
      if (x < -10 || x > 330) continue; g.globalAlpha = [0.46, 0.34, 0.22, 0.1][Math.floor(u * 4)]; g.fillStyle = '#f4e6dc'; g.fillRect(Math.round(x - r), Math.round(y - r * 0.6), Math.round(r * 2), Math.round(r * 1.3)); g.fillRect(Math.round(x - r * 0.6), Math.round(y - r), Math.round(r * 1.3), Math.round(r * 2));
    }
    g.globalAlpha = 1;
    for (const [x0, y0, x1, y1] of [[74, 84, 128, 80], [194, 80, 243, 82], [297, 82, 354, 98]]) { const n = x1 - x0; for (let i = 0; i <= n; i++) { const x = x0 + i - cx, y = Math.round(y0 + (y1 - y0) * i / n + Math.sin(i / n * Math.PI) * 6) - cy; if (x < -4 || x > 324) continue; g.fillStyle = '#5b3818'; g.fillRect(x, y, 1, 1); if (i % 7 === 3 && i < n - 3) { const p = Fx.push(x0 + i, y0 + 20), s = p ? p : Fx.wind(x0 + i, y0, t) < 0.3 ? 0 : [0, 1, 1, 0][Math.floor(t * 3 - i * 0.12 + x0) % 4]; g.fillStyle = Folk.CLOTH[(i * 3) % 5]; g.fillRect(x, y + 1, 4, 2); g.fillRect(x + 1, y + 3, 2 + s, 2); } } }
  }

  // ---- gulls ----
  function flee(o) {
    if (o.fly) return;
    Sound.gull(0.8);
    for (const q of world.objects) if (q.type === 'gull' && !q.fly && Math.hypot(q.x - o.x, q.y - o.y) < 45) q.fly = { t: -rnd() * 0.2, vx: (rnd() - 0.35) * 160 };
  }
  function update(dt, locked) {
    for (const o of world.objects) {
      if (o.type !== 'gull') continue;
      if (o.fly) { o.fly.t += dt; if (!o.fly.back && o.fly.t > 1.6) o.fly.gone = true; if (o.fly.gone && o.fly.t > 11 && Math.hypot(o.x - Game.p.x, o.y - Game.p.y) > 60) o.fly = { t: 0, vx: o.fly.vx, back: true }; if (o.fly.back && o.fly.t >= 1.6) o.fly = null; }
      else if (!locked && Math.hypot(o.x - Game.p.x, o.y - Game.p.y) < 9) flee(o);
    }
    Crowd.update(dt, locked);
    noise(dt);
  }
  // the harbor: the murmur is there all the time, nearer to where people stand; now and then a gull, a voice, a bell far off
  let nextGull = 4, nextVoice = 1, nextBell = 25;
  function noise(dt) {
    Sound.setHarbor(0.3 + 0.2 * Crowd.nearness());
    if ((nextGull -= dt) < 0) { nextGull = 7 + Math.random() * 9; Sound.gull(0.45); }
    if ((nextVoice -= dt) < 0) { nextVoice = 0.9 + Math.random() * 1.6; Sound.voice(0.4); }
    if ((nextBell -= dt) < 0) { nextBell = 45 + Math.random() * 40; Sound.bell(0.6); }
  }

  function build() {
    if (world) return world;
    const land = new Uint8Array(W * H), walk = new Uint8Array(W * H), onPier = (x, y) => x >= PIER.x0 && x < PIER.x1 && y >= QUAY - 4 && y < PIER.y1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, inlet = x >= INLET.x0 && x < INLET.x1 && y < INLET.y1;
      land[i] = (y < QUAY + 2 && !inlet) || onPier(x, y) ? 1 : 0;
      walk[i] = (x >= 15 && x < 626 && y >= BASE + 2 && y < QUAY - 1) || (x >= PIER.x0 + 1 && x < PIER.x1 - 1 && y >= QUAY - 2 && y < PIER.y1 - 1) ? 1 : 0;
    }
    const inb = (x, y) => x >= 0 && y >= 0 && x < W && y < H, dW = T().chamfer(land, 0, [W, H]), dL = T().chamfer(land, 1, [W, H]);
    for (let y = QUAY + 2; y < SEA; y++) for (let x = 0; x < W; x++) if (!land[y * W + x]) dL[y * W + x] = 0;
    // how far from the street, not counting the pier: the sea is hardly shallower under that
    const quay = land.slice(); for (let y = QUAY + 2; y < H; y++) for (let x = PIER.x0; x < PIER.x1; x++) quay[y * W + x] = 0;
    paintGround(land, dL, T().chamfer(quay, 1, [W, H]));
    const objs = objects();
    shade(objs);
    const foam = [0, 1, 2, 1].map((k) => {                              // the water moving along the wall and round the pier
      const c = mk(W, H), g = c.getContext('2d'); g.fillStyle = 'rgba(232,246,255,0.8)';
      const { hash } = T();
      for (let x = 12, i = 0; x < W - 14; i++) { const w = 3 + Math.floor(hash(i, 1, 90) * 5); if (hash(i, 2, 90) < 0.68 && !onPier(x, SEA + 1) && !onPier(x + w + 2, SEA + 1)) g.fillRect(x + k, SEA + (hash(i, 3, 90) < 0.4 ? 1 : 0) + (k === 2 ? 1 : 0), w, 1); x += w + 1 + Math.floor(hash(i, 4, 90) * 3); }
      for (let y = SEA + 3, i = 0; y < PIER.y1 - 2; y += 5, i++) { if (hash(i, 5, 90) < 0.62) g.fillRect(PIER.x0 - 4 - k, y + (k >> 1), 2 + (i % 2), 1); if (hash(i, 6, 90) < 0.62) g.fillRect(PIER.x1 + 2 + k, y + 2, 2 + (i % 2), 1); }
      g.fillRect(k, 202, 5, 1); g.fillRect(8 + k, 201, 4, 1); g.fillRect(W - 11 + k, 201, 4, 1); g.fillRect(W - 6 + k, 202, 4, 1);
      for (let x = PIER.x0 - 2; x < PIER.x1; x += 6) g.fillRect(x + k, PIER.y1 + 7, 4, 1);
      return c;
    });
    return (world = {
      W, H, ground, foam, tufts: [], objects: objs, spawn: { x: 110, y: PIER.y1 - 6 }, lift: -14,
      walk: (x, y) => inb(x, y) && walk[y * W + x] === 1, isWater: (x, y) => !inb(x, y) || land[y * W + x] === 0,
      distToWater: (x, y) => (inb(x, y) ? dW[y * W + x] : 0), distToLand: (x, y) => (inb(x, y) ? dL[y * W + x] : 99), sandWidth: () => 0,
      surfaceAt: (x, y) => (y > QUAY - 2 ? 'wood' : 'stone'),
      colliders: objs.flatMap((o) => { const b = o.box, c = b ? { x: o.x + b[0], y: o.y + b[1], w: b[2], h: b[3] } : { x: o.x - 3, y: o.y - 3, w: 6, h: 3, soft: true }; return [c]; }).concat(objs.filter((o) => o.span).map((o) => ({ x: o.x + o.span - 1, y: o.y - 2, w: 2, h: 2 }))),
      update, things: (t) => things(t).concat(Crowd.things(t)), over: drawOver, front: (g, t, cx, cy) => Crowd.draw(g, t, cx, cy), press: () => Crowd.press(), enter() { Crowd.enter(); for (const o of objs) o.fly = null; },
      dock: () => ({ x: 110, shoreY: PIER.y1 - 3, y: PIER.y1 + 15 }),
    });
  }
  return { world: build, DOORS, GATE, FERRY, QUAY, BASE, HOUSES, PIER, flee, _test: { bounds: { INLET } } };
})();
