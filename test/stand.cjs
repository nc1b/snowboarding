// Riding with the whole body, standing, with a film of a person in place of the webcam:  FILM=/path/to/person.mjpeg node test/stand.cjs
const T = require('./mountain.cjs'), { ok } = T, film = process.env.FILM;
(async () => {
  if (!film) { console.log('needs FILM=…'); process.exit(0); }
  const b = await T.launch(['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${film}`]), p = await T.open(b, { blind: true, until: 'ride' });
  const until = (f, a, ms = 45000) => p.waitForFunction(f, a, { timeout: ms, polling: 50 }).then(() => true, () => false), corner = () => p.evaluate(() => document.querySelector('#snow').shadowRoot.querySelector('#sense').textContent.trim()), tap = (s) => p.locator(s).evaluate((e) => e.click());
  await tap('#home [data-do=steer][data-of=stand]'); ok(await until(() => Snow.game.body.state === 'look' && Snow.game.body.seen), `the camera opens and somebody is found (${await corner()})`); ok(await until(() => Snow.home.on) && await p.evaluate(() => Snow.game.play.mode === 'body' && Snow.game.flow.state === 'title'), 'once they have met, the menu comes back and the mountain waits');
  ok(await corner() === 'Motion sensing on', `the corner: ${await corner()}`); await tap('#home [data-of=free]'); ok(await until(() => Snow.game.flow.state === 'ride' && Snow.game.body.state === 'on'), 'a free ride begins, steered by the body'); await p.waitForTimeout(1200); ok(/^Motion sensing/.test(await corner()) && await p.evaluate(() => Snow.motion.rate > 0), `on the way: ${await corner()}, read ${await p.evaluate(() => Snow.motion.rate)} times a second`);
  await p.evaluate(() => { Snow.office.show('motion'); }); await tap('#panel [data-do=steer][data-of=keys]'); ok(await until(() => Snow.game.play.mode === 'keys' && !Snow.game.body.ready) && await corner() === 'Motion sensing ready', 'turned off in the menu, the keys steer again'); ok(!p.errs.length, 'no errors'); await T.done(b);
})().catch(T.fail);
