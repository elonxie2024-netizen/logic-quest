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
  // Small black dot eyes and simple mouths, sized to sit on the thick stroke with a margin around them.
  const FACES = {
    normal: [[21, 23, 2, 3], [28, 23, 2, 3], [23, 28, 1, 1], [24, 29, 4, 1], [28, 28, 1, 1]],
    squint: [[20, 25, 4, 1], [27, 25, 4, 1], [20, 22, 3, 1], [23, 23, 1, 1], [26, 23, 1, 1], [27, 22, 3, 1], [24, 29, 4, 1]],
    surprised: [[21, 22, 3, 4], [28, 22, 3, 4], [21, 19, 3, 1], [28, 19, 3, 1], [25, 29, 3, 3]],
    happy: [[20, 25, 1, 1], [21, 24, 2, 1], [23, 25, 1, 1], [27, 25, 1, 1], [28, 24, 2, 1], [30, 25, 1, 1],
      [23, 28, 1, 1], [24, 29, 4, 1], [28, 28, 1, 1]],
    worried: [[21, 24, 2, 3], [28, 24, 2, 3], [20, 22, 2, 1], [22, 21, 2, 1], [27, 21, 2, 1], [29, 22, 2, 1],
      [24, 30, 2, 1], [26, 29, 1, 1], [27, 30, 2, 1]],
    tipped: [[20, 23, 1, 1], [22, 23, 1, 1], [21, 24, 1, 1], [20, 25, 1, 1], [22, 25, 1, 1],
      [27, 23, 1, 1], [29, 23, 1, 1], [28, 24, 1, 1], [27, 25, 1, 1], [29, 25, 1, 1],
      [24, 29, 1, 1], [25, 28, 1, 1], [26, 29, 1, 1], [27, 28, 1, 1], [28, 29, 1, 1]],
  };
  // frown1..frown6: the same small eyes, brows that slant harder toward the middle and a mouth that sags further
  for (let k = 1; k <= 6; k++) {
    const f = [];
    const eyeH = k >= 3 ? 2 : 3, eyeY = k >= 3 ? 24 : 23;
    f.push([21, eyeY, 2, eyeH], [28, eyeY, 2, eyeH]);
    const len = k >= 4 ? 4 : 3, slope = Math.min(k, 4) / 3, bh = k >= 5 ? 2 : 1;
    for (let i = 0; i < len; i++) {
      const y = 20 + Math.round(i * slope) + (k >= 2 ? 1 : 0);
      f.push([19 + i, y, 1, bh], [32 - i - 1 + 0, y, 1, bh]);
    }
    f.push([24, 29, 4, 1]);                       // mouth: flat centre, corners drooping further each level
    const drop = Math.min(1 + Math.floor(k / 2), 3);
    for (let d = 1; d <= drop; d++) f.push([24 - d, 29 + d, 1, 1], [27 + d, 29 + d, 1, 1]);
    FACES['frown' + k] = f;
  }
  // reading: half-closed eyes moving along a line
  for (let i = 0; i < 3; i++) FACES['read' + i] = [[20 + i, 25, 2, 2], [27 + i, 25, 2, 2], [20, 23, 3, 1], [28, 23, 3, 1], [24, 29, 4, 1]];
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
    if (face === 'puff') { g.drawImage(Monster.portrait(), x, y); return; }
    if (face === 'mad') { Monster.hot(true); g.drawImage(Monster.portrait(), x, y); Monster.hot(false); Monster.bump(g, x + 27, y + 15, 1.5); return; }
    if (!cache[face]) cache[face] = build(face);
    g.drawImage(cache[face], x, y);
  }

  return { draw, faces: Object.keys(FACES) };
})();
