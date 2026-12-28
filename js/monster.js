// Monster: everything you see of Puff, the purple cloud with the signs. All drawn in code from overlapping puffs.
//  - puff(g, ...): the close-up in a fight: his body and face, and around it exactly as many clouds as he has left (0 to 6)
//  - small() / tiny(): how it stands on the beach, before and after it has been popped
//  - sign(op): the sign it holds up; lump(r): one loose cloud; portrait(); coin(R)
const Monster = (() => {
  const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const PAL = ['#b79be8', '#8a68c8', '#6444a4', '#452c7c', '#2f1c5a'];
  const DARK = '#170d30', GLOW = '#ffe14a', RED = '#ff5a3c', TOOTH = '#fff6d8';
  const cache = {};
  // hot: everything purple about him comes out red instead (his eyes, teeth and signs stay as they are)
  let hot = false;
  const redden = (c) => {
    const g = c.getContext('2d'), d = g.getImageData(0, 0, c.width, c.height), p = d.data;
    for (let i = 0; i < p.length; i += 4) if (p[i + 2] > p[i] && p[i + 2] > p[i + 1]) { const r = p[i], b = p[i + 2]; p[i] = Math.min(255, b * 1.08 + 12); p[i + 1] *= 0.62; p[i + 2] = r * 0.42; }
    g.putImageData(d, 0, 0);
    return c;
  };
  const once = (key, make) => { const k = hot ? 'hot ' + key : key; return cache[k] || (cache[k] = hot ? redden(make()) : make()); };
  // the lump a coconut leaves, sitting on (x, y), s the size of a pixel
  function bump(g, x, y, s) {
    for (const [a, b, w, h, c] of [[-5, -2, 11, 4, DARK], [-4, -4, 9, 6, DARK], [-3, -5, 7, 7, DARK], [-1, -6, 3, 8, DARK], [-4, -2, 9, 4, '#ff9d8a'], [-3, -4, 7, 6, '#ff9d8a'], [-1, -5, 3, 7, '#ff9d8a'], [-2, -4, 2, 2, '#ffe0d6'], [3, -2, 2, 3, '#e0604c']]) { g.fillStyle = c; g.fillRect(x + a * s, y + b * s, w * s, h * s); }
  }
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const rects = (g, l) => { for (const [x, y, w, h, c] of l) { g.fillStyle = c; g.fillRect(x, y, w, h); } };

  // overlapping puffs [x, y, radius], lit from the upper left, with a ragged edge below `fade`
  function body(W, H, puffs, fade, len) {
    const c = canvas(W, H), g = c.getContext('2d');
    const on = (i, j) => {
      if (!puffs.some(([a, b, r]) => (i - a) ** 2 + (j - b) ** 2 <= r * r)) return false;
      const f = (j - fade) / (len || 9);
      return f <= 0 || BAY[(j & 3) * 4 + (i & 3)] / 16 > f;
    };
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      if (!on(i, j)) {
        if (j < fade && (on(i + 1, j) || on(i - 1, j) || on(i, j + 1) || on(i, j - 1))) { g.fillStyle = DARK; g.fillRect(i, j, 1, 1); }
        continue;
      }
      let best = -9;
      for (const [a, b, r] of puffs) if (Math.hypot(i - a, j - b) <= r) best = Math.max(best, ((a - i) * 0.6 + (b - j) * 0.8) / r);
      const v = best + (BAY[(j & 3) * 4 + (i & 3)] / 16 - 0.5) * 0.22;
      g.fillStyle = PAL[v > 0.68 ? 0 : v > 0.36 ? 1 : v > -0.05 ? 2 : v > -0.45 ? 3 : 4];
      g.fillRect(i, j, 1, 1);
    }
    return c;
  }

  function face(g, cx, cy, kind) {
    const angry = kind === 'angry';
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) {             // slanted glowing eyes, low toward the middle
      const x = s < 0 ? cx - 4 - i : cx + 3 + i, top = cy - Math.round(i * (angry ? 0.75 : 0.5)), bot = cy + 4 - (i > 6 ? i - 6 : i < 1 ? 1 : 0);
      rects(g, [[x, top - 1, 1, bot - top + 3, DARK], [x, top, 1, Math.max(1, bot - top + 1), angry && !hot ? RED : GLOW]]);
    }
    rects(g, [[cx - 9, cy, 2, 3, DARK], [cx + 7, cy, 2, 3, DARK]]);
    if (angry) {                                                       // yelling
      [6, 9, 11, 12, 13, 13, 13, 13, 13, 12, 11, 9, 6].forEach((w, j) => rects(g, [[cx - w, cy + 8 + j, w * 2, 1, DARK]]));
      for (let k = -5; k < 5; k++) rects(g, [[Math.floor(cx + k * 2.2), cy + 9, 2, k % 2 ? 2 : 3, TOOTH], [cx + k * 2, cy + 18 - (k % 2 ? 0 : 1), 2, 2, TOOTH]]);
      rects(g, [[cx - 5, cy + 14, 10, 3, '#b8324a']]);
      return;
    }
    for (let i = -13; i <= 13; i++) {                                  // a jagged grin, higher on one side
      const y = cy + 9 + Math.round((169 - i * i) / 60) - (i > 6 ? 1 : 0), t = (i + 26) % 4;
      rects(g, [[cx + i, y - 1, 1, 6, DARK]]);
      if (Math.abs(i) < 12) rects(g, [[cx + i, y, 1, t === 0 ? 1 : t === 2 ? 4 : 2, TOOTH]]);
    }
  }

  // In a fight his body and face stay in the middle, and the clouds around it are what you count. LAYOUT[n] is where the
  // middle of each sits, from his feet (y is up); R[n] is how big they are: a little smaller the more there are, but he
  // still grows.
  const CLOUDS = 6, R = [0, 20, 19.5, 19, 17.5, 16.5, 15.5];
  const LAYOUT = [[],
    [[15, 40]],
    [[15, 36], [-15, 36]],
    [[15, 25], [-15, 25], [0, 43]],
    [[19, 20], [-19, 20], [13, 43], [-13, 43]],
    [[21, 17], [-21, 17], [19, 37], [-19, 37], [0, 53]],
    [[23, 15], [-23, 15], [22, 34], [-22, 34], [11, 52], [-11, 52]]];
  // one fluffy cloud: round bumps on top, a flatter bottom, its own dark edge. r is half its width.
  const BUMPS = [[-0.62, 0.12, 0.38], [0.63, 0.14, 0.36], [-0.36, -0.3, 0.42], [0.26, -0.42, 0.48], [0, 0.1, 0.46]];
  const lump = (r) => once('lump' + r, () => {
    const s = Math.ceil(r) * 2 + 4, m = s / 2, c = canvas(s, s), g = c.getContext('2d'), low = 0.46 * r;
    const on = (i, j) => { const x = i + 0.5 - m, y = j + 0.5 - m; return y < low && BUMPS.some(([a, b, q]) => (x - a * r) ** 2 + (y - b * r) ** 2 <= (q * r) ** 2); };
    for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) {
      if (!on(i, j)) { if (on(i + 1, j) || on(i - 1, j) || on(i, j + 1) || on(i, j - 1)) { g.fillStyle = DARK; g.fillRect(i, j, 1, 1); } continue; }
      const x = (i + 0.5 - m) / r, y = (j + 0.5 - m) / r;
      let best = -9;
      for (const [a, b, q] of BUMPS) if (Math.hypot(x - a, y - b) <= q) best = Math.max(best, ((a - x) * 0.5 + (b - y) * 0.85) / q);
      const v = best * 0.75 - y * 0.55 + 0.12 + (BAY[(j & 3) * 4 + (i & 3)] / 16 - 0.5) * 0.2;     // each bump catches the light, the underside is in shade
      g.fillStyle = PAL[v > 0.62 ? 0 : v > 0.26 ? 1 : v > -0.12 ? 2 : v > -0.5 ? 3 : 4];
      g.fillRect(i, j, 1, 1);
    }
    return c;
  });
  // his body with the face, 72x61, feet at the bottom
  const core = (kind) => once('core' + kind, () => {
    const c = body(72, 61, [[36, 30, 18], [36, 44, 16], [24, 46, 7], [48, 46, 7]], 52);
    face(c.getContext('2d'), 36, 27, kind);
    return c;
  });
  const layout = (n, i) => { const l = LAYOUT[n][i]; return l && { x: l[0], y: -l[1], r: R[n] }; };
  // where cloud i is while he goes from `from` clouds to `n` (u: 0 to 1). One that is missing at either end grows or shrinks in place.
  function spot(i, n, from, u) {
    const a = layout(from, i), b = layout(n, i);
    if (!a && !b) return null;
    const p = a || { ...b, r: 0 }, q = b || { ...a, r: 0 };
    return { x: p.x + (q.x - p.x) * u, y: p.y + (q.y - p.y) * u, r: p.r + (q.r - p.r) * u, nat: (b || a).r };
  }
  const width = (n) => Math.max(23, ...LAYOUT[n].map((q) => Math.abs(q[0]) + R[n]));   // from his middle to his edge
  // (cx, by) is the middle of his feet, s the size of a pixel; hide: a cloud that is drawn somewhere else; full: how blown
  // up the body itself is (0 to 1)
  function puff(g, kind, cx, by, s, n, from = n, u = 1, hide = -1, full = 1) {
    const q4 = (v) => Math.round(v * 4) / 4;
    for (let i = CLOUDS - 1; i >= 0; i--) {
      const c = i === hide ? null : spot(i, n, from, u);
      if (!c || c.r < 1) continue;
      const img = lump(c.nat), w = img.width * s * c.r / c.nat;
      g.drawImage(img, q4(cx + c.x * s * full - w / 2), q4(by + c.y * s * full - w / 2), w, w);
    }
    const w = 72 * s * full, h = 61 * s * full;
    if (full > 0) g.drawImage(core(kind), q4(cx - w / 2), q4(by - h), w, h);
  }

  // on the beach: about as tall as you are. Feet in the middle of the bottom edge.
  const small = () => once('small', () => {
    const c = body(30, 26, [[15, 13, 8], [8, 15, 5], [22, 15, 5], [11, 7, 5], [19, 7, 5], [15, 19, 6]], 21, 5), g = c.getContext('2d');
    rects(g, [[9, 9, 4, 4, DARK], [17, 9, 4, 4, DARK], [9, 9, 1, 1, GLOW], [9, 10, 2, 1, GLOW], [9, 11, 3, 1, GLOW], [20, 9, 1, 1, GLOW], [19, 10, 2, 1, GLOW], [18, 11, 3, 1, GLOW],
      [10, 15, 10, 1, DARK], [11, 16, 8, 1, TOOTH], [12, 17, 6, 1, DARK], [13, 16, 1, 1, DARK], [16, 16, 1, 1, DARK], [20, 14, 1, 1, DARK]]);
    return c;
  });
  // what's left after the pop: a scrap with two cross eyes
  const tiny = () => once('tiny', () => {
    const c = body(14, 11, [[7, 6, 4], [4, 7, 3], [10, 7, 3]], 99), g = c.getContext('2d');
    rects(g, [[4, 5, 2, 2, DARK], [8, 5, 2, 2, DARK], [4, 6, 1, 1, GLOW], [9, 6, 1, 1, GLOW]]);
    return c;
  });
  const portrait = () => once('portrait', () => {
    const c = body(52, 52, [[26, 30, 15], [13, 35, 9], [39, 35, 9], [20, 20, 8], [33, 21, 8]], 99), g = c.getContext('2d');
    for (const s of [-1, 1]) for (let i = 0; i < 8; i++) {             // half-shut eyes
      const x = s < 0 ? 22 - i : 29 + i, y = 26 - Math.round(i * 0.35);
      rects(g, [[x, y - 1, 1, 7, DARK], [x, y + 2, 1, i === 0 || i === 7 ? 2 : 3, GLOW]]);
    }
    rects(g, [[19, 27, 2, 3, DARK], [31, 27, 2, 3, DARK], [22, 37, 8, 1, DARK], [20, 38, 2, 1, DARK], [30, 38, 2, 1, DARK], [19, 39, 1, 1, DARK], [32, 39, 1, 1, DARK]]);
    return c;
  });

  // the sign on a stick. op: '+', '-', 'x' or null (blank, for words drawn on top)
  const sign = (op) => once('sign' + op, () => {
    const c = canvas(24, 34), g = c.getContext('2d'), C = '#c23a4c';
    rects(g, [[11, 20, 3, 13, '#5b3818'], [11, 20, 1, 13, '#a8743a'], [2, 1, 20, 21, DARK], [1, 2, 22, 19, DARK], [2, 2, 20, 19, '#f4e6bd'], [2, 18, 20, 3, '#d3bd84'], [2, 2, 20, 2, '#fffaf0']]);
    if (op === '-' || op === '+') rects(g, [[6, 10, 12, 3, C]]);
    if (op === '+') rects(g, [[10, 6, 4, 11, C]]);
    if (op === 'x') for (let i = 0; i < 9; i++) rects(g, [[7 + i, 7 + i, 2, 2, C], [15 - i, 7 + i, 2, 2, C]]);
    return c;
  });
  // the sign as an item, 28x26
  const signItem = () => once('signItem', () => {
    const c = canvas(28, 26), g = c.getContext('2d'), C = '#c23a4c';
    rects(g, [[13, 17, 3, 9, '#5b3818'], [13, 17, 1, 9, '#a8743a'], [5, 0, 18, 18, DARK], [4, 1, 20, 16, DARK], [5, 1, 18, 16, '#f4e6bd'], [5, 14, 18, 3, '#d3bd84'], [5, 1, 18, 2, '#fffaf0'], [9, 7, 10, 3, C]]);
    return c;
  });

  const coin = (R) => once('coin' + R, () => {
    const s = R * 2 + 3, m = s / 2, c = canvas(s, s), g = c.getContext('2d');
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const dx = x + 0.5 - m, dy = y + 0.5 - m, d = Math.hypot(dx, dy);
      if (d > R) continue;
      const rim = d > R * 0.72;
      g.fillStyle = rim ? (dx + dy < 0 ? '#ffe98a' : '#c98a1c') : dx + dy > R * 0.5 ? '#e8ac2a' : '#ffd23f';
      g.fillRect(x, y, 1, 1);
    }
    if (R > 6) rects(g, [[Math.floor(m) - 1, Math.floor(m) - 5, 3, 11, '#c98a1c'], [Math.floor(m) - 1, Math.floor(m) - 5, 1, 11, '#ffe98a']]);
    Content.outline(c, '#5a3608');
    return c;
  });
  // a little pile of coins, 28x26, for the item-get box
  const coins = () => once('coins', () => {
    const c = canvas(28, 26), g = c.getContext('2d');
    g.drawImage(coin(7), 0, 8); g.drawImage(coin(7), 11, 9); g.drawImage(coin(7), 6, 0);
    return c;
  });

  return { hot(v) { hot = !!v; }, bump, puff, lump, spot, width, CLOUDS, small, tiny, portrait, sign, signItem, coin, coins };
})();
