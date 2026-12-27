// Encounter: the fight with Puff, who has taken over X's boat. It holds up a sign with the wrong operation and words
// its questions to match; you type the real answer. How far away it stands is its health: every right answer drives
// it back, every wrong one lets it jump closer, and it creeps up a little while you think.
//  - Voyage plays fight() in the scene where the boat comes in; again(): you walk up to it after losing; visit(): the
//    scrap that's left after you beat it, which will fight you again if you ask
//  - Rewards are paid once each: the sign and 10 coins for winning, 10 more for winning without a mistake
// Flags: Game.flags.foe is 0 (not met), 1 (guarding the boat) or 2 (beaten). Best result: progress.best.puff, 0-2.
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
  const START = 0.5, PUSH = 0.17, CREEP = 0.006, CREEP_MAX = 0.06;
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

  // a new question: the first three each need a different operation, after that anything but the last one again
  function ask() {
    let pool = QUESTIONS.filter((q) => !F.used.includes(q) && !F.ops.includes(q.op));
    if (!pool.length) { F.ops = []; pool = QUESTIONS.filter((q) => !F.used.includes(q)); }
    if (!pool.length) { F.used = [F.q]; pool = QUESTIONS.filter((q) => q !== F.q); }
    const q = any(pool);
    let a, b;
    do { [a, b] = q.make(); } while (['+', '-', 'x'].some((o) => o !== q.op && work(o, a, b) === work(q.op, a, b)) || a === b);
    F.q = q; F.a = a; F.b = b; F.used.push(q); F.ops.push(q.op);
    F.sign = q.sign; F.crept = 0; F.typed = '';
    speak(q.n, q.q(a, b), 'ask');
  }
  const repeat = () => { F.typed = ''; speak(F.q.n, F.q.q(F.a, F.b), 'ask'); };

  function answer(v) {
    const q = F.q;
    if (v === work(q.op, F.a, F.b)) {
      F.to = F.d + PUSH; F.hurt = 0.5; Sound.hit();
      const l = F.told[q.op] ? AGAIN[q.op] : q.right;
      F.told[q.op] = true;
      if (F.to >= 1) { win(); return; }
      speak(l[0], l[1], 'right');
    } else {
      F.wrong++;
      F.to = F.d - PUSH; F.hop = 0.35; Sound.laugh();
      if (F.to <= 0.01) { F.to = 0; speak(204, "Mwahaha! I win! You can come back and try as many times as you like! Wait, why did I say that?", 'lost'); return; }
      const l = v === work(q.sign, F.a, F.b) ? q.bait : any(WRONG);
      speak(l[0], l[1], 'wrong');
    }
  }

  function next() {
    if (F.mode === 'angry' || F.mode === 'pop' || F.mode === 'out' || F.black > 0.5) return;
    if (F.shown < F.text.length) { F.shown = F.text.length; return; }
    if (F.mode === 'talk' && F.intro.length) speak(...F.intro.shift(), 'talk');
    else if (F.mode === 'lost') F.mode = 'out';
    else if (F.mode === 'wrong') repeat();
    else ask();
  }

  function win() {
    F.won = true; F.gain = reward(F.wrong === 0);
    speak(205, 'Noooo!', 'angry'); F.t = 0; Sound.nooo();
  }

  function update(dt) {
    F.clock += dt; F.t += dt;
    F.hurt = Math.max(0, F.hurt - dt); F.hop = Math.max(0, F.hop - dt);
    F.d += (F.to - F.d) * Math.min(1, dt * 9);
    if (F.mode === 'out') { F.black = Math.min(1, F.black + dt * 2.5); return F.black >= 1; }
    F.black = Math.max(0, F.black - dt * 3);
    if (F.shown < F.text.length) {
      F.shown = Math.min(F.text.length, F.shown + 56 * dt);
      if (F.shown - F.tick >= 3) { F.tick = F.shown; Sound.growl(); }
    } else if (F.mode === 'ask' && F.crept < CREEP_MAX) {            // it only creeps once you've had the whole question
      const s = Math.min(CREEP * dt, CREEP_MAX - F.crept, Math.max(0, F.to - 0.05));
      F.crept += s; F.to -= s;
    }
    if (F.mode === 'angry' && F.t > 1.5) { F.mode = 'pop'; F.t = 0; Sound.pop(); }
    if (F.mode === 'pop' && F.t > 1.5) F.mode = 'out';
    return false;
  }

  // the step for a scene: resolves to true if you won
  function* fight(D, intro) {
    yield D.hide();
    yield D.fade(1, 0.3);
    F = { d: START, to: START, clock: 0, t: 0, black: 1, hurt: 0, hop: 0, wrong: 0, typed: '', sign: '-', used: [], ops: [], told: {}, intro: intro.slice(), q: null, won: false, gain: null };
    speak(...F.intro.shift(), 'talk');
    Sound.laugh();
    yield D.overlay(draw);
    const won = yield { result: false, update(dt) { if (!update(dt)) return false; this.result = F.won; return true; } };
    const gain = F.gain;
    F = null;
    if (won) Game.flags.foe = 2;
    yield D.overlay(null);
    yield D.fade(0, 0.4);
    if (won) {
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

  function draw(g) {
    if (!F) return;
    g.imageSmoothingEnabled = false;
    const HZ = 40;
    g.fillStyle = '#8fd3f7'; g.fillRect(0, 0, 320, HZ);
    g.fillStyle = '#b5e5fb'; g.fillRect(0, HZ - 12, 320, 12);
    g.fillStyle = '#3a9ae0'; g.fillRect(0, HZ, 320, 24);
    g.fillStyle = '#46b2ea'; g.fillRect(0, HZ + 12, 320, 12);
    g.fillStyle = 'rgba(214,240,255,0.7)';
    for (let i = 0; i < 16; i++) g.fillRect(Math.round((i * 53 + F.clock * (3 + i % 3)) % 340) - 10, HZ + 3 + (i * 5) % 19, 4 + (i % 3) * 2, 1);
    g.fillStyle = '#e8f6ff'; g.fillRect(0, HZ + 22 + Math.round(Math.sin(F.clock) * 1.2), 320, 5);
    g.fillStyle = '#f2d78b'; g.fillRect(0, HZ + 25, 320, 120);
    g.fillStyle = '#e3c270';
    for (let i = 0; i < 46; i++) g.fillRect((i * 79) % 320, HZ + 29 + (i * 37) % 60, 2 + (i % 3), 1);

    const s = q4(2 - 1.25 * Math.max(0, Math.min(1.1, F.d))), feet = 80 + (1 - F.d) * 36;
    const hop = F.hop > 0 ? Math.sin((1 - F.hop / 0.35) * Math.PI) * 16 : 0;
    const shake = F.mode === 'angry' ? Math.round(Math.sin(F.clock * 60) * 2) : F.hurt > 0 ? Math.round(Math.sin(F.clock * 50) * 2) : 0;
    const cx = 160 + shake, by = feet - hop + Math.round(Math.sin(F.clock * 2.2) * 1.5);
    if (F.mode !== 'pop' && !(F.mode === 'out' && F.won)) {
      g.fillStyle = 'rgba(90,60,20,0.3)';
      g.fillRect(q4(160 - 24 * s), q4(feet - 3 * s), q4(48 * s), q4(4 * s)); g.fillRect(q4(160 - 18 * s), q4(feet - 4 * s), q4(36 * s), q4(6 * s));
      put(g, Monster.big(F.mode === 'angry' || F.hurt > 0 ? 'angry' : 'grin'), cx, by, s);
      put(g, Monster.sign(F.sign), cx + 38 * s, by + 1 * s, s);
    } else {                                                           // popped: the cloud flies apart, the sign drops
      const t = F.mode === 'pop' ? F.t : 1.5, my = feet - 34 * s;
      if (t < 0.12) { g.fillStyle = 'rgba(255,246,216,0.8)'; g.fillRect(0, 0, 320, 180); }
      for (let i = 0; i < 12; i++) {
        const a = i / 12 * Math.PI * 2 + 0.3, r = (14 + (i * 7) % 3 * 6) + 70 * (1 - Math.exp(-t * 3)), size = Math.round((10 - (i % 3) * 2) * (1 - t / 1.4));
        if (size > 1) put(g, Monster.cloud(size), 160 + Math.cos(a) * r, my + Math.sin(a) * r * 0.7 + size, 1);
      }
      put(g, Monster.sign(F.sign), 160 + 38 * s, feet + 1 - (t < 0.4 ? Math.sin(t / 0.4 * Math.PI) * 14 : 0), s);
      put(g, Monster.tiny(), 160, feet, 1.5);
    }

    if (F.mode !== 'pop' && F.mode !== 'out') drawBox(g);
    if (F.black > 0) { g.fillStyle = 'rgba(0,0,0,' + F.black.toFixed(3) + ')'; g.fillRect(0, 0, 320, 180); }
  }

  function drawBox(g) {
    const X = 6, Y = 117, sc = 0.75, sh = '#0a0e26';
    UI.frame(g, X, Y, 308, 58);
    const tw = PixelFont.measure(NAME, 1) + 10;
    UI.frame(g, X + 8, Y - 5, tw, 11);
    PixelFont.draw(g, NAME, X + 13, Y - 2, { color: '#ffd23f' });
    if (Options.isOpen()) return;                                      // paused: no reading ahead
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
  const post = () => { const d = Voyage.dock(); return { x: d.x - 24, y: Game.findStand(d.x - 24, d.shoreY - 3).y, up: 0 }; };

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

  function drawWorld(g, sx, sy, t) {
    const beaten = Game.flags.foe === 2, img = beaten ? Monster.tiny() : Monster.small(), bob = Math.floor(t * 2) % 2;
    const hw = beaten ? 5 : 10;
    g.fillStyle = 'rgba(90,60,20,0.3)'; g.fillRect(sx - hw, sy - 1, hw * 2, 2);
    g.drawImage(img, sx - (img.width >> 1), Math.round(sy - img.height - at.up + (beaten ? 1 : bob)));
    if (!beaten) g.drawImage(Monster.sign('-'), sx + 11, Math.round(sy - 17 - at.up + bob), 12, 17);
  }

  const INTRO = [[201, "Mwahaha! Finders keepers! This boat is MINE now!"], [202, "You want it? Then answer my questions! But I picked the words, and I picked the sign! Mwahaha!"]];
  const RETRY = [[203, 'Mwahaha! Back for more? The boat is still mine!']];

  // walking up to it after a loss
  function again() {
    armed = false;
    return {
      finalState: Voyage.settle,
      run: function* (D) {
        yield D.wait(0.15);
        if (yield* fight(D, RETRY)) yield* Voyage.boatTalk(D, true);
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
        if (pick === 0) { yield* fight(D, [[211, 'Fine! Watch me puff myself back up! Mwahaha!']]); return; }
        yield D.say(212, NAME, 'puff', 'Then stop looking! I used to be enormous!');
        yield D.hide();
      },
    };
  }

  return {
    init: wire, fight, again, visit, leap, drawWorld, INTRO,
    fighting: () => !!F,
    end() { F = null; },
    at: () => at,
    distance: (p) => (at && Game.flags.foe ? Math.hypot(p.x - at.x, p.y - at.y) : 1e9),
    // called while you walk around: true when you've just walked into it
    bump(p) {
      if (Game.flags.foe !== 1 || !at) return false;
      const dist = Math.hypot(p.x - at.x, p.y - at.y);
      if (dist > 32) armed = true;
      return armed && dist < 22;
    },
    reset() { F = null; at = null; armed = false; },
    stand() { at = Game.flags.foe ? post() : null; armed = false; },
    _test: { state: () => F, value: () => work(F.q.op, F.a, F.b), bait: () => work(F.q.sign, F.a, F.b), QUESTIONS },
  };
})();
