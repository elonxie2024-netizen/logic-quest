// All art is drawn in code at 320x180 (placeholder pixel art, no image files).
const Art = (() => {
  const W = 320, H = 180, HORIZON = 108;
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => v / 16);

  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const rect = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const disc = (g, c, cx, cy, r) => {
    g.fillStyle = c;
    for (let dy = -r; dy <= r; dy++) {
      const dx = Math.floor(Math.sqrt(r * r - dy * dy + 0.5));
      g.fillRect(cx - dx, cy + dy, dx * 2 + 1, 1);
    }
  };

  let back, island, xOpen, xBlink, pencil, pencilShadow;
  const fogCanvas = mk(W, H);
  const fogCtx = fogCanvas.getContext('2d');
  const fogImg = fogCtx.createImageData(W, H);
  let lastFog = -1;

  // ---------- static layers ----------
  function buildBack() {
    const c = mk(W, H), g = c.getContext('2d');
    const sky = ['#3f7fe0', '#4d90ea', '#62a4f2', '#7bb8f7', '#97cbfa', '#b4dcfc', '#d0ecfd'];
    const bandH = HORIZON / sky.length;
    for (let y = 0; y < HORIZON; y++) {
      const b = Math.min(sky.length - 1, Math.floor(y / bandH));
      rect(g, sky[b], 0, y, W, 1);
      if (b < sky.length - 1 && y > (b + 1) * bandH - 2.5) {
        g.fillStyle = sky[b + 1];
        for (let x = y % 2; x < W; x += 2) g.fillRect(x, y, 1, 1);
      }
    }
    disc(g, '#ffe9a0', 36, 30, 12);
    disc(g, '#ffd94d', 36, 30, 9);
    disc(g, '#fff27a', 36, 30, 6);

    const sea = ['#2c7bd6', '#2a70c8', '#2565b8', '#205aa8', '#1b4f98'];
    const sh = (H - HORIZON) / sea.length;
    for (let y = HORIZON; y < H; y++) {
      const b = Math.min(sea.length - 1, Math.floor((y - HORIZON) / sh));
      rect(g, sea[b], 0, y, W, 1);
      if (b < sea.length - 1 && y - HORIZON > (b + 1) * sh - 2.5) {
        g.fillStyle = sea[b + 1];
        for (let x = y % 2; x < W; x += 2) g.fillRect(x, y, 1, 1);
      }
    }
    rect(g, '#9fd8ff', 0, HORIZON, W, 1);
    rect(g, '#6fb6f2', 0, HORIZON + 1, W, 1);
    return c;
  }

  function buildIsland() {
    const c = mk(W, H), g = c.getContext('2d');
    const cx = 62, base = 137, top = 110, rx = 46, ry = base - top;
    for (let y = top; y <= base; y++) {
      const k = (base - y) / ry;
      const hw = Math.round(rx * Math.sqrt(Math.max(0, 1 - k * k)));
      for (let x = cx - hw; x <= cx + hw; x++) {
        const grassLine = 120 + ((x * 7 + 3) % 3);
        let col;
        if (y < grassLine) {
          col = ((x + y) % 5 === 0) ? '#3c9d4a' : '#5ac25a';
          if (y <= top + 1) col = '#86e07a';
        } else {
          col = y > base - 5 ? '#d9b866' : '#f2d78b';
          if ((x * 3 + y * 5) % 11 === 0) col = '#e6c577';
        }
        if ((x === cx - hw || x === cx + hw) && y > top + 1) col = y < grassLine ? '#2c7a3a' : '#b8944a';
        g.fillStyle = col;
        g.fillRect(x, y, 1, 1);
      }
    }
    for (let x = cx - rx - 2; x <= cx + rx + 2; x++) {
      if (((x >> 1) & 1) === 0) rect(g, '#e8f6ff', x, base + 1, 1, 1);
      if (((x >> 1) % 3) === 0) rect(g, '#bfe3ff', x, base + 2, 1, 1);
    }

    // palm tree
    for (let i = 0; i < 22; i++) {
      const x = 82 + Math.floor(i * 0.18), y = 112 - i;
      rect(g, i % 3 === 0 ? '#6e4520' : '#8a5a2b', x, y, 2, 1);
    }
    const tx = 86, ty = 90;
    const fronds = [[-1, 0], [1, 0], [-0.7, -0.7], [0.7, -0.7], [-0.6, 0.45], [0.6, 0.45]];
    for (const [vx, vy] of fronds) {
      for (let j = 0; j < 10; j++) {
        const px = Math.round(tx + vx * j), py = Math.round(ty + vy * j + j * j * 0.07);
        rect(g, j % 2 ? '#5ac25a' : '#2f9e44', px, py, 2, 2);
      }
    }
    rect(g, '#5a3414', tx - 1, ty + 2, 2, 2);
    rect(g, '#5a3414', tx + 1, ty + 3, 2, 2);
    return c;
  }

  const X_ROWS = [
    '.OO......OO.',
    '.OOO....OOO.',
    '..OOO..OOO..',
    '...OeOOeO...',
    '....OmmO....',
    '....OOOO....',
    '...OOOOOO...',
    '..OOO..OOO..',
    '.OOO....OOO.',
    '.OO......OO.',
  ];

  function buildSprite(rows, pal, blink) {
    const h = rows.length, w = rows[0].length;
    const c = mk(w + 2, h + 2), g = c.getContext('2d');
    const solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && rows[y][x] !== '.';
    g.fillStyle = '#1a1a2e';
    for (let y = -1; y <= h; y++) {
      for (let x = -1; x <= w; x++) {
        if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) {
          g.fillRect(x + 1, y + 1, 1, 1);
        }
      }
    }
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let ch = rows[y][x];
        if (ch === '.') continue;
        if (blink && ch === 'e') ch = 'O';
        g.fillStyle = pal[ch];
        g.fillRect(x + 1, y + 1, 1, 1);
      }
    }
    return c;
  }

  function buildPencil(len, color) {
    const c = mk(len, 8), g = c.getContext('2d');
    const eraser = 12, ferrule = 7, tip = 20;
    const col = (v) => color || v;
    for (let i = 0; i < len; i++) {
      const dy = 0;
      for (let r = 0; r < 7; r++) {
        let v = null;
        if (i < eraser) {
          v = ['#ffb5c2', '#ff8fa3', '#ff8fa3', '#ff8fa3', '#ff8fa3', '#e0647d', '#c04a63'][r];
          if (i === 0 && (r === 0 || r === 6)) v = null;
        } else if (i < eraser + ferrule) {
          v = ['#eceef3', '#c9ccd6', '#c9ccd6', '#b0b4c0', '#b0b4c0', '#8d92a0', '#6f7586'][r];
          if (i - eraser === 2 || i - eraser === 4) v = '#7b8090';
        } else if (i < len - tip) {
          v = ['#fff0a0', '#ffd84a', '#ffd84a', '#f5c32c', '#f5c32c', '#d9a21b', '#b57f12'][r];
        } else {
          const k = i - (len - tip);
          const half = Math.round(3 * (1 - k / (tip - 1)));
          if (Math.abs(r - 3) <= half) v = k >= tip - 6 ? '#3b3b4d' : (r < 3 ? '#f6dcb0' : '#d9b27c');
        }
        if (v) { g.fillStyle = col(v); g.fillRect(i, r + dy, 1, 1); }
      }
    }
    return c;
  }

  // ---------- animated bits ----------
  function drawCloud(g, x, y) {
    rect(g, '#ffffff', x + 3, y, 6, 1);
    rect(g, '#ffffff', x + 1, y + 1, 10, 1);
    rect(g, '#ffffff', x, y + 2, 12, 2);
    rect(g, '#dbe9f7', x + 1, y + 4, 10, 1);
  }

  const CLOUDS = [[0, 22, 5], [120, 8, 3], [200, 70, 4], [270, 30, 6], [60, 84, 2]];

  function updateFog(t) {
    const d = fogImg.data;
    const front = 238 + 9 * Math.sin(t * 0.18);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        const n = 0.5 + 0.25 * Math.sin(x * 0.06 + t * 0.5 + y * 0.04) + 0.25 * Math.sin(y * 0.09 - t * 0.35 + x * 0.03);
        let dens = (x - front) / 55 + (n - 0.5) * 0.5;
        if (dens < 0) dens = 0; else if (dens > 1.4) dens = 1.4;
        const b = BAYER[(y & 3) * 4 + (x & 3)];
        if (dens > b) {
          if (dens > b + 0.55) { d[i] = 0x8d; d[i + 1] = 0x92; d[i + 2] = 0xa0; }
          else { d[i] = 0xc4; d[i + 1] = 0xc8; d[i + 2] = 0xd2; }
          d[i + 3] = 255;
        } else {
          d[i + 3] = 0;
        }
      }
    }
    fogCtx.putImageData(fogImg, 0, 0);
  }

  function init() {
    back = buildBack();
    island = buildIsland();
    const pal = { O: '#ff8a3d', e: '#1a1a2e', m: '#1a1a2e' };
    xOpen = buildSprite(X_ROWS, pal, false);
    xBlink = buildSprite(X_ROWS, pal, true);
    pencil = buildPencil(196, null);
    pencilShadow = buildPencil(196, '#141b4a');
  }

  function drawScene(g, t) {
    g.drawImage(back, 0, 0);
    for (const [x0, y, sp] of CLOUDS) {
      const x = ((x0 + t * sp) % (W + 40)) - 20;
      drawCloud(g, Math.round(x), y);
    }
    for (let n = 0; n < 14; n++) {
      const y = HORIZON + 4 + n * 5;
      const speed = 4 + n * 1.2;
      for (let k = 0; k < 7; k++) {
        const x = ((k * 53 + n * 29 + t * speed) % (W + 20)) - 10;
        rect(g, n < 5 ? '#5fb0f0' : '#3d8ee0', Math.round(x), y, 4 + ((k + n) % 3) * 2, 1);
      }
    }
    g.drawImage(island, 0, 0);

    // X on the shore: blinks now and then, hops every few seconds
    const hopP = (t % 3.4) / 0.45;
    const hop = hopP < 1 ? Math.round(Math.sin(hopP * Math.PI) * 4) : 0;
    const blink = (t % 4.2) > 4.05;
    g.drawImage(blink ? xBlink : xOpen, 55, 102 - hop);

    if (lastFog < 0 || t - lastFog >= 1 / 12) { updateFog(t); lastFog = t; }
    g.drawImage(fogCanvas, 0, 0);
    const q = (dx, dy) => Math.round(Math.sin(t * 0.4 + dx) * 2) + dy;
    PixelFont.draw(g, '?', 294, 52 + q(1, 0), { color: '#6f7586' });
    PixelFont.draw(g, '?', 280, 112 + q(2, 0), { color: '#6f7586' });
    PixelFont.draw(g, '?', 304, 146 + q(3, 0), { color: '#6f7586' });
  }

  const ease = (t, start, dur) => {
    const p = Math.min(1, Math.max(0, (t - start) / dur));
    return 1 - Math.pow(1 - p, 3);
  };

  function drawTitle(g, t) {
    const bob = Math.round(Math.sin(t * 2.2) * 1.2);
    const logoRows = ['#fff0a0', '#ffe680', '#ffd23f', '#ffc933', '#ffc933', '#f0a02a', '#e8902a'];
    const questRows = ['#b8fff6', '#8af2e8', '#4fe0d2', '#35d6c7', '#35d6c7', '#24b0a6', '#1e9e96'];
    const sh = '#141b4a';

    const ly = 10 + bob - Math.round((1 - ease(t, 0.1, 0.55)) * 70);
    PixelFont.draw(g, 'Logic', 58, ly, { scale: 5, rows: logoRows, shadow: sh, so: 3 });

    const px = 62 - Math.round((1 - ease(t, 0.55, 0.55)) * 300);
    g.drawImage(pencilShadow, px + 2, 49 + bob + 2);
    g.drawImage(pencil, px, 49 + bob);

    const qx = 116 + Math.round((1 - ease(t, 0.9, 0.55)) * 300);
    PixelFont.draw(g, 'Quest', qx, 60 + bob, { scale: 5, rows: questRows, shadow: sh, so: 3 });
  }

  return { init, drawScene, drawTitle };
})();
