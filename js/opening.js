// The opening scene. Line numbers (the first argument of say/stage, the n: of choices) match the draft,
// so "replace line 20" is a one-line change. Open the game with ?lines in the address to see them on screen.
// Math inside dialogue is written between {{ and }} in plain text and drawn as proper notation.
// What you see as you wake: your eyes blink open and someone is standing over you, reading a torn page as if it were
// the morning paper. He sees you're awake and folds it away. About 3 seconds. No words; it is all in the picture.
const WakeView = (() => {
  const LIDS = [[0, 0], [0.12, 0], [0.38, 0.45], [0.52, 0.15], [0.95, 1.6]];   // [time, how open]
  const REALISE = 1.35, FOLD = 1.6, FOLDING = 1.4, DONE = 3.1;
  let k = 0, page = null, palm = null;

  function lids() {
    for (let i = 1; i < LIDS.length; i++) {
      const [t0, a] = LIDS[i - 1], [t1, b] = LIDS[i];
      if (k < t1) { const u = (k - t0) / (t1 - t0); return a + (b - a) * u * u * (3 - 2 * u); }
    }
    return 1.6;
  }
  function face() {
    if (k >= FOLD + 0.7) return 'normal';
    if (k >= REALISE) return 'surprised';
    return 'read' + [0, 1, 2, 2, 0, 1, 2, 2][Math.floor(k * 6) % 8];                         // along a line, and on to the next
  }

  // Folding: each fold swings one half of the sheet over onto the other half. `stages` holds the sheet before the
  // first fold and after each one, built from the previous stage, so nothing is ever scaled down to look folded.
  const FOLDS = [['x', 0, 0.19], ['y', 0.21, 0.4], ['x', 0.42, 0.57], ['y', 0.59, 0.72]];      // [across or up, start, end]
  let stages = null;
  const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  function buildStages() {
    let cur = canvasOf(84, 78), g = cur.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.drawImage(page, 0, 0, 84, 78);
    stages = [];
    for (const [axis] of FOLDS) {
      const w = cur.width, h = cur.height, X = axis === 'x', hw = X ? Math.ceil(w / 2) : w, hh = X ? h : Math.ceil(h / 2);
      const keep = canvasOf(hw, hh), front = canvasOf(hw, hh), back = canvasOf(hw, hh);        // the half that stays; the half that swings, both sides
      keep.getContext('2d').drawImage(cur, 0, 0);
      front.getContext('2d').drawImage(cur, X ? -(w - hw) : 0, X ? 0 : -(h - hh));
      const b = back.getContext('2d');
      b.save();
      if (X) { b.translate(hw, 0); b.scale(-1, 1); } else { b.translate(0, hh); b.scale(1, -1); }
      b.drawImage(front, 0, 0); b.restore();
      b.globalCompositeOperation = 'source-atop'; b.fillStyle = 'rgba(150,110,40,0.1)'; b.fillRect(0, 0, hw, hh);   // the back is a shade darker
      stages.push({ X, cur, keep, front, back, hw, hh });
      const next = canvasOf(hw, hh), n = next.getContext('2d');
      n.drawImage(keep, 0, 0); n.drawImage(back, 0, 0);
      n.globalCompositeOperation = 'source-atop'; n.fillStyle = '#4a2f10';                      // the crease
      if (X) n.fillRect(hw - 2, 0, 2, hh); else n.fillRect(0, hh - 2, hw, 2);
      cur = next;
    }
    stages.push({ cur });
  }
  // the sheet at fold progress f (0..1), centred on (mx, my)
  function drawSheet(g, f, mx, my) {
    if (!stages) buildStages();
    let i = 0;
    while (i < FOLDS.length && f >= FOLDS[i][2]) i++;
    const s = stages[i];
    const u = i < FOLDS.length ? Math.max(0, (f - FOLDS[i][1]) / (FOLDS[i][2] - FOLDS[i][1])) : 0;
    if (u === 0) { g.drawImage(s.cur, Math.round(mx - s.cur.width / 2), Math.round(my - s.cur.height / 2)); return; }
    const e = u * u * (3 - 2 * u), c = Math.cos(Math.PI * e);                                  // c: 1 = still flat, 0 = edge-on, -1 = folded over
    const x = Math.round(mx - (s.X ? s.hw * (1 - e / 2) : s.hw / 2)), y = Math.round(my - (s.X ? s.hh / 2 : s.hh * (1 - e / 2)));
    g.drawImage(s.keep, x, y);
    const len = Math.max(1, Math.round((s.X ? s.hw : s.hh) * Math.abs(c))), lift = Math.round(Math.sin(Math.PI * e) * 5);
    const img = c >= 0 ? s.front : s.back;                                                       // it rises toward you as it swings, so it looks a little bigger
    if (s.X) g.drawImage(img, c >= 0 ? x + s.hw : x + s.hw - len, y - lift, len, s.hh + lift * 2);
    else g.drawImage(img, x - lift, c >= 0 ? y + s.hh : y + s.hh - len, s.hw + lift * 2, len);
  }

  function draw(g) {
    g.imageSmoothingEnabled = false;
    if (!page) { page = ItemGet.tatteredSprite(); palm = Sprites.palmFrame(1); }
    g.fillStyle = '#7cc8f2'; g.fillRect(0, 0, 320, 180);
    g.fillStyle = '#93d5f7'; g.fillRect(0, 60, 320, 50);
    g.fillStyle = '#b5e5fb'; g.fillRect(0, 100, 320, 30);
    g.fillStyle = '#ffffff';
    for (const [x, y, w] of [[214, 34, 54], [226, 28, 30], [206, 40, 70], [60, 74, 34], [68, 70, 18]]) g.fillRect(x + Math.floor(k * 1.5), y, w, 6);
    g.fillStyle = '#3a9ae0'; g.fillRect(0, 124, 320, 20);
    g.fillStyle = '#5cc8f2'; g.fillRect(0, 134, 320, 10);
    g.fillStyle = '#e8f6ff'; for (let i = 0; i < 12; i++) g.fillRect((i * 53 + Math.floor(k * 4)) % 330 - 8, 128 + (i * 5) % 12, 9, 1);
    g.drawImage(palm, -34, -18, 160, 176);
    g.fillStyle = '#f2d78b';                                                                  // the sand your head is lying on
    for (let x = 0; x < 320; x += 2) { const y = 143 + Math.round(3 * Math.sin(x / 38) + 2 * Math.sin(x / 13)); g.fillRect(x, y, 2, 180 - y); }
    g.fillStyle = '#e6c577'; for (let i = 0; i < 60; i++) g.fillRect((i * 67) % 320, 152 + (i * 29) % 28, 3, 1);
    g.fillStyle = '#fff0b8'; for (let i = 0; i < 24; i++) g.fillRect((i * 97 + 20) % 320, 150 + (i * 37) % 30, 2, 1);

    const px = 118, py = 40 + Math.round(Math.sin(k * 1.3));                                  // he sways a little, quite at ease
    g.fillStyle = 'rgba(120,90,30,0.35)'; g.fillRect(px + 4, 143, 98, 5); g.fillRect(px + 14, 148, 78, 2);
    // the page: held up in front, then folded in half four times and tucked away behind him
    const f = Math.max(0, Math.min(1, (k - FOLD) / FOLDING));
    const drawPage = () => {
      if (f >= 1) return;
      const u = Math.max(0, (f - 0.76) / 0.24), slide = u * u * (3 - 2 * u);                     // then up behind the thick stroke, out of sight
      const down = Math.min(1, f / 0.4) * 6;
      g.save();
      g.translate(Math.round(px + 52 + slide * 17), Math.round(py + 93 - down - slide * 16 + (k % 2.7 < 0.12 ? -1 : 0)));
      g.rotate(slide * Math.PI / 4);
      drawSheet(g, f, 0, 0);
      g.restore();
    };
    if (f > 0.76) drawPage();
    g.save(); g.translate(px, py); g.scale(2, 2); Portraits.draw(g, face(), 0, 0); g.restore();
    if (f <= 0.76) drawPage();

    const o = lids();                                                                         // your eyelids
    if (o < 1.6) {
      g.fillStyle = '#05060c';
      for (let x = 0; x < 320; x += 2) {
        const h = Math.round(o * 100 * Math.sqrt(1 - Math.pow((x - 159) / 200, 2)));
        g.fillRect(x, 0, 2, Math.max(0, 90 - h)); g.fillRect(x, 90 + h, 2, Math.max(0, 90 - h));
      }
    }
  }
  return { draw, step: () => ({ init() { k = 0; }, update(dt) { const was = k; k += dt; for (const [, c] of FOLDS) if (was < FOLD + c * FOLDING && k >= FOLD + c * FOLDING) Sound.move(); return k >= DONE; } }) };
})();

const Opening = {
  *run(D, S) {
    D.setPose('lying');
    D.showActor('x', S.meet.x, S.meet.y, Game.dirToward(S.meet.x, S.meet.y, S.player.x, S.player.y));
    let name = '???';                  // you don't know who he is until he says so

    yield D.overlay(WakeView.draw);    // 1-2, 4. waking up, and the stranger with the page
    yield WakeView.step();
    yield D.say(3, name, 'normal', "You're awake. Do you feel awake? You look awake, but I'm not sure. Okay, good.");
    yield D.overlay(null);
    yield D.say(5, name, 'normal', "You've been lying here for approximately {{((sqrt(144) - (2^3 - 5)) / 3 + (15 - 3*(4 - 1)) / 2) * (sqrt(81) - (100 / (25 * 2))^2) - (7^2 - 43)}} hours, which is about a day.");
    yield D.hide();
    D.setPose('sit');                                                                // 6. control passes to you
    yield D.wait(0.5);

    // the three questions: after each answer you come back to the list, the ones you've asked are greyed out
    const answers = [
      [[10, 'normal', "It's an island. Well, it could be a very small continent, but it's probably not, so it's an island. Numbers are easier to work with than words, that's for sure."],
       [11, 'normal', "Nothing seems dangerous here. The only problem is that palm tree is 56.26 feet tall, which is just so close to the square of {{7.5^2}}."]],
      [[12, 'happy', "I'm X. The unknown, but not really, since you know me now."],
       [13, 'normal', "I'm sort of a... guide? Mostly I know things. Mostly."]],
      [[14, 'normal', "Never mind what happened. I like to say that what should happen now is more important."]],
    ];
    const questions = [{ n: 7, t: 'Where am I?' }, { n: 8, t: 'Who are you?' }, { n: 9, t: 'What happened?' }];
    const asked = [false, false, false];
    while (!asked.every(Boolean)) {
      const opts = questions.map((q, i) => ({ ...q, done: asked[i] }));
      if (asked[1]) opts.push({ t: 'Never mind.' });
      const pick = yield D.choose(opts);
      if (pick === 3) break;
      asked[pick] = true;
      if (pick === 1) name = 'X';
      for (const [n, face, text] of answers[pick]) yield D.say(n, name, face, text);
    }

    yield D.say(15, 'X', 'normal', "So you don't remember. Do you know who you are? What you've accomplished?");
    yield D.choose([
      { n: 16, t: 'No. Nothing.' },
      { n: 17, t: "A little. It's all blurry." },
    ]);
    yield D.say(18, 'X', 'normal', 'Hm.');
    yield D.stage(19, 'squint', '[X squints at you for a second too long. Something clicks.]');
    yield D.say(20, 'X', 'squint', "Do you even remember when you tripped on the rock and fell into that swamp? It was hilarious, by the way. Okay, maybe not.");
    yield D.stage(21, 'squint', '[You squint at him.]');
    yield D.stage(22, 'squint', '[X squints back. A short silence, and the waves.]');

    const squint = yield D.choose([
      { n: 24, t: 'Do I know you?' },
      { n: 25, t: 'Do I know you?' },
      { n: 26, t: 'Squint at him again, even more.' },
    ]);
    if (squint === 2) {
      yield D.stage(28, 'tipped', '[You squint until your eyes are almost shut. X squints back, leans too far, and tips over.]');
      yield D.say(28, 'X', 'tipped', '...I concede. That was an excessive amount of squinting.');
    } else {
      yield D.say(27, 'X', 'normal', "That's a logical question. And logically, the best answer is to let you work it out.");
    }
    yield D.say(29, 'X', 'normal', "It's the logical thing to do. If you can't remember the big things, start with the small ones.");

    yield D.say(30, 'X', 'normal', "That's fine. That's completely fine. Not knowing is where everything starts.");
    yield D.say(31, 'X', 'normal', "Besides, there's a world past those trees and beyond this ocean, full of problems waiting to be solved, and you look like someone who solves them.");
    yield D.choose([
      { n: 32, t: 'Why do you say that?' },
      { n: 32, t: "I'm not sure that's true." },
    ]);
    yield D.say(33, 'X', 'normal', "I can't say yet. Call it a hunch.");
    yield D.say(34, 'X', 'happy', "Come on. Stand up. Let's see if your legs still work.");
    yield D.hide();
    D.setPose(null);                                                                 // you get up
    D.facePlayer(Game.dirToward(S.player.x, S.player.y, S.meet.x, S.meet.y));
    yield D.wait(0.6);
    yield D.say(35, 'X', 'normal', "Walk over to the shore and I'll show you the first thing.");
    yield D.hide();
    yield D.walk('x', S.shore.via.x, S.shore.via.y, 50);                             // around behind the shell rock
    yield D.walk('x', S.shore.x, S.shore.y, 50);                                     // control returns to you
    D.faceActor('x', Game.dirToward(S.shore.x, S.shore.y, S.player.x, S.player.y));
  },

  // where everyone ends up when the scene finishes or is skipped
  finalState(S, G) {
    G.setPose(null);
    G.flags.introDone = true;                    // from here on the game can be saved
    G.showActor('x', S.shore.x, S.shore.y, G.dirToward(S.shore.x, S.shore.y, S.player.x, S.player.y));
    G.facePlayer(G.dirToward(S.player.x, S.player.y, S.shore.x, S.shore.y));
  },
};
