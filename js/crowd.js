// Crowd: everybody at the dock. Five pairs who are busy talking to each other, and passers-by who are busy with everything else.
//  - Nobody waits for you: they chat away in small bubbles with nothing to read in them. Press E next to either one and you hear
//    the conversation from its first line, in the dialogue box like any other (cutscene.js, dialogue.js). The words are in portlines.js.
//  - After that, E on one of them gets a line for you: they turn and face you for it. Walk away and you can hear it all again.
//  - The pair by the ferry is heard once and for all: then the captain wants something from you, and the arrow points at him until he has asked.
//  - The passers-by answer E too: they stop, look at you, say their line and go on.
//  - Nobody is in the way: you can walk through people, and the ones walking go round you.
const Crowd = (() => {
  const REACH = 23, BESIDE = 15, LEAVE = 76;                        // where E works, what counts as right beside you, and how far off you've left them
  const FERRY = 401, CUT = [423, 473], SIGN = 434, STALLS = 431, POTS = 465, FALL = 0.95;              // the pair by the ferry, the lines that get cut off, the one that puts up a board, the pair at the stalls, your thought about them, and how long the board takes to fall
  const M = Folk.make, S = Folk.SKIN, HR = Folk.HAIR;

  // ---- the pairs, from the boat to the gate. n: their first number. top: how far up the bubble hangs; foot: where the E goes ----
  const PAIRS = [
    { n: 401, a: { x: 178, y: 171, dir: 2, who: M({ skin: S[0], hair: HR[3], shirt: '#274a78', trim: '#ffd23f', pants: '#33405a', hat: 'captain', beard: true, big: true }) },
      b: { x: 201, y: 171, dir: 1, who: M({ skin: S[4], hair: HR[4], shirt: '#d46a8a', trim: '#fff4dc', pants: '#e8c56e', hat: 'straw' }) } },
    { n: 411, a: { x: 266, y: 177, dir: 0, rod: true, who: M({ skin: S[2], hair: HR[0], shirt: '#e0a030', trim: '#8a5a2a', pants: '#5a3a28', hat: 'wide' }) },
      b: { x: 241, y: 174, dir: 2, who: M({ skin: S[3], hair: HR[0], shirt: '#2f8f9d', trim: '#fff4dc', pants: '#33405a', hat: 'cap' }) } },
    { n: 421, a: { x: 306, y: 141, dir: 2, broom: true, who: M({ skin: S[1], hair: HR[3], shirt: '#7a4a86', trim: '#e0a030', pants: '#4a4658', apron: true, hat: 'cap', beard: true }) },
      b: { x: 330, y: 138, dir: 1, who: M({ skin: S[0], hair: HR[1], shirt: '#4f8a5a', trim: '#f3ead6', hat: 'none', beard: true }) } },
    { n: 431, a: { x: 388, y: 129, dir: 2, top: 36, foot: 16, who: M({ skin: S[3], hair: HR[0], shirt: '#fff4dc', trim: '#c8433a', apron: true, hat: 'wrap', big: true, beard: true }) },
      b: { x: 443, y: 129, dir: 1, top: 36, foot: 16, who: M({ skin: S[4], hair: HR[4], shirt: '#3a6fb0', trim: '#ffd23f', apron: true, hat: 'none' }) } },
    { n: 441, a: { x: 604, y: 129, dir: 1, spear: true, who: M({ skin: S[1], hair: HR[0], shirt: '#c8433a', trim: '#ffd23f', pants: '#4a4658', hat: 'guard', big: true, spear: true }) },
      b: { x: 578, y: 132, dir: 2, who: M({ skin: S[2], hair: HR[1], shirt: '#5a6a80', trim: '#e0a030', pants: '#5a3a28', hat: 'none', sack: true }), pose: 'sack' } },
  ];
  let talking = null, clock = 0;                         // talking: { pair, o, n, t, you } while the dialogue box is theirs. you: they're answering you, not each other
  let held = [];                                         // the passers-by who stopped because you're talking to them
  function start() { talking = null; held = []; clock = 0; for (const p of PAIRS) { p.done = p.again = false; p.sign = null; } }
  const dist = (o) => Math.hypot(o.x - Game.p.x, (o.y - Game.p.y) * 1.15);
  const far = (p) => Math.min(dist(p.a), dist(p.b));
  const person = (key) => { const n = +key.slice(0, 3); return key[3] === 'f' ? ROUNDS.find((r) => r.says[0] === n).who : PAIRS.find((p) => p.n === n)[key[3]].who; };        // for the portrait: '401a' is the first person of 401, '461f' a passer-by
  // the ferry pair: 1 once you have heard them, 2 once the captain has asked you. caller: who the arrow points at
  const asked = () => Game.progress.seen.ferry || 0, hear = (v) => { Game.progress.seen.ferry = Math.max(asked(), v); };
  const heard = (p) => (p.n === FERRY ? asked() > 0 : p.done);
  const caller = () => (asked() === 1 ? PAIRS[0].a : null);
  // who E would get an answer from: the nearest of the ten who are busy talking, then the nearest passer-by. Behind a stall, it is the counter that counts.
  // A passer-by comes first only when you stand right beside them and look at them, and not at the one who's talking
  function target() {
    const c = caller(); if (c && dist(c) < REACH) return { pair: PAIRS[0], k: 'a', o: c };        // while the arrow is on him he comes first
    let best = null, bd = 99, by = null, fd = REACH;
    for (const p of PAIRS) for (const k of ['a', 'b']) { const o = p[k]; if (dist(o) - (o.foot ? 4 : 0) >= REACH) continue; const d = o.foot ? dist({ x: o.x, y: o.y + 14 }) : dist(o); if (d < bd) { bd = d; best = { pair: p, k, o: p[k] }; } }
    const look = (o) => Game.dirToward(Game.p.x, Game.p.y, o.x, o.y) === Game.p.dir;
    for (const f of folk) { if (f.inside || f.y < 126) continue; const d = dist(f); if (d < fd && (!best || (d < BESIDE && look(f)))) { fd = d; by = { o: f }; } }
    return by && !(best && look(best.o)) ? by : best;
  }
  function press() {
    const q = target(); if (!q) return false;
    Cutscene.play(!q.pair ? chat(q) : q.pair.n === FERRY && q.k === 'a' && asked() === 1 ? request(q) : heard(q.pair) ? answer(q) : conversation(q));
    return true;
  }
  // one line in the dialogue box. A face can change on the way, and the ones in CUT don't wait for you: the next one talks over them
  const say = (D, p, k, n, you, dir) => speak(D, p.n + k, PORT_NAMES[p.n][k === 'a' ? 0 : 1], n, { pair: p, o: p[k], n, t: 0, you, dir });
  function speak(D, id, name, n, now) {
    const L = PORT_LINES[n], parts = [], cut = CUT.includes(n);
    for (let i = 0; i < L.length; i += 2) parts.push({ face: id + ':' + L[i], text: L[i + 1] });
    talking = now;
    if (!cut && parts.length === 1) return D.say(n, name, parts[0].face, parts[0].text);
    const text = parts.map((q) => q.text).join(' '); let i = 0, end = Dialogue.plain(parts[0].text).length, quiet = 0;
    return {
      init() { Dialogue.say({ n, who: name, face: parts[0].face, text, passive: cut, speed: cut ? 17 : 0 }); },
      update(dt) {
        while (i < parts.length - 1 && Dialogue.shown() > end) { i++; end += 1 + Dialogue.plain(parts[i].text).length; Dialogue.speaker(name, parts[i].face); now.part = i; }
        if (cut && !Dialogue.typing()) quiet += dt;
        return Dialogue.consumed() || quiet > 0.3;
      },
    };
  }
  // your own thought: the box goes away and it's in the bar at the top, like your other thoughts (bag.js)
  function* thought(D, n) {
    yield D.hide();
    Game.tiltView(0); D.setHints(0);
    yield D.overlay(Bag.drawMind);
    yield Bag.wonder(n, PORT_LINES[n]);
    yield D.overlay(null); D.setHints(1);
  }
  // the view moves down until both of them stand clear of the box. By the ferry it goes on until the whole ferry does too
  function settle(q) {
    const p = q.pair, low = p ? Math.max(p.a.y, p.b.y) + (q.o.foot ? 9 : 0) : Math.max(q.o.y, Game.p.y);
    if (p && p.n === FERRY) Game.lookDown(Port.FERRY.y + 4 - 101);
    else Game.tiltView(Math.max(0, low - 94 - (Game.p.y - 90 + World.lift)));
    Game.p.dir = Game.dirToward(Game.p.x, Game.p.y, q.o.x, q.o.y);
  }
  const over = () => { talking = null; Bag.forget(); held = []; Game.tiltView(0); Game.lookDown(null); };
  // the two of them, back and forth until it's over
  function conversation(q) {
    const p = q.pair;
    return {
      finalState() { p.done = true; if (p.n === FERRY) hear(1); over(); },
      run: function* (D) {
        settle(q);
        for (let i = 0; i < 4; i++) if (PORT_LINES[p.n + i]) yield say(D, p, i % 2 ? 'b' : 'a', p.n + i, false);
        yield D.hide();
      },
    };
  }
  // after that, each of them has something to say to you
  function answer(q) {
    const p = q.pair, last = p.n + 6, n = q.k === 'a' ? p.n + (p.n === FERRY ? 9 : 4) : p.again && PORT_LINES[last] ? last : p.n + 5;
    if (q.k === 'b') p.again = n !== last;
    return { finalState: over, run: function* (D) { settle(q); yield say(D, p, q.k, n, true); yield D.hide(); } };
  }
  // the captain, once you know what it is about: the two of them in short, then he turns round to you and asks
  function request(q) {
    const p = q.pair, o = p.a;
    return {
      finalState() { hear(2); over(); },
      run: function* (D) {
        settle(q);
        yield say(D, p, 'b', p.n + 7, false);
        yield say(D, p, 'a', p.n + 8, false);
        yield D.hide();
        const to = Game.dirToward(o.x, o.y, Game.p.x, Game.p.y), you = { pair: p, o, n: 0, t: 0, you: true, dir: o.dir };
        talking = you; yield D.wait(0.4);
        you.dir = 0; yield D.wait(0.14);                       // by way of the front. If you stand on the tourist's side, that is as far as he turns
        you.dir = to === o.dir ? 0 : to; yield D.wait(0.5);
        yield say(D, p, 'a', p.n + 9, true, you.dir);
        yield D.hide();
      },
    };
  }
  // a passer-by stops for you, says it, and goes on. The two friends are one conversation, whichever you ask, and so are the two children.
  // The thought about the pots only comes to you once you've heard what goes on at the stalls
  function chat(q) {
    const lead = q.o.follow !== undefined ? folk[q.o.follow] : q.o, all = [lead, ...folk.filter((f) => folk[f.follow] === lead)];
    held = lead.kid ? all : [q.o, ...(q.o === lead ? [] : [lead])];
    return {
      finalState: over,
      run: function* (D) {
        settle(q);
        for (const f of all) for (const n of f.says) {
          if (n === POTS) { if (Game.progress.seen.stalls) yield* thought(D, n); continue; }
          yield speak(D, f.says[0] + 'f', PORT_NAMES[f.says[0]][0], n, { o: f, n, t: 0, part: 0, you: true, both: lead.kid && all });
        }
        yield D.hide();
      },
    };
  }
  // Jake's own name board goes up on his last line and comes off once you've left (port.js draws it)
  function signs(dt) {
    if (talking && talking.n === SIGN && talking.t > 0.45 && !talking.pair.sign) { talking.pair.sign = { t: 0 }; Sound.knock(); }
    for (const p of PAIRS) {
      if (!talking && far(p) > LEAVE) { p.done = p.again = false; if (p.sign && p.sign.fall === undefined) { p.sign.fall = 0; Sound.knock(); } }      // you can hear them out again
      const s = p.sign; if (!s) continue; s.t += dt;
      if (s.fall !== undefined && (s.fall += dt) > FALL) p.sign = null;
    }
  }
  const sign = () => PAIRS.find((p) => p.n === 431).sign;
  // while nobody listens they go on anyway, too far off to make out: whose turn it is, and what it looks like
  function chatter(p, i) {
    if (talking && talking.pair === p) return null;
    const u = clock / 2.3 + i * 0.37, turn = Math.floor(u), t = (u - turn) * 2.3;
    return { k: turn % 2 ? 'b' : 'a', t, on: t < 1.85 };
  }

  // ---- the passers-by. Each has a round of errands: go somewhere, stand there a while looking at something, go on ----
  // at: [x, y]; wait: seconds; dir: where they look; door: which house they go into; pose: how they walk on from here. says: their lines, one after the other
  const D = Port.DOORS.map((d) => d.x);
  const door = (i, wait, pose) => ({ at: [D[i], 119], door: true, wait, pose });
  const at = (x, y, wait, dir, pose) => ({ at: [x, y], wait, dir, pose });
  const ROUNDS = [
    // porters: crates from the quay into the houses, and back for the next one
    { says: [461], who: M({ skin: S[2], hair: HR[0], shirt: '#f3ead6', trim: '#c8433a', pants: '#5a3a28', hat: 'none' }), v: 34, stops: [at(50, 168, 1.2, 1, 'carry'), door(2, 2.5, 'none')] },
    { says: [462, 463], who: M({ skin: S[1], hair: HR[1], shirt: '#c8433a', trim: '#5a6a80', hat: 'none', load: '#d9a060', big: true }), v: 31, stops: [at(306, 166, 1.4, 0), at(432, 146, 1.6, 3), at(406, 171, 1.2, 1), door(4, 3)], pose: 'carry' },
    { says: [464, 465], who: M({ skin: S[3], hair: HR[0], shirt: '#5a6a80', trim: '#e0a030', hat: 'none', load: '#c8604a', jar: true }), v: 29, stops: [at(508, 168, 1.4, 0, 'carry'), at(398, 147, 1.8, 3, 'carry'), at(452, 147, 1.8, 3, 'none')] },
    { says: [466], who: M({ skin: S[0], hair: HR[2], shirt: '#4f8a5a', trim: '#8a5a2a', pants: '#33405a', hat: 'cap', sack: true }), v: 27, busy: true, stops: [at(472, 165, 1.3, 0, 'sack'), door(3, 2.4, 'none'), at(110, 212, 2.2, 0, 'sack')] },
    // shopping
    { says: [468], who: M({ skin: S[4], hair: HR[1], shirt: '#2f8f9d', trim: '#fff4dc', robe: true, hat: 'scarf', fem: true }), v: 24, stops: [at(409, 147, 3.5, 1), at(421, 147, 3.5, 2)], pose: 'basket' },
    { says: [469], who: M({ skin: S[1], hair: HR[0], shirt: '#d46a8a', trim: '#7a4a86', robe: true, hat: 'wrap', fem: true }), v: 22, stops: [at(468, 147, 9, 1), at(482, 152, 3, 1)], pose: 'basket' },
    { says: [470], who: M({ skin: S[3], hair: HR[3], shirt: '#fff4dc', trim: '#3a6fb0', robe: true, hat: 'wide', beard: true }), v: 17, stops: [at(230, 160, 3, 0), at(390, 147, 4, 3), at(520, 168, 5, 0), at(470, 144, 2, 3)] },
    // children, running, one right behind the other: the first never gets away
    { says: [471], who: M({ skin: S[4], hair: HR[4], shirt: '#e0a030', trim: '#c8433a', small: true }), v: 58, kid: true, stops: [at(70, 160, 0.4, 2), at(250, 152, 0.3, 1), at(150, 146, 0.8, 0), at(330, 160, 0.4, 2), at(480, 152, 0.6, 1), at(210, 150, 0.3, 1)] },
    { says: [472], who: M({ skin: S[2], hair: HR[0], shirt: '#3a6fb0', trim: '#fff4dc', small: true, long: true }), v: 57, follow: 7 },
    // two friends taking a walk
    { says: [473], who: M({ skin: S[1], hair: HR[0], shirt: '#7a4a86', trim: '#d46a8a', robe: true, long: true, fem: true }), v: 19, stops: [at(560, 158, 3, 3), at(204, 152, 2.5, 0), at(500, 164, 4, 0), at(352, 160, 3, 3)] },
    { says: [474], who: M({ skin: S[3], hair: HR[1], shirt: '#d9703a', trim: '#f3ead6', hat: 'straw', fem: true }), v: 19, follow: 9, side: true },
    // the rest
    { says: [475], who: M({ skin: S[0], hair: HR[3], shirt: '#8a93a8', trim: '#5a3420', hat: 'bald', beard: true }), v: 14, stops: [at(222, 166, 6, 0), at(156, 168, 6, 0)] },
    { says: [476], who: M({ skin: S[2], hair: HR[1], shirt: '#c8433a', trim: '#fff4dc', pants: '#8a6a48', hat: 'straw' }), v: 26, stops: [at(540, 146, 2, 2), door(2, 3), at(118, 206, 3.4, 2), at(460, 146, 2.4, 3)] },
    { says: [467], who: M({ skin: S[4], hair: HR[2], shirt: '#5a6a80', trim: '#4f8a5a', hat: 'cap', sack: true }), v: 30, stops: [at(554, 146, 8, 2), at(534, 158, 3, 2)], pose: 'sack' },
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
      if (held.includes(f)) { f.moving = false; f.frame = 0; if (f.busy) { f.step += dt * 5.3; f.frame = Math.floor(f.step) % 4; } continue; }
      let to = null, v = f.v;
      if (f.follow !== undefined) {
        const l = folk[f.follow], gap = f.side ? 13 : 15;
        to = { x: l.x - (f.side ? (l.dir === 1 ? -5 : l.dir === 2 ? 5 : gap) : l.dir === 1 ? -gap : l.dir === 2 ? gap : 6), y: Math.max(138, l.y + (f.side ? (l.dir === 1 || l.dir === 2 ? -9 : 1) : 4)) };
        if (!Game.canStandAt(to.x, to.y)) to = { x: l.x, y: l.y + 1 };
        const d = Math.hypot(to.x - f.x, to.y - f.y);
        if (d < (f.moving ? 1.5 : 5)) { to = null; if (f.side) f.dir = l.moving ? l.dir : f.x < l.x ? 2 : 1; else f.dir = Game.dirToward(f.x, f.y, l.x, l.y); } else v = Math.min(f.v * 1.35, 12 + d * (l.kid ? 6 : 2.4));
      } else if (f.wait > 0) {
        f.wait -= dt; f.moving = false; f.frame = 0;
        if (f.wait <= 0) setOff(f);
        continue;
      } else { to = f.path[0]; if (f.kid) for (const o of folk) if (folk[o.follow] === f) v *= Math.max(0.35, Math.min(1, 2.2 - Math.hypot(o.x - f.x, o.y - f.y) / 22)); }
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
    if (talking) { talking.t += dt; if (talking.pair && talking.pair.n === STALLS && Dialogue.shown() >= 1) Game.progress.seen.stalls = true; if (!locked) over(); }
    signs(dt);
    stroll(dt);
  }
  const nearness = () => { let n = 0; for (const f of folk) if (!f.inside) n += Math.max(0, 1 - Math.hypot(f.x - Game.p.x, f.y - Game.p.y) / 120); return Math.min(1, n / 4); };

  // ---- drawing ----
  // while someone answers you they look at you; -1: they aren't
  const facing = (o) => (talking && talking.you && (talking.o === o || (talking.both && talking.both.includes(o))) ? talking.dir !== undefined ? talking.dir : Game.dirToward(o.x, o.y, Game.p.x, Game.p.y) : -1);
  function things(t) {
    const out = [], now = talking;
    for (const [i, p] of PAIRS.entries()) for (const k of ['a', 'b']) {
      const o = p[k], c = chatter(p, i);
      const on = c ? c.on && c.k === k : now.o === o && Dialogue.typing(), busy = o.rod || o.broom || o.spear;
      const f = on && now && now.n === SIGN && now.t < 0.9 ? 1 : on && !busy ? (Math.floor(clock * 3.2 + i) % 3 === 0 ? 1 : 0) : 0, up = on && Math.floor(clock * 5 + i) % 2 ? 1 : 0;
      const you = facing(o), dir = you < 0 ? o.dir : you;
      out.push({ x: o.x, y: o.y, draw(g, x, y) {
        const big = o.rod && now && now.n === 411, stood = big || (o.rod && (dir === 1 || dir === 3));       // "this big", or looking away from the water: the rod stands by itself meanwhile
        const sway = o.broom && you < 0 ? Math.round(Math.sin(clock * 3.4) * 3) : 0;
        Folk.draw(g, o.who, x, y - (busy ? up : 0), dir, f, big ? 'wide' : stood ? 'none' : busy ? 'hold' : o.pose || 'talk', Fx.blink(i * 2 + (k === 'a' ? 0 : 1), clock));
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
      const you = !f.busy && !f.moving ? facing(f) : -1, dir = you < 0 ? f.dir : you, shake = talking && talking.o === f && talking.n === 462 && talking.part ? Math.floor(clock * 22) % 2 : 0;      // 462: it is heavy
      out.push({ x: f.x, y: f.y, draw(g, x, y) { if (f.y < 125) g.globalAlpha = Math.max(0, Math.min(1, (f.y - 119) / 6)); Folk.draw(g, f.who, x + shake, y, dir, f.frame, f.pose, Fx.blink(f.k + 20, clock)); g.globalAlpha = 1; } });
    }
    for (const i of open) out.push({ x: Port.DOORS[i].x, y: 118.2, draw(g, x, y) { g.fillStyle = '#2a1216'; g.fillRect(x - 6, y - 20, 12, 20); g.fillStyle = Port.DOORS[i].paint; g.fillRect(x - 6, y - 20, 2, 20); g.fillRect(x + 4, y - 20, 2, 20); } });
    return out;
  }

  // ---- over their heads: small bubbles with no words in them, and the E ----
  const hits = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  function draw(g, t, cx, cy) {
    const px = Math.round(Game.p.x) - cx, py = Math.round(Game.p.y) - cy, you = { x: px - 6, y: py - 17, w: 12, h: 17 }, ink = Folk.INK;
    PAIRS.forEach((p, i) => {
      const c = chatter(p, i); if (!c || !c.on || p[c.k] === caller()) return;
      const o = p[c.k], x = o.x - cx, y = o.y - cy - (o.top || 20) - 13 + (c.t < 0.08 ? 1 : 0), b = { x: x - 9, y, w: 18, h: 10 };
      if (x < -12 || x > 332 || hits(b, you) || hits(b, { x: 0, y: 0, w: 44, h: 20 })) return;
      const R = (a, d, w, h, k) => { g.fillStyle = k; g.fillRect(x + a, y + d, w, h); };
      R(-8, 0, 16, 10, ink); R(-9, 1, 18, 8, ink); R(-2, 10, 4, 1, ink); R(-1, 11, 2, 1, ink); R(-8, 1, 16, 8, '#fffaf0'); R(-1, 9, 2, 2, '#fffaf0');
      for (let q = 0; q < Math.min(3, 1 + Math.floor(c.t * 4)); q++) R(-5 + q * 4, 5, 2, 2, ink);      // three dots, one after the other
    });
    badge = null;
    const q = Cutscene.isActive() ? null : target();
    if (q && !Game.busyPrompt()) {                       // a small E at their feet, for the one person who'd answer
      const x = Math.round(q.o.x) - cx, y = Math.round(q.o.y) - cy + (q.o.foot || 0) - (q.o.foot ? 10 : -4) + (Math.floor(t * 3) % 2), k = badge = { x: x - 5, y: Math.min(168, y), w: 11, h: 11 };
      g.fillStyle = '#0a0e26'; g.fillRect(k.x, k.y + 1, 11, 9); g.fillRect(k.x + 1, k.y, 9, 11); g.fillStyle = '#ffffff'; g.fillRect(k.x + 1, k.y + 1, 9, 8); g.fillStyle = '#b8c0d8'; g.fillRect(k.x + 1, k.y + 8, 9, 1); PixelFont.draw(g, 'E', k.x + 3, k.y + 1, { color: '#0a0e26' });
    }
  }
  let badge = null;

  return { enter, update, things, draw, press, nearness, target, caller, sign, person, _test: { PAIRS, facing, folk: () => folk, talking: () => talking, chatter, badge: () => badge, stroll } };
})();
