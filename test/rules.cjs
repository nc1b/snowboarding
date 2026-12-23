// Lives, knockout, teams, a course of any length, keys of one's own, settings, looks:  node test/rules.cjs
const T = require('./mountain.cjs'), { ok } = T;
(async () => {
  const b = await T.launch(), p = await T.open(b, { blind: true }), until = (f, a, ms = 15000) => p.waitForFunction(f, a, { timeout: ms, polling: 40 }).then(() => true, () => false);
  const shown = (id) => p.evaluate((id) => { const e = document.querySelector('#snow').shadowRoot.getElementById(id); return e.hidden ? null : e.textContent.replace(/\s+/g, ' ').trim(); }, id);
  await p.evaluate(() => { window.at = (s, k = 0) => { const q = Snow.course.spot(s); return [q.x - q.dz * k, q.z + q.dx * k, Math.atan2(q.dx, -q.dz)]; }; window.happen = (...e) => { const r = Snow.game.ride, was = r.events; r.events = e; Snow.play.step(.016); r.events = was; };
    window.start = async (o) => { Snow.play.begin({ count: 500, ...o }); await new Promise((ok) => { const f = () => (Snow.play.round?.on && Snow.game.flow.state === 'ride' ? ok() : setTimeout(f, 30)); f(); }); Snow.crash.clear = 99; Snow.game.ride.place(...at(300, 0), 5); }; });

  await p.evaluate(() => start({ rules: { mode: 'race', run: 'sprint', lives: '3', win: 'all', crash: 'off' }, level: 'easy' })); ok(/♥ 3/.test(await shown('lives') ?? ''), 'three lives to begin with');
  await p.evaluate(() => happen({ type: 'fall' })); ok(await until(() => /♥ 2/.test(document.querySelector('#snow').shadowRoot.getElementById('lives').textContent)), 'a fall costs one'); await p.evaluate(() => { happen({ type: 'fall' }); happen({ type: 'fall' }); });
  ok(await p.evaluate(() => { const s = Snow.play.standing(); return s.at(-1).me && s.at(-1).out !== null && !Snow.play.playing(); }), 'after the third one is out, and last'); await p.evaluate(() => { for (const r of Snow.play.round.rivals) while (Snow.play.score(r.id).out === null) Snow.play.hurt(r.id); });
  ok(await until(() => !Snow.play.round) && /wins\. You were out/.test(await shown('end')), `when nobody is left, it is over: ${(await shown('end'))?.slice(0, 60)}`);

  await p.evaluate(() => start({ rules: { mode: 'knockout', run: 'full', lives: '1' }, level: 'easy' })); await p.evaluate(() => { const r = Snow.play.round; r.rivals.forEach((x, i) => { x.put(...at(330 + i * 12, 0)); x.safe = 99; }); r.go -= 19000 - (performance.now() - r.go); }); ok(/Next out \d+/.test(await shown('strip') ?? ''), `knockout counts down: ${await shown('strip')}`);
  ok(await until(() => Snow.play.standing().filter((r) => r.out !== null).length === 1), 'then the last one is out'); ok(await p.evaluate(() => Snow.play.standing().at(-1).me), 'and that was us, right at the back'); await p.evaluate(() => Snow.play.stop());

  const own = await p.evaluate(async () => { const c = Snow.course; await start({ rules: { mode: 'race', run: 'own', long: 1500, win: 'first' }, level: 'easy' }); const r = Snow.play.round; return { to: r.to, checks: r.checks.length, up: c.up }; }); ok(own.to === 1580 && own.checks === 2, 'a course of our own length, with checkpoints'); ok(await until(() => Snow.course.built), 'and its arches are put up');
  await p.evaluate(() => { const r = Snow.play.round; r.go -= 60000; r.rivals[1].put(...at(1570)); const h = at(1570)[2]; r.rivals[1].ride.vel.set(Math.sin(h) * 14, 0, -Math.cos(h) * 14); }); ok(await until(() => !Snow.play.round, null, 20000) && /beat the course first/.test(await shown('end')), `the first one there has won: ${(await shown('end'))?.slice(0, 50)}`);

  await p.evaluate(() => { Snow.game.ride.place(...at(300), 5); window.heard = []; addEventListener('keydown', (e) => { if (e.snow) heard.push(e.code); }, true); Snow.settings.bind('stop', 'KeyJ'); Snow.settings.bind('ball', 'KeyV'); }); await p.keyboard.down('KeyJ'); ok(await until(() => Snow.game.ride.brake > .5), 'a key of our own stops the board'); await p.keyboard.up('KeyJ');
  await p.keyboard.press('KeyV'); ok(await p.evaluate(() => Snow.play.balls.length > 0 && Snow.settings.me.view === 'normal' && Snow.settings.say(Snow.settings.key('view')) === 'F'), 'two keys changed places'); await p.keyboard.press('KeyF'); ok(await p.evaluate(() => Snow.settings.me.view === 'near'), 'and both work'); await p.evaluate(() => Snow.settings.reset());
  await p.keyboard.press('Tab'); ok(await p.evaluate(() => !document.querySelector('#snow').shadowRoot.getElementById('panel').hidden), 'Tab opens the menu'); await p.keyboard.press('Escape');
  await p.evaluate(() => { Snow.game.ride.place(...at(300), 7); }); await p.waitForTimeout(900);
  for (const v of ['near', 'far', 'helmet', 'normal']) { const d = await p.evaluate(async (v) => { Snow.settings.set('view', v); await new Promise((r) => setTimeout(r, 1000)); return Snow.game.chase.cam.position.distanceTo(Snow.game.ride.com); }, v); ok(v === 'helmet' ? d < 1.2 : v === 'far' ? d > 5.5 : d > 1.8, `view ${v}: ${d.toFixed(1)} m away`); }
  ok(await p.evaluate(() => { const l = Snow.people.clean([1, 99, -2, 3, 'x']); return l.girl === 1 && l.skin === 1 && l.hair === 0 && l.tone === 3 && l.hat === 0; }), 'nonsense about somebody’s looks becomes something plain'); ok(!p.errs.length, 'no errors'); await T.done(b);
})().catch(T.fail);
