const App = {
  mode: 'menu',
  // withIntro: play the opening cutscene (a new game). Test links skip it.
  startGame(x, y, withIntro) {
    Menu.setActive(false);
    Game.enter(x, y);
    this.mode = 'game';
    if (withIntro) Cutscene.play(Opening);
  },
  // load the saved game and drop into the world exactly where you left off (no cutscene)
  continueGame() {
    const d = Save.read();
    if (!d) return false;
    Menu.setActive(false);
    Game.enter();
    Game.load(d);
    this.mode = 'game';
    return true;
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
  // The canvas holds 4x the game's 320x180 pixels, so math can be drawn 4x finer than the world.
  // Everything else is still drawn in 320x180 units.
  ctx.scale(canvas.width / W, canvas.height / H);
  ctx.imageSmoothingEnabled = false;

  // Whole-number scaling keeps every world pixel square; below 1x it just shrinks to fit.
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
  Dialogue.init(canvas); // before Options, so it sees the options panel still open when a key closes it
  Options.init(canvas);
  Dev.init(canvas);

  // Test links: index.html#menu / #settings / #credits skip the title prompt and intro;
  // #game or #game:x,y starts on the island (optionally at a world position) without the cutscene;
  // #cutscene starts a new game with the opening; #options / #controls / #inventory / #map open that panel on the island.
  const hash = location.hash.slice(1);
  const gm = /^game(?::(\d+),(\d+))?$/.exec(hash);
  if (gm) App.startGame(gm[1] ? +gm[1] : undefined, gm[2] ? +gm[2] : undefined);
  if (hash === 'cutscene') App.startGame(undefined, undefined, true);
  const panel = hash === 'options' ? 'root' : ['controls', 'inventory', 'map'].includes(hash) ? hash : null;
  if (panel) { App.startGame(); Options.show(panel); }
  const skip = hash.length > 0 && !gm && !panel && hash !== 'cutscene' ? 5 : 0;

  const start = performance.now();
  let last = start;
  let wasInScene = false;
  function frame(now) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); // the first frame's timestamp can precede `last`
    last = now;
    const t = Math.max(0, (now - start) / 1000); // the first frame's timestamp can precede `start`
    if (App.mode === 'game') {
      if (!Dev.isOpen() && (!Options.isOpen() || Options.isGuided())) Game.update(dt); // options pauses the world (except while X guides you through it)
      Save.tick(dt, wasInScene); wasInScene = Cutscene.isActive();
      Game.draw(ctx, t);
      if (Options.isGuided()) { Options.draw(ctx, t); Cutscene.draw(ctx, t); } // X's box sits on top of the menu he is explaining
      else { Cutscene.draw(ctx, t); Options.draw(ctx, t); }
      Save.draw(ctx);
      Dev.draw(ctx);
    } else {
      Menu.draw(ctx, t + skip);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
