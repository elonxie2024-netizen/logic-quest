// Problems: every "look closer" puzzle in the world is one entry in DEFS (where it is, its picture, the question,
// the answer, hints for wrong answers, and what you get). The engine below plays any of them as a cutscene.
const Problems = (() => {
  const INK = '#2a2f3d';
  let shellImgs = null;

  // scanline ellipse, crisp pixels
  function ell(g, col, cx, cy, rx, ry) {
    g.fillStyle = col;
    for (let y = -ry; y <= ry; y++) {
      const h = Math.min(Math.abs(y), ry - 0.5), w = Math.round(rx * Math.sqrt(1 - (h * h) / (ry * ry)));      // the ends are short rows, not one pixel sticking out
      g.fillRect(cx - w, cy + y, w * 2 + 1, 1);
    }
  }

  // a scallop shell, 13x11; 'blue' = light blue with darker dots, 'red' = red with darker ridges
  function makeShell(kind) {
    const c = document.createElement('canvas');
    c.width = 15; c.height = 13;
    const g = c.getContext('2d');
    const inside = (x, y) => {
      const dx = x - 6, dy = y - 5;
      if (y <= 6) return (dx / 6.2) ** 2 + (dy / 5.2) ** 2 <= 1;
      return y <= 9 && Math.abs(dx) <= (10 - y) * 1.5;
    };
    const base = kind === 'blue' ? '#8cc6ff' : '#e0453d';
    for (let y = 0; y < 11; y++) {
      for (let x = 0; x < 13; x++) {
        if (!inside(x, y)) continue;
        let col = base;
        if (kind === 'blue') {
          if (x % 3 === 0 && y % 3 === 1 && y > 1 && y < 8 && Math.abs(x - 6) < 5) col = '#2a5fd0';
        } else {
          const ang = Math.round((x - 6) * 10 / Math.max(1, 10 - y));
          if (ang % 3 === 0 && y < 9) col = '#a82a2a';
          if (x < 5 && y < 4) col = '#f0766d';
        }
        g.fillStyle = col;
        g.fillRect(x + 1, y + 1, 1, 1);
      }
    }
    // outline
    const id = g.getImageData(0, 0, 15, 13).data;
    const solid = (x, y) => x >= 0 && y >= 0 && x < 15 && y < 13 && id[(y * 15 + x) * 4 + 3] > 0;
    g.fillStyle = kind === 'blue' ? '#1f3f8c' : '#6b1c1c';
    for (let y = 0; y < 13; y++) {
      for (let x = 0; x < 15; x++) {
        if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) g.fillRect(x, y, 1, 1);
      }
    }
    return c;
  }

  // the picture shown when you look closer: the top of the rock with 3 blue and 4 red shells
  const BLUE = [[98, 40], [124, 60], [102, 68]];
  const RED = [[176, 38], [202, 56], [226, 42], [186, 70]];
  function closeup(g) {
    g.imageSmoothingEnabled = false;
    g.fillStyle = 'rgba(8,12,32,0.55)';
    g.fillRect(0, 0, 320, 180);
    UI.frame(g, 42, 6, 236, 94);
    const cx = 160, cy = 56;
    ell(g, 'rgba(0,0,0,0.25)', cx + 2, cy + 6, 100, 36);
    ell(g, INK, cx, cy, 100, 36);
    ell(g, '#8d92a0', cx, cy, 98, 34);
    ell(g, '#a4a9b6', cx - 8, cy - 6, 84, 24);
    ell(g, '#c4c8d2', cx - 26, cy - 14, 40, 9);
    g.fillStyle = '#5f6575';
    g.fillRect(cx - 60, cy + 22, 90, 1); g.fillRect(cx - 4, cy - 26, 1, 8); g.fillRect(cx + 60, cy + 8, 30, 1);
    g.fillStyle = '#767c8c';
    for (let i = 0; i < 26; i++) g.fillRect(cx - 80 + ((i * 53) % 160), cy - 22 + ((i * 29) % 44), 2, 1);
    if (!shellImgs) shellImgs = { blue: makeShell('blue'), red: makeShell('red') };
    for (const [x, y] of BLUE) g.drawImage(shellImgs.blue, x, y, 30, 26);
    for (const [x, y] of RED) g.drawImage(shellImgs.red, x, y, 30, 26);
  }


  // the tide pool. Eight starfish at first; a wave covers the pool with foam and carries three of them off. The foam
  // stays over the pool while you work it out, so the five can't just be counted, and clears when you're right.
  const STARS = [[96, 50], [124, 66], [146, 36], [186, 62], [117, 40]];
  const TAKEN = [[213, 40], [236, 56], [208, 68]];
  const tide = { k: 0, front: 999, foam: 0, taken: 'here' };   // front: the wave's edge (x); foam: 0..1; taken: here | riding | gone
  const FOAM_LEVELS = 10;
  let foams = null;
  function foamAt(level) {                                     // the pool's surface hidden under foam, breaking up as level drops
    if (!foams) {
      foams = [];
      const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
      for (let n = 0; n <= FOAM_LEVELS; n++) {
        const c = document.createElement('canvas'); c.width = 192; c.height = 66;
        const f = c.getContext('2d');
        for (let y = 0; y < 66; y++) for (let x = 0; x < 192; x++) {
          const ex = (x - 96) / 95, ey = (y - 33) / 32;
          if (ex * ex + ey * ey > 1) continue;
          const v = 0.5 + 0.25 * Math.sin(x * 0.21 + Math.sin(y * 0.3) * 1.6) + 0.25 * Math.sin(y * 0.37 - x * 0.09 + 2);
          if (n < FOAM_LEVELS && v * 0.75 + (BAY[(y & 3) * 4 + (x & 3)] + 0.5) / 16 * 0.25 > n / FOAM_LEVELS) continue;
          f.fillStyle = v > 0.68 ? '#ffffff' : v > 0.4 ? '#e8f6ff' : v > 0.24 ? '#cfe8fa' : '#b4daf4';
          f.fillRect(x, y, 1, 1);
        }
        foams.push(c);
      }
    }
    return foams[Math.max(0, Math.min(FOAM_LEVELS, Math.round(level * FOAM_LEVELS)))];
  }
  function drawTide(g, s) {
    g.imageSmoothingEnabled = false;
    g.fillStyle = 'rgba(8,12,32,0.55)';
    g.fillRect(0, 0, 320, 180);
    UI.frame(g, 42, 6, 236, 94);
    g.save(); g.beginPath(); g.rect(44, 8, 232, 90); g.clip();
    g.fillStyle = '#e6c577'; g.fillRect(44, 8, 232, 90);       // wet sand around it
    g.fillStyle = '#d3b062'; for (let i = 0; i < 70; i++) g.fillRect(44 + (i * 71) % 230, 9 + (i * 37) % 88, 2, 1);
    const cx = 160, cy = 53, star = (x, y) => g.drawImage(Content.starfish(11, false), Math.round(x) - 12, Math.round(y) - 12);
    ell(g, 'rgba(90,60,20,0.3)', cx + 2, cy + 4, 106, 40);
    ell(g, INK, cx, cy, 106, 40);
    ell(g, '#6b7080', cx, cy, 104, 38);
    ell(g, '#8d92a0', cx, cy - 1, 99, 34);
    ell(g, '#2f86d6', cx, cy, 94, 31);
    ell(g, '#3a9ae0', cx - 4, cy - 2, 86, 26);
    ell(g, '#5cc8f2', cx - 14, cy - 8, 52, 12);
    g.fillStyle = '#bfe3ff';
    for (let i = 0; i < 6; i++) g.fillRect(cx - 70 + i * 22, cy + 14 + (i % 2) * 5, 10, 1);
    for (const [x, y] of STARS) star(x, y);
    if (s.six) star(...TAKEN[1]);                              // the one you threw back
    if (s.taken === 'here') for (const [x, y] of TAKEN) star(x, y);
    if (s.foam > 0) g.drawImage(foamAt(s.foam), cx - 96, cy - 33);
    if (s.front < 300) {                                       // the wave, with a foamy edge
      for (let y = 8; y < 98; y++) {
        const x = Math.round(s.front + Math.sin(y / 9 + s.k * 3) * 5 + Math.sin(y / 4) * 2);
        g.fillStyle = '#5cc8f2'; g.fillRect(x, y, 300 - x, 1);
        g.fillStyle = '#7fd8f7'; if (y % 7 < 2) g.fillRect(x + 24 + (y * 13) % 60, y, 26, 1);
        g.fillStyle = '#bfe3ff'; g.fillRect(x + 7, y, 5, 1);
        g.fillStyle = '#ffffff'; g.fillRect(x, y, 7, 1);
      }
      if (s.taken === 'riding') TAKEN.forEach(([x, y], i) => star(Math.max(x, s.front + 24 + i * 7), y + Math.sin(s.k * 6 + i * 2) * 2));
    }
    g.restore();
  }
  const calmTide = (n) => (g) => drawTide(g, { k: 0, front: 999, foam: 0, taken: n === 8 ? 'here' : 'gone' });
  const tideNow = (g) => drawTide(g, { k: 0, front: 999, foam: 0, taken: 'gone', six: Bag.starBack() });
  // one step: the wave rolls in, covers everything, and pulls back out with three of them
  const waveStep = () => ({ init() { tide.k = 0; Sound.step('sand'); }, update(dt) {
    tide.k += dt;
    const k = tide.k, ease = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
    if (k < 1) tide.front = 300 - 275 * ease(k);
    else {
      tide.foam = 1;
      tide.front = 25 + 285 * ease((k - 1.15) / 1.7);
      tide.taken = tide.front < 300 ? 'riding' : 'gone';
    }
    return k >= 3.1;
  } });
  const clearStep = () => ({ t: 0, update(dt) { this.t += dt; tide.foam = Math.max(0, 1 - this.t / 1.1); return this.t >= 1.4; } });

  // looking up at the palms: three trees, each with its own bunch of 4 coconuts under the crown (drawn with the palm, in sprites.js)
  let palmImg = null;
  function palmCloseup(g) {
    g.imageSmoothingEnabled = false;
    g.fillStyle = 'rgba(8,12,32,0.55)';
    g.fillRect(0, 0, 320, 180);
    UI.frame(g, 42, 6, 236, 94);
    g.save();
    g.beginPath(); g.rect(44, 8, 232, 90); g.clip();
    g.fillStyle = '#8fd3f7'; g.fillRect(44, 8, 232, 90);
    g.fillStyle = '#a9e0fb'; g.fillRect(44, 50, 232, 30);
    g.fillStyle = '#ffffff';
    for (const [x, y, w] of [[112, 20, 18], [116, 17, 9], [196, 30, 20], [202, 27, 9]]) g.fillRect(x, y, w, 3);
    g.fillStyle = '#f2d78b'; g.fillRect(44, 84, 232, 14);
    g.fillStyle = '#e6c577';
    for (let i = 0; i < 30; i++) g.fillRect(46 + ((i * 47) % 228), 86 + ((i * 17) % 11), 2, 1);
    if (!palmImg) palmImg = Sprites.palmUp();
    for (const x of [84, 160, 236]) g.drawImage(palmImg, x - 44, 9);
    g.restore();
  }

  const DEFS = {
    shells: {
      gives: { entry: 'addition' },
      needs: null, prompt: 'E: Look closer',
      picture: closeup,
      intro: [
        ['stage', 40, 'normal', '[You crouch beside the rock and look closer. Shells are scattered across the top.]'],
        ['say', 41, 'normal', 'Look closely. Some of the shells are blue and some are red.'],
        ['say', 42, 'normal', 'Tell me how many there are in total.'],
      ],
      ask: 'How many shells are there in total?',
      answer: 7,
      wrong: (n) => (n === 3 || n === 4 ? [43, 'normal', "That's only one colour. Count both groups."]
        : [44, 'worried', 'Not quite. Count each colour, then put the groups together.']),
      * reward(D) {
        // he takes the page out and looks at it a moment too long; no caption, you just see it
        yield D.hide();
        yield D.overlay(null);
        yield D.call(() => { if (Game.actors.x) Game.actors.x.paper = true; });
        yield D.wait(1.9);
        yield D.say(45, 'X', 'happy', 'Good. Now take this scroll.');
        yield D.hide();
        yield D.overlay(null);
        yield D.call(() => complete('shells'));
        yield D.call(() => { if (Game.actors.x) Game.actors.x.paper = false; });
        yield D.itemGet({ name: 'Scroll', sprite: ItemGet.blankSprite() });
        yield D.overlay(null);
        yield D.say(46, 'X', 'normal', 'It stores all your knowledge, so you can always check it.');
        yield D.call(() => { nudge(); Guide.arm(); });                                    // the corner button starts flashing now
        yield D.sayPassive(47, 'X', 'happy', 'Click the options button in the upper left corner.');
        yield D.waitOptions();
        yield D.guide();                                                 // X narrates the menu while you try it
        yield D.say(48, 'X', 'normal', "There's a tide pool further along the coast, to the left. I'll go on ahead.");
        yield D.hide();
      },
    },
    tide: {
      gives: { entry: 'subtraction', item: 'starfish' },
      needs: 'shells', prompt: 'E: Look closer',
      picture: tideNow, early: calmTide(8),
      * scene(D) {
        Object.assign(tide, { k: 0, front: 999, foam: 0, taken: 'here' });
        yield D.overlay((g) => drawTide(g, tide));
        yield D.wait(0.4);
        yield D.say(81, 'X', 'normal', 'There are 8 starfish in this pool.');
        yield D.hide();
        yield waveStep();
        yield D.say(82, 'X', 'surprised', 'That wave just washed 3 of them away.');
        yield D.say(83, 'X', 'normal', 'How many are left?');
      },
      asking() { Object.assign(tide, { k: 0, front: 310, foam: 1, taken: 'gone' }); return (g) => drawTide(g, tide); },   // the wave has been and gone, the foam still covers what's left
      ask: 'There were 8 starfish and the wave took 3. How many are left?',
      answer: 5,
      wrong: (n) => (n === 8 ? [84, 'normal', "That's how many there were at the start. Some got washed away."]
        : n === 3 ? [88, 'normal', "That's how many left. How many are still here?"]
        : n === 11 ? [89, 'worried', "That's adding them up. Washed away means take away."]
        : [90, 'worried', 'Not quite. Start with 8 and take away the 3 that left.']),
      * reward(D) {
        yield D.hide();
        yield clearStep();                                               // the foam clears: there they are
        yield D.say(85, 'X', 'happy', 'Good. 8 take away 3 leaves 5.');
        yield D.hide();
        Bag.layOut('starfish', 'tide', true);                           // the one that washed back in: you see it before you get it
        yield D.overlay(null);
        yield* Bag.find(D);
        yield D.call(() => complete('tide'));
        yield D.itemGet({ name: 'Starfish', sprite: Content.sprite('starfish') });
        yield D.overlay(null);
        yield D.say(86, 'X', 'happy', 'That one washed back in. Keep it, it goes in your inventory.');
        yield D.say(87, 'X', 'normal', "I've started a page about it in your scroll. I left the rest for you to fill in.");
        yield D.call(nudge);
        yield D.say(91, 'X', 'normal', "Next is three palm trees, around the far side of the island. I'll meet you there, but first, finish the notes in your scroll.");
        yield D.hide();
      },
    },
    palms: {
      gives: { entry: 'multiplication', item: 'coconut' },
      needs: 'tide', prompt: 'E: Look closer', reach: 30,
      picture: palmCloseup,
      intro: [
        ['stage', 170, 'normal', '[You look up. Three palm trees lean over the sand, heavy with coconuts.]'],
        ['say', 171, 'normal', 'Every tree here has the same number of coconuts.'],
        ['say', 172, 'normal', "I'll give you four answers this time. Three of them are mistakes that are easy to make."],
      ],
      ask: 'How many coconuts are there in total?',
      answer: 12,
      choices: [4, 7, 12, 16],              // one tree only, 3 + 4, right, a tree too many (16 also keeps 12 from being the biggest)
      wrong: (n) => (n === 7 ? [173, 'normal', "That's 3 and 4 added together. But the 3 is trees and the 4 is coconuts. What are you counting?"]
        : n === 4 ? [174, 'normal', "That's how many are on one tree. What about the others?"]
        : [175, 'normal', "That's enough coconuts for four trees. How many trees are there?"]),
      * reward(D) {
        yield D.say(176, 'X', 'happy', 'Good. 4 and 4 and 4 makes 12.');
        yield D.say(177, 'X', 'normal', "That's 3 groups of 4. When every group is the same size, there's a shorter way to write it: {{3 * 4}}.");
        yield D.hide();
        Bag.layOut('coconut', 'palms');                                // lying on the sand all along, not one of the 12
        yield D.overlay(null);
        yield* Bag.find(D);
        yield D.call(() => complete('palms'));
        yield D.itemGet({ name: 'Coconut', sprite: Content.sprite('coconut') });
        yield D.overlay(null);
        yield D.say(178, 'X', 'happy', 'This one was on the ground. It goes in your inventory.');
        yield D.say(179, 'X', 'normal', "There's a new page in your scroll, too.");
        yield D.call(nudge);
        yield D.say(180, 'X', 'normal', "I'm heading back to where you woke up. Come and find me there when you're done here.");
        yield D.hide();
      },
    },
  };

  // A right answer counts from the moment you give it, but X hands things over a few lines later. owed: solved, not handed
  // over yet; unseen: the options button still has to glow about it. settle() catches up when a scene is cut short.
  let owed = null, unseen = false, right = -9;      // right: when the last right answer was, on Fx's clock
  const cheer = (g) => Fx.sparkle(g, 42, 6, 235, 93, Fx.now() - right);      // the frame round the picture glints
  function nudge() { unseen = false; Options.setHighlight(true); }
  function settle() { if (owed) complete(owed); }

  // mark a problem solved and hand over what it gives
  function complete(id) {
    const P = Game.progress, gives = DEFS[id].gives;
    if (owed === id) owed = null;
    P.solved[id] = true;
    if (gives.entry && !P.entries.includes(gives.entry)) { P.entries.push(gives.entry); Game.flags.scroll = true; }
    if (gives.item && !P.items.includes(gives.item)) P.items.push(gives.item);
  }

  const available = (id) => {
    const d = DEFS[id];
    return !!d && !Game.progress.solved[id] && (!d.needs || !!Game.progress.solved[d.needs]);
  };

  // the cutscene that plays when you look closer at problem `id`
  function player(id) {
    const d = DEFS[id];
    if (Game.progress.solved[id]) return Talk.revisit(id, d.picture);   // already solved: X just comments
    if (d.needs && !Game.progress.solved[d.needs]) return Talk.tooEarly(id, d.early || d.picture);   // not unlocked yet: X steers you away
    let phase = 'intro';                                     // then 'ask' (LEAVE instead of SKIP) and 'reward'
    function* question(D) {
      phase = 'ask';
      // multiple choice: shuffled once per visit; an answer that was already wrong is grayed out
      const opts = d.choices && d.choices.map((v) => ({ v, off: false }));
      if (opts) for (let i = opts.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [opts[i], opts[j]] = [opts[j], opts[i]]; }
      for (;;) {
        const n = yield opts ? D.quiz(d.ask, opts) : D.ask(d.ask);
        if (n === d.answer) break;
        if (opts) opts.find((o) => o.v === n).off = true;
        const [wn, wf, wt] = d.wrong(n);
        yield D.say(wn, 'X', wf, wt);
      }
      phase = 'reward';
      Game.progress.solved[id] = true; owed = id; unseen = true;
      right = Fx.now(); { const o = World.objects.find((q) => q.special === id); if (o && id === 'shells') Fx.glints(o.x, o.y - 5, 11); }      // the picture goes at once, so the rock itself glints
      yield* d.reward(D);
    }
    return {
      finalState() {
        Bag.clear();
        settle();
        if (Game.progress.solved.shells) Game.flags.menuUnlocked = true;    // you have the scroll, so the menu can't still be all question marks
        if (unseen) nudge();
      },
      // skipping the talk before the question goes straight to the question
      skipTo: () => (phase !== 'intro' ? null : function* (D) {
        phase = 'ask';
        Game.settleX();
        yield D.overlay(d.asking ? d.asking() : d.picture);
        yield* question(D);
      }),
      leaving: () => phase === 'ask',
      run: function* (D) {
        Game.settleX();                                      // you got here before him
        if (d.scene) yield* d.scene(D);
        else yield D.overlay(d.picture);
        for (const [kind, n, face, text] of d.intro || []) yield kind === 'stage' ? D.stage(n, face, text) : D.say(n, 'X', face, text);
        yield* question(D);
      },
    };
  }

  // little extras drawn on the world objects that hold a problem; returns true if it drew the whole object
  function drawObject(g, o, rx, ry, sway) {
    // coconuts under the crown, following it as the palm sways (sway = -1, 0 or 1)
    if (o.coco) {
      for (const [dx, dy] of [[-4, 3], [-1, 5], [2, 5], [5, 3]]) {
        g.fillStyle = '#3a220d'; g.fillRect(rx + 3 + sway + dx - 1, ry - 28 + dy - 1, 3, 3);
        g.fillStyle = '#9a6530'; g.fillRect(rx + 3 + sway + dx - 1, ry - 28 + dy - 1, 2, 2);
      }
      return false;
    }
    if (o.special === 'shells') {
      g.fillStyle = '#8cc6ff';
      for (const [dx, dy] of [[-5, -7], [0, -9], [4, -6]]) g.fillRect(rx + dx, ry + dy, 2, 2);
      g.fillStyle = '#2a5fd0';
      for (const [dx, dy] of [[-5, -7], [0, -9], [4, -6]]) g.fillRect(rx + dx, ry + dy, 1, 1);
      g.fillStyle = '#e0453d';
      for (const [dx, dy] of [[-3, -5], [2, -7], [5, -4], [-1, -4]]) g.fillRect(rx + dx, ry + dy, 2, 2);
    } else if (o.type === 'pool') {
      ell(g, '#4b5160', rx, ry - 2, 9, 5);
      ell(g, '#8d92a0', rx, ry - 3, 8, 4);
      ell(g, '#3a9ae0', rx, ry - 3, 6, 3);
      g.fillStyle = '#7fd8f7'; g.fillRect(rx - 4, ry - 4, 3, 1);
      g.fillStyle = '#f28c3a';
      for (const [dx, dy] of [[-4, -3], [-1, -2], [2, -4], [4, -2], [0, -5]]) g.fillRect(rx + dx, ry + dy, 1, 1);
      if (!Game.progress.solved.tide) for (const [dx, dy] of [[-2, -4], [1, -3], [3, -3]]) g.fillRect(rx + dx, ry + dy, 1, 1);   // three more until the wave
      else if (Bag.starBack()) g.fillRect(rx + 1, ry - 3, 1, 1);        // the one you threw back
      return true;
    }
    return false;
  }

  return { defs: DEFS, available, player, settle, cheer, reset() { owed = null; unseen = false; }, drawObject };
})();
