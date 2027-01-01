// Topics: the scroll's contents. A tab for every topic you have a page in, its pages by name, and your tools in a tab
// of their own at the end. Nothing here hints at what you haven't found yet.
// A new topic is just a new `topic` on an entry in content.js; entries with a `group` get a small heading of their own.
const Topics = (() => {
  const S = 0.75, X = 24, Y = 6, W = 272, H = 154;
  const TOP = Y + 32, RH = 12, SHOW = 9;                       // where the lists start, how tall a row is, how many fit
  const LEFT = { x: X + 8, w: 92 }, RIGHT = { x: X + 108, w: 156 };
  // no badge yet, white, green, blue, red, gold
  const LEVELS = ['#8a93c8', '#ffffff', '#7be07a', '#6fb4ff', '#ff7a6a', '#ffd23f'];

  let tab = 0, row = 0, side = 'rows', from = [0, 0], hover = null;   // from: the first visible row of each list

  function tabs() {
    const list = [];
    for (const id of Game.progress.entries) {
      const en = Content.entries[id];
      if (!en) continue;
      let t = list.find((q) => q.name === en.topic);
      if (!t) list.push(t = { name: en.topic, rows: [], level: 9 });
      t.level = Math.min(t.level, Notes.level(id));                   // a topic is as far along as its weakest page
      if (en.group) {                                                 // after the last one of its group, or under a new heading
        let at = t.rows.map((r) => r.group).lastIndexOf(en.group);
        if (at < 0) { t.rows.push({ head: en.group, group: en.group }); at = t.rows.length - 1; }
        t.rows.splice(at + 1, 0, { page: id, name: en.title, group: en.group });
      } else t.rows.push({ page: id, name: en.title });
    }
    const tools = Object.keys(Content.tools).filter((id) => Game.progress.entries.includes(Content.tools[id].needs));
    if (tools.length) list.push({ name: 'TOOLS', level: -1, rows: tools.map((id) => ({ tool: id, name: Content.tools[id].title })) });
    return list;
  }
  const pages = () => tabs().flatMap((t) => t.rows).filter((r) => r.page).map((r) => r.page);   // in the order they are listed, which is how they turn
  const useful = () => tabs().reduce((n, t) => n + t.rows.filter((r) => !r.head).length, 0) > 1;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function follow() {                                               // keep what is chosen in view, and the heading above it
    const list = tabs(), n = [list.length, list[tab].rows.length], at = [tab, row];
    for (const i of [0, 1]) {
      const lead = i && at[i] && list[tab].rows[at[i] - 1].head ? 1 : 0;
      from[i] = clamp(clamp(from[i], at[i] - SHOW + 1, at[i] - lead), 0, Math.max(0, n[i] - SHOW));
    }
  }
  function choose(t) { tab = t; row = tabs()[t].rows.findIndex((r) => !r.head); from[1] = 0; follow(); }

  // open it at a page or tool, or else at the newest page
  function enter(id) {
    const list = tabs(), want = [id, Game.progress.entries[Game.progress.entries.length - 1]];
    tab = row = 0; side = 'rows'; hover = null; from = [0, 0];
    for (const w of want) {
      const t = list.findIndex((q) => q.rows.some((r) => w && (r.page === w || r.tool === w)));
      if (t >= 0) { tab = t; row = list[t].rows.findIndex((r) => r.page === w || r.tool === w); break; }
    }
    follow();
  }

  // ---- input. Returns true if it was used, or the row you picked ----
  function key(c, again) {
    const list = tabs(), step = { ArrowUp: -1, KeyW: -1, ArrowDown: 1, KeyS: 1 }[c];
    if (step) {
      if (side === 'tabs') choose((tab + step + list.length) % list.length);
      else { const n = list[tab].rows.length; do row = (row + step + n) % n; while (list[tab].rows[row].head); follow(); }
      Sound.move();
      return true;
    }
    const go = c === 'Enter' || c === 'NumpadEnter' || c === 'Space' || c === 'KeyZ' || c === 'KeyE';
    if (c === 'ArrowLeft' || c === 'KeyA') { if (side === 'rows') { side = 'tabs'; Sound.move(); } return true; }
    if (c === 'ArrowRight' || c === 'KeyD' || (go && side === 'tabs')) { if (side === 'tabs' && !again) { side = 'rows'; Sound.move(); } return true; }
    if (go) return again ? true : list[tab].rows[row];
    return false;
  }
  function at(p) {
    const i = Math.floor((p.y - TOP) / RH), list = tabs();
    if (i < 0 || i >= SHOW) return null;
    if (p.x >= LEFT.x && p.x < LEFT.x + LEFT.w && list[i + from[0]]) return { tab: i + from[0] };
    const r = list[tab].rows[i + from[1]];
    return p.x >= RIGHT.x && p.x < RIGHT.x + RIGHT.w && r && !r.head ? { row: i + from[1] } : null;
  }
  function move(p) {
    hover = at(p);
    if (hover && hover.row !== undefined && (row !== hover.row || side !== 'rows')) { row = hover.row; side = 'rows'; Sound.move(); }
    return hover ? 'pointer' : 'default';
  }
  function down(p) {
    const h = at(p);
    if (!h) return p.x >= X && p.x < X + W && p.y >= Y && p.y < Y + H;   // a near miss doesn't close it
    if (h.tab !== undefined) { side = 'rows'; choose(h.tab); Sound.move(); return true; }
    row = h.row; side = 'rows';
    return tabs()[tab].rows[row];
  }
  function wheel(p, dir) {
    const i = p.x < RIGHT.x ? 0 : 1, list = tabs();
    from[i] = clamp(from[i] + dir, 0, Math.max(0, (i ? list[tab].rows.length : list.length) - SHOW));
  }

  // ---- drawing ----
  // the page's badge, small: a hexagon with two tails
  function badge(g, x, y, level) {
    const c = LEVELS[level];
    [[2, 3], [1, 5], [0, 7], [0, 7], [0, 7], [1, 5], [2, 3]].forEach(([a, w], i) => {
      g.fillStyle = c; g.fillRect(x + a, y + i, w, 1);
      if (i > 0 && i < 6) { g.globalAlpha = level === 1 ? 0.75 : 0.35; g.fillStyle = '#141b4a'; g.fillRect(x + a + 1, y + i, w - 2, 1); g.globalAlpha = 1; }
    });
    g.fillStyle = c; g.fillRect(x + 1, y + 7, 2, 2); g.fillRect(x + 4, y + 7, 2, 2);
  }
  const check = (g, x, y) => [[0, 3], [1, 4], [2, 5], [3, 4], [4, 3], [5, 2], [6, 1]].forEach(([a, b]) => { g.fillStyle = '#7be07a'; g.fillRect(x + a, y + b, 1, 2); });
  const text = (g, s, x, y, color) => PixelFont.draw(g, s, x, y, { color, shadow: '#0a0e26', so: S, scale: S });
  const fit = (s, w) => { const n = Math.floor(w / (6 * S)); return s.length > n ? s.slice(0, n - 2) + '..' : s; };
  function more(g, x, n, i) {                                       // small arrows where a list goes on
    g.fillStyle = '#ffd23f';
    if (from[i] > 0) for (let k = 0; k < 3; k++) g.fillRect(x - k, TOP - 5 + k, 1 + k * 2, 1);
    if (from[i] + SHOW < n) for (let k = 0; k < 3; k++) g.fillRect(x - 2 + k, TOP + SHOW * RH + 2 + k, 5 - k * 2, 1);
  }
  function cursor(g, t, x, y) { const c = x + (Math.floor(t * 3) % 2); g.fillStyle = '#ffd23f'; for (let k = 0; k < 3; k++) g.fillRect(c + k, y + k, 1, 5 - k * 2); }

  function draw(g, t) {
    const list = tabs();
    UI.frame(g, X, Y, W, H);
    g.drawImage(ItemGet.scrollSprite(), X + 8, Y + 5);
    text(g, 'Scroll', X + 40, Y + 11, '#8a93c8');
    g.fillStyle = '#2c3a7a'; g.fillRect(RIGHT.x - 5, TOP - 2, 1, SHOW * RH + 4);
    list.slice(from[0], from[0] + SHOW).forEach((q, i) => {
      const n = i + from[0], y = TOP + i * RH, c = q.level < 0 ? '#c9d0f0' : LEVELS[q.level];
      if (n === tab) { g.fillStyle = '#2b3a80'; g.fillRect(LEFT.x, y, LEFT.w, RH - 1); }
      else if (hover && hover.tab === n) { g.fillStyle = '#1d2658'; g.fillRect(LEFT.x, y, LEFT.w, RH - 1); }
      g.fillStyle = c; g.fillRect(LEFT.x, y, 2, RH - 1);
      if (n === tab && side === 'tabs') cursor(g, t, LEFT.x + 4, y + 3);
      text(g, fit(q.name, LEFT.w - 10), LEFT.x + 10, y + 3, c);
    });
    more(g, LEFT.x + LEFT.w / 2, list.length, 0);
    list[tab].rows.slice(from[1], from[1] + SHOW).forEach((r, i) => {
      const n = i + from[1], y = TOP + i * RH, on = n === row && side === 'rows';
      if (r.head) { text(g, fit(r.head, RIGHT.w - 8), RIGHT.x + 4, y + 4, '#8a93c8'); return; }
      if (on) { g.fillStyle = '#2b3a80'; g.fillRect(RIGHT.x, y, RIGHT.w, RH - 1); cursor(g, t, RIGHT.x + 3, y + 3); }
      if (r.page && Notes.level(r.page)) { badge(g, RIGHT.x + 10, y + 1, Notes.level(r.page)); check(g, RIGHT.x + RIGHT.w - 12, y + 1); }
      else if (r.page) { const ax = RIGHT.x + RIGHT.w - 10 + (Math.floor(t * 3) % 2); g.fillStyle = '#ffd23f'; for (let k = 0; k < 4; k++) g.fillRect(ax + 3 - k, y + 2 + k, 1, 7 - k * 2); }   // it still has gaps
      text(g, fit(r.name, RIGHT.w - 38), RIGHT.x + 21, y + 3, on ? '#ffd23f' : '#ffffff');
    });
    more(g, RIGHT.x + RIGHT.w / 2, list[tab].rows.length, 1);
    PixelFont.draw(g, 'Esc: back', 160, Y + H + 7, { align: 'center', color: '#e8f2ff', shadow: '#141b4a', so: 1 });
  }

  return { enter, key, move, down, wheel, draw, pages, useful, _test: { tabs, state: () => ({ tab, row, side, from: from.slice() }) } };
})();
