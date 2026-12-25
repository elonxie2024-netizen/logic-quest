// Player settings shared by the main menu and the in-game options. Saved in localStorage.
const Settings = (() => {
  const KEY = 'logicquest.settings';
  const values = { sound: true, eqDetail: 4 };
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (typeof s.sound === 'boolean') values.sound = s.sound;
    if ([2, 3, 4].includes(s.eqDetail)) values.eqDetail = s.eqDetail === 2 ? 2 : 4; // detail is 2X or 4X
  } catch (e) { /* no storage, use defaults */ }
  Sound.setMuted(!values.sound);

  const save = () => {
    try { localStorage.setItem(KEY, JSON.stringify(values)); } catch (e) { /* ignore */ }
  };

  return {
    values,
    save,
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
