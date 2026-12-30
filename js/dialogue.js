// The dialogue box: portrait, typewriter text (with inline math written as {{ ... }}), and choices.
const Dialogue = (() => {
  const W = 320;
  const BOX = { x: 6, y: 106, w: 308, h: 68 };
  const TX = 70, TY = 113, TW = 236; // text area
  const SPEED = 56;                  // characters per second
  const S = 0.75, CW = 6 * S, GH = 7 * S; // text scale, character advance, glyph height
  const SHOW_LINES = /[?&]lines\b/.test(location.search); // ?lines shows each line's number for editing

  let open = false, mode = 'text';
  let who = '', face = 'normal', stage = false, lineNo = 0, alone = false, speed = SPEED;   // alone: nobody is talking, so no picture
  let lines = [], total = 0, shown = 0, finished = true, consumed = false;
  let options = [], sel = 0, picked = -1, rects = [];
  let lastTick = 0;
  let natural = false, passive = false, inlineOpts = null, stay = false; // passive: no wait-for-key arrow; inlineOpts: choices shown under the text

  let board = null; // a big equation shown on a panel above the box
  let inputVal = '', answer = null, askPrompt = '';
  function ask(prompt) { open = true; mode = 'input'; askPrompt = prompt; inputVal = ''; answer = null; consumed = false; }

  // multiple choice: up to four numbers as buttons in a 2x2 grid. options: [{ v, off }]; an `off` one was already
  // tried and can't be picked. Nothing is selected at first, so a stray Enter never answers for you.
  let quizOpts = [], quizPrompt = '';
  const QB = (i) => ({ x: TX + (i % 2) * 118, y: TY + 13 + (i >> 1) * 20, w: 112, h: 16 });
  const quizAt = (p) => quizOpts.findIndex((o, i) => { const b = QB(i); return !o.off && p.x >= b.x && p.x < b.x + b.w && p.y >= b.y && p.y < b.y + b.h; });
  function quiz(prompt, opts) { open = true; mode = 'quiz'; quizPrompt = prompt; quizOpts = opts; sel = -1; answer = null; consumed = false; }
  function quizPick(i) {
    if (answer !== null || !quizOpts[i] || quizOpts[i].off) return;
    sel = i; answer = quizOpts[i].v; Sound.select();
  }
  function quizMove(dx, dy) {
    const live = quizOpts.map((o, i) => i).filter((i) => !quizOpts[i].off);
    if (!live.length) return;
    if (sel < 0) sel = live[0];
    else {
      // the button that way, or else the next one still available
      const t = (((sel & 1) + dx + 2) % 2) + (((sel >> 1) + dy + 2) % 2) * 2;
      sel = live.includes(t) ? t : live[(live.indexOf(sel) + (dx + dy > 0 ? 1 : live.length - 1)) % live.length];
    }
    Sound.move();
  }

  const plain = (s) => s.replace(/_/g, '');              // a line without its underline marks: what you actually read
  function layout(textStr) {
    board = null;
    let under = false;                                     // _word_ in a line is drawn underlined
    const parts = textStr.split(/\{\{(.+?)\}\}/);
    const atoms = [];
    parts.forEach((part, i) => {
      if (i % 2 === 1) {
        const det = Settings.values.eqDetail;
        const natural = MathText.render(part, det, 9999, { digit: 5 });
        if (natural.w > TW - 4) {
          // too wide for a sentence: show it big on a board above the box, and leave an arrow in the text
          const e = MathText.render(part, det, 292, { digit: 7, wrap: true });
          const a = { math: false, board: e, s: '', w: 8, count: 10 };
          board = a;
          atoms.push(a);
        } else {
          const e = MathText.render(part, det, TW - 4, { digit: 5 });
          atoms.push({ math: true, e, w: e.w + 4, count: 10 });
        }
      } else {
        for (const m of part.matchAll(/\S+\s*/g)) {
          let s = '', u = null;                            // u: from which letter to which it's underlined
          for (const ch of m[0]) { if (ch === '_') under = !under; else { if (under) u = [u ? u[0] : s.length, s.length + 1]; s += ch; } }
          atoms.push({ s, u, w: s.length * CW, count: s.length });
        }
      }
    });

    const out = [];
    let cur = { atoms: [], w: 0 };
    for (const a of atoms) {
      const need = a.math ? a.w : a.s.trimEnd().length * CW - S;
      if (cur.atoms.length && cur.w + need > TW) { out.push(cur); cur = { atoms: [], w: 0 }; }
      cur.atoms.push(a);
      cur.w += a.w;
    }
    if (cur.atoms.length) out.push(cur);

    let count = 0;
    for (const ln of out) {
      ln.asc = GH; ln.desc = 0;
      for (const a of ln.atoms) {
        a.start = count;
        count += a.count;
        if (a.math) { ln.asc = Math.max(ln.asc, a.e.base); ln.desc = Math.max(ln.desc, a.e.h - a.e.base); }
      }
      ln.h = Math.ceil(ln.asc + ln.desc) + 3.25;
    }
    return { lines: out, total: count };
  }

  function say(o) {
    open = true; mode = 'text';
    stage = !!o.stage;
    if (o.who) { who = o.who; alone = false; }
    if (o.face) face = o.face;
    lineNo = o.n || 0; speed = o.speed || SPEED;
    passive = !!o.passive; inlineOpts = o.options || null; stay = false; promptLines = null;
    const L = layout(o.text);
    lines = L.lines; total = L.total;
    shown = 0; finished = false; natural = false; consumed = false; picked = -1; lastTick = 0;
  }

  let promptLines = null, promptH = 0;
  function choose(opts, promptText) {
    promptLines = null; promptH = 0; passive = false; inlineOpts = null; stay = false;
    if (promptText) {
      promptLines = layout(promptText).lines;
      promptH = promptLines.reduce((s, l) => s + l.h, 0) + 8;
    }
    open = true; mode = 'choice';
    options = opts; sel = Math.max(0, opts.findIndex((o) => !o.done)); picked = -1; consumed = false;
  }

  function advance() {
    if (!open || mode === 'input' || mode === 'quiz') return;
    if (mode === 'choice') { if (options[sel].done) return; picked = sel; Sound.select(); return; }
    if (!finished) { shown = total; finished = true; return; }
    consumed = true;
  }

  function move(dir) {
    if (!open || mode !== 'choice') return;
    if (options.every((o) => o.done)) return;
    do { sel = (sel + dir + options.length) % options.length; } while (options[sel].done);
    Sound.move();
  }

  function update(dt) {
    if (open && mode === 'text' && finished && inlineOpts) { mode = 'choice'; options = inlineOpts; sel = 0; picked = -1; stay = true; return; }
    if (!open || mode !== 'text' || finished) return;
    shown = Math.min(total, shown + speed * dt);
    const rev = Math.floor(shown);
    if (rev - lastTick >= 4) { lastTick = rev; if (!stage) Sound.talk(); }
    if (shown >= total) { finished = true; natural = true; }
  }

  function init(canvas) {
    addEventListener('keydown', (e) => {
      if (!open || (Options.isOpen() && !Options.isGuided())) return;
      const c = e.code;
      if (mode === 'input') {
        if (/^[0-9]$/.test(e.key)) { if (inputVal.length < 3) { inputVal += e.key; Sound.move(); } }
        else if (c === 'Backspace') inputVal = inputVal.slice(0, -1);
        else if ((c === 'Enter' || c === 'NumpadEnter') && inputVal !== '') { answer = parseInt(inputVal, 10); Sound.select(); }
        else return;
        e.preventDefault();
        return;
      }
      if (mode === 'quiz') {
        if (/^[1-4]$/.test(e.key)) quizPick(+e.key - 1);
        else if (c === 'ArrowLeft' || c === 'KeyA') quizMove(-1, 0);
        else if (c === 'ArrowRight' || c === 'KeyD') quizMove(1, 0);
        else if (c === 'ArrowUp' || c === 'KeyW') quizMove(0, -1);
        else if (c === 'ArrowDown' || c === 'KeyS') quizMove(0, 1);
        else if (c === 'Enter' || c === 'NumpadEnter' || c === 'Space' || c === 'KeyZ') { if (!e.repeat) quizPick(sel); }
        else return;
        e.preventDefault();
        return;
      }
      if (c === 'Enter' || c === 'Space' || c === 'KeyZ' || (c === 'KeyE' && mode === 'text' && !e.repeat)) advance();
      else if (c === 'ArrowUp' || c === 'KeyW') move(-1);
      else if (c === 'ArrowDown' || c === 'KeyS') move(1);
      else return;
      e.preventDefault();
    });
    const toCanvas = (e) => {
      const r = canvas.getBoundingClientRect();
      return { x: (e.clientX - r.left) * 320 / r.width, y: (e.clientY - r.top) * 180 / r.height };
    };
    canvas.addEventListener('mousemove', (e) => {
      if (!open || (mode !== 'choice' && mode !== 'quiz') || (Options.isOpen() && !Options.isGuided())) return;
      const p = toCanvas(e);
      if (mode === 'quiz') { const i = quizAt(p); if (i >= 0 && i !== sel) { sel = i; Sound.move(); } return; }
      const r = rects.find((q) => p.x >= q.x && p.x < q.x + q.w && p.y >= q.y - 2 && p.y < q.y + q.h + 2);
      if (r && sel !== r.idx) { sel = r.idx; Sound.move(); }
    });
    canvas.addEventListener('mousedown', (e) => {
      if (!open || (Options.isOpen() && !Options.isGuided())) return;
      const p = toCanvas(e);
      if (Options.inButton(p)) return;
      if (mode === 'quiz') { quizPick(quizAt(p)); return; }
      if (mode === 'choice') {
        const r = rects.find((q) => p.x >= q.x && p.x < q.x + q.w && p.y >= q.y - 2 && p.y < q.y + q.h + 2);
        if (r) { sel = r.idx; advance(); }
      } else advance();
    });
  }

  // a word as far as it has been typed (n letters), with its underline: one letter-pixel thick, a little dimmer
  function word(g, a, n, x, base, color, sh) {
    PixelFont.draw(g, a.s.slice(0, n), x, base - GH, { color, shadow: sh, so: S, scale: S });
    if (!a.u || n <= a.u[0]) return;
    const x0 = x + a.u[0] * CW, w = (Math.min(n, a.u[1]) - a.u[0]) * CW - S;
    g.fillStyle = sh; g.fillRect(x0 + S, base + S * 2, w, S);
    g.fillStyle = '#aab3dc'; g.fillRect(x0, base + S, w, S);
  }

  function draw(g, t) {
    if (!open) return;
    UI.frame(g, BOX.x, BOX.y, BOX.w, BOX.h);

    // portrait, and the choices start where it would have been when there is none
    const CX = alone ? 16 : TX;
    if (!alone) { UI.frame(g, 9, 112, 54, 54);
    Portraits.draw(g, face, 10, 113); }

    // name tab
    if (!stage && who) {
      const tw = PixelFont.measure(who, 1) + 10;
      UI.frame(g, 14, 101, tw, 11);
      PixelFont.draw(g, who, 14 + 5, 104, { color: '#ffd23f' });
    }

    const body = '#ffffff';
    const sh = '#0a0e26';
    const drawLines = (rev) => {
    let y = TY;
    for (const ln of lines) {
      let x = CX;
      const base = y + ln.asc;
      for (const a of ln.atoms) {
        if (a.math) {
          if (rev >= a.start) {
            MathText.draw(g, a.e, x + 1, base - a.e.base + 1, sh);
            MathText.draw(g, a.e, x, base - a.e.base, body);
          }
        } else if (a.board) {
          if (rev >= a.start) { // little up-arrow pointing at the board
            g.fillStyle = '#ffd23f';
            g.fillRect(x + 2, base - 7, 1, 1); g.fillRect(x + 1, base - 6, 3, 1); g.fillRect(x, base - 5, 5, 1);
            g.fillRect(x + 2, base - 4, 1, 4);
          }
        } else {
          const n = Math.max(0, Math.min(a.s.length, rev - a.start));
          if (n > 0) word(g, a, n, x, base, body, sh);
        }
        x += a.w;
      }
      y += ln.h;
    }
    };
    if (mode === 'text') {
      const rev = Math.floor(shown);
      if (board && rev >= board.start) {
        const e = board.board;
        const ph = Math.ceil(e.h) + 10, py = BOX.y - 3 - ph;
        UI.frame(g, BOX.x, py, BOX.w, ph);
        MathText.draw(g, e, BOX.x + Math.round((BOX.w - e.w) / 2) + 1, py + 6, sh);
        MathText.draw(g, e, BOX.x + Math.round((BOX.w - e.w) / 2), py + 5, body);
      }
      drawLines(rev);
      if (finished && !passive && Math.floor(t * 2.5) % 2 === 0) {
        g.fillStyle = '#ffd23f';
        const bx = BOX.x + BOX.w - 12, by = BOX.y + BOX.h - 10;
        g.fillRect(bx, by, 5, 1); g.fillRect(bx + 1, by + 1, 3, 1); g.fillRect(bx + 2, by + 2, 1, 1);
      }
      if (SHOW_LINES && lineNo) PixelFont.draw(g, String(lineNo), BOX.x + BOX.w - 4, BOX.y + 3, { align: 'right', color: '#6f7aa8' });
    } else if (mode === 'input') {
      // a question too long for one line puts each sentence on its own, and the rest moves down
      const rows = askPrompt.length * CW > TW ? askPrompt.split(/(?<=[.!?]) /) : [askPrompt], y = TY + (rows.length - 1) * 10;
      rows.forEach((r, i) => PixelFont.draw(g, r, TX, TY + 2 + i * 10, { color: body, shadow: sh, so: S, scale: S }));
      UI.frame(g, TX, y + 16, 44, 14);
      PixelFont.draw(g, inputVal, TX + 6, y + 20, { color: '#ffd23f', shadow: sh, so: 1 });
      if (Math.floor(t * 2) % 2 === 0) { g.fillStyle = '#ffd23f'; g.fillRect(TX + 6 + inputVal.length * 6, y + 27, 5, 1); }
      PixelFont.draw(g, 'Type a number, then press Enter', TX, y + 36, { color: '#8a93c8', scale: S });
    } else if (mode === 'quiz') {
      PixelFont.draw(g, quizPrompt, TX, TY, { color: body, shadow: sh, so: S, scale: S });
      quizOpts.forEach((o, i) => {
        const b = QB(i), on = i === sel && !o.off;
        g.fillStyle = o.off ? '#2a2f4a' : on ? '#ffd23f' : '#8a93c8';
        g.fillRect(b.x, b.y, b.w, b.h);
        g.fillStyle = o.off ? '#161a30' : on ? '#2b3a80' : '#1d2658';
        g.fillRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2);
        PixelFont.draw(g, String(i + 1), b.x + 5, b.y + 5.5, { color: o.off ? '#3a4066' : '#8a93c8', scale: S });
        PixelFont.draw(g, String(o.v), b.x + b.w / 2, b.y + 5, { align: 'center', color: o.off ? '#4a5078' : on ? '#ffd23f' : body, shadow: sh, so: 1 });
      });
      PixelFont.draw(g, 'Click one, or press 1 to 4', TX, TY + 53, { color: '#8a93c8', scale: S });
    } else {
      rects = [];
      let oy = TY + 2;
      if (stay) { drawLines(Infinity); oy = TY + lines.reduce((s, l) => s + l.h, 0) + 4; }
      if (promptLines) { // what X just said, above the choices
        const py = BOX.y - 3 - promptH;
        UI.frame(g, BOX.x, py, BOX.w, promptH);
        let ty = py + 5;
        for (const ln of promptLines) {
          let x = 16;
          const base = ty + ln.asc;
          for (const a of ln.atoms) {
            if (a.math) {
              MathText.draw(g, a.e, x + 1, base - a.e.base + 1, sh);
              MathText.draw(g, a.e, x, base - a.e.base, '#c9d0f0');
            } else if (!a.board) {
              word(g, a, a.s.length, x, base, '#c9d0f0', sh);
            }
            x += a.w;
          }
          ty += ln.h;
        }
      }
      options.forEach((o, i) => {
        const y = oy + i * 11;
        const label = (SHOW_LINES && o.n ? '[' + o.n + '] ' : '') + o.t;
        const color = o.done ? '#5a6190' : i === sel ? '#ffd23f' : '#ffffff';
        PixelFont.draw(g, label, CX + 8, y, { color, shadow: sh, so: S, scale: S });
        if (i === sel) {
          const cx = CX + (Math.floor(t * 3) % 2);
          g.fillStyle = '#ffd23f';
          g.fillRect(cx, y + 1, 1, 4); g.fillRect(cx + 1, y + 2, 1, 2); g.fillRect(cx + 2, y + 2.5, 1, 1);
        }
        if (!o.done) rects.push({ x: CX, y, w: TW, h: 8, idx: i });
      });
    }
  }

  return {
    init, plain, say, choose, ask, quiz, takeAnswer() { const a = answer; answer = null; return a; }, advance, update, draw,
    hide() { open = false; },
    speaker(w, f) { who = w; face = f; stage = false; alone = !w; },   // whose picture shows when a choice comes without a line before it
    isOpen: () => open, natural: () => natural, shown: () => shown, typing: () => open && mode === 'text' && !finished,
    mode: () => mode,
    consumed() { if (consumed) { consumed = false; return true; } return false; },
    picked: () => picked,
    clearPick() { picked = -1; },
  };
})();
