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
  let invT = null, invMsg = '', invHover = -1; // inventory: when X's line started typing, what it says, which item you point at
  let page = null, pageRects = null, up = null; // scroll: the entry that is showing, the clickable arrows, and the way back to the topics
  let refused = 'root', mouse = { x: -1, y: -1 }; // where the 'Nope!' screen came from, and the pointer
  let highlight = false;                       // the corner button calls you until it is next opened: arrow, flashing, and a pop when it starts
  let since = null, btnSize = 1;               // when that started (null: not drawn yet), and how big the button is right now

  // you have come ashore somewhere new and not looked at the map yet: the button calls you, and then so does the map, until you do
  const news = () => World.place === 'port' && !Game.progress.seen.map;
  const zooms = () => Game.flags.landed && !Guide.active;                  // until you have left the island it is all there is
  let wide = false, view = null, mark = null, under = null;   // map: the whole world or one place, which place, which one has the border, and which one the pointer is on

  const unlocked = () => !!Game.flags.menuUnlocked;
  const rootItems = () => [
    { id: 'resume', label: 'RESUME', enabled: true },
    ...(Cutscene.isActive() ? [{ id: 'skip', label: Encounter.fighting() ? 'RUN AWAY' : Bag.lifting() ? 'PUT IT DOWN' : Cutscene.leaving() ? 'LEAVE' : 'SKIP CUTSCENE', enabled: true }] : []),
    { id: 'scroll', label: unlocked() ? 'SCROLL' : '?', enabled: unlocked() },
    { id: 'inventory', label: unlocked() ? 'INVENTORY' : '?', enabled: unlocked() },
    { id: 'map', label: unlocked() ? 'MAP' : '?', enabled: unlocked() },
    { id: 'controls', label: 'CONTROLS', enabled: true },
    { id: 'settings', label: 'SETTINGS', enabled: true },
    { id: 'menu', label: 'MAIN MENU', enabled: true },
  ];
  const settingsItems = Settings.items;
  const CONTROLS = [
    ['MOVE', 'ARROWS / WASD'],
    ['LOOK CLOSER', 'E / ENTER / SPACE'],
    ['OPTIONS', 'ESC / TAB'],
    ['SELECT', 'ENTER / CLICK'],
    ['BACK', 'ESC'],
  ];

  const MAP = { x: 60, y: 14 };                // where the map lies inside its frame, when X isn't under it
  const PANELS = ['controls', 'scroll', 'topics', 'tool', 'inventory', 'map', 'nope']; // full-panel screens: any key or click goes back
  const items = () => (screen === 'root' ? rootItems() : screen === 'settings' ? settingsItems() : []);

  function show(which) {
    open = true;
    highlight = false; since = null; btnSize = 1;
    screen = which || 'root';
    wide = false; view = World.place;
    sel = 0;
    Game.clearKeys();
  }
  function close() { open = false; Notes.close(); Bag.shut(); }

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
    Sound.back(); Notes.close();
    if (screen === 'root') close();
    else if (screen === 'scroll' && topics()) { screen = 'topics'; Topics.enter(page); }
    else if (screen === 'tool') { screen = 'topics'; Topics.enter(Tools.id()); }
    else if (screen === 'nope' && refused === 'topics') screen = 'topics';
    else {
      sel = rootItems().findIndex((it) => it.id === (['nope', 'topics'].includes(screen) ? 'scroll' : screen));
      screen = 'root';
      if (Guide.active) Guide.backToRoot();
    }
  }

  function goto(s) {
    screen = s;
    if (s === 'map') { wide = news(); view = World.place; mark = under = null; if (wide) Game.progress.seen.map = true; }   // the first look is at how far you've come
    if (s === 'scroll') {                                                 // a page with gaps, or else the list of them; with only one page there's nothing to list
      const u = Notes.unfinished(), ids = Game.progress.entries, fight = Encounter.fighting();
      page = ids[u >= 0 ? u : ids.length - 1];
      if (topics() && (fight || u < 0)) { screen = 'topics'; Topics.enter(page); }
    }
    if (s === 'inventory') { invHover = -1; Bag.shut(); }
    if (Guide.active) Guide.onScreen(s);
  }
  // out to the whole world, or in to the place with the border (or else the one you're in)
  function zoom() {
    Sound.select();
    if (wide) view = mark || World.place;
    wide = !wide; mark = under = null; canvas.style.cursor = 'default';
  }
  function toward(dx, dy) { const to = MapArt.find(mark || World.place, dx, dy) || mark || World.place; if (to !== mark) { mark = to; Sound.move(); } }
  const topics = () => !Guide.active && Topics.useful();                   // X shows you your first page, and that's all there is then
  function flip(dir) {
    const ids = Topics.pages(), to = ids[ids.indexOf(page) + dir];
    if (to) { page = to; Sound.move(); }
  }
  // a page or a tool picked from the topics. In a fight the pages are refused; a tool opens, but lies
  function pick(r) {
    const fight = Encounter.fighting();
    if (fight && !r.tool) { refused = 'topics'; Sound.laugh(); screen = 'nope'; return; }
    Sound.select();
    if (r.tool) { Tools.open(r.tool, fight); screen = 'tool'; } else { page = r.page; screen = 'scroll'; }
  }
  // what the topics or a tool did with a key or a click: nothing, something, or a row was picked
  const took = (r) => { if (r && r !== true) pick(r); return !!r; };
  const SLOT = (i) => ({ x: 17 + (i % 12) * 24, y: 128 + Math.floor(i / 12) * 23, w: 21, h: 21 });
  // keys in the inventory: an open menu gets them first, then the arrows pick an item and Enter opens its menu
  function bagKey(c) {
    if (Bag.key(c)) return true;
    const n = Game.progress.items.length, step = { ArrowLeft: -1, KeyA: -1, ArrowUp: -1, KeyW: -1, ArrowRight: 1, KeyD: 1, ArrowDown: 1, KeyS: 1 }[c];
    if (!n) return false;
    if (step) { invHover = invHover < 0 ? (step > 0 ? 0 : n - 1) : (invHover + step + n) % n; Sound.move(); return true; }
    if (invHover >= 0 && (c === 'Enter' || c === 'NumpadEnter' || c === 'Space' || c === 'KeyZ')) { Bag.open(Game.progress.items[invHover]); return true; }
    return false;
  }

  function activate(idx, force) {
    if (PANELS.includes(screen)) { back(); return; }
    const it = items()[idx];
    if (!it) return;
    if (Guide.active && screen === 'root' && !force && Guide.intercept(it.id, it.enabled)) return;
    if (!it.enabled) { Sound.deny(); return; }
    if (Settings.isSlider(it.id)) return;                                 // moved with left and right, or the mouse
    switch (it.id) {
      case 'resume': Sound.select(); close(); break;
      case 'skip': Sound.select(); close(); Cutscene.skip(); break;
      case 'controls': Sound.select(); goto('controls'); break;
      case 'scroll':
        if (Encounter.fighting() && (Encounter.impossible() || !topics())) { refused = 'root'; Sound.laugh(); goto('nope'); break; }
        Sound.select(); goto('scroll'); break;
      case 'inventory': Sound.select(); goto('inventory'); break;
      case 'map': Sound.select(); goto('map'); break;
      case 'settings': Sound.select(); goto('settings'); sel = 0; break;
      case 'menu': Sound.select(); Save.keep(); close(); App.toMenu(); break;
      case 'sound': Settings.toggleSound(); Sound.toggle(); break;
      case 'eq': Settings.cycleEq(1); Sound.toggle(); break;
      case 'back': back(); break;
    }
  }

  function adjust(dir) {
    if (screen !== 'settings') return;
    const it = items()[sel];
    if (Settings.isSlider(it.id)) Settings.nudge(it.id, dir);
    else if (it.id === 'sound') { Settings.toggleSound(); Sound.toggle(); }
    else if (it.id === 'eq') { Settings.cycleEq(dir); Sound.toggle(); }
  }

  const inR = (p, r) => p.x >= r.x - 2 && p.x < r.x + r.w + 2 && p.y >= r.y - 2 && p.y < r.y + r.h + 2;
  const overUp = (p) => !!up && inR(p, up);
  const inPager = (p) => (!pageRects ? 0 : inR(p, pageRects.prev) ? -1 : inR(p, pageRects.next) ? 1 : 0);
  const inButton = (p) => { const b = btnRect(); return p.x >= b.x && p.x < b.x + b.w && p.y >= b.y && p.y < b.y + b.h; };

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
      if (screen === 'scroll' && Notes.key(c)) { e.preventDefault(); return; }
      if (screen === 'topics' && took(Topics.key(c, e.repeat))) { e.preventDefault(); return; }
      if (screen === 'tool' && Tools.key(c)) { e.preventDefault(); return; }
      if (screen === 'inventory' && bagKey(c)) { e.preventDefault(); return; }
      if (screen === 'map' && zooms()) {
        const d = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] }[c];
        if (d && wide) toward(...d);
        else if (!d && ['Enter', 'Space', 'KeyZ'].includes(c) && !e.repeat) zoom();
        if (d || ['Enter', 'Space', 'KeyZ'].includes(c)) { e.preventDefault(); return; }
      }
      if (c === 'ArrowUp' || c === 'KeyW') move(-1);
      else if (c === 'ArrowDown' || c === 'KeyS') move(1);
      else if (c === 'ArrowLeft' || c === 'KeyA') { if (screen === 'scroll') flip(-1); else adjust(-1); }
      else if (c === 'ArrowRight' || c === 'KeyD') { if (screen === 'scroll') flip(1); else adjust(1); }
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
      if (screen === 'inventory') {
        if (Bag.isOpen()) { canvas.style.cursor = Bag.move(p); return; }
        invHover = -1;
        Game.progress.items.forEach((_, i) => { const r = SLOT(i); if (p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h) invHover = i; });
        canvas.style.cursor = invHover >= 0 ? 'pointer' : 'default';
        return;
      }
      mouse = p;
      if (screen === 'topics') { canvas.style.cursor = Topics.move(p); return; }
      if (screen === 'tool') { canvas.style.cursor = Tools.move(p); return; }
      if (screen === 'map' && wide) {
        const on = MapArt.spot(p.x - MAP.x, p.y - MAP.y);
        if (on !== under) { under = mark = on; if (on) Sound.move(); }
        canvas.style.cursor = on ? 'pointer' : 'default';
        return;
      }
      if (screen === 'scroll' && !Guide.active) { canvas.style.cursor = overUp(p) || inPager(p) ? 'pointer' : Notes.move(p); return; }
      if (screen === 'settings' && Settings.drag(p.x, e.buttons)) return;
      const r = hit(p);
      if (r && screen === 'root' && Guide.active) Guide.hover(items()[r.idx].id);
      if (r && r.enabled && sel !== r.idx) { sel = r.idx; Sound.move(); }
      canvas.style.cursor = r ? 'pointer' : 'default';
    });
    addEventListener('mouseup', () => { if (Game.isActive()) Settings.drop(); if (open && screen === 'scroll') Notes.up(); if (open && screen === 'tool') Tools.up(); });
    canvas.addEventListener('wheel', (e) => { if (Game.isActive() && open && screen === 'topics') { Topics.wheel(toCanvas(e), e.deltaY > 0 ? 1 : -1); e.preventDefault(); } }, { passive: false });
    canvas.addEventListener('mousedown', (e) => {
      if (!Game.isActive()) return;
      const p = toCanvas(e);
      if (!open) {
        if (inButton(p)) { Sound.toggle(); show('root'); }
        return;
      }
      if (Guide.active && Dialogue.isOpen() && p.y >= 100) return; // clicks in X's box belong to the dialogue
      if (screen === 'scroll' && inPager(p)) { flip(inPager(p)); return; }
      if (screen === 'scroll' && overUp(p)) { back(); return; }
      if (screen === 'topics' && took(Topics.down(p))) return;
      if (screen === 'tool' && Tools.down(p)) return;
      if (screen === 'scroll' && (Notes.down(p) || (Notes.working() && p.x >= 24 && p.x < 296 && p.y < 142))) return;   // a near miss doesn't close the page
      if (screen === 'inventory') {
        if (Bag.isOpen()) { Bag.down(p); return; }
        const i = Game.progress.items.findIndex((_, k) => { const r = SLOT(k); return p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h; });
        if (i >= 0 && !Guide.active) { invHover = i; Bag.open(Game.progress.items[i]); return; }
      }
      if (screen === 'map' && zooms()) { if (wide && !(mark = MapArt.spot(p.x - MAP.x, p.y - MAP.y))) return; zoom(); return; }   // in the fog there is nothing to click
      if (PANELS.includes(screen)) { back(); return; }
      const r = hit(p);
      if (Guide.active && Guide.pending && !r) { Guide.cancel(); return; } // clicking away says no
      if (r) { sel = r.idx; if (r.bar) Settings.grab(items()[r.idx].id, r.bar, p.x); else activate(r.idx); }
    });
  }

  // where the button is right now: it grows for a moment when it starts to call you
  const btnRect = () => ({ x: BTN.x, y: BTN.y, w: BTN.w * btnSize, h: BTN.h * btnSize });

  function drawButton(g, t) {
    let lit = false;
    const call = highlight || (news() && !Cutscene.isActive() && !Game.dark());
    btnSize = 1;
    if (!call) since = null;
    if (call) {
      if (since === null || t < since) since = t;
      const a = UI.attention(t - since);
      lit = a.lit; btnSize = a.size;
      if (Guide.armed) {                                                 // the first time, X is waiting for you to open it: nothing else matters
        g.fillStyle = 'rgba(10,14,38,' + (0.68 * Math.min(1, (t - since) / 0.3)).toFixed(3) + ')'; g.fillRect(0, 0, W, H);
      }
    }
    g.save();
    const dip = Stow.dip(t);                                             // something just went in (while it's calling you it has moves of its own)
    g.translate(BTN.x, BTN.y + (call ? 0 : dip)); g.scale(btnSize, btnSize);
    g.globalAlpha = (hover || call ? 1 : 0.85) * Cutscene.hints();
    g.fillStyle = call ? '#0a0e26' : 'rgba(10,14,38,0.45)';
    if (call) g.fillRect(-1, -1, BTN.w + 2, BTN.h + 2);             // a dark edge, so the yellow stands out on sand
    else g.fillRect(2, 2, BTN.w, BTN.h);
    g.fillStyle = call ? '#ffd23f' : '#7d86bd';
    g.fillRect(0, 0, BTN.w, BTN.h);
    if (!lit) { g.fillStyle = '#141b4a'; g.fillRect(1, 1, BTN.w - 2, BTN.h - 2); }
    g.fillStyle = lit ? '#141b4a' : hover || call ? '#ffd23f' : '#ffffff';
    for (let i = 0; i < 3; i++) g.fillRect(3, 3 + i * 3, 10, 1);
    g.restore();
    // which key it is, while you walk about: a scene has its own line for it, and the arrow stands here when there is one
    if (!call && !Cutscene.isActive()) { g.globalAlpha = 0.7; PixelFont.draw(g, 'Esc', BTN.x + BTN.w + 4, BTN.y + 4, { color: '#ffffff', outline: '#0a0e26' }); g.globalAlpha = 1; }
    if (call) UI.arrow(g, Math.round(BTN.x + BTN.w * btnSize) + 9, Math.round(BTN.y + BTN.h * btnSize / 2), 'left', Math.round(Math.sin(t * 4) * 2));
  }

  function draw(g, t) {
    if (!Game.isActive()) return;
    if (!open) { if (Cutscene.hints() > 0) { drawButton(g, t); Stow.drawBurst(g, t); } Stow.draw(g); return; }

    const guided = Guide.active || Guide.armed; // while X narrates: no dimming, panels sit higher so his box stays usable below
    if (!guided) { g.fillStyle = 'rgba(10,14,38,0.6)'; g.fillRect(0, 0, W, H); }
    rects = [];
    if (screen !== 'inventory') invT = null;
    if (screen !== 'scroll') pageRects = up = null;
    const hint = { align: 'center', color: '#e8f2ff', shadow: '#141b4a', so: 1 };


    if (screen === 'inventory') {
      // X lives in the top bar and reports on the (empty) bag; the bag itself is a brown drawer along the bottom
      UI.frame(g, 6, 4, 308, 34);
      if (Bag.thinking()) Bag.drawThought(g, t); else {
      g.save(); g.translate(11, 8); g.scale(0.5, 0.5); Portraits.draw(g, 'normal', 0, 0); g.restore();
      const have = Game.progress.items, hov = have[invHover] ? have[invHover] : null;
      const head = hov ? Bag.name(hov) : '';
      const msg = hov ? Content.items[hov].desc : have.length ? "This is everything you're carrying. Point at one and I'll tell you about it." : "You don't have anything yet.";
      if (msg !== invMsg) { invMsg = msg; invT = null; }
      let shown = Math.floor((t - (invT === null ? (invT = t) : invT)) * 40);
      if (head) PixelFont.draw(g, head, 44, 9, { color: '#ffd23f', shadow: '#0a0e26', so: 0.75, scale: 0.75 });
      const words = msg.split(' '), lines = [''];
      for (const w of words) { if ((lines[lines.length - 1] + ' ' + w).trim().length > 52) lines.push(w); else lines[lines.length - 1] = (lines[lines.length - 1] + ' ' + w).trim(); }
      lines.forEach((ln, i) => {
        const part = ln.slice(0, Math.max(0, shown));
        shown -= ln.length;
        PixelFont.draw(g, part, 44, (head ? 18 : lines.length > 1 ? 13 : 19) + i * 8, { color: '#ffffff', shadow: '#0a0e26', so: 0.75, scale: 0.75 });
      });
      }
      const dx = 6, dy = 122, dw = 308, dh = 54;
      g.fillStyle = '#2a1608'; g.fillRect(14, dy - 12, 76, 14);                        // the tab on top of the drawer
      g.fillStyle = '#8a5a2b'; g.fillRect(15, dy - 11, 74, 13);
      g.fillStyle = '#a8713a'; g.fillRect(16, dy - 10, 72, 1);
      PixelFont.draw(g, 'INVENTORY', 52, dy - 8, { align: 'center', color: '#fbe7b8', shadow: '#2a1608', so: 0.75, scale: 0.75 });
      if (Game.progress.money > 0) {                                                 // your coins, on a tab of their own
        const n = String(Game.progress.money), tw = 22 + PixelFont.measure(n, 1);
        g.fillStyle = '#2a1608'; g.fillRect(306 - tw, dy - 12, tw, 14);
        g.fillStyle = '#8a5a2b'; g.fillRect(307 - tw, dy - 11, tw - 2, 13);
        g.fillStyle = '#a8713a'; g.fillRect(308 - tw, dy - 10, tw - 4, 1);
        g.drawImage(Monster.coin(4), 310 - tw, dy - 11);
        PixelFont.draw(g, n, 324 - tw, dy - 8, { color: '#ffd23f', shadow: '#2a1608', so: 1 });
      }
      g.fillStyle = '#2a1608'; g.fillRect(dx, dy, dw, dh);
      g.fillStyle = '#8a5a2b'; g.fillRect(dx + 1, dy + 1, dw - 2, dh - 2);
      g.fillStyle = '#a8713a'; g.fillRect(dx + 1, dy + 1, dw - 2, 1);
      g.fillStyle = '#6c4420'; g.fillRect(dx + 1, dy + dh - 2, dw - 2, 1);
      for (let i = 0; i < 24; i++) {                                                 // slots: sunken squares, with items in them
        const { x: sx, y: sy } = SLOT(i);
        g.fillStyle = i === invHover ? '#ffd23f' : '#2a1608'; g.fillRect(sx, sy, 21, 21);
        g.fillStyle = '#4a2c12'; g.fillRect(sx + 1, sy + 1, 20, 20);
        g.fillStyle = '#5b3818'; g.fillRect(sx + 2, sy + 2, 18, 18);
        g.fillStyle = '#7a4d22'; g.fillRect(sx + 1, sy + 20, 20, 1); g.fillRect(sx + 20, sy + 1, 1, 20);
        const id = Game.progress.items[i];
        if (id) g.drawImage(Bag.sprite(id), sx + 3.5, sy + 4, 14, 13);
      }
      Bag.drawMenu(g, t);
      if (!guided && !Bag.isOpen()) PixelFont.draw(g, 'Esc: back', W / 2, 100, hint);
      return;
    }

    if (screen === 'nope') {                                                           // Puff is in the way
      g.fillStyle = '#141b4a'; g.fillRect(0, 0, W, H);
      const s = 1.5, x = 84, y = 38;
      PixelFont.draw(g, 'Nope!', W / 2, 20, { align: 'center', color: '#ffd23f', shadow: '#0a0e26', so: 1.5, scale: 1.5 });
      Monster.puff(g, 'grin', x + 36 * s, y + 66 * s, s, Encounter.clouds());
      g.drawImage(Monster.sign(null), x + 112, y + 28, 24 * 2.5, 34 * 2.5);
      for (const [i, w] of ['Not', 'today'].entries()) PixelFont.draw(g, w, x + 142, y + 43 + i * 12, { align: 'center', color: '#c23a4c' });
      PixelFont.draw(g, 'Esc: back', W / 2, 160, hint);
      return;
    }

    if (screen === 'map') {
      const iw = guided ? 120 : 200, ih = guided ? 90 : 150;
      const fw = iw + 12, fh = ih + 12, fx = Math.round((W - fw) / 2), fy = guided ? 4 : 8;
      g.fillStyle = '#2a1608'; g.fillRect(fx, fy, fw, fh);
      g.fillStyle = '#c9a869'; g.fillRect(fx + 1, fy + 1, fw - 2, fh - 2);
      g.fillStyle = '#8a5a2b'; g.fillRect(fx + 3, fy + 3, fw - 6, fh - 6);
      g.fillStyle = '#2a1608'; g.fillRect(fx + 4, fy + 4, fw - 8, fh - 8);
      const mx = fx + 6, my = fy + 6;
      g.drawImage(wide ? MapArt.world() : MapArt.map(iw, ih, view), mx, my, iw, ih);
      if (wide && mark) g.drawImage(MapArt.border(mark), mx, my, iw, ih);
      [[fx + 2, fy + 2], [fx + fw - 4, fy + 2], [fx + 2, fy + fh - 4], [fx + fw - 4, fy + fh - 4]].forEach(([px, py]) => { g.fillStyle = '#f6e8b8'; g.fillRect(px, py, 2, 2); });
      const name = (s, x, y, o) => PixelFont.draw(g, s, x, y, { color: '#3b2614', ...o });
      if (wide) for (const id of MapArt.known()) { const l = MapArt.label(id); l.words.forEach((s, i) => name(s, mx + l.x, my + l.y + i * 8, { align: 'right', scale: 0.75 })); }
      if (zooms()) name(wide ? 'World Map' : Content.places[view].name, W / 2, my + 10, { align: 'center' });
      // where you are: a blinking red marker, smaller when the map is
      if (wide || view === World.place) {
        const me = wide ? MapArt.label(World.place).me : MapArt.at(Game.p, iw, ih), d = wide ? 1.5 : 2.5;
        const x = wide ? mx + me.x : Math.round(mx + me.x) + 0.5, y = wide ? my + me.y : Math.round(my + me.y) + 0.5;
        g.fillStyle = '#ffffff'; g.fillRect(x - d, y - d, d * 2, d * 2);
        g.fillStyle = Math.floor(t * 2) % 2 ? '#ff5a4a' : '#c0281c'; g.fillRect(x - d * 0.6, y - d * 0.6, d * 1.2, d * 1.2);
      }
      // compass rose in the bottom right corner
      const cr = guided ? 15 : 18;
      g.drawImage(MapArt.compass(cr), mx + iw - cr * 2 - 8, my + ih - cr * 2 - 8, cr * 2 + 1, cr * 2 + 1);
      const ccx = mx + iw - cr - 8 + 0.5, ccy = my + ih - cr - 8 + 0.5, lr = cr + 4;
      const lab = (s, lx, ly) => PixelFont.draw(g, s, Math.round(lx), Math.round(ly), { align: 'center', color: '#3b2614', scale: 0.75 });
      if (!guided) { lab('N', ccx, ccy - lr - 3); lab('S', ccx, ccy + lr - 3); lab('W', ccx - lr, ccy - 3); lab('E', ccx + lr, ccy - 3); }
      if (!guided) PixelFont.draw(g, (zooms() ? (wide ? 'Enter: zoom in   ' : 'Enter: zoom out   ') : '') + 'Esc: back', W / 2, fy + fh + 2, hint);
      return;
    }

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

    if (screen === 'topics') { Topics.draw(g, t); return; }
    if (screen === 'tool') { Tools.draw(g, t); return; }

    if (screen === 'scroll') {
      const x = 24, y = 6, w = 272;
      const ids = Topics.pages(), n = ids.length;
      if (!ids.includes(page)) page = ids[n - 1];
      const cur = page, at = ids.indexOf(page);
      if (cur) Notes.open(cur);
      const gaps = cur && Notes.gapped(cur), h = !gaps ? 94 : Notes.finished(cur) && !Notes.talking() ? 118 : 134;
      UI.frame(g, x, y, w, h);
      g.drawImage(ItemGet.scrollSprite(), x + 8, y + 5);
      PixelFont.draw(g, 'Scroll', x + 40, y + 11, { color: '#8a93c8', scale: 0.75 });
      up = topics() ? { x: x + 84, y: y + 10, w: 54, h: 7 } : null;
      if (up) PixelFont.draw(g, 'Esc: topics', up.x, up.y + 1, { color: overUp(mouse) ? '#ffd23f' : '#8a93c8', scale: 0.75 });
      const en = Content.entries[cur];
      if (!en) { PixelFont.draw(g, 'Nothing is written here yet.', x + 18, y + 47, { color: '#c9d0f0', scale: 0.75 }); return; }
      PixelFont.draw(g, en.topic, x + 12, y + 28, { color: '#ffffff', shadow: '#0a0e26', so: 1.5, scale: 1.5 });
      g.fillStyle = '#ffd23f'; g.fillRect(x + 12, y + 41, w - 24, 1);
      PixelFont.draw(g, en.title, x + 18, y + 47, { color: '#ffd23f', shadow: '#0a0e26', so: 1 });
      const eq = MathText.render(en.eq, Settings.values.eqDetail, 200, { digit: 8 });
      MathText.draw(g, eq, x + 26 + 1, y + 58 + 1, '#0a0e26');
      MathText.draw(g, eq, x + 26, y + 58, '#ffffff');
      if (gaps) Notes.draw(g, t, x + 26, y + 58 + Math.ceil(eq.h) + 6, w - 52, y + h - 17);
      else en.note.forEach((ln, i) => PixelFont.draw(g, ln, x + 26, y + 58 + Math.ceil(eq.h) + 4 + i * 9, { color: '#c9d0f0', shadow: '#0a0e26', so: 0.75, scale: 0.75 }));
      Notes.drawMarks(g, t, x + w - 54, y + 20);
      Notes.drawX(g, t);
      // page turner: little triangles either side of "2/3" (only when there is more than one page)
      pageRects = null;
      if (n > 1) {
        const px = x + w - 52, py = y + 8;
        pageRects = { prev: { x: px, y: py, w: 7, h: 9 }, next: { x: px + 38, y: py, w: 7, h: 9 } };
        const tri = (r, dir, on) => {
          g.fillStyle = on ? '#ffd23f' : '#4b5390';
          for (let i = 0; i < 4; i++) g.fillRect(dir < 0 ? r.x + 3 - i : r.x + i, r.y + 1 + i, 1, 7 - i * 2);
        };
        tri(pageRects.prev, -1, at > 0); tri(pageRects.next, 1, at < n - 1);
        PixelFont.draw(g, (at + 1) + '/' + n, px + 23, py + 1, { align: 'center', color: '#c9d0f0', scale: 0.75 });
      }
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
    const point = news() ? 'map' : unlocked() && Notes.unfinished() >= 0 ? 'scroll' : null;      // a new place on the map, or a page that still has gaps
    if (!guided && screen === 'root' && point) {
      const r = rects.find((q) => items()[q.idx].id === point), ax = r.x + r.w + 5 + (Math.floor(t * 3) % 2);
      g.fillStyle = '#ffd23f';
      for (let i = 0; i < 4; i++) g.fillRect(ax + 3 - i, r.y + i, 1, 7 - i * 2);
    }
    if (!guided) PixelFont.draw(g, screen === 'root' ? 'Esc: close' : 'Left/Right changes a value', W / 2, top + box.h + 8, hint);
  }

  return {
    init, draw, show, close, isOpen: () => open, rootIds: () => rootItems().map((it) => it.id), inButton, setHighlight(v) { if (v !== highlight) { since = null; btnSize = 1; } highlight = v; },
    isGuided: () => Guide.active || Guide.armed,
    perform(id) { const i = items().findIndex((it) => it.id === id); if (i >= 0) { sel = i; activate(i, true); } },
  };
})();
