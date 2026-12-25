// The shape of X: a serif letter like the one in maths books. A thick stroke down to the right, a thin
// stroke down to the left, and little serifs (flat feet with tips) at all four ends.
// XShape.mask(n) gives an n x n array of 0/1 pixels.
const XShape = (() => {
  function seg(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
  }

  function mask(n, opt) {
    opt = opt || {};
    const thick = opt.thick || 0.1;
    const thin = Math.max(opt.thin || 0.035, 0.45 / n);
    const st = Math.max(0.045, 0.9 / n);       // serif thickness
    const tip = 0.075;                          // how far the serif tips reach toward the letter
    const hub = opt.hub || 0;                   // optional round middle, to give the face room
    const m = new Uint8Array(n * n);
    const rect = (u, v, x0, x1, y0, y1) => u >= x0 && u <= x1 && v >= y0 && v <= y1;
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n, v = (j + 0.5) / n;
        let on = seg(u, v, 0.2, 0.12, 0.8, 0.88) <= thick || seg(u, v, 0.8, 0.12, 0.2, 0.88) <= thin;
        if (!on) {
          for (const [x0, x1] of [[0.06, 0.36], [0.64, 0.94]]) {
            if (rect(u, v, x0, x1, 0.08, 0.08 + st) || rect(u, v, x0, x1, 0.92 - st, 0.92)) on = true;
            // tips at both ends of every serif
            for (const x of [x0, x1 - st]) {
              if (rect(u, v, x, x + st, 0.08, 0.08 + tip) || rect(u, v, x, x + st, 0.92 - tip, 0.92)) on = true;
            }
          }
        }
        if (!on && hub && Math.hypot((u - 0.5) * 1.05, v - 0.5) <= hub) on = true;
        m[j * n + i] = on ? 1 : 0;
      }
    }
    return m;
  }

  return { mask };
})();
