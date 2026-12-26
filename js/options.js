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
  let highlight = false; // the corner button glows yellow until it is first opened

  const rootItems = () => [
    { id: 'resume', label: 'RESUME', enabled: true },
    ...(Cutscene.isActive() ? [{ id: 'skip', label: 'SKIP CUTSCENE', enabled: true }] : []),
    { id: 'scroll', label: Game.flags.scroll ? 'SCROLL' : 'SCROLL (SOON)', enabled: Game.flags.scroll },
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
    highlight = false;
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
    if (i !== sel) { sel = i; Sound.move(); if (Guide.active && screen === 'root') Guide.hover(list[i].id); }
  }

  function back() {
    Sound.back();
    if (screen === 'root') close();
    else {
      sel = rootItems().findIndex((it) => it.id === screen);
      screen = 'root';
    }
  }

  function goto(s) { screen = s; if (Guide.active) Guide.onScreen(s); }

  function activate(idx, force) {
    if (screen === 'controls' || screen === 'scroll') { back(); return; }
    const it = items()[idx];
    if (!it) return;
    if (Guide.active && screen === 'root' && !force && Guide.intercept(it.id, it.enabled)) return;
    if (!it.enabled) { Sound.deny(); return; }
    switch (it.id) {
      case 'resume': Sound.select(); close(); break;
      case 'skip': Sound.select(); close(); Cutscene.skip(); break;
      case 'controls': Sound.select(); goto('controls'); break;
      case 'scroll': Sound.select(); goto('scroll'); break;
      case 'settings': Sound.select(); goto('settings'); sel = 0; break;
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
      if (Guide.active && Guide.pending) {
        if (c === 'Escape' || c === 'Backspace' || c === 'KeyX') { Guide.cancel(); e.preventDefault(); }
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
      if (r && screen === 'root' && Guide.active) Guide.hover(items()[r.idx].id);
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
      if (Guide.active && Dialogue.isOpen() && p.y >= 100) return; // clicks in X's box belong to the dialogue
      if (screen === 'controls' || screen === 'scroll') { back(); return; }
      const r = hit(p);
      if (Guide.active && Guide.pending && !r) { Guide.cancel(); return; } // clicking away says no
      if (r) { sel = r.idx; activate(r.idx); }
    });
  }

  function drawButton(g, t) {
    g.globalAlpha = hover || highlight ? 1 : 0.85;
    const lit = highlight && Math.floor(t * 2) % 2 === 0;
    const border = highlight ? (lit ? '#ffd23f' : '#fff3a0') : '#7d86bd';
    g.fillStyle = 'rgba(10,14,38,0.45)';
    g.fillRect(BTN.x + 2, BTN.y + 2, BTN.w, BTN.h);
    g.fillStyle = border;
    g.fillRect(BTN.x, BTN.y, BTN.w, BTN.h);
    g.fillStyle = '#141b4a';
    g.fillRect(BTN.x + 1, BTN.y + 1, BTN.w - 2, BTN.h - 2);
    if (highlight) { g.fillStyle = border; g.fillRect(BTN.x + 1, BTN.y + 1, BTN.w - 2, 1); g.fillRect(BTN.x + 1, BTN.y + BTN.h - 2, BTN.w - 2, 1); g.fillRect(BTN.x + 1, BTN.y + 1, 1, BTN.h - 2); g.fillRect(BTN.x + BTN.w - 2, BTN.y + 1, 1, BTN.h - 2); } // thicker yellow border
    g.fillStyle = hover || highlight ? '#ffd23f' : '#ffffff';
    for (let i = 0; i < 3; i++) g.fillRect(BTN.x + 3, BTN.y + 3 + i * 3, 10, 1);
    g.globalAlpha = 1;
  }

  function draw(g, t) {
    if (!Game.isActive()) return;
    if (!open) { drawButton(g, t); return; }

    const guided = Guide.active || Guide.armed; // while X narrates: no dimming, panels sit higher so his box stays usable below
    if (!guided) { g.fillStyle = 'rgba(10,14,38,0.6)'; g.fillRect(0, 0, W, H); }
    rects = [];
    const hint = { align: 'center', color: '#e8f2ff', shadow: '#141b4a', so: 1 };


    if (screen === 'controls') {
      const rh = guided ? 12 : 14;
      const x = 50, y = guided ? 4 : 34, w = 220, h = 24 + CONTROLS.length * rh + (guided ? 6 : 22);
      UI.frame(g, x, y, w, h);
      PixelFont.draw(g, 'Controls', W / 2, y + 8, { align: 'center', color: '#ffd23f' });
      CONTROLS.forEach(([name, keys], i) => {
        const ry = y + 24 + i * rh;
        PixelFont.draw(g, name, x + 12, ry, { color: '#ffd23f' });
        PixelFont.draw(g, keys, x + w - 12, ry, { color: '#ffffff', align: 'right' });
      });
      if (!guided) PixelFont.draw(g, 'Esc: back', W / 2, y + h - 12, { align: 'center', color: '#8a93c8' });
      return;
    }

    if (screen === 'scroll') {
      const x = 24, y = 6, w = 272, h = 94;
      UI.frame(g, x, y, w, h);
      g.drawImage(ItemGet.scrollSprite(), x + 8, y + 5);
      PixelFont.draw(g, 'Scroll', x + 40, y + 11, { color: '#8a93c8', scale: 0.75 });
      PixelFont.draw(g, 'ARITHMETIC', x + 12, y + 28, { color: '#ffffff', shadow: '#0a0e26', so: 1.5, scale: 1.5 });
      g.fillStyle = '#ffd23f'; g.fillRect(x + 12, y + 41, w - 24, 1);
      PixelFont.draw(g, 'Addition', x + 18, y + 47, { color: '#ffd23f', shadow: '#0a0e26', so: 1 });
      const eq = MathText.render('3 + 4 = 7', Settings.values.eqDetail, 200, { digit: 8 });
      MathText.draw(g, eq, x + 26 + 1, y + 58 + 1, '#0a0e26');
      MathText.draw(g, eq, x + 26, y + 58, '#ffffff');
      const note = ['Count both groups and add the numbers', 'to get the total.'];
      note.forEach((ln, i) => PixelFont.draw(g, ln, x + 26, y + 58 + Math.ceil(eq.h) + 4 + i * 9, { color: '#c9d0f0', shadow: '#0a0e26', so: 0.75, scale: 0.75 }));
      return;
    }

    const top = screen === 'root' ? (guided ? 8 : 44) : (guided ? 30 : 66);
    if (!guided) PixelFont.draw(g, screen === 'root' ? 'Options' : 'Settings', W / 2, top - 14, { align: 'center', color: '#ffd23f', shadow: '#0a0e26', so: 1 });
    const box = UI.list(g, t, items(), sel, top);
    rects = box.rects;
    if (guided && screen === 'root') { // yellow triangles mark the items X still needs to finish explaining
      rects.forEach((r) => {
        if (!Guide.isHint(items()[r.idx].id)) return;
        const ax = r.x + r.w + 5 + (Math.floor(t * 3) % 2);
        g.fillStyle = '#ffd23f';
        g.fillRect(ax + 3, r.y, 1, 7); g.fillRect(ax + 2, r.y + 1, 1, 5); g.fillRect(ax + 1, r.y + 2, 1, 3); g.fillRect(ax, r.y + 3, 1, 1);
      });
    }
    if (!guided) PixelFont.draw(g, screen === 'root' ? 'Esc: close' : 'Left/Right changes a value', W / 2, top + box.h + 8, hint);
  }

  return {
    init, draw, show, isOpen: () => open, rootIds: () => rootItems().map((it) => it.id), inButton, setHighlight(v) { highlight = v; },
    isGuided: () => Guide.active || Guide.armed,
    perform(id) { const i = items().findIndex((it) => it.id === id); if (i >= 0) { sel = i; activate(i, true); } },
  };
})();
