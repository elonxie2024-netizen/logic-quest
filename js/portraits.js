// Big pixel portraits of X with expressions, drawn in code on a 50x50 grid (outline makes 52x52), 1 world pixel each.
// The letter is the serif X from maths books; the face sits where the two strokes cross.
const Portraits = (() => {
  const cache = {};
  const BODY = '#ff8a3d', LIGHT = '#ffb066', DARK = '#e8702a', INK = '#1a1a2e', WHITE = '#ffffff', PINK = '#ff6f7d';
  const N = 50;

  function bodyCanvas() {
    const c = document.createElement('canvas');
    c.width = N; c.height = N;
    const g = c.getContext('2d');
    const m = XShape.mask(N, { thick: 0.12, thin: 0.06 });
    const on = (x, y) => x >= 0 && y >= 0 && x < N && y < N && m[y * N + x];
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        if (!on(x, y)) continue;
        g.fillStyle = (!on(x - 1, y) || !on(x, y - 1)) ? LIGHT : (!on(x + 1, y) || !on(x, y + 1)) ? DARK : BODY;
        g.fillRect(x, y, 1, 1);
      }
    }
    return c;
  }

  // Face pieces as [x, y, w, h, colour]; colour defaults to ink, 'w' is white, 'p' is pink.
  const eyes = (lx, ly, ww, hh) => [
    [lx, ly, ww, hh, 'w'], [lx + 7, ly, ww, hh, 'w'],
  ];
  const FACES = {
    normal: [
      ...eyes(16, 21, 5, 6), [17, 23, 3, 3], [24, 23, 3, 3], [17, 23, 1, 1, 'w'], [24, 23, 1, 1, 'w'],
      [16, 18, 5, 1], [23, 18, 5, 1],
      [23, 30, 1, 1], [24, 31, 5, 1], [29, 30, 1, 1],
      [16, 29, 2, 1, 'p'], [30, 29, 2, 1, 'p'],
    ],
    squint: [
      ...eyes(17, 24, 4, 2), [18, 25, 2, 1], [25, 25, 2, 1],
      [17, 23, 4, 1], [24, 23, 4, 1], [16, 21, 5, 1], [24, 20, 4, 1], [27, 21, 1, 1],
      [24, 31, 5, 1], [29, 30, 1, 1],
    ],
    surprised: [
      ...eyes(16, 21, 5, 7), [17, 24, 3, 3], [24, 24, 3, 3], [17, 24, 1, 1, 'w'], [24, 24, 1, 1, 'w'],
      [17, 17, 4, 1], [24, 17, 4, 1],
      [24, 30, 4, 4], [25, 31, 2, 2, 'p'],
    ],
    happy: [
      [17, 26, 1, 1], [18, 25, 2, 1], [20, 26, 1, 1], [17, 27, 0, 0], [24, 26, 1, 1], [25, 25, 2, 1], [27, 26, 1, 1],
      [17, 20, 4, 1], [24, 19, 4, 1],
      [22, 29, 1, 1], [23, 30, 1, 1], [24, 31, 5, 1], [29, 30, 1, 1], [30, 29, 1, 1], [25, 30, 3, 1, 'w'],
      [16, 29, 2, 1, 'p'], [31, 29, 2, 1, 'p'],
    ],
    worried: [
      ...eyes(16, 22, 5, 6), [17, 24, 3, 3], [24, 24, 3, 3], [17, 24, 1, 1, 'w'], [24, 24, 1, 1, 'w'],
      [17, 21, 2, 1], [19, 20, 2, 1], [24, 20, 2, 1], [26, 21, 2, 1],
      [23, 32, 2, 1], [25, 31, 1, 1], [26, 31, 1, 1], [27, 32, 2, 1],
    ],
    tipped: [
      [17, 22, 1, 1], [18, 23, 1, 1], [19, 24, 1, 1], [20, 25, 1, 1], [21, 26, 1, 1],
      [21, 22, 1, 1], [20, 23, 1, 1], [18, 25, 1, 1], [17, 26, 1, 1],
      [24, 22, 1, 1], [25, 23, 1, 1], [26, 24, 1, 1], [27, 25, 1, 1], [28, 26, 1, 1],
      [28, 22, 1, 1], [27, 23, 1, 1], [25, 25, 1, 1], [24, 26, 1, 1],
      [23, 31, 1, 1], [24, 30, 1, 1], [25, 31, 1, 1], [26, 30, 1, 1], [27, 31, 1, 1], [28, 30, 1, 1],
    ],
  };
  const COLORS = { w: WHITE, p: PINK };

  function build(face) {
    const base = bodyCanvas();
    const g = base.getContext('2d');
    for (const [x, y, w, h, c] of FACES[face] || FACES.normal) {
      if (!w || !h) continue;
      g.fillStyle = COLORS[c] || INK;
      g.fillRect(x, y, w, h);
    }

    // dark outline around the letter, one pixel thick
    const id = g.getImageData(0, 0, N, N).data;
    const solid = (x, y) => x >= 0 && y >= 0 && x < N && y < N && id[(y * N + x) * 4 + 3] > 0;
    const out = document.createElement('canvas');
    out.width = 52; out.height = 52;
    const og = out.getContext('2d');
    og.fillStyle = INK;
    for (let y = -1; y <= N; y++) {
      for (let x = -1; x <= N; x++) {
        if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) og.fillRect(x + 1, y + 1, 1, 1);
      }
    }
    og.drawImage(base, 1, 1);

    if (face !== 'tipped') return out;   // a tipped-over X sits lower in the frame
    const low = document.createElement('canvas');
    low.width = 52; low.height = 52;
    low.getContext('2d').drawImage(out, 0, 3);
    return low;
  }

  // x, y is the top-left of a 52x52 area
  function draw(g, face, x, y) {
    if (!cache[face]) cache[face] = build(face);
    g.drawImage(cache[face], x, y);
  }

  return { draw, faces: Object.keys(FACES) };
})();
