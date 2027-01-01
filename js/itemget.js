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
  let wired = false, sprite = null;

  // blank: as X hands it over, with nothing written on it yet and a rip in the side
  function scrollSprite(blank) {
    const c = document.createElement('canvas');
    c.width = 28; c.height = 26;
    const g = c.getContext('2d');
    const R = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    // the torn sheet
    R(5, 5, 18, 16, '#f2e2ae');
    R(5, 5, 18, 1, '#fff3cf'); R(5, 20, 18, 1, '#d8c283');
    if (blank) { g.clearRect(20, 11, 6, 1); g.clearRect(18, 12, 8, 1); g.clearRect(21, 13, 5, 1); R(8, 15, 4, 2, '#dcc78e'); }
    else for (let i = 0; i < 4; i++) R(8, 8 + i * 3, i % 2 ? 9 : 13, 1, '#b79a58');
    for (let y = 6; y < 20; y++) if (!blank || y < 11 || y > 13) R(23, y, (y * 7) % 3, 1, '#f2e2ae'); // ragged torn edge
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
    sprite = it.sprite || scrollImg;
    compose(sprite);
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
    if (!active) return Stow.update(dt);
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
    if (closed) { active = false; Bag.handOver(); Stow.start(sprite, BX + 24, BY + 24); }      // out of the box and into the menu, where your things are
    return false;
  }

  function cancel() { active = false; Stow.cancel(); }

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

  return { start, update, draw, cancel, blankSprite: () => scrollSprite(true), scrollSprite: () => { if (!frameImg) build(); return scrollImg; } };
})();

// Putting something away: it goes in an arc from where it is into the menu button, smaller and smaller, and the button
// dips a pixel as it lands. All in steps, like everything else that moves here. Only a picture: it's yours already.
const Stow = (() => {
  const SECS = 0.42, STEP = 1 / 24, TO = [11, 10], SMALL = 3;
  let f = null, landed = null;                              // what's on its way; { cols, at } once it's there
  // the same picture at another size, from its solid pixels only, so it keeps its edges
  function shrink(img, w) {
    const id = img.getContext('2d').getImageData(0, 0, img.width, img.height).data, solid = (x, y) => id[(y * img.width + x) * 4 + 3] > 128;
    let x0 = img.width, y0 = img.height, x1 = 0, y1 = 0;
    for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) if (solid(x, y)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); }
    const k = (x1 - x0) / w, h = Math.max(1, Math.round((y1 - y0) / k)), c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d');
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let n = 0, all = 0; const sum = [0, 0, 0];
      for (let b = Math.floor(y0 + y * k); b < Math.max(Math.floor(y0 + y * k) + 1, y0 + (y + 1) * k) && b < y1; b++) for (let a = Math.floor(x0 + x * k); a < Math.max(Math.floor(x0 + x * k) + 1, x0 + (x + 1) * k) && a < x1; a++) {
        all++; if (solid(a, b)) { n++; for (let i = 0; i < 3; i++) sum[i] += id[(b * img.width + a) * 4 + i]; }
      }
      if (n * 2 > all) { g.fillStyle = 'rgb(' + sum.map((v) => Math.round(v / n)).join(',') + ')'; g.fillRect(x, y, 1, 1); }
    }
    return c;
  }
  // the item's brightest colours, for the little burst
  function colours(img) {
    const d = shrink(img, 6).getContext('2d').getImageData(0, 0, 6, 5).data, out = [];
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) out.push([d[i] + d[i + 1] + d[i + 2], 'rgb(' + d[i] + ',' + d[i + 1] + ',' + d[i + 2] + ')']);
    out.sort((a, b) => b[0] - a[0]);
    return out.slice(0, 2).map((c) => c[1]);
  }
  function start(img, x, y) {
    let w = img.width; const d = img.getContext('2d').getImageData(0, 0, img.width, img.height).data, col = (i) => { for (let y2 = 0; y2 < img.height; y2++) if (d[(y2 * img.width + i) * 4 + 3] > 128) return true; return false; };
    let a = 0; while (a < w && !col(a)) a++; while (w > a && !col(w - 1)) w--;
    f = { img, x, y, w: w - a, t: 0, pics: {} }; landed = null;
  }
  // true once it's in
  function update(dt) {
    if (!f) return true;
    f.t += dt;
    if (f.t < SECS) return false;
    landed = { cols: colours(f.img), at: null }; f = null;
    return true;
  }
  function draw(g) {
    if (!f) return;
    const u = Math.min(1, Math.floor(f.t / STEP) * STEP / SECS), k = u * u * (1.6 - 0.6 * u);          // slow off the hand, then away
    const w = Math.max(SMALL, Math.round(f.w + (SMALL - f.w) * Math.pow(u, 0.8))), pic = w === f.w && !f.t ? f.img : f.pics[w] || (f.pics[w] = shrink(f.img, w));
    const x = Math.round(f.x + (TO[0] - f.x) * k), y = Math.max(4, Math.round(f.y + (TO[1] - f.y) * k - Math.sin(k * Math.PI) * 14));
    g.drawImage(pic, x - (pic.width >> 1), y - (pic.height >> 1));
  }
  // how far the button is pressed in right now, in pixels
  const dip = (t) => { if (!landed) return 0; if (landed.at === null) landed.at = t; const s = t - landed.at; if (s < 0 || s > 0.4) { landed = null; return 0; } return s < 0.1 ? 1 : 0; };
  // a few pixels hop off the button's corner
  function drawBurst(g, t) {
    if (!landed || landed.at === null) return;
    const s = Math.floor((t - landed.at) * 16) / 16;
    if (s > 0.32) return;
    [[21, 6, 26, -10], [20, 14, 20, 12], [12, 18, 6, 20], [22, 10, 34, 2]].forEach(([x, y, vx, vy], i) => { if (s > 0.2 && i % 2) return; g.fillStyle = i % 2 ? '#ffffff' : landed.cols[0]; const n = s < 0.2 ? 2 : 1; g.fillRect(Math.round(x + vx * s), Math.round(y + vy * s + 40 * s * s), n, n); });
  }
  return { start, update, draw, dip, drawBurst, cancel() { f = null; }, busy: () => !!f, _test: { f: () => f, landed: () => landed } };
})();
