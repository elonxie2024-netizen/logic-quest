// Shared pixel UI pieces: the gold-framed panel and the selectable list.
const UI = (() => {
  const W = 320;

  function frame(g, x, y, w, h) {
    g.fillStyle = 'rgba(10,14,38,0.45)';
    g.fillRect(x + 2, y + 2, w, h);
    g.fillStyle = '#141b4a';
    g.fillRect(x + 1, y + 1, w - 2, h - 2);
    g.fillStyle = '#ffd23f';
    g.fillRect(x + 1, y, w - 2, 1);
    g.fillRect(x + 1, y + h - 1, w - 2, 1);
    g.fillRect(x, y + 1, 1, h - 2);
    g.fillRect(x + w - 1, y + 1, 1, h - 2);
    g.fillStyle = '#2c3a7a';
    g.fillRect(x + 2, y + 2, w - 4, 1);
  }

  // a slider row: its name, then a track with a knob and a small notch at the normal level. Returns where the track is.
  const TRACK = 60;
  function slider(g, it, y, color) {
    const x = W / 2 + 4 - 55, tx = x + 50, at = Math.round(it.slider / it.max * TRACK), notch = Math.round(it.normal / it.max * TRACK);
    PixelFont.draw(g, it.label, x, y, { color, shadow: '#0a0e26', so: 1 });
    g.fillStyle = '#0a0e26'; g.fillRect(tx - 1, y + 2, TRACK + 3, 4);
    g.fillStyle = '#4b5390'; g.fillRect(tx, y + 3, TRACK + 1, 2); g.fillRect(tx + notch, y + 6, 1, 2);
    g.fillStyle = it.off ? '#6f7aa8' : '#ffd23f'; g.fillRect(tx, y + 3, at, 2);
    g.fillStyle = '#0a0e26'; g.fillRect(tx + at - 2, y - 1, 5, 9);
    g.fillStyle = it.off ? '#8a93c8' : color; g.fillRect(tx + at - 1, y, 3, 7);
    return { x: tx, w: TRACK };
  }

  // Draws a centered list panel; returns its size and the clickable rows.
  function list(g, t, items, sel, top) {
    let maxW = 0;
    for (const it of items) maxW = Math.max(maxW, it.slider === undefined ? PixelFont.measure(it.label, 1) : 110);
    const w = maxW + 40;
    const h = items.length * 10 + 12;
    const x = Math.round((W - w) / 2);
    frame(g, x, top, w, h);
    const rects = [];
    items.forEach((it, i) => {
      const y = top + 7 + i * 10;
      const color = !it.enabled ? '#5a6190' : i === sel ? '#ffd23f' : '#ffffff';
      let bar = null;
      if (it.slider !== undefined) bar = slider(g, it, y, color);
      else PixelFont.draw(g, it.label, W / 2 + 4, y, { color, align: 'center', shadow: '#0a0e26', so: 1 });
      if (i === sel) {
        const cx = x + 9 + (Math.floor(t * 3) % 2);
        g.fillStyle = '#ffd23f';
        g.fillRect(cx, y + 1, 1, 5);
        g.fillRect(cx + 1, y + 2, 1, 3);
        g.fillRect(cx + 2, y + 3, 1, 1);
      }
      rects.push({ x, y, w, h: 7, idx: i, enabled: it.enabled, bar });
    });
    return { x, w, h, rects };
  }

  // a small yellow triangle with a dark edge, (x, y) at the middle of it, nudged by bob along the way it points
  function arrow(g, x, y, dir, bob) {
    const side = dir === 'left' || dir === 'right', back = dir === 'left' || dir === 'up';
    const px = (along, across, len, wide, col) => {            // along: 0 = the wide end .. 4 = the tip
      const p = back ? 3 - along - len : along - 2;
      g.fillStyle = col;
      if (side) g.fillRect(x + bob + p, y + across, len, wide); else g.fillRect(x + across, y + bob + p + 2, wide, len);
    };
    for (let i = 0; i < 6; i++) px(i - 1, i - 5, 2, 11 - i * 2, '#0a0e26');
    for (let i = 0; i < 5; i++) px(i, i - 4, 1, 9 - i * 2, i === 0 ? '#ffe98a' : '#ffd23f');
  }

  // Calling attention to something on screen, k seconds after it started: it jumps to double size and settles back,
  // then keeps changing between lit and unlit, about once a second. Point UI.arrow at it as well.
  const POP = 0.7;
  const attention = (k) => ({
    size: k >= POP ? 1 : 1 + Math.round(4 * (k < 0.15 ? k / 0.15 : k < 0.3 ? 1 : 1 - (k - 0.3) / (POP - 0.3))) / 4,
    lit: k < POP || (k - POP) % 1 >= 0.5,
  });

  return { frame, list, arrow, attention };
})();
