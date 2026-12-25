// Proper math notation in pixels. Give it plain text like "(1/2) * x^2 - sqrt(9)" and it lays it out
// with stacked fractions, a radical with a bar, superscripts and tall parentheses, then draws it as a
// crisp bitmap that is `detail` times finer than the world's pixels (4 = a quarter of a world pixel).
const MathText = (() => {
  const FONT = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';
  const cache = new Map();
  const mctx = document.createElement('canvas').getContext('2d');

  // ---------------- parsing ----------------
  function parse(src) {
    const toks = [];
    const re = /\s*(\d+(?:\.\d+)?|[A-Za-z]+|[-+*\/^()=])/y;
    let i = 0;
    while (i < src.length) {
      re.lastIndex = i;
      const m = re.exec(src);
      if (!m) {
        if (/^\s*$/.test(src.slice(i))) break;
        throw new Error('Cannot read math: ' + src);
      }
      toks.push(m[1]);
      i = re.lastIndex;
    }
    let p = 0;
    const peek = () => toks[p];
    const next = () => toks[p++];
    const unwrap = (n) => (n.k === 'paren' ? n.x : n);

    function expr() {
      let n = sum();
      if (peek() === '=') { next(); n = { k: 'bin', op: '=', l: n, r: expr() }; }
      return n;
    }
    function sum() {
      let n = term();
      while (peek() === '+' || peek() === '-') { const op = next(); n = { k: 'bin', op, l: n, r: term() }; }
      return n;
    }
    function term() {
      let n = power();
      while (peek() === '*' || peek() === '/') {
        const op = next();
        const r = power();
        n = op === '/' ? { k: 'frac', n: unwrap(n), d: unwrap(r) } : { k: 'bin', op: '*', l: n, r };
      }
      return n;
    }
    function power() {
      const b = atom();
      if (peek() === '^') { next(); return { k: 'pow', b, e: power() }; }
      return b;
    }
    function atom() {
      const t = next();
      if (t === undefined) throw new Error('Math ended early: ' + src);
      if (t === '-') return { k: 'neg', x: power() };
      if (t === '(') { const x = expr(); next(); return { k: 'paren', x }; }
      if (/^\d/.test(t)) return { k: 'num', v: t };
      if (t === 'sqrt' && peek() === '(') { next(); const x = expr(); next(); return { k: 'sqrt', x }; }
      return { k: 'var', v: t };
    }
    return expr();
  }

  // ---------------- layout: every box has width, ascent, descent (in px) and a draw(g, x, baselineY) ----------------
  const text = (s, size, italic) => {
    const font = (italic ? 'italic ' : '') + 'bold ' + size + 'px ' + FONT;
    mctx.font = font;
    const w = mctx.measureText(s).width;
    return { w, asc: size * 0.73, desc: size * 0.02, draw(g, x, y) { g.font = font; g.fillText(s, x, y); } };
  };
  const gap = (w) => ({ w, asc: 0, desc: 0, draw() {} });
  const row = (items) => {
    let w = 0, asc = 0, desc = 0;
    for (const b of items) { w += b.w; asc = Math.max(asc, b.asc); desc = Math.max(desc, b.desc); }
    return { w, asc, desc, draw(g, x, y) { let cx = x; for (const b of items) { b.draw(g, cx, y); cx += b.w; } } };
  };

  function fracBox(nb, db, size) {
    const bt = Math.max(2, Math.round(size * 0.075)), axis = size * 0.27, gp = size * 0.16, pad = size * 0.1;
    const w = Math.max(nb.w, db.w) + 2 * pad;
    const asc = axis + bt / 2 + gp + nb.desc + nb.asc;
    const denDown = bt / 2 + gp + db.asc - axis;
    const desc = Math.max(0, db.desc + denDown);
    return {
      w, asc, desc,
      draw(g, x, y) {
        g.fillRect(x, Math.round(y - axis - bt / 2), w, bt);
        nb.draw(g, x + (w - nb.w) / 2, y - (axis + bt / 2 + gp + nb.desc));
        db.draw(g, x + (w - db.w) / 2, y + denDown);
      },
    };
  }

  function sqrtBox(ib, size) {
    const rt = Math.max(2, Math.round(size * 0.075)), radW = size * 0.6, topUp = ib.asc + size * 0.12 + rt / 2;
    const w = radW + ib.w + size * 0.1;
    return {
      w, asc: topUp + rt / 2, desc: ib.desc,
      draw(g, x, y) {
        g.lineWidth = rt; g.lineJoin = 'miter'; g.lineCap = 'butt';
        g.beginPath();
        g.moveTo(x + size * 0.02, y - size * 0.3);
        g.lineTo(x + size * 0.14, y - size * 0.36);
        g.lineTo(x + size * 0.3, y + ib.desc + size * 0.02);
        g.lineTo(x + radW - size * 0.02, y - topUp);
        g.lineTo(x + w, y - topUp);
        g.stroke();
        ib.draw(g, x + radW, y);
      },
    };
  }

  function powBox(bb, eb, size) {
    const shift = Math.max(size * 0.38, bb.asc - eb.asc * 0.5);
    const w = bb.w + eb.w + size * 0.04;
    return {
      w, asc: Math.max(bb.asc, shift + eb.asc), desc: bb.desc,
      draw(g, x, y) { bb.draw(g, x, y); eb.draw(g, x + bb.w + size * 0.04, y - shift); },
    };
  }

  function parenBox(ib, size) {
    const pt = Math.max(2, Math.round(size * 0.07));
    const asc = ib.asc + size * 0.06, desc = ib.desc + size * 0.06, h = asc + desc;
    const pw = Math.max(size * 0.26, Math.min(size * 0.42, h * 0.1)), pad = size * 0.05;
    const w = pw * 2 + ib.w + pad * 2;
    return {
      w, asc, desc,
      draw(g, x, y) {
        g.lineWidth = pt; g.lineCap = 'butt';
        const cy = y + (desc - asc) / 2;
        g.beginPath(); g.moveTo(x + pw * 0.9, y - asc); g.quadraticCurveTo(x - pw * 0.25, cy, x + pw * 0.9, y + desc); g.stroke();
        g.beginPath(); g.moveTo(x + w - pw * 0.9, y - asc); g.quadraticCurveTo(x + w + pw * 0.25, cy, x + w - pw * 0.9, y + desc); g.stroke();
        ib.draw(g, x + pw + pad, y);
      },
    };
  }

  function build(n, size, lvl) {
    switch (n.k) {
      case 'num': return text(n.v, size);
      case 'var': return text(n.v, size, true);
      case 'neg': return row([text('\u2212', size), build(n.x, size, lvl)]);
      case 'bin': {
        const sp = gap(size * 0.2);
        const op = n.op === '*' ? '\u00d7' : n.op === '-' ? '\u2212' : n.op;
        return row([build(n.l, size, lvl), sp, text(op, size), sp, build(n.r, size, lvl)]);
      }
      case 'frac': {
        const s2 = lvl > 0 ? size * 0.85 : size;
        return fracBox(build(n.n, s2, lvl + 1), build(n.d, s2, lvl + 1), s2);
      }
      case 'sqrt': return sqrtBox(build(n.x, size, lvl), size);
      case 'pow': return powBox(build(n.b, size, lvl), build(n.e, size * 0.62, lvl + 1), size);
      case 'paren': return parenBox(build(n.x, size, lvl), size);
      default: throw new Error('Unknown math node');
    }
  }

  // ---------------- rendering to a pixel bitmap ----------------
  // Returns { canvas, w, h, base } where w/h/base are in world pixels (base = distance from the top to the baseline).
  function render(src, detail, maxW) {
    const key = src + '|' + detail + '|' + maxW;
    if (cache.has(key)) return cache.get(key);
    const ast = parse(src);
    let size = Math.round(6 * detail / 0.716); // digits about 6 world pixels tall
    const maxEP = (maxW || 9999) * detail;
    let box = build(ast, size, 0);
    while (box.w > maxEP && size > 14) { size = Math.round(size * 0.93); box = build(ast, size, 0); }

    const pad = 2;
    const W = Math.ceil(box.w) + pad * 2, H = Math.ceil(box.asc + box.desc) + pad * 2;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.textBaseline = 'alphabetic';
    const baseY = Math.ceil(box.asc) + pad;
    box.draw(g, pad, baseY);

    // snap every pixel to fully on or off, so edges are crisp pixels instead of smooth
    const id = g.getImageData(0, 0, W, H), d = id.data;
    for (let i = 3; i < d.length; i += 4) d[i] = d[i] >= 110 ? 255 : 0;
    g.putImageData(id, 0, 0);

    const entry = { canvas: c, w: W / detail, h: H / detail, base: baseY / detail, tinted: {} };
    cache.set(key, entry);
    return entry;
  }

  // x, y = top-left in world pixels; drawn in the given colour (the bitmap is white until tinted)
  function draw(g, entry, x, y, color) {
    let img = entry.canvas;
    if (color && color !== '#ffffff') {
      if (!entry.tinted[color]) {
        const t = document.createElement('canvas');
        t.width = img.width; t.height = img.height;
        const tg = t.getContext('2d');
        tg.drawImage(img, 0, 0);
        tg.globalCompositeOperation = 'source-in';
        tg.fillStyle = color;
        tg.fillRect(0, 0, t.width, t.height);
        entry.tinted[color] = t;
      }
      img = entry.tinted[color];
    }
    g.drawImage(img, x, y, entry.w, entry.h);
  }

  return { parse, render, draw };
})();
