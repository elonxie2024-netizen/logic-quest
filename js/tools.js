// Tools: what the scroll keeps for looking things up. Each one is a row in Content.tools; its `kind` says which of these
// draws it. Opening one in the middle of a fight is options.js's business: the sign is only for your pages, a tool
// does open, but every number in it is the same one (lie).
const Tools = (() => {
  const S = 0.75;
  const text = (g, s, x, y, color, align) => PixelFont.draw(g, s, x, y, { color, align: align || 'left', shadow: '#0a0e26', so: S, scale: S });
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const inside = (p, r, m) => p.x >= r.x - m && p.x < r.x + r.w + m && p.y >= r.y - m && p.y < r.y + r.h + m;
  const STEP = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
  function math(g, src, x, y, color, digit, align) {
    const m = MathText.render(src, Settings.values.eqDetail, 240, { digit });
    const px = align === 'right' ? x - m.w : align === 'center' ? x - m.w / 2 : x;
    MathText.draw(g, m, px + 1, y + 1, '#0a0e26'); MathText.draw(g, m, px, y, color);
  }

  // ---- a multiplication table: move over it, and the row and column you are on light up ----
  const table = (() => {
    const X = 24, Y = 2, W = 272, H = 168, CW = 20, CH = 11, GX = X + 6, GY = Y + 21;
    let a = 1, b = 1;                                                // the row and the column
    const value = (r, c, lie) => lie || r * c;
    return {
      key(c, T) { const d = STEP[c]; if (!d) return false; const x = clamp(b + d[0], 1, T.max), y = clamp(a + d[1], 1, T.max); if (x !== b || y !== a) { b = x; a = y; Sound.move(); } return true; },
      move(p, T) {
        const c = Math.floor((p.x - GX) / CW), r = Math.floor((p.y - GY) / CH);
        if (c < 1 || r < 1 || c > T.max || r > T.max) return 'default';
        if (r !== a || c !== b) { a = r; b = c; Sound.move(); }
        return 'pointer';
      },
      down(p, T) { this.move(p, T); return inside(p, { x: X, y: Y, w: W, h: H }, 0); },
      up() {},
      draw(g, t, T, lie) {
        UI.frame(g, X, Y, W, H);
        PixelFont.draw(g, T.title, X + 8, Y + 8, { color: '#ffd23f', shadow: '#0a0e26', so: 1 });
        math(g, a + ' * ' + b + ' = ' + value(a, b, lie), X + W - 10, Y + 5, '#ffffff', 10, 'right');
        for (let r = 0; r <= T.max; r++) for (let c = 0; c <= T.max; c++) {
          const x = GX + c * CW, y = GY + r * CH, head = !r || !c, me = r === a && c === b, lit = (r === a && c <= b) || (c === b && r <= a);
          g.fillStyle = me ? '#ffd23f' : lit ? '#3b4da0' : head ? '#2c3a7a' : (r + c) % 2 ? '#1a2256' : '#1d2760';
          g.fillRect(x, y, CW - 1, CH - 1);
          if (!r && !c) continue;
          const s = String(head ? r || c : value(r, c, lie)), w = PixelFont.measure(s, S);
          PixelFont.draw(g, s, x + Math.round((CW - 1 - w) / 2), y + 2.5, { color: me ? '#141b4a' : lit && head ? '#ffd23f' : head ? '#c9d0f0' : lit ? '#ffffff' : '#a9b2dc', scale: S });
        }
        text(g, 'Esc: back', 160, 172, '#e8f2ff', 'center');
      },
      _at: () => [a, b],
    };
  })();

  // ---- a number line: where you start, and a jump to the left or right ----
  const line = (() => {
    const X = 24, Y = 22, W = 272, H = 122, X0 = 50, U = 11, AX = Y + 70;
    let s = 8, n = -3, grab = null, rects = {};
    const px = (v) => X0 + v * U;
    const start = (v, T) => { v = clamp(v, 0, T.max); const k = clamp(n, -v, T.max - v); if (v !== s || k !== n) { s = v; n = k; Sound.move(); } };
    const jump = (v, T) => { v = clamp(v, -s, T.max - s); if (v !== n) { n = v; Sound.move(); } };
    const near = (p) => p.y > AX - 34 && p.y < AX + 16 && p.x > X0 - 6 && p.x < X0 + 20 * U + 6;
    return {
      key(c, T) { const d = STEP[c]; if (!d) return false; if (d[0]) start(s + d[0], T); else jump(n - d[1], T); return true; },
      move(p, T) {
        const v = Math.round((p.x - X0) / U);
        if (grab === 's') start(v, T); else if (grab === 'e') jump(v - s, T);
        return grab ? 'grabbing' : Object.values(rects).some((r) => inside(p, r, 2)) ? 'pointer' : near(p) ? 'grab' : 'default';
      },
      down(p, T) {
        for (const k in rects) if (inside(p, rects[k], 2)) { if (k[0] === 's') start(s + (k === 's+' ? 1 : -1), T); else jump(n + (k === 'j+' ? 1 : -1), T); return true; }
        if (near(p)) { grab = Math.abs(p.x - px(s + n)) < Math.abs(p.x - px(s)) ? 'e' : 's'; this.move(p, T); return true; }   // whichever end is closer
        return inside(p, { x: X, y: Y, w: W, h: H }, 0);
      },
      up() { grab = null; },
      draw(g, t, T, lie) {
        const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
        UI.frame(g, X, Y, W, H);
        PixelFont.draw(g, T.title, X + 8, Y + 8, { color: '#ffd23f', shadow: '#0a0e26', so: 1 });
        const e = s + n;
        math(g, (lie || s) + (n < 0 ? ' - ' : ' + ') + (lie || Math.abs(n)) + ' = ' + (lie || e), X + W - 10, Y + 5, '#ffffff', 10, 'right');
        R(X0 - 8, AX, T.max * U + 17, 1, '#8a93c8');
        for (const [x, d] of [[X0 - 9, 1], [X0 + T.max * U + 9, -1]]) for (let k = 0; k < 3; k++) R(x + k * d, AX - k, 1, 1 + k * 2, '#8a93c8');
        if (n) R(Math.min(px(s), px(e)), AX - 1, Math.abs(n) * U + 1, 3, '#3b4da0');
        for (let v = 0; v <= T.max; v++) {
          const on = v === s || v === e, big = v % 5 === 0;
          R(px(v), AX - (big ? 3 : 2), 1, big ? 7 : 5, '#c9d0f0');
          PixelFont.draw(g, String(lie || v), px(v) + 1, AX + 7, { color: v === e && n ? '#ffd23f' : on ? '#ffffff' : big ? '#c9d0f0' : '#8a93c8', align: 'center', shadow: '#0a0e26', so: lie ? 0.5 : S, scale: lie ? 0.5 : S });     // three digits only fit smaller
        }
        if (n) {                                                     // the jump, as an arch with an arrowhead where it lands
          const hi = Math.min(34, 10 + Math.abs(n) * 2), len = Math.abs(n) * U, seen = new Set(), foot = (k) => AX - 5 - Math.round(4 * hi * k * (1 - k));
          for (let i = 0; i <= len * 4; i++) { const k = i / (len * 4), x = Math.round(px(s) + n * U * k), y = foot(k), id = x + ',' + y; if (!seen.has(id)) { seen.add(id); R(x, y, 1, 1, '#ffd23f'); } }
          for (let k = 0; k < 4; k++) R(px(e) - 3 + k, AX - 8 + k, 7 - k * 2, 1, '#ffd23f');
        }
        R(px(s) - 2, AX - 2, 5, 5, '#0a0e26'); R(px(s) - 1, AX - 1, 3, 3, '#ffffff');
        if (n) { R(px(e) - 2, AX - 2, 5, 5, '#0a0e26'); R(px(e) - 1, AX - 1, 3, 3, '#ffd23f'); }
        // the two numbers, each between its own small arrows
        rects = {};
        const y = Y + 98, tri = (id, x, d) => { rects[id] = { x, y, w: 4, h: 7 }; g.fillStyle = '#ffd23f'; for (let i = 0; i < 4; i++) g.fillRect(d < 0 ? x + 3 - i : x + i, y + i, 1, 7 - i * 2); };
        text(g, 'Start', 56, y + 1, '#8a93c8'); tri('s-', 84, -1); text(g, String(lie || s), 101, y + 1, '#ffffff', 'center'); tri('s+', 112, 1);
        text(g, 'Jump', 164, y + 1, '#8a93c8'); tri('j-', 188, -1); text(g, (lie || Math.abs(n)) + (n ? (n < 0 ? ' left' : ' right') : ''), 219, y + 1, '#ffd23f', 'center'); tri('j+', 244, 1);
        text(g, 'Left/Right', 90, y + 12, '#5a669c', 'center'); text(g, 'Up/Down', 209, y + 12, '#5a669c', 'center');
        PixelFont.draw(g, 'Esc: back', 160, Y + H + 7, { align: 'center', color: '#e8f2ff', shadow: '#141b4a', so: 1 });
      },
      _at: () => [s, n],
    };
  })();

  const KINDS = { table, line };
  let id = null, blocked = false;
  const T = () => Content.tools[id], K = () => KINDS[T().kind];
  return {
    open(i, no) { id = i; blocked = !!no; K().up(); },              // no: you're in a fight
    id: () => id,
    key: (c) => K().key(c, T()), move: (p) => K().move(p, T()), down: (p) => K().down(p, T()), up: () => { if (id) K().up(); },
    draw: (g, t) => K().draw(g, t, T(), blocked ? T().lie : 0),
    _test: KINDS,
  };
})();
