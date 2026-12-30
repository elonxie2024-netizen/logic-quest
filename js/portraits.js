// Big pixel portraits with expressions: X, and the people at the dock. Both are drawn in code on a 50x50 grid (outline makes 52x52), 1 world pixel each.
// The letter is the serif X from maths books; the face sits where the two strokes cross.
const Portraits = (() => {
  const cache = {};
  const BODY = '#ff8a3d', LIGHT = '#ffb066', DARK = '#e8702a', INK = '#1a1a2e', WHITE = '#ffffff', PINK = '#ff6f7d';
  const N = 50;

  function bodyCanvas() {
    const c = document.createElement('canvas');
    c.width = N; c.height = N;
    const g = c.getContext('2d');
    const m = XShape.mask(N, { thick: 0.12, thin: 0.06 });
    const on = (x, y) => x >= 0 && y >= 0 && x < N && y < N && m[y * N + x];
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        if (!on(x, y)) continue;
        g.fillStyle = (!on(x - 1, y) || !on(x, y - 1)) ? LIGHT : (!on(x + 1, y) || !on(x, y + 1)) ? DARK : BODY;
        g.fillRect(x, y, 1, 1);
      }
    }
    return c;
  }

  // Face pieces as [x, y, w, h, colour]; colour defaults to ink, 'w' is white, 'p' is pink.
  // Small black dot eyes and simple mouths, sized to sit on the thick stroke with a margin around them.
  const FACES = {
    normal: [[21, 23, 2, 3], [28, 23, 2, 3], [23, 28, 1, 1], [24, 29, 4, 1], [28, 28, 1, 1]],
    squint: [[20, 25, 4, 1], [27, 25, 4, 1], [20, 22, 3, 1], [23, 23, 1, 1], [26, 23, 1, 1], [27, 22, 3, 1], [24, 29, 4, 1]],
    surprised: [[21, 22, 3, 4], [28, 22, 3, 4], [21, 19, 3, 1], [28, 19, 3, 1], [25, 29, 3, 3]],
    happy: [[20, 25, 1, 1], [21, 24, 2, 1], [23, 25, 1, 1], [27, 25, 1, 1], [28, 24, 2, 1], [30, 25, 1, 1],
      [23, 28, 1, 1], [24, 29, 4, 1], [28, 28, 1, 1]],
    worried: [[21, 24, 2, 3], [28, 24, 2, 3], [20, 22, 2, 1], [22, 21, 2, 1], [27, 21, 2, 1], [29, 22, 2, 1],
      [24, 30, 2, 1], [26, 29, 1, 1], [27, 30, 2, 1]],
    tipped: [[20, 23, 1, 1], [22, 23, 1, 1], [21, 24, 1, 1], [20, 25, 1, 1], [22, 25, 1, 1],
      [27, 23, 1, 1], [29, 23, 1, 1], [28, 24, 1, 1], [27, 25, 1, 1], [29, 25, 1, 1],
      [24, 29, 1, 1], [25, 28, 1, 1], [26, 29, 1, 1], [27, 28, 1, 1], [28, 29, 1, 1]],
  };
  // frown1..frown6: the same small eyes, brows that slant harder toward the middle and a mouth that sags further
  for (let k = 1; k <= 6; k++) {
    const f = [];
    const eyeH = k >= 3 ? 2 : 3, eyeY = k >= 3 ? 24 : 23;
    f.push([21, eyeY, 2, eyeH], [28, eyeY, 2, eyeH]);
    const len = k >= 4 ? 4 : 3, slope = Math.min(k, 4) / 3, bh = k >= 5 ? 2 : 1;
    for (let i = 0; i < len; i++) {
      const y = 20 + Math.round(i * slope) + (k >= 2 ? 1 : 0);
      f.push([19 + i, y, 1, bh], [32 - i - 1 + 0, y, 1, bh]);
    }
    f.push([24, 29, 4, 1]);                       // mouth: flat centre, corners drooping further each level
    const drop = Math.min(1 + Math.floor(k / 2), 3);
    for (let d = 1; d <= drop; d++) f.push([24 - d, 29 + d, 1, 1], [27 + d, 29 + d, 1, 1]);
    FACES['frown' + k] = f;
  }
  // reading: half-closed eyes moving along a line
  for (let i = 0; i < 3; i++) FACES['read' + i] = [[20 + i, 25, 2, 2], [27 + i, 25, 2, 2], [20, 23, 3, 1], [28, 23, 3, 1], [24, 29, 4, 1]];
  const COLORS = { w: WHITE, p: PINK };

  // ---- ordinary people: a close look at the same description their little figure is drawn from (folk.js) ----
  // A look is { brow: [inner, outer, lift of the right one], eye, mouth, more }. Brows: how far down each end sits.
  const LOOKS = {
    proud: { brow: [-2, -1], eye: 'shut', mouth: 'smile' },
    caught: { brow: [-3, 0], eye: 'side', mouth: 'wave', more: 'sweat' },
    shrug: { brow: [-2, -3], eye: 'half', mouth: 'crooked' },
    doubtful: { brow: [0, 0, -4], eye: 'side', mouth: 'tilt' },
    hush: { brow: [-2, -2], eye: 'side', mouth: 'dot', more: 'finger' },
    thrilled: { brow: [-3, -3], eye: 'shine', mouth: 'laugh' },
    determined: { brow: [2, -1], eye: 'open', mouth: 'grin' },
    tired: { brow: [-1, 1], eye: 'low', mouth: 'flat', more: 'bags' },
    unimpressed: { brow: [0, 0], eye: 'half', mouth: 'flat' },
    fuming: { brow: [3, -1], eye: 'open', mouth: 'teeth', more: 'steam' },
    haunted: { brow: [-3, 0], eye: 'tiny', mouth: 'gape' },
    fedup: { brow: [2, 0], eye: 'half', mouth: 'shout' },
    smug: { brow: [0, -2, -2], eye: 'half', mouth: 'smirk' },
    sly: { brow: [1, -1, -2], eye: 'side', mouth: 'smirk' },
    outraged: { brow: [3, -2], eye: 'wide', mouth: 'shout' },
    blank: { brow: [0, 0], eye: 'open', mouth: 'flat' },
    puzzled: { brow: [-1, 0, -4], eye: 'open', mouth: 'dot' },
    stubborn: { brow: [2, 1], eye: 'half', mouth: 'pout' },
    patient: { brow: [-1, -1], eye: 'shut', mouth: 'thin' },
    strain: { brow: [3, 0], eye: 'twitch', mouth: 'teeth', more: 'vein' },
  };
  // The raised hand, a letter per pixel: o edge, k crease, l light, s skin, d shade, n nail, c cuff, p sleeve, q sleeve in shade.
  const HAND = [
    '......oo', '.....ollo', '....ollsdo', '....olssdo', '....olssdo', '....olssdo', '....olssdo', '....olssdo', '....olssdoooo',
    '..ooslssdlllso', '.olssslssdsssdo', '.olsssslskkkkko', '.olsssllllllnndo', '.olsssssssssnndo', '.olsssdddddddddo', '.olssskllllssdo',
    '.olssskkkkkkkkdo', '..olsskllllssdo', '..oossssssdddo', '....ossssddoo', '...occccccccqo', '...opppppppqqo', '...opppppppqqo',
  ];
  function someone(o, look) {
    const c = document.createElement('canvas'); c.width = N; c.height = N;
    const g = c.getContext('2d'), mix = Folk.mix, R = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    const L = LOOKS[look] || LOOKS.blank, dark = '#1c1014', skin = o.skin, sh = mix(skin, INK, 0.2), li = mix(skin, '#ffffff', 0.18), hair = o.hair, hs = mix(hair, INK, 0.35), hl = mix(hair, '#ffffff', 0.18), cloth = o.shirt, cs = mix(cloth, INK, 0.28), hat = o.hat, wide = o.big ? 2 : 0;
    const kid = o.small, thin = kid || o.fem; if (kid) g.translate(0, 6);
    // what they carry, behind them
    if (o.spear) { R(5, 10, 2, 40, '#8a5a30'); R(4, 2, 4, 8, '#c8d0e0'); R(5, 0, 2, 2, '#c8d0e0'); R(4, 2, 1, 8, '#ffffff'); }
    if (o.sack) { R(34, 24, 14, 26, '#c9a878'); R(36, 22, 10, 2, '#e8d0a4'); R(45, 26, 3, 24, '#a8845a'); R(36, 30, 5, 1, '#a8845a'); }
    // shoulders
    for (let y = 39; y < N; y++) { const w = Math.min((kid ? 14 : 19) + wide, (kid ? 8 : 10) + wide + (y - 39) * 2); R(25 - w, y, w * 2, 1, cloth); R(25 + w - 5, y, 5, 1, cs); }
    R(20, 34, 10, 7, sh); R(21, 41, 8, 1, sh);
    for (let i = 0; i < 6; i++) { R(18 + i, 39 + i, 2, 2, o.trim); R(30 - i, 39 + i, 2, 2, o.trim); }
    if (o.apron) { R(16, 45, 18, 5, '#fff4dc'); R(14, 40, 3, 10, '#fff4dc'); R(33, 40, 3, 10, '#e4d2ae'); R(16, 45, 18, 1, '#d9c4a0'); }
    if (o.sack) { R(33, 39, 3, 11, '#8a6238'); }
    // head
    R(15, 9, 20, 27, skin); R(14, 11, 22, 23, skin); R(17, 36, 16, 1, skin); R(33, 11, 3, 23, sh); R(32, 34, 3, 2, sh); R(15, 12, 1, 16, li);
    R(12, 21, 2, 6, skin); R(36, 21, 2, 6, sh); R(13, 23, 1, 2, sh);
    // hair: over the forehead, down the sides
    if (o.long) { R(10, 14, 5, 24, hair); R(35, 14, 5, 24, hs); R(11, 38, 4, 2, hair); R(35, 38, 4, 2, hs); R(11, 16, 1, 20, hl); }
    if (hat === 'bald') { R(16, 6, 18, 3, skin); R(18, 5, 14, 1, skin); R(18, 7, 6, 1, li); R(18, 8, 3, 1, li); R(32, 7, 3, 4, sh); R(12, 17, 3, 6, hair); R(35, 17, 3, 6, hs); }
    else { R(14, 7, 22, 7, hair); R(16, 5, 18, 2, hair); R(13, 10, 3, 11, hair); R(34, 10, 3, 11, hs); R(17, 6, 10, 1, hl); R(18, 14, 4, 1, hair); R(25, 14, 6, 1, hair); R(31, 9, 5, 4, hs); }
    // beard: all round the mouth
    if (o.beard) {
      R(14, 26, 3, 9, hair); R(33, 26, 3, 9, hs); R(16, 29, 18, 7, hair); R(16, 36, 18, 2, hair); R(18, 38, 14, 2, hair); R(21, 40, 8, 1, hs); R(29, 35, 5, 3, hs); R(18, 28, 14, 1, hair); R(17, 36, 6, 1, hl);
      R(19, 30, 12, 5, sh);
    }
    R(23, 25, 4, 2, sh); R(23, 24, 1, 1, li); R(25, 21, 1, 4, sh);                // nose
    // eyes: whites with a dark middle
    const eye = L.eye;
    for (const s of [0, 1]) {
      const x = s ? 28 : 17, W = 5;
      if (eye === 'shut') { R(x, 23, 1, 1, dark); R(x + 1, 22, 3, 1, dark); R(x + 4, 23, 1, 1, dark); continue; }
      if (eye === 'twitch' && s) { R(x, 22, W, 1, dark); R(x + 1, 21, 3, 1, sh); R(x + 1, 23, 3, 1, sh); R(x + 5, 21, 1, 1, dark); R(x + 5, 23, 1, 1, dark); continue; }
      const tall = { wide: 6, tiny: 6, shine: 6, half: 3, low: 2, twitch: 6 }[eye] || 5, y = 25 - tall;
      R(x, y, W, tall, '#ffffff'); R(x, y - 1, W, 1, dark);
      if (eye === 'tiny' || eye === 'twitch') R(x + 2, y + 2, 1, 2, dark);
      else if (eye === 'shine') { R(x + 1, y + 1, 3, 5, dark); R(x + 1, y + 1, 2, 2, '#ffffff'); R(x + 3, y + 4, 1, 1, '#ffffff'); }
      else { const a = eye === 'side' ? 3 : 1 + s; R(x + a, y + (tall > 3 ? 1 : 0), 2, Math.min(3, tall), dark); }
      if (eye === 'half' || eye === 'low') { R(x, y - 3, W, 2, sh); }
    }
    if (o.fem && eye !== 'shut') { R(16, 20, 1, 2, dark); R(33, 20, 1, 2, dark); }      // lashes
    // brows
    const bc = o.beard && hair === '#c9c2b8' ? '#8f887e' : mix(hair, dark, 0.45);
    for (const s of [0, 1]) for (let i = 0; i < 7; i++) { const k = i / 6, y = 17 + Math.round(L.brow[1] + (L.brow[0] - L.brow[1]) * k) + (s && L.brow[2] || 0); R(s ? 34 - i : 15 + i, y + (thin ? 1 : 0), 1, thin ? 1 : 2, bc); }
    // mouth
    const M = (a, b, w, h, col) => R(a, b + (o.beard ? 1 : 0), w, h, col || dark), red = '#b8433c';
    ({
      smile() { M(20, 30, 1, 1); M(21, 31, 8, 1); M(29, 30, 1, 1); },
      wave() { for (let i = 0; i < 11; i++) M(20 + i, 31 + [0, 0, 1, 1][i % 4], 1, 1); },
      crooked() { M(20, 32, 4, 1); M(24, 31, 4, 1); M(28, 30, 2, 1); },
      tilt() { M(21, 32, 3, 1); M(24, 31, 5, 1); },
      dot() { M(23, 30, 4, 3); M(24, 31, 2, 1, red); },
      laugh() { M(19, 29, 12, 2); M(20, 31, 10, 2); M(22, 33, 6, 1); M(20, 29, 10, 1, '#ffffff'); M(22, 32, 6, 1, red); },
      grin() { M(20, 29, 1, 1); M(20, 30, 10, 3); M(29, 29, 1, 1); M(21, 30, 8, 2, '#ffffff'); },
      flat() { M(21, 31, 8, 1); },
      thin() { M(20, 30, 1, 1); M(21, 31, 3, 1); M(26, 31, 3, 1); M(24, 31, 2, 1); M(29, 30, 1, 1); M(22, 33, 6, 1, sh); },
      teeth() { M(19, 29, 12, 5); M(20, 30, 10, 3, '#ffffff'); M(20, 31, 10, 1, '#b8b0b4'); for (const x of [22, 25, 28]) M(x, 30, 1, 3, '#b8b0b4'); },
      gape() { M(22, 29, 6, 5); M(23, 28, 4, 1); M(23, 32, 4, 1, red); },
      shout() { M(20, 29, 10, 5); M(21, 28, 8, 1); M(21, 29, 8, 1, '#ffffff'); M(22, 32, 6, 2, red); },
      smirk() { M(21, 32, 6, 1); M(27, 31, 2, 1); M(29, 30, 1, 1); M(30, 29, 1, 1); },
      pout() { M(21, 32, 1, 1); M(22, 31, 6, 1); M(28, 32, 1, 1); M(23, 33, 4, 1, sh); },
    })[L.mouth]();
    // hats, the same ones they wear in the street
    const T = o.trim, ts = mix(T, INK, 0.3), tl = mix(T, '#ffffff', 0.3);
    if (hat === 'straw') { R(4, 12, 42, 2, '#c99c48'); R(5, 10, 40, 2, '#f3dc94'); R(13, 2, 24, 8, '#f3dc94'); R(15, 0, 20, 2, '#f3dc94'); R(13, 7, 24, 3, T); R(32, 1, 5, 6, '#e8c56e'); for (let i = 6; i < 44; i += 4) R(i, 11, 2, 1, '#e8c56e'); }
    if (hat === 'wide') { R(3, 12, 44, 2, ts); R(4, 10, 42, 2, T); R(13, 2, 24, 8, T); R(15, 0, 20, 2, tl); R(13, 8, 24, 2, ts); R(32, 2, 5, 6, ts); }
    if (hat === 'wrap') { R(11, 7, 28, 7, T); R(13, 3, 24, 4, T); R(17, 1, 16, 2, T); for (let i = 0; i < 22; i++) R(13 + i, 11 - Math.round(i * 0.35), 3, 1, tl); for (let i = 0; i < 16; i++) R(20 + i, 13 - Math.round(i * 0.3), 3, 1, ts); R(24, 0, 5, 2, tl); }
    if (hat === 'scarf') { R(13, 4, 24, 8, T); R(16, 2, 18, 2, T); R(11, 8, 4, 30, T); R(35, 8, 4, 30, ts); R(13, 36, 24, 5, T); R(29, 37, 8, 4, ts); R(17, 3, 10, 1, tl); R(12, 12, 1, 22, tl); R(18, 40, 14, 2, ts); }
    if (hat === 'cap') { R(13, 3, 24, 9, T); R(16, 1, 18, 2, T); R(12, 11, 26, 3, ts); R(11, 13, 28, 1, ts); R(16, 2, 10, 1, tl); R(32, 3, 5, 8, mix(T, INK, 0.15)); R(24, 0, 3, 1, ts); }
    if (hat === 'captain') { R(9, 1, 32, 6, '#fff8e6'); R(11, 0, 28, 1, '#ffffff'); R(34, 2, 7, 5, '#d9d2c0'); R(13, 7, 24, 4, '#274a78'); R(12, 11, 26, 3, dark); R(14, 11, 12, 1, '#4a4658'); R(22, 3, 6, 6, '#ffd23f'); R(24, 4, 2, 4, '#b8860b'); R(23, 5, 4, 1, '#b8860b'); }
    if (hat === 'guard') { R(12, 5, 26, 8, '#8a93a8'); R(15, 3, 20, 2, '#b8c0d0'); R(12, 12, 26, 2, '#5f6880'); R(15, 5, 4, 6, '#b8c0d0'); R(11, 13, 4, 12, '#8a93a8'); R(35, 13, 4, 12, '#6e7790'); R(23, 0, 5, 4, '#c8433a'); R(27, 0, 4, 2, '#c8433a'); }
    // and the rest of the look
    if (L.more === 'sweat') { R(38, 15, 2, 2, '#8fd8ff'); R(37, 17, 4, 4, '#8fd8ff'); R(38, 21, 2, 1, '#5ab0e0'); R(38, 17, 1, 2, '#ffffff'); }
    if (L.more === 'finger') {   // one finger up against the lips, the rest curled under the thumb
      const deep = '#35141c', key = { o: mix(skin, deep, 0.75), k: mix(skin, deep, 0.38), l: li, s: skin, d: sh, n: '#ffe6d0', c: mix(cloth, '#ffffff', 0.25), p: cloth, q: cs };
      R(20, 31, 10, 1, dark); R(21, 32, 8, 1, mix(skin, red, 0.45));
      HAND.forEach((row, j) => [...row].forEach((ch, i) => { if (key[ch]) R(18 + i, 27 + j, 1, 1, key[ch]); }));
    }
    if (L.more === 'bags') { R(17, 26, 5, 1, mix(skin, INK, 0.35)); R(28, 26, 5, 1, mix(skin, INK, 0.35)); }
    if (L.more === 'steam') for (const [x, y] of [[3, 14], [42, 14]]) { R(x + 1, y, 4, 5, '#f2eef4'); R(x, y + 1, 6, 3, '#f2eef4'); R(x + 1, y + 6, 2, 2, '#d8d0dc'); }
    if (L.more === 'vein') { const v = '#d8323c'; R(37, 11, 3, 1, v); R(39, 9, 1, 3, v); R(41, 9, 1, 3, v); R(41, 11, 3, 1, v); R(37, 13, 3, 1, v); R(39, 13, 1, 3, v); R(41, 13, 3, 1, v); R(41, 13, 1, 3, v); R(16, 27, 4, 2, mix(skin, '#e0403a', 0.5)); R(30, 27, 4, 2, mix(skin, '#e0403a', 0.5)); }
    return c;
  }

  function letter(face) {
    const base = bodyCanvas();
    const g = base.getContext('2d');
    for (const [x, y, w, h, c] of FACES[face] || FACES.normal) {
      if (!w || !h) continue;
      g.fillStyle = COLORS[c] || INK;
      g.fillRect(x, y, w, h);
    }
    return base;
  }

  // face: one of X's, or "who:look" for somebody at the dock (crowd.js knows who that is)
  function build(face) {
    const [whose, look] = face.split(':'), base = look ? someone(Crowd.person(whose), look) : letter(face), g = base.getContext('2d');
    // dark outline around it all, one pixel thick
    const id = g.getImageData(0, 0, N, N).data;
    const solid = (x, y) => x >= 0 && y >= 0 && x < N && y < N && id[(y * N + x) * 4 + 3] > 0;
    const out = document.createElement('canvas');
    out.width = 52; out.height = 52;
    const og = out.getContext('2d');
    og.fillStyle = INK;
    for (let y = -1; y <= N; y++) {
      for (let x = -1; x <= N; x++) {
        if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) og.fillRect(x + 1, y + 1, 1, 1);
      }
    }
    og.drawImage(base, 1, 1);

    if (face !== 'tipped') return out;   // a tipped-over X sits lower in the frame
    const low = document.createElement('canvas');
    low.width = 52; low.height = 52;
    low.getContext('2d').drawImage(out, 0, 3);
    return low;
  }

  // x, y is the top-left of a 52x52 area
  function draw(g, face, x, y) {
    if (face === 'puff') { g.drawImage(Monster.portrait(), x, y); return; }
    if (face === 'mad') { Monster.hot(true); g.drawImage(Monster.portrait(), x, y); Monster.hot(false); Monster.bump(g, x + 27, y + 15, 1.5); return; }
    if (!cache[face]) cache[face] = build(face);
    g.drawImage(cache[face], x, y);
  }

  return { draw, faces: Object.keys(FACES), looks: Object.keys(LOOKS) };
})();
