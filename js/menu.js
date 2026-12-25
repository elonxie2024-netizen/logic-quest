// Title screen, main menu, settings, credits, and a "not built yet" placeholder.
const Menu = (() => {
  const W = 320, H = 180;
  const SAVE_KEY = 'logicquest.save';

  const settings = Settings.values;
  const saveSettings = Settings.save;
  const hasSave = () => {
    try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; }
  };

  let scene = 'press';
  let stubTitle = '';
  let sel = 0;
  let rects = [];
  let canvas = null;
  let active = true;

  const mainItems = () => [
    { id: 'new', label: 'NEW GAME', enabled: true },
    { id: 'continue', label: 'CONTINUE', enabled: hasSave() },
    { id: 'settings', label: 'SETTINGS', enabled: true },
    { id: 'credits', label: 'CREDITS', enabled: true },
  ];
  const settingsItems = () => [
    { id: 'sound', label: 'SOUND: ' + (settings.sound ? 'ON' : 'OFF'), enabled: true },
    { id: 'eq', label: 'EQUATION DETAIL: ' + settings.eqDetail + 'X', enabled: true },
    { id: 'back', label: 'BACK', enabled: true },
  ];
  const currentItems = () => (scene === 'menu' ? mainItems() : scene === 'settings' ? settingsItems() : []);

  function go(next) {
    scene = next;
    sel = 0;
  }

  function move(dir) {
    const items = currentItems();
    if (!items.length) return;
    let i = sel;
    for (let n = 0; n < items.length; n++) {
      i = (i + dir + items.length) % items.length;
      if (items[i].enabled) break;
    }
    if (i !== sel) { sel = i; Sound.move(); }
  }

  function activate(idx) {
    const items = currentItems();
    const it = items[idx];
    if (!it) return;
    if (!it.enabled) { Sound.deny(); return; }
    Sound.select();
    switch (it.id) {
      case 'new': App.startGame(); break;
      case 'continue': stubTitle = 'CONTINUE'; go('stub'); break;
      case 'settings': go('settings'); break;
      case 'credits': go('credits'); break;
      case 'sound':
        settings.sound = !settings.sound;
        Sound.setMuted(!settings.sound);
        saveSettings();
        Sound.toggle();
        break;
      case 'eq':
        settings.eqDetail = settings.eqDetail === 4 ? 2 : settings.eqDetail + 1;
        saveSettings();
        break;
      case 'back': go('menu'); sel = 2; break;
    }
  }

  function adjust(dir) {
    const it = currentItems()[sel];
    if (!it) return;
    if (it.id === 'sound') { activate(sel); }
    else if (it.id === 'eq') {
      const order = [2, 3, 4];
      const i = order.indexOf(settings.eqDetail);
      settings.eqDetail = order[(i + dir + order.length) % order.length];
      saveSettings();
      Sound.toggle();
    }
  }

  function back() {
    if (scene === 'settings') { Sound.back(); go('menu'); sel = 2; }
    else if (scene === 'credits') { Sound.back(); go('menu'); sel = 3; }
    else if (scene === 'stub') { Sound.back(); go('menu'); sel = 0; }
  }

  function begin() {
    Sound.unlock();
    Sound.startMusic();
    Sound.select();
    go('menu');
  }

  function init(cv) {
    canvas = cv;
    // Test links: index.html#menu, #settings, #credits jump past the title prompt.
    const h = location.hash.slice(1);
    if (['menu', 'settings', 'credits'].includes(h)) scene = h;

    addEventListener('keydown', (e) => {
      if (!active) return;
      if (['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Tab'].includes(e.key) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^F\d+$/.test(e.key)) return;
      if (scene === 'press') { begin(); e.preventDefault(); return; }
      const k = e.key;
      if (k === 'ArrowUp' || k === 'w' || k === 'W') move(-1);
      else if (k === 'ArrowDown' || k === 's' || k === 'S') move(1);
      else if (k === 'ArrowLeft' || k === 'a' || k === 'A') adjust(-1);
      else if (k === 'ArrowRight' || k === 'd' || k === 'D') adjust(1);
      else if (k === 'Enter' || k === ' ' || k === 'z' || k === 'Z') {
        if (scene === 'menu' || scene === 'settings') activate(sel); else back();
      } else if (k === 'Escape' || k === 'Backspace' || k === 'x' || k === 'X') back();
      else return;
      e.preventDefault();
    });

    const toCanvas = (e) => {
      const r = canvas.getBoundingClientRect();
      return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
    };
    const hit = (p) => rects.find((r) => p.x >= r.x && p.x < r.x + r.w && p.y >= r.y - 2 && p.y < r.y + r.h + 2);

    canvas.addEventListener('mousemove', (e) => {
      if (!active) return;
      const r = hit(toCanvas(e));
      if (r && r.enabled && sel !== r.idx) { sel = r.idx; Sound.move(); }
    });
    canvas.addEventListener('mousedown', (e) => {
      if (!active) return;
      if (scene === 'press') { begin(); return; }
      if (scene === 'menu' || scene === 'settings') {
        const r = hit(toCanvas(e));
        if (r) { sel = r.idx; activate(r.idx); }
      } else {
        back();
      }
    });
  }

  // ---------- drawing ----------
  const frame = UI.frame;

  function drawList(g, t, items, top) {
    const box = UI.list(g, t, items, sel, top);
    rects = box.rects;
    return box;
  }

  function draw(g, t) {
    g.imageSmoothingEnabled = false;
    Art.drawScene(g, t);
    Art.drawTitle(g, t);
    rects = [];

    if (scene === 'press') {
      if (Math.floor(t * 1.6) % 2 === 0) {
        PixelFont.draw(g, 'Press any key', W / 2, 130, { align: 'center', color: '#ffffff', shadow: '#141b4a', so: 1 });
      }
    } else if (scene === 'menu') {
      drawList(g, t, mainItems(), 112);
      PixelFont.draw(g, 'Up/Down + Enter', W / 2, 168, { align: 'center', color: '#e8f2ff', shadow: '#141b4a', so: 1 });
    } else if (scene === 'settings') {
      const box = drawList(g, t, settingsItems(), 108);
      PixelFont.draw(g, 'Left/Right changes a value', W / 2, box.h + 108 + 6, { align: 'center', color: '#e8f2ff', shadow: '#141b4a', so: 1 });
      PixelFont.draw(g, 'Detail is used by math text later', W / 2, box.h + 108 + 16, { align: 'center', color: '#c4c8d2', shadow: '#141b4a', so: 1 });
    } else if (scene === 'credits') {
      frame(g, 80, 112, 160, 46);
      PixelFont.draw(g, 'Credits', W / 2, 120, { align: 'center', color: '#ffd23f' });
      PixelFont.draw(g, 'Coming soon', W / 2, 134, { align: 'center', color: '#ffffff' });
      PixelFont.draw(g, 'Esc: back', W / 2, 146, { align: 'center', color: '#8a93c8' });
    } else if (scene === 'stub') {
      frame(g, 80, 112, 160, 46);
      PixelFont.draw(g, stubTitle, W / 2, 120, { align: 'center', color: '#ffd23f' });
      PixelFont.draw(g, 'Not built yet', W / 2, 134, { align: 'center', color: '#ffffff' });
      PixelFont.draw(g, 'Esc: back', W / 2, 146, { align: 'center', color: '#8a93c8' });
    }

    PixelFont.draw(g, 'v0.1', W - 3, 172, { align: 'right', color: '#141b4a' });
  }

  // Called by App when the game starts (off) and when returning to the menu (on).
  function setActive(on) {
    active = on;
    if (on) { scene = 'menu'; sel = 0; }
  }

  return { init, draw, setActive };
})();
