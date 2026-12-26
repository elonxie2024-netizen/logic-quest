// X walking you through the options menu: point at something and he describes it; click it and he describes
// it and asks "Do you want to do this?"; click it again (or say yes) to do it, say no or click away to back off.
const Guide = (() => {
  let active = false, armed = false, pending = null, hoverId = null, intro = 0, phase = 'explore', speaking = null, hint = false, heard = {}; // intro: how many times X has explained the menu so far (0 = done)

  // what X says about each menu item: on hover, on click (followed by the question), or when it can't be used yet
  const INFO = {
    resume: { hover: 'That closes the menu and takes you back to the game.', click: 'This closes the menu and takes you back to the game.', n: 51 },
    skip: { hover: 'That skips this conversation entirely.', click: 'This skips this conversation entirely.', n: 52 },
    scroll: { hover: "That's your scroll. Everything you learn gets written in it.", click: 'This opens your scroll.', n: 53 },
    inventory: { hover: 'Everything you pick up will be kept here.', click: 'This opens your inventory.', n: 54 },
    map: { hover: "A map of where you've been, and where you haven't.", click: 'This opens the map.', n: 55 },
    controls: { hover: 'How to move around and do things.', click: 'This shows the controls.', n: 56 },
    settings: { hover: 'Sound, and how detailed the equations look.', click: 'This opens the settings.', n: 57 },
    menu: { hover: 'That leaves the game and goes back to the title screen.', click: 'This leaves the game and goes back to the title screen. Your progress is saved, so Continue brings you back here.', n: 58 },
  };
  const SCREENS = {
    scroll: [59, "Your first entry. Whatever you learn gets written here, so you never have to remember it all."],
    controls: [60, 'These are the controls. Press Esc to go back.'],
    map: [70, "That's the island. The grey fog is everywhere you haven't been yet."],
    settings: [61, 'Change the sound or the equation detail here. Left and right change a value.'],
  };

  const speak = (n, text, face, options) => Dialogue.say({ n, who: 'X', face: face || 'normal', text, passive: true, options });
  const INTRO = "This is the options menu. Point at anything and I'll tell you what it does. Click it and I'll walk you through it.";
  const CONFUSED = ["I'm confused", "I'm confuzzled", "I'm perplexed", "I'm bamboozled", "I'm mystified", "I'm bewildered"];
  // X says the same thing every time; he just frowns deeper. After the last label, "Okay" is the only choice.
  function explain() {
    const opts = [{ t: 'Okay' }];
    if (intro <= CONFUSED.length) opts.push({ t: CONFUSED[intro - 1] });
    speak(50, INTRO, intro === 1 ? 'happy' : 'frown' + (intro - 1), opts);
  }

  function start() {
    Game.flags.menuUnlocked = true;
    active = true; armed = false; pending = null; hoverId = null; intro = 1; phase = 'explore'; speaking = null; hint = false; heard = {};
    explain();
  }


  function hover(id) {
    if (!active || pending || intro || phase === 'done' || id === hoverId) return;
    hoverId = id;
    const info = INFO[id];
    if (info) { speak(info.n, info.hover || info.off); if (phase === 'explore') speaking = id; }
  }

  // called when an item is activated; true means "I've handled it, don't do it yet"
  function intercept(id, enabled) {
    const info = INFO[id];
    if (phase === 'done' && id !== 'menu' && id !== 'skip') return false;   // X is quiet now, but still checks before you leave the game
    speaking = null;
    if (intro) return true;                                          // X is still explaining the menu
    if (!info) return false;
    if (!enabled) { hoverId = id; speak(info.n, info.off); return true; }
    if (pending === id) { pending = null; return false; }          // second click: do it
    pending = id; hoverId = id;
    Dialogue.clearPick();
    speak(info.n, info.click + ' Do you want to do this?', 'normal', [{ t: 'Yes' }, { t: 'No' }]);
    return true;
  }

  function cancel() {
    hoverId = null;
    if (!pending) return;
    pending = null;
    speak(62, 'Alright. Take your time.');
  }

  function onScreen(s) {
    pending = null; hoverId = null; speaking = null;
    if (s === 'inventory') { Dialogue.hide(); return; }               // X speaks from the inventory's own top bar
    const line = phase === 'done' ? null : SCREENS[s];
    if (line) speak(line[0], line[1]);
  }

  // back on the main list after a screen: if X's box was put away, he says something so it isn't left empty
  function backToRoot() {
    hoverId = null;
    if (Dialogue.isOpen() || intro) return;
    if (phase === 'done') speak(65, 'That should be everything for now. You can always access the menu here.', 'happy');
    else speak(69, 'Go on. Point at something else.');
  }

  // runs every frame while the scene waits on the guide; returns true when the tour is over
  function update() {
    if (!active) return true;
    if (phase === 'end') { if (Dialogue.consumed()) { active = false; return true; } return false; }
    if (!Options.isOpen()) {
      pending = null; intro = 0; speaking = null;
      if (phase === 'done') { active = false; return true; }                // heard everything: closing the menu just ends it
      if (phase === 'explore') {
        phase = 'wait';
        Dialogue.say({ n: 66, who: 'X', face: 'worried', text: "Wait! There's more.", passive: true, options: [{ t: 'Okay' }, { t: "I'm good" }] });
      }
      if (phase === 'wait' && Dialogue.picked() >= 0) {
        const okay = Dialogue.picked() === 0;
        Dialogue.clearPick();
        if (okay) {
          phase = 'explore'; hint = true; hoverId = null;
          Options.show('root');
          speak(67, 'Look at the yellow arrows. Point at each of those and let me finish.', 'normal');
        } else {
          phase = 'end'; hint = false;
          Options.setHighlight(true);
          Dialogue.say({ n: 68, who: 'X', face: 'normal', text: 'Alright. You can always access the menu here.' });
        }
      }
      return false;
    }
    if (intro && Dialogue.picked() >= 0) {
      const okay = Dialogue.picked() === 0;
      Dialogue.clearPick();
      if (okay) { intro = 0; speak(64, 'Good. Go ahead, point at something.', 'happy'); }
      else { intro++; explain(); }
      return false;
    }
    if (pending && Dialogue.picked() >= 0) {
      const yes = Dialogue.picked() === 0, id = pending;
      Dialogue.clearPick();
      pending = null;
      hoverId = null;
      if (yes) Options.perform(id);
      else speak(62, 'Alright. Take your time.');
    }
    // a description only counts once it has typed out on its own, without being skipped or replaced
    if (phase === 'explore' && speaking && Dialogue.natural()) {
      heard[speaking] = true; speaking = null;
      if (Options.rootIds().every((id) => heard[id])) {
        phase = 'done'; hint = false; pending = null;
        Options.setHighlight(true);
        speak(65, 'That should be everything for now. You can always access the menu here.', 'happy');
      }
    }
    return false;
  }

  return {
    start, hover, intercept, cancel, onScreen, backToRoot, update, arm() { armed = true; }, reset() { armed = false; active = false; pending = null; intro = 0; phase = 'explore'; hint = false; },
    get armed() { return armed; },
    get active() { return active; },
    get pending() { return pending || intro > 0; },
    isHint: (id) => hint && !heard[id],
  };
})();
