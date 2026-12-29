// Talk: the lines X says when nothing is going on.
//  - revisit(id): look closer at a spot you already solved, X pops in with a line from that spot's pool
//  - chat(): press E next to X, he recaps what you did and points at what's next
// Every line has a number so it can be replaced with ?lines, like the rest of the dialogue.
// Pools are [face, text] and each pool starts at its own number. A line can have a stand-in, { when, line: [number, face, text] },
// for when it wouldn't be true (yet, or any more).
const Talk = (() => {
  const POOLS = {
    // revisiting solved spots (100s)
    revisit_shells: { base: 100, lines: [
      ['happy', 'Seven shells. Nice job on this one.'],
      ['normal', 'Still seven. Shells do not wander off, which is more than I can say for starfish.',
        { when: () => !Game.progress.solved.tide, line: [104, 'normal', 'Still seven. Shells do not wander off. I checked.'] }],
      ['happy', 'You remembered to add both colours. That is the logical thing to do.'],
      ['normal', 'I never get tired of a rock with a good count on it.'],
    ] },
    revisit_tide: { base: 110, lines: [
      ['happy', 'Five left. You kept your head when the wave came in.'],
      ['normal', 'Still five. The wave has finished its business here.'],
      ['happy', 'Eight take away three. A fine piece of work.'],
      ['normal', 'The starfish seem pleased with you. Hard to tell. They never say.'],
    ] },
    revisit_palms: { base: 114, lines: [
      ['happy', 'Three trees, 4 coconuts each. Still 12.'],
      ['normal', 'You could count them one at a time. You found something faster.'],
      ['normal', 'I would not stand directly under those.'],
    ] },
    // the same pool once you've thrown your starfish back in (365)
    revisit_tide6: { base: 365, lines: [
      ['surprised', 'Six. There were five. Did you put one back?'],
      ['normal', '5 left, and then one came back. Now there are 6. That is addition.'],
      ['happy', 'Six starfish. The sixth one looks well travelled.'],
    ] },
    // looking at a spot before it unlocks (160s)
    early_palms: { base: 163, lines: [
      ['normal', "Those will still be there later. There's something to do first."],
      ['normal', 'Not those yet. One thing at a time.'],
    ] },
    early_tide: { base: 160, lines: [
      ['normal', "Oh, don't worry about that yet. Start with the shells."],
      ['normal', "That can wait. The shells come first."],
      ['worried', 'Not yet. The shells first, please.'],
    ] },
    // pressing E next to X: recap plus a nudge (120s, 130s, 140s)
    chat_start: { base: 120, lines: [
      ['happy', 'Check this out.'],     // and he takes you to the shell rock
    ] },
    chat_shells: { base: 130, lines: [
      ['happy', 'You counted the shells and earned your scroll. The tide pool is next.'],
      ['normal', 'That was addition. The scroll remembers it for you. Now try the tide pool.'],
      ['happy', 'Good work with the shells. Have a look in the tide pool.'],
    ] },
    chat_tide: { base: 134, lines: [
      ['happy', 'You took 3 away from 8 and brought a starfish home. Next, have a look up at the three palm trees.',
        { when: () => Bag.starBack(), line: [136, 'happy', 'You took 3 away from 8, and then put one back. Next, have a look up at the three palm trees.'] }],
      ['normal', 'Addition and subtraction are both on your scroll. The three palm trees are next.'],
    ] },
    chat_done: { base: 140, lines: [
      ['happy', 'You saw 3 groups of 4 instead of 12 separate coconuts. That is the logical thing to do.'],
      ['normal', 'Shells, starfish, coconuts. That is everything on this beach. The boat is ready when you are.'],
      ['happy', 'Three pages in your scroll. Not bad for someone who forgot everything.'],
    ] },
    // Puff is guarding the boat
    chat_foe: { base: 145, lines: [
      ['worried', 'It must have climbed in while I was looking for you.'],
      ['normal', 'It wants to be asked about, so I am ignoring it. You could try answering it.'],
    ] },
    // asking again straight away; these go in order, then he gives the recap again (150s)
    again: { base: 150, lines: [
      ['normal', 'I just told you that.'],
      ['normal', 'It has not changed since a moment ago.'],
      ['worried', 'Same thing. Still the same thing.'],
      ['frown3', 'I will say it again if it helps. It will not help.'],
      ['frown5', '...'],
    ] },
  };

  const lastPick = {};
  let lastState = null, repeats = 0;

  function pick(pool) {
    const P = POOLS[pool];
    let i = Math.floor(Math.random() * P.lines.length);
    if (P.lines.length > 1 && i === lastPick[pool]) i = (i + 1) % P.lines.length;
    lastPick[pool] = i;
    const [face, text, other] = P.lines[i];
    return other && other.when() ? other.line : [P.base + i, face, text];
  }

  // look at a spot you have already solved: the picture, then a line from X
  function revisit(id, picture) {
    return {
      run: function* (D) {
        yield D.overlay(picture);
        const [n, face, text] = pick(id === 'tide' && Bag.starBack() ? 'revisit_tide6' : 'revisit_' + id);
        yield D.say(n, 'X', face, text);
        yield D.hide();
        yield D.overlay(null);
      },
    };
  }

  // look at a spot too early: the untouched picture, and X steers you away
  function tooEarly(id, picture) {
    return {
      run: function* (D) {
        yield D.overlay(picture);
        const [n, face, text] = pick('early_' + id);
        yield D.say(n, 'X', face, text);
        yield D.hide();
        yield D.overlay(null);
      },
    };
  }

  // which recap fits where you are
  function situation() {
    const S = Game.progress.solved;
    if (Game.flags.foe === 1) return 'chat_foe';
    return S.palms ? 'chat_done' : S.tide ? 'chat_tide' : S.shells ? 'chat_shells' : 'chat_start';
  }

  function chat() {
    let shells = null, start = false;                                  // the shell puzzle, once he has led you to it
    const rock = () => World.objects.find((o) => o.special === 'shells');
    return {
      finalState() { if (shells) shells.finalState(); },
      skipTo() {
        if (shells) return shells.skipTo();
        if (!start) return null;
        const r = rock(), at = Game.findStand(r.x - 13, r.y + 1);      // skipped on the way there: you're at the rock with him
        Game.p.x = at.x; Game.p.y = at.y; Game.facePlayer(2);
        lastState = null;
        shells = Problems.player('shells');
        return shells.skipTo();
      },
      leaving: () => !!shells && shells.leaving(),
      run: function* (D) {
        const state = situation();
        start = state === 'chat_start';
        if (state === lastState && repeats < POOLS.again.lines.length) repeats++; else { lastState = state; repeats = 0; }
        let n, face, text;
        if (repeats > 0) {
          const P = POOLS.again, i = repeats - 1;
          n = P.base + i; face = P.lines[i][0]; text = P.lines[i][1];
        } else [n, face, text] = pick(state);
        yield D.say(n, 'X', face, text);
        yield D.hide();
        if (state === 'chat_start') {                                  // nothing solved yet: straight to the rock with him
          const r = rock();
          if (Game.p.x > r.x + 4) yield { update: (dt) => Game.walkPlayer(r.x, r.y - 11, Game.WALK, dt) };
          yield { update: (dt) => Game.walkPlayer(r.x - 13, r.y + 1, Game.WALK, dt) };
          yield D.call(() => Game.facePlayer(2));
          yield D.wait(0.25);
          lastState = null;
          shells = Problems.player('shells');
          yield* shells.run(D);
        }
      },
    };
  }

  return { revisit, tooEarly, chat, reset() { lastState = null; repeats = 0; }, pools: POOLS };
})();
