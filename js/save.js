// Saving: the game saves itself every few seconds, whenever a scene ends and when you leave to the title screen
// or close the tab. It never saves in the middle of a scene, so a save is always at a calm moment.
const Save = (() => {
  const KEY = 'logicquest.save';
  const VERSION = 1;
  let timer = 0, flash = 0;

  function canSave() { return Game.isActive() && Game.flags.introDone && !Cutscene.isActive(); }

  function write() {
    if (!canSave()) return false;
    const data = {
      v: VERSION,
      x: Math.round(Game.p.x), y: Math.round(Game.p.y),
      flags: { scroll: Game.flags.scroll, menuUnlocked: Game.flags.menuUnlocked, introDone: true, boatShown: Game.flags.boatShown, foe: Game.flags.foe },
      solved: Game.progress.solved, entries: Game.progress.entries, items: Game.progress.items,
      money: Game.progress.money, best: Game.progress.best, notes: Game.progress.notes,
    };
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { return false; }
    flash = 1.6;
    return true;
  }

  function read() {
    try {
      const d = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (!d || d.v !== VERSION || typeof d.x !== 'number' || typeof d.y !== 'number' || !d.flags) return null;
      return d;
    } catch (e) { return null; }
  }

  const has = () => !!read();
  function clear() { try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } }

  // called every frame by the main loop
  function tick(dt, wasInScene) {
    flash = Math.max(0, flash - dt);
    if (!Game.isActive()) { timer = 0; return; }
    timer += dt;
    if (timer >= 5 || (wasInScene && !Cutscene.isActive())) { timer = 0; write(); }
  }

  function draw(g) {
    if (flash <= 0) return;
    g.globalAlpha = Math.min(1, flash * 2);
    PixelFont.draw(g, 'Saved', 316, 171, { align: 'right', color: '#ffffff', shadow: '#0a0e26', so: 1, scale: 0.75 });
    g.globalAlpha = 1;
  }

  addEventListener('beforeunload', write);
  document.addEventListener('visibilitychange', () => { if (document.hidden) write(); });

  return { write, read, has, clear, tick, draw };
})();
