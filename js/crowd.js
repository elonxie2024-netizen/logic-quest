// Crowd: everybody at the dock. Five pairs who are busy talking to each other, and passers-by who are busy with everything else.
//  - Nobody waits for you. Near a pair, their conversation runs by itself in bubbles; walk off and it stops, come back soon and
//    it goes on where it was, come back later and it starts over. The words are in portlines.js.
//  - E next to one of them gets a short line back: they turn and face you for it, with their name on the bubble, then turn back. The conversation waits and carries on.
//  - Nobody is in the way: you can walk through people, and the ones walking go round you.
const Crowd = (() => {
  const HEAR = 64, LEAVE = 76, REACH = 23;               // where a conversation starts, where it stops, and where E works
  const SPLIT = 80, FORGET = 25, AGAIN = 9;              // longer lines become two bubbles; seconds until they start over
  const NUMBERS = /[?&]lines\b/.test(location.search);
  const M = Folk.make, S = Folk.SKIN, HR = Folk.HAIR;

  // ---- the pairs, from the boat to the gate. n: their first number. top: how far up the bubble hangs; foot: where the E goes ----
  const PAIRS = [
    { n: 401, a: { x: 178, y: 171, dir: 2, who: M({ skin: S[0], hair: HR[3], shirt: '#274a78', trim: '#ffd23f', pants: '#33405a', hat: 'captain', beard: true, big: true }) },
      b: { x: 201, y: 171, dir: 1, who: M({ skin: S[4], hair: HR[4], shirt: '#d46a8a', trim: '#fff4dc', pants: '#e8c56e', hat: 'straw' }) } },
    { n: 411, a: { x: 266, y: 177, dir: 0, rod: true, who: M({ skin: S[2], hair: HR[0], shirt: '#e0a030', trim: '#8a5a2a', pants: '#5a3a28', hat: 'wide' }) },
      b: { x: 241, y: 174, dir: 2, who: M({ skin: S[3], hair: HR[0], shirt: '#2f8f9d', trim: '#fff4dc', pants: '#33405a', hat: 'cap' }) } },
    { n: 421, cut: 423, a: { x: 306, y: 141, dir: 2, broom: true, who: M({ skin: S[1], hair: HR[3], shirt: '#7a4a86', trim: '#e0a030', pants: '#4a4658', apron: true, hat: 'cap', beard: true }) },
      b: { x: 330, y: 138, dir: 1, who: M({ skin: S[0], hair: HR[1], shirt: '#4f8a5a', trim: '#f3ead6', hat: 'none', beard: true }) } },
    { n: 431, a: { x: 388, y: 129, dir: 2, top: 36, foot: 16, who: M({ skin: S[3], hair: HR[0], shirt: '#fff4dc', trim: '#c8433a', apron: true, hat: 'wrap', big: true, beard: true }) },
      b: { x: 443, y: 129, dir: 1, top: 36, foot: 16, who: M({ skin: S[4], hair: HR[4], shirt: '#3a6fb0', trim: '#ffd23f', apron: true, hat: 'none' }) } },
    { n: 441, a: { x: 604, y: 129, dir: 1, spear: true, who: M({ skin: S[1], hair: HR[0], shirt: '#c8433a', trim: '#ffd23f', pants: '#4a4658', hat: 'guard', big: true }) },
      b: { x: 578, y: 132, dir: 2, who: M({ skin: S[2], hair: HR[1], shirt: '#5a6a80', trim: '#e0a030', pants: '#5a3a28', hat: 'none' }), pose: 'sack' } },
  ];
  // one line as one or two bubbles: a long one breaks after the sentence nearest its middle
  function split(text) {
    if (text.length <= SPLIT) return [text];
    let best = -1;
    for (const m of text.matchAll(/[.?!] /g)) if (best < 0 || Math.abs(m.index - text.length / 2) < Math.abs(best - text.length / 2)) best = m.index;
    return best < 0 ? [text] : [text.slice(0, best + 1), text.slice(best + 2)];
  }
  const said = (n, who) => (PORT_LINES[n] === undefined ? [] : split(PORT_LINES[n]).map((text) => ({ n, who, text, typed: text.length / TYPE, dur: Math.max(2, 1.1 + text.length * 0.066) })));
  const GAP = 0.35, TYPE = 42, SLOW = 17;                // letters a second; someone who gets cut off talks slower, so you've read it all when it happens

  let near = null, reply = null, clock = 0;              // near: the pair you're listening to; reply: { list, i, t, pair } while someone answers you
  function start() {
    near = null; reply = null; clock = 0; heard = null; more = 0;
    for (const p of PAIRS) { p.talk = [0, 1, 2, 3].flatMap((i) => said(p.n + i, i % 2 ? 'b' : 'a')); p.i = 0; p.t = 0; p.away = 0; p.rest = 0; p.sign = null; for (const l of p.talk) if (l.n === p.cut) { l.cut = true; l.rate = SLOW; l.dur = l.text.length / SLOW + 0.3; } }
  }
  const dist = (o) => Math.hypot(o.x - Game.p.x, (o.y - Game.p.y) * 1.15);
  const far = (p) => Math.min(dist(p.a), dist(p.b));
  let more = 0;                                          // the number whoever answered last still has for you if you press again, or 0
  let heard = null;                                      // whoever answered last: no E over them until you've stepped away
  // who E would get an answer from
  function target() {
    let best = null, bd = REACH;
    for (const p of PAIRS) for (const k of ['a', 'b']) { const d = dist(p[k]) - (p[k].foot ? 4 : 0); if (d < bd) { bd = d; best = { pair: p, k, o: p[k] }; } }
    return best;
  }
  function press() {
    const q = target(); if (!q) return false;
    if (reply && reply.o === q.o) { if (reply.t < reply.list[reply.i].typed) { reply.t = reply.list[reply.i].typed; return true; } if (!more) return true; }
    const again = heard === q.o && more, n = again || q.pair.n + (q.k === 'a' ? 4 : 5), list = said(n, q.k); if (!list.length) return true;
    more = !again && q.k === 'b' && PORT_LINES[n + 1] !== undefined && n + 1 === q.pair.n + 6 ? n + 1 : 0;
    reply = { list, i: 0, t: 0, pair: q.pair, o: q.o, name: PORT_NAMES[q.pair.n][q.k === 'a' ? 0 : 1] }; near = q.pair; heard = q.o; Sound.voice(0.6);
    return true;
  }
  // Jake's own name board goes up on his last line and comes down before they start again (port.js draws it)
  const FALL = 0.95, SIGN = 434;
  function signs(dt) {
    for (const p of PAIRS) {
      const s = p.sign; if (!s) continue; s.t += dt;
      if (s.fall === undefined && !(reply && reply.pair === p) && (p === near ? p.rest && p.rest < FALL + 0.5 : p.away > FORGET - 3)) { s.fall = 0; if (p === near) Sound.knock(); }
      if (s.fall !== undefined && (s.fall += dt) > FALL) p.sign = null;
    }
  }
  const sign = () => PAIRS.find((p) => p.n === 431).sign;
  function talk(dt) {
    signs(dt);
    if (reply) {
      reply.t += dt;
      if (reply.t > reply.list[reply.i].dur) { reply.i++; reply.t = 0; if (reply.i < reply.list.length) Sound.voice(0.6); }
      if (reply.i >= reply.list.length || far(reply.pair) > LEAVE) reply = null;
    }
    if (heard && !reply && dist(heard) > REACH + 8) { heard = null; more = 0; }
    let next = near && far(near) < LEAVE ? near : null;
    for (const p of PAIRS) if (!reply && far(p) < HEAR && (!next || far(p) < far(next) - 12)) next = p;
    if (next !== near) { if (near) near.away = 0; near = next; if (near && (near.away > FORGET || near.rest)) { near.i = 0; near.rest = near.sign ? FALL + 0.5 : 0; } if (near) near.t = -0.25; }
    for (const p of PAIRS) if (p !== near) p.away += dt;
    if (!near || reply || !near.talk.length) return;
    const was = near.t; near.t += dt;
    if (near.rest) { near.rest -= dt; if (near.rest <= 0) { near.rest = 0; near.i = 0; near.t = 0; } return; }
    const l = near.talk[near.i];
    if (was <= 0 && near.t > 0) Sound.voice(0.6);
    if (l.n === SIGN && near.t > 0.45 && !near.sign) { near.sign = { t: 0 }; Sound.knock(); }
    const next2 = near.talk[near.i + 1], pause = l.cut ? 0 : next2 && next2.n === l.n ? 0.12 : GAP;
    if (near.t > l.dur + pause) { near.t = 0; near.i++; if (near.i >= near.talk.length) { near.i = 0; near.rest = AGAIN; } else Sound.voice(0.6); }
  }
  // what's being said right now: { text, o, shown }, or null
  function speaking() {
    if (reply) { const l = reply.list[reply.i]; return { n: l.n, text: l.text, o: reply.o, t: reply.t, dur: l.dur, name: reply.name }; }
    if (!near || near.rest || near.t < 0) return null;
    const l = near.talk[near.i]; return l && near.t <= l.dur ? { n: l.n, text: l.text, o: near[l.who], t: near.t, dur: l.dur, rate: l.rate, cut: l.cut } : null;
  }

  // ---- the passers-by. Each has a round of errands: go somewhere, stand there a while looking at something, go on ----
  // at: [x, y]; wait: seconds; dir: where they look; door: which house they go into; pose: how they walk on from here
  const D = Port.DOORS.map((d) => d.x);
  const door = (i, wait, pose) => ({ at: [D[i], 119], door: true, wait, pose });
  const at = (x, y, wait, dir, pose) => ({ at: [x, y], wait, dir, pose });
  const ROUNDS = [
    // porters: crates from the quay into the houses, and back for the next one
    { who: M({ skin: S[2], hair: HR[0], shirt: '#f3ead6', trim: '#c8433a', pants: '#5a3a28', hat: 'none' }), v: 34, stops: [at(50, 168, 1.2, 1, 'carry'), door(2, 2.5, 'none')] },
    { who: M({ skin: S[1], hair: HR[1], shirt: '#c8433a', trim: '#5a6a80', hat: 'none', load: '#d9a060', big: true }), v: 31, stops: [at(306, 166, 1.4, 0, 'carry'), at(432, 146, 1.6, 3, 'none'), at(406, 171, 1.2, 1, 'carry'), door(4, 3, 'none')] },
    { who: M({ skin: S[3], hair: HR[0], shirt: '#5a6a80', trim: '#e0a030', hat: 'none', load: '#c8604a', jar: true }), v: 29, stops: [door(0, 3, 'carry'), at(398, 147, 1.8, 3, 'none'), at(500, 160, 1, 0, 'none')] },
    { who: M({ skin: S[0], hair: HR[2], shirt: '#4f8a5a', trim: '#8a5a2a', pants: '#33405a', hat: 'cap' }), v: 27, stops: [at(472, 165, 1.3, 0, 'sack'), door(3, 2.4, 'none'), at(110, 212, 2.2, 0, 'none')] },
    // shopping
    { who: M({ skin: S[4], hair: HR[1], shirt: '#2f8f9d', trim: '#fff4dc', robe: true, hat: 'scarf' }), v: 24, stops: [door(1, 4, 'basket'), at(376, 147, 3.5, 3, 'basket'), at(456, 147, 3, 3, 'basket'), at(152, 130, 2.6, 3, 'basket')], pose: 'basket' },
    { who: M({ skin: S[1], hair: HR[0], shirt: '#d46a8a', trim: '#7a4a86', robe: true, hat: 'wrap' }), v: 22, stops: [at(438, 147, 3.8, 3, 'basket'), at(58, 130, 3, 3, 'basket'), door(5, 4, 'basket')], pose: 'basket' },
    { who: M({ skin: S[3], hair: HR[3], shirt: '#fff4dc', trim: '#3a6fb0', robe: true, hat: 'wide', beard: true }), v: 17, stops: [at(230, 160, 3, 0), at(390, 147, 4, 3), at(520, 168, 5, 0), at(470, 144, 2, 3)] },
    // children, running, one after the other
    { who: M({ skin: S[4], hair: HR[4], shirt: '#e0a030', trim: '#c8433a', small: true }), v: 58, kid: true, stops: [at(70, 160, 0.4, 2), at(250, 152, 0.3, 1), at(150, 146, 0.8, 0), at(330, 160, 0.4, 2), at(480, 152, 0.6, 1), at(210, 150, 0.3, 1)] },
    { who: M({ skin: S[2], hair: HR[0], shirt: '#3a6fb0', trim: '#fff4dc', small: true, long: true }), v: 57, follow: 7 },
    // two friends taking a walk
    { who: M({ skin: S[1], hair: HR[0], shirt: '#7a4a86', trim: '#d46a8a', robe: true, long: true }), v: 19, stops: [at(560, 158, 3, 3), at(204, 152, 2.5, 0), at(500, 164, 4, 0), at(352, 160, 3, 3)] },
    { who: M({ skin: S[3], hair: HR[1], shirt: '#d9703a', trim: '#f3ead6', hat: 'straw' }), v: 19, follow: 9, side: true },
    // the rest
    { who: M({ skin: S[0], hair: HR[3], shirt: '#8a93a8', trim: '#5a3420', hat: 'bald', beard: true }), v: 14, stops: [at(300, 168, 6, 0), door(4, 5), at(224, 168, 5, 0)] },
    { who: M({ skin: S[2], hair: HR[1], shirt: '#c8433a', trim: '#fff4dc', pants: '#8a6a48', hat: 'straw' }), v: 26, stops: [at(540, 146, 2, 2), door(2, 3), at(118, 206, 3.4, 2), at(460, 146, 2.4, 3)] },
    { who: M({ skin: S[4], hair: HR[2], shirt: '#5a6a80', trim: '#4f8a5a', hat: 'cap' }), v: 30, stops: [door(5, 3, 'sack'), at(556, 142, 2, 2, 'sack'), at(100, 160, 1, 0, 'none'), door(0, 3)] },
  ];
  let folk = [];
  const LANE = [147, 166];
  const span = (a, b) => a + Math.random() * (b - a);
  function way(f, s) {                                   // out into the street, along it, and in to where they're going
    const [tx, ty] = s.at, out = [], lane = span(LANE[0], LANE[1]), sign = tx < f.x ? -1 : 1;
    if (f.y > 176) out.push({ x: f.x, y: 176 }, { x: 110, y: 172 });
    if (f.y < 132) out.push({ x: f.x, y: 134 });
    if (Math.abs(tx - f.x) > 26) out.push({ x: f.x + sign * 8, y: lane }, { x: tx - sign * 8, y: lane });
    if (ty > 176) out.push({ x: 110, y: 172 }, { x: tx, y: 184 });
    if (s.door) out.push({ x: tx, y: 134 });
    out.push({ x: tx, y: ty });
    return out;
  }
  function setOff(f) { const s = f.stops[f.i]; if (s.pose !== undefined) f.pose = s.pose; f.i = (f.i + 1) % f.stops.length; f.path = way(f, f.stops[f.i]); f.inside = false; }
  function enter() {
    start();
    folk = ROUNDS.map((r, k) => { const f = Object.assign({ k, x: 0, y: 0, dir: 0, step: 0, frame: 0, path: [], wait: 0, pose: r.pose || 'none', moving: false, inside: false, seen: 1 }, r); if (f.stops) { f.i = k % f.stops.length; [f.x, f.y] = f.stops[f.i].at; f.wait = Math.random() * 2; if (f.stops[f.i].door) f.inside = true; } return f; });
    for (const f of folk) if (f.follow !== undefined) { const l = folk[f.follow]; f.x = l.x - 14; f.y = l.y + 2; }
    for (let i = 0; i < 240; i++) stroll(0.1, true);     // they were at it long before you came
  }
  function stroll(dt, quiet) {
    for (const f of folk) {
      let to = null, v = f.v;
      if (f.follow !== undefined) {
        const l = folk[f.follow], gap = f.side ? 13 : 17;
        to = { x: l.x - (f.side ? (l.dir === 1 ? -5 : l.dir === 2 ? 5 : gap) : l.dir === 1 ? -gap : l.dir === 2 ? gap : 6), y: Math.max(138, l.y + (f.side ? (l.dir === 1 || l.dir === 2 ? -9 : 1) : 4)) };
        if (!Game.canStandAt(to.x, to.y)) to = { x: l.x, y: l.y + 1 };
        const d = Math.hypot(to.x - f.x, to.y - f.y);
        if (d < (f.moving ? 1.5 : 5)) { to = null; if (f.side) f.dir = l.moving ? l.dir : f.x < l.x ? 2 : 1; else f.dir = Game.dirToward(f.x, f.y, l.x, l.y); } else v = Math.min(f.v * 1.35, 12 + d * 2.4);
      } else if (f.wait > 0) {
        f.wait -= dt; f.moving = false; f.frame = 0;
        if (f.wait <= 0) setOff(f);
        continue;
      } else to = f.path[0];
      if (!to) { f.moving = false; f.frame = 0; continue; }
      let dx = to.x - f.x, dy = to.y - f.y; const d = Math.hypot(dx, dy) || 1;
      dx /= d; dy /= d;
      // round you, round the talkers, round each other
      let px = 0, py = 0;
      const shy = (o, r, k) => { const ax = f.x - o.x, ay = (f.y - o.y) * 1.3, q = Math.hypot(ax, ay); if (q > r || (ax * dx + ay * dy) > 3) return; const w = k * (1 - q / r), side = ay * dx - ax * dy; const s = side > 0.5 || (side >= -0.5 && f.k % 2) ? w : -w; px -= dy * s; py += dx * s; };      // always to the side, so nobody is ever held up
      if (d > 9 && f.y > 136 && f.y < 176) { if (!quiet) shy(Game.p, 20, 1.7); for (const p of PAIRS) { shy(p.a, 15, 1.4); shy(p.b, 15, 1.4); } for (const o of folk) if (o !== f && !o.inside && folk[f.follow] !== o && folk[o.follow] !== f) shy(o, 13, 1); }
      let nx = f.x + (dx + px) * v * dt, ny = f.y + (dy + py) * v * dt;
      if (py || px) { ny = Math.max(Math.min(138, to.y), Math.min(Math.max(175, to.y), ny)); if (!Game.canStandAt(nx, ny)) { nx = f.x + dx * v * dt; ny = f.y + dy * v * dt; } }
      if (d <= v * dt + 0.6) {
        f.x = to.x; f.y = to.y;
        if (f.path) { f.path.shift(); if (!f.path.length && f.stops) { const s = f.stops[f.i]; f.wait = s.wait * span(0.8, 1.3); if (s.dir !== undefined) f.dir = s.dir; f.inside = !!s.door; f.moving = false; f.frame = 0; } }
        continue;
      }
      const mx = nx - f.x, my = ny - f.y; f.x = nx; f.y = ny; f.moving = true; f.step += dt * (3 + v * 0.085); f.frame = Math.floor(f.step) % 4;
      const nd = Math.abs(mx) > Math.abs(my) * 0.8 ? (mx < 0 ? 1 : 2) : my < 0 ? 3 : 0;
      if (nd !== f.dir) { f.turn = (f.turn || 0) + dt; if (f.turn > 0.08 || !f.turn) { f.dir = nd; f.turn = 0; } } else f.turn = 0;
    }
  }

  function update(dt, locked) {
    clock += dt;
    if (!locked) talk(dt); else { near = reply = null; }
    stroll(dt);
  }
  const nearness = () => { let n = 0; for (const f of folk) if (!f.inside) n += Math.max(0, 1 - Math.hypot(f.x - Game.p.x, f.y - Game.p.y) / 120); return Math.min(1, n / 4); };

  // ---- drawing ----
  // while someone answers you they look at you, wherever you go; -1: they aren't. A corner doesn't make them flicker
  function facing(o) {
    if (!reply || reply.o !== o) return -1;
    const dx = Game.p.x - o.x, dy = Game.p.y - o.y, side = Math.abs(dx), up = Math.abs(dy), was = reply.dir;
    if (was === undefined || Math.abs(side - up) > 2) reply.dir = Game.dirToward(o.x, o.y, Game.p.x, Game.p.y);
    return reply.dir;
  }
  function things(t) {
    const out = [], now = speaking();
    for (const [i, p] of PAIRS.entries()) for (const k of ['a', 'b']) {
      const o = p[k], turn = Math.floor(clock * 0.42 + i * 0.7) % 2 ? 'b' : 'a';                    // too far off to hear, you can still see whose turn it is
      const on = now && (now.o === p.a || now.o === p.b) ? now.o === o && now.t < now.dur - (now.cut ? 0 : 0.6) : turn === k, busy = o.rod || o.broom || o.spear;
      const f = on && now && now.n === SIGN && now.t < 0.9 ? 1 : on && !busy ? (Math.floor(clock * 3.2 + i) % 3 === 0 ? 1 : 0) : 0, up = on && Math.floor(clock * 5 + i) % 2 ? 1 : 0;
      const you = facing(o), dir = you < 0 ? o.dir : you;
      out.push({ x: o.x, y: o.y, draw(g, x, y) {
        const big = o.rod && now && now.n === 411, stood = big || (o.rod && (dir === 1 || dir === 3));       // "this big", or looking away from the water: the rod stands by itself meanwhile
        const sway = o.broom && you < 0 ? Math.round(Math.sin(clock * 3.4) * 3) : 0;
        Folk.draw(g, o.who, x, y - (busy ? up : 0), dir, f, big ? 'wide' : stood ? 'none' : busy ? 'hold' : o.pose || 'talk');
        const R = (a, b, w, h, c) => { g.fillStyle = c; g.fillRect(x + a, y + b, w, h); };
        if (o.broom && you >= 0) { const s = dir === 1 ? -9 : 7; R(s - 1, -19, 3, 18, Folk.INK); R(s, -18, 1, 17, '#c08848'); R(s - 3, -2, 8, 4, Folk.INK); R(s - 2, -1, 6, 2, '#e8c56e'); }      // held still at his side
        else if (o.broom) { for (let q = 0; q < 17; q++) { const a = 5 + Math.round((sway + 4) * q / 17); R(a - 1, -17 + q, 3, 1, Folk.INK); } for (let q = 0; q < 17; q++) R(5 + Math.round((sway + 4) * q / 17), -17 + q, 1, 1, '#c08848'); R(5 + sway, -1, 8, 4, Folk.INK); R(6 + sway, 0, 6, 2, '#e8c56e'); }
        if (o.spear) { const s = dir === 2 ? 6 : -8; R(s, -27, 3, 28, Folk.INK); R(s + 1, -22, 1, 22, '#8a5a30'); R(s + 1, -26, 1, 4, '#c8d0e0'); }
        if (o.rod) { R(-19, -7, 9, 9, Folk.INK); R(-18, -6, 7, 3, '#3a2a30'); R(-18, -3, 7, 4, '#8a93a8'); R(-18, -3, 2, 4, '#c8d0e0'); R(-18, -7, 7, 1, '#c8d0e0'); if (stood) g.translate(8, 6); for (let q = 0; q < 12; q++) { R(5 + q, -8 - q, 2, 2, Folk.INK); } for (let q = 0; q < 12; q++) R(5 + q, -8 - q, 1, 1, '#b07a3e'); const b = Math.round(Math.sin(clock * 2)); g.fillStyle = 'rgba(255,250,235,0.85)'; g.fillRect(x + 17, y - 19, 0.5, 44 + b); R(16, 25 + b, 3, 3, '#c8433a'); R(16, 25 + b, 3, 1, '#ffffff'); R(14, 28, 7, 1, 'rgba(232,246,255,0.8)'); if (stood) g.translate(-8, -6); }
      } });
    }
    const open = new Set();
    for (const f of folk) {
      if (f.y < 128) for (const [i, d] of Port.DOORS.entries()) if (Math.abs(d.x - f.x) < 3 && !(f.inside && f.wait > 0.4)) open.add(i);
      if (f.inside) continue;
      out.push({ x: f.x, y: f.y, draw(g, x, y) { if (f.y < 125) g.globalAlpha = Math.max(0, Math.min(1, (f.y - 119) / 6)); Folk.draw(g, f.who, x, y, f.dir, f.frame, f.pose); g.globalAlpha = 1; } });
    }
    for (const i of open) out.push({ x: Port.DOORS[i].x, y: 118.2, draw(g, x, y) { g.fillStyle = '#2a1216'; g.fillRect(x - 6, y - 20, 12, 20); g.fillStyle = Port.DOORS[i].paint; g.fillRect(x - 6, y - 20, 2, 20); g.fillRect(x + 4, y - 20, 2, 20); } });
    return out;
  }

  // ---- the bubble ----
  const Z = 0.75, CW = 6 * Z;
  function wrap(text) {
    const max = text.length > 80 ? 33 : text.length > 40 ? 28 : 24, out = [''];
    for (const w of text.split(' ')) { const l = out.length - 1, s = (out[l] + ' ' + w).trim(); if (s.length > max && out[l]) out.push(w); else out[l] = s; }
    return out;
  }
  let box = null;                                        // where it is now: { x, y, w, h, below, key }. It keeps its side as long as that works
  const hits = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  function place(s, cx, cy) {
    const lines = s.lines || (s.lines = wrap(s.text)), tag = s.name ? PixelFont.measure(s.name, 1) + 10 : 0, up0 = tag ? 10 : 0, w = Math.max(tag + 10, Math.max(...lines.map((l) => l.length)) * CW + 9), h = lines.length * 8 + 6, o = s.o, sx = Math.round(o.x) - cx, sy = Math.round(o.y) - cy, p = Game.p;
    const you = { x: Math.round(p.x) - cx - 8, y: Math.round(p.y) - cy - 19, w: 16, h: 21 }, pair = PAIRS.find((q) => q.a === o || q.b === o), heads = [pair.a, pair.b].map((q) => ({ x: q.x - cx - 6, y: q.y - cy - 18, w: 12, h: 18 })), button = { x: 0, y: 0, w: 22, h: 20 }, ferry = { x: 148 - cx, y: 181 - cy, w: 90, h: 48 }, names = pair.n === 431 ? [383, 448].map((x) => ({ x: x - 14 - cx, y: 95 - cy, w: 28, h: 15 })) : [];
    const spots = [];
    for (const [below, up] of [[false, 0], [false, 24], [true, 0]]) for (const dx of [0, -34, 34, -62, 62]) {
      const x = Math.max(3, Math.min(317 - w, sx - w / 2 + dx)), y = below ? sy + (o.foot || 0) + 21 + up0 : sy - (o.top || 20) - 7 - h - up, r = { x: Math.round(x), y: Math.round(Math.max(3 + up0, Math.min(177 - h, y))), w, h, below }, all = { x: r.x, y: r.y - up0, w, h: h + up0 };
      const reach = Math.abs(Math.max(r.x + 5, Math.min(r.x + w - 5, sx)) - sx);
      r.bad = hits(all, you) * 3 + hits(all, button) * 4 + hits(all, ferry) * 0.5 + heads.reduce((n, q) => n + hits(all, q) * 2, 0) + names.reduce((n, q) => n + hits(r, q) * 0.6, 0) + Math.abs(r.y - y) * 3 + (below ? (pair.n === 401 ? 90 : 14) : 0) + (up ? 12 + hits({ x: sx - 2, y: sy - (o.top || 20) - 7 - up, w: 5, h: up }, you) : 0) + Math.abs(dx) * 0.3 + reach * 6 + (box && box.o === o && box.below === below && box.up === up && box.dx === dx ? -26 : 0);
      r.dx = dx; r.up = up; r.o = o; spots.push(r);
    }
    box = spots.sort((a, b) => a.bad - b.bad)[0];
    return { box, lines, sx, sy };
  }
  function draw(g, t, cx, cy) {
    const s = speaking(), q = Cutscene.isActive() ? null : target();
    let r = null;
    if (s) {
      const P = place(s, cx, cy), b = r = P.box, ink = Folk.INK, to = s.o === (reply && reply.o) ? '#fff0b8' : '#fffaf0';
      const pop = s.t < 0.08 ? 1 : 0; g.globalAlpha = s.cut ? 1 : Math.min(1, (s.dur - s.t) / 0.15 + 0.01);
      g.fillStyle = ink; g.fillRect(b.x + 1, b.y + pop, b.w - 2, b.h); g.fillRect(b.x, b.y + 1 + pop, b.w, b.h - 2);
      g.fillStyle = to; g.fillRect(b.x + 1, b.y + 1 + pop, b.w - 2, b.h - 2);
      const tx = Math.round(Math.max(b.x + 5, Math.min(b.x + b.w - 6, P.sx)));                         // the tail
      const L = 4 + b.up; for (let i = 0; i < L; i++) { const y = b.below ? b.y - i : b.y + b.h - 1 + i, w = Math.round(3 * (1 - i / L)); g.fillStyle = ink; g.fillRect(tx - w - 1, y, w * 2 + 3, 1); g.fillStyle = to; g.fillRect(tx - w, y, w * 2 + 1, 1); }
      g.fillStyle = ink; g.fillRect(tx, b.below ? b.y - L : b.y + b.h + L - 1, 1, 1);
      if (s.name) {                                      // who's talking to you, the way the dialogue box shows it; on the other side if the tail is there
        const w = PixelFont.measure(s.name, 1) + 10, x = b.below && tx < b.x + w + 8 ? b.x + b.w - w - 4 : b.x + 4;
        tag = { x, y: b.y - 10, w, h: 11 }; UI.frame(g, x, b.y - 10, w, 11); PixelFont.draw(g, s.name, x + 5, b.y - 7, { color: '#ffd23f' });
      }
      let n = Math.floor(s.t * (s.rate || TYPE));
      P.lines.forEach((l, i) => { PixelFont.draw(g, l.slice(0, Math.max(0, n)), b.x + 5, b.y + 4 + i * 8 + pop, { color: ink, scale: Z }); n -= l.length + 1; });
      if (NUMBERS && String(s.n) !== s.text) PixelFont.draw(g, String(s.n), b.x + b.w - 2, b.y - 5, { align: 'right', color: '#ffffff', outline: ink, scale: 0.5 });
      g.globalAlpha = 1;
    }
    if (!s || !s.name) tag = null;
    badge = null;
    if (q && (q.o !== heard || more) && !Game.busyPrompt()) {      // a small E at their feet, over the one person who'd answer
      const x = Math.round(q.o.x) - cx, y = Math.round(q.o.y) - cy + (q.o.foot || 0) - (q.o.foot ? 10 : -4) + (Math.floor(t * 3) % 2), k = { x: x - 5, y: Math.min(168, y), w: 11, h: 11 };
      if (!r || !(hits(r, k) || (tag && hits(tag, k)))) { badge = k; g.fillStyle = '#0a0e26'; g.fillRect(k.x, k.y + 1, 11, 9); g.fillRect(k.x + 1, k.y, 9, 11); g.fillStyle = '#ffffff'; g.fillRect(k.x + 1, k.y + 1, 9, 8); g.fillStyle = '#b8c0d8'; g.fillRect(k.x + 1, k.y + 8, 9, 1); PixelFont.draw(g, 'E', k.x + 3, k.y + 1, { color: '#0a0e26' }); }
    }
  }
  let badge = null, tag = null;

  return { enter, update, things, draw, press, nearness, target, sign, _test: { PAIRS, facing, folk: () => folk, speaking, box: () => box, badge: () => badge, tag: () => tag, split, wrap, near: () => near, stroll } };
})();
