// The tutorial island: shape, terrain, objects and collision, all generated deterministically.
// World size is 640x480 px (40x30 tiles of 16 px). Collision works at pixel level.
const World = (() => {
  const W = 640, H = 480, CX = 320, CY = 240, RX = 240, RY = 170;
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => v / 16);
  const B = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];
  const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

  function hash(x, y, s) {
    let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 2147483647);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  function vnoise(x, y, sc, s) {
    const gx = x / sc, gy = y / sc;
    const x0 = Math.floor(gx), y0 = Math.floor(gy);
    const fx = gx - x0, fy = gy - y0;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const a = hash(x0, y0, s), b = hash(x0 + 1, y0, s), c = hash(x0, y0 + 1, s), d = hash(x0 + 1, y0 + 1, s);
    const top = a + (b - a) * sx, bot = c + (d - c) * sx;
    return top + (bot - top) * sy;
  }
  const radius = (th) => 1 + 0.07 * Math.sin(2 * th + 1.3) + 0.05 * Math.sin(3 * th + 0.4) +
    0.04 * Math.sin(5 * th + 2.1) + 0.025 * Math.sin(8 * th + 0.7) + 0.012 * Math.sin(13 * th + 1.9);

  // Chamfer distance (in px) from every pixel to the nearest pixel whose mask equals `target`.
  function chamfer(mask, target) {
    const INF = 1e9, d = new Float32Array(W * H);
    for (let i = 0; i < d.length; i++) d[i] = mask[i] === target ? 0 : INF;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        let v = d[i];
        if (v === 0) continue;
        if (x > 0) v = Math.min(v, d[i - 1] + 3);
        if (y > 0) {
          v = Math.min(v, d[i - W] + 3);
          if (x > 0) v = Math.min(v, d[i - W - 1] + 4);
          if (x < W - 1) v = Math.min(v, d[i - W + 1] + 4);
        }
        d[i] = v;
      }
    }
    for (let y = H - 1; y >= 0; y--) {
      for (let x = W - 1; x >= 0; x--) {
        const i = y * W + x;
        let v = d[i];
        if (v === 0) continue;
        if (x < W - 1) v = Math.min(v, d[i + 1] + 3);
        if (y < H - 1) {
          v = Math.min(v, d[i + W] + 3);
          if (x < W - 1) v = Math.min(v, d[i + W + 1] + 4);
          if (x > 0) v = Math.min(v, d[i + W - 1] + 4);
        }
        d[i] = v;
      }
    }
    for (let i = 0; i < d.length; i++) d[i] /= 3;
    return d;
  }

  const api = { W, H };
  let land, walkMask, dWat, dLand;
  const inb = (x, y) => x >= 0 && y >= 0 && x < W && y < H;

  api.walk = (x, y) => inb(x, y) && walkMask[y * W + x] === 1;
  api.isWater = (x, y) => !inb(x, y) || land[y * W + x] === 0;
  api.distToWater = (x, y) => (inb(x, y) ? dWat[y * W + x] : 0);
  api.distToLand = (x, y) => (inb(x, y) ? dLand[y * W + x] : 99);
  api.sandWidth = (x, y) => 22 + 18 * (vnoise(x, y, 40, 3) - 0.5);
  api.surfaceAt = (x, y) => (api.distToWater(x | 0, y | 0) < api.sandWidth(x, y) ? 'sand' : 'grass');

  function build() {
    land = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const dx = (x + 0.5 - CX) / RX, dy = (y + 0.5 - CY) / RY;
        const r = radius(Math.atan2(dy, dx)) + 0.05 * (vnoise(x, y, 28, 11) - 0.5);
        land[y * W + x] = dx * dx + dy * dy < r * r ? 1 : 0;
      }
    }
    dWat = chamfer(land, 0);
    dLand = chamfer(land, 1);
    walkMask = new Uint8Array(W * H);
    for (let i = 0; i < walkMask.length; i++) walkMask[i] = land[i] === 1 && dWat[i] >= 2.5 ? 1 : 0;

    // ---- ground texture ----
    const wet = rgb('#d9b866'), rim = rgb('#f6ecc8');
    const sandCols = [rgb('#f2d78b'), rgb('#e6c577'), rgb('#fff0b8'), rgb('#ebd08a')];
    const grassEdge = rgb('#3c9d4a');
    const gBase = rgb('#5ac25a'), gPatch = rgb('#4fb450'), gDark = rgb('#48a94d'), gSpeck = rgb('#3c9d4a'), gLight = rgb('#86e07a');
    const waterCols = ['#7fd8f7', '#5cc8f2', '#46b2ea', '#3a9ae0', '#2f86d6', '#2a70c8'].map(rgb);
    const img = new ImageData(W, H), d = img.data;
    const put = (i, c) => { d[i * 4] = c[0]; d[i * 4 + 1] = c[1]; d[i * 4 + 2] = c[2]; d[i * 4 + 3] = 255; };

    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x, h = hash(x, y, 1), bay = B(x, y);
        if (land[i]) {
          const dw = dWat[i], sw = api.sandWidth(x, y);
          const sand = () => (h < 0.06 ? sandCols[1] : h > 0.975 ? sandCols[2] : ((x + (y >> 1) * 3) % 17 === 0 && h < 0.5) ? sandCols[3] : sandCols[0]);
          let c;
          if (dw < 3.2) c = (dw < 1.6 && bay < 0.65) ? rim : wet;
          else {
            const t = (dw - sw) / 6;
            if (t < 0) c = sand();
            else if (t < 1) c = bay < t ? grassEdge : sand();
            else {
              const n2 = vnoise(x, y, 18, 5), n3 = vnoise(x, y, 26, 9);
              c = n2 > 0.62 ? gPatch : n3 < 0.3 ? gDark : gBase;
              if (h < 0.05) c = gSpeck; else if (h > 0.965) c = gLight;
            }
          }
          put(i, c);
        } else {
          const idx = Math.max(0, Math.min(5, Math.floor(dLand[i] / 11 + (bay - 0.5) * 0.9)));
          put(i, waterCols[idx]);
        }
      }
    }

    // ---- objects ----
    let seed = 20240607;
    const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    let sy = H - 1;
    while (sy > 0 && !api.walk(CX, sy)) sy--;
    const spawn = { x: CX, y: sy - 16 };
    api.spawn = spawn;

    const objects = [];
    const place = (type, count, minD, ok) => {
      for (let tries = 0, n = 0; n < count && tries < count * 200; tries++) {
        const x = Math.floor(rnd() * W), y = Math.floor(rnd() * H);
        if (!api.walk(x, y) || !ok(x, y, dWat[y * W + x], api.sandWidth(x, y))) continue;
        if (Math.hypot(x - spawn.x, y - spawn.y) < 52) continue;
        let clear = true;
        for (const o of objects) if (Math.hypot(o.x - x, o.y - y) < (minD + o.minD) / 2) { clear = false; break; }
        if (!clear) continue;
        objects.push({ type, x, y, minD, phase: Math.floor(rnd() * 4), variant: Math.floor(rnd() * 3) });
        n++;
      }
    };
    place('palm', 16, 34, (x, y, dw, sw) => dw > 9 && dw < sw + 2);
    // trees only grow in a few groves in the middle of the island, with clearings between them
    const groves = [[262, 205, 34], [392, 240, 32], [318, 300, 22]];
    const groveDensity = (x, y) => {
      let m = 0;
      for (const [gx, gy, gs] of groves) m = Math.max(m, Math.exp(-((x - gx) ** 2 + (y - gy) ** 2) / (2 * gs * gs)));
      return m * (0.55 + 0.9 * vnoise(x, y, 20, 21));
    };
    place('tree', 34, 15, (x, y, dw, sw) => dw > sw + 18 && rnd() < groveDensity(x, y) * 0.9);
    place('rock', 10, 26, (x, y, dw) => dw > 7);
    place('bush', 22, 20, (x, y, dw, sw) => dw > sw + 5);
    // the spots that hold a problem: the shell rock beside X's shore spot, and a tide pool a bit further along
    for (const sp of [{ id: 'shells', type: 'rock', dx: 44, dy: 12 }, { id: 'tide', type: 'pool', dx: -70, dy: 4 }]) {
      let done = false;
      for (let r = 0; r <= 48 && !done; r += 2) {
        for (let a = 0; a < 16 && !done; a++) {
          const x = Math.round(spawn.x + sp.dx + Math.cos(a * Math.PI / 8) * r), y = Math.round(spawn.y + sp.dy + Math.sin(a * Math.PI / 8) * r);
          if (![[0, 0], [-9, 0], [9, 0], [0, -6]].every(([ox, oy]) => api.walk(x + ox, y + oy))) continue;
          if (objects.some((o) => Math.hypot(o.x - x, o.y - y) < 16)) continue;
          objects.push({ type: sp.type, x, y, minD: 26, phase: 0, variant: 0, special: sp.id });
          done = true;
        }
      }
    }
    // the coconut palms: three trees standing together, further along the sand on X's side of the beach.
    // The middle one holds the problem. Any ordinary plant or rock in the way is cleared.
    {
      const trio = [[0, 0], [-24, -3], [24, -4]];
      let best = null, bestD = 1e9;
      for (let y = 8; y < H - 8; y += 2) {
        for (let x = 30; x < W - 30; x += 2) {
          const d = Math.hypot(x - (spawn.x + 118), y - (spawn.y - 12));
          if (d >= bestD) continue;
          if (!trio.every(([ox, oy]) => api.walk(x + ox, y + oy) && api.walk(x + ox, y + oy + 8) && dWat[(y + oy) * W + x + ox] < api.sandWidth(x + ox, y + oy) + 4)) continue;
          if (objects.some((o) => o.special && Math.hypot(o.x - x, o.y - y) < 60)) continue;
          best = [x, y]; bestD = d;
        }
      }
      if (best) for (let i = objects.length - 1; i >= 0; i--) {
        const o = objects[i];
        if (!o.special && trio.some(([ox, oy]) => Math.hypot(o.x - best[0] - ox, o.y - best[1] - oy) < 26)) objects.splice(i, 1);
      }
      if (best) trio.forEach(([ox, oy], i) => {
        const o = { type: 'palm', x: best[0] + ox, y: best[1] + oy, minD: 26, phase: i, variant: 0, coco: true };
        if (i === 0) o.special = 'palms';
        objects.push(o);
      });
    }
    api.objects = objects;

    const COL = { palm: [-3, -3, 6, 3], tree: [-3, -3, 6, 3], rock: [-6, -4, 12, 4], pool: [-8, -4, 16, 5], bush: [-5, -3, 10, 3] };
    api.colliders = objects.map((o) => {
      const c = COL[o.type];
      return { x: o.x + c[0], y: o.y + c[1], w: c[2], h: c[3] };
    });

    // flowers painted into the ground
    for (let n = 0, tries = 0; n < 140 && tries < 4000; tries++) {
      const x = 3 + Math.floor(rnd() * (W - 6)), y = 3 + Math.floor(rnd() * (H - 6));
      if (!land[y * W + x] || dWat[y * W + x] < api.sandWidth(x, y) + 10) continue;
      const petal = [rgb('#ffffff'), rgb('#ff7aa8'), rgb('#c9a0ff')][n % 3];
      put(y * W + x, rgb('#ffd23f'));
      put(y * W + x - 1, petal); put(y * W + x + 1, petal); put(y * W + x - W, petal); put(y * W + x + W, petal);
      n++;
    }

    // swaying grass tufts
    api.tufts = [];
    for (let n = 0, tries = 0; n < 200 && tries < 6000; tries++) {
      const x = Math.floor(rnd() * W), y = Math.floor(rnd() * H);
      if (!api.walk(x, y) || dWat[y * W + x] < api.sandWidth(x, y) + 4) continue;
      api.tufts.push({ x, y, phase: Math.floor(rnd() * 3) });
      n++;
    }

    const ground = document.createElement('canvas');
    ground.width = W; ground.height = H;
    ground.getContext('2d').putImageData(img, 0, 0);
    api.ground = ground;

    // ---- animated shoreline foam: six frames of a wave washing in and out ----
    const coast = [];
    for (let i = 0; i < W * H; i++) if (!land[i] && dLand[i] < 9) coast.push(i);
    api.foam = [1.6, 3.0, 4.4, 5.8, 4.4, 3.0].map((ring) => {
      const c = document.createElement('canvas');
      c.width = W; c.height = H;
      const g = c.getContext('2d');
      for (const i of coast) {
        const x = i % W, y = (i / W) | 0, dl = dLand[i], bay = B(x, y);
        if (Math.abs(dl - ring) < 1.1 && bay < 0.8) g.fillStyle = '#e8f6ff';
        else if (Math.abs(dl - (ring + 1.8)) < 0.8 && bay < 0.45) g.fillStyle = '#bfe3ff';
        else continue;
        g.fillRect(x, y, 1, 1);
      }
      return c;
    });
  }

  api.build = build;
  return api;
})();
