// Birds: the ones standing about on the dock and the island. Only there to look at.
//  - make(kind, x, y, phase, more): one bird, for a place's list of objects (type 'gull', so E and walking up to it work the same for all)
//  - update(dt, locked): what each of them is up to; flee(o): it and everyone near it take off, and come back later
// A bird never really leaves its spot (o.x, o.y): a walk is only drawn `at` steps along `way`. Nothing here is saved.
const Birds = (() => {
  const INK = '#33181c';
  const LETTER = { k: '#33303e', o: '#ffa030', e: '#33181c', w: '#ffffff' };
  // body and head as little pictures, facing right. at: where the body's left top sits from the feet; hd, pk, pr: where the
  // head sits standing, pecking and preening (mirrored, bill in its back). legs: x, how long, colour. gait: how it gets about
  const GULL = { body: ['ggggww.', 'tggggww', '.wwwww.'], at: [-4, -5], head: ['ww.', 'weo', 'ww.'], hd: [2, -8], pk: [3, -5], pr: [-2, -7], legs: [[-1, 1], [1, 1]], leg: '#e08a30', span: 5, cries: true, does: 'peck look preen walk stretch look' };
  const KINDS = {
    gull: Object.assign({}, GULL, { col: { g: '#a8b4c8', t: '#4a5468' } }),
    darkgull: Object.assign({}, GULL, { col: { g: '#5a6478', t: '#33303e' }, body: ['gggggww.', 'tgggggww', '.wwwwww.'], at: [-5, -5], leg: '#e8a0a0', span: 6 }),
    younggull: Object.assign({}, GULL, { col: { g: '#b0987c', t: '#6a5444', w: '#eadfcb', o: '#5a4a50' }, body: ['gtggww.', 'tggtgww', '.wwwww.'], leg: '#c89a88' }),
    tern: { col: { g: '#c4cedc', t: '#7a869c', o: '#e0453d' }, body: ['.ggggw.', 'tgggwww', 't.www..'], at: [-5, -4], head: ['kk..', 'wkoo', 'ww..'], hd: [1, -7], pk: [2, -4], pr: [-3, -6], legs: [[-1, 1], [1, 1]], leg: '#e0453d', span: 6, cries: true, does: 'look preen walk stretch look' },
    pigeon: { col: { g: '#94a0b8', t: '#5a6478', n: '#5f9a86', h: '#6f7c96', o: '#4a4658' }, body: ['.gggnn.', 'tgtgggn', '..gggg.'], at: [-4, -4], head: ['hh.', 'heo', 'nn.'], hd: [1, -7], pk: [3, -4], pr: [-2, -6], legs: [[-1, 1], [1, 1]], leg: '#d8707c', span: 4, does: 'peck peck walk walk look preen', nod: true },
    sparrow: { col: { g: '#a8703c', t: '#6e4520', w: '#ecd6ac', h: '#8a5a30', o: '#4a3a34' }, body: ['.tgg', 'tgww', '..ww'], at: [-3, -3], head: ['hh.', 'weo'], hd: [0, -5], pk: [1, -3], pr: [-2, -4], legs: [[0, 0]], leg: '#8a5a50', span: 3, hop: true, fast: true, does: 'peck walk walk look peck preen' },
    pelican: { col: { g: '#f6efe2', t: '#4a4658', w: '#ffffff', y: '#f6d060' }, body: ['..ggggw...', '.gggggggw.', 'ttggggggww', '.ttgggggw.', '...wwww...'], at: [-7, -7], head: ['.ww......', 'wweoooooo', 'www.yyyy.', '.ww..yy..', '.ww......', 'ww.......'], hd: [1, -13], pk: [2, -10], pr: [-6, -10], legs: [[-2, 1], [1, 1]], leg: '#e08a30', span: 8, slow: true, does: 'look preen stretch look walk' },
    sandpiper: { col: { g: '#b0906c', t: '#7a5c40', w: '#fff6e2', o: '#4a3a34' }, body: ['.ggtg.', 'tggggw', '..www.'], at: [-3, -6], head: ['gg...', 'wenoo'], hd: [2, -8], pk: [2, -4], pr: [-3, -7], legs: [[-1, 2], [1, 2]], leg: '#7a5c40', span: 4, run: true, does: 'walk walk peck walk look peck' },
  };
  KINDS.sandpiper.col.n = '#4a3a34';
  const W = 34, H = 26, FX = 17, FY = 22;                     // a picture, and where the feet are in it
  let seed = 5;
  const rnd = (a, b) => a + (b - a) * ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const pics = {};
  // cut the empty space off; fx, fy: where the feet are in what's left
  function trim(c) {
    const d = c.getContext('2d').getImageData(0, 0, W, H).data; let x0 = W, y0 = H, x1 = 0, y1 = 0;
    for (let i = 0; i < W * H; i++) if (d[i * 4 + 3]) { const x = i % W, y = (i / W) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const out = document.createElement('canvas'); out.width = x1 - x0 + 1; out.height = y1 - y0 + 1; out.getContext('2d').drawImage(c, -x0, -y0);
    out.fx = FX - x0; out.fy = FY - y0; return out;
  }
  const put = (g, c, x, y) => g.drawImage(c, x - c.fx, y - c.fy);
  function picture(kind, pose, step, left) {
    const key = kind + pose + step + left;
    if (pics[key]) return pics[key];
    const K = KINDS[kind], c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'); if (left) { g.translate(FX * 2 + 1, 0); g.scale(-1, 1); }
    const put = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(FX + x, FY + y, w, h); };
    const map = (rows, x, y, back) => rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch !== '.') put(x + (back ? r.length - 1 - i : i), y + j, 1, 1, K.col[ch] || LETTER[ch]); }));
    const lift = pose === 'hop' ? -2 : 0, [bx, by] = K.at, n = K.body[0].length;
    if (pose === 'up' || pose === 'flat' || pose === 'down') {  // in the air: a small body with a head in front and the wings out
      const s = K.span, big = s > 6 ? 1 : 0, wing = pose === 'up' ? -0.8 : pose === 'down' ? 0.55 : -0.1, main = K.col.w || K.col.g;
      put(-2 - big, -1 - big, 4 + big * 2, 2 + big, K.col.g === K.col.w ? main : K.col.w || K.col.g || '#ffffff'); put(-3 - big, -1, 1, 1, K.col.t);
      for (let i = 1; i <= s; i++) for (const d of [-1, 1]) put(d < 0 ? -1 - i : i, -1 - big + Math.round(i * wing), 1, i < s * 0.6 ? 2 : 1, i > s - (s > 4 ? 2 : 1) ? K.col.t : K.col.g);
      const h = K.head[0].includes('k') ? '#33303e' : K.col.h || K.col.w || '#ffffff'; put(2 + big, -2 - big, 2, 2, kind === 'sandpiper' ? K.col.g : h); put(4 + big, -1 - big, big ? 4 : 1, 1, K.col.o || LETTER.o);
    } else {
      map(K.body, bx, by + lift);
      if (pose === 'stretch') for (let i = 0; i < Math.ceil(K.span * 0.8); i++) put(bx + 1 + (i >> 1), by - 1 - i, Math.max(2, 4 - (i >> 1)), 1, i > K.span * 0.8 - 2 ? K.col.t : K.col.g);      // one wing up
      const back = pose === 'look' || pose === 'preen', at = pose === 'peck' ? K.pk : pose === 'preen' ? K.pr : K.hd, dip = K.nod && step ? 1 : 0;
      map(K.head, at[0] + dip - (pose === 'look' ? K.head[0].length - 3 : 0), at[1] + lift, back);
    }
    Content.outline(c, INK);
    if (!lift && pose !== 'up' && pose !== 'flat' && pose !== 'down') K.legs.forEach(([x, l], i) => put(x + (step ? (i ? -1 : 1) : 0), -l - 1, 1, l + 1 - (step && i === 0 && l > 1 ? 1 : 0), K.leg));
    return (pics[key] = trim(c));
  }

  function draw(g, sx, sy, t) {
    const o = this, K = KINDS[o.kind], b = o.b, f = o.fly;
    if (f) {
      if (f.gone || f.t < 0 && f.back) return;
      const u = Math.max(0, f.t), k = f.back ? Math.max(0, 1 - u / 1.6) : u, x = sx + Math.round(f.vx * k), y = sy - 3 - Math.round(48 * k + 12 * k * k);
      const beat = Math.floor(t * (K.fast ? 16 : K.slow ? 7 : 11) + o.phase) % 4, right = f.back ? f.vx < 0 : f.vx > 0;
      put(g, picture(o.kind, ['up', 'flat', 'down', 'flat'][beat], 0, !right), x, y); return;
    }
    const x = sx + Math.round(b.at * o.way[0]), y = sy + Math.round(b.at * o.way[1]), wide = K.at[0];
    g.fillStyle = 'rgba(10,20,40,0.22)'; g.fillRect(x + wide + 1, y, -wide * 2, 1);
    const pose = b.act === 'peck' ? (b.t % 0.5 < 0.24 ? 'peck' : 'stand') : b.act === 'preen' ? (b.t % 1.1 < 0.8 ? 'preen' : 'stand') : b.act === 'walk' ? (K.hop && b.step ? 'hop' : 'stand') : b.act === 'idle' ? 'stand' : b.act;
    put(g, picture(o.kind, pose, b.act === 'walk' && !K.hop ? b.step : 0, b.left), x, y);
  }

  // way: which way it walks and how far one step goes; far: how many steps either side of its spot
  function make(kind, x, y, phase, more) {
    return Object.assign({ type: 'gull', kind, x, y, box: null, phase, variant: 0, way: [1, 0], far: [-6, 6], soft: true, b: fresh(phase), draw }, more);
  }
  const fresh = (phase) => ({ act: 'idle', t: 0, dur: 0.6 + phase * 0.7, at: 0, to: 0, next: 0, step: 0, left: phase % 2 === 0, tired: 40 + phase * 23 });
  const all = () => World.objects.filter((o) => o.type === 'gull');

  function next(o) {
    const b = o.b, does = KINDS[o.kind].does.split(' ');
    if (b.act !== 'idle') { b.act = 'idle'; b.dur = rnd(0.5, 2.6); b.t = 0; b.step = 0; return; }
    b.act = does[Math.floor(rnd(0, does.length))]; b.t = 0; b.step = 0; b.next = 0;
    b.dur = { peck: 1 + Math.floor(rnd(0, 3)) * 0.5, look: rnd(0.7, 1.6), preen: rnd(1.6, 3.8), stretch: 0.7, walk: 9 }[b.act];
    if (b.act === 'walk') { b.to = Math.round(rnd(o.far[0], o.far[1])); while (b.to && !World.walk(Math.round(o.x + b.to * o.way[0]), Math.round(o.y + b.to * o.way[1]))) b.to -= Math.sign(b.to);      // never into the water
      if (b.to !== b.at) { const dx = (b.to - b.at) * o.way[0]; if (dx) b.left = dx < 0; } }
  }
  function flee(o, quiet) {
    if (o.fly) return;
    const near = quiet ? [o] : all().filter((q) => !q.fly && Math.hypot(q.x - o.x, q.y - o.y) < 45);
    if (!quiet && near.some((q) => KINDS[q.kind].cries)) Sound.gull(0.8);
    for (const q of near) q.fly = { t: -rnd(0, 0.2), vx: rnd(-0.35, 0.65) * 160 };
  }
  function update(dt, locked) {
    for (const o of all()) {
      const b = o.b, K = KINDS[o.kind], dx = o.x - Game.p.x, dy = o.y - Game.p.y, away = Math.min(Math.hypot(dx, dy), Math.hypot(dx + b.at * o.way[0], dy + b.at * o.way[1]));
      if (o.fly) {
        o.fly.t += dt;
        if (!o.fly.back && o.fly.t > 1.6) o.fly.gone = true;
        if (o.fly.gone && o.fly.t > 11 && away > 60) { b.at = 0; b.act = 'idle'; b.t = 0; b.left = o.fly.vx > 0; o.fly = { t: 0, vx: o.fly.vx, back: true }; }
        if (o.fly.back && o.fly.t >= 1.6) o.fly = null;
        continue;
      }
      if (!locked && away < (K.run ? 15 : 9)) { flee(o); continue; }
      if (!locked && (b.tired -= dt) < 0) { b.tired = rnd(70, 160); if (away > 40) { flee(o, true); continue; } }      // now and then one goes for a turn by itself
      b.t += dt;
      if (b.act === 'walk') {
        const pace = K.hop ? 0.11 : K.run ? 0.05 : K.slow ? 0.24 : 0.15;
        while (b.t > b.next && b.act === 'walk') {
          b.next += pace; b.step ^= 1;
          if (b.at === b.to && !b.step) { b.dur = 0; break; }
          if (b.at !== b.to && (!K.hop || b.step)) b.at += Math.sign(b.to - b.at) * Math.min(K.hop ? 2 : 1, Math.abs(b.to - b.at));
        }
      }
      if (b.t >= b.dur) next(o);
    }
  }
  // back in place: everyone has landed
  function settle() { for (const o of all()) { o.fly = null; o.b = fresh(o.phase); } }

  return { make, flee, update, settle, KINDS, _test: { picture, next } };
})();
