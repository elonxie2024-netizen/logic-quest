// Big pixel portraits of X with expressions, drawn in code (24x24 grid, shown at 2x = 48x48).
const Portraits = (() => {
  const cache = {};
  const BODY = '#ff8a3d', LIGHT = '#ffb066', DARK = '#e8702a', INK = '#1a1a2e';

  const N = 50; // the serif X is drawn on a 50x50 grid (1 world pixel each); the outline makes it 52x52

  function bodyCanvas() {
    const c = document.createElement('canvas');
    c.width = N; c.height = N;
    const g = c.getContext('2d');
    const m = XShape.mask(N, { thick: 0.1, thin: 0.04, hub: 0.2 });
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

  // face pixels per expression, as [x, y, w, h] rectangles on the 24x24 grid
  const FACES = {
    normal: [[9, 7, 2, 2], [13, 7, 2, 2], [9, 10, 1, 1], [10, 11, 4, 1], [14, 10, 1, 1]],
    squint: [[8, 8, 3, 1], [13, 8, 3, 1], [9, 6, 2, 1], [13, 6, 2, 1], [10, 11, 4, 1]],
    surprised: [[9, 7, 2, 3], [13, 7, 2, 3], [11, 10, 2, 2]],
    happy: [[8, 8, 1, 1], [9, 7, 1, 1], [10, 8, 1, 1], [13, 8, 1, 1], [14, 7, 1, 1], [15, 8, 1, 1],
      [9, 10, 1, 1], [10, 11, 4, 1], [14, 10, 1, 1]],
    worried: [[9, 8, 2, 2], [13, 8, 2, 2], [8, 6, 1, 1], [9, 6, 1, 1], [10, 5, 1, 1], [14, 5, 1, 1], [15, 6, 1, 1],
      [16, 6, 0, 0], [10, 11, 4, 1], [9, 12, 1, 1], [14, 12, 1, 1]],
    tipped: [[8, 7, 1, 1], [10, 7, 1, 1], [9, 8, 1, 1], [8, 9, 1, 1], [10, 9, 1, 1],
      [13, 7, 1, 1], [15, 7, 1, 1], [14, 8, 1, 1], [13, 9, 1, 1], [15, 9, 1, 1], [10, 11, 1, 1], [11, 12, 1, 1], [12, 11, 1, 1], [13, 12, 1, 1]],
  };

  function build(face) {
    const base = bodyCanvas();
    const g = base.getContext('2d');
    g.fillStyle = INK;
    // faces are designed on a 24 grid; draw them doubled, nudged onto the middle of the letter
    for (const [x, y, w, h] of FACES[face] || FACES.normal) if (w && h) g.fillRect(x * 2 + 1, y * 2 + 6, w * 2, h * 2);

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

    // a tipped-over X sits lower in the frame
    if (face !== 'tipped') return out;
    const low = document.createElement('canvas');
    low.width = 52; low.height = 52;
    low.getContext('2d').drawImage(out, 0, 6);
    return low;
  }

  // x, y is the top-left of a 52x52 area
  function draw(g, face, x, y) {
    if (!cache[face]) cache[face] = build(face);
    g.drawImage(cache[face], x, y);
  }

  return { draw, faces: Object.keys(FACES) };
})();
