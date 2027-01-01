// Encounter: the fight with Puff, who jumped out of X's boat and stands in front of it. It holds up a sign with the wrong
// operation and words its questions to match; you type the real answer. Puff is a heap of clouds and that's all there is
// to count: it starts with START, a right answer pops one off, a wrong one makes it puff up one more. None left: you've
// won. FULL: it blocks the boat completely, dances, and lets itself back down to START. Taking your time costs nothing.
//  - Voyage plays fight() in the scene where the boat comes in; again(): you walk up to it after losing; visit(): the
//    scrap that's left after you beat it, which will fight you again if you ask
//  - Rewards are paid once each: the sign and 10 coins for winning, 10 more for winning without a mistake
// Flags: Game.flags.foe is 0 (not met), 1 (in front of the boat) or 2 (beaten). Best result: progress.best.puff, 0-2.
const Encounter = (() => {
  const NAME = 'Puff', COINS = 10;
  const SHOW_LINES = /[?&]lines\b/.test(location.search);
  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const any = (l) => l[Math.floor(Math.random() * l.length)];

  // ---- the questions. op is the right operation, sign the one it pretends you need. ----
  // make() picks numbers; q() words them; bait is what it says when you fall for the sign, right when you don't.
  const ADD = () => [rnd(4, 12), rnd(3, 9)];
  const MUL = () => { const a = rnd(3, 6), b = rnd(2, 6); return [a, b]; };
  const SUB = () => { const a = rnd(3, 8); return [a, a + rnd(2, 9)]; };
  const QUESTIONS = [
    { op: '+', sign: '-', make: ADD, n: 220, q: (a, b) => `A crab is ${a} steps away from the sea. It walks ${b} more steps AWAY! How many steps away is it now?`,
      bait: [230, 'Mwahaha! You saw "away" and you took away! But the crab only got further from the sea!'],
      right: [240, 'Rats! Addition! Walking away made the distance bigger!'] },
    { op: '+', sign: '-', make: ADD, n: 221, q: (a, b) => `A turtle is ${a} years old. It is ${b} years YOUNGER than a palm tree! How old is the palm tree?`,
      bait: [231, 'Mwahaha! "Younger" made you subtract! But the TURTLE is the younger one!'],
      right: [241, 'Rats! Addition! You noticed the tree is the older one!'] },
    { op: '-', sign: '+', make: SUB, n: 222, q: (a, b) => `You have ${a} shells. X has ${b} shells. How many MORE does X have?`,
      bait: [232, 'Mwahaha! You saw "more" and you added! I only wanted the difference!'],
      right: [242, 'Rats! Subtraction! You found the difference!'] },
    { op: '-', sign: '+', make: SUB, n: 223, q: (a, b) => `Two crabs found ${b} pebbles TOGETHER! One of them found ${a}. How many did the other one find?`,
      bait: [233, 'Mwahaha! You put them together! They were ALREADY together!'],
      right: [243, 'Rats! Subtraction! You took one crab out of the total!'] },
    { op: 'x', sign: '+', make: MUL, n: 224, q: (a, b) => `There are ${a} crabs on the sand AND each crab is carrying ${b} stones! How many stones are there?`,
      bait: [234, 'Mwahaha! You added crabs to stones! EVERY crab has its own stones!'],
      right: [244, 'Rats! Multiplication! The same number of stones for every crab!'] },
    { op: 'x', sign: '-', make: MUL, n: 225, q: (a, b) => `${a} nets are hanging on a line. Every net holds ${b} fish. NONE got away! How many fish are there?`,
      bait: [235, 'Mwahaha! You took some away! I TOLD you none got away!'],
      right: [245, 'Rats! Multiplication! Equal groups, one in every net!'] },
    { op: 'x', sign: '-', make: MUL, n: 226, q: (a, b) => `I CUT a rope into ${a} equal pieces. Each piece is ${b} steps long. How long was the rope before?`,
      bait: [236, 'Mwahaha! "Cut" made you subtract! But all the pieces together make the whole rope!'],
      right: [246, 'Rats! Multiplication! You put all the equal pieces back together!'] },
  ];
  const work = (op, a, b) => (op === '+' ? a + b : op === 'x' ? a * b : Math.abs(a - b));
  const WRONG = [[250, 'Mwahaha! Wrong! Read it again! Every word! Slowly!'], [251, "Mwahaha! That's not it! Try drawing it! Wait, don't!"], [252, 'Mwahaha! Nope! And I even gave you all the numbers you need!']];
  const AGAIN = { '+': [255, 'Rats! Addition again!'], '-': [256, 'Rats! Subtraction again!'], x: [257, 'Rats! Multiplication again!'] };

  // ---- the fight ----
  const START = 3, FULL = Monster.CLOUDS, PUFF = 0.45, DEFLATE = 1.6;   // clouds at the start, clouds to lose, seconds to gain or lose one, seconds to let the air out
  let F = null;                      // the running fight, or null
  let wired = false;

  function wire() {
    if (wired) return;
    wired = true;
    addEventListener('keydown', (e) => {
      if (!F || Options.isOpen()) return;
      const c = e.code;
      if (F.mode === 'ask') {
        if (/^[0-9]$/.test(e.key)) { if (F.typed.length < 3) { F.typed += e.key; Sound.move(); } }
        else if (c === 'Backspace') F.typed = F.typed.slice(0, -1);
        else if ((c === 'Enter' || c === 'NumpadEnter') && !e.repeat) { if (F.typed !== '') answer(parseInt(F.typed, 10)); }
        else return;
      } else if (c === 'Enter' || c === 'NumpadEnter' || c === 'Space' || c === 'KeyZ') { if (!e.repeat) next(); }
      else return;
      e.preventDefault();
    });
    // capture: runs before the options menu reacts, so the click that closes the menu isn't also a click here
    addEventListener('mousedown', (e) => {
      if (!F || Options.isOpen() || F.mode === 'ask' || !e.target.getBoundingClientRect) return;
      const r = e.target.getBoundingClientRect();
      if (Options.inButton({ x: (e.clientX - r.left) * 320 / r.width, y: (e.clientY - r.top) * 180 / r.height })) return;
      next();
    }, true);
  }

  function speak(n, text, mode) { F.line = n; F.text = text; F.shown = 0; F.tick = 0; F.mode = mode; }
  // after a coconut to the head: FUSE seconds a question, one wrong answer or none in time and he's full. Nothing to win.
  const FUSE = 2, MAD = [[359, "Now I'm MAD! Two seconds each! One mistake and you LOSE!"]];

  // from one number of clouds to another; `secs` is how long the change takes to see
  function clouds(n, secs) { F.from = F.n; F.n = n; F.u = 0; F.secs = secs || PUFF; F.lost = null; }

  // a new question: the first three each need a different operation, and all seven come round before any returns.
  // A long fight never asks the same question with the same numbers twice.
  function ask() {
    if (F.rising) { F.rising = false; if (F.n < START) clouds(START); }
    let pool = QUESTIONS.filter((q) => !F.used.includes(q) && !F.ops.includes(q.op));
    if (!pool.length) { F.ops = []; pool = QUESTIONS.filter((q) => !F.used.includes(q)); }
    if (!pool.length) { F.used = [F.q]; pool = QUESTIONS.filter((q) => q !== F.q); }
    const q = any(pool);
    let a, b, tries = 0, key;
    do { [a, b] = q.make(); key = q.n + ':' + a + ',' + b; }
    while (['+', '-', 'x'].some((o) => o !== q.op && work(o, a, b) === work(q.op, a, b)) || a === b || (F.asked.has(key) && tries++ < 300));
    F.asked.add(key);
    F.q = q; F.a = a; F.b = b; F.used.push(q); F.ops.push(q.op);
    F.sign = q.sign; F.typed = '';
    speak(q.n, q.q(a, b), 'ask');
    if (F.mad) { F.shown = F.text.length; F.fuse = FUSE; }
  }
  const repeat = () => { F.typed = ''; speak(F.q.n, F.q.q(F.a, F.b), 'ask'); };

  function answer(v) {
    const q = F.q;
    if (v === work(q.op, F.a, F.b)) {
      F.hurt = 0.5; Sound.hit();
      const l = F.told[q.op] ? AGAIN[q.op] : q.right;
      F.told[q.op] = true;
      const last = F.n <= 1;
      clouds(F.n - 1);
      F.lost = { t: 0, i: F.n, c: Monster.spot(F.n, F.from, F.from, 1) };
      if (last) { win(); return; }                                       // nothing left around him, and he knows it
      speak(l[0], l[1], 'right');
    } else {
      F.wrong++;
      clouds(F.mad ? FULL : F.n + 1, F.mad ? 0.7 : 0);
      Sound.laugh(); Sound.inflate();
      const l = v === null ? [360, 'Mwahaha! Too slow!'] : v === work(q.sign, F.a, F.b) ? q.bait : any(WRONG);
      speak(l[0], l[1], 'wrong');
    }
  }

  function next() {
    if (F.mode === 'angry' || F.mode === 'pop' || F.mode === 'deflate' || F.mode === 'out' || F.black > 0.5) return;
    if (F.shown < F.text.length) { F.shown = F.text.length; return; }
    if (F.mode === 'talk' && F.intro.length) speak(...F.intro.shift(), 'talk');
    else if (F.mode === 'lost') { F.mode = 'deflate'; F.t = 0; Sound.deflate(); }
    else if (F.mode === 'wrong' && F.n >= FULL) { speak(204, "Mwahaha! I win! You can try again as many times as you like! Wait, why am I getting smaller?", 'lost'); F.t = 0; Sound.dance(); }
    else if (F.mode === 'wrong') repeat();
    else ask();
  }

  function win() {
    F.won = true; F.gain = F.mad ? null : reward(F.wrong === 0);
    if (F.mad) speak(361, "That's... not supposed to happen.", 'angry'); else speak(205, 'Noooo!', 'angry');
    F.t = 0; Sound.nooo();
  }

  function update(dt) {
    F.clock += dt; F.t += dt;
    F.hurt = Math.max(0, F.hurt - dt);
    if (F.lost) F.lost.t += dt;
    F.u = Math.min(1, F.u + dt / F.secs);
    if (F.rising && F.clock > 0.8 && F.u >= 1) { if (F.n < START) { clouds(F.n + 1); Sound.inflate(); } else F.rising = false; }     // the scrap puffs itself back up
    if (F.mode === 'deflate') {                                         // the air goes out, a cloud at a time
      if (F.n > F.rest && F.u >= 1) { clouds(F.n - 1, DEFLATE / (FULL - F.rest)); F.t = 0; }
      else if (F.u >= 1 && F.t > 1) F.mode = 'out';
    }
    if (F.mode === 'out') { F.black = Math.min(1, F.black + dt * 2.5); return F.black >= 1; }
    F.black = Math.max(0, F.black - dt * 3);
    if (F.shown < F.text.length) {
      F.shown = Math.min(F.text.length, F.shown + 56 * dt);
      if (F.shown - F.tick >= 5) { F.tick = F.shown; Sound.growl(); }
    }
    if (F.mode === 'ask' && F.mad) { F.fuse -= dt; if (F.fuse <= 0) answer(null); }
    if (F.mode === 'angry' && F.t > (F.mad ? 2.6 : 1.5)) { F.mode = 'pop'; F.t = 0; Sound.pop(); }
    if (F.mode === 'pop' && F.t > 1.5) F.mode = 'out';
    return false;
  }

  // the step for a scene: resolves to true if you won
  // o.mad: the one after a coconut to the head; o.away: it isn't in front of the boat
  function* fight(D, intro, o = {}) {
    const scrap = Game.flags.foe === 2, n = scrap ? 0 : START;            // beaten before: it has to puff itself up first, and that's where it ends up again
    Game.flags.fought = true;
    yield D.hide();
    yield D.fade(1, 0.3);
    F = { n, from: n, u: 1, secs: PUFF, rest: n, rising: scrap, wrong: 0, lost: null, clock: 0, t: 0, black: 1, hurt: 0, typed: '', sign: '-', used: [], ops: [], asked: new Set(), told: {}, intro: intro.slice(), q: null, won: false, gain: null, mad: !!o.mad, away: !!o.away, fuse: 0 };
    speak(...F.intro.shift(), 'talk');
    Sound.laugh();
    yield D.overlay(draw);
    const won = yield { result: false, update(dt) { if (!update(dt)) return false; this.result = F.won; return true; } };
    const gain = F.gain;
    F = null;
    if (won) { Game.flags.foe = 2; at = post(); }                         // the scrap rolls off to the side: the way to the boat is clear
    if (o.mad) { calm(); Game.watch(null); }
    yield D.overlay(null);
    yield D.fade(0, 0.4);
    if (won && gain) {
      if (gain.sign) yield D.itemGet({ name: Content.items.sign.name, sprite: Content.sprite('sign') });
      if (gain.coins) yield D.itemGet({ name: gain.coins + ' coins', sprite: Monster.coins() });
      yield D.overlay(null);
    }
    return won;
  }

  // pay what this win is worth: nothing here is ever paid twice
  function reward(perfect) {
    const P = Game.progress, had = P.best.puff || 0, out = { sign: false, coins: 0 };
    Game.flags.foe = 2;
    if (had < 1) { out.sign = true; out.coins += COINS; if (!P.items.includes('sign')) P.items.push('sign'); }
    if (perfect && had < 2) out.coins += COINS;
    P.best.puff = Math.max(had, perfect ? 2 : 1);
    P.money += out.coins;
    return out;
  }

  // ---- drawing the fight ----
  const q4 = (v) => Math.round(v * 4) / 4;                             // stay on the screen's real pixels
  const put = (g, img, cx, by, s) => g.drawImage(img, q4(cx - img.width * s / 2), q4(by - img.height * s), img.width * s, img.height * s);
  const PX = 160, FEET = 108, PS = 1.25;                               // where Puff stands (right in front of the boat), and how big

  // how far along the change to F.n is: growing overshoots a little, like something being blown up
  const eased = () => { const u = F.u, v = u - 1; return F.n > F.from ? 1 + 2.7 * v * v * v + 1.7 * v * v : u * u * (3 - 2 * u); };
  // from its middle to its edge, on screen
  const whole = (n) => (n > 0 || F.won ? 1 : 0), now = (a, b) => a + (b - a) * Math.min(1, eased());
  const full = () => now(whole(F.from), whole(F.n));                   // how blown up his body is: a scrap has none
  const girth = () => Math.max(7, now(Monster.width(F.from) * whole(F.from), Monster.width(F.n) * whole(F.n))) * PS;

  // very pleased with itself, on the spot: hop, lean, turn around, sign twirling
  function drawDance(g, t) {
    const beat = Math.floor(t * 4), hop = Math.abs(Math.sin(t * 4 * Math.PI)) * 7, lean = (beat % 2 ? 1 : -1) * 0.1;
    g.save();
    g.translate(q4(PX + (beat % 2 ? 3 : -3)), q4(FEET - hop)); g.rotate(lean); g.scale(beat % 4 < 2 ? 1 : -1, 1);
    g.save(); g.translate(-girth() - 11, -20); g.scale(Math.cos(t * 9) * PS, PS); g.drawImage(Monster.sign(F.sign), -12, -17); g.restore();
    Monster.puff(g, 'grin', 0, 0, PS, F.n);
    if (F.mad) Monster.bump(g, 0, -47 * PS, PS);
    g.restore();
  }

  function draw(g) {
    if (!F) return;
    g.imageSmoothingEnabled = false;
    const HZ = 34, SHORE = 88;
    g.fillStyle = '#8fd3f7'; g.fillRect(0, 0, 320, HZ);
    g.fillStyle = '#b5e5fb'; g.fillRect(0, HZ - 10, 320, 10);
    ['#2f86d6', '#3a9ae0', '#46b2ea', '#5cc8f2'].forEach((c, i) => { g.fillStyle = c; g.fillRect(0, HZ + [0, 8, 22, 40][i], 320, 60); });
    g.fillStyle = 'rgba(214,240,255,0.7)';
    for (let i = 0; i < 26; i++) g.fillRect(Math.round((i * 53 + F.clock * (3 + i % 3)) % 340) - 10, HZ + 3 + (i * 11) % 48, 4 + (i % 3) * 2, 1);
    g.fillStyle = '#e8f6ff'; g.fillRect(0, SHORE - 3 + Math.round(Math.sin(F.clock) * 1.2), 320, 5);
    g.fillStyle = '#f2d78b'; g.fillRect(0, SHORE, 320, 92);
    g.fillStyle = '#e3c270';
    for (let i = 0; i < 40; i++) g.fillRect((i * 79) % 320, SHORE + 4 + (i * 37) % 26, 2 + (i % 3), 1);

    Monster.hot(F.mad);
    const popped = F.mode === 'pop' || (F.mode === 'out' && F.won), dancing = F.mode === 'lost';
    if (!F.away) { g.fillStyle = 'rgba(120,90,30,0.35)'; g.fillRect(PX - 30, SHORE + 3, 60, 3); }
    if (!F.away) put(g, Voyage.boatSprite(), PX, SHORE + 6, 1.5);                      // pulled up on the sand, behind Puff: the fewer clouds, the more of it you see

    if (!popped) { const w = q4(girth() * 0.8); g.fillStyle = 'rgba(90,60,20,0.3)'; g.fillRect(PX - w, FEET - 3, w * 2, 5); g.fillRect(q4(PX - w * 0.75), FEET - 4, q4(w * 1.5), 7); }
    if (popped) {                                                      // the last of the cloud flies apart, the sign drops
      const t = F.mode === 'pop' ? F.t : 1.5, my = FEET - 27;
      if (t < 0.12) { g.fillStyle = 'rgba(255,246,216,0.8)'; g.fillRect(0, 0, 320, 180); }
      for (let i = 0; i < 12; i++) {
        const a = i / 12 * Math.PI * 2 + 0.3, r = (18 + (i * 7) % 3 * 6) + 75 * (1 - Math.exp(-t * 3)), size = Math.round((12 - (i % 3) * 2) * (1 - t / 1.4));
        if (size > 2) put(g, Monster.lump(size + 1), PX + Math.cos(a) * r, my + Math.sin(a) * r * 0.7 + size, 1);
      }
      const roll = Math.max(0, Math.min(1, (t - 0.5) / 0.7));             // and what's left rolls out of the way
      put(g, Monster.sign(F.sign), PX - 44, FEET + 1 - (t < 0.4 ? Math.sin(t / 0.4 * Math.PI) * 14 : 0), PS);
      put(g, Monster.tiny(), PX - 72 * roll, FEET - Math.abs(Math.sin(roll * Math.PI * 3)) * 4, 2);
    } else if (dancing) drawDance(g, F.t);
    else {
      const shake = F.mode === 'angry' ? Math.round(Math.sin(F.clock * 60) * 2) : F.hurt > 0 ? Math.round(Math.sin(F.clock * 50) * 2) : 0;
      const cx = PX + shake, by = FEET + Math.round(Math.sin(F.clock * 2.2) * 1.5);
      if (F.n > 0 || F.u < 1 || F.won) {
        put(g, Monster.sign(F.sign), cx - girth() - 11, by + 1, PS);
        Monster.puff(g, F.mode === 'angry' || F.hurt > 0 ? 'angry' : 'grin', cx, by, PS, F.n, F.from, eased(), F.lost ? F.lost.i : -1, full());
        if (F.mad) Monster.bump(g, q4(cx), q4(by - 47 * PS * full()), PS * full());
      } else {
        put(g, Monster.sign(F.sign), cx - 44, FEET + 1, PS);
        put(g, Monster.tiny(), cx, FEET, 2);
      }
      if (F.lost && F.lost.t < 0.8) {                                  // the cloud that was just knocked off
        const { c, t } = F.lost, k = t / 0.8, w = Monster.lump(c.r).width * PS * (1 - k * k), side = c.x < 0 ? -1 : 1;
        if (w > 2) g.drawImage(Monster.lump(c.r), q4(cx + c.x * PS + side * k * 50 - w / 2), q4(by + c.y * PS - k * 30 - w / 2), w, w);
      }
    }

    Monster.hot(false);
    if (!popped && F.mode !== 'deflate' && F.mode !== 'out') drawBox(g);
    if (F.black > 0) { g.fillStyle = 'rgba(0,0,0,' + F.black.toFixed(3) + ')'; g.fillRect(0, 0, 320, 180); }
  }

  function drawBox(g) {
    const X = 6, Y = 117, sc = 0.75, sh = '#0a0e26';
    UI.frame(g, X, Y, 308, 58);
    const tw = PixelFont.measure(NAME, 1) + 10;
    UI.frame(g, X + 8, Y - 5, tw, 11);
    PixelFont.draw(g, NAME, X + 13, Y - 2, { color: '#ffd23f' });
    if (Options.isOpen()) return;                                      // paused: no reading ahead
    if (F.mad && F.mode === 'ask') {                                      // the fuse burns along the top of the box
      const x0 = X + tw + 14, x1 = X + 302, x = x0 + (x1 - x0) * Math.max(0, F.fuse / FUSE), s = Math.floor(F.clock * 20) % 2;
      g.fillStyle = '#3a220d'; g.fillRect(x0, Y - 1, x1 - x0, 3); g.fillStyle = '#e2b866'; g.fillRect(x0, Y, x - x0, 1);
      g.fillStyle = '#ff5a3c'; g.fillRect(q4(x) - 2, Y - 2, 5, 5); g.fillStyle = '#ffd23f'; g.fillRect(q4(x) - 1, Y - 3 + s, 3, 6 - s); g.fillStyle = '#ffffff'; g.fillRect(q4(x), Y - 1, 1, 2);
    }
    const lines = [''];
    for (const w of F.text.split(' ')) { const l = lines[lines.length - 1]; if ((l + ' ' + w).trim().length > 64) lines.push(w); else lines[lines.length - 1] = (l + ' ' + w).trim(); }
    let n = Math.floor(F.shown);
    lines.forEach((l, i) => { if (n > 0) PixelFont.draw(g, l.slice(0, n), X + 10, Y + 10 + i * 9, { color: '#ffffff', shadow: sh, so: sc, scale: sc }); n -= l.length + 1; });
    if (SHOW_LINES) PixelFont.draw(g, String(F.line), X + 304, Y + 3, { align: 'right', color: '#6f7aa8' });
    const blink = Math.floor(F.clock * 2) % 2 === 0;
    if (F.mode === 'ask') {
      UI.frame(g, X + 10, Y + 38, 44, 14);
      PixelFont.draw(g, F.typed, X + 16, Y + 42, { color: '#ffd23f', shadow: sh, so: 1 });
      if (blink) { g.fillStyle = '#ffd23f'; g.fillRect(X + 16 + F.typed.length * 6, Y + 49, 5, 1); }
      PixelFont.draw(g, 'Type a number, then press Enter', X + 62, Y + 43, { color: '#8a93c8', scale: sc });
    } else if (F.mode !== 'angry' && F.shown >= F.text.length && blink) {
      g.fillStyle = '#ffd23f'; g.fillRect(X + 296, Y + 48, 5, 1); g.fillRect(X + 297, Y + 49, 3, 1); g.fillRect(X + 298, Y + 50, 1, 1);
    }
  }

  // ---- on the beach ----
  let at = null, armed = false;        // where it stands ({x, y, up}); armed: you've been far enough away to walk into it again
  // right in front of the boat until it's beaten, then a few steps to the side
  const post = () => { const d = Voyage.dock(), x = d.x - (Game.flags.foe === 2 ? 26 : 0); return { x, y: Game.findStand(x, d.shoreY - 3).y, up: 0 }; };

  // it leaps out of the boat onto the sand
  function leap(from) {
    const to = post(); let t = 0;
    at = { x: from.x, y: from.y, up: 0 };
    Sound.laugh();
    return { update(dt) {
      t = Math.min(1, t + dt / 0.7);
      at.x = from.x + (to.x - from.x) * t; at.y = from.y + (to.y - from.y) * t; at.up = Math.sin(t * Math.PI) * 26;
      return t >= 1;
    } };
  }

  // ---- a coconut to the head ----
  let mad = false, dazed = 0;          // mad: up again, red, with a bump; dazed: just been hit
  function hurt() { dazed = 0.5; }
  // the scrap gets up: it shakes, swells and turns red
  function rise() {
    let t = 0;
    return { init() { Sound.inflate(); }, update(dt) { t += dt; dazed = Math.max(0, 0.4 - t); if (t > 0.4 && !mad) { mad = true; Sound.growl(); } at.up = mad ? Math.max(0, Math.sin((t - 0.4) / 0.4 * Math.PI)) * 12 : 0; if (t < 0.8) return false; at.up = 0; return true; } };
  }
  // and it's a scrap again, back where it was
  function calm() { if (mad || dazed) { mad = false; dazed = 0; if (at) at = post(); } }

  function drawWorld(g, sx, sy, t) {
    const beaten = Game.flags.foe === 2 && !mad, bob = Math.floor(t * 2) % 2;
    Monster.hot(mad);
    const img = beaten ? Monster.tiny() : Monster.small();
    if (dazed > 0) sx += Math.round(Math.sin(dazed * 70));
    const hw = beaten ? 5 : 10;
    g.fillStyle = 'rgba(90,60,20,0.3)'; g.fillRect(sx - hw, sy - 1, hw * 2, 2);
    g.drawImage(img, sx - (img.width >> 1), Math.round(sy - img.height - at.up + (beaten ? 1 : bob)));
    if (!beaten) g.drawImage(Monster.sign('-'), sx + 11, Math.round(sy - 17 - at.up + bob), 12, 17);
    if (mad) Monster.bump(g, sx + 1, Math.round(sy - img.height - at.up + bob) + 3, 1);
    Monster.hot(false);
  }

  const INTRO = [[201, "Mwahaha! Finders keepers! This is MY spot now! Nobody gets past me to that boat!"], [202, "You want it? Then answer my questions! But I picked the words, and I picked the sign! Mwahaha!"]];
  const RETRY = [[203, "Mwahaha! Back for more? I haven't moved! And I'm not going to!"]];

  // walking up to it after a loss
  function again() {
    armed = false;
    const first = !Game.flags.fought;                                    // you skipped the scene where it challenges you
    return {
      finalState: Voyage.settle,
      run: function* (D) {
        yield D.wait(0.15);
        if (yield* fight(D, first ? INTRO : RETRY)) yield* Voyage.boatTalk(D, true);
      },
    };
  }

  // the scrap that's left: it knows what a rematch is still worth
  function visit() {
    return {
      finalState: () => { F = null; },
      run: function* (D) {
        yield D.say(206, NAME, 'puff', 'What? Come to laugh?');
        const more = (Game.progress.best.puff || 0) < 2;
        const pick = yield D.choose([{ n: 209, t: 'Fight me again.' }, { n: 210, t: 'Just looking.' }], more
          ? `A rematch? You already took my sign! But I still have ${COINS} coins, if you can beat me without a single mistake!`
          : "A rematch? You already took everything I had! You won't win anything. It would only be practice!");
        if (pick === 0) { yield* fight(D, [[211, "Fine! Watch me puff myself back up! And THIS time I'm staying big!"]]); return; }
        yield D.say(212, NAME, 'puff', 'Then stop looking! I used to be enormous!');
        yield D.hide();
      },
    };
  }

  return {
    init: wire, fight, again, visit, leap, drawWorld, INTRO,
    impossible: () => !!F && !!F.mad,
    fighting: () => !!F && !F.won && F.n < FULL && !['lost', 'deflate', 'out'].includes(F.mode),    // still undecided, so there is something to run from
    end() { F = null; },
    MAD, hurt, rise, calm,
    clouds: () => (F ? F.n : START),
    at: () => at,
    distance: (p) => (at && Game.flags.foe ? Math.hypot(p.x - at.x, p.y - at.y) : 1e9),
    // called while you walk around: true when you've just walked into it
    bump(p) {
      if (Game.flags.foe !== 1 || !at) return false;
      const dist = Math.hypot(p.x - at.x, p.y - at.y);
      if (dist > 32) armed = true;
      return armed && dist < 22;
    },
    reset() { F = null; at = null; armed = false; mad = false; dazed = 0; },
    stand() { at = Game.flags.foe && World.place === 'island' ? post() : null; armed = false; },
    _test: { state: () => F, value: () => work(F.q.op, F.a, F.b), bait: () => work(F.q.sign, F.a, F.b), QUESTIONS },
  };
})();
