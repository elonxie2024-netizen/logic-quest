// Folk: ordinary people, drawn from a description of what they look like. They're as tall as you are and walk the same way.
//  - Folk.make({ skin, hair, shirt, trim, pants, hat, robe, apron, beard, long, big, small, load, jar }) gives a person
//  - Folk.draw(g, who, x, y, dir, frame, pose): feet at (x, y). dir 0 down, 1 left, 2 right, 3 up; frame 0-3; every picture is
//    painted once. shut: eyes closed. pose: 'none', 'carry' (something over the head), 'sack', 'basket', 'talk' (one hand up), 'hold' (arms forward), 'wide' (arms out to both sides, seen from the front)
const Folk = (() => {
  const INK = '#33181c', W = 26, H = 40, OX = 5, OY = 18;
  const SKIN = ['#f4c79a', '#d99a68', '#a86a42', '#7a4a30', '#eab58a'], HAIR = ['#2a1a18', '#5a3420', '#8a5a2a', '#c9c2b8', '#a8432a'];
  const CLOTH = ['#c8433a', '#2f8f9d', '#e0a030', '#3a6fb0', '#7a4a86', '#f3ead6', '#d9703a', '#5a6a80', '#d46a8a', '#4f8a5a'];
  const mix = (a, b, k) => { const n = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), p = n(a), q = n(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * k).toString(16).padStart(2, '0')).join(''); };

  function paint(o, dir, f, pose, shut) {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'); g.translate(OX, OY);
    let dy = 0;                                            // from the hips up: a pixel lower when a foot comes down
    const dip = f % 2 && pose !== 'talk' && pose !== 'wide' ? 1 : 0;
    const R = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y + dy, w, h); };
    const k = o.small ? 3 : 0, b = o.big ? 1 : 0, dk = mix(o.shirt, INK, 0.28), front = dir === 0 || dir === 3;
    const liftL = f === 1 ? 1 : 0, liftR = f === 3 ? 1 : 0, sw = f === 1 ? -1 : f === 3 ? 1 : 0, shoe = '#3a2622';
    const up = pose === 'carry', wide = pose === 'wide', fwd = pose === 'hold', wave = pose === 'talk' && f % 2 === 1;
    if (front) {
      if (o.robe) {
        R(5, 16 - liftL, 2, 2, shoe); R(9, 16 - liftR, 2, 2, shoe); dy = dip;
        R(4 - b, 9 + k, 8 + b * 2, 7 - k, o.shirt); R(3 - b, 15, 10 + b * 2, 1, o.trim); R(10 + b, 9 + k, 2, 6 - k, dk); R(4 - b, 12 + (k >> 1), 8 + b * 2, 1, o.trim);
      } else {
        R(5, 14, 3, 3 - liftL, o.pants); R(5, 16 - liftL, 3, 2, shoe); R(8, 14, 3, 3 - liftR, o.pants); R(8, 16 - liftR, 3, 2, shoe); dy = dip;
        R(4 - b, 9 + k, 8 + b * 2, 5 - k, o.shirt); R(10 + b, 9 + k, 2, 5 - k, dk); R(4 - b, 13, 8 + b * 2, 1, o.trim);
      }
      if (o.apron && dir === 0) { R(5, 10 + k, 6, 6 - k, '#fff4dc'); R(5, 15, 6, 1, '#d9c4a0'); }
      const arm = (x, s, high) => {
        if (wide) { R(x < 8 ? -3 : 12, 9 + k, 7, 2, o.shirt); R(x < 8 ? -3 : 12, 10 + k, 7, 1, dk); R(x < 8 ? -4 : 18, 6 + k, 2, 5, o.skin); return; }
        if (high) { R(x, 3 + k, 2, 7, o.shirt); R(x, 2 + k, 2, 2, o.skin); }
        else if (fwd) { R(x < 8 ? x + 1 : x - 1, 10 + k, 2, 3, dk); R(x < 8 ? x + 2 : x - 2, 12 + k, 2, 1, o.skin); }
        else { R(x, 9 + k + s, 2, 4 - (k >> 1), dk); R(x, 13 + s, 2, 1, o.skin); }
      };
      arm(2 - b, sw, up); arm(12 + b, wave ? 0 : -sw, up || wave);
      R(4, 2 + k, 8, 7, o.skin); R(11, 3 + k, 1, 6, mix(o.skin, INK, 0.18));
      if (o.hat !== 'bald') {
        if (dir === 0) { R(4, 1 + k, 8, 3, o.hair); R(4, 4 + k, 1, 3, o.hair); R(11, 4 + k, 1, 3, o.hair); }
        else { R(4, 1 + k, 8, 8, o.hair); R(6, 8 + k, 4, 1, o.skin); }
        if (o.long) { R(3, 4 + k, 2, 6, o.hair); R(11, 4 + k, 2, 6, o.hair); }
      }
      if (dir === 0) { if (shut) { R(6, 6 + k, 1, 1, mix(o.skin, INK, 0.5)); R(9, 6 + k, 1, 1, mix(o.skin, INK, 0.5)); } else { R(6, 5 + k, 1, 2, INK); R(9, 5 + k, 1, 2, INK); } if (o.beard) { R(5, 7 + k, 6, 2, o.hair); R(6, 9 + k, 4, 1, o.hair); } }
    } else {
      if (o.robe) {
        R(5 + sw, 16, 3, 2, shoe); R(8 - sw, 16, 3, 2 - (sw ? 1 : 0), shoe); dy = dip;
        R(5 - b, 9 + k, 6 + b * 2, 7 - k, o.shirt); R(4 - b, 15, 8 + b * 2, 1, o.trim); R(9 + b, 9 + k, 2, 6 - k, dk); R(5 - b, 12 + (k >> 1), 6 + b * 2, 1, o.trim);
      } else {
        if (f === 0 || f === 2) { R(6, 14, 4, 3, o.pants); R(5, 16, 5, 2, shoe); }
        else { const a = f === 1; R(4, 14, 3, a ? 3 : 2, o.pants); R(3, a ? 16 : 15, 4, 2, shoe); R(9, 14, 3, a ? 2 : 3, o.pants); R(9, a ? 15 : 16, 3, 2, shoe); }
        dy = dip;
        R(5 - b, 9 + k, 6 + b * 2, 5 - k, o.shirt); R(9 + b, 9 + k, 2, 5 - k, dk); R(5 - b, 13, 6 + b * 2, 1, o.trim);
      }
      if (o.apron) R(4 - b, 10 + k, 3, 6 - k, '#fff4dc');
      R(4, 2 + k, 7, 7, o.skin);
      if (o.hat !== 'bald') { R(4, 1 + k, 7, 3, o.hair); R(8, 3 + k, 3, 5, o.hair); if (o.long) R(8, 7 + k, 3, 4, o.hair); }
      if (shut) R(5, 6 + k, 1, 1, mix(o.skin, INK, 0.5)); else R(5, 5 + k, 1, 2, INK);
      if (o.beard) { R(4, 7 + k, 5, 2, o.hair); R(4, 9 + k, 3, 1, o.hair); }
      if (up) { R(6, 3 + k, 2, 7, dk); R(6, 2 + k, 2, 2, o.skin); }
      else if (fwd || wave) { R(3, 10 + k, 5, 2, dk); R(1, 10 + k, 2, 2, o.skin); }
      else { const a = pose === 'talk' ? 0 : sw; R(6 + a, 9 + k, 3, 4 - (k >> 1), dk); R(6 + a, 13, 3, 1, o.skin); }
    }
    const h = o.hat, y = k, L = 4, w = front ? 8 : 7;
    if (h === 'straw') { R(L - 3, 2 + y, w + 6, 1, '#e8c56e'); R(L - 2, 1 + y, w + 4, 1, '#f3dc94'); R(L, -2 + y, w, 3, '#f3dc94'); R(L, 0 + y, w, 1, o.trim); }
    if (h === 'wide') { R(L - 3, 2 + y, w + 6, 1, mix(o.trim, INK, 0.25)); R(L - 2, 1 + y, w + 4, 1, o.trim); R(L, -2 + y, w, 3, o.trim); }
    if (h === 'wrap') { R(L - 1, 0 + y, w + 2, 3, o.trim); R(L, -1 + y, w, 1, o.trim); R(L + 1, 1 + y, w - 2, 1, mix(o.trim, '#ffffff', 0.45)); R(L + 3, -2 + y, 3, 1, o.trim); }
    if (h === 'cap') { R(L, 0 + y, w, 3, o.trim); if (dir === 0) R(L, 3 + y, w, 1, mix(o.trim, INK, 0.35)); if (!front) R(L - 2, 2 + y, 4, 1, mix(o.trim, INK, 0.35)); }
    if (h === 'captain') { R(L - 1, -1 + y, w + 2, 3, '#fff8e6'); R(L, 2 + y, w, 1, '#274a78'); if (dir !== 3) R(front ? L + 1 : L - 2, 3 + y, front ? w - 2 : 4, 1, INK); if (dir === 0) R(L + 3, 0 + y, 2, 2, '#ffd23f'); }
    if (h === 'scarf') { R(L - 1, 1 + y, w + 2, 2, o.trim); if (front) R(L - 1, 3 + y, 1, 6, o.trim); R(L + w, 3 + y, 1, 7, o.trim); if (dir === 3) R(L, 2 + y, w, 7, o.trim); if (!front) R(L + 4, 3 + y, 4, 7, o.trim); }
    if (h === 'bun') R(L + (front ? 2 : 4), -1 + y, 4, 2, o.hair);
    if (h === 'guard') { R(L - 1, 0 + y, w + 2, 3, '#8a93a8'); R(L, -1 + y, w, 1, '#b8c0d0'); R(L + 3, -4 + y, 2, 3, '#c8433a'); }
    if (pose === 'sack') { R(9, 4 + k, 7, 9 - k, '#c9a878'); R(10, 3 + k, 5, 1, '#e8d0a4'); R(14, 5 + k, 2, 7 - k, '#a8845a'); }
    if (up) {
      const y0 = -7 + k, col = o.load || '#c08848', d = mix(col, INK, 0.35);
      if (o.jar) { R(4, y0 + 1, 8, 7, col); R(5, y0, 6, 1, col); R(6, y0 - 2, 4, 2, d); R(10, y0 + 1, 2, 7, d); R(4, y0 + 4, 8, 1, mix(col, '#ffffff', 0.5)); }
      else { R(1, y0 - 1, 14, 9, col); R(1, y0 - 1, 14, 1, mix(col, '#ffffff', 0.4)); R(1, y0 + 3, 14, 1, d); R(2, y0 - 1, 1, 9, d); R(13, y0 - 1, 1, 9, d); }
    }
    if (pose === 'basket') { const x = front ? 11 : 1, z = 11 + k; R(x, z, 6, 4, '#b07a3e'); R(x, z, 6, 1, '#e0b070'); for (let i = 0; i < 3; i++) R(x + i * 2, z - 1, 2, 1, ['#c8433a', '#4f8a5a', '#e0a030'][i]); }
    g.setTransform(1, 0, 0, 1, 0, 0);
    Content.outline(c, INK);
    if (dir !== 2) return c;
    const m = document.createElement('canvas'); m.width = W; m.height = H;
    const mg = m.getContext('2d'); mg.translate(W, 0); mg.scale(-1, 1); mg.drawImage(c, 0, 0);
    return m;
  }

  function make(o) { return Object.assign({ skin: SKIN[0], hair: HAIR[0], shirt: CLOTH[0], trim: CLOTH[2], pants: '#4a3a50', hat: 'none', pics: {} }, o); }
  function draw(g, who, x, y, dir, frame, pose, shut) {
    shut = !!shut && dir !== 3;
    const key = (dir * 4 + frame) + (pose || 'none') + (shut ? '-' : '');
    const img = who.pics[key] || (who.pics[key] = paint(who, dir, frame, pose || 'none', shut));
    g.fillStyle = 'rgba(70,35,25,0.26)'; g.fillRect(x - 6, y - 1, 12, 2); g.fillRect(x - 5, y - 2, 10, 4);
    g.drawImage(img, dir === 2 ? x - (W - OX - 8) : x - OX - 8, y - OY - 18);
  }
  return { make, draw, SKIN, HAIR, CLOTH, mix, INK };
})();
