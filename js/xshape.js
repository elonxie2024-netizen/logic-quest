// The shape of X: a classic serif capital X from maths books. A thick stroke down to the right, a thin
// stroke down to the left, and flat serifs with little tips at all four ends.
// XShape.mask(n) gives an n x n array of 0/1 pixels.
const XShape = (() => {
  function seg(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
  }

  function mask(n, opt) {
    opt = opt || {};
    const thick = opt.thick || 0.1;                  // half width of the thick stroke
    const thin = opt.thin || 0.05;                   // half width of the thin stroke
    const st = Math.max(0.05, 1 / n);                // serif thickness
    const tip = Math.max(0.07, 2 / n);               // how far the serif tips reach toward the letter
    const m = new Uint8Array(n * n);
    const rect = (u, v, x0, x1, y0, y1) => u >= x0 && u <= x1 && v >= y0 && v <= y1;
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n, v = (j + 0.5) / n;
        let on = seg(u, v, 0.2, 0.12, 0.8, 0.88) <= thick || seg(u, v, 0.8, 0.12, 0.2, 0.88) <= thin;
        if (!on) {
          for (const [x0, x1] of [[0.04, 0.38], [0.62, 0.96]]) {
            if (rect(u, v, x0, x1, 0.06, 0.06 + st) || rect(u, v, x0, x1, 0.94 - st, 0.94)) on = true;
            for (const x of [x0, x1 - st]) {
              if (rect(u, v, x, x + st, 0.06, 0.06 + tip) || rect(u, v, x, x + st, 0.94 - tip, 0.94)) on = true;
            }
          }
        }
        m[j * n + i] = on ? 1 : 0;
      }
    }
    return m;
  }

  return { mask };
})();
