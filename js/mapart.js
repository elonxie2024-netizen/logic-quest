// The map screen's pictures: the island seen from above with a little ocean around it, grey fog beyond that,
// and a compass rose. Both are painted pixel by pixel (map pixels are half a game pixel) and cached.
const MapArt = (() => {
  const S = 2; // map pixels per game pixel
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => v / 16);
  const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const hash = (x, y, s) => { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 2246822519)) >>> 0; h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  function vnoise(x, y, sc, s) {
    const gx = x / sc, gy = y / sc, x0 = Math.floor(gx), y0 = Math.floor(gy), fx = gx - x0, fy = gy - y0;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const a = hash(x0, y0, s), b = hash(x0 + 1, y0, s), c = hash(x0, y0 + 1, s), d = hash(x0 + 1, y0 + 1, s);
    return (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy;
  }

  const cache = {};
  // iw x ih game pixels of map: the whole world, fogged outside a ring of ocean around the island
  function map(iw, ih) {
    if (World.place === 'port') return port(iw, ih);
    const key = iw + 'x' + ih;
    if (cache[key]) return cache[key];
    const w = iw * S, h = ih * S;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    const img = g.createImageData(w, h), d = img.data;
    const put = (i, col) => { d[i * 4] = col[0]; d[i * 4 + 1] = col[1]; d[i * 4 + 2] = col[2]; d[i * 4 + 3] = 255; };
    const sea = rgb('#a8dcef'), seaLine = rgb('#7dbcd9'), seaDeep = rgb('#93cfe6');
    const sand = rgb('#efd998'), sandDk = rgb('#dcc17a'), grass = rgb('#86c46b'), grassDk = rgb('#6fb25b'), ink = rgb('#4a3220');
    const fogA = rgb('#b4b8c0'), fogB = rgb('#a0a5ae'), fogC = rgb('#c8ccd2');
    const sx = World.W / w, sy = World.H / h;
    const wat = (mx, my) => World.isWater(Math.max(0, Math.min(w - 1, mx)) * sx | 0, Math.max(0, Math.min(h - 1, my)) * sy | 0);
    for (let my = 0; my < h; my++) {
      for (let mx = 0; mx < w; mx++) {
        const i = my * w + mx, wx = (mx + 0.5) * sx | 0, wy = (my + 0.5) * sy | 0;
        const dl = World.distToLand(wx, wy);
        // where the fog starts: a ragged ring about 30 world pixels out from the coast
        const edge = 30 + 22 * (vnoise(mx, my, 14, 4) - 0.5) + 10 * (vnoise(mx, my, 5, 8) - 0.5);
        const f = (dl - edge) / 9 + (vnoise(mx, my, 3, 2) - 0.5) * 0.25;
        if (f > BAYER[(my & 3) * 4 + (mx & 3)] || f > 1) {
          const n = vnoise(mx, my, 9, 21) * 0.6 + vnoise(mx, my, 3, 22) * 0.4;
          put(i, n < 0.38 ? fogB : n > 0.64 ? fogC : fogA);
          continue;
        }
        if (!World.isWater(wx, wy)) {
          const coast = wat(mx - 1, my) || wat(mx + 1, my) || wat(mx, my - 1) || wat(mx, my + 1);
          if (coast) { put(i, ink); continue; }
          const onSand = World.distToWater(wx, wy) < World.sandWidth(wx, wy);
          const n = hash(mx, my, 3);
          if (onSand) put(i, n < 0.12 ? sandDk : sand);
          else put(i, vnoise(mx, my, 16, 6) > 0.58 || n < 0.05 ? grassDk : grass);
        } else {
          // calm water with a few ripple lines running parallel to the coast
          const band = dl % 9;
          const ripple = (dl > 4 && band < 1.1 && (mx + my) % 4 < 3) || (dl > 14 && band > 4.4 && band < 5.2 && (mx >> 1) % 3 === 0);
          put(i, ripple ? seaLine : (hash(mx, my, 9) < 0.03 ? seaDeep : sea));
        }
      }
    }
    g.putImageData(img, 0, 0);
    // little tree and rock marks
    for (const o of World.objects) {
      if (o.type !== 'palm' && o.type !== 'tree' && o.type !== 'rock') continue;
      const mx = Math.round(o.x / sx), my = Math.round(o.y / sy);
      if (o.type === 'rock') { g.fillStyle = '#7b7f8a'; g.fillRect(mx - 1, my - 1, 3, 2); }
      else { g.fillStyle = '#2f7a3d'; g.fillRect(mx - 1, my - 2, 3, 3); g.fillStyle = '#4a3220'; g.fillRect(mx, my + 1, 1, 1); }
    }
    cache[key] = c;
    return c;
  }
  // The dock: only the stretch of street you can reach, everything around it still in the fog.
  // at(): where a spot in the world lies on the map
  const frame = (iw, ih) => { const k = (iw - 16) / World.W; return { k, x: 8, y: Math.round((ih - World.H * k) / 2) - 4 }; };
  function at(p, iw, ih) {
    if (World.place !== 'port') return { x: p.x / World.W * iw, y: p.y / World.H * ih };
    const f = frame(iw, ih); return { x: f.x + p.x * f.k, y: f.y + p.y * f.k };
  }
  function port(iw, ih) {
    const key = 'port' + iw + 'x' + ih;
    if (cache[key]) return cache[key];
    const w = iw * S, h = ih * S, c = document.createElement('canvas'), f = frame(iw, ih); c.width = w; c.height = h;
    const g = c.getContext('2d'), R = (x, y, a, b, col) => { g.fillStyle = col; g.fillRect(x, y, a, b); };
    const X = (v) => Math.round((f.x + v * f.k) * S), Y = (v) => Math.round((f.y + v * f.k) * S), ink = '#4a3220';
    const box = (x0, y0, x1, y1, col) => { R(X(x0), Y(y0), X(x1) - X(x0), Y(y1) - Y(y0), ink); R(X(x0) + 1, Y(y0) + 1, X(x1) - X(x0) - 2, Y(y1) - Y(y0) - 2, col); };
    R(0, 0, w, h, '#dca868'); R(0, Y(Port.QUAY), w, h, '#a8dcef');
    for (let y = Y(Port.QUAY) + 5; y < h; y += 6) for (let x = (y * 5) % 17; x < w; x += 19) R(x, y, 6, 1, '#7dbcd9');
    box(-60, Port.BASE, World.W + 60, Port.QUAY + 2, '#efd998'); for (let i = 0; i < 90; i++) R(Math.floor(hash(i, 1, 5) * w), Y(Port.BASE) + 2 + Math.floor(hash(i, 2, 5) * (Y(Port.QUAY) - Y(Port.BASE) - 3)), 2, 1, '#dcc17a');
    const P = Port.PIER; box(P.x0 - 2, Port.QUAY - 2, P.x1 + 2, P.y1 + 4, '#b98448'); for (let y = Y(Port.QUAY) + 2; y < Y(P.y1); y += 2) R(X(P.x0) + 1, y, X(P.x1) - X(P.x0) - 1, 1, '#d9a566');
    for (const o of Port.HOUSES) { box(o.x, Port.BASE - o.h - 12, o.x + o.w, Port.BASE + 1, o.col); R(X(o.x) + 2, Y(Port.BASE) - 5, X(o.x + o.w) - X(o.x) - 4, 1, '#b8744e'); }
    box(346, 60, 536, Port.BASE, '#a8dcef'); for (let y = Y(66); y < Y(112); y += 5) for (let x = X(352) + (y % 11); x < X(526); x += 15) R(x, y, 5, 1, '#7dbcd9');
    box(538, 70, World.W + 10, Port.BASE, '#c8623c'); for (let x = X(544); x < X(634); x += 5) R(x, Y(78) + (x % 3) * 3, 3, 1, '#e89a62');
    box(Port.GATE.x - 20, 84, Port.GATE.x + 20, Port.BASE + 1, '#f0d9b0'); box(Port.GATE.x - 9, 94, Port.GATE.x + 9, Port.BASE + 1, '#7a4a28');
    for (const x of [383, 448]) box(x - 18, 124, x + 18, 139, x < 400 ? '#c8433a' : '#2f8f9d');
    const F = Port.FERRY; box(F.x - 40, F.y - 34, F.x + 40, F.y, '#d9a566');
    // fog, with a ragged edge a little way out from the street
    const cols = ['#b4b8c0', '#a0a5ae', '#c8ccd2'];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const wx = (x / S - f.x) / f.k, wy = (y / S - f.y) / f.k, away = Math.max(0, 6 - wx, wx - (World.W - 6), (72 - wy) * 0.9, (wy - 238) * 0.9);
      if (!away) continue;
      const v = (away - 10 - 26 * (vnoise(x, y, 14, 4) - 0.5) - 12 * (vnoise(x, y, 5, 8) - 0.5)) / 12 + (vnoise(x, y, 3, 2) - 0.5) * 0.25;
      if (v <= BAYER[(y & 3) * 4 + (x & 3)]) continue;
      const n = vnoise(x, y, 9, 21) * 0.6 + vnoise(x, y, 3, 22) * 0.4; R(x, y, 1, 1, n < 0.38 ? cols[1] : n > 0.64 ? cols[2] : cols[0]);
    }
    return (cache[key] = c);
  }


  // A compass rose, radius `r` game pixels, painted in map pixels. Cardinal spikes are long (north in red), the
  // diagonals short; each spike is dark on one side and light on the other so it looks faceted.
  let rose = null;
  function compass(r) {
    if (rose && rose.r === r) return rose.c;
    const R = r * S, size = Math.ceil(R * 2 + 2);
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    const g = c.getContext('2d');
    const img = g.createImageData(size, size), d = img.data, mid = size / 2;
    const put = (i, col) => { d[i * 4] = col[0]; d[i * 4 + 1] = col[1]; d[i * 4 + 2] = col[2]; d[i * 4 + 3] = 255; };
    const ink = rgb('#3b2614'), dark = rgb('#8a5a2b'), light = rgb('#f6e8b8'), gold = rgb('#d9a441'), disc = rgb('#efdca6');
    const redD = rgb('#9c2a1e'), redL = rgb('#e2574a');
    const ringR = R * 0.74, longL = R * 0.97, shortL = R * 0.62;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = x + 0.5 - mid, dy = y + 0.5 - mid, dist = Math.hypot(dx, dy), i = y * size + x;
        if (dist > R) continue;
        let col = null;
        if (dist <= ringR + 0.6) col = disc;                                   // parchment disc behind the rose
        if (Math.abs(dist - ringR) < 0.9) col = ink;                           // outer ring
        if (Math.abs(dist - ringR * 0.86) < 0.5 && ((Math.atan2(dy, dx) * 16 / Math.PI) % 1 + 1) % 1 < 0.5) col = dark; // tick marks
        // spikes: [angle, length, half width, is north]
        const spikes = [[Math.PI / 4, shortL, R * 0.1], [3 * Math.PI / 4, shortL, R * 0.1], [5 * Math.PI / 4, shortL, R * 0.1], [7 * Math.PI / 4, shortL, R * 0.1],
          [-Math.PI / 2, longL, R * 0.15, true], [0, longL, R * 0.15], [Math.PI / 2, longL, R * 0.15], [Math.PI, longL, R * 0.15]];
        for (const [a, L, hw, north] of spikes) {
          const u = dx * Math.cos(a) + dy * Math.sin(a), v = -dx * Math.sin(a) + dy * Math.cos(a);
          if (u < 0 || u > L) continue;
          const lim = hw * (1 - u / L);
          if (Math.abs(v) > lim) continue;
          const edge = Math.abs(v) > lim - 0.9 || u > L - 1.1;
          col = edge ? ink : v < 0 ? (north ? redD : dark) : (north ? redL : light);
        }
        if (dist < R * 0.12) col = dist < R * 0.12 - 0.9 ? gold : ink;         // centre boss
        if (col) put(i, col);
      }
    }
    g.putImageData(img, 0, 0);
    rose = { r, c };
    return c;
  }

  return { S, map, at, compass };
})();
