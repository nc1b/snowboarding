// Two people on the mountain, in two browsers, who only share six digits:  node test/together.cjs         with a lookup server of our own
//                                                                         node test/together.cjs --live  through the real one
const T = require('./mountain.cjs'), { ok } = T, live = process.argv.includes('--live');
(async () => {
  const server = live ? null : require('peer').PeerServer({ host: '127.0.0.1', port: 9017, path: '/' }), lookup = live ? null : { host: '127.0.0.1', port: 9017, path: '/', secure: false };
  const proxy = live && process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY } } : {}, browsers = await Promise.all([T.launch([], proxy), T.launch([], proxy)]);
  const [ana, ben] = await Promise.all(browsers.map((b, i) => T.open(b, { blind: true, name: ['Ana', 'Ben'][i], lookup, until: 'everything' }))), both = [ana, ben];
  const until = (p, f, a, ms = 20000) => p.waitForFunction(f, a, { timeout: ms, polling: 50 }).then(() => true, () => false), tap = (p, s) => p.locator(s).evaluate((e) => e.click());
  await Promise.all(both.map((p) => p.evaluate(() => { window.at = (s, k = 0) => { const q = Snow.course.spot(s); return [q.x - q.dz * k, q.z + q.dx * k, Math.atan2(q.dx, -q.dz)]; }; window.said = []; const was = Snow.ui.tell; Snow.ui.tell = (...a) => { said.push(a[0]); was(...a); }; })));

  await tap(ana, '#home [data-of=friends]'); await ana.fill('#name', 'Ana'); await tap(ana, '[data-do=host]'); ok(await until(ana, () => Snow.rooms.code), 'Ana starts a room'); const code = await ana.evaluate(() => Snow.rooms.code);
  await tap(ben, '#home [data-of=friends]'); await ben.fill('#name', 'Ben'); const t = Date.now(); await ben.locator('#code').pressSequentially(code); ok(await until(ben, () => Snow.rooms.inside) && await until(ana, () => Snow.rooms.riders.size === 1), `Ben types ${code} and is in, ${((Date.now() - t) / 1000).toFixed(1)} s later`);
  await ana.evaluate(() => Snow.weather.choose('snow')); ok(await until(ben, () => Snow.weather.me.want > .5), 'it snows for both when Ana wants it to');

  await ana.evaluate(() => { Snow.rules.ask('set', { rules: { win: 'all', lives: '5', teams: '2' } }); }); ok(await until(ben, () => Snow.rules.now.lives === '5' && Snow.rules.now.teams === '2'), 'Ana’s rules reach Ben'); await ana.evaluate(() => document.querySelector('#snow').shadowRoot.querySelector('[data-do=race]').click());
  ok(await until(ben, () => Snow.play.round && Snow.held), 'Ana starts the race: both stand on the grid'); const go = await Promise.all(both.map((p) => p.evaluate(() => performance.timeOrigin + Snow.play.round.go))); ok(Math.abs(go[0] - go[1]) < 250, `and start ${Math.abs(go[0] - go[1]).toFixed(0)} ms apart`);
  ok((await Promise.all(both.map((p) => until(p, () => Snow.play.round?.on && Snow.game.flow.state === 'ride')))).every(Boolean), 'Go!'); await ana.waitForTimeout(1500);
  const seen = await Promise.all(both.map((p) => p.evaluate(() => { const o = [...Snow.riders.shown.values()][0]; return { name: o?.name, on: !!o?.body?.there, at: o?.body?.pos.toArray(), me: Snow.game.ride.pos.toArray(), rows: Snow.play.standing().map((x) => x.name), side: o?.far.toFixed(1) }; })));
  const off = (a, b) => Math.hypot(a.at[0] - b.me[0], a.at[2] - b.me[2]); ok(seen.every((s) => s.on) && seen[0].name === 'Ben' && seen[1].name === 'Ana', `each sees the other (${seen.map((s) => `${s.name} ${s.side} m from the camera`).join(', ')})`); ok(off(seen[0], seen[1]) < 5 && off(seen[1], seen[0]) < 5, `where they really are (${off(seen[0], seen[1]).toFixed(1)} and ${off(seen[1], seen[0]).toFixed(1)} m off, on the way)`);

  await ben.evaluate(() => Snow.play.react(2)); ok(await until(ana, () => document.querySelector('#snow').shadowRoot.querySelector('.face')), 'a reaction arrives');
  await Promise.all([ana.evaluate(() => { Snow.game.ride.place(...at(640), 0); }), ben.evaluate(() => { Snow.game.ride.place(...at(652), 0); Snow.game.ride.fresh = 0; })]); // Ben stands, Ana comes from above
  await ben.evaluate(() => { const r = Snow.game.ride; window.stay = setInterval(() => { if (r.down > 0) clearInterval(stay); else r.vel.set(0, 0, 0); }, 8); }); await ana.waitForTimeout(700);
  await ana.evaluate(() => { const r = Snow.game.ride, b = [...Snow.riders.shown.values()][0].body.pos, aim = () => Math.atan2(b.x - r.pos.x, -(b.z - r.pos.z)); r.place(r.pos.x, r.pos.z, aim(), 11); Snow.crash.clear = 0; const t = setInterval(() => { const h = aim(); if (r.down > 0) clearInterval(t); else { r.heading = h; r.vel.set(Math.sin(h) * 11, r.vel.y, -Math.cos(h) * 11); } }, 8); });
  const fell = await Promise.all(both.map((p) => until(p, () => Snow.game.ride.down > 0, null, 14000))), words = await Promise.all(both.map((p) => p.evaluate(() => said.filter((x) => /ran into/.test(x)).at(-1)))); ok(fell[0] && fell[1], `Ana rides into Ben: both fall (“${words[0]}” and “${words[1]}”)`);
  ok((await Promise.all(both.map((p) => until(p, () => !(Snow.game.ride.down > 0), null, 30000)))).every(Boolean), 'and get up again'); ok((await Promise.all(both.map((p) => p.evaluate(() => Snow.play.standing().map((r) => r.lives).join())))).every((x) => x === '4,4'), 'it cost each of them a life, and both know');
  ok((await Promise.all(both.map((p) => p.evaluate(() => { const o = [...Snow.riders.shown.values()][0]; return Snow.riders.coats.size === 2 && o.worn === Snow.riders.coats.get(o.id); })))).every(Boolean), 'each wears the jacket of their team');

  await Promise.all(both.map((p, i) => p.evaluate((i) => { Snow.crash.clear = 60; let hint; Snow.steer = (c) => { const q = Snow.game.ride, f = Snow.course.find(q.pos.x, q.pos.z, hint), t = Snow.course.spot(f.s + 9 + q.speed * .8); hint = f.i; let e = Math.atan2(t.x - q.pos.x, -(t.z - q.pos.z)) - Math.atan2(q.vel.x, -q.vel.z); while (e > Math.PI) e -= 2 * Math.PI; while (e < -Math.PI) e += 2 * Math.PI; c.steer = Math.max(-1, Math.min(1, e * 2)); }; // somebody has to steer
    Snow.game.ride.place(...at(i ? 1385 : 1405, i ? 3 : 0), 14); window.done = null; const was = Snow.ui.results; Snow.ui.results = (o) => { done = o; was(o); }; }, i)));
  ok((await Promise.all(both.map((p) => until(p, () => window.done)))).every(Boolean), 'both finish'); const out = await Promise.all(both.map((p) => p.evaluate(() => done.rows.map((r) => `${r.name} ${r.time?.toFixed(2)}`).join(', ')))); ok(out[0] === out[1] && /^Ana/.test(out[0]), `and read the same result: ${out[0]} / ${out[1]}`);

  await tap(ben, '#open'); await tap(ben, '[data-do=leave]'); ok(await until(ana, () => Snow.rooms.riders.size === 0 && !Snow.riders.shown.size), 'Ben leaves, and is gone from the mountain'); ok(both.every((p) => !p.errs.length), 'no errors on either side');
  await browsers[1].close(); server?.close?.(); await T.done(browsers[0]);
})().catch(T.fail);
