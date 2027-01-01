// Notes: the fill-in part of a scroll page. An entry in content.js with a `bank` has gaps, written {like} {this}
// in its note. You drag a word into a gap (or click it, or use the arrow keys and Enter). A right word locks in. A
// wrong one wriggles, flashes red and falls out, and X says why. Once every gap is right, gold runs through the
// note and the page gets its check mark and badge.
// What's filled in is Game.progress.notes[id], a true/false per gap.
const Notes = (() => {
  const S = 0.75, CW = 6 * S, LH = 13;               // text scale, letter width, line height
  const SHOW_LINES = /[?&]lines\b/.test(location.search);
  const BAD = 1.15, HOLD = 0.4, SWEEP = 1.4, FADE = 0.6;   // seconds: a wrong word's fall; the gold's start, run and fade

  let id = null, now = 0;                            // the open page, and the time of the last frame
  let order = [], chips = [], gaps = [], sel = -1;   // the word bank as shuffled, where everything was last drawn, the word picked by keyboard
  let drag = null, bad = null, placed = {}, doneAt = null;
  let line = null, lineT = 0;                        // what X is saying: [number, face, text]

  const parse = (en) => [...en.note.matchAll(/\{(.+?)\}/g)].map((m) => m[1]);
  const gapped = (i) => !!(Content.entries[i] && Content.entries[i].bank);
  const filled = (i) => Game.progress.notes[i] || (Game.progress.notes[i] = parse(Content.entries[i]).map(() => false));
  const finished = (i) => !gapped(i) || filled(i).every(Boolean);
  const unfinished = () => Game.progress.entries.findIndex((i) => !finished(i));
  const level = (i) => (finished(i) ? 1 : 0);        // the page's badge: 0 none yet, 1 white; green, blue, red and gold come with practice, later
  const speak = (l) => { line = l; lineT = now; };

  function open(i) {
    if (id === i) return;
    id = i; sel = -1; drag = bad = doneAt = line = null; placed = {}; chips = []; gaps = [];
    if (!gapped(i) || finished(i)) return;
    order = [...parse(Content.entries[i]), ...Content.entries[i].bank];
    for (let k = order.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [order[k], order[j]] = [order[j], order[k]]; }
    speak([286, 'normal', 'I only started this page. The missing words are yours to put in.']);
  }
  function close() { id = null; drag = null; line = null; }

  const busy = () => !id || !gapped(id) || finished(id) || !!bad;
  const inside = (p, r, m) => p.x >= r.x - m && p.x < r.x + r.w + m && p.y >= r.y - m && p.y < r.y + r.h + m;
  const bank = () => { const words = parse(Content.entries[id]), f = filled(id); return order.filter((w) => !words.some((v, k) => v === w && f[k])); };

  function put(word, k) {
    if (busy() || k < 0 || filled(id)[k]) return;
    const en = Content.entries[id];
    if (parse(en)[k] !== word) {
      bad = { word, k, t: now };
      speak(en.hints[k][word] || en.hints[k].other);
      Sound.deny();
      return;
    }
    filled(id)[k] = true; placed[k] = now; sel = -1;
    if (finished(id)) { doneAt = now + 0.3; speak([285, 'happy', 'Good. That page is finished.']); Sound.gold(); }
    else { line = null; Sound.select(); }
  }
  const nextGap = () => filled(id).indexOf(false);

  // ---- input; each returns true if the page used it ----
  function key(c) {
    if (!id || !gapped(id) || finished(id)) return false;
    const n = bank().length;
    if (sel < 0) {                                   // left and right turn pages until you go down to the words
      if (c === 'ArrowDown' || c === 'KeyS') { sel = 0; Sound.move(); return true; }
      return false;
    }
    if (c === 'ArrowLeft' || c === 'KeyA') sel = (sel + n - 1) % n;
    else if (c === 'ArrowRight' || c === 'KeyD') sel = (sel + 1) % n;
    else if (c === 'ArrowUp' || c === 'KeyW') sel = -1;
    else if (c === 'Enter' || c === 'Space' || c === 'KeyZ') { put(bank()[sel], nextGap()); return true; }
    else return c === 'ArrowDown' || c === 'KeyS';
    Sound.move();
    return true;
  }
  function down(p) {
    if (busy()) return false;
    const c = chips.find((r) => inside(p, r, 1));
    if (!c) return false;
    drag = { word: c.word, dx: p.x - c.x, dy: p.y - c.y, x: c.x, y: c.y, w: c.w, h: c.h, far: 0, from: p };
    sel = -1; Sound.move();
    return true;
  }
  function move(p) {                                 // returns the mouse cursor to show
    if (drag) {
      drag.x = p.x - drag.dx; drag.y = p.y - drag.dy;
      drag.far = Math.max(drag.far, Math.hypot(p.x - drag.from.x, p.y - drag.from.y));
      return 'grabbing';
    }
    return !busy() && chips.some((r) => inside(p, r, 1)) ? 'grab' : 'default';
  }
  // the open gap under the middle of the word being dragged
  const target = () => (drag ? gaps.findIndex((r) => r && inside({ x: drag.x + drag.w / 2, y: drag.y + drag.h / 2 }, r, 6)) : -1);
  function up() {
    if (!drag) return;
    const d = drag, k = d.far < 3 ? nextGap() : target();    // a plain click goes to the first empty gap
    drag = null;
    put(d.word, k);
  }

  // ---- drawing ----
  const mix = (a, b, k) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.substr(i, 2), 16) * (1 - k) + parseInt(b.substr(i, 2), 16) * k).toString(16).padStart(2, '0')).join('');
  const INK = '#c9d0f0', GOLD = '#ffd23f';

  function chip(g, r, word, hot, red) {
    g.fillStyle = red ? '#ff5a4a' : hot ? GOLD : '#8a93c8'; g.fillRect(r.x, r.y, r.w, r.h);
    g.fillStyle = red ? '#5a1420' : '#2b3a80'; g.fillRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
    PixelFont.draw(g, word, r.x + 4, r.y + 3, { color: red ? '#ff9a8a' : hot ? GOLD : '#ffffff', shadow: '#0a0e26', so: S, scale: S });
  }
  const chipW = (w) => w.length * CW + 7;

  // the note itself, from (x, y) and w wide; by is where the word bank goes
  function draw(g, t, x, y, w, by) {
    now = t;
    const en = Content.entries[id], words = parse(en), f = filled(id), full = finished(id);
    const wide = Math.max(...[...words, ...en.bank].map(chipW));       // every gap is the same size, so it gives nothing away
    const gt = doneAt === null ? -1 : t - doneAt;                      // time into the gold run
    const total = en.note.replace(/[{}]/g, '').length;
    const front = gt < 0 ? 0 : gt < HOLD ? 1 : 1 + (gt - HOLD) / SWEEP * total;
    const back = Math.max(0, Math.min(1, (gt - HOLD - SWEEP - 0.35) / FADE));
    const hover = target();
    let cx = x, cy = y, k = 0, count = 0;
    gaps = [];
    const letters = (s, px, py, col) => {
      const n = gt < 0 ? 0 : Math.max(0, Math.min(s.length, Math.floor(front) - count));
      if (n) PixelFont.draw(g, s.slice(0, n), px, py, { color: mix(GOLD, INK, back), shadow: '#0a0e26', so: S, scale: S });
      if (n < s.length) PixelFont.draw(g, s.slice(n), px + n * CW, py, { color: col, shadow: '#0a0e26', so: S, scale: S });
      count += s.length;
    };
    for (const tok of en.note.split(' ')) {
      const m = /^\{(.+?)\}(.*)$/.exec(tok);
      let tw = tok.length * CW, gw = 0;
      if (m) {                                                         // a gap closes up around the right word
        const e = f[k] ? (placed[k] === undefined ? 1 : Math.min(1, (t - placed[k]) / 0.25)) : 0;
        gw = wide + (m[1].length * CW - wide) * e; tw = gw + m[2].length * CW;
      }
      if (cx > x && cx + tw - S > x + w) { cx = x; cy += LH; }
      if (!m) letters(tok, cx, cy, INK);
      else {
        if (f[k]) { gaps.push(null); letters(m[1], cx + (gw - m[1].length * CW) / 2, cy, full ? INK : '#ffffff'); }
        else {
          const r = { x: cx - 1, y: cy - 3, w: wide, h: 11 };
          gaps.push(r);
          const next = hover < 0 ? k === nextGap() && (sel >= 0 || !!drag && drag.far < 3) : k === hover;
          g.fillStyle = next ? GOLD : '#5a669c'; g.fillRect(r.x, r.y, r.w, r.h);
          g.fillStyle = '#0a0e26'; g.fillRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
          count += m[1].length;
        }
        letters(m[2], cx + gw, cy, INK);
        k++;
      }
      cx += tw + CW; count++;
    }

    chips = [];
    if (!full) {
      let bx = x;
      bank().forEach((word, i) => {
        const r = { x: bx, y: by, w: chipW(word), h: 11, word };
        chips.push(r); bx += r.w + 5;
        if ((drag && drag.word === word) || (bad && bad.word === word)) { g.fillStyle = '#1d2658'; g.fillRect(r.x, r.y, r.w, r.h); }
        else chip(g, r, word, sel === i);
      });
    }
    if (bad) {                                                         // wriggle in the gap, flashing red, then drop out
      const bt = t - bad.t, r = gaps[bad.k];
      if (bt >= BAD || !r) bad = null;
      else {
        const fall = Math.max(0, bt - 0.6), bw = chipW(bad.word);
        g.save();
        g.translate(r.x + r.w / 2 + (fall ? fall * 14 : Math.sin(bt * 42) * 2.5), r.y + 5.5 + 420 * fall * fall);
        g.rotate(fall ? fall * 1.6 : Math.sin(bt * 42) * 0.07);
        g.globalAlpha = Math.max(0, 1 - Math.max(0, fall - 0.3) * 4);
        chip(g, { x: -bw / 2, y: -5.5, w: bw, h: 11 }, bad.word, false, fall > 0 || Math.floor(bt * 9) % 2 === 0);
        g.restore();
      }
    }
    if (drag) chip(g, drag, drag.word, true);
  }

  // X along the bottom, the same way he sits in the inventory
  function drawX(g, t) {
    if (!line) return;
    UI.frame(g, 6, 143, 308, 34);
    g.save(); g.translate(11, 147); g.scale(0.5, 0.5); Portraits.draw(g, line[1], 0, 0); g.restore();
    const lines = [''];
    for (const w of line[2].split(' ')) { const l = lines[lines.length - 1]; if ((l + ' ' + w).trim().length > 57) lines.push(w); else lines[lines.length - 1] = (l + ' ' + w).trim(); }
    let n = Math.floor((t - lineT) * 45);
    lines.forEach((l, i) => { if (n > 0) PixelFont.draw(g, l.slice(0, n), 44, (lines.length > 1 ? 152 : 157) + i * 9, { color: '#ffffff', shadow: '#0a0e26', so: S, scale: S }); n -= l.length; });
    if (SHOW_LINES) PixelFont.draw(g, String(line[0]), 310, 146, { align: 'right', color: '#6f7aa8' });
  }

  // a hexagon with two ribbon tails, 19x27. White is just an outline; the colours come with practice, later.
  let whiteBadge = null;
  function badge() {
    if (whiteBadge) return whiteBadge;
    const c = document.createElement('canvas'); c.width = 19; c.height = 27;
    const g = c.getContext('2d');
    const half = (y) => (y < 0 || y > 18 ? -1 : y < 5 ? Math.round(y * 1.8) : y > 13 ? Math.round((18 - y) * 1.8) : 9);   // pointed top and bottom
    const hex = (px, py) => Math.abs(px - 9) <= half(py);
    const tail = (px, py) => py >= 14 && !hex(px, py) && ((px >= 3 && px <= 7 && py <= 25 - (px === 5 ? 2 : px === 4 || px === 6 ? 1 : 0)) || (px >= 11 && px <= 15 && py <= 25 - (px === 13 ? 2 : px === 12 || px === 14 ? 1 : 0)));
    for (let y = 0; y < 27; y++) for (let x = 0; x < 19; x++) {
      const on = hex(x, y) ? hex : tail(x, y) ? tail : null;
      if (!on) continue;
      const edge = !on(x - 1, y) || !on(x + 1, y) || !on(x, y - 1) || !on(x, y + 1);
      g.fillStyle = edge ? 'rgba(255,255,255,0.9)' : on === hex ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.28)';
      g.fillRect(x, y, 1, 1);
    }
    whiteBadge = c;
    return c;
  }
  // the check mark, then the badge; right after finishing they wait for the gold to pass
  function drawMarks(g, t, x, y) {
    if (!finished(id)) return;
    const k = doneAt === null ? 9 : t - doneAt - HOLD - SWEEP - 0.35;
    if (k <= 0) return;
    const pts = [[0, 4], [1, 5], [2, 6], [3, 7], [4, 6], [5, 5], [6, 4], [7, 3], [8, 2], [9, 1]];
    for (const [col, o] of [['#0a0e26', 1], ['#7be07a', 0]]) { g.fillStyle = col; pts.slice(0, Math.ceil(k * 34)).forEach(([a, b]) => g.fillRect(x + a + o, y + 5 + b + o, 2, 2)); }
    g.globalAlpha = Math.max(0, Math.min(1, (k - 0.35) * 3));
    g.drawImage(badge(), x + 17, y);
    g.globalAlpha = 1;
  }

  return {
    open, close, key, down, move, up, draw, drawX, drawMarks, gapped, finished, unfinished, level,
    talking: () => !!line, working: () => !!id && (!finished(id) || !!line),
    _test: { chips: () => chips, gaps: () => gaps, bad: () => bad, line: () => line, words: () => parse(Content.entries[id]) },
  };
})();
