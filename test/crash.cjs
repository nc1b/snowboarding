// Running into somebody: both go down, slide, get up and ride on. With the computer's riders, stepped by hand; what a friend's screen says is played by a message.
const { launch, open, look, ok, done, fail } = require('./mountain.cjs');
(async () => {
  const b = await launch(), p = await open(b, { blind: true, until: 'people and lifts' }); // the lifts are still being built when the ride is open already, and with a made-up graphics card that stops everything for seconds
  await p.evaluate(() => { window.at = (s, k = 0) => { const q = Snow.course.spot(s); return [q.x - q.dz * k, q.z + q.dx * k, Math.atan2(q.dx, -q.dz)]; }; Snow.play.begin({ mode: 'race', run: 'sprint', level: 'medium' }); });
  await p.waitForFunction(() => Snow.game.flow.state === 'ride', null, { timeout: 20000, polling: 100 });
  const meet = (mine, theirs, gap) => p.evaluate(async ([mine, theirs, gap]) => { // we come from behind, straight at one of them; the others are far away
    const r = Snow.play.round, g = Snow.game, me = g.ride, v = r.rivals[0]; r.go = performance.now() - 30000; r.on = true; Snow.held = false;
    r.rivals.forEach((x, i) => { x.put(...at(i ? 300 + i * 30 : 640 + gap, 0)); x.safe = 0; x.look = () => {}; }); me.place(...at(640), mine); const h = at(640 + gap)[2]; v.ride.vel.set(Math.sin(h) * theirs, 0, -Math.cos(h) * theirs); v.ride.speed = theirs; Snow.crash.clear = 0;
    const seen = { near: 9, me: 0, them: 0, most: 0, up: 0, said: '', bad: 0, lay: 0 }, t0 = performance.now();
    await new Promise((end) => { const f = () => {
      const t = (performance.now() - t0) / 1000, d = Math.hypot(me.pos.x - v.ride.pos.x, me.pos.z - v.ride.pos.z); if (!seen.me) seen.near = Math.min(seen.near, d);
      if (me.down > 0 && !seen.me) { seen.me = t; seen.said = document.querySelector('#snow').shadowRoot.getElementById('say').textContent; } if (v.ride.down > 0) { seen.them ||= t; const y = v.snap.a[7 + 1]; seen.lay = Math.max(seen.lay, 1 - y); if (![...v.snap.a].every(Number.isFinite)) seen.bad++; }
      seen.most = Math.max(seen.most, d); if (seen.me && seen.them && !(me.down > 0) && !(v.ride.down > 0)) seen.up ||= t; if (seen.up || t > 24 || (!seen.me && t > 5)) end(); else requestAnimationFrame(f); }; f(); });
    return { ...seen, pace: v.ride.speed, mine: me.speed };
  }, [mine, theirs, gap]);
  const hard = await meet(15, 6, 7);
  ok(hard.me && hard.them && Math.abs(hard.me - hard.them) < .25, `into somebody at 9 m/s more than they have: both fall (${hard.said})`);
  ok(hard.up && !hard.bad && hard.lay > .3, `both slide, get up again and ride on, after ${(hard.up - hard.me).toFixed(1)} s`);
  const soft = await meet(8, 7.2, 2); ok(!soft.me && !soft.them && soft.near > .5, `a brush from behind only pushes (never nearer than ${soft.near.toFixed(2)} m)`);
  const told = await p.evaluate(async () => { // a friend's screen has seen it
    Snow.play.stop(); const { rooms, riders } = Snow, g = Snow.game, me = g.ride; me.place(...at(700), 10); Snow.crash.clear = 0; await new Promise((ok) => setTimeout(ok, 100));
    riders.add({ id: 4, name: 'Mo', colour: 2, bib: 5 }); riders.shown.get(4).body = { pos: me.pos.clone(), vel: me.vel.clone().multiplyScalar(2), there: false, group: { visible: false }, hide() {} }; riders.shown.get(4).track = { at: () => null };
    rooms.tell('message', { k: 'crash', at: rooms.me.id, v: [me.vel.x * 2, me.vel.y, me.vel.z * 2] }, 4); for (let i = 0; i < 60 && !(me.down > 0); i++) await new Promise((ok) => setTimeout(ok, 50)); const fell = me.down > 0; riders.shown.delete(4); return fell;
  }); ok(told, 'told by the other screen, we fall, too');
  ok(!p.errs.length, 'no errors'); await done(b);
})().catch(fail);
