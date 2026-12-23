// Looks at the game's own rider while an autopilot rides, and keeps what the body does at every lean and tuck: how the computer's riders stand.
//   node tools/poses.cjs  ->  src/poses.js
const T = require('../test/mountain.cjs'), fs = require('fs'), path = require('path');
(async () => {
  const b = await T.launch(), p = await T.open(b, { blind: true });
  await p.keyboard.press('ArrowDown'); await p.waitForFunction(() => Snow.game.flow.state === 'ride');
  const out = await p.evaluate(async () => {
    const g = Snow.game, r = g.ride, line = Snow.line, V3 = r.pos.constructor, Q4 = g.rider.group.quaternion.constructor, M4 = g.rider.group.matrixWorld.constructor;
    let seg = 0, t = 0, wave = 0, tuck = 0;
    Snow.steer = (c) => { // along the piste, swinging wide now and then so that every lean comes up
      let best = 1e9, at; for (let i = Math.max(0, seg - 2); i < Math.min(line.length - 1, seg + 8); i++) { const [ax, az] = line[i], [bx, bz] = line[i + 1], k = Math.max(0, Math.min(1, ((r.pos.x - ax) * (bx - ax) + (r.pos.z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2))), d = Math.hypot(ax + (bx - ax) * k - r.pos.x, az + (bz - az) * k - r.pos.z); if (d < best) { best = d; seg = i; at = k; } }
      const n = line[Math.min(line.length - 1, seg + 2)]; let e = Math.atan2(n[0] - r.pos.x, -(n[1] - r.pos.z)) + Math.sin(t * .9) * wave - Math.atan2(r.vel.x, -r.vel.z); while (e > Math.PI) e -= 2 * Math.PI; while (e < -Math.PI) e += 2 * Math.PI;
      c.steer = Math.max(-1, Math.min(1, e * 2)); c.crouch = tuck; c.brake = 0; if (Math.floor(t / 6) !== Math.floor((t - 1 / 60) / 6)) c.pop = .7;
    };
    const LEAN = 9, bins = new Map(), f = new Q4(), q = new Q4(), v = new V3(), m = new M4(), back = new V3(), seen = { lo: 9, hi: -9, falls: 0 };
    const said = Object.entries(g.rider.rig.B).filter(([n]) => !/^(thumb|index|middle|ring|little|cuff|eye)/.test(n)).map(([, i]) => i);
    const t0 = performance.now();
    for (let i = 0; i < 26000 && performance.now() - t0 < 50000; i++) {
      wave = [0, .5, .9, 1.25][Math.floor(t / 9) % 4]; tuck = Math.floor(t / 4) % 2;
      if (r.pos.z < 1150 || g.flow.state !== 'ride') { g.flow.home(); seg = 0; for (let k = 0; k < 90 && g.flow.state !== 'ride'; k++) g.step(1 / 60, false); }
      g.step(1 / 60, false); t += 1 / 60; if (i % 200 === 0) await new Promise((k) => setTimeout(k));
      if (i < 400 || r.down > 0 || r.speed < 6 || r.switch) { if (r.down > 0) seen.falls++; continue; }
      const lean = r.lean, x = Math.max(-1, Math.min(1, lean / .95)); seen.lo = Math.min(seen.lo, lean); seen.hi = Math.max(seen.hi, lean);
      const key = r.air ? (r.airTime > .25 ? 'air' : null) : `${Math.round((x + 1) / 2 * (LEAN - 1))},${r.crouch > .5 ? 1 : 0}`; if (!key) continue;
      m.makeBasis(r.side, r.n, back.copy(r.fwd).negate()); f.setFromRotationMatrix(m).invert();
      const { P, Q } = g.rider.rig, board = g.rider.group.children[1], one = []; const put = (a, b) => { v.copy(a).applyQuaternion(f); q.copy(f).multiply(b); one.push(v.x, v.y, v.z, q.x, q.y, q.z, q.w); };
      put(board.position, board.quaternion); for (const k of said) put(P[k], Q[k]);
      if (!bins.has(key)) bins.set(key, { n: 0, sum: new Float64Array(one.length) }); const s = bins.get(key); s.n++;
      for (let k = 0; k < one.length; k += 7) { let d = 0; for (let j = 3; j < 7; j++) d += one[k + j] * s.sum[k + j]; const w = d < 0 ? -1 : 1; for (let j = 0; j < 7; j++) s.sum[k + j] += one[k + j] * (j < 3 ? 1 : w); }
    }
    return { seen, simulated: t, bins: [...bins].map(([k, s]) => { const a = Array.from(s.sum, (x) => x / s.n); for (let i = 0; i < a.length; i += 7) { const l = Math.hypot(a[i + 3], a[i + 4], a[i + 5], a[i + 6]); for (let j = 3; j < 7; j++) a[i + j] /= l; } return [k, s.n, a.map((x) => +x.toFixed(4))]; }) };
  });
  console.log(out.seen, `${out.simulated.toFixed(0)} s ridden`, out.bins.map(([k, n]) => `${k}:${n}`).sort().join('  '));
  fs.writeFileSync('/home/user/work/bins.json', JSON.stringify(out)); await b.close();
})().catch(T.fail);
