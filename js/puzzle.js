// The first puzzle: the shell rock on the beach. Look closer, count the shells, type the total.
// (No scroll reward yet: that comes later.)
const ShellPuzzle = (() => {
  const INK = '#2a2f3d';
  let shellImgs = null;

  // scanline ellipse, crisp pixels
  function ell(g, col, cx, cy, rx, ry) {
    g.fillStyle = col;
    for (let y = -ry; y <= ry; y++) {
      const w = Math.round(rx * Math.sqrt(1 - (y * y) / (ry * ry + 0.0001)));
      g.fillRect(cx - w, cy + y, w * 2 + 1, 1);
    }
  }

  // a scallop shell, 13x11; 'blue' = white with blue dots, 'red' = red with darker ridges
  function makeShell(kind) {
    const c = document.createElement('canvas');
    c.width = 15; c.height = 13;
    const g = c.getContext('2d');
    const inside = (x, y) => {
      const dx = x - 6, dy = y - 5;
      if (y <= 6) return (dx / 6.2) ** 2 + (dy / 5.2) ** 2 <= 1;
      return y <= 9 && Math.abs(dx) <= (10 - y) * 1.5;
    };
    const base = kind === 'blue' ? '#f4f7ff' : '#e0453d';
    for (let y = 0; y < 11; y++) {
      for (let x = 0; x < 13; x++) {
        if (!inside(x, y)) continue;
        let col = base;
        if (kind === 'blue') {
          if (x % 3 === 0 && y % 3 === 1 && y > 1 && y < 8 && Math.abs(x - 6) < 5) col = '#3b6fe0';
        } else {
          const ang = Math.round((x - 6) * 10 / Math.max(1, 10 - y));
          if (ang % 3 === 0 && y < 9) col = '#a82a2a';
          if (x < 5 && y < 4) col = '#f0766d';
        }
        g.fillStyle = col;
        g.fillRect(x + 1, y + 1, 1, 1);
      }
    }
    // outline
    const id = g.getImageData(0, 0, 15, 13).data;
    const solid = (x, y) => x >= 0 && y >= 0 && x < 15 && y < 13 && id[(y * 15 + x) * 4 + 3] > 0;
    g.fillStyle = kind === 'blue' ? '#5a6aa0' : '#6b1c1c';
    for (let y = 0; y < 13; y++) {
      for (let x = 0; x < 15; x++) {
        if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) g.fillRect(x, y, 1, 1);
      }
    }
    return c;
  }

  // the picture shown when you look closer: the top of the rock with 3 blue and 4 red shells
  const BLUE = [[98, 40], [124, 60], [102, 68]];
  const RED = [[176, 38], [202, 56], [226, 42], [186, 70]];
  function closeup(g) {
    g.imageSmoothingEnabled = false;
    g.fillStyle = 'rgba(8,12,32,0.55)';
    g.fillRect(0, 0, 320, 180);
    UI.frame(g, 42, 6, 236, 94);
    const cx = 160, cy = 56;
    ell(g, 'rgba(0,0,0,0.25)', cx + 2, cy + 6, 100, 36);
    ell(g, INK, cx, cy, 100, 36);
    ell(g, '#8d92a0', cx, cy, 98, 34);
    ell(g, '#a4a9b6', cx - 8, cy - 6, 84, 24);
    ell(g, '#c4c8d2', cx - 26, cy - 14, 40, 9);
    g.fillStyle = '#5f6575';
    g.fillRect(cx - 60, cy + 22, 90, 1); g.fillRect(cx - 4, cy - 26, 1, 8); g.fillRect(cx + 60, cy + 8, 30, 1);
    g.fillStyle = '#767c8c';
    for (let i = 0; i < 26; i++) g.fillRect(cx - 80 + ((i * 53) % 160), cy - 22 + ((i * 29) % 44), 2, 1);
    if (!shellImgs) shellImgs = { blue: makeShell('blue'), red: makeShell('red') };
    for (const [x, y] of BLUE) g.drawImage(shellImgs.blue, x, y, 30, 26);
    for (const [x, y] of RED) g.drawImage(shellImgs.red, x, y, 30, 26);
  }

  const run = function* (D) {
    yield D.overlay(closeup);
    yield D.stage(40, 'normal', '[You crouch beside the rock and look closer. Shells are scattered across the top.]');
    yield D.say(41, 'X', 'normal', 'Look closely. Some of the shells are blue and some are red.');
    yield D.say(42, 'X', 'normal', 'Tell me how many there are in total.');
    for (;;) {
      const n = yield D.ask('How many shells are there in total?');
      if (n === 7) break;
      if (n === 3 || n === 4) yield D.say(43, 'X', 'normal', "That's only one colour. Count both groups.");
      else yield D.say(44, 'X', 'worried', 'Not quite. Count each colour, then put the groups together.');
    }
    yield D.say(45, 'X', 'happy', 'Good. Now take this scroll.');
    yield D.hide();
    yield D.overlay(null);
    yield D.call(() => { Game.puzzle.solved = true; Game.flags.scroll = true; });
    yield D.itemGet({ name: 'Scroll', lines: [] });
    yield D.overlay(null);
    yield D.say(46, 'X', 'normal', 'It stores all your knowledge, so you can always check it.');
    yield D.call(() => { Options.setHighlight(true); Guide.arm(); });                      // the corner button starts flashing now
    yield D.sayPassive(47, 'X', 'happy', 'Click the options button in the upper left corner.');
    yield D.waitOptions();
    yield D.guide();                                                     // X narrates the menu while you try it
    yield D.say(63, 'X', 'happy', "That's the whole menu. Come back to it whenever you like, and check the scroll often.");
    yield D.hide();
  };

  return { run, closeup };
})();
