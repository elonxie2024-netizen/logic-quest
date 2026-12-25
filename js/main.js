const App = {
  mode: 'menu',
  startGame(x, y) {
    Menu.setActive(false);
    Game.enter(x, y);
    this.mode = 'game';
  },
  toMenu() {
    Game.leave();
    Menu.setActive(true);
    this.mode = 'menu';
  },
};

(function () {
  const W = 320, H = 180;
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  // Whole-number scaling keeps every pixel square; below 1x it just shrinks to fit.
  function resize() {
    const s = Math.min(window.innerWidth / W, window.innerHeight / H);
    const k = s >= 1 ? Math.floor(s) : s;
    canvas.style.width = (W * k) + 'px';
    canvas.style.height = (H * k) + 'px';
  }
  window.addEventListener('resize', resize);
  resize();

  Art.init();
  Menu.init(canvas);
  Game.init();
  Options.init(canvas);

  // Test links: index.html#menu / #settings / #credits skip the title prompt and intro;
  // #game or #game:x,y starts on the island (optionally at a world position);
  // #options / #controls start on the island with that panel open.
  const hash = location.hash.slice(1);
  const gm = /^game(?::(\d+),(\d+))?$/.exec(hash);
  if (gm) App.startGame(gm[1] ? +gm[1] : undefined, gm[2] ? +gm[2] : undefined);
  const panel = hash === 'options' ? 'root' : hash === 'controls' ? 'controls' : null;
  if (panel) { App.startGame(); Options.show(panel); }
  const skip = hash.length > 0 && !gm && !panel ? 5 : 0;

  const start = performance.now();
  let last = start;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const t = Math.max(0, (now - start) / 1000); // the first frame's timestamp can precede `start`
    if (App.mode === 'game') {
      if (!Options.isOpen()) Game.update(dt); // options pauses the world
      Game.draw(ctx, t);
      Options.draw(ctx, t);
    } else {
      Menu.draw(ctx, t + skip);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
