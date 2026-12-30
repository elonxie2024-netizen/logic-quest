// Harbor: the first sight of the mainland. The fog the boat sailed into thins out and there is a whole port behind it:
// a dock with people everywhere, a town above it, the big city across the harbor, and red rock and dunes behind it all.
// Everything is painted once (build), at the size it has when the boat gets there. Each layer has a depth, so it starts
// small and grows as the boat comes in. A layer comes out of the fog as a dark shape first and gets its colours later.
//  - draw(g, t, parts): t = seconds since the black; parts.fog and parts.self are the ride's own fog and your own boat
//  - LENGTH: when it's over; sound(dt, t): the harbor getting nearer
const Harbor = (() => {
  const HZ = 78, CX = 160, EYE = 46;            // the horizon, the middle, and how high above the water you look from
  const LENGTH = 25.4, STILL = 21, OUT = 24;    // the boat stops at STILL, the picture fades from OUT
  const INK = '#33181c', FOG = '#bcbfc7';
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const clamp = (v) => Math.max(0, Math.min(1, v)), ease = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
  const span = (t, a, b) => ease((t - a) / (b - a));
  let seed = 1;
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const mix = (a, b, k) => { const n = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), p = n(a), q = n(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
  // the same shape in one flat colour, for when only its outline comes through the fog
  function shape(c, col) { const s = mk(c.width, c.height), g = s.getContext('2d'); g.drawImage(c, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = col; g.fillRect(0, 0, s.width, s.height); return s; }

  // ---- buildings ----
  const WALLS = ['#f0d9b0', '#e6b98a', '#d98f62', '#f6e8cf', '#c9744e', '#e8c56e', '#efc9a8', '#d8a878'];
  const PAINT = ['#2f8f9d', '#c8433a', '#3a6fb0', '#e0a030', '#7a4a86', '#1f7a86'];
  // o: { x, w, h, col, top: 'flat' | 'dome' | 'tile' | 'crown' | 'cone', door, awning, balcony, paint }
  function house(g, base, o) {
    const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    const { x, w, h, col } = o, y = base - h, dk = mix(col, '#7a3a30', 0.38), lt = mix(col, '#ffffff', 0.4), side = Math.max(2, Math.round(w * 0.22)), paint = o.paint || pick(PAINT);
    if (o.top === 'dome') {
      const r = Math.round(w * 0.42), mid = x + w / 2;
      for (let i = 0; i <= r; i++) { const q = Math.round(Math.sqrt(r * r - i * i)); R(mid - q - 1, y - i - 1, q * 2 + 2, 1, INK); if (i < r) { R(mid - q, y - i - 1, q * 2, 1, paint); R(mid + q * 0.35, y - i - 1, Math.round(q * 0.65), 1, mix(paint, INK, 0.35)); R(mid - q * 0.6, y - i - 1, Math.max(1, Math.round(q * 0.25)), 1, mix(paint, '#ffffff', 0.45)); } }
      R(mid - 1, y - r - 6, 1, 5, INK); R(mid - 2, y - r - 7, 3, 2, '#ffd23f');
    } else if (o.top === 'tile') {
      const n = Math.max(4, Math.round(w * 0.3));
      for (let i = 0; i < n; i++) { const q = Math.round((w / 2 + 2) * (i + 1) / n); R(x + w / 2 - q - 1, y - n + i, q * 2 + 2, 1, INK); R(x + w / 2 - q, y - n + i, q * 2, 1, i % 2 ? '#b8503a' : '#cf6a48'); }
    } else if (o.top === 'cone') {
      const n = Math.round(w * 1.1);
      for (let i = 0; i < n; i++) { const q = Math.round((w / 2 + 1) * (i + 1) / n); R(x + w / 2 - q - 1, y - n + i, q * 2 + 2, 1, INK); R(x + w / 2 - q, y - n + i, q * 2, 1, paint); R(x + w / 2 + q * 0.2, y - n + i, Math.max(1, Math.round(q * 0.8)), 1, mix(paint, INK, 0.3)); }
    }
    R(x - 1, y - 1, w + 2, h + 1, INK); R(x, y, w, h, col); R(x + w - side, y, side, h, dk); R(x, y, w - side, 1, lt); R(x, y + 1, 1, h - 1, lt);
    if (o.top === 'flat') { R(x - 2, y - 2, w + 4, 3, INK); R(x - 1, y - 1, w + 2, 1, lt); if (w > 12) for (let i = x + 3; i < x + w - 3; i += 4) { R(i, y + 4, 2, 2, '#6e4520'); } }
    if (o.top === 'crown') for (let i = x - 1; i < x + w; i += 4) { R(i - 1, y - 4, 4, 4, INK); R(i, y - 3, 2, 3, lt); }
    for (let i = 0; i < w * h / 60; i++) R(x + 2 + Math.floor(rnd() * (w - side - 3)), y + 2 + Math.floor(rnd() * (h - 3)), 2, 1, rnd() < 0.5 ? mix(col, dk, 0.4) : mix(col, lt, 0.5));     // worn plaster
    const lit = '#ffd98a', glass = '#4a2c3a', step = w < 15 ? 5 : 7;
    for (let f = y + (o.top === 'flat' && w > 12 ? 9 : 6); f < base - 17; f += 12) {
      for (let i = x + 3; i <= x + w - 5; i += step) {
        const c = rnd() < 0.2 ? lit : glass;
        R(i - 1, f - 1, 4, 6, INK); R(i, f, 2, 4, c); if (i < x + w - side) { R(i - 1, f + 5, 4, 1, lt); }
        if (w >= 15 && rnd() < 0.45) { R(i - 2, f, 1, 5, paint); R(i + 3, f, 1, 5, paint); }
      }
      if (o.balcony && f + 14 < base - 14 && rnd() < 0.6) { R(x + 1, f + 6, w - 3, 1, '#6e4520'); for (let i = x + 1; i < x + w - 2; i += 2) R(i, f + 4, 1, 2, '#6e4520'); }
    }
    if (o.door !== false) {
      const d = x + Math.round((w - side) / 2) - 3;
      R(d - 1, base - 13, 8, 13, INK); R(d, base - 11, 6, 11, '#5b2f22'); R(d + 1, base - 12, 4, 1, '#5b2f22'); R(d + 1, base - 9, 2, 8, '#8a4a30'); R(d + 4, base - 6, 1, 1, '#ffd23f');
    }
    if (o.awning) awning(g, x - 2, base - 19, w + 3, o.awning);
  }
  function awning(g, x, y, w, col) {
    for (let i = 0; i < w; i++) {
      const s = Math.floor(i / 3) % 2, c = s ? '#fff4dc' : col;
      g.fillStyle = INK; g.fillRect(x + i, y - 1, 1, 7 + (i % 3 === 1 ? 1 : 0));
      g.fillStyle = c; g.fillRect(x + i, y, 1, 4); g.fillStyle = mix(c, INK, 0.25); g.fillRect(x + i, y + 4, 1, i % 3 === 1 ? 2 : 1);
    }
  }

  // ---- people: feet at (8, 20) of a 16x22 picture. They're all different; two frames each ----
  const SKIN = ['#f4c79a', '#d99a68', '#a86a42', '#7a4a30', '#eab58a'], HAIR = ['#2a1a18', '#5a3420', '#8a5a2a', '#c9c2b8', '#a8432a'];
  const CLOTH = ['#c8433a', '#2f8f9d', '#e0a030', '#3a6fb0', '#7a4a86', '#f3ead6', '#d9703a', '#5a6a80', '#d46a8a', '#274a78'];
  const HATS = ['none', 'none', 'straw', 'wrap', 'cap', 'scarf', 'wide', 'bald', 'bun'];
  function person(o, f) {
    const c = mk(16, 22), g = c.getContext('2d'), R = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    const k = o.small ? 2 : 0, wide = o.big ? 1 : 0, dk = mix(o.shirt, INK, 0.3);
    const L = 5 - wide, W = 6 + wide * 2, T = 11 + k;                     // left side, width, shoulders
    if (o.robe) { R(L, T, W, 9 - k, o.shirt); R(L + W - 2, T, 2, 9 - k, dk); R(L - 1, 18, W + 2, 1, o.shirt); R(L + 1, 19, 2, 1, INK); R(L + W - 3, 19, 2, 1, INK); R(L, T + 4, W, 1, o.trim); }
    else {
      R(L, T, W, 5, o.shirt); R(L + W - 2, T, 2, 5, dk); R(L, T + 4, W, 1, o.trim);
      R(L + 1, T + 5, 2, 4 - k - (f ? 1 : 0), o.pants); R(L + W - 3, T + 5, 2, 4 - k - (f ? 0 : 1), o.pants);
    }
    R(5, T - 5, 6, 5, o.skin); R(10, T - 5, 1, 5, mix(o.skin, INK, 0.25));
    if (!o.back) { R(6, T - 3, 1, 1, INK); R(9, T - 3, 1, 1, INK); } else R(5, T - 5, 6, 4, o.hair);
    if (o.hat !== 'bald') { R(5, T - 6, 6, 2, o.hair); R(5, T - 4, 1, 1, o.hair); }
    if (o.hat === 'straw') { R(3, T - 6, 10, 1, '#e8c56e'); R(5, T - 8, 6, 2, '#f3dc94'); R(5, T - 7, 6, 1, '#c8433a'); }
    if (o.hat === 'wide') { R(2, T - 6, 12, 1, o.trim); R(5, T - 8, 6, 2, o.trim); }
    if (o.hat === 'wrap') { R(4, T - 7, 8, 3, o.trim); R(5, T - 8, 5, 1, o.trim); R(6, T - 6, 4, 1, mix(o.trim, '#ffffff', 0.45)); }
    if (o.hat === 'cap') { R(5, T - 7, 6, 2, o.trim); R(4, T - 5, 4, 1, mix(o.trim, INK, 0.3)); }
    if (o.hat === 'scarf') { R(4, T - 6, 8, 2, o.trim); R(4, T - 4, 1, 5, o.trim); R(11, T - 4, 1, 5, o.trim); }
    if (o.hat === 'bun') R(7, T - 8, 3, 2, o.hair);
    if (o.beard) R(6, T - 2, 4, 2, o.hair);
    const arm = (x, up) => { if (up) { R(x, T - 4, 1, 5, o.shirt); R(x, T - 5, 1, 1, o.skin); } else { R(x, T, 1, 4, dk); R(x, T + 4, 1, 1, o.skin); } };
    const A = o.act;
    arm(L - 1, A === 'carry' || A === 'cheer'); arm(L + W, A === 'carry' || (A === 'wave' && f) || (A === 'argue' && f) || A === 'cheer' || A === 'fish');
    if (A === 'wave' && f) R(L + W + 1, T - 6, 1, 2, o.skin);
    if (A === 'argue' && !f) { R(L - 3, T + 1, 3, 1, o.shirt); R(L - 4, T + 1, 1, 1, o.skin); }
    if (A === 'carry') { R(3, T - 13, 10, 6, INK); R(4, T - 12, 8, 4, o.load); R(4, T - 10, 8, 1, mix(o.load, INK, 0.35)); }
    if (A === 'sack') { R(L + W - 1, T - 2, 4, 5, '#c9a878'); R(L + W + 1, T - 2, 2, 5, '#a8845a'); }
    Content.outline(c, INK);
    if (A === 'fish') { g.fillStyle = '#6e4520'; for (let i = 0; i < 4; i++) g.fillRect(L + W + i, T - 6 - i, 1, 1); }
    c.sil = shape(c, '#666c85');
    return c;
  }
  function someone(act, more) {
    const o = Object.assign({ act, skin: pick(SKIN), hair: pick(HAIR), shirt: pick(CLOTH), trim: pick(CLOTH), pants: pick(['#4a3a50', '#5a3a28', '#33405a', '#8a6a48']), hat: act === 'carry' ? 'none' : pick(HATS), robe: rnd() < 0.35, big: rnd() < 0.2, beard: rnd() < 0.2, load: pick(['#c98d4e', '#e8a040', '#d9d0b8']) }, more);
    return [person(o, 0), person(o, 1)];
  }

  // ---- the painted layers. ox, oy: where the picture's corner goes, in screen pixels at the end of the ride ----
  let L = null;
  function sky() {
    const c = mk(320, HZ + 4), g = c.getContext('2d'), B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    const cols = ['#4aa9d8', '#6abfe0', '#8fd2e4', '#bfe0d8', '#f0e0b8', '#ffd9a0', '#ffc98a'], stops = [0, 14, 27, 40, 51, 61, 72];
    for (let y = 0; y < c.height; y++) for (let x = 0; x < 320; x += 2) {
      let i = 0; while (i < stops.length - 1 && y >= stops[i + 1]) i++;
      const k = i < stops.length - 1 ? (y - stops[i]) / (stops[i + 1] - stops[i]) : 0;
      g.fillStyle = cols[k > (B[(y & 3) * 4 + ((x >> 1) & 3)] + 0.5) / 16 ? i + 1 : i]; g.fillRect(x, y, 2, 1);
    }
    g.fillStyle = '#fff6d8'; for (let i = -11; i <= 11; i++) { const q = Math.round(Math.sqrt(121 - i * i)); g.fillRect(190 - q, 31 + i, q * 2, 1); }
    g.fillStyle = '#ffe7a8'; for (let i = -9; i <= 9; i++) { const q = Math.round(Math.sqrt(81 - i * i)); g.fillRect(190 - q, 31 + i, q * 2, 1); }
    return c;
  }

  // red rock standing in steps, with a canyon cut into it, and dunes at its foot
  function rocks() {
    const W = 420, H = 90, c = mk(W, H), g = c.getContext('2d');
    const BUTTES = [[-10, 60, 52], [66, 40, 72], [118, 22, 44], [146, 9, 66], [170, 62, 58], [246, 30, 74], [290, 20, 48], [318, 78, 70], [408, 40, 52]];     // [left, width, height]
    const BAND = ['#b8482e', '#c65a36', '#b8482e', '#de8248', '#a83e2c', '#c65a36', '#c65a36', '#ec9c5a'];
    const top = new Float32Array(W).fill(14 + 0);
    for (let x = 0; x < W; x++) for (const [l, w, h] of BUTTES) {
      const d = Math.min(x - l, l + w - x); if (d < -9) continue;
      const v = d >= 3 ? h - (d < 7 ? 3 : 0) : d >= 0 ? h * 0.8 : h * 0.42 * (1 + d / 9);
      top[x] = Math.max(top[x], v + (Math.sin(x * 1.7) + Math.sin(x * 0.63)) * 0.8);
    }
    for (let x = 0; x < W; x++) {
      const h = Math.round(top[x]), slope = (top[Math.min(W - 1, x + 3)] - top[Math.max(0, x - 3)]) / 6;
      const crack = Math.sin(x * 0.9) + Math.sin(x * 0.37 + 2) > 1.35, dark = slope < -0.9 ? 0.42 : crack ? 0.3 : slope > 0.9 ? -0.18 : 0;
      for (let y = H - h; y < H; y++) {
        const b = BAND[Math.floor((y + Math.sin(x * 0.06) * 1.6) / 3.2) % BAND.length];
        g.fillStyle = y === H - h ? '#f4b878' : dark > 0 ? mix(b, '#5a2038', dark) : dark < 0 ? mix(b, '#ffd9a0', -dark) : b;
        g.fillRect(x, y, 1, 1);
      }
    }
    // the canyon: open to the sky at the top, dark further down, one wall in the sun
    for (let y = 0; y < H; y++) {
      const v = 1 - y / H, m = Math.round(346 + Math.sin(y * 0.16) * 2 + Math.sin(y * 0.5)), w = Math.round(2 + v * v * 6), r = Math.max(1, w >> 1);
      for (let x = m - w - 2; x <= m + w + 2; x++) { if (H - y > top[x]) continue; g.fillStyle = x < m - r ? '#7e3038' : x > m + r ? '#f0a868' : '#4a1c36'; if (Math.abs(x - m) <= r && y < H * 0.55) g.clearRect(x, y, 1, 1); else g.fillRect(x, y, 1, 1); }
    }
    for (const [cx, w, h, a] of [[40, 120, 17, 0], [170, 150, 21, 0], [318, 130, 19, 0], [100, 130, 11, 1], [250, 150, 12, 1], [376, 96, 16, 1]]) {
      for (let x = Math.max(0, cx - w / 2); x < Math.min(W, cx + w / 2); x++) {
        const u = (x - cx) / (w / 2), y = Math.round(h * Math.pow(1 - Math.abs(u), 0.8 + (u > 0 ? 0.5 : 0)));
        g.fillStyle = u < 0.04 ? (a ? '#f4b766' : '#eda656') : (a ? '#d98a48' : '#cf7c42'); g.fillRect(x, H - y, 1, y);
        g.fillStyle = '#ffd690'; if (y > 2 && u < 0.04) g.fillRect(x, H - y, 1, 1);
      }
    }
    return { c, ox: -50, oy: HZ + 3 - H };
  }

  // the city on the other side of the harbor, climbing up its hill
  function city() {
    seed = 77;
    const W = 420, H = 100, c = mk(W, H), g = c.getContext('2d'), X0 = -60, base = 92, R = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    const wall = ['#f2dcb8', '#e8c096', '#dda072', '#f6ead2', '#d08860', '#ecce88', '#e4b4a0'], ink = '#6a3a44';
    const hill = (x) => 30 * Math.exp(-Math.pow((x - 300) / 82, 2)) + 13 * Math.exp(-Math.pow((x - 120) / 60, 2));
    const small = (x, y, w, h) => {
      const col = pick(wall), dk = mix(col, '#8a4450', 0.4), t = y - h, kind = rnd();
      R(x - 1, t - 1, w + 2, h + 1, ink); R(x, t, w, h, col); R(x + w - Math.max(2, w >> 2), t, Math.max(2, w >> 2), h, dk); R(x, t, w - 2, 1, '#fff4dc');
      if (kind < 0.24 && w > 7) { const r = (w >> 1) - 1, p = pick(['#2f8f9d', '#e0a030', '#c8604a']); for (let i = 0; i < r; i++) { const q = Math.round(Math.sqrt(r * r - i * i)); R(x + (w >> 1) - q - 1, t - i - 2, q * 2 + 2, 1, ink); R(x + (w >> 1) - q, t - i - 1, q * 2, 1, p); } R(x + (w >> 1), t - r - 3, 1, 3, ink); }
      else if (kind < 0.5) for (let i = 0; i < 4; i++) { const q = Math.round((w / 2 + 1) * (i + 1) / 4); R(x + w / 2 - q, t - 4 + i, q * 2, 1, i ? '#c8604a' : ink); }
      for (let f = t + 3; f < y - 3; f += 5) for (let i = x + 2; i < x + w - 2; i += 3) if (rnd() < 0.75) R(i, f, 1, 2, rnd() < 0.25 ? '#ffe08a' : '#7a4450');
    };
    for (let x = 0; x < W; x++) { const h = Math.round(hill(x)) + 5; R(x, base - h, 1, h, x > 352 ? '#dc9a58' : '#c98256'); }
    for (let r = 0; r < 5; r++) {
      const k = 1 - r / 4;
      for (let x = 2 + r * 3; x < 350;) { const w = 8 + Math.floor(rnd() * 9), y = Math.round(base - hill(x + w / 2) * k - 1), h = 9 + Math.floor(rnd() * (r === 4 ? 13 : 16)); small(x, y, w, h); x += w + (rnd() < 0.4 ? 3 : 0); }
      if (r === 0) {                                                     // what the city is proud of: the great hall on the hill, and its towers
        const m = 300, y = base - 40;
        for (const tx of [m - 34, m + 28]) { R(tx - 1, y - 26, 8, 40, ink); R(tx, y - 25, 6, 39, '#f6ead2'); R(tx + 4, y - 25, 2, 39, '#c99a80'); R(tx - 2, y - 13, 10, 2, '#c99a80'); R(tx + 2, y - 21, 2, 4, '#7a4450'); for (let i = 0; i < 9; i++) R(tx + 3 - (i >> 1) - 1, y - 35 + i, (i >> 1) * 2 + 2, 1, i < 2 ? ink : '#2f8f9d'); }
        R(m - 23, y - 9, 46, 26, ink); R(m - 22, y - 8, 44, 25, '#f6ead2'); R(m + 11, y - 8, 11, 25, '#d9b090'); for (let i = m - 19; i < m + 19; i += 6) { R(i, y - 2, 3, 9, '#7a4450'); R(i + 1, y - 3, 1, 1, '#7a4450'); }
        const rr = 18; for (let i = 0; i <= rr; i++) { const q = Math.round(Math.sqrt(rr * rr - i * i)); R(m - q - 1, y - 9 - i, q * 2 + 2, 1, ink); if (i < rr) { R(m - q, y - 9 - i, q * 2, 1, '#eeb23c'); R(m + q * 0.3, y - 9 - i, q * 0.7, 1, '#c07c34'); R(m - q * 0.65, y - 9 - i, Math.max(1, q * 0.22), 1, '#ffe9a0'); } }
        R(m - 1, y - 36, 2, 9, ink); R(m - 2, y - 38, 4, 3, '#ffe9a0');
      }
    }
    R(0, base - 6, W, 8, '#b87850'); R(0, base - 6, W, 1, '#f0cfa0'); for (let x = 4; x < W; x += 12) { R(x, base - 3, 6, 5, '#6a3a44'); R(x + 1, base - 4, 4, 1, '#6a3a44'); }     // the sea wall
    for (let x = 14; x < W; x += 17 + (x * 7) % 13) { R(x, base - 15, 1, 15, '#5a2c30'); R(x - 4, base - 1, 9, 2, '#5a2c30'); if (x % 3) { for (let i = 0; i < 9; i++) R(x + 1, base - 13 + i, 1 + (i >> 1), 1, x % 2 ? '#fff4dc' : '#e08a50'); } }
    return { c, ox: X0, oy: HZ + Math.round(EYE / 4) - base - 1 };
  }

  // the quay you're sailing to, with the town standing on it. It runs out to the left; on the right the harbor is open.
  const QX = -424, QY = -14, QB = HZ + EYE;      // the picture's corner, and the waterline of the quay
  let flags = [], stacks = [];
  function town() {
    seed = 5;
    const W = 660, H = QB - QY + 2, c = mk(W, H), g = c.getContext('2d'); g.translate(-QX, -QY);
    const R = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); }, end = 232;
    flags = []; stacks = [];
    // the back street, higher up and a little paler
    const TOPS = ['flat', 'dome', 'tile', 'crown', 'flat', 'cone'];
    for (let x = QX + 4; x < 150;) { const w = 16 + Math.floor(rnd() * 14), h = 50 + Math.floor(rnd() * 34) - (x > 80 ? 14 : 0); house(g, 97, { x, w, h, col: mix(pick(WALLS), '#e8b890', 0.45), top: pick(TOPS), door: false }); if (rnd() < 0.3) stacks.push([x + 4, 97 - h - 3]); x += w + 1 + Math.floor(rnd() * 3); }
    // the quay itself: paving seen from above, then the wall down to the water
    R(QX, 95, end - QX, 18, '#e2bd88'); R(QX, 95, end - QX, 2, '#b98a60');
    for (let i = 0; i < 5; i++) for (let x = QX; x < end; x += 9 + i * 2) R(x + (i % 2) * 5, 98 + i * 3, 6 + i, 1, i % 2 ? '#cfa470' : '#f2d4a4');
    R(QX, 112, end - QX, 1, '#fbe6bc'); R(QX, 113, end - QX, 11, '#a86a48'); R(QX, 122, end - QX, 2, '#6e4038');
    for (let y = 0; y < 3; y++) for (let x = QX - (y % 2) * 6; x < end; x += 12) { R(x, 113 + y * 3, 1, 3, '#7e4a3a'); R(x + 2, 114 + y * 3, 4, 1, '#c4845a'); } for (let y = 1; y < 3; y++) R(QX, 112 + y * 3, end - QX, 1, '#7e4a3a');
    R(end, 95, 2, 29, INK);
    // the front street
    const FRONT = [
      { x: 8, w: 30, h: 58, top: 'tile', col: '#f0d9b0', balcony: true, awning: '#c8433a' }, { x: 41, w: 18, h: 78, top: 'dome', col: '#e6b98a', paint: '#2f8f9d' },
      { x: 62, w: 34, h: 44, top: 'flat', col: '#d98f62', balcony: true, awning: '#2f8f9d' }, { x: 99, w: 22, h: 56, top: 'crown', col: '#f6e8cf' }, { x: 124, w: 26, h: 36, top: 'flat', col: '#e8c56e', awning: '#e0a030' },
      { x: -32, w: 36, h: 48, top: 'flat', col: '#c9744e', balcony: true, awning: '#e0a030' }, { x: -56, w: 21, h: 86, top: 'cone', col: '#f6e8cf', paint: '#c8433a' },
    ];
    for (let x = -60; x > QX + 10;) { const w = 18 + Math.floor(rnd() * 18); x -= w + 3; FRONT.push({ x, w, h: 34 + Math.floor(rnd() * 40), top: pick(TOPS), col: pick(WALLS), balcony: rnd() < 0.5, awning: rnd() < 0.5 ? pick(PAINT) : null }); }
    for (const o of FRONT) { house(g, 101, o); if (o.top === 'flat' || o.top === 'tile') stacks.push([o.x + o.w - 7, 101 - o.h - (o.top === 'tile' ? 8 : 3)]); if (o.top === 'dome') flags.push([o.x + (o.w >> 1), 101 - o.h - Math.round(o.w * 0.42) - 14, o.paint === '#2f8f9d' ? '#c8433a' : '#2f8f9d']); if (o.top === 'cone') flags.push([o.x + (o.w >> 1), 101 - o.h - Math.round(o.w * 1.1) - 8, '#ffd23f']); if (o.top === 'crown') flags.push([o.x + 4, 101 - o.h - 13, '#3a6fb0']); }
    for (const [x, y] of stacks) { R(x - 1, y - 6, 5, 8, INK); R(x, y - 5, 3, 7, '#b8683f'); }
    for (const [x, y] of flags) R(x, y, 1, 14, '#5b3818');
    // washing and little pennants strung across the street
    const string = (x0, y0, x1, y1, wash) => { const n = x1 - x0; for (let i = 0; i <= n; i++) { const u = i / n, y = Math.round(y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * 6); R(x0 + i, y, 1, 1, '#5b3818'); if (i % (wash ? 7 : 5) === 3 && i < n - 4) { const col = pick(wash ? ['#fff4dc', '#d46a8a', '#8fc4d4', '#e8c56e'] : PAINT); if (wash) { R(x0 + i - 1, y + 1, 5, 6, INK); R(x0 + i, y + 1, 3, 5, col); } else { R(x0 + i, y + 1, 3, 1, col); R(x0 + i + 1, y + 2, 1, 2, col); } } } };
    string(38, 54, 62, 66, true); string(96, 66, 124, 72); string(-35, 60, 8, 56); string(150, 74, 190, 78);
    // market stalls along the open end
    const stall = (x, w, col, goods) => {
      R(x, 84, 1, 22, '#5b3818'); R(x + w - 1, 84, 1, 22, '#5b3818'); R(x + 1, 90, w - 2, 9, '#7a4030');
      R(x - 1, 97, w + 2, 9, INK); R(x, 98, w, 7, '#a8683c'); R(x, 98, w, 1, '#d99a5e'); for (let i = x + 3; i < x + w; i += 5) R(i, 99, 1, 6, '#7a4628');
      for (let i = x + 1; i < x + w - 3; i += 4) { const q = goods[(i >> 2) % goods.length]; R(i, 95, 3, 3, INK); R(i, 95, 3, 2, q); R(i + 1, 94, 1, 1, q); }
      awning(g, x - 2, 82, w + 4, col);
    };
    stall(158, 25, '#c8433a', ['#e8a040', '#c8433a', '#f0d060']); stall(188, 22, '#2f8f9d', ['#d46a8a', '#f3ead6', '#7a4a86']);
    // the crane at the end of the quay
    R(218, 62, 5, 44, INK); R(219, 62, 3, 44, '#8a5a30'); R(214, 104, 13, 4, INK); R(215, 104, 11, 3, '#6e4520'); for (let i = 0; i < 24; i++) R(220 + i, 66 - Math.round(i * 0.75), 2, 3, i % 5 ? '#8a5a30' : INK);
    for (let i = 0; i < 12; i++) R(220 + i, 78 - i, 2, 1, '#5b3818');
    // things standing about: [kind, x, y]
    for (const [k, x, y] of [['crate', 132, 108], ['crate', 141, 108], ['crate', 136, 101], ['barrel', 122, 109], ['barrel', 114, 108], ['sacks', 60, 109], ['crate', 32, 108], ['barrel', 24, 110], ['pots', 84, 109], ['crate', 206, 110], ['barrel', 213, 111], ['sacks', -14, 109], ['crate', -40, 108], ['crate', -31, 108], ['crate', -36, 101], ['barrel', -62, 109], ['pots', -90, 108], ['crate', -120, 109], ['sacks', -150, 109], ['barrel', -170, 109], ['crate', -210, 108], ['pots', -240, 109]]) thing(g, k, x, y);
    for (let x = QX + 10; x < end; x += 32) { R(x - 1, 108, 5, 6, INK); R(x, 109, 3, 4, '#5a4a58'); R(x, 109, 1, 4, '#8a7888'); }        // iron posts for the ropes
    return { c, ox: QX, oy: QY };
  }
  // y: where it stands
  function thing(g, kind, x, y) {
    const R = (a, b, w, h, col) => { g.fillStyle = col; g.fillRect(x + a, y + b, w, h); };
    if (kind === 'crate') { R(-1, -9, 11, 10, INK); R(0, -8, 9, 8, '#c08848'); R(0, -8, 9, 1, '#e8b878'); R(0, -5, 9, 1, '#8a5a30'); R(0, -2, 9, 1, '#8a5a30'); R(1, -8, 1, 8, '#8a5a30'); R(7, -8, 1, 8, '#8a5a30'); }
    if (kind === 'barrel') { R(-1, -9, 9, 10, INK); R(0, -8, 7, 8, '#9a5c34'); R(1, -8, 2, 8, '#c4844c'); R(0, -6, 7, 1, '#5a5468'); R(0, -2, 7, 1, '#5a5468'); }
    if (kind === 'sacks') { R(-1, -6, 9, 7, INK); R(7, -5, 8, 6, INK); R(2, -10, 8, 5, INK); R(0, -5, 7, 5, '#d9bc8a'); R(8, -4, 6, 4, '#c9a878'); R(3, -9, 6, 4, '#e8d0a4'); }
    if (kind === 'pots') for (const [a, h, c] of [[0, 8, '#c8604a'], [8, 6, '#2f8f9d'], [15, 9, '#e0a030']]) { R(a - 1, -h, 7, h + 1, INK); R(a, -h + 1, 5, h - 1, c); R(a, -h + 1, 1, h - 1, mix(c, '#ffffff', 0.5)); R(a + 1, -h - 1, 3, 1, INK); }
  }

  // ships. (w/2, h) is the middle of the waterline
  function ship() {
    const c = mk(92, 100), g = c.getContext('2d'), R = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    for (let i = 0; i < 18; i++) { const l = 5 + Math.round(i * i * 0.045), r = 88 - Math.round(i * i * 0.03) - (i < 5 ? 0 : 1); R(l, 80 + i, r - l, 1, i < 2 ? '#e8b060' : i === 6 ? '#2f8f9d' : i === 7 ? '#2f8f9d' : i % 4 === 3 ? '#6e3c28' : '#96542f'); }
    R(66, 70, 22, 10, '#96542f'); R(66, 70, 22, 2, '#e8b060'); for (let i = 69; i < 86; i += 5) R(i, 74, 3, 3, '#ffd98a');
    for (let x = 14; x < 62; x += 8) R(x, 89, 3, 3, '#3a1c1c');
    for (const [x, t] of [[28, 6], [56, 0]]) {
      R(x, t, 2, 80, '#6e4520');
      for (const [y, w, h] of [[t + 10, 24, 24], [t + 38, 30, 30]]) { R(x + 1 - w / 2, y - 1, w, 2, '#5b3818'); for (let i = 0; i < h; i++) { const b = Math.round(Math.sin(i / h * Math.PI) * 3), k = Math.floor(i / 6) % 2; R(x + 1 - w / 2 + b, y + 1 + i, w - 1, 1, k ? '#e07a4a' : '#fff0d4'); R(x + 1 + w / 2 - 6 + b, y + 1 + i, 5, 1, k ? '#b8543a' : '#e0c4a0'); } }
    }
    Content.outline(c, INK);
    g.fillStyle = '#5b3818'; for (let i = 0; i < 26; i++) { g.fillRect(28 - i, 8 + i * 2.8, 1, 2); g.fillRect(58 + i, 4 + i * 2.6, 1, 2); }
    return { c, ax: 46, ay: 97 };
  }
  function small(col, sail) {
    const c = mk(48, 44), g = c.getContext('2d'), R = (x, y, w, h, k) => { g.fillStyle = k; g.fillRect(x, y, w, h); };
    for (let i = 0; i < 9; i++) { const q = 2 + Math.round(i * i * 0.11); R(q, 32 + i, 48 - q * 2, 1, i < 2 ? mix(col, '#ffffff', 0.45) : i === 4 ? '#fff0d4' : col); }
    R(1, 30, 4, 3, col); R(43, 30, 4, 3, col);
    if (sail) { R(22, 2, 2, 31, '#6e4520'); for (let i = 0; i < 25; i++) { R(25, 4 + i, 1 + Math.round(i * 0.7), 1, i % 8 < 4 ? sail : '#fff0d4'); if (i > 4) R(21 - Math.round(i * 0.45), 4 + i, Math.round(i * 0.45), 1, mix(sail, INK, 0.2)); } }
    else { R(8, 27, 9, 5, '#c08848'); R(8, 27, 9, 1, '#e8b878'); R(18, 28, 7, 4, '#d9bc8a'); }
    Content.outline(c, INK);
    return { c, ax: 24, ay: 40 };
  }

  let crowd = [], onPier = [], boats = [], gull = null;
  function build() {
    if (L) return;
    const near = town(); near.sil = shape(near.c, '#666c85');
    const far = city(); far.sil = shape(far.c, '#8b91a8');
    const back = rocks(); back.sil = shape(back.c, '#a3a8ba');
    // the quay upside down, for the water in front of it
    const flip = mk(near.c.width, 46), fg = flip.getContext('2d'); fg.scale(1, -1); fg.drawImage(near.c, 0, -(near.c.height - 2));
    L = { sky: sky(), near, far, back, flip };
    seed = 311;
    // on the quay. walk: [from, to] and speed; the rest stand where they are
    crowd = [];
    const add = (x, y, act, more) => crowd.push(Object.assign({ x, y, act, f: rnd() * 6, pic: someone(act, more) }));
    const goes = (a, b, y, v, act, more) => { const p = { x: a + rnd() * (b - a), a, b, y, v: v * (rnd() < 0.5 ? -1 : 1), act: 'walk', f: rnd() * 6, pic: someone(act || 'none', more) }; p.back = p.pic.map((c) => { const m = mk(16, 22), g = m.getContext('2d'); g.translate(16, 0); g.scale(-1, 1); g.drawImage(c, 0, 0); m.sil = shape(m, '#666c85'); return m; }); crowd.push(p); };
    for (const [a, b, y, v, act, more] of [[-60, 120, 104, 13, 'carry'], [10, 200, 111, 15, 'carry'], [-20, 90, 107, 10, 'sack'], [40, 214, 108, 12], [70, 180, 105, 9], [-90, 40, 110, 14], [90, 205, 111, 30, 'none', { small: true, robe: false, big: false }], [80, 200, 110, 27, 'none', { small: true, robe: false, big: false }], [-200, -40, 107, 12, 'carry'], [-260, -80, 110, 14], [-300, -140, 105, 11, 'sack'], [-20, 60, 103, 8]]) goes(a, b, y, v, act, more);
    for (const [x, y, act, more] of [[10, 105, 'none'], [20, 104, 'argue'], [46, 107, 'none'], [52, 108, 'cheer'], [73, 106, 'argue'], [98, 104, 'none'], [107, 105, 'none', { robe: true }], [129, 107, 'none'], [152, 106, 'none', { back: true }], [166, 107, 'none', { back: true }], [176, 107, 'argue', { back: true }], [192, 108, 'none', { back: true }], [203, 107, 'none', { back: true, hat: 'straw' }], [226, 110, 'wave'], [4, 112, 'wave', { hat: 'wide' }], [80, 112, 'wave'], [-22, 106, 'argue'], [-50, 107, 'none'], [-76, 106, 'none'], [-82, 107, 'none'], [-110, 106, 'wave'], [-134, 105, 'none'], [-160, 106, 'argue'], [-190, 107, 'none'], [-224, 106, 'none'], [-262, 107, 'wave'], [14, 112, 'fish'], [98, 112, 'fish', { hat: 'straw' }], [-70, 112, 'fish']]) add(x, y, act, more);
    crowd.push({ x: 171, y: 98, act: 'none', f: 0, pic: someone('cheer'), half: true }, { x: 199, y: 98, act: 'argue', f: 2, pic: someone('argue'), half: true });    // the stallholders, behind their counters
    // on the dock itself: x is sideways from its middle, z how far off, both at the end of the ride
    onPier = [];
    for (const [x, z, what, more] of [[-19, 0.98, 'none', { back: true }], [21, 0.94, 'wave', { hat: 'straw', shirt: '#c8433a' }], [-24, 0.93, 'barrel'], [-27, 0.89, 'crate'], [25, 0.89, 'fish', { hat: 'cap', shirt: '#e0a030' }], [27, 0.81, 'crate'], [-25, 0.8, 'argue', { shirt: '#2f8f9d', robe: true }]]) {
      if (what === 'barrel' || what === 'crate') { const c = mk(16, 22); thing(c.getContext('2d'), what, 4, 20); c.sil = shape(c, '#666c85'); onPier.push({ x, z, pic: [c, c], f: 0 }); }
      else onPier.push({ x, z, pic: someone(what, more), f: rnd() * 6, act: what });
    }
    const big = ship(), pics = { a: small('#3a6fb0', '#e0a030'), b: small('#c8433a', '#c8604a'), c: small('#2f8f9d'), d: small('#8a5a30', '#7a4a86'), e: small('#e0a030') };
    for (const p of [big, ...Object.values(pics)]) p.sil = shape(p.c, '#666c85');
    // [picture, sideways, depth at the end, rower]: the ones with a depth below zero have gone past you by then
    boats = [[pics.d, 262, 3.1], [pics.a, 176, 2.6], [pics.b, 330, 2.3], [big, 163, 1.36], [pics.a, 172, 1.1], [pics.e, -92, 0.9, 1], [pics.c, 128, 0.8, 1], [pics.b, -132, 0.78], [pics.c, -150, 0.1, 1], [pics.d, 150, -0.25], [pics.a, -120, -0.6]]
      .map(([p, x, z, row], i) => ({ p, x, z, i, who: row ? someone(i % 2 ? 'wave' : 'none', { hat: i % 2 ? 'wide' : 'straw' }) : null }));
    gull = [0, 1].map((f) => { const c = mk(9, 5), g = c.getContext('2d'); g.fillStyle = '#ffffff'; g.fillRect(3, 2, 3, 1); if (f) { g.fillRect(0, 0, 2, 1); g.fillRect(2, 1, 1, 1); g.fillRect(7, 0, 2, 1); g.fillRect(6, 1, 1, 1); } else { g.fillRect(1, 3, 2, 1); g.fillRect(6, 3, 2, 1); g.fillRect(0, 4, 1, 1); g.fillRect(8, 4, 1, 1); } return c; });
  }

  // ---- the picture ----
  // a layer comes in as a shape (0..1) and then takes on its colours (0..1); haze is what stays grey even at the end
  function paint(g, img, sil, x, y, w, h, show, colour, haze) {
    if (show <= 0) return;
    const grey = 1 - colour * (1 - haze);
    if (show < 1 || grey >= 1) { g.globalAlpha = show; g.drawImage(sil, x, y, w, h); }
    else { g.drawImage(img, x, y, w, h); if (grey > 0.01) { g.globalAlpha = grey; g.drawImage(sil, x, y, w, h); } }
    g.globalAlpha = 1;
  }

  const black = (t) => clamp(Math.max(1 - t / 1.1, (t - OUT) / 1.2));      // fading in, and out at the end
  const away = (t) => 2.4 * Math.pow(1 - clamp((t - 0.5) / (STILL - 0.5)), 1.55);       // how far there is still to go
  function draw(g, t, parts) {
    build();
    g.imageSmoothingEnabled = false;
    const D = away(t), q = (v) => Math.round(v * 4) / 4;
    const day = span(t, 9.5, 15);
    g.fillStyle = FOG; g.fillRect(0, 0, 320, 180);
    if (day > 0) { g.globalAlpha = day; g.drawImage(L.sky, 0, 0); g.globalAlpha = 1; }

    const layer = (l, z, show, colour, haze) => { const s = z / (z + D); paint(g, l.c, l.sil, q(CX + (l.ox - CX) * s), q(HZ + (l.oy - HZ) * s), q(l.c.width * s), q(l.c.height * s), show, colour, haze); return s; };
    layer(L.back, 11, span(t, 6.5, 9.5), span(t, 10.5, 15), 0.1);
    for (let i = 0; i < 9 && day > 0.4; i++) if (i < 5) bird(g, t, i, day);
    const cs = layer(L.far, 4, span(t, 4.8, 8), span(t, 9, 13.5), 0.06);

    // the water: the ride's blues, with the warm shore lying in it
    const wy = HZ + EYE / (4 + D) - 0.5, sea = ['#86cfd6', '#5cc0dc', '#46a8dc', '#3a93d4', '#2f7fc6'], wet = span(t, 5.5, 11);
    g.fillStyle = mix(FOG, '#a4acbc', span(t, 2, 5)); g.fillRect(0, q(wy), 320, 180 - q(wy));
    if (wet > 0) { g.globalAlpha = wet; [0, 6, 17, 38, 66].forEach((y, n) => { g.fillStyle = sea[n]; g.fillRect(0, q(wy + y), 320, 180 - q(wy + y)); }); g.globalAlpha = 1; }
    if (wet > 0) for (let j = 0; j < 9; j++) { g.globalAlpha = wet * 0.4 * (1 - j / 9); g.drawImage(L.far.c, 0, 84 - j * 5, L.far.c.width, 2, q(CX + (L.far.ox - CX) * cs + Math.sin(t * 1.4 + j * 1.3) * 1.5), q(wy + j * 1.5), q(L.far.c.width * cs), 1.5); }
    g.globalAlpha = 1;

    const list = boats.map((b) => ({ z: b.z + D, b })).filter((o) => o.z > 0.28).sort((a, b) => b.z - a.z);
    const boat = ({ z, b }) => {
      const s = 1 / z, x = CX + b.x * s, y = HZ + EYE * s + Math.sin(t * 1.5 + b.i * 2) * 0.8 * s, show = span(t, 1.6 + Math.min(z, 3) * 0.9, 3.6 + Math.min(z, 3) * 1.1) * clamp((z - 0.28) * 5), col = span(t, 5 + z, 9.5 + z), k = b.p.c.width;
      if (x < -60 * s - 20 || x > 340 + 60 * s) return;
      g.fillStyle = 'rgba(30,60,110,' + (0.3 * show).toFixed(2) + ')'; g.fillRect(q(x - k * 0.4 * s), q(y - s), q(k * 0.8 * s), q(3 * s));
      if (b.who) { const p = b.who[Math.floor(t * 3 + b.i) % 2]; paint(g, p, p.sil, q(x + 3 * s), q(y - 28 * s), 16 * s, 22 * s, show, col, 0); }
      paint(g, b.p.c, b.p.sil, q(x - b.p.ax * s), q(y - b.p.ay * s), q(k * s), q(b.p.c.height * s), show, col, 0);
      if (wet > 0.3) { g.fillStyle = 'rgba(232,246,255,0.75)'; const o = Math.floor(t * 2 + b.i) % 2; g.fillRect(q(x - (k * 0.3 - o) * s), q(y + s), q(k * 0.2 * s), q(s)); g.fillRect(q(x + (k * 0.1 - o) * s), q(y + s), q(k * 0.2 * s), q(s)); }
    };
    list.filter((o) => o.b.z > 1).forEach(boat);

    quay(g, t, D, q, wet);
    ripples(g, t, wet, q);
    pier(g, t, D, q);
    list.filter((o) => o.b.z <= 1).forEach(boat);
    for (let i = 5; i < 9 && day > 0.4; i++) bird(g, t, i, day);

    const k = t < 5 ? 1.05 - 0.45 * span(t, 1.8, 5) : 0.6 - 0.62 * span(t, 5, 15.5);
    if (k > 0.05) parts.fog(g, k, t + 14);
    parts.self(g, t + 14);
    if (t < 3.2) { const over = 1 - span(t, 1.2, 3.2); if (over > 0.05) parts.fog(g, over * 1.1, t + 14); }
    const dark = black(t);
    if (dark > 0) { g.fillStyle = 'rgba(0,0,0,' + dark.toFixed(3) + ')'; g.fillRect(0, 0, 320, 180); }
  }

  function quay(g, t, D, q, wet) {
    const s = 1 / (1 + D), show = span(t, 2.2, 5), col = span(t, 7, 11.5), X = (x) => q(CX + (x - CX) * s), Y = (y) => q(HZ + (y - HZ) * s);
    if (show <= 0) return;
    if (wet > 0) for (let j = 0; j < 23; j++) { g.globalAlpha = wet * 0.36 * (1 - j / 25); g.drawImage(L.flip, 0, j * 2, L.flip.width, 2, X(QX + Math.sin(t * 1.7 + j * 0.9) * (0.5 + j * 0.07)), Y(QB + j * 1.2), q(L.flip.width * s), q(1.2 * s) + 0.25); }
    g.globalAlpha = 1;
    // smoke behind the roofs' edge, so it seems to come from the chimneys
    if (col > 0.2) for (let i = 0; i < stacks.length; i += 2) for (let k = 0; k < 4; k++) {
      const u = (t * 0.16 + k / 4 + i * 0.13) % 1, r = 2 + u * 5; g.globalAlpha = col * 0.5 * (1 - u); g.fillStyle = u < 0.3 ? '#f4e6dc' : '#e4d2cc';
      const x = stacks[i][0] + 1 + Math.sin(u * 5 + i) * 2 + u * 9, y = stacks[i][1] - 8 - u * 24; g.fillRect(X(x - r), Y(y - r * 0.6), q(r * 2 * s), q(r * 1.2 * s)); g.fillRect(X(x - r * 0.6), Y(y - r), q(r * 1.2 * s), q(r * 2 * s));
    }
    g.globalAlpha = 1;
    const half = crowd.filter((p) => p.half), rest = crowd.filter((p) => !p.half);
    paint(g, L.near.c, L.near.sil, X(QX), Y(QY), q(L.near.c.width * s), q(L.near.c.height * s), show, col, 0);
    if (show < 1) return;
    for (const [i, [x, y, c]] of flags.entries()) for (let k = 0; k < 9; k++) { g.fillStyle = mix('#666c85', k === 8 ? mix(c, INK, 0.3) : c, col); g.fillRect(X(x + 1 + k), Y(y + Math.sin(t * 6 - k * 0.8 + i) * (k / 6)), q(s) + 0.25, q(5 * s)); }
    // the load on the crane, going up and down
    const drop = 22 + Math.sin(t * 0.5) * 16; g.fillStyle = mix('#666c85', '#5b3818', col); g.fillRect(X(243), Y(50), q(s), q(drop * s)); g.fillStyle = mix('#666c85', INK, col); g.fillRect(X(238), Y(50 + drop), q(11 * s), q(9 * s)); g.fillStyle = mix('#666c85', '#c08848', col); g.fillRect(X(239), Y(51 + drop), q(9 * s), q(7 * s)); g.fillStyle = mix('#666c85', '#8a5a30', col); g.fillRect(X(239), Y(54 + drop), q(9 * s), q(s));
    for (const p of half) { const c = p.pic[Math.floor(t * 2 + p.f) % 2]; g.drawImage(col > 0.5 ? c : c.sil, 0, 0, 16, 16, X(p.x - 8), Y(p.y - 20), q(16 * s), q(16 * s)); }
    for (const p of rest) {
      let x = p.x, set = p.pic, rate = p.act === 'argue' ? 3.4 : p.act === 'wave' ? 3 : 0;
      if (p.v) { const w = p.b - p.a, u = (((p.x - p.a) + p.v * t) % (2 * w) + 2 * w) % (2 * w); x = p.a + (u < w ? u : 2 * w - u); if ((u < w) === (p.v > 0)) set = p.back; rate = Math.abs(p.v) * 0.42; }
      p.now = x; p.img = set[Math.floor(t * rate + p.f) % 2];
    }
    rest.sort((a, b) => a.y - b.y);
    for (const p of rest) {
      const x = X(p.now - 8); if (x > 320 || x < -20) continue;
      if (col > 0) { g.fillStyle = 'rgba(90,50,30,' + (0.28 * col).toFixed(2) + ')'; g.fillRect(X(p.now - 5), Y(p.y - 0.5), q(10 * s), q(1.5 * s)); }
      paint(g, p.img, p.img.sil, x, Y(p.y - 20), q(16 * s), q(22 * s), 1, col, 0);
      if (p.act === 'fish' && col > 0.3) { g.fillStyle = 'rgba(255,244,220,0.8)'; g.fillRect(X(p.now + 7), Y(p.y - 19), 0.5, q(33 * s)); g.fillStyle = '#c8433a'; g.fillRect(X(p.now + 6.5), Y(QB + 7 + Math.sin(t * 2 + p.f)), q(2 * s), q(2 * s)); }
    }
  }

  // the dock: planks on posts, from the quay toward you
  const DECK = 36, HALF = 31;
  function pier(g, t, D, q) {
    const show = span(t, 1.8, 4.4), col = span(t, 6.5, 11), a = 0.76 + D, b = 1.02 + D;
    if (show <= 0) return;
    const c = (h) => (col >= 1 ? h : mix('#666c85', h, col));
    g.globalAlpha = show;
    const y0 = HZ + DECK / b, y1 = HZ + DECK / a, drop = 10 / a;
    for (const z of [0.98, 0.87, 0.76]) for (const sd of [-1, 1]) { const s = 1 / (z + D), x = CX + sd * (HALF - 1) * s; g.fillStyle = c(INK); g.fillRect(q(x - 2 * s), q(HZ + (DECK - 7) * s), q(4 * s), q(19 * s)); g.fillStyle = c('#8a5a30'); g.fillRect(q(x - s), q(HZ + (DECK - 6) * s), q(2 * s), q(17 * s)); g.fillStyle = c('#c08848'); g.fillRect(q(x - s), q(HZ + (DECK - 6) * s), q(2 * s), q(s)); }
    for (let y = Math.floor(y0 * 2) / 2; y < y1; y += 0.5) {
      const z = DECK / (y + 0.25 - HZ), w = HALF / z, n = Math.floor((z - D) * 26);
      g.fillStyle = c((z - D) * 26 - n < 0.16 ? '#6e4030' : ['#c08a52', '#b47c46', '#cb965c'][((n % 3) + 3) % 3]); g.fillRect(q(CX - w), y, q(w * 2), 0.5);
    }
    g.fillStyle = c(INK); g.fillRect(q(CX - HALF / a), q(y1), q(2 * HALF / a), q(4 / a)); g.fillStyle = c('#8f5c2e'); g.fillRect(q(CX - HALF / a + 1), q(y1), q(2 * HALF / a - 2), q(2.6 / a));
    g.fillStyle = 'rgba(30,40,80,' + (0.35 * col).toFixed(2) + ')'; g.fillRect(q(CX - (HALF - 3) / a), q(y1 + 4 / a), q(2 * (HALF - 3) / a), q(drop - 4 / a));
    g.globalAlpha = 1;
    for (const p of onPier.slice().sort((m, n) => n.z - m.z)) { const s = 1 / (p.z + D), im = p.pic[Math.floor(t * (p.act === 'none' ? 0 : 3) + p.f) % 2]; paint(g, im, im.sil, q(CX + p.x * s - 8 * s), q(HZ + DECK * s - 20 * s), q(16 * s), q(22 * s), show, col, 0); }
  }

  // coming toward you now, and sliding under the boat
  function ripples(g, t, wet, q) {
    if (wet <= 0) return;
    const s = 1 / (1 + away(t)), wall = HZ + EYE * s + 1, end = CX + (234 - CX) * s;      // none of them on the quay
    for (let r = 0; r < 15; r++) {
      const f = (r / 15 + t * 0.018 + (2.4 - away(t)) * 0.5) % 1, y = HZ + 14 + f * f * 92;
      for (let n = 0; n < 6; n++) { const x = ((n * 71 + r * 43) % 344) - 12; if (y < wall && x < end) continue; g.fillStyle = (n + r) % 3 ? 'rgba(220,244,250,' + (0.6 * wet).toFixed(2) + ')' : 'rgba(255,214,150,' + (0.55 * wet).toFixed(2) + ')'; g.fillRect(q(x), q(y), Math.round(3 + f * 13), 1); }
    }
  }
  function bird(g, t, i, day) {
    const v = 7 + (i * 5) % 9, x = ((i * 67 + t * v * (i % 2 ? 1 : -1)) % 350 + 350) % 350 - 15, y = 14 + (i * 23) % 44 + Math.sin(t * 0.8 + i) * 5, s = i < 5 ? 0.75 : 1.25;
    g.globalAlpha = clamp((day - 0.4) * 2); g.drawImage(gull[Math.floor(t * 5 + i * 1.7) % 6 < 3 ? 0 : 1], Math.round(x * 4) / 4, Math.round(y * 4) / 4, 9 * s, 5 * s); g.globalAlpha = 1;
  }

  // it comes up as the fog clears and goes down with the picture at the end
  let nextGull = 0, nextVoice = 0, bells = 0;
  function sound(dt, t) {
    if (t < 0.1) { nextGull = 6; nextVoice = 8; bells = 0; }
    const over = 1 - span(t, OUT, OUT + 1.2), near = (0.25 * span(t, 2, 8) + 0.75 * span(t, 7, STILL)) * over;
    Sound.hush(span(t, 0, 4) * over); Sound.setHarbor(near);
    if (t > nextGull && t < OUT - 1) { Sound.gull(0.4 + 0.6 * near); nextGull = t + 2.6 + Math.random() * 3; }
    if (t > nextVoice && t < OUT - 0.5) { Sound.voice(near); nextVoice = t + 0.35 + Math.random() * 0.8; }
    if (t > 12.5 && !bells) { bells = 1; Sound.bell(1); }
  }

  return { LENGTH, build, draw, sound, black, _test: { away, crowd: () => crowd, layers: () => L } };
})();
