// Voyage: leaving the island. Nothing on the beach hints at a boat until X decides you're ready (all three puzzles
// solved, then talk to him). He pulls his own boat in from the fog and you can take it, now or later.
//  - show(): X's scene at the water, where Puff turns out to be in the boat (encounter.js); board(): press E at the boat; both can lead into the ride
// The ride is drawn as a picture: you in the boat, looking back, X and the island shrinking until the fog closes. Then
// black, and the same fog with the mainland coming out of it (harbor.js). The boat
// touches the dock, the picture fades, and you are standing there (port.js). After the first time, both ways take a few seconds.
const Voyage = (() => {
  let boat = null;              // { x, y, rider } while the boat can be seen
  let boatImg = null, spr = null;

  // where the boat is tied up: just off the sand, a little left of where you woke up
  function dock() {
    if (World.dock) return World.dock();                               // the mainland has its own
    const x = World.spawn.x - 24;
    let y = World.spawn.y - 10;
    while (World.walk(x, y + 1)) y++;
    return { x, shoreY: y - 1, y: y + 14 };
  }

  const NEAR = 5;               // the row of the boat's picture where its near side starts
  function boatSprite() {
    const c = document.createElement('canvas');
    c.width = 44; c.height = 18;
    const g = c.getContext('2d');
    const R = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    R(3, 3, 38, 3, '#4a2c14');                                         // the inside, in shadow
    for (let i = 0; i < 10; i++) {                                     // hull, narrowing toward the water
      const inset = 1 + Math.round(i * i * 0.09);
      R(inset, 5 + i, 44 - inset * 2, 1, i === 0 ? '#c98d4e' : i % 3 === 0 ? '#6e4520' : '#8f5c2e');
    }
    R(0, 2, 4, 3, '#a8743a'); R(40, 2, 4, 3, '#a8743a');               // raised ends
    R(1, 1, 2, 1, '#c98d4e'); R(41, 1, 2, 1, '#c98d4e');
    for (const [x, y] of [[0, 0], [4, 0], [1, 1], [3, 1], [2, 2], [1, 3], [3, 3], [0, 4], [4, 4]]) R(20 + x, 7 + y, 1, 1, '#ff8a3d'); // X's mark
    Content.outline(c, '#2a1708');
    return c;
  }

  // in the world; (sx, sy) is the boat's middle at the waterline, on screen
  function drawBoat(g, sx, sy, t, sprites) {
    if (!boatImg) boatImg = boatSprite();
    const bob = Math.round(Math.sin(t * 2) * 0.8);
    const who = Game.actors.x;
    if (boat.rope && who) {                                            // X hauling it in: from him down to the bow, sagging a little
      const ax = sx - boat.x + who.x - 4, ay = sy - boat.y + who.y - 6, bx = sx + 18, by = sy - 10;
      const n = Math.max(8, Math.round(Math.hypot(bx - ax, by - ay)));
      for (let i = 0; i <= n * boat.rope; i++) {
        const u = i / n;
        g.fillStyle = i % 3 ? '#e2c88c' : '#8a6a35';
        g.fillRect(Math.round(ax + (bx - ax) * u), Math.round(ay + (by - ay) * u + Math.sin(u * Math.PI) * 5), 1, 1);
      }
    }
    g.fillStyle = 'rgba(16,40,90,0.35)';
    g.fillRect(sx - 18, sy + 1, 36, 1); g.fillRect(sx - 15, sy + 2, 30, 1); g.fillRect(sx - 9, sy + 3, 17, 1);
    g.drawImage(boatImg, sx - 22, sy - 14 + bob);
    if (boat.rider) {                                                  // you sit in it: over the far side and the inside, with only the near side in front of you
      g.drawImage(sprites.player[0][0], 0, 0, 16, 16, sx - 8, sy - 21 + bob, 16, 16);
      g.drawImage(boatImg, 0, NEAR, 44, 18 - NEAR, sx - 22, sy - 14 + NEAR + bob, 44, 18 - NEAR);
    }
    g.fillStyle = 'rgba(232,246,255,0.8)';
    g.fillRect(sx - 15 + (Math.floor(t * 2) % 2), sy + 1, 9, 1); g.fillRect(sx + 6 - (Math.floor(t * 2) % 2), sy + 1, 8, 1);
  }

  // ---- the ride ----
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
  let fogC = null, fogG = null, fogD = null;
  function drawFog(g, k, time) {
    const W = 160, H = 90;
    if (!fogC) { fogC = document.createElement('canvas'); fogC.width = W; fogC.height = H; fogG = fogC.getContext('2d'); fogD = fogG.createImageData(W, H); }
    const d = fogD.data;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const n = 0.5 + 0.22 * Math.sin(x * 0.07 + time * 0.5 + y * 0.05) + 0.18 * Math.sin(y * 0.16 - time * 0.35 + x * 0.03) + 0.1 * Math.sin(x * 0.19 - time * 0.8);
        const v = k * 2.1 - 1 + n * 0.9;                              // k: 0 = clear, 1 = nothing but fog
        const i = (y * W + x) * 4;
        const on = v > BAYER[(y & 3) * 4 + (x & 3)];
        const c = n > 0.6 ? 200 : n > 0.4 ? 188 : 176;
        d[i] = c; d[i + 1] = c + 3; d[i + 2] = c + 11; d[i + 3] = on ? 255 : 0;
      }
    }
    fogG.putImageData(fogD, 0, 0);
    g.drawImage(fogC, 0, 0, 320, 180);
  }

  // you, from behind, in the stern of the boat
  function drawSelf(g, clock) {
    const i = Math.round;
    const bob = i(Math.sin(clock * 1.6) * 2);
    g.save(); g.translate(0, bob);
    g.fillStyle = '#2a1708'; for (let y = 0; y < 50; y += 2) { const hw = i(74 * Math.sqrt(1 - Math.pow(1 - (y + 2) / 52, 2))); g.fillRect(160 - hw - 2, 134 + y, hw * 2 + 4, 2); }
    for (let y = 4; y < 50; y += 2) { const hw = i(74 * Math.sqrt(1 - Math.pow(1 - y / 52, 2))) - 4; g.fillStyle = y < 8 ? '#c98d4e' : y % 12 === 0 ? '#5b3818' : '#8f5c2e'; g.fillRect(160 - hw, 134 + y, hw * 2, 2); }
    g.drawImage(spr.player[3][0], 0, 0, 16, 15, 136, 118, 48, 45);
    g.fillStyle = '#6e4520'; g.fillRect(104, 160, 112, 6); g.fillStyle = '#c98d4e'; g.fillRect(104, 158, 112, 2);
    g.restore();
  }

  let seams = null, ride = 0, clock = 0, ending = 0, dark = 0;      // ride: 0..1 out into the fog; ending: 0..1 the fog closing over the boat; dark: then black
  function drawRide(g) {
    g.imageSmoothingEnabled = false;
    const HZ = 62, s = 1 - 0.78 * Math.pow(ride, 0.7), i = Math.round;
    g.fillStyle = '#8fd3f7'; g.fillRect(0, 0, 320, HZ);
    g.fillStyle = '#b5e5fb'; g.fillRect(0, HZ - 18, 320, 18);
    const sea = ['#5cc8f2', '#46b2ea', '#3a9ae0', '#2f86d6', '#2a70c8'];
    [0, 8, 24, 50, 84].forEach((y, n) => { g.fillStyle = sea[n]; g.fillRect(0, HZ + y, 320, 180 - HZ - y); });
    if (!seams) { seams = document.createElement('canvas'); seams.width = 320; seams.height = 8; const q = seams.getContext('2d'); for (let n = 1; n < 5; n++) { q.fillStyle = sea[n]; for (let x = 0; x < 320; x++) { if (x % 4 === (n & 1) * 2) q.fillRect(x, n * 2 - 2, 1, 1); if (x % 2 === (n & 1)) q.fillRect(x, n * 2 - 1, 1, 1); } } }
    [8, 24, 50, 84].forEach((y, n) => g.drawImage(seams, 0, n * 2, 320, 2, 0, HZ + y - 2, 320, 2));     // one blue running into the next
    g.fillStyle = 'rgba(214,240,255,0.7)';
    for (let r = 0; r < 14; r++) {                                    // ripples sliding away behind the boat
      const f = ((r / 14) + 1 - (clock * 0.09) % 1) % 1, y = HZ + 3 + f * f * 112;
      for (let q = 0; q < 5; q++) g.fillRect(i(((q * 71 + r * 43) % 340) - 10), i(y), i(3 + f * 12), 1);
    }
    Fish.ride(g, clock);
    // the island with X on the shore
    const w = i(150 * s);
    for (let y = 0; y < i(26 * s); y++) { const h = Math.sqrt(1 - Math.pow(1 - (y + 1) / (26 * s + 1), 2)); g.fillStyle = y < 2 ? '#86e07a' : '#4fb450'; g.fillRect(i(160 - w * 0.86 * h), HZ - i(26 * s) + y - 1, i(w * 1.72 * h), 1); }
    g.fillStyle = '#f2d78b'; g.fillRect(160 - w, HZ - 2, w * 2, Math.max(2, i(7 * s)));
    g.fillStyle = '#e8f6ff'; g.fillRect(160 - w - 2, HZ - 2 + Math.max(2, i(7 * s)), w * 2 + 4, 1);
    for (const [px, ps] of [[-108, 1.1], [-74, 0.9], [70, 0.9], [92, 1.1], [114, 1]]) {
      const pw = i(40 * s * ps), ph = i(44 * s * ps);
      g.drawImage(spr.palm[[0, 1, 2, 1][Math.floor(clock * 2 + ps * 7) % 4]], i(160 + px * s - pw / 2), HZ + 1 - ph, pw, ph);
    }
    const xs = Math.max(5, i(30 * s));
    g.drawImage(spr.x, 0, 0, spr.x.width, spr.x.height, i(160 - xs / 2 + 22 * s), HZ + i(4 * s) - xs, xs, xs);
    drawFog(g, Math.max(0, ride * 1.15 - 0.22), clock);
    drawSelf(g, clock);
    if (ride >= 1) {                                                  // the fog closes over the boat too
      drawFog(g, 0.22 + ending * 0.9, clock);
    }
    const black = Math.max(dark, 1 - clock / 0.8);
    if (black > 0) { g.fillStyle = 'rgba(0,0,0,' + black.toFixed(3) + ')'; g.fillRect(0, 0, 320, 180); }
  }

  const SPLASH = [0.1, 0.9];
  function* sail(D) {
    const d = dock(), known = Game.flags.landed;                       // known: you have made the crossing before, so it takes a few seconds
    yield D.hide();
    yield { update: (dt) => Game.walkPlayer(d.x, d.shoreY, 55, dt) };
    yield D.wait(0.2);
    D.setPose('hidden');
    boat.rider = true;
    yield D.wait(0.7);
    yield { update(dt) { boat.y += 16 * dt; return boat.y > d.y + 14; } };
    yield { t: 0, update(dt) { this.t += dt; boat.y += 22 * dt; const k = Math.min(1, this.t / 1.2); D.setFade(k); if (known) Sound.hush(1 - 0.8 * k); return this.t >= 1.3; } };
    if (known) {                                                       // just the dark and the oars
      D.setHints(0);
      yield { t: 0, n: 0, update(dt) { this.t += dt; if (this.n < SPLASH.length && this.t > SPLASH[this.n]) { this.n++; Sound.splash(0.5); } return this.t >= 1.7; } };
      return;
    }
    ride = 0; clock = 0; ending = 0; dark = 0; spr = Game.sprites();
    yield D.overlay(drawRide);
    yield { update(dt) { clock += dt; ride = Math.min(1, clock / 11); return ride >= 1; } };
    yield { t: 0, update(dt) { clock += dt; this.t += dt; ending = Math.min(1, this.t / 2.5); dark = Math.max(0, Math.min(1, (this.t - 3) / 1.2)); Sound.hush(1 - dark); D.setHints(1 - dark); return this.t >= 4.3; } };
    // nothing at all for three seconds; the mainland is painted meanwhile
    yield D.wait(0.2);
    yield D.call(Harbor.build);
    yield D.call(Port.world);
    yield D.wait(2.8);
    Sound.startHarbor();
    let at = 0;
    yield D.overlay((g) => Harbor.draw(g, at, { fog: drawFog, self: drawSelf }));
    yield { update(dt) { at += dt; Harbor.sound(dt, at); D.setHints(1 - Harbor.black(at)); return at >= Harbor.LENGTH; } };
  }
  const CHOICES = [{ n: 197, t: 'Get in.' }, { n: 198, t: 'Not yet.' }];
  let left = false;                       // did this scene end with you sailing away?

  // where everything stands after a scene, however it ended: back on the beach, or out at the title screen after the ride
  // the boat is tied up at the shore from the moment X brings it in; while Puff stands in front of it you can't get to it
  function moor() {
    const d = dock();
    boat = { x: d.x, y: d.y, rider: false, rope: 0 };
  }

  function settle() {
    if (World.place !== 'island') {                                    // from the dock back to X, or you stayed
      Game.setPose(null); Game.tiltView(0); moor();
      if (left) { left = false; Game.go('island'); Game.curtain(1); }
      return;
    }
    const d = dock();
    const met = !Game.flags.foe;                             // you and X were on your way here, even if you skipped the walk
    if (Game.flags.foe !== 2) Game.flags.foe = 1;            // Puff is on the beach until you beat it, and the boat is off limits
    Game.flags.boatShown = Game.flags.foe === 2;
    Encounter.end(); Encounter.stand(); Game.setPose(null);
    Game.tiltView(0);
    moor();
    const s = Game.xHome();
    const near = Game.flags.foe === 1 && (Encounter.distance(Game.p) < 45 || (met && Math.hypot(Game.p.x - d.x, Game.p.y - d.shoreY) > 90));
    const at = near ? Game.findStand(d.x + 40, d.shoreY - 16) : Game.findStand(Game.p.x, Game.p.y);   // chased off, or a skip caught you mid-walk
    Game.p.x = at.x; Game.p.y = at.y;
    Game.showActor('x', s.x, s.y, Game.dirToward(s.x, s.y, Game.p.x, Game.p.y));
    if (left) { const first = !Game.flags.landed; left = false; Game.go('port'); Game.curtain(first ? 1.3 : 1); }      // and there you are, standing on the dock
  }

  // X, standing at the water, picks up the rope and brings the boat to the shore
  function* pullIn(D) {
    const d = dock(), X = Game.actors.x, y0 = X.y;
    X.dir = 0; boat.rope = 0;
    yield { update(dt) { boat.rope = Math.min(1, boat.rope + dt * 2.5); return boat.rope >= 1; } };
    yield D.wait(0.5);
    yield { t: 0, update(dt) {
      this.t += dt;
      const tug = Math.sin(this.t * 4), pull = Math.max(0.25, tug);
      X.y = y0 - (tug > 0 ? Math.round(tug * 2) : 0);               // leaning back with each tug
      boat.y = Math.max(d.y, boat.y - 42 * pull * dt);
      if (boat.y > d.y) return false;
      X.y = y0; boat.rope = 0;
      return true;
    } };
  }

  function show() {
    left = false;
    return {
      finalState: settle,
      run: function* (D) {
        const d = dock(), X = Game.actors.x;
        // he asked you to finish the notes (91), so he notices if you didn't
        if (Notes.unfinished() >= 0) yield D.say(192, 'X', 'normal', "That's all three. Your notes aren't finished, but I think you're ready.");
        else yield D.say(190, 'X', 'normal', "That's all three. I think you're ready.");
        yield D.say(191, 'X', 'normal', "Come with me. There's something I want to show you.");
        yield D.hide();
        Game.tiltView(40);
        const xs = { x: d.x + 18, y: d.shoreY - 1 }, ps = Game.findStand(d.x + 1, d.shoreY - 15);
        // X leads at your own walking speed and you follow once he is a few steps ahead. From further round the island you
        // set off together and the walk is cut short by a fade.
        const far = (at, way) => way.reduce((s, q, i) => s + Math.hypot(q.x - (i ? way[i - 1] : at).x, q.y - (i ? way[i - 1] : at).y), 0);
        const lead = (secs) => {
          const xWay = Game.route(X, xs), youWay = Game.route(Game.p, ps);
          let go = false;
          return { t: 0, update(dt) {
            this.t += dt;
            const there = Game.followActor('x', xWay, Game.WALK, dt);
            go = go || this.t > 2 || (this.t > 0.3 && far(Game.p, youWay) - far(X, xWay) > 24 && Math.hypot(X.x - Game.p.x, X.y - Game.p.y) > 15);
            const you = go && Game.followPlayer(youWay, Game.WALK, dt);
            if (secs) { D.setFade(Math.max(0, Math.min(1, (this.t - secs + 0.6) / 0.6))); return this.t >= secs; }
            D.setFade(Math.max(0, fadeIn -= dt * 2));
            return there && you;
          } };
        };
        const home = Game.xHome(); let fadeIn = 0;
        if (Math.hypot(X.x - home.x, X.y - home.y) > 40 || Math.hypot(Game.p.x - d.x, Game.p.y - d.shoreY) > 150) {
          yield lead(2.2);
          X.x = home.via.x; X.y = home.via.y;
          const by = Game.findStand(home.x, home.y - 8); Game.p.x = by.x; Game.p.y = by.y;
          fadeIn = 1.4;
        }
        yield lead(0);
        X.dir = 0; D.facePlayer(0);
        yield D.wait(0.4);
        X.dir = 0;
        boat = { x: d.x, y: d.y + 115, rider: false, rope: 0 };
        yield* pullIn(D);
        yield D.wait(0.5);
        // out he jumps, right in front of it. You and X get out of his way.
        const leap = Encounter.leap({ x: boat.x, y: boat.y }), back = Game.findStand(d.x + 1, d.shoreY - 38);
        yield { update(dt) {
          const a = leap.update(dt), b = Game.walkPlayer(back.x, back.y, 60, dt), c = Game.moveActor('x', d.x + 36, d.shoreY - 4, 60, dt);
          D.facePlayer(0);
          return a && b && c;
        } };
        X.dir = 1; D.facePlayer(0);
        yield D.say(200, 'X', 'surprised', "That's not mine.");
        if (yield* Encounter.fight(D, Encounter.INTRO)) yield* boatTalk(D, false);
      },
    };
  }

  // Puff is out of the way, so X can finish what he wanted to say. gather: this wasn't the first try, so he has to walk over
  function* boatTalk(D, gather) {
    const d = dock(), via = Game.xHome().via, ps = Game.findStand(d.x + 1, d.shoreY - 15);
    let round = !gather, there = false;
    Game.tiltView(40);
    yield { update(dt) {
      if (!round) round = Game.moveActor('x', via.x, via.y, Game.WALK, dt);
      else there = there || Game.moveActor('x', d.x + 18, d.shoreY - 1, Game.WALK, dt);
      return Game.walkPlayer(ps.x, ps.y, Game.WALK, dt) && there;
    } };
    D.facePlayer(0); D.faceActor('x', Game.dirToward(Game.actors.x.x, Game.actors.x.y, ps.x, ps.y));
    yield D.wait(0.4);
    yield D.say(193, 'X', 'happy', "It's my boat. It fits exactly one person. I measured.");
    yield D.say(194, 'X', 'normal', "Everything else is across that water. The problems are bigger over there.");
    yield D.choose([{ n: 195, t: "You're not coming?" }]);
    yield D.say(196, 'X', 'normal', 'No. Sometimes the best way to learn is to try it yourself.');
    const pick = yield D.choose(CHOICES);
    if (pick === 0) { left = true; yield* sail(D); return; }
    yield D.say(199, 'X', 'normal', "Take your time. It'll be here when you want it.");
    yield D.hide();
  }

  function board() {
    left = false;
    return {
      finalState: settle,
      run: function* (D) {
        if (World.place === 'island') Game.tiltView(40);
        const pick = yield D.choose(CHOICES, World.place === 'island' ? 'Leave the island?' : 'Back to the island?');
        if (pick === 0) { left = true; yield* sail(D); }
      },
    };
  }

  return {
    show, board, boatTalk, settle, drawBoat, boatSprite: () => boatImg || (boatImg = boatSprite()), dock,
    boat: () => boat,
    _test: { fog: drawFog, self: drawSelf, prep() { spr = Game.sprites(); } },
    reset() { boat = null; left = false; Sound.stopHarbor(); Sound.hush(1); },
    // after loading a save
    restore() { if (Game.flags.foe || World.place !== 'island') moor(); else boat = null; if (World.place !== 'island') Sound.startHarbor(true); },
    // distance from the player to the boat, for the E prompt
    distance: (p) => (boat && (Game.flags.boatShown || World.place !== 'island') ? Math.hypot(p.x - boat.x, p.y - boat.y) : 1e9),
  };
})();
