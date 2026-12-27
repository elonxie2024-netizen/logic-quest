// Tiny chiptune sound: UI blips, a looping title tune, footsteps and ocean waves.
// Everything is synthesized, so there are no audio files.
const Sound = (() => {
  let ctx = null;
  let master = null;
  let musicBus = null;
  let noiseBuf = null;
  let muted = false;
  let musicLevel = 1;
  let musicRunning = false;
  let timer = null;
  let nextTime = 0;
  let step = 0;
  let waves = null;

  const STEP = 0.27; // seconds per eighth note
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

  // C, Am, F, G
  const ARP = [[72, 76, 79], [69, 72, 76], [65, 69, 72], [67, 71, 74]];
  const BASS = [48, 45, 41, 43];
  const ARP_PATTERN = [0, 1, 2, 1, 0, 1, 2, 1];
  const MELODY = [
    79, 0, 0, 0, 76, 0, 79, 0,
    81, 0, 0, 0, 76, 0, 72, 0,
    77, 0, 0, 0, 81, 0, 84, 0,
    83, 0, 81, 0, 79, 0, 0, 0,
  ];

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(ctx.destination);
      musicBus = ctx.createGain();
      musicBus.gain.value = musicLevel;
      musicBus.connect(master);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
    return true;
  }

  function tone(freq, t, dur, vol, type, slideTo, out) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.linearRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(out || master);
    o.start(t);
    o.stop(t + dur + 0.03);
  }

  function blip(freq, dur, vol, type, slideTo) {
    if (muted || !ensure()) return;
    tone(freq, ctx.currentTime, dur || 0.06, vol || 0.12, type || 'square', slideTo);
  }

  function scheduleStep(i, t) {
    const bar = Math.floor(i / 8) % 4;
    const pos = i % 8;
    tone(mtof(ARP[bar][ARP_PATTERN[pos]]), t, STEP * 0.9, 0.035, 'square', null, musicBus);
    if (pos === 0 || pos === 4) tone(mtof(BASS[bar]), t, STEP * 1.8, 0.11, 'triangle', null, musicBus);
    const m = MELODY[i % MELODY.length];
    if (m) tone(mtof(m), t, STEP * 1.6, 0.07, 'triangle', null, musicBus);
  }

  function pump() {
    while (nextTime < ctx.currentTime + 0.25) {
      scheduleStep(step, nextTime);
      step++;
      nextTime += STEP;
    }
  }

  return {
    unlock() { ensure(); },
    startMusic() {
      if (musicRunning || !ensure()) return;
      musicRunning = true;
      nextTime = ctx.currentTime + 0.1;
      step = 0;
      timer = setInterval(pump, 60);
    },
    setMusicLevel(v) {
      musicLevel = v;
      if (musicBus) musicBus.gain.value = v;
    },
    setMuted(m) {
      muted = m;
      if (master) master.gain.value = m ? 0 : 0.5;
    },
    move() { blip(660, 0.04, 0.08); },
    select() { blip(523, 0.07, 0.12); setTimeout(() => blip(784, 0.1, 0.12), 70); },
    back() { blip(440, 0.07, 0.1, 'square', 330); },
    deny() { blip(160, 0.12, 0.12, 'square'); },
    toggle() { blip(880, 0.05, 0.1); },
    haul() { for (let i = 0; i < 3; i++) setTimeout(() => blip(95 + i * 12, 0.14, 0.12, 'triangle', 70), 450 + i * 190); },
    dance() { [392, 494, 587, 494, 392, 494, 659, 587].forEach((f, i) => setTimeout(() => blip(f, 0.09, 0.08, 'square'), i * 125)); },
    gold() { [784, 988, 1175, 1568].forEach((f, i) => setTimeout(() => blip(f, 0.22, 0.06, 'triangle'), 300 + i * 330)); },
    growl() { blip(110 + Math.random() * 50, 0.05, 0.06, 'sawtooth'); },
    laugh() { for (let i = 0; i < 4; i++) setTimeout(() => blip(260 - i * 30, 0.1, 0.09, 'sawtooth', 200 - i * 28), i * 110); },
    hit() { blip(300, 0.16, 0.13, 'square', 90); },
    nooo() { blip(330, 1.3, 0.12, 'sawtooth', 70); },
    pop() { blip(180, 0.09, 0.2, 'square', 900); setTimeout(() => blip(1200, 0.2, 0.07, 'triangle', 300), 80); },
    talk() { blip(330 + Math.random() * 110, 0.035, 0.05, 'square'); },

    // a soft noise tick; sand is duller than grass
    step(surface) {
      if (muted || !ensure()) return;
      const t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      src.playbackRate.value = 0.8 + Math.random() * 0.4;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = surface === 'sand' ? 700 : 1500;
      f.Q.value = 0.9;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(surface === 'sand' ? 0.09 : 0.07, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
      src.connect(f); f.connect(g); g.connect(master);
      src.start(t, Math.random() * 1.5);
      src.stop(t + 0.09);
    },

    // looping surf: filtered noise whose volume slowly swells and fades
    startWaves() {
      if (waves || !ensure()) return;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      src.loop = true;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 420;
      const g = ctx.createGain();
      g.gain.value = 0.05;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.11;
      const depth = ctx.createGain();
      depth.gain.value = 0.035;
      lfo.connect(depth); depth.connect(g.gain);
      src.connect(lp); lp.connect(g); g.connect(master);
      src.start(); lfo.start();
      waves = { src, lfo };
    },
    stopWaves() {
      if (!waves) return;
      waves.src.stop();
      waves.lfo.stop();
      waves = null;
    },
  };
})();
