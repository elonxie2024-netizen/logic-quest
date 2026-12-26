// The "you got an item" moment: a big blank square in the middle of the screen is coloured in pixel by pixel,
// starting at the top-left corner, going right, then down, then left, then up, and spiralling inward until
// the item is revealed in the middle of its box.
const ItemGet = (() => {
  const N = 48;                 // the box is 48x48 world pixels
  const RATE = 900;             // pixels coloured per second
  const BX = (320 - N) / 2, BY = 24;

  let art = null, order = null, scrollImg = null, frameImg = null;
  let active = false, t = 0, painted = 0, phase = 'wait', closed = false, item = null;
  let layer = null, lg = null, finalData = null;
  let wired = false;

  function scrollSprite() {
    const c = document.createElement('canvas');
    c.width = 28; c.height = 26;
    const g = c.getContext('2d');
    const R = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    // the torn sheet
    R(5, 5, 18, 16, '#f2e2ae');
    R(5, 5, 18, 1, '#fff3cf'); R(5, 20, 18, 1, '#d8c283');
    for (let i = 0; i < 4; i++) R(8, 8 + i * 3, i % 2 ? 9 : 13, 1, '#b79a58');
    for (let y = 6; y < 20; y++) R(23, y, (y * 7) % 3, 1, '#f2e2ae'); // ragged torn edge
    // the two rolls
    for (const y of [2, 20]) {
      R(3, y, 22, 4, '#ddb85f'); R(3, y, 22, 1, '#f6e29a'); R(3, y + 3, 22, 1, '#b78c3a');
      R(2, y + 1, 1, 2, '#b78c3a'); R(25, y + 1, 1, 2, '#b78c3a'); R(3, y + 1, 1, 2, '#8a5f1f');
    }
    // outline
    const id = g.getImageData(0, 0, 28, 26).data;
    const solid = (x, y) => x >= 0 && y >= 0 && x < 28 && y < 26 && id[(y * 28 + x) * 4 + 3] > 0;
    g.fillStyle = '#4a2f10';
    for (let y = 0; y < 26; y++) for (let x = 0; x < 28; x++) {
      if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) g.fillRect(x, y, 1, 1);
    }
    return c;
  }

  // the same scroll as X hands it over: a blank, ragged sheet with a torn corner. (The magic does the rest later.)
  function tatteredSprite() {
    const c = document.createElement('canvas');
    c.width = 28; c.height = 26;
    const g = c.getContext('2d');
    // each row's left and right edge: mostly straight, with a torn-off top corner, a rip in the side and a ragged bottom
    const L = [5, 4, 4, 4, 5, 4, 4, 4, 4, 5, 5, 4, 4, 4, 4, 5, 4, 4, 4, 4, 5];
    const E = [14, 15, 15, 17, 18, 20, 23, 24, 24, 24, 23, 19, 21, 24, 24, 24, 24, 23, 24, 24, 24];
    const BOT = [2, 1, 0, 0, 1, 1, 2, 4, 3, 1, 0, 0, 0, 1, 2, 1, 0, 0, 1, 3, 2];
    for (let r = 0; r < L.length; r++) {
      for (let x = L[r]; x < E[r]; x++) {
        if (r >= L.length - BOT[x - 4]) continue;
        g.fillStyle = r === 0 || x === L[r] ? '#fbf1cf' : r === 7 || r === 14 ? '#d3bd84' : x > E[r] - 3 ? '#dcc78e' : '#eedfae';
        g.fillRect(x, 2 + r, 1, 1);
      }
    }
    g.fillStyle = '#d3bd84'; g.fillRect(7, 18, 4, 2); g.fillRect(8, 17, 2, 4);   // a water stain
    g.clearRect(16, 11, 2, 1); g.clearRect(16, 12, 1, 1);                         // a small hole
    Content.outline(c, '#4a2f10');
    return c;
  }

  // the gold-framed navy box, drawn once; each item's sprite is composed onto a copy of it
  function build() {
    scrollImg = scrollSprite();
    frameImg = document.createElement('canvas');
    frameImg.width = N; frameImg.height = N;
    const g = frameImg.getContext('2d');
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const r = Math.min(x, y, N - 1 - x, N - 1 - y);
        g.fillStyle = r === 0 ? '#ffe27a' : r === 1 ? '#ffd23f' : r === 2 ? '#b8860b' : ((x + y) % 2 ? '#1b2358' : '#222c6a');
        g.fillRect(x, y, 1, 1);
      }
    }
    // clockwise spiral from the top-left corner
    order = [];
    for (let r = 0; r < N / 2; r++) {
      const lo = r, hi = N - 1 - r;
      for (let x = lo; x <= hi; x++) order.push([x, lo]);          // along the top, to the right
      for (let y = lo + 1; y <= hi; y++) order.push([hi, y]);      // down the right side
      for (let x = hi - 1; x >= lo; x--) order.push([x, hi]);      // along the bottom, to the left
      for (let y = hi - 1; y > lo; y--) order.push([lo, y]);       // up the left side
    }
  }
  function compose(sprite) {
    art = document.createElement('canvas');
    art.width = N; art.height = N;
    const g = art.getContext('2d');
    g.drawImage(frameImg, 0, 0);
    g.drawImage(sprite, 10, 11);
    finalData = g.getImageData(0, 0, N, N).data;
  }

  function wire() {
    if (wired) return;
    wired = true;
    const accept = () => { if (active && phase === 'hold') closed = true; };
    addEventListener('keydown', (e) => {
      if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyZ') { accept(); }
    });
    addEventListener('mousedown', accept);
  }

  function start(it) {
    if (!frameImg) build();
    compose(it.sprite || scrollImg);
    wire();
    item = it;
    layer = document.createElement('canvas');
    layer.width = N; layer.height = N;
    lg = layer.getContext('2d');
    lg.fillStyle = '#c9ccdc';
    lg.fillRect(0, 0, N, N);
    active = true; t = 0; painted = 0; phase = 'wait'; closed = false;
  }

  // returns true once the player has dismissed it
  function update(dt) {
    if (!active) return true;
    t += dt;
    if (phase === 'wait' && t > 0.5) phase = 'paint';
    if (phase === 'paint') {
      const target = Math.min(order.length, Math.floor((t - 0.5) * RATE));
      while (painted < target) {
        const [x, y] = order[painted++];
        const i = (y * N + x) * 4;
        lg.fillStyle = 'rgb(' + finalData[i] + ',' + finalData[i + 1] + ',' + finalData[i + 2] + ')';
        lg.fillRect(x, y, 1, 1);
        if (painted % 120 === 0) Sound.move();
      }
      if (painted >= order.length) { phase = 'hold'; t = 0; Sound.select(); }
    }
    if (closed) { active = false; return true; }
    return false;
  }

  function cancel() { active = false; }

  function draw(g, tt) {
    if (!active) return;
    g.imageSmoothingEnabled = false;
    g.fillStyle = 'rgba(8,12,32,0.6)';
    g.fillRect(0, 0, 320, 180);
    g.fillStyle = '#0a0e26';
    g.fillRect(BX - 2, BY - 2, N + 4, N + 4);        // dark edge so the blank square is easy to see
    g.drawImage(layer, BX, BY);
    if (phase === 'hold') {
      const cx = 160, y = BY + N + 10;
      PixelFont.draw(g, item.name, cx, y, { align: 'center', color: '#ffd23f', shadow: '#0a0e26', so: 1 });

      if (Math.floor(tt * 2) % 2 === 0) PixelFont.draw(g, 'Enter: continue', cx, y + 16, { align: 'center', color: '#8a93c8', scale: 0.75 });
    }
  }

  return { start, update, draw, cancel, tatteredSprite, scrollSprite: () => { if (!frameImg) build(); return scrollImg; } };
})();
