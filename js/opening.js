// The opening scene. Line numbers (the first argument of say/stage, the n: of choices) match the draft,
// so "replace line 20" is a one-line change. Open the game with ?lines in the address to see them on screen.
// Math inside dialogue is written between {{ and }} in plain text and drawn as proper notation.
// What you see as you wake: your eyes blink open and someone is standing over you, reading a torn scroll as if it were
// the morning paper. He sees you're awake and rolls it up. About 3 seconds. No words; it is all in the picture.
const WakeView = (() => {
  const LIDS = [[0, 0], [0.12, 0], [0.38, 0.45], [0.52, 0.15], [0.95, 1.6]];   // [time, how open]
  const REALISE = 1.35, ROLL = 1.6, ROLLING = 1.4, TUCK = 0.72, DONE = 3.1;
  let k = 0, palm = null;

  function lids() {
    for (let i = 1; i < LIDS.length; i++) {
      const [t0, a] = LIDS[i - 1], [t1, b] = LIDS[i];
      if (k < t1) { const u = (k - t0) / (t1 - t0); return a + (b - a) * u * u * (3 - 2 * u); }
    }
    return 1.6;
  }
  function face() {
    if (k >= ROLL + 0.7) return 'normal';
    if (k >= REALISE) return 'surprised';
    return 'read' + [0, 1, 2, 2, 0, 1, 2, 2][Math.floor(k * 6) % 8];                         // along a line, and on to the next
  }

  // The scroll, in blocks of U pixels: a roll at the top, the open sheet, and a roll at the bottom. Rolling it up winds
  // the bottom roll upward: the sheet is taken in from below (cut off, never squashed) and the roll gets thicker.
  const U = 3, LEN = 16;
  let sheet = null;
  function buildSheet() {
    sheet = document.createElement('canvas'); sheet.width = 23; sheet.height = LEN;
    const g = sheet.getContext('2d'), edge = [19, 20, 19, 20, 18, 19, 16, 14, 17, 20, 19, 20, 18, 19, 20, 19];    // torn down the right side
    for (let y = 0; y < LEN; y++) {
      g.fillStyle = '#f2e2ae'; g.fillRect(1, y, edge[y], 1);
      g.fillStyle = '#4a2f10'; g.fillRect(0, y, 1, 1);
      const reach = Math.max(edge[y], Math.max(edge[y - 1] || 0, edge[y + 1] || 0));
      g.fillRect(edge[y] + 1, y, Math.max(1, reach - edge[y]), 1);
      g.fillStyle = '#fbf1cf'; g.fillRect(1, y, 1, 1);
    }
    g.fillStyle = '#dcc78e'; g.fillRect(5, 10, 5, 2); g.fillRect(6, 9, 3, 4);
  }
  // one roll, h blocks thick, with its middle at (0, y); turn moves the seam so you can see it winding
  function roll(g, y, h, turn) {
    const W = 26 * U, H = Math.round(h * U), top = Math.round(y - H / 2), x = -W / 2;
    g.fillStyle = '#4a2f10'; g.fillRect(x, top - U, W, H + U * 2); g.fillRect(x - U, top, W + U * 2, H);
    g.fillStyle = '#ddb85f'; g.fillRect(x, top, W, H);
    g.fillStyle = '#f6e29a'; g.fillRect(x, top, W, U);
    g.fillStyle = '#b78c3a'; g.fillRect(x, top + H - U, W, U);
    if (turn >= 0 && H > U * 3) { g.fillStyle = '#c39a48'; g.fillRect(x + U * 2, Math.round(top + U + (1 - turn % 1) * (H - U * 3)), W - U * 4, U); }
    for (const e of [x, x + W - U * 2]) {                      // the wound-up ends
      g.fillStyle = '#b78c3a'; g.fillRect(e, top, U * 2, H);
      g.fillStyle = '#6e4a18'; g.fillRect(e + (e === x ? 0 : U), Math.round(y - U / 2), U, U);
    }
  }
  // r: 0 = open, 1 = rolled up. The top roll's middle stays at (0, 0).
  function drawScroll(g, r) {
    if (!sheet) buildSheet();
    const left = Math.round(LEN * U * (1 - r)), thick = 4 + 3 * Math.sqrt(r);
    if (left > 0) g.drawImage(sheet, 0, 0, 23, left / U, Math.round(-11.5 * U), 2 * U, 23 * U, left);
    if (r < 1) roll(g, 0, 4, -1);
    roll(g, r < 1 ? 2 * U + left + thick * U / 2 - 2 * Math.min(1, r * 1.2) * U : thick * U / 2 - 1.5 * U, thick, r * 3.5);
  }

  function draw(g) {
    g.imageSmoothingEnabled = false;
    if (!palm) palm = Sprites.palmFrame(1);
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
    // the scroll: held open in front of him, rolled up, and tucked away behind him
    const f = Math.max(0, Math.min(1, (k - ROLL) / ROLLING));
    const drawPage = () => {
      if (f >= 1) return;
      const ease = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
      const r = ease(f / 0.66), slide = ease((f - TUCK) / (1 - TUCK));                          // rolled up, then tucked behind the thick stroke
      g.save();
      g.translate(Math.round(px + 52 + slide * 5), Math.round(py + 68 + r * 14 - slide * 32 + (k % 2.7 < 0.12 ? -1 : 0)));
      g.rotate(slide * 0.86);
      drawScroll(g, r);
      g.restore();
    };
    if (f > TUCK) drawPage();
    g.save(); g.translate(px, py); g.scale(2, 2); Portraits.draw(g, face(), 0, 0); g.restore();
    if (f <= TUCK) drawPage();

    const o = lids();                                                                         // your eyelids
    if (o < 1.6) {
      g.fillStyle = '#05060c';
      for (let x = 0; x < 320; x += 2) {
        const h = Math.round(o * 100 * Math.sqrt(1 - Math.pow((x - 159) / 200, 2)));
        g.fillRect(x, 0, 2, Math.max(0, 90 - h)); g.fillRect(x, 90 + h, 2, Math.max(0, 90 - h));
      }
    }
  }
  return { draw, step: () => ({ init() { k = 0; }, update(dt) { const was = k; k += dt; for (const c of [0, 0.15, 0.3, 0.45, 0.6]) if (was < ROLL + c * ROLLING && k >= ROLL + c * ROLLING) Sound.move(); return k >= DONE; } }) };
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
    if (squint === 2) yield D.say(36, 'X', 'normal', "Anyway. If you can't remember the big things, start with the small ones. It's the logical thing to do.");
    else yield D.say(29, 'X', 'normal', "It's the logical thing to do. If you can't remember the big things, start with the small ones.");

    yield D.say(30, 'X', 'normal', "That's fine. That's completely fine. Not knowing is where everything starts.");
    yield D.say(31, 'X', 'normal', "Besides, there's a world past those trees and beyond this ocean, full of problems waiting to be solved, and you look like someone who solves them.");
    const doubt = yield D.choose([
      { n: 32, t: 'Why do you say that?' },
      { n: 32, t: "I'm not sure that's true." },
    ]);
    if (doubt === 1) yield D.say(37, 'X', 'normal', "That's fair. I'm only mostly sure. There's one way to find out.");
    else yield D.say(33, 'X', 'normal', "I can't say yet. Call it a hunch.");
    yield D.say(34, 'X', 'happy', "Come on. Stand up. Let's see if your legs still work.");
    yield D.hide();
    D.setPose(null);                                                                 // you get up
    D.facePlayer(Game.dirToward(S.player.x, S.player.y, S.meet.x, S.meet.y));
    yield D.wait(0.6);
    yield D.say(35, 'X', 'normal', "Walk over to the shore and I'll show you the first thing.");
    yield D.hide();
    yield D.walk('x', S.shore.via.x, S.shore.via.y, Game.WALK);                             // around behind the shell rock
    yield D.walk('x', S.shore.x, S.shore.y, Game.WALK);                                     // control returns to you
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
