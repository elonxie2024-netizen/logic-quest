// Placeholder sprites for the player, trees, rocks and bushes, drawn in code.
const Sprites = (() => {
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const ellipse = (g, col, cx, cy, rx, ry) => {
    g.fillStyle = col;
    for (let dy = -ry; dy <= ry; dy++) {
      const dx = Math.floor(rx * Math.sqrt(1 - (dy * dy) / (ry * ry + 0.0001)) + 0.5);
      g.fillRect(cx - dx, cy + dy, dx * 2 + 1, 1);
    }
  };
  const SHADOW = 'rgba(10,20,40,0.25)';

  function outline(src, color) {
    const w = src.width, h = src.height, out = mk(w, h);
    const id = src.getContext('2d').getImageData(0, 0, w, h).data;
    const solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && id[(y * w + x) * 4 + 3] > 128;
    const g = out.getContext('2d');
    g.drawImage(src, 0, 0);
    g.fillStyle = color;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) g.fillRect(x, y, 1, 1);
      }
    }
    return out;
  }

  // ---- player: 16x20 frames, feet at (8,18). dir 0=down 1=left 2=right 3=up, frame 0..3 ----
  const P = { skin: '#f5c9a0', hair: '#6b3e1f', shirt: '#3aa0e8', shirtDk: '#2a7ac0', pants: '#4a4a7a', shoe: '#2a2a3a', eye: '#1a1a2e' };

  // look: standing still, breathing out (low) or with your eyes shut
  function playerFrame(dir, f, look = {}) {
    const c = mk(16, 20), g = c.getContext('2d');
    let dy = 0;                                           // from the hips up: a pixel lower when a foot comes down
    const R = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y + dy, w, h); };
    const eyes = (...xs) => { for (const x of xs) { if (look.shut) R(x, 6, 1, 1, '#a8714a'); else R(x, 5, 1, 2, P.eye); } };
    const liftL = f === 1 ? 1 : 0, liftR = f === 3 ? 1 : 0;
    const arm = f === 1 ? -1 : f === 3 ? 1 : 0;
    if (dir === 0 || dir === 3) {
      R(5, 14, 3, 3 - liftL, P.pants); R(5, 17 - liftL, 3, 2, P.shoe);
      R(8, 14, 3, 3 - liftR, P.pants); R(8, 17 - liftR, 3, 2, P.shoe);
      dy = f % 2;
      R(4, 9, 8, 5, P.shirt); R(4, 13, 8, 1, P.shirtDk);
      R(2, 9 + arm, 2, 4, P.shirt); R(2, 13 + arm, 2, 1, P.skin);
      R(12, 9 - arm, 2, 4, P.shirt); R(12, 13 - arm, 2, 1, P.skin);
      if (look.low) dy = 1;
      R(4, 2, 8, 7, P.skin);
      if (dir === 0) {
        R(4, 1, 8, 3, P.hair); R(4, 4, 1, 3, P.hair); R(11, 4, 1, 3, P.hair);
        eyes(6, 9);
      } else {
        R(4, 1, 8, 8, P.hair); R(6, 8, 4, 1, P.skin);
      }
    } else {
      if (f === 0 || f === 2) {
        R(6, 14, 4, 3, P.pants); R(5, 17, 5, 2, P.shoe);
      } else if (f === 1) {
        R(4, 14, 3, 3, P.pants); R(3, 17, 4, 2, P.shoe);
        R(9, 14, 3, 2, P.pants); R(9, 16, 3, 2, P.shoe);
      } else {
        R(4, 14, 3, 2, P.pants); R(3, 16, 4, 2, P.shoe);
        R(9, 14, 3, 3, P.pants); R(9, 17, 3, 2, P.shoe);
      }
      dy = f % 2;
      R(5, 9, 6, 5, P.shirt); R(5, 13, 6, 1, P.shirtDk);
      R(6 + arm, 9, 3, 4, P.shirtDk); R(6 + arm, 13, 3, 1, P.skin);
      if (look.low) dy = 1;
      R(4, 2, 7, 7, P.skin);
      R(4, 1, 7, 3, P.hair); R(8, 3, 3, 5, P.hair);
      eyes(5); R(3, 5, 1, 1, P.skin);
    }
    let out = outline(c, '#1a1a2e');
    if (dir === 2) {
      const m = mk(16, 20), mg = m.getContext('2d');
      mg.translate(16, 0); mg.scale(-1, 1); mg.drawImage(out, 0, 0);
      out = m;
    }
    return out;
  }

  // ---- palm: 40x44, feet (20,42) ----
  // one leaf, from the crown (tx, ty) outwards
  function frond(g, tx, ty, s, [vx, vy], len) {
    for (let j = 0; j < len; j++) {
      const px = Math.round(tx + vx * j + s * j * 0.12), py = Math.round(ty + vy * j + j * j * 0.06);
      g.fillStyle = j % 2 ? '#5ac25a' : '#2f9e44';
      g.fillRect(px, py, 2, 2);
      if (j > 6) { g.fillStyle = '#1f7a35'; g.fillRect(px, py + 2, 2, 1); }
    }
  }
  function palmFrame(k) {
    const s = [-1, 0, 1, 2][k];                            // 2: in a gust
    const c = mk(40, 44), g = c.getContext('2d');
    ellipse(g, SHADOW, 20, 42, 9, 2);
    let tx = 20, ty = 14;
    for (let i = 0; i < 29; i++) {
      const x = 19 + Math.floor(i * 0.12) + Math.round(s * i / 28), y = 42 - i;
      g.fillStyle = i % 3 === 0 ? '#6e4520' : '#8a5a2b';
      g.fillRect(x, y, 3, 1);
      g.fillStyle = '#a8743a';
      g.fillRect(x, y, 1, 1);
      tx = x + 1; ty = y;
    }
    const fronds = [[-1, 0], [1, 0], [-0.7, -0.75], [0.7, -0.75], [-0.62, 0.5], [0.62, 0.5], [0, -1]];
    for (const f of fronds) frond(g, tx, ty, s, f, 11);
    g.fillStyle = '#5a3414';
    g.fillRect(tx - 1, ty + 2, 2, 2);
    g.fillRect(tx + 1, ty + 3, 2, 2);
    return c;
  }

  // Looking up at a palm: twice the size, with a bunch of 4 coconuts growing between the back leaves and the front ones.
  // Each hangs from its own stalk, lit from the left like the trunk and shaded on top by the leaves.
  const BUNCH = [[-13, 14], [15, 14], [-4, 20], [6, 20]];
  function palmUp() {
    const c = mk(80, 88), g = c.getContext('2d'), X = 47, Y = 28, R = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    g.imageSmoothingEnabled = false;
    g.drawImage(palmFrame(1), 0, 0, 80, 88);
    for (const [dx, dy] of BUNCH) for (let i = 0; i <= 12; i++) {
      const x = Math.round(X + dx * i / 12), y = Math.round(Y + 5 + (dy - 10) * i / 12);
      R(x, y, 2, 2, '#6e4520'); R(x + 1, y, 1, 2, '#4a2f10');
    }
    for (const [dx, dy] of BUNCH) for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) {
      const d = Math.hypot(x, y);
      if (d > 5.4) continue;
      R(X + dx + x, Y + dy + y, 1, 1, d > 4.3 ? '#4a2f10' : y < -1 - (x < 0 ? 1 : 0) ? '#6e4520' : x + y > 3 ? '#7a4d24' : x < -1 && y < 1 ? '#c08a4a' : x > 1 || y > 2 ? '#8a5a2b' : '#9a6530');
    }
    g.scale(2, 2);
    for (const f of [[-1, 0], [1, 0]]) frond(g, 23, 14, 0, f, 9);
    for (const f of [[-0.7, 0.35], [0.7, 0.35], [0, 0.6]]) frond(g, 23, 14, 0, f, 5);
    return c;
  }

  // ---- trees: 26x32, feet (13,30). Variants 0 and 1 are leafy, 2 is a pine. ----
  const speck = (i, j) => (((Math.imul(i, 73856093) ^ Math.imul(j, 19349663)) >>> 0) % 256) / 256;
  const BLOBS = [
    [[13, 10, 6], [8, 12, 4], [18, 12, 4], [13, 6, 4], [10, 8, 3], [17, 8, 3]],
    [[13, 11, 5], [13, 6, 4], [11, 15, 4], [16, 14, 4], [13, 3, 3]],
  ];

  function treeFrame(variant, k) {
    const s = [-1, 0, 1, 2][k];
    const c = mk(26, 32), g = c.getContext('2d');
    ellipse(g, SHADOW, 13, 30, 7, 2);

    // trunk with a flared base, lit from the left
    g.fillStyle = '#5b3a1e'; g.fillRect(12, variant === 2 ? 22 : 17, 3, variant === 2 ? 8 : 13);
    g.fillStyle = '#7a5230'; g.fillRect(12, variant === 2 ? 22 : 17, 1, variant === 2 ? 8 : 13);
    g.fillStyle = '#3f2813'; g.fillRect(14, variant === 2 ? 22 : 17, 1, variant === 2 ? 8 : 13);
    g.fillStyle = '#5b3a1e'; g.fillRect(11, 29, 1, 1); g.fillRect(15, 29, 1, 1); g.fillRect(10, 30, 2, 1); g.fillRect(15, 30, 2, 1);
    g.fillStyle = '#3f2813'; g.fillRect(12, 27, 1, 1); g.fillRect(13, 24, 1, 1);

    if (variant === 2) {
      // pine: three stacked tiers, the top one sways
      const tiers = [[2, 7, 3], [7, 8, 5], [13, 9, 7]];
      tiers.forEach(([top, h, half], n) => {
        const sw = n === 0 ? s : n === 1 ? Math.round(s / 2) : 0;
        for (let r = 0; r < h; r++) {
          const w = Math.max(1, Math.round(half * (r + 1) / h));
          const y = top + r;
          g.fillStyle = '#1b5e2e'; g.fillRect(13 - w + sw, y, w * 2 + 1, 1);
          g.fillStyle = '#2c8a3e'; g.fillRect(13 - w + sw + 1, y, Math.max(1, w * 2 - 2), 1);
          g.fillStyle = '#4caf50'; g.fillRect(13 - w + sw + 1, y, Math.max(1, Math.floor(w * 0.7)), 1);
          if (speck(r + n * 9, y) > 0.7) { g.fillStyle = '#1b5e2e'; g.fillRect(13 + sw + Math.floor(speck(y, r) * w), y, 1, 1); }
        }
        g.fillStyle = '#1b5e2e'; g.fillRect(13 - half + sw, top + h - 1, half * 2 + 1, 1);
      });
      return c;
    }

    // leafy canopy: layered blobs (dark underside, mid, light top-left) plus leaf specks
    const blobs = BLOBS[variant].map(([x, y, r]) => [x + (y < 9 ? s : 0), y, r]);
    for (const [x, y, r] of blobs) ellipse(g, '#1b5e2e', x, y + 1, r, r);
    for (const [x, y, r] of blobs) ellipse(g, '#2c8a3e', x - 1, y, r - 1, r - 1);
    for (const [x, y, r] of blobs) if (r > 3) ellipse(g, '#4caf50', x - 2, y - 2, r - 3, r - 3);
    for (let y = 1; y < 20; y++) {
      for (let x = 2; x < 25; x++) {
        const px = g.getImageData(x, y, 1, 1).data;
        if (px[3] < 200) continue;
        const v = speck(x + variant * 31, y);
        if (v > 0.9) { g.fillStyle = '#7ed67a'; g.fillRect(x, y, 1, 1); }
        else if (v < 0.1) { g.fillStyle = '#1b5e2e'; g.fillRect(x, y, 1, 1); }
      }
    }
    return c;
  }

  // ---- rock 16x12 (feet 8,10) and bush 16x12 (feet 8,9) ----
  function rock() {
    const c = mk(16, 12), g = c.getContext('2d');
    ellipse(g, SHADOW, 8, 10, 7, 2);
    ellipse(g, '#8d92a0', 8, 6, 6, 4);
    g.fillRect(2, 5, 13, 3); g.fillRect(6, 2, 5, 1); g.fillRect(6, 10, 5, 1);      // no single pixels sticking out at the ends
    ellipse(g, '#c4c8d2', 6, 4, 3, 1);
    g.fillStyle = '#5f6575'; g.fillRect(4, 8, 8, 1);
    return outline(c, '#2a2f3d');
  }
  function bush() {
    const c = mk(16, 12), g = c.getContext('2d');
    ellipse(g, SHADOW, 8, 10, 7, 2);
    ellipse(g, '#2f9e44', 5, 6, 4, 3);
    ellipse(g, '#2f9e44', 11, 6, 4, 3);
    ellipse(g, '#3dae4f', 8, 4, 4, 3); g.fillRect(6, 1, 5, 1);
    ellipse(g, '#5ac25a', 7, 3, 2, 1);
    g.fillStyle = '#e84a5f';
    for (const [x, y] of [[5, 6], [10, 5], [8, 7], [12, 7]]) g.fillRect(x, y, 1, 1);
    return outline(c, '#1c5a2c');
  }

  // ---- X in the world: a 14x14 letter with a face (16x16 with outline), feet at (8,15) ----
  function xSprite(shut) {
    const c = mk(20, 20), g = c.getContext('2d'), N = 18;
    const m = XShape.mask(N, { thick: 0.1, thin: 0.05 });
    const on = (x, y) => x >= 0 && y >= 0 && x < N && y < N && m[y * N + x];
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        if (!on(x, y)) continue;
        g.fillStyle = (!on(x - 1, y) || !on(x, y - 1)) ? '#ffb066' : (!on(x + 1, y) || !on(x, y + 1)) ? '#e8702a' : '#ff8a3d';
        g.fillRect(x + 1, y + 1, 1, 1);
      }
    }
    g.fillStyle = '#1a1a2e';
    if (shut) { g.fillStyle = '#a8480f'; g.fillRect(8, 9, 1, 1); g.fillRect(11, 9, 1, 1); g.fillStyle = '#1a1a2e'; }
    else { g.fillRect(8, 8, 1, 2); g.fillRect(11, 8, 1, 2); }  // eyes
    g.fillRect(9, 11, 2, 1);                                  // mouth
    return outline(c, '#1a1a2e');
  }

  // ---- the player lying on the sand (30x14, feet anchor 15,11) and sitting up (16x20, feet 8,18) ----
  function lyingSprite() {
    const c = mk(30, 14), g = c.getContext('2d');
    const R = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    ellipse(g, P.skin, 7, 7, 4, 4);
    R(3, 4, 5, 3, P.hair); R(3, 4, 2, 5, P.hair);
    R(8, 8, 2, 1, P.eye);
    R(11, 5, 8, 6, P.shirt); R(11, 10, 8, 1, P.shirtDk);
    R(19, 6, 6, 5, P.pants);
    R(25, 6, 3, 5, P.shoe);
    return outline(c, '#1a1a2e');
  }
  function sitSprite() {
    const c = mk(16, 20), g = c.getContext('2d');
    const R = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    R(4, 7, 8, 7, P.skin); R(4, 6, 8, 3, P.hair); R(4, 9, 1, 3, P.hair); R(11, 9, 1, 3, P.hair);
    R(6, 10, 1, 2, P.eye); R(9, 10, 1, 2, P.eye);
    R(4, 14, 8, 4, P.shirt); R(2, 14, 2, 3, P.shirt); R(12, 14, 2, 3, P.shirt);
    R(4, 18, 8, 1, P.pants);
    R(3, 18, 3, 1, P.shoe); R(10, 18, 3, 1, P.shoe);
    return outline(c, '#1a1a2e');
  }

  function build() {
    const out = { player: [], palm: [], tree: [], playerShadow: mk(16, 5) };
    out.x = xSprite();
    out.xShut = xSprite(true);
    out.idle = [0, 1, 2, 3].map((d) => [0, 1, 2, 3].map((k) => playerFrame(d, 0, { low: k & 1, shut: k & 2 })));
    out.xShadow = mk(16, 5);
    ellipse(out.xShadow.getContext('2d'), SHADOW, 8, 2, 6, 2);
    out.lying = lyingSprite();
    out.sit = sitSprite();
    for (let d = 0; d < 4; d++) {
      out.player.push([]);
      for (let f = 0; f < 4; f++) out.player[d].push(playerFrame(d, f));
    }
    for (let k = 0; k < 4; k++) out.palm.push(palmFrame(k));
    for (let v = 0; v < 3; v++) {
      out.tree.push([]);
      for (let k = 0; k < 4; k++) out.tree[v].push(treeFrame(v, k));
    }
    out.rock = rock();
    out.bush = bush();
    ellipse(out.playerShadow.getContext('2d'), SHADOW, 8, 2, 6, 2);
    // feet offsets inside each sprite
    out.feet = { palm: [20, 42], tree: [13, 30], rock: [8, 10], bush: [8, 9] };
    return out;
  }

  return { build, palmFrame, palmUp };
})();
