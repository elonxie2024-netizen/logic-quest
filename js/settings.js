// Player settings shared by the main menu and the in-game options. Saved in localStorage.
const Settings = (() => {
  const KEY = 'logicquest.settings', MAX = 10;
  const values = { sound: true, music: 5, sounds: 5, eqDetail: 4 };       // music and sounds: slider positions 0-10, 5 is the normal mix
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (typeof s.sound === 'boolean') values.sound = s.sound;
    for (const k of ['music', 'sounds']) if (Number.isInteger(s[k]) && s[k] >= 0 && s[k] <= MAX) values[k] = s[k];
    if ([2, 3, 4].includes(s.eqDetail)) values.eqDetail = s.eqDetail === 2 ? 2 : 4; // detail is 2X or 4X
  } catch (e) { /* no storage, use defaults */ }
  Sound.setMuted(!values.sound);
  Sound.setVolume('music', values.music); Sound.setVolume('sounds', values.sounds);

  const save = () => {
    try { localStorage.setItem(KEY, JSON.stringify(values)); } catch (e) { /* ignore */ }
  };

  const isSlider = (id) => id === 'music' || id === 'sounds';
  function setVolume(id, v) {
    v = Math.max(0, Math.min(MAX, Math.round(v)));
    if (v === values[id]) return;
    values[id] = v;
    Sound.setVolume(id, v);
    if (id === 'sounds') Sound.toggle();                                   // a sample; the music you can hear already
    save();
  }

  let held = null;                                                         // the slider being dragged
  return {
    values,
    save,
    isSlider,
    // the rows both settings screens show
    items: () => [
      { id: 'sound', label: 'ALL SOUND: ' + (values.sound ? 'ON' : 'OFF'), enabled: true },
      { id: 'music', label: 'MUSIC', slider: values.music, max: MAX, normal: 5, off: !values.sound, enabled: true },
      { id: 'sounds', label: 'SOUNDS', slider: values.sounds, max: MAX, normal: 5, off: !values.sound, enabled: true },
      { id: 'eq', label: 'EQUATION DETAIL: ' + values.eqDetail + 'X', enabled: true },
      { id: 'back', label: 'BACK', enabled: true },
    ],
    nudge(id, dir) { setVolume(id, values[id] + dir); },
    // the mouse on a slider: grab() where it's pressed on the track, drag() as it moves (false: nothing is held), drop() when it's let go
    grab(id, bar, x) {
      if (x < bar.x - 5 || x > bar.x + bar.w + 5) return;
      held = { id, bar };
      this.drag(x);
    },
    drag(x, buttons) {
      if (!held) return false;
      if (buttons === 0) { held = null; return false; }                    // let go outside the window
      setVolume(held.id, (x - held.bar.x) / held.bar.w * MAX);
      return true;
    },
    drop() { held = null; },
    toggleSound() {
      values.sound = !values.sound;
      Sound.setMuted(!values.sound);
      save();
    },
    cycleEq(dir) {
      const order = [2, 4];
      const i = order.indexOf(values.eqDetail);
      values.eqDetail = order[(i + dir + order.length) % order.length];
      save();
    },
  };
})();
