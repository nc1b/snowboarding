// Riders of the computer's. Each has a ride of its own, with the game's own snow, slopes and speed: they turn, tuck, slide wide and get in the way like anybody.
// How they stand comes from the game's rider, averaged at every lean (src/poses.js, made by tools/poses.cjs).
(() => {
  const Snow = window.Snow ??= {}, { course } = Snow, N = 61, LEANS = 9;
  const LEVELS = { easy: { name: 'Easy', pace: 12.6, push: 0, spread: 1.3 }, medium: { name: 'Medium', pace: 16.2, push: .6, spread: 1.6 }, hard: { name: 'Hard', pace: 21.5, push: 2.2, spread: 1.8 } };
  const CAST = [['Kai', 1, 7], ['Mika', 3, 12], ['Juno', 4, 23], ['Nils', 2, 31], ['Remy', 9, 46], ['Tove', 5, 58], ['Bo', 8, 64], ['Sanna', 6, 70]]; // name, jacket, number
  let game = null, book = null, V3, Q4, M4, qa, qb, qc, qd, va, vb, m4;

  function open() { // the poses: [upright or tucked or in the air][lean] -> board and joints
    const b = Uint8Array.from(atob(Snow.poses), (c) => c.charCodeAt(0)), d = new DataView(b.buffer), one = N * 7;
    book = Array.from({ length: b.length / 2 / one }, (_, k) => Float32Array.from({ length: one }, (_, i) => d.getInt16((k * one + i) * 2, true) / (i % 7 < 3 ? 8000 : 32000)));
  }
  const REST = { steer: 0, live: 0, lay: -1, own: -1, crouch: 0, pop: 0, brake: 0, spin: 0, half: 0, flip: 0, grab: 0, hand: 0, calm: 0, wild: 0, small: 0, romp: 0, fresh: 0, gentle: 0, yes: false, back: false };
  class Rival {
    constructor([name, colour, bib], skill, lane) {
      const Ride = game.ride.constructor; Object.assign(this, { name, colour, bib, skill, lane, wait: .15 + Math.random() * .45, t: 0, hint: 0, s: 0, stuck: 0, lean: 0, tuck: 0, air: 0, off: Math.random() * 9, done: null });
      this.ride = new Ride(game.terrain, game.things); const real = this.ride.fall; this.safe = 1; this.dodge = 0; this.fade = 0;
      this.ride.fall = (v, why, ...a) => { if (this.safe <= 0 && Math.random() < .3) { real.call(this.ride, v, why, ...a); return; } this.ride.vel.multiplyScalar(.55); this.ride.wobble = .5; this.wait = .25; }; // most of their mistakes end in a stumble
      this.own = Snow.bones?.() ?? null; this.seen = { P: [], Q: [] }; for (const j of ['pelvis', 'spine2', 'chest2', 'head', 'upperL', 'upperR', 'foreL', 'foreR', 'thighL', 'thighR', 'shinL', 'shinR']) { const i = game.rider.rig.B[j]; this.seen.P[i] = new V3(); this.seen.Q[i] = new Q4(); } this.board = { board: new V3(), boardQ: new Q4() };
      this.keys = { steer: 0, live: 0, lay: -1, own: -1, crouch: 0, pop: 0, brake: 0, spin: 0, half: 0, flip: 0, grab: 0, hand: 0, calm: 0, wild: 0, small: 0, romp: 0, fresh: 0, gentle: 0, yes: false, back: false };
      this.snap = { t: 0, pos: [0, 0, 0], speed: 0, flags: 0, a: new Float32Array(N * 7), vel: [0, 0, 0], loose: true };
    }
    put(x, z, heading) { this.ride.place(x, z, heading); this.hint = undefined; this.pose(1); } // on top of the snow, not in it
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
        r.events.length = 0; this.s = course.find(r.pos.x, r.pos.z, this.hint).s; if (r.down > 0) this.lie(dt); else { this.safe = Snow.crash.SAFE; this.fade = 1; this.wait = .4; this.stuck = 0; } return;
      }
      this.safe = Math.max(0, this.safe - dt); this.fade = Math.max(0, this.fade - dt * 2.2);
      this.think(dt, lead); const n = Math.max(1, Math.round(dt * 120)); for (let i = 0; i < n; i++) this.ride.step(dt / n, this.keys);
      this.ride.events.length = 0; if (this.ride.down > 0) this.lie(dt); else this.pose(1 - Math.exp(-9 * dt), dt);
    }
    lie(dt) {
      const r = this.ride, f = r.falling, { rig, pose: l } = this.own, a = this.snap.a; f.rig = rig; f.pose = l;
      if (f.rise) f.rising.pose(l, dt, r, f, rig); else { f.write(l); for (let i = 0; i < 2; i++) l.turn[i] = l.held[i] = l.free[i] = l.limp[i] = l.drift[i] = l.quick[i] = 0; }
      rig.solve(l, dt); rig.drape(); for (const [j, on] of [['hood', 'chest2'], ['pompom', 'head'], ['turn', 'head']]) { const i = rig.B[j]; rig.Q[i].copy(rig.Q[rig.B[on]]); rig.hang(i, rig.B[on]); } // what the wind moves on us just goes along here
      const put = (o, p, q) => { a[o] = p.x; a[o + 1] = p.y; a[o + 2] = p.z; a[o + 3] = q.x; a[o + 4] = q.y; a[o + 5] = q.z; a[o + 6] = q.w; };
      put(0, l.board, l.boardQ); Snow.riders.said.forEach((i, j) => put((j + 1) * 7, rig.P[i], rig.Q[i])); (this.lain ??= new Float32Array(a.length)).set(a); this.say(4);
    }
    say(flags) { const r = this.ride, s = this.snap; s.pos = [r.pos.x, r.pos.y, r.pos.z]; s.vel = [r.vel.x, r.vel.y, r.vel.z]; s.speed = r.speed; s.flags = flags; }
    pose(k, dt = 0) {
      const r = this.ride, x = Math.max(-1, Math.min(1, (r.lean || 0) / .95)); this.lean += (x - this.lean) * k; this.tuck += ((r.crouch > .5 ? 1 : 0) - this.tuck) * k * .6; this.air += ((r.air && r.airTime > .12 ? 1 : 0) - this.air) * k * .8;
      const p = (this.lean + 1) / 2 * (LEANS - 1), i = Math.min(LEANS - 2, Math.floor(p)), f = p - i, w = [[i, (1 - f) * (1 - this.tuck)], [i + 1, f * (1 - this.tuck)], [LEANS + i, (1 - f) * this.tuck], [LEANS + i + 1, f * this.tuck]].map(([j, y]) => [book[j], y * (1 - this.air)]); w.push([book.at(-1), this.air]);
      m4.makeBasis(r.side, r.n, va.copy(r.fwd).negate()); qa.setFromRotationMatrix(m4);
      const a = this.snap.a, sway = Math.sin(this.t * 7 + this.off) * .012, still = 1 - Math.max(0, Math.min(1, (r.speed - 1.5) / 7)); qc.setFromUnitVectors(r.n, vb.set(0, 1, 0)); // who stands, stands upright, whatever the slope
      for (let o = 0; o < N * 7; o += 7) {
        let X = 0, Y = 0, Z = 0, x_ = 0, y_ = 0, z_ = 0, w_ = 0; const base = w[0][0];
        for (const [b, y] of w) { if (y < .001) continue; let d = 0; for (let j = 3; j < 7; j++) d += b[o + j] * base[o + j]; const g = d < 0 ? -y : y; X += b[o] * y; Y += b[o + 1] * y; Z += b[o + 2] * y; x_ += b[o + 3] * g; y_ += b[o + 4] * g; z_ += b[o + 5] * g; w_ += b[o + 6] * g; }
        va.set(X, Y, Z + (o > 7 ? sway * Y : 0)).applyQuaternion(qa); qb.set(x_, y_, z_, w_).normalize().premultiply(qa);
        const k = o > 7 ? still * Math.max(0, Math.min(1, (Y - .16) / .6)) : 0; if (k > .01) { qd.set(0, 0, 0, 1).slerp(qc, k); va.applyQuaternion(qd); qb.premultiply(qd); }
        a[o] = va.x; a[o + 1] = va.y; a[o + 2] = va.z; a[o + 3] = qb.x; a[o + 4] = qb.y; a[o + 5] = qb.z; a[o + 6] = qb.w;
      }
      if (this.fade > 0 && this.lain) { const g = this.fade ** 2 * (3 - 2 * this.fade), b = this.lain; for (let o = 0; o < a.length; o += 7) { let d = 0; for (let j = 3; j < 7; j++) d += a[o + j] * b[o + j]; const s = d < 0 ? -g : g; for (let j = 0; j < 3; j++) a[o + j] += (b[o + j] - a[o + j]) * g; let n = 0; for (let j = 3; j < 7; j++) { a[o + j] = a[o + j] * (1 - g) + b[o + j] * s; n += a[o + j] ** 2; } n = Math.sqrt(n) || 1; for (let j = 3; j < 7; j++) a[o + j] /= n; } } // from getting up into riding
      this.say(r.air ? 2 : 0);
      if (dt) { const { P, Q } = this.seen, at = Snow.riders.said; at.forEach((i, j) => { if (P[i]) { const o = (j + 1) * 7; P[i].set(a[o], a[o + 1], a[o + 2]); Q[i].set(a[o + 3], a[o + 4], a[o + 5], a[o + 6]); } }); this.board.board.set(a[0], a[1], a[2]); this.board.boardQ.set(a[3], a[4], a[5], a[6]); r.falling.note(this.seen, this.board, dt, r.pos); } // a fall begins as they were
    }
  }
  function gather(level, n = 4) {
    if (!book) { open(); V3 = game.ride.pos.constructor; Q4 = game.rider.group.quaternion.constructor; M4 = game.rider.group.matrixWorld.constructor; [qa, qb, qc, qd] = [new Q4(), new Q4(), new Q4(), new Q4()]; va = new V3(); vb = new V3(); m4 = new M4(); }
    const L = LEVELS[level] ?? LEVELS.medium, cast = [...CAST].sort(() => Math.random() - .5).slice(0, n);
    return cast.map((c, i) => new Rival(c, { pace: L.pace + (i / Math.max(1, n - 1) - .5) * 2 * L.spread, push: L.push }, (i % 2 ? 1 : -1) * (1.5 + i * 1.1)));
  }
  Snow.rivals = { LEVELS, CAST, gather, ready(g) { game = g; } };
})();
