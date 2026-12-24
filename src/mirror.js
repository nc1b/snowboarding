// The rider copies whoever is in front of the camera, joint by joint. The networks give 33 points of a body in metres; this makes them into
// directions of shoulders, upper arms, forearms, hands and head, and bends the rider's own pose to them before it is worked out.
//   Standing, the game does arms, trunk and legs itself: here come the tilt of the head and the turn of the hands.
//   On a chair there are no legs to see and nothing of the game's own to go by: head, shoulders, arms and hands all come from here.
(() => {
  const Snow = window.Snow ??= {}, { hypot, atan2, max, min, abs, exp, PI } = Math;
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => hypot(a[0], a[1], a[2]);
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  const fit = (x, a, b) => max(a, min(b, x)), step = (a, b, x) => { const t = fit((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const turn = (a) => { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; };
  const UP = [0, -1, 0]; // the camera's axes: to the right, down, away from it

  // ---- what one picture says ----
  function read(w, p, aspect = 4 / 3) { // w: the points in metres, p: where they are in the picture and how surely they are seen
    const sure = (...i) => min(...i.map((k) => step(.35, .75, p[k][3] ?? 1))), W = (i) => [w[i][0], w[i][1], w[i][2]];
    const right = unit(sub(W(12), W(11))), front = unit(cross(UP, right)), up = cross(right, front), local = (v) => [dot(v, front), dot(v, up), dot(v, right)]; // the trunk's own axes, as the rider's chest has them
    const head = unit(sub(mid(W(8), W(5)), mid(W(7), W(2)))), ears = mid(W(7), W(8)), nose = sub(W(0), ears);
    const s = { yaw: atan2(-right[2], -right[0]), roll: atan2(right[1], hypot(right[0], right[2])), trunk: sure(11, 12),
      hyaw: atan2(-head[2], -head[0]), hroll: atan2(head[1], hypot(head[0], head[2])), hpitch: atan2(-nose[1], hypot(nose[0], nose[2])), head: sure(0, 7, 8) || sure(0, 2, 5) * .8, arms: [] };
    const wide = hypot((p[11][0] - p[12][0]) * aspect, p[11][1] - p[12][1]) || .1;
    for (const side of [0, 1]) {
      const [sh, el, wr, pinky, index] = [11, 13, 15, 17, 19].map((i) => i + side), u = unit(sub(W(el), W(sh))), f = unit(sub(W(wr), W(el))), a = sub(W(index), W(wr)), b = sub(W(pinky), W(wr)), back = unit(side ? cross(b, a) : cross(a, b));
      // How the back of the hand is turned about the forearm, against straight up; where the forearm itself is upright, against the trunk
      const by = abs(dot(f, UP)) < .85 ? UP : front, ref = unit(sub(by, f.map((x) => x * dot(by, f)))), flat = unit(sub(back, f.map((x) => x * dot(back, f))));
      const in_ = (i) => p[i][0] > -.02 && p[i][0] < 1.02 && p[i][1] > -.02 && p[i][1] < 1.02;
      s.arms.push({ u: local(u), f: local(f), turn: atan2(dot(cross(ref, flat), f), dot(ref, flat)), upright: by !== UP, elbow: in_(el) ? sure(el) : 0, wrist: in_(wr) ? sure(wr) : 0, hand: in_(wr) && in_(index) ? sure(wr, index, pinky) * step(.018, .04, hypot(p[index][0] - p[wr][0], p[index][1] - p[wr][1])) : 0,
        raised: 1 - step(.75, 1.15, (p[wr][1] - p[sh][1]) / wide) }); // hands resting on a table aren't meant
    }
    return s;
  }

  // ---- the same from picture to picture: quick for quick moves, still when nothing moves; and a little ahead, for the time all this takes ----
  class Soft {
    constructor() { this.on = false; this.x = 0; this.v = 0; this.y = 0; }
    aim(x, dt, round) {
      if (!this.on) { this.on = true; this.x = this.y = x; this.v = 0; return; }
      const d = round ? turn(x - this.x) : x - this.x, was = this.x; this.x += d * (1 - exp(-fit(9 + 260 * abs(d), 9, 75) * dt)); this.v += ((this.x - was) / dt - this.v) * (1 - exp(-22 * dt));
    }
    at(dt, ahead) { this.y += (this.x + fit(this.v * ahead, -.3, .3) - this.y) * (1 - exp(-38 * dt)); return this.y; }
  }
  const soft = new Map(), S = (k) => { if (!soft.has(k)) soft.set(k, new Soft()); return soft.get(k); }, sureness = new Map(), ease = (k, to, rate, dt) => { const x = (sureness.get(k) ?? 0) + (to - (sureness.get(k) ?? 0)) * (1 - exp(-rate * dt)); sureness.set(k, x); return x; };
  const angles = ['yaw', 'roll', 'hyaw', 'hroll', 'hpitch'];
  let last = null, when = 0, received = 0, rest = null, quick = null;
  function take(w, p, now, aspect, calibrating) {
    const s = read(w, p, aspect), dt = fit((now - when) / 1000, .004, .25);
    if (now - when > 260) { soft.clear(); sureness.clear(); }
    when = now; received = performance.now(); last = s;
    for (const k of angles) S(k).aim(s[k], dt, true);
    s.arms.forEach((a, i) => { for (const part of ['u', 'f']) a[part].forEach((x, j) => S(`${i}${part}${j}`).aim(x, dt)); if (a.hand > .3) S(`${i}turn`).aim(a.turn, dt, true); });
    if (!rest) rest = { hpitch: s.hpitch, yaw: s.yaw, roll: s.roll, hyaw: s.hyaw, hroll: s.hroll, n: 1 };
    else if ((calibrating ?? (abs(turn(s.hyaw - s.yaw)) < .25 && abs(s.hroll) < .2)) && rest.n < 90) {
      // Every angle uses the same sample count. Freeze the seated reference as the scan ends.
      rest.n++;
      for (const k of angles) rest[k] += turn(s[k] - rest[k]) / rest.n;
    }
    return s;
  }
  function forget() {
    soft.clear(); sureness.clear(); last = rest = null; when = on = 0;
    if (quick) { quick[0] = quick[1] = 0; quick = null; }
  }

  // ---- what the rider makes of it ----
  let on = 0, vA, vB, vC, qA, X, Y, Z, reach = null;
  function apply(l, dt, ride, rig, chair) { // l: the pose about to be worked out; everything in it hangs in the world's axes round the rider
    const now = performance.now(), there = last && now - received < (chair ? 300 : 500) && !(ride.down > 0), full = there ? 1 : 0;
    if (chair) { quick = l.quick; quick[0] = quick[1] = 0; }
    on += (full - on) * (1 - exp(-12 * dt));
    if (on < .01 || !last || !rest) return;
    if (!vA) { const V = l.hips.constructor, Q = l.hipsQ.constructor; [vA, vB, vC] = [new V(), new V(), new V()]; qA = new Q(); X = new V(1, 0, 0); Y = new V(0, 1, 0); Z = new V(0, 0, 1); }
    reach ??= ['L', 'R'].map((s) => { const [a, b, c] = ['upper', 'fore', 'hand'].map((n) => rig.rest[rig.B[n + s]]); return { a: a.distanceTo(b), b: b.distanceTo(c), at: a.clone().sub(rig.rest[0]) }; });
    const lead = fit((now - when) / 1000 + .015, 0, .075), k = (n) => S(n).at(dt, lead), spin = (q, axis, angle) => q.multiply(qA.setFromAxisAngle(axis, angle));
    const trunk = ease('trunk', last.trunk, 5, dt) * on, head = ease('head', last.head, 5, dt) * on, yaw = turn(k('yaw') - rest.yaw), roll = turn(k('roll') - rest.roll), hroll = turn(k('hroll') - rest.hroll);
    if (chair) {
      spin(l.chestQ, Y, fit(yaw, -.9, .9) * trunk * .85); spin(l.chestQ, X, fit(roll, -.6, .6) * trunk * .9); // shoulders: turned, and one lower than the other
      spin(l.headQ, Y, fit(turn(k('hyaw') - rest.hyaw), -1.1, 1.1) * head); spin(l.headQ, Z, fit(turn(k('hpitch') - rest.hpitch) * 1.1, -.6, .7) * head);
    }
    spin(l.headQ, X, fit(hroll, -.65, .65) * head); // an ear towards the shoulder
    for (const i of [0, 1]) {
      const a = last.arms[i], r = reach[i], busy = 1 - fit((l.held[i] || 0) * 1.5, 0, 1); // a hand that has hold of the board stays there
      if (chair) {
        const w = ease(`arm${i}`, there ? a.elbow * a.wrist * a.raised : 0, 14, dt) * on * busy;
        if (w > .01) {
          const u = [0, 1, 2].map((j) => k(`${i}u${j}`)), f = [0, 1, 2].map((j) => k(`${i}f${j}`)), lu = len(u) || 1, lf = len(f) || 1;
          vA.set(u[0] / lu, u[1] / lu, u[2] / lu).multiplyScalar(r.a); vB.set(f[0] / lf, f[1] / lf, f[2] / lf).multiplyScalar(r.b).add(vA).multiplyScalar(.985); // elbow and wrist, seen from the shoulder
          const h2 = max(1e-6, vB.lengthSq()); vC.copy(vA).addScaledVector(vB, -vA.dot(vB) / h2); const bent = vC.length();
          vB.applyQuaternion(l.chestQ).add(vA.copy(r.at).applyQuaternion(l.chestQ)).add(l.hips); l.hand[i].lerp(vB, w);
          if (bent > .015) { vC.normalize().applyQuaternion(l.chestQ); l.elbow[i].lerp(vC, w * step(.015, .06, bent)); if (l.elbow[i].lengthSq() > 1e-6) l.elbow[i].normalize(); }
          l.quick[i] = w; l.free[i] *= 1 - w; l.limp[i] *= 1 - w; l.turn[i] *= 1 - w;
        }
      }
      const h = ease(`hand${i}`, there ? a.hand * (chair ? a.raised : 1) : 0, 6, dt) * on * busy;
      if (h > .02) { // the back of the hand looks where ours does
        const side = i ? 'R' : 'L', P = rig.P; vA.subVectors(P[rig.B[`hand${side}`]], P[rig.B[`fore${side}`]]).normalize(); // the forearm, as it was a moment ago
        if (a.upright) vB.copy(X).applyQuaternion(l.chestQ); else vB.copy(Y);
        vB.addScaledVector(vA, -vB.dot(vA)); if (vB.lengthSq() > .02) { vB.normalize(); const t = k(`${i}turn`); vC.crossVectors(vA, vB); l.back[i].copy(vB).multiplyScalar(Math.cos(t)).addScaledVector(vC, Math.sin(t)); l.turn[i] = max(l.turn[i], h * .95); }
      }
    }
  }
  Snow.mirror = { take, read, apply, forget, get last() { return last; }, get on() { return on; }, get rest() { return rest; } };
})();
