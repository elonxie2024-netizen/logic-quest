// The opening scene. Line numbers (the first argument of say/stage, the n: of choices) match the draft,
// so "replace line 20" is a one-line change. Open the game with ?lines in the address to see them on screen.
// Math inside dialogue is written between {{ and }} in plain text and drawn as proper notation.
const Opening = {
  *run(D, S) {
    D.setPose('lying');
    D.showActor('x', S.meet.x, S.meet.y, 0);
    Game.actors.x.paper = true;        // he caught up with you and is reading the page that fell out of your pocket
    D.setFade(1);

    yield D.wait(0.9);                 // 1. black screen, the sound of waves
    yield D.fade(0, 2.4);              // 2. you wake on the sand
    yield D.wait(1.6);
    Game.actors.x.alert = true;        // 4. he notices, and hides it
    Sound.move();
    yield D.wait(0.7);
    Game.actors.x.alert = false; Game.actors.x.paper = false;
    D.faceActor('x', Game.dirToward(S.meet.x, S.meet.y, S.player.x, S.player.y));
    yield D.stage(36, 'surprised', '[X was reading a torn scrap of paper. He sees you looking and puts it behind his back.]');

    yield D.say(3, 'X', 'normal', "You're awake. Do you feel awake? You look awake, but I'm not sure. Okay, good.");
    yield D.say(5, 'X', 'normal', "You've been lying here for approximately {{((sqrt(144) - (2^3 - 5)) / 3 + (15 - 3*(4 - 1)) / 2) * (sqrt(81) - (100 / (25 * 2))^2) - (7^2 - 43)}} hours, which is about a day.");
    yield D.hide();
    D.setPose('sit');                                                                // 6. control passes to you
    yield D.wait(0.5);

    // the three questions: after each answer you come back to the list, the ones you've asked are greyed out
    const answers = [
      [[10, 'normal', "It's an island. Well, it could be a very small continent, but it's probably not, so it's an island. Numbers are easier to work with than words, that's for sure."],
       [11, 'normal', "Nothing seems dangerous here. The only problem is that palm tree is 56.26 feet tall, which is just so close to the square of {{7.5^2}}."]],
      [[12, 'happy', "I'm X. The unknown, but not really, since you know me now."],
       [13, 'normal', "I'm sort of a... guide? Mostly I know things. Mostly."]],
      [[14, 'worried', "I don't know. I thought you knew, but you would've told me already. You seem rational enough. It's the logical conclusion that you wouldn't know."]],
    ];
    const questions = [{ n: 7, t: 'Where am I?' }, { n: 8, t: 'Who are you?' }, { n: 9, t: 'What happened?' }];
    const asked = [false, false, false];
    while (!asked.every(Boolean)) {
      const opts = questions.map((q, i) => ({ ...q, done: asked[i] }));
      if (asked.some(Boolean)) opts.push({ t: 'Never mind.' });
      const pick = yield D.choose(opts);
      if (pick === 3) break;
      asked[pick] = true;
      for (const [n, face, text] of answers[pick]) yield D.say(n, 'X', face, text);
    }

    yield D.say(15, 'X', 'normal', "That would imply that you don't remember. Do you know who you are? What you've accomplished?");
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
    yield D.say(31, 'X', 'normal', "Besides, there's a world past those trees full of problems waiting to be solved, and you look like someone who solves them.");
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
