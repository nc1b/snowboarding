// node test/preload.cjs — watch the built game from its first screen, before T.open would return.
const T = require('./mountain.cjs'), { ok } = T;
(async () => {
  const b = await T.launch(), p = await b.newPage({ viewport: { width: 320, height: 180 } }), errors = [];
  const until = (f) => p.waitForFunction(f, null, { timeout: 240000, polling: 100 });
  const tap = (selector) => p.locator(selector).evaluate((button) => button.click());
  p.on('pageerror', (e) => errors.push(String(e)));
  await p.route('https://raw.githubusercontent.com/**', (r) => r.fulfill({
    headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: '{"version":0}',
  }));
  await p.addInitScript(() => {
    window.startup = { cameras: 0, plays: 0 };
    if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = async () => { startup.cameras++; throw new Error('Unexpected camera request'); };
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () { if (this instanceof HTMLAudioElement) startup.plays++; return play.call(this); };
  });
  await p.goto(T.url, { waitUntil: 'domcontentloaded', timeout: 240000 });
  const early = await p.evaluate(() => {
    const root = document.getElementById('snow').shadowRoot, loading = root.getElementById('loading'), menu = root.getElementById('home');
    const bar = loading.querySelector('[role=progressbar]');
    const progress = () => Number.parseFloat(bar.getAttribute('aria-valuenow'));
    const start = progress();
    const observer = new MutationObserver(() => {
      if (progress() > start) startup.advanced = true;
      if (menu.hidden) return;
      startup.complete = progress() === 100 && ['ride', 'everything'].every((name) => performance.getEntriesByName(name, 'mark').length)
        && !document.querySelector('script[data-file]');
      observer.disconnect();
    });
    observer.observe(root, { subtree: true, attributes: true, attributeFilter: ['aria-valuenow', 'hidden'] });
    return loading.getClientRects().length && start >= 0 && start < 100 && menu.hidden && !Snow.home.on && Snow.play.waits.has('menu');
  });
  ok(early, 'the progress bar appears while the menu waits');
  await p.keyboard.press('Enter');
  await p.mouse.click(100, 80);
  await until(() => window.Snow?.game);
  await p.evaluate(() => { Snow.game.parts.frame.draw = () => {}; }); // Skip software rendering once the mountain exists.
  await until(() => Snow.home.on && document.getElementById('snow').shadowRoot.getElementById('loading').hidden);
  ok(await p.evaluate(() => startup.advanced && startup.complete), 'progress advances and the first menu waits for the ride, mountain and all bundled files');
  ok(await p.evaluate(() => !startup.cameras && !startup.plays && Snow.music.level.quiet), 'loading does not activate the camera or play audio');
  ok(await p.evaluate(() => Snow.people.there && !!Snow.bodyReader && Snow.music.TRACKS.every((t) => t.el?.paused && t.el.readyState >= 2)),
    'rider data, the motion model and paused music are available before a ride');
  ok(await p.evaluate(async () => {
    const { course } = Snow, built = course.building;
    let reused = !!built;
    for (const name of Object.keys(course.RUNS)) {
      await course.raise(name);
      reused &&= course.built && course.building === built;
    }
    await course.raise(null);
    return reused;
  }), 'switching courses reuses the gates prepared during startup');

  await p.evaluate(() => { startup.game = Snow.game; });
  await tap('#home [data-of=free]');
  await until(() => Snow.game.flow.state === 'ride' && !Snow.home.on);
  await tap('#open');
  await tap('#panel [data-do=main]');
  await until(() => Snow.home.on);
  ok(await p.evaluate(() => startup.game === Snow.game && document.getElementById('snow').shadowRoot.getElementById('loading').hidden), 'a free ride returns to the same loaded game');
  ok(!errors.length, errors.join('\n') || 'no page errors');
  await T.done(b);
})().catch(T.fail);
