// A race against the computer's riders, one against a run that was kept, and a trick run:  node test/race.cjs
const T = require('./mountain.cjs'), { ok } = T;
(async () => {
  const b = await T.launch(), p = await T.open(b, { blind: true });
  const until = (f, a, ms = 20000) => p.waitForFunction(f, a, { timeout: ms, polling: 50 }).then(() => true, () => false);
  const shown = (id) => p.evaluate((id) => { const e = document.querySelector('#snow').shadowRoot.getElementById(id); return e.hidden ? null : e.textContent.replace(/\s+/g, ' ').trim(); }, id), tap = (s) => p.locator(s).evaluate((e) => e.click());
  await p.evaluate(() => { window.at = (s, k = 0) => { const q = Snow.course.spot(s); return [q.x - q.dz * k, q.z + q.dx * k, Math.atan2(q.dx, -q.dz)]; }; window.go = (s, v = 14) => { Snow.game.ride.place(...at(s), v); };
    window.counts = []; window.early = false; const was = Snow.ui.count; Snow.ui.count = (...a) => { counts.push(a[0]); was(...a); }; const watch = () => { const r = Snow.play.round; if (r && !r.on && Snow.course.find(Snow.game.ride.pos.x, Snow.game.ride.pos.z).s > Snow.course.START - 12) early = true; requestAnimationFrame(watch); }; watch(); });

  await tap('#open'); await p.fill('#name', 'Ana'); await tap('[data-do=tab][data-of=alone]'); await tap('[data-do=level][data-of=easy]'); await tap('[data-do=more]'); await tap('[data-of="sky:clear"]'); await tap('[data-of="win:all"]'); await tap('[data-do=solo]');
  ok(await p.evaluate(() => Snow.play.round && !Snow.play.round.on && Snow.held && Snow.play.round.rivals.length === 4), 'a race begins on the grid, with four of the computer’s riders');
  ok(await until(() => Snow.play.round?.on && Snow.game.flow.state === 'ride'), 'then it goes'); const c = await p.evaluate(() => counts.filter(Boolean)); ok(c.join(' ') === '3 2 1 Go!' && await p.evaluate(() => !early), `the count: ${c.join(' ')}, and nobody leaves before`);
  await p.waitForTimeout(2500); const row = await p.evaluate(() => Snow.play.standing().map((x) => [x.name, Math.round(x.s), x.gap])); ok(row.length === 5 && row.every(([, s]) => s > 62) && row.some(([n, s]) => n !== 'Ana' && s > 68), `everybody rides off: ${row.map(([n, s]) => `${n} ${s} m`).join(', ')}`);
  ok(row.every(([, , g]) => g === null || (g >= 0 && g < 6)), `the gaps make sense: ${row.map((r) => r[2]?.toFixed(1)).join(', ')} s`); ok(/^\d(st|nd|rd|th) of 5\s?0:0\d\.\d$/.test(await shown('strip') ?? ''), `place and time: ${await shown('strip')}`);
  await p.evaluate(() => { Snow.play.round.go -= 24000; go(440); }); ok(await until(() => /Checkpoint 1/.test(document.querySelector('#snow').shadowRoot.getElementById('split').textContent)), `a checkpoint: ${await shown('split')}`);
  await p.evaluate(() => { Snow.play.round.go -= 30000; go(880); }); await until(() => Snow.play.round.next === 2); await p.evaluate(() => { Snow.play.round.go -= 30000; go(1405); });
  ok(await until(() => !Snow.play.round), 'the finish ends it'); const end = await shown('end') ?? ''; ok(/You win!.*Sprint, 1:\d\d\.\d\d.*Ana/.test(end), `the podium: ${end}`);
  const best = await p.evaluate(() => { const r = Snow.play.runs.best.sprint; return r && { name: r.name, time: r.time, n: r.frames.length, start: r.start }; }); ok(best?.n > 20 && best.name === 'Ana' && best.start >= 0, `kept as the best run: ${best?.n} moments`);

  const file = await p.evaluate(async () => { const r = Snow.play.runs.best.sprint, f = await Snow.play.bundle(r), o = await Snow.play.unbundle(f), same = o.run === 'sprint' && o.frames.length === r.frames.length && o.time === r.time && o.start === r.start && new Uint8Array(o.frames[3]).every((x, i) => x === new Uint8Array(r.frames[3])[i]); const bad = []; for (const x of [new Blob(['hello']), new Blob([new Uint8Array(5000)]), f.slice(0, f.size / 2)]) bad.push(await Snow.play.unbundle(x).then(() => 'took it', (e) => e.message)); return { size: f.size, same, bad }; });
  ok(file.same, `it survives being a file (${(file.size / 1024).toFixed(0)} KB)`); ok(file.bad.every((x) => /isn’t a Snowbody run/.test(x)), 'other files are refused politely');
  ok(await p.evaluate(() => new Promise((r) => { const o = indexedDB.open('snowbody', 1); o.onsuccess = () => { const g = o.result.transaction('runs').objectStore('runs').get('sprint'); g.onsuccess = () => r(!!g.result); }; o.onerror = () => r(false); })), 'and is there again next time');

  await p.evaluate(() => Snow.play.begin({ mode: 'race', run: 'sprint', ghost: Snow.play.runs.best.sprint, count: 900 })); ok(await until(() => Snow.play.round?.on && Snow.riders.shown.get('ghost')?.body?.group), 'racing it again brings it along');
  ok(await until(() => { const g = Snow.riders.shown.get('ghost'), r = Snow.play.round, t = (performance.now() - r.go) / 1000; if (t < 1.5) return false; const s = Snow.play.trace(r.ghost, t); return Math.hypot(g.body.pos.x - s.b.pos[0], g.body.pos.z - s.b.pos[2]) < 7; }), 'where the run was then'); ok(await p.evaluate(() => Snow.play.standing().length === 1), 'but nobody has to beat a ghost for a place');
  await p.evaluate(() => { Snow.game.ride.place(...at(300), 0); Snow.play.end(); }); ok(/Race stopped/.test(await shown('end') ?? '') && await p.evaluate(() => !Snow.riders.shown.has('ghost') && !Snow.held && !Snow.course.up), 'a race can be stopped, and everything is taken down');

  await p.evaluate(() => Snow.play.begin({ mode: 'tricks', count: 600 })); await until(() => Snow.play.round?.on && Snow.game.flow.state === 'ride'); await p.evaluate(() => { const r = Snow.game.ride, was = r.events; r.events = [{ type: 'land', air: 1.3, spun: 9.5, flips: 1, drop: 1 }]; Snow.play.step(.016); r.events = was; }); ok(await until(() => Snow.play.score(0).points > 0), 'a trick run counts');
  ok(/[\d,]{3,} ?1:5\d\.\d/.test(await shown('strip') ?? ''), `points and the time left: ${await shown('strip')}`); await p.evaluate(() => { Snow.play.round.go -= 121000; });
  ok(await until(() => !Snow.play.round) && /points.*Backflip 540/.test(await shown('end')), `and ends by itself: ${await shown('end')}`); ok(!p.errs.length, 'no errors');
  await T.done(b);
})().catch(T.fail);
