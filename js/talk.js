// Talk: the lines X says when nothing is going on.
//  - revisit(id): look closer at a spot you already solved, X pops in with a line from that spot's pool
//  - chat(): press E next to X, he recaps what you did and points at what's next
// Every line has a number so it can be replaced with ?lines, like the rest of the dialogue.
// Pools are [face, text] and each pool starts at its own number.
const Talk = (() => {
  const POOLS = {
    // revisiting solved spots (100s)
    revisit_shells: { base: 100, lines: [
      ['happy', 'Seven shells. Nice job on this one.'],
      ['normal', 'Still seven. Shells do not wander off, which is more than I can say for starfish.'],
      ['happy', 'You remembered to add both colours. That is the logical thing to do.'],
      ['normal', 'I never get tired of a rock with a good count on it.'],
    ] },
    revisit_tide: { base: 110, lines: [
      ['happy', 'Five left. You kept your head when the wave came in.'],
      ['normal', 'Still five. The wave has finished its business here.'],
      ['happy', 'Eight take away three. A fine piece of work.'],
      ['normal', 'The starfish seem pleased with you. Hard to tell. They never say.'],
    ] },
    // looking at a spot before it unlocks (160s)
    early_tide: { base: 160, lines: [
      ['normal', "Oh, don't worry about that yet. Come over here."],
      ['normal', "That can wait. Come over here first."],
      ['worried', 'Not yet. Come over here, please.'],
    ] },
    // pressing E next to X: recap plus a nudge (120s, 130s, 140s)
    chat_start: { base: 120, lines: [
      ['normal', 'There is a rock nearby with shells on top. Go and have a look.'],
      ['normal', 'Start with the rock covered in shells. Count them carefully.'],
      ['happy', 'No rush. The shells are right where you left them, on the rock.'],
    ] },
    chat_shells: { base: 130, lines: [
      ['happy', 'You counted the shells and earned your scroll. There is a tide pool to the left of the beach next.'],
      ['normal', 'That was addition. The scroll remembers it for you. Try the tide pool on the left.'],
      ['happy', 'Good work with the shells. The tide pool is further along the beach, to the left.'],
    ] },
    chat_done: { base: 140, lines: [
      ['happy', 'You took 3 away from 8 and brought a starfish home. Subtraction is on your scroll now.'],
      ['normal', 'Addition and subtraction both done. That is everything on this beach for now.'],
      ['happy', 'The scroll has two pages and your bag has a starfish in it. Not bad for someone who forgot everything.'],
    ] },
    // asking again straight away; these go in order and the last one stays (150s)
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
    return [P.base + i, P.lines[i][0], P.lines[i][1]];
  }

  // look at a spot you have already solved: the picture, then a line from X
  function revisit(id, picture) {
    return {
      run: function* (D) {
        yield D.overlay(picture);
        const [n, face, text] = pick('revisit_' + id);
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
    return S.tide ? 'chat_done' : S.shells ? 'chat_shells' : 'chat_start';
  }

  function chat() {
    return {
      run: function* (D) {
        const state = situation();
        if (state === lastState) repeats++; else { lastState = state; repeats = 0; }
        let n, face, text;
        if (repeats > 0) {
          const P = POOLS.again, i = Math.min(repeats - 1, P.lines.length - 1);
          n = P.base + i; face = P.lines[i][0]; text = P.lines[i][1];
        } else [n, face, text] = pick(state);
        yield D.say(n, 'X', face, text);
        yield D.hide();
      },
    };
  }

  return { revisit, tooEarly, chat, pools: POOLS };
})();
