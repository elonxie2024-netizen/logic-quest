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
      note: 'Start with the {whole} amount. Take away the {part} that is gone, and what is {left} is your answer.',
      bank: ['smallest', 'equal'],                        // words that don't belong anywhere
      hints: [                                            // X's line for a wrong word, per gap
        { smallest: [270, 'normal', 'Not quite. Think of the pool before the wave came. Was that the small number?'],
          left: [271, 'normal', "Not quite. That's where you end up. Where do you begin?"],
          other: [272, 'normal', 'Not quite. Think about the pool before the wave came.'] },
        { whole: [273, 'normal', 'Not quite. If the whole amount was gone, there would be nothing to count.'],
          left: [274, 'normal', 'Not quite. The ones that are left are the ones that stayed.'],
          other: [275, 'normal', 'Not quite. The wave took some of the starfish, but not all of them.'] },
        { whole: [276, 'normal', "Not quite. That's what you had before anything was gone."],
          other: [277, 'normal', 'Not quite. Think about what you counted once the water was calm again.'] },
      ],
    },
    multiplication: {
      topic: 'ARITHMETIC', title: 'Multiplication', eq: '3 * 4 = 12',
      note: 'When every group is the {same} size, count the {groups}, count how many are in {each} one, and multiply.',
      bank: ['total', 'different'],
      hints: [
        { different: [278, 'normal', 'Not quite. If one tree had 5 coconuts and the others had 4, would 3 times 4 still work?'],
          other: [279, 'normal', 'Not quite. What did all of the trees have in common?'] },
        { total: [280, 'normal', "Not quite. The total is what you're trying to find."],
          other: [281, 'normal', 'Not quite. Think of the coconuts. What were there 3 of?'] },
        { groups: [282, 'normal', "Not quite. You've counted those already. Now look inside one of them."],
          total: [283, 'normal', "Not quite. One tree didn't have all 12."],
          other: [284, 'normal', 'Not quite. Think of the coconuts. Where did the 4 come from?'] },
      ],
    },
  };

  // places on the map. flag: what has to have happened before it's on there (none: it always is)
  const places = {
    port: { name: 'Unknown Dock', flag: 'landed' },
    island: { name: 'Tutorial island' },
  };

  // things to look up, in the scroll's Tools tab. needs: the page that brings it. lie: what every number in it says while you are in a fight
  const tools = {
    line: { title: 'Number line', kind: 'line', needs: 'subtraction', max: 20, lie: 843 },
    times: { title: 'Times table', kind: 'table', needs: 'multiplication', max: 12, lie: 842 },
  };

  const items = {
    starfish: { name: 'Starfish', desc: 'A starfish the wave brought back. It looks pleased about it.' },
    coconut: { name: 'Coconut', desc: "It was on the ground, so it doesn't count. The answer is still 12." },
    sign: { name: 'Lying Sign', desc: 'A sign from the thing in my boat. It says to subtract. It is not to be trusted.' },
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

  // a coconut of radius R (game pixels)
  const cocoCache = {};
  function coconut(R) {
    if (cocoCache[R]) return cocoCache[R];
    const size = 2 * R + 3, mid = size / 2;
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    const g = c.getContext('2d');
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = x + 0.5 - mid, dy = y + 0.5 - mid;
        if (Math.hypot(dx, dy) > R) continue;
        let col = '#8a5a2b';
        if (dx + dy > R * 0.6) col = '#6e4520';                                    // shaded lower right
        else if (Math.hypot(dx + R * 0.4, dy + R * 0.4) < R * 0.3) col = '#c08a4a'; // shine
        else if (R > 6 && (x * 5 + y * 3) % 7 === 0) col = '#7a4d24';               // husk fibres
        g.fillStyle = col;
        g.fillRect(x, y, 1, 1);
      }
    }
    if (R > 6) { g.fillStyle = '#3a220d'; for (const [dx, dy] of [[0, -3], [4, -2], [2, 1]]) g.fillRect(Math.floor(mid) + dx, Math.floor(mid) + dy, 2, 2); }
    outline(c, '#3a220d');
    cocoCache[R] = c;
    return c;
  }

  // an item's picture, 28x26, for the item-get box and the inventory slots
  const sprites = {};
  function sprite(id) {
    if (sprites[id]) return sprites[id];
    const c = document.createElement('canvas');
    c.width = 28; c.height = 26;
    if (id === 'starfish') c.getContext('2d').drawImage(starfish(11), 1, 0);
    if (id === 'coconut') c.getContext('2d').drawImage(coconut(11), 1, 0);
    if (id === 'bitten') {                                       // the same coconut with a bite's worth of teeth marks
      const g = c.getContext('2d');
      g.drawImage(coconut(11), 1, 0);
      for (const [x, y] of [[17, 5], [15, 8], [15, 11], [17, 14], [20, 5], [23, 7], [20, 15], [22, 13]]) { g.fillStyle = '#3a220d'; g.fillRect(x, y, 2, 2); g.fillStyle = '#e8cfa0'; g.fillRect(x, y + 1, 1, 1); }
    }
    if (id === 'sign') c.getContext('2d').drawImage(Monster.signItem(), 0, 0);
    sprites[id] = c;
    return c;
  }

  return { entries, places, tools, items, sprite, starfish, coconut, outline };
})();
