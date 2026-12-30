// Tiny chiptune sound: UI blips, a looping title tune, footsteps and ocean waves.
// Everything is synthesized, so there are no audio files.
const Sound = (() => {
  let ctx = null;
  let master = null;
  let musicBus = null;
  let sfxBus = null;
  let musicVol = null, sfxVol = null;                // the player's own two sliders, after everything else
  const MASTER = 0.4, SFX = 0.5;                     // the overall level, and the effects next to the music
  let noiseBuf = null;
  let muted = false;
  let musicLevel = 0.8;
  const NORMAL = 5, volume = { music: NORMAL, sounds: NORMAL };       // slider positions, 0-10; NORMAL is the mix as it was written
  const loud = (v) => Math.pow(v / NORMAL, 1.5);      // silent at 0, about 9 dB up at 10
  let musicRunning = false;
  let timer = null;
  let nextTime = 0;
  let step = 0;
  let waves = null, harbor = null;

  // ---- the music: a written piece, about a minute and three quarters, then round again ----
  const STEP = 0.27;                                 // seconds per eighth note
  const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const midi = (s) => NOTE[s[0]] + (s[1] === '#' ? 1 : s[1] === 'b' ? -1 : 0) + 12 * (+s[s.length - 1] + 1);
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const CHORDS = { C: [72, 76, 79], Am: [69, 72, 76], F: [65, 69, 72], G: [67, 71, 74], Em: [64, 67, 71], Dm: [62, 65, 69], Bb: [65, 70, 74], Gm: [62, 67, 70], A: [64, 69, 73] };
  const ROOTS = { C: 48, Am: 45, F: 41, G: 43, Em: 40, Dm: 38, Bb: 46, Gm: 43, A: 45 };
  // one bar per string, eight eighth notes each; a dot lets the note before it ring on, a dash is silence
  const TUNES = {
    home: { chords: 'C Am F G C Am F C', bars: ['G5 . . . E5 . G5 .', 'A5 . . . E5 . C5 .', 'F5 . . . A5 . C6 .', 'B5 . A5 . G5 . . .',
      'G5 . . . E5 . G5 .', 'A5 . . . C6 . B5 A5', 'A5 . G5 . F5 . E5 D5', 'E5 . D5 . C5 . . .'] },
    away: { chords: 'F G Em Am F G C C', bars: ['C6 . . A5 . . F5 .', 'D6 . . B5 . . G5 .', 'B5 . . G5 . . E5 .', 'C6 . B5 . A5 . . .',
      'A5 . . C6 . . A5 .', 'B5 . . D6 . . B5 .', 'C6 . . . G5 . E5 .', 'C5 . . . - . . .'] },
    calm: { chords: 'Am F C G Am F Dm G', bars: ['E5 . . . . . . .', 'F5 . . . C5 . . .', 'E5 . . . G5 . . .', 'D5 . . . . . . .',
      'E5 . . . . . A5 .', 'A5 . . . G5 . F5 .', 'F5 . . . D5 . F5 .', 'G5 . . . . . . .'] },
    // the town at the dock: quicker, in a minor key, for a street full of people
    market: { chords: 'Dm Dm Gm A Dm Bb A Dm', bars: ['D5 . E5 F5 . E5 D5 .', 'A5 . . F5 . . D5 .', 'G5 . F5 . D5 . G5 .', 'E5 . . C#5 . . A4 .',
      'D5 . E5 F5 . G5 A5 .', 'Bb5 . . A5 . . F5 .', 'G5 . F5 . E5 . C#5 .', 'D5 . . . - . . .'] },
    street: { chords: 'F C Bb A F C A Dm', bars: ['A5 . . C6 . . A5 .', 'G5 . . E5 . . C5 .', 'D5 . F5 . Bb5 . A5 .', 'A5 . G5 . E5 . . .',
      'A5 . . C6 . . A5 .', 'G5 . A5 . G5 . E5 .', 'F5 . E5 . C#5 . E5 .', 'D5 . . . . . - .'] },
    shade: { chords: 'Dm Bb F C Gm Dm A A', bars: ['A5 . . . . . F5 .', 'D5 . . . . . . .', 'C5 . . . F5 . A5 .', 'G5 . . . . . . .',
      'Bb5 . . . A5 . G5 .', 'A5 . . . F5 . . .', 'E5 . . . G5 . . .', 'C#5 . . . . . . .'] },
  };
  for (const k in TUNES) { TUNES[k].chords = TUNES[k].chords.split(' '); TUNES[k].notes = TUNES[k].bars.join(' ').split(' '); }
  // the running notes underneath: which chord note on each eighth (3 = the lowest one an octave up, null = none)
  const ARPS = [[0, 1, 2, 1, 0, 1, 2, 1], [0, 2, 1, 2, 0, 2, 1, 2], [0, 1, 2, 3, 2, 1, 2, 1], [0, null, null, 1, null, null, 2, null]];
  // the order it's played in: which running pattern, whether the shaker plays, whether a second voice sings below
  const ISLAND = [
    { tune: 'home', arp: 0 }, { tune: 'home', arp: 1, beat: true, second: true }, { tune: 'away', arp: 2, beat: true },
    { tune: 'home', arp: 0, beat: true, second: true }, { tune: 'calm', arp: 3 }, { tune: 'away', arp: 1, beat: true, second: true },
  ];
  const TOWN = [
    { tune: 'market', arp: 1, beat: true }, { tune: 'market', arp: 2, beat: true, second: true }, { tune: 'street', arp: 0, beat: true },
    { tune: 'market', arp: 1, beat: true, second: true }, { tune: 'shade', arp: 3 }, { tune: 'street', arp: 2, beat: true, second: true },
  ];
  const PLACES = { island: { form: ISLAND, beat: STEP }, port: { form: TOWN, beat: 0.235 } };
  let music = 'island', FORM = ISLAND, BEAT = STEP;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : MASTER;
      master.connect(ctx.destination);
      musicBus = ctx.createGain();
      musicBus.gain.value = musicLevel;
      musicVol = ctx.createGain(); musicVol.gain.value = loud(volume.music);
      sfxVol = ctx.createGain(); sfxVol.gain.value = loud(volume.sounds);
      musicBus.connect(musicVol); musicVol.connect(master); sfxVol.connect(master);
      // every effect goes through here: quieter than the music, with the harsh top taken off
      sfxBus = ctx.createGain(); sfxBus.gain.value = SFX;
      const soft = ctx.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 2200; soft.Q.value = 0.3;
      sfxBus.connect(soft); soft.connect(sfxVol);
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
    g.connect(out || sfxBus);
    o.start(t);
    o.stop(t + dur + 0.03);
  }

  function blip(freq, dur, vol, type, slideTo) {
    if (muted || !ensure()) return;
    tone(freq, ctx.currentTime, dur || 0.06, vol || 0.12, type || 'triangle', slideTo);
  }

  // a short breath of noise around one pitch
  function hush(freq, q, vol, dur) {
    if (muted || !ensure()) return;
    const t = ctx.currentTime, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.value = freq * (0.9 + Math.random() * 0.2); f.Q.value = q;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(sfxBus);
    src.start(t, Math.random() * 1.5); src.stop(t + dur + 0.02);
  }

  function scheduleStep(i, t) {
    const part = FORM[Math.floor(i / 64) % FORM.length], T = TUNES[part.tune], pass = Math.floor(i / (64 * FORM.length));
    const at = i % 64, bar = at >> 3, pos = at % 8, name = T.chords[bar], chord = CHORDS[name];
    if (pos % 2) t += 0.018;                                            // a slight lilt instead of clockwork
    const accent = pos === 0 ? 1.15 : pos === 4 ? 1.05 : 0.9;
    const pat = part.arp === 3 ? ARPS[3] : ARPS[(part.arp + pass) % 3], n = pat[pos];      // the pattern shifts each time round
    if (n !== null) tone(mtof(n === 3 ? chord[0] + 12 : chord[n]), t, BEAT * (part.arp === 3 ? 2.6 : 0.9), 0.026 * accent, part.arp === 3 ? 'triangle' : 'square', null, musicBus);

    const root = ROOTS[name];
    if (pos === 0) tone(mtof(root), t, BEAT * (part.arp === 3 ? 6 : 2.6), 0.12, 'triangle', null, musicBus);
    else if (pos === 4 && part.arp !== 3) tone(mtof(bar % 2 ? root + 7 : root), t, BEAT * 1.8, 0.1, 'triangle', null, musicBus);
    else if (pos === 7 && part.beat) tone(mtof(root + 7), t, BEAT * 0.8, 0.06, 'triangle', null, musicBus);
    if (part.beat && pos % 2) shaker(t, pos === 3 || pos === 7 ? 0.022 : 0.012);

    const note = T.notes[at];
    if (note === '.' || note === '-') return;
    let len = 1;
    while (len < 8 && T.notes[at + len] === '.') len++;
    const m = midi(note), dur = BEAT * Math.min(len + 0.6, 6);
    tone(mtof(m), t, dur, 0.075 * accent, 'triangle', null, musicBus);
    tone(mtof(m), t + BEAT * 1.5, dur * 0.7, 0.016, 'triangle', null, musicBus);            // a faint echo
    if (part.second && len > 1) {                                       // the nearest chord note underneath
      let low = m - 3;
      while (!chord.some((c) => (c - low) % 12 === 0)) low--;
      tone(mtof(low), t, dur, 0.032, 'triangle', null, musicBus);
    }
  }

  function shaker(t, vol) {
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuf; f.type = 'highpass'; f.frequency.value = 5000;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    src.connect(f); f.connect(g); g.connect(musicBus);
    src.start(t, 0.3); src.stop(t + 0.06);
  }

  function pump() {
    if (nextTime < ctx.currentTime) nextTime = ctx.currentTime + 0.05;   // the tab was asleep: carry on from here instead of rushing to catch up
    while (nextTime < ctx.currentTime + 0.25) {
      scheduleStep(step, nextTime);
      step++;
      nextTime += BEAT;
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
    // which place's music: 'island' or 'port'. A new one begins from its start, after a breath
    setPlace(place) {
      if (place === music) return;
      music = place; FORM = PLACES[place].form; BEAT = PLACES[place].beat; step = 0;
      if (musicRunning && ctx) nextTime = ctx.currentTime + 0.7;
    },
    place: () => music,
    setMusicLevel(v) {
      musicLevel = v;
      if (musicBus) musicBus.gain.value = v;
    },
    // which: 'music' or 'sounds'; v: 0-10. A very short slide to the new level, so it never clicks
    setVolume(which, v) {
      volume[which] = v;
      const node = which === 'music' ? musicVol : sfxVol;
      if (!node) return;
      const t = ctx.currentTime, g = node.gain, now = g.value;
      g.cancelScheduledValues(t); g.setValueAtTime(now, t); g.linearRampToValueAtTime(loud(v), t + 0.03);
    },
    setMuted(m) {
      muted = m;
      if (master) master.gain.value = m ? 0 : MASTER;
    },
    move() { blip(660, 0.05, 0.08); },
    select() { blip(523, 0.07, 0.12); setTimeout(() => blip(784, 0.1, 0.12), 70); },
    back() { blip(440, 0.08, 0.12, 'triangle', 330); },
    deny() { blip(160, 0.14, 0.16, 'triangle', 130); },
    toggle() { blip(880, 0.05, 0.1); },
    inflate() { [150, 190, 240].forEach((f, i) => setTimeout(() => blip(f, 0.12, 0.1, 'triangle', f * 1.4), 80 + i * 100)); },
    deflate() { blip(420, 1.4, 0.09, 'triangle', 90); },
    dance() { [392, 494, 587, 494, 392, 494, 659, 587].forEach((f, i) => setTimeout(() => blip(f, 0.1, 0.08, 'square'), i * 125)); },
    gold() { [784, 988, 1175, 1568].forEach((f, i) => setTimeout(() => blip(f, 0.22, 0.06, 'triangle'), 300 + i * 330)); },
    toss() { blip(260, 0.22, 0.08, 'triangle', 620); },
    plop() { blip(520, 0.12, 0.12, 'triangle', 170); setTimeout(() => blip(300, 0.16, 0.08, 'triangle', 640), 90); },
    bonk() { blip(620, 0.09, 0.16, 'square', 240); setTimeout(() => blip(330, 0.18, 0.08, 'triangle', 280), 70); },
    crunch() { blip(210, 0.07, 0.14, 'sawtooth', 90); setTimeout(() => blip(170, 0.1, 0.12, 'sawtooth', 70), 90); },
    growl() { blip([110, 123, 98][Math.floor(Math.random() * 3)], 0.06, 0.05, 'sawtooth'); },
    laugh() { for (let i = 0; i < 4; i++) setTimeout(() => blip(260 - i * 30, 0.1, 0.09, 'sawtooth', 200 - i * 28), i * 110); },
    hit() { blip(300, 0.16, 0.13, 'square', 90); },
    nooo() { blip(330, 1.3, 0.12, 'sawtooth', 70); },
    pop() { blip(180, 0.09, 0.2, 'square', 900); setTimeout(() => blip(1200, 0.2, 0.07, 'triangle', 300), 80); },
    talk() { blip([294, 330, 294, 262][Math.floor(Math.random() * 4)], 0.055, 0.07, 'triangle'); },   // a few close notes, so it sounds like one voice

    // walking up to things: leaves, water, a coconut landing, claws
    rustle() { hush(1900, 0.7, 0.05, 0.22); },
    splash(k) { hush(900, 0.5, 0.07 * (k || 1), 0.3); blip(420, 0.09, 0.04 * (k || 1), 'triangle', 700); },
    thud() { blip(150, 0.12, 0.1, 'triangle', 80); },
    knock(f) { blip(f || 210, 0.07, 0.11, 'triangle', (f || 210) * 0.6); },
    clink() { blip(1180, 0.12, 0.05, 'triangle'); setTimeout(() => blip(1420, 0.16, 0.035, 'triangle'), 60); },
    clack() { blip(900, 0.03, 0.05); setTimeout(() => blip(760, 0.03, 0.05), 90); },

    // a soft noise tick; sand is duller than grass
    step(surface) {
      if (muted || !ensure()) return;
      const t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      src.playbackRate.value = 0.8 + Math.random() * 0.4;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = { sand: 700, stone: 1150, wood: 480 }[surface] || 1500;
      f.Q.value = 0.9;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(surface === 'sand' ? 0.09 : 0.07, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
      src.connect(f); f.connect(g); g.connect(sfxBus);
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
      const hush = ctx.createGain(); src.connect(lp); lp.connect(g); g.connect(hush); hush.connect(sfxBus);
      src.start(); lfo.start();
      waves = { src, lfo, hush };
    },
    // the ride to the mainland: everything goes quiet with the picture (k: 1 = as it was, 0 = silence)
    hush(k) { if (musicBus) musicBus.gain.value = musicLevel * k; if (waves) waves.hush.gain.value = k; },
    // a harbor full of people, far off: low noise that comes and goes like many voices at once. k: how near (0..1)
    startHarbor(quiet) {
      if (!quiet && musicRunning && ctx) { step = 64 * 2; nextTime = ctx.currentTime + 1.2; }     // the tune comes back with its travelling part
      if (harbor || !ensure()) return;
      const out = ctx.createGain(), parts = []; out.gain.value = 0; out.connect(sfxBus);
      for (const [f, q, v, rate, off] of [[260, 1.6, 0.5, 2.3, 0], [430, 2.2, 0.42, 3.1, 0.7], [690, 2.6, 0.24, 1.7, 1.3]]) {
        const src = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), dep = ctx.createGain();
        src.buffer = noiseBuf; src.loop = true; bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q; g.gain.value = v; lfo.frequency.value = rate; dep.gain.value = v * 0.55;
        lfo.connect(dep); dep.connect(g.gain); src.connect(bp); bp.connect(g); g.connect(out); src.start(0, off); lfo.start(); parts.push(src, lfo);
      }
      harbor = { out, parts };
    },
    setHarbor(k) { if (harbor) harbor.out.gain.value = 0.22 * k; },
    stopHarbor() { if (!harbor) return; harbor.parts.forEach((p) => p.stop()); harbor.out.disconnect(); harbor = null; },
    gull(k) { [0, 230, 430].forEach((d, i) => setTimeout(() => blip(1250 - i * 90, 0.2, 0.035 * k, 'triangle', 820 - i * 60), d)); },
    voice(k) { const f = 170 + Math.random() * 190; [0, 90, 190].slice(0, 2 + Math.floor(Math.random() * 2)).forEach((d) => setTimeout(() => blip(f * (0.9 + Math.random() * 0.25), 0.08, 0.03 * k, 'triangle'), d)); },
    bell(k) { blip(740, 1.2, 0.03 * k, 'triangle'); blip(1110, 0.8, 0.015 * k, 'triangle'); },
    stopWaves() {
      if (!waves) return;
      waves.src.stop();
      waves.lfo.stop();
      waves = null;
    },
  };
})();
