// The game's content as data: what the scroll can hold and what items exist. A puzzle unlocks an entry or hands
// over an item by id, so adding more is a matter of adding rows here and in puzzle.js.
const Content = (() => {
  // scroll pages, in the order they are usually unlocked
  const entries = {
    addition: {
      topic: 'ARITHMETIC', title: 'Addition', eq: '3 + 4 = 7',
      note: ['Count both groups and add the numbers', 'to get the total.'],
    },
    subtraction: {
      topic: 'ARITHMETIC', title: 'Subtraction', eq: '8 - 3 = 5',
      note: ['Take away the ones that left.', 'What is still there is the answer.'],
    },
  };

  const items = {
    starfish: { name: 'Starfish', desc: 'A starfish the wave brought back. It looks pleased about it.' },
  };

  // dark outline around whatever has been drawn on a canvas
  function outline(c, col) {
    const w = c.width, h = c.height, g = c.getContext('2d');
    const id = g.getImageData(0, 0, w, h).data;
    const solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && id[(y * w + x) * 4 + 3] > 0;
    g.fillStyle = col;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) g.fillRect(x, y, 1, 1);
    }
  }

  // a five-armed starfish of outer radius R (game pixels); `ghost` draws the pale, washed-away version
  const starCache = {};
  function starfish(R, ghost) {
    const key = R + (ghost ? 'g' : '');
    if (starCache[key]) return starCache[key];
    const size = 2 * R + 3, mid = size / 2;
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    const g = c.getContext('2d');
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = x + 0.5 - mid, dy = y + 0.5 - mid, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx) + Math.PI / 2;
        const arm = Math.abs(Math.cos(2.5 * a));
        if (d > R * (0.38 + 0.62 * Math.pow(arm, 1.5))) continue;
        let col;
        if (ghost) col = (x + y) % 2 ? '#d8ecff' : '#bcdcf6';
        else {
          col = '#f28c3a';
          if (dx + dy > R * 0.35) col = '#d9701f';                                   // shaded lower right
          if (arm > 0.93 && d > R * 0.35 && d < R * 0.9 && Math.round(d) % 3 === 0) col = '#ffd08a';  // dots down each arm
          if (d < R * 0.2) col = '#ffb36b';
        }
        g.fillStyle = col;
        g.fillRect(x, y, 1, 1);
      }
    }
    outline(c, ghost ? '#7fa6cc' : '#6b2f0c');
    starCache[key] = c;
    return c;
  }

  // an item's picture, 28x26, for the item-get box and the inventory slots
  const sprites = {};
  function sprite(id) {
    if (sprites[id]) return sprites[id];
    const c = document.createElement('canvas');
    c.width = 28; c.height = 26;
    if (id === 'starfish') c.getContext('2d').drawImage(starfish(11), 1, 0);
    sprites[id] = c;
    return c;
  }

  return { entries, items, sprite, starfish, outline };
})();
