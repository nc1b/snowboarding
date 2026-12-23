// Tricks, snowballs, catching up, with a friend who is only made up:  node test/tricks.cjs
const T = require('./mountain.cjs'), { ok } = T;
(async () => {
  const b = await T.launch(), p = await T.open(b, { blind: true });
  const until = (f, a, ms = 20000) => p.waitForFunction(f, a, { timeout: ms, polling: 100 }).then(() => true, () => false);
  for (const k of ['ArrowDown', 'ArrowDown', 'Enter']) await p.keyboard.press(k); ok(await until(() => Snow.game.flow.state === 'ride'), 'Down, Down, Enter on the first screen: a free ride begins');

  const said = await p.evaluate(() => { const P = Math.PI, t = (o) => { const x = Snow.play.trick(o); return x && `${x.name} ${x.points}`; }; return [t({ spun: .4, air: .4 }), t({ spun: 2 * P, air: 1 }), t({ flips: 1, way: -1, spun: -P, air: 1.2, grabs: new Map([['indy', .8]]) }), t({ flips: 2, way: 1, air: 1.6 }), t({ air: 2 }), t({ rail: 1 }), t({ drop: 20, air: 1.5 })]; });
  ok(said[0] === null && /^360 460$/.test(said[1]) && /^Backflip 180 Indy \d+$/.test(said[2]) && /^Double Frontflip/.test(said[3]) && /^Big air 200$/.test(said[4]) && /^Rail slide/.test(said[5]) && /^Big air 20 m drop/.test(said[6]), `tricks have names: ${said.join(' | ')}`);
  await p.evaluate(() => { window.toasts = []; const was = Snow.ui.trick; Snow.ui.trick = (...a) => { toasts.push(a.join(' ')); was(...a); }; window.happen = (...e) => { const r = Snow.game.ride, was = r.events; r.events = e; Snow.play.step(.016); r.events = was; }; happen({ type: 'land', air: 1.1, spun: 6.3, flips: 0, drop: 1 }); });
  ok(await until(() => toasts.some((t) => /^360 \+/.test(t))), 'a landed one counts');
  await p.evaluate(() => { happen({ type: 'land', air: 1.1, spun: 6.3, flips: 0, drop: 1 }, { type: 'fall' }); });
  ok(await until(() => toasts.some((t) => /wiped out/.test(t))) && await p.evaluate(() => Snow.play.score(0).points) === 470, 'a fall takes it away again');

  await p.evaluate(() => { // somebody beside us, wherever we go
    window.off = [2.4, -6]; const r = { id: 1, name: 'Ben', colour: 1 }; Snow.rooms.riders.set(1, r); Snow.riders.add(r);
    setInterval(() => { if (!off) return; const s = Snow.riders.unpack(new DataView(Snow.riders.pack(1))); s.pos[0] += off[0]; s.pos[2] += off[1]; s.pos[1] = Snow.game.terrain.height(s.pos[0], s.pos[2]); s.flags = 0; Snow.riders.shown.get(1).track.add(s, performance.now()); }, 50);
  });
  ok(await until(() => Snow.riders.shown.get(1).body?.group.visible), 'a friend is seen');
  const turn = await p.evaluate(() => { const v = new DataView(Snow.riders.pack(1)), s = Snow.riders.unpack(v), { Q, P } = Snow.game.rider.rig; let worst = 0, off = 0; for (let i = 0; i < 24; i++) { const k = (i + 1) * 7, d = Math.abs(s.a[k + 3] * Q[i].x + s.a[k + 4] * Q[i].y + s.a[k + 5] * Q[i].z + s.a[k + 6] * Q[i].w) / Q[i].length(); worst = Math.max(worst, 2 * Math.acos(Math.min(1, d)) * 57.3); off = Math.max(off, Math.hypot(s.a[k] - P[i].x, s.a[k + 1] - P[i].y, s.a[k + 2] - P[i].z)); } return { worst, off, size: v.byteLength }; });
  ok(turn.worst < .6 && turn.off < .001 && turn.size < 700, `a pose is ${turn.size} bytes, off by ${turn.worst.toFixed(2)}° and ${(turn.off * 1000).toFixed(2)} mm at most`);
  ok(await p.evaluate(() => Snow.riders.unpack(new DataView(new ArrayBuffer(100))) === null && Snow.riders.unpack(new DataView(new ArrayBuffer(634))) === null), 'nonsense from the network is left out');

  await p.keyboard.press('KeyF'); ok(await p.evaluate(() => Snow.play.balls.length > 0 && Snow.game.play.mode === 'keys'), 'F throws a snowball');
  ok(await until(() => !Snow.play.balls.length), 'which lands somewhere');
  await p.evaluate(() => { window.splats = 0; window.falls = 0; const was = Snow.ui.splat; Snow.ui.splat = () => { splats++; was(); }; window.out = []; const send = Snow.rooms.send; Snow.rooms.send = (m) => { out.push(m); send(m); };
    window.aim = setInterval(() => { if (splats) return clearInterval(aim); const { vel: v, pos: q } = Snow.game.ride; Snow.rooms.tell('message', { k: 'ball', p: [q.x + 4, q.y + 1.2, q.z], v: [v.x - 20, v.y + 1, v.z] }, 1); }, 400); });
  ok(await until(() => splats > 0), 'one thrown at us hits');
  ok(await p.evaluate(() => { clearInterval(aim); return Snow.play.score(1).hits > 0 && !(Snow.game.ride.down > 0); }), 'it counts for the thrower, and doesn’t knock us over');
  const before = await p.evaluate(() => Snow.play.score(0).points); await p.evaluate(() => Snow.rooms.tell('message', { k: 'hit', by: 0 }, 1));
  ok(await p.evaluate(() => Snow.play.score(0).points) === before + 100, 'hitting a friend is worth 100');
  await p.evaluate(() => { for (const m of [{ k: 'ball', p: [1, 2], v: 'x' }, { k: 'ball', p: [NaN, 0, 0], v: [0, 0, 0] }, { k: 'trick', name: 5 }, { k: 'emoji', i: 99 }, { k: 'done', t: 'soon' }, { k: 'hit', by: 'me' }, { k: 'go' }]) Snow.rooms.tell('message', m, 1); });
  ok(await p.evaluate(() => !Snow.play.round && !Snow.play.balls.some((x) => x.from === 1 && !Number.isFinite(x.p.x))), 'nonsense from a friend is left out, too');

  await p.evaluate(() => { off = [-10, -160]; }); await until(() => Snow.riders.shown.get(1).body.pos.distanceTo(Snow.game.ride.pos) > 120);
  const gap = await p.evaluate(() => { off = null; const f = Snow.riders.shown.get(1); window.there = f.body.pos.clone(); Snow.play.hop(); return Snow.game.ride.pos.distanceTo(there); });
  ok(gap < 8, `T takes us to a friend (${gap.toFixed(1)} m away)`); ok(await until(() => Snow.game.ride.speed > 1 || Snow.game.flow.state !== 'ride'), 'and the ride goes on from there');
  await p.click('#open'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => Snow.game.play.mode === 'keys'), 'the panel leaves the ride alone'); ok(!p.errs.length, 'no errors');
  await T.done(b);
})().catch(T.fail);
