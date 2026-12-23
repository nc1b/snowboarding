// Riders of the computer's. Each has a ride of its own, with the game's own snow, slopes and speed: they turn, tuck, slide wide and get in the way like anybody.
// And each moves with everything the game's own rider can do: legs that give, arms that balance, grabs, falls, getting up.
(() => {
  const Snow = window.Snow ??= {}, { course } = Snow, N = 61;
  const LOOKS = { Kai: [0, 2, 1, 1, 3, 1, 0], Mika: [1, 1, 5, 0, 0, 5, 1], Juno: [1, 0, 8, 3, 2, 4, 0], Nils: [0, 0, 0, 3, 1, 3, 0], Remy: [0, 4, 4, 0, 0, 2, 0], Tove: [1, 0, 7, 4, 1, 1, 0], Bo: [0, 3, 2, 1, 1, 0, 0], Sanna: [1, 5, 9, 0, 0, 0, 0] }; // boy or girl, skin, hair, its colour, hat, outfit, eyes
  const LEVELS = { easy: { name: 'Easy', pace: 12.6, push: 0, spread: 1.3 }, medium: { name: 'Medium', pace: 16.2, push: .6, spread: 1.6 }, hard: { name: 'Hard', pace: 21.5, push: 2.2, spread: 1.8 } };
  const CAST = [['Kai', 1, 7], ['Mika', 3, 12], ['Juno', 4, 23], ['Nils', 2, 31], ['Remy', 9, 46], ['Tove', 5, 58], ['Bo', 8, 64], ['Sanna', 6, 70]]; // name, jacket, number
  let game = null; const bodies = []; // spare ones: making one takes a moment

  const LOOSE = [['hood', 'chest2'], ['pompom', 'head'], ['turn', 'head']]; // what the wind moves on us just goes along on them
  const REST = { steer: 0, live: 0, lay: -1, own: -1, crouch: 0, pop: 0, brake: 0, spin: 0, half: 0, flip: 0, grab: 0, hand: 0, calm: 0, wild: 0, small: 0, romp: 0, fresh: 0, gentle: 0, yes: false, back: false };
  class Rival {
    constructor([name, colour, bib], skill, lane) {
      const Ride = game.ride.constructor; Object.assign(this, { name, colour, bib, skill, lane, wait: .15 + Math.random() * .45, t: 0, hint: 0, s: 0, stuck: 0, off: Math.random() * 9, done: null });
      this.ride = new Ride(game.terrain, game.things); const real = this.ride.fall; this.safe = 1; this.dodge = 0;
      this.ride.fall = (v, why, ...a) => { if (this.safe <= 0 && Math.random() < .3) { real.call(this.ride, v, why, ...a); return; } this.ride.vel.multiplyScalar(.55); this.ride.wobble = .5; this.wait = .25; }; // most of their mistakes end in a stumble
      this.body = bodies.pop() ?? Snow.body();
      this.keys = { steer: 0, live: 0, lay: -1, own: -1, crouch: 0, pop: 0, brake: 0, spin: 0, half: 0, flip: 0, grab: 0, hand: 0, calm: 0, wild: 0, small: 0, romp: 0, fresh: 0, gentle: 0, yes: false, back: false };
      this.snap = { t: 0, pos: [0, 0, 0], speed: 0, flags: 0, a: new Float32Array(N * 7), vel: [0, 0, 0], loose: true };
    }
    put(x, z, heading) { this.ride.place(x, z, heading); this.hint = undefined; this.ride.events.length = 0; for (let i = 0; i < 40; i++) this.body.update(1 / 30, this.ride, null); this.show(); } // on top of the snow, not in it; and with a second to find their stance
    crash(at, n, closing, fast) { const { trade, down } = Snow.crash, r = this.ride; if (r.down > 0 || this.safe > 0) return; trade(r.vel, n, closing); r.air = false; down(r, at, n, fast); }
    hit() { if (this.ride.down > 0) return; this.ride.vel.multiplyScalar(.5); this.ride.wobble = .6; this.wait = .5; }
    think(dt, lead) { // lead: how far ahead of the player, in metres. Nobody runs away for good, nobody is left behind for good
      const r = this.ride, k = this.keys, f = course.find(r.pos.x, r.pos.z, this.hint); this.hint = f.i; this.s = f.s; this.t += dt; this.wait -= dt;
      const narrow = f.s > 1130 && f.s < 1340 ? .35 : 1, side = (this.lane + Math.sin(this.t * .23 + this.off) * 2.4) * narrow + this.dodge, p = course.spot(f.s + 9 + r.speed * .85), tx = p.x - p.dz * side, tz = p.z + p.dx * side;
      let e = Math.atan2(tx - r.pos.x, -(tz - r.pos.z)) - (r.speed > 1 ? Math.atan2(r.vel.x, -r.vel.z) : r.heading); while (e > Math.PI) e -= 2 * Math.PI; while (e < -Math.PI) e += 2 * Math.PI;
      this.look(dt);
      const pace = this.skill.pace * (1 - Math.max(-.16, Math.min(.16, lead / 260))) * (1 - .1 * Snow.weather.me.lies); // on new snow they take care
      k.steer = this.wait > 0 ? 0 : Math.max(-1, Math.min(1, e * 2.1)); k.crouch = Math.abs(e) < .22 && r.speed < pace ? 1 : 0; k.brake = r.speed > pace + 1.2 ? .55 : 0; k.pop = 0;
      if (!r.air && r.nextLip?.time > .02 && r.nextLip.time < .1 && Math.random() < .3) k.pop = .5; k.grab = r.air && r.airTime > .3 && r.eta > .5 ? 1 : 0;
      if (!r.air && r.speed < pace && r.speed > 3 && this.skill.push && this.wait <= 0) { const g = this.skill.push * dt / r.speed; r.vel.x *= 1 + g; r.vel.z *= 1 + g; }
      this.stuck = r.speed < 1.2 && !r.air ? this.stuck + dt : 0; if (this.stuck > 3.5) { const q = course.spot(f.s + 12); this.put(q.x, q.z, Math.atan2(q.dx, -q.dz)); this.stuck = 0; } // behind a rock: a few steps on
    }
    look(dt) { // somebody in the way: round them, if there is time
      const r = this.ride, v = Math.max(1, r.speed), fx = r.vel.x / v, fz = r.vel.z / v; let to = 0;
      for (const o of [{ ride: game.ride }, ...(Snow.play.round?.rivals ?? [])]) {
        if (o === this) continue; const dx = o.ride.pos.x - r.pos.x, dz = o.ride.pos.z - r.pos.z, ahead = dx * fx + dz * fz, off = dz * fx - dx * fz, gain = v - (o.ride.vel.x * fx + o.ride.vel.z * fz); // off: to our right
        if (ahead > .3 && ahead < 5 + gain * 1.6 && gain > .4 && Math.abs(off) < 1.9) to = -(Math.sign(off) || this.lane) * (2.6 - Math.abs(off)); else if (Math.abs(ahead) < 1.6 && Math.abs(off) < 1.5) to = -(Math.sign(off) || this.lane) * .8;
      }
      this.dodge += (to * 1.5 - this.dodge) * (1 - Math.exp(-dt * (to ? 5 : 1.2)));
    }
    step(dt, lead) {
      if (!game.terrain.there(this.ride.pos.z - 60)) return; const r = this.ride;
      if (r.down > 0) { // lying, sliding, getting up: the game's own body for that, one for each of them
        for (let i = Math.max(1, Math.round(dt * 120)), h = dt / i; i > 0 && r.down > 0; i--) r.step(h, REST);
        this.s = course.find(r.pos.x, r.pos.z, this.hint).s; this.move(dt); if (!(r.down > 0)) { this.safe = Snow.crash.SAFE; this.wait = .4; this.stuck = 0; } return;
      }
      this.safe = Math.max(0, this.safe - dt);
      this.think(dt, lead); const n = Math.max(1, Math.round(dt * 120)); for (let i = 0; i < n; i++) this.ride.step(dt / n, this.keys);
      this.move(dt);
    }
    move(dt) { this.body.update(dt, this.ride, null); this.ride.events.length = 0; this.show(); }
    show() { // what the body does, as it would come from a friend's computer
      const r = this.ride, { rig, pose: l } = this.body, a = this.snap.a, s = this.snap; for (const [j, on] of LOOSE) { const i = rig.B[j]; rig.Q[i].copy(rig.Q[rig.B[on]]); rig.hang(i, rig.B[on]); }
      const put = (o, p, q) => { a[o] = p.x; a[o + 1] = p.y; a[o + 2] = p.z; a[o + 3] = q.x; a[o + 4] = q.y; a[o + 5] = q.z; a[o + 6] = q.w; };
      put(0, l.board, l.boardQ); Snow.riders.said.forEach((i, j) => put((j + 1) * 7, rig.P[i], rig.Q[i]));
      s.pos = [r.pos.x, r.pos.y, r.pos.z]; s.vel = [r.vel.x, r.vel.y, r.vel.z]; s.speed = r.speed; s.flags = (r.air ? 2 : 0) | (r.down > 0 ? 4 : 0);
    }
  }
  function gather(level, n = 4) {
    const L = LEVELS[level] ?? LEVELS.medium, cast = [...CAST].sort(() => Math.random() - .5).slice(0, n);
    return cast.map((c, i) => new Rival(c, { pace: L.pace + (i / Math.max(1, n - 1) - .5) * 2 * L.spread, push: L.push }, (i % 2 ? 1 : -1) * (1.5 + i * 1.1)));
  }
  const release = (list) => { for (const r of list) bodies.push(r.body); };
  Snow.rivals = { LEVELS, CAST, LOOKS, gather, release, ready(g) { game = g; const idle = () => { if (!performance.getEntriesByName('everything').length) return setTimeout(idle, 1500); Snow.street.ahead(CAST.map(([n, colour, bib]) => [LOOKS[n][5], colour, bib])); }; setTimeout(idle, 4000); } };
})();
