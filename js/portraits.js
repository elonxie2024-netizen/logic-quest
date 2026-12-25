// Big pixel portraits of X with expressions, drawn in code: a 24x24 grid (plus outline = 26x26), shown at 2x = 52x52.
const Portraits = (() => {
  const cache = {};
  const BODY = '#ff8a3d', LIGHT = '#ffb066', DARK = '#e8702a', INK = '#1a1a2e';
  const N = 24;

  function bodyCanvas() {
    const c = document.createElement('canvas');
    c.width = N; c.height = N;
    const g = c.getContext('2d');
    const m = XShape.mask(N, { thick: 0.1, thin: 0.05 });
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

  // face pixels per expression, as [x, y, w, h] on the 24 grid, sitting on the swollen middle of the thick stroke
  const FACES = {
    normal: [[10, 10, 1, 2], [13, 10, 1, 2], [11, 13, 2, 1]],
    squint: [[9, 11, 3, 1], [12, 11, 3, 1], [10, 9, 2, 1], [13, 9, 2, 1], [11, 14, 2, 1]],
    surprised: [[10, 10, 1, 2], [13, 10, 1, 2], [11, 13, 2, 2]],
    happy: [[8, 10, 1, 1], [9, 9, 1, 1], [10, 10, 1, 1], [12, 10, 1, 1], [13, 9, 1, 1], [14, 10, 1, 1],
      [9, 12, 1, 1], [10, 13, 3, 1], [13, 12, 1, 1]],
    worried: [[9, 10, 1, 2], [13, 10, 1, 2], [8, 9, 1, 1], [9, 8, 1, 1], [14, 9, 1, 1], [13, 8, 1, 1],
      [10, 13, 3, 1], [9, 14, 1, 1], [13, 14, 1, 1]],
    tipped: [[8, 9, 1, 1], [10, 9, 1, 1], [9, 10, 1, 1], [8, 11, 1, 1], [10, 11, 1, 1],
      [12, 9, 1, 1], [14, 9, 1, 1], [13, 10, 1, 1], [12, 11, 1, 1], [14, 11, 1, 1],
      [10, 14, 1, 1], [11, 13, 1, 1], [12, 14, 1, 1]],
  };

  function build(face) {
    const base = bodyCanvas();
    const g = base.getContext('2d');
    g.fillStyle = INK;
    for (const [x, y, w, h] of FACES[face] || FACES.normal) g.fillRect(x, y, w, h);

    // dark outline around the letter, one grid pixel thick
    const id = g.getImageData(0, 0, N, N).data;
    const solid = (x, y) => x >= 0 && y >= 0 && x < N && y < N && id[(y * N + x) * 4 + 3] > 0;
    const small = document.createElement('canvas');
    small.width = N + 2; small.height = N + 2;
    const og = small.getContext('2d');
    og.fillStyle = INK;
    for (let y = -1; y <= N; y++) {
      for (let x = -1; x <= N; x++) {
        if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) og.fillRect(x + 1, y + 1, 1, 1);
      }
    }
    og.drawImage(base, 1, 1);

    // chunky 2x; a tipped-over X sits lower in the frame
    const big = document.createElement('canvas');
    big.width = 52; big.height = 52;
    const bg = big.getContext('2d');
    bg.imageSmoothingEnabled = false;
    bg.drawImage(small, 0, face === 'tipped' ? 6 : 0, 52, 52);
    return big;
  }

  // x, y is the top-left of a 52x52 area
  function draw(g, face, x, y) {
    if (!cache[face]) cache[face] = build(face);
    g.drawImage(cache[face], x, y);
  }

  return { draw, faces: Object.keys(FACES) };
})();
