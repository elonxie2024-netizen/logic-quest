// The map screen's pictures: the island seen from above with a little ocean around it, grey fog beyond that,
// a compass rose, and the whole world with only the places you know clear of the fog. All are painted pixel by pixel (map pixels are half a game pixel) and cached.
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

  const cache = {}, worldOf = (place) => World.of(place), here = () => World.place;
  // iw x ih game pixels of map: one place (the one you're in, or `place`), fogged outside a ring of ocean around the island
  function map(iw, ih, place) {
    if ((place || here()) === 'port') return port(iw, ih);
    const World = worldOf('island');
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
  const frame = (iw, ih) => { const D = World.of('port'), k = (iw - 16) / D.W; return { k, x: 8, y: Math.round((ih - D.H * k) / 2) - 4 }; };
  function at(p, iw, ih) {
    if (World.place !== 'port') return { x: p.x / World.W * iw, y: p.y / World.H * ih };
    const f = frame(iw, ih); return { x: f.x + p.x * f.k, y: f.y + p.y * f.k };
  }
  function port(iw, ih) {
    const World = worldOf('port');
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

  // ---- the whole world: solid fog, clear only round the places you know ----
  // x, y: the middle of it, in map pixels (the map is 400 x 300 of them). rx, ry: how far the clear part reaches.
  // me: where the red marker goes. land(x, y): what lies there, '' for water. marks: what is drawn on top.
  const WW = 400, WH = 300, IW = 30, IH = 22.5;          // IW, IH: the whole island picture at this scale
  const coast = (x) => 223 + Math.round(3 * (vnoise(x, 7, 13, 31) - 0.5) + (x - 155) * 0.06);
  const SPOTS = {
    port: {                                                // the real street, squeezed: DK map pixels to one of its own
      x: 155, y: 220, rx: 34, ry: 15, get me() { const P = Port.PIER; return [this.at(P.x0) + 1.5, coast(155) + 4]; },
      at: (v) => Math.round(155 + (v - 320) * 0.085),
      land: (x, y) => (y >= coast(x) ? '' : y > coast(x) - 5 ? 'sand' : 'desert'),
      marks(R) {
        const X = this.at, y = coast(155), ink = '#4a3220', P = Port.PIER, F = Port.FERRY;
        const box = (a, b, top, h, col) => { R(X(a), top, X(b) - X(a), h, ink); R(X(a) + 1, top + 1, X(b) - X(a) - 2, h - 2, col); };
        for (const o of Port.HOUSES) box(o.x - 4, o.x + o.w + 4, y - 10, 6, o.col);
        R(X(346), y - 9, X(538) - X(346), 4, '#a8dcef'); R(X(346), y - 5, X(538) - X(346), 1, ink); for (const x of [380, 460]) R(X(x), y - 7, 3, 1, '#7dbcd9');
        R(X(538), y - 11, X(640) - X(538), 7, ink); R(X(538) + 1, y - 10, X(640) - X(538) - 2, 5, '#c8623c'); R(X(Port.GATE.x) - 1, y - 8, 3, 4, '#f0d9b0'); R(X(Port.GATE.x), y - 7, 1, 3, '#7a4a28');
        R(X(P.x0), y - 1, 3, 7, ink); R(X(P.x0) + 1, y - 1, 1, 6, '#b98448');
        R(X(F.x - F.w / 2), y + 1, 7, 3, ink); R(X(F.x - F.w / 2) + 1, y + 2, 5, 1, '#d9a566');
      },
    },
    island: {
      x: 165, y: 274, rx: 20, ry: 14, me: [165, 272],
      land(x, y) {
        const D = World.of('island'), wx = (x + 0.5 - this.x + IW / 2) / IW * D.W | 0, wy = (y + 0.5 - this.y + IH / 2) / IH * D.H | 0;
        return D.isWater(wx, wy) ? '' : D.distToWater(wx, wy) < 30 ? 'sand' : 'grass';
      },
      marks(R) {                                           // who is on the beach, where they really stand
        const D = World.of('island'), at = (wx) => Math.floor(this.x - IW / 2 + wx / D.W * IW);
        const low = (x) => { let y = Math.round(this.y); while (this.land(x, y + 2)) y++; return y; };      // the last row before the outline
        const x = at(D.spawn.x + 65), y = Math.min(low(x - 1), low(x), low(x + 1)) - 2;
        for (const [a, b] of [[-1, 0], [1, 0], [0, 1], [-1, 2], [1, 2]]) R(x + a, y + b, 1, 1, '#f0641e');
        const p = at(D.spawn.x - 50); R(p, low(p), 1, 1, '#6a3fa0');
      },
    },
  };
  const known = () => Object.keys(Content.places).filter((id) => { const f = Content.places[id].flag; return SPOTS[id] && (!f || Game.flags[f]); });
  const reach = (p, x, y) => (Math.hypot((x + 0.5 - p.x) / p.rx, (y + 0.5 - p.y) / p.ry) - 1) * p.ry + 7 * (vnoise(x, y, 14, 4) - 0.5) + 4 * (vnoise(x, y, 5, 8) - 0.5);   // below 0: clear
  const inside = (p, x, y) => reach(p, x, y) < 5;
  const sheet = () => { const c = document.createElement('canvas'); c.width = WW; c.height = WH; const g = c.getContext('2d'); return [c, (x, y, a, b, col) => { g.fillStyle = col; g.fillRect(x, y, a, b); }]; };
  function world() {
    const ids = known(), key = 'world ' + ids;
    if (cache[key]) return cache[key];
    const [c, R] = sheet(), P = ids.map((id) => SPOTS[id]);
    for (let y = 0; y < WH; y++) for (let x = 0; x < WW; x++) {
      const p = P.find((q) => reach(q, x, y) / 5 + (vnoise(x, y, 3, 2) - 0.5) * 0.25 <= BAYER[(y & 3) * 4 + (x & 3)]);
      if (!p) { const n = vnoise(x, y, 9, 21) * 0.6 + vnoise(x, y, 3, 22) * 0.4; R(x, y, 1, 1, n < 0.38 ? '#a0a5ae' : n > 0.64 ? '#c8ccd2' : '#b4b8c0'); continue; }
      const k = p.land(x, y), n = hash(x, y, 3), edge = k && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => !p.land(x + a, y + b));
      R(x, y, 1, 1, edge ? '#4a3220' : k === 'sand' ? (n < 0.12 ? '#dcc17a' : '#efd998') : k === 'desert' ? (n < 0.1 ? '#c9925a' : '#dca868') : k === 'grass' ? (n < 0.2 ? '#6fb25b' : '#86c46b')
        : y % 5 === 1 && (x + y * 3) % 13 < 4 ? '#7dbcd9' : '#a8dcef');
    }
    for (const p of P) p.marks(R);
    return (cache[key] = c);
  }
  // the thin line round one of them
  function border(id) {
    const key = 'border ' + id, p = SPOTS[id];
    if (cache[key]) return cache[key];
    const [c, R] = sheet();
    for (let y = 1; y < WH - 1; y++) for (let x = 1; x < WW - 1; x++) if (!inside(p, x, y) && (inside(p, x + 1, y) || inside(p, x - 1, y) || inside(p, x, y + 1) || inside(p, x, y - 1))) R(x, y, 1, 1, '#ffd23f');
    return (cache[key] = c);
  }
  // all in game pixels from here. label(): its name, a word to a line, ending at x. spot(): which place a point is on (its name counts)
  const label = (id) => { const p = SPOTS[id]; return { x: (p.x - p.rx) / 2 - 11, y: p.y / 2 - 7, me: { x: p.me[0] / 2, y: p.me[1] / 2 }, words: Content.places[id].name.split(' ') }; };
  const spot = (x, y) => known().find((id) => { const l = label(id); return inside(SPOTS[id], x * S, y * S) || (x > l.x - 34 && x < l.x + 2 && y > l.y - 2 && y < l.y + l.words.length * 8); }) || null;
  // the nearest known place from that one, going left, right, up or down
  function find(from, dx, dy) {
    const a = SPOTS[from], way = (id) => { const b = SPOTS[id], x = b.x - a.x, y = b.y - a.y, along = x * dx + y * dy, off = Math.abs(x * dy) + Math.abs(y * dx); return along > off ? along + off : 1e9; };
    const best = known().filter((id) => id !== from).sort((p, q) => way(p) - way(q))[0];
    return best && way(best) < 1e9 ? best : null;
  }

  return { S, map, at, compass, world, border, find, spot, label, known };
})();
