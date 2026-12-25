// In-game options: a corner button (or Esc / Tab) opens a pause panel with the controls guide.
const Options = (() => {
  const W = 320, H = 180;
  const BTN = { x: 3, y: 3, w: 16, h: 14 };

  let open = false;
  let screen = 'root'; // 'root' | 'settings' | 'controls'
  let sel = 0;
  let hover = false;
  let rects = [];
  let canvas = null;

  const rootItems = () => [
    { id: 'resume', label: 'RESUME', enabled: true },
    ...(Cutscene.isActive() ? [{ id: 'skip', label: 'SKIP CUTSCENE', enabled: true }] : []),
    { id: 'scroll', label: 'SCROLL (SOON)', enabled: false },
    { id: 'inventory', label: 'INVENTORY (SOON)', enabled: false },
    { id: 'map', label: 'MAP (SOON)', enabled: false },
    { id: 'controls', label: 'CONTROLS', enabled: true },
    { id: 'settings', label: 'SETTINGS', enabled: true },
    { id: 'menu', label: 'MAIN MENU', enabled: true },
  ];
  const settingsItems = () => [
    { id: 'sound', label: 'SOUND: ' + (Settings.values.sound ? 'ON' : 'OFF'), enabled: true },
    { id: 'eq', label: 'EQUATION DETAIL: ' + Settings.values.eqDetail + 'X', enabled: true },
    { id: 'back', label: 'BACK', enabled: true },
  ];
  const CONTROLS = [
    ['MOVE', 'ARROWS / WASD'],
    ['LOOK CLOSER', 'E / ENTER / SPACE'],
    ['OPTIONS', 'ESC / TAB'],
    ['SELECT', 'ENTER / CLICK'],
    ['BACK', 'ESC'],
  ];

  const items = () => (screen === 'root' ? rootItems() : screen === 'settings' ? settingsItems() : []);

  function show(which) {
    open = true;
    screen = which || 'root';
    sel = 0;
    Game.clearKeys();
  }
  function close() { open = false; }

  function move(dir) {
    const list = items();
    if (!list.length) return;
    let i = sel;
    for (let n = 0; n < list.length; n++) {
      i = (i + dir + list.length) % list.length;
      if (list[i].enabled) break;
    }
    if (i !== sel) { sel = i; Sound.move(); }
  }

  function back() {
    Sound.back();
    if (screen === 'root') close();
    else {
      sel = rootItems().findIndex((it) => it.id === screen);
      screen = 'root';
    }
  }

  function activate(idx) {
    if (screen === 'controls') { back(); return; }
    const it = items()[idx];
    if (!it) return;
    if (!it.enabled) { Sound.deny(); return; }
    switch (it.id) {
      case 'resume': Sound.select(); close(); break;
      case 'skip': Sound.select(); close(); Cutscene.skip(); break;
      case 'controls': Sound.select(); screen = 'controls'; break;
      case 'settings': Sound.select(); screen = 'settings'; sel = 0; break;
      case 'menu': Sound.select(); close(); App.toMenu(); break;
      case 'sound': Settings.toggleSound(); Sound.toggle(); break;
      case 'eq': Settings.cycleEq(1); Sound.toggle(); break;
      case 'back': back(); break;
    }
  }

  function adjust(dir) {
    if (screen !== 'settings') return;
    const it = items()[sel];
    if (it.id === 'sound') { Settings.toggleSound(); Sound.toggle(); }
    else if (it.id === 'eq') { Settings.cycleEq(dir); Sound.toggle(); }
  }

  const inButton = (p) => p.x >= BTN.x && p.x < BTN.x + BTN.w && p.y >= BTN.y && p.y < BTN.y + BTN.h;

  function init(cv) {
    canvas = cv;

    addEventListener('keydown', (e) => {
      if (!Game.isActive()) return;
      const c = e.code;
      if (!open) {
        if (c === 'Escape' || c === 'Tab') { Sound.toggle(); show('root'); e.preventDefault(); }
        return;
      }
      if (c === 'ArrowUp' || c === 'KeyW') move(-1);
      else if (c === 'ArrowDown' || c === 'KeyS') move(1);
      else if (c === 'ArrowLeft' || c === 'KeyA') adjust(-1);
      else if (c === 'ArrowRight' || c === 'KeyD') adjust(1);
      else if (c === 'Enter' || c === 'Space' || c === 'KeyZ') activate(sel);
      else if (c === 'Escape' || c === 'Backspace' || c === 'KeyX' || c === 'Tab') back();
      else return;
      e.preventDefault();
    });

    const toCanvas = (e) => {
      const r = canvas.getBoundingClientRect();
      return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
    };
    const hit = (p) => rects.find((r) => p.x >= r.x && p.x < r.x + r.w && p.y >= r.y - 2 && p.y < r.y + r.h + 2);

    canvas.addEventListener('mousemove', (e) => {
      if (!Game.isActive()) return;
      const p = toCanvas(e);
      if (!open) {
        hover = inButton(p);
        canvas.style.cursor = hover ? 'pointer' : 'default';
        return;
      }
      const r = hit(p);
      if (r && r.enabled && sel !== r.idx) { sel = r.idx; Sound.move(); }
      canvas.style.cursor = r ? 'pointer' : 'default';
    });
    canvas.addEventListener('mousedown', (e) => {
      if (!Game.isActive()) return;
      const p = toCanvas(e);
      if (!open) {
        if (inButton(p)) { Sound.toggle(); show('root'); }
        return;
      }
      if (screen === 'controls') { back(); return; }
      const r = hit(p);
      if (r) { sel = r.idx; activate(r.idx); }
    });
  }

  function drawButton(g) {
    g.globalAlpha = hover ? 1 : 0.85;
    UI.frame(g, BTN.x, BTN.y, BTN.w, BTN.h);
    g.fillStyle = hover ? '#ffd23f' : '#ffffff';
    for (let i = 0; i < 3; i++) g.fillRect(BTN.x + 3, BTN.y + 3 + i * 3, 10, 1);
    g.globalAlpha = 1;
  }

  function draw(g, t) {
    if (!Game.isActive()) return;
    if (!open) { drawButton(g); return; }

    g.fillStyle = 'rgba(10,14,38,0.6)';
    g.fillRect(0, 0, W, H);
    rects = [];
    const hint = { align: 'center', color: '#e8f2ff', shadow: '#141b4a', so: 1 };

    if (screen === 'controls') {
      const x = 50, y = 34, w = 220, h = 24 + CONTROLS.length * 14 + 22;
      UI.frame(g, x, y, w, h);
      PixelFont.draw(g, 'Controls', W / 2, y + 8, { align: 'center', color: '#ffd23f' });
      CONTROLS.forEach(([name, keys], i) => {
        const ry = y + 26 + i * 14;
        PixelFont.draw(g, name, x + 12, ry, { color: '#ffd23f' });
        PixelFont.draw(g, keys, x + w - 12, ry, { color: '#ffffff', align: 'right' });
      });
      PixelFont.draw(g, 'Esc: back', W / 2, y + h - 12, { align: 'center', color: '#8a93c8' });
      return;
    }

    const top = screen === 'root' ? 44 : 66;
    PixelFont.draw(g, screen === 'root' ? 'Options' : 'Settings', W / 2, top - 14, { align: 'center', color: '#ffd23f', shadow: '#0a0e26', so: 1 });
    const box = UI.list(g, t, items(), sel, top);
    rects = box.rects;
    PixelFont.draw(g, screen === 'root' ? 'Esc: close' : 'Left/Right changes a value', W / 2, top + box.h + 8, hint);
  }

  return { init, draw, show, isOpen: () => open, inButton };
})();
