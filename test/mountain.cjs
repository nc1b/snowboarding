// Opens the built file from disk, as a player would, on a slow made-up graphics card. Used by the tests beside it.
const { chromium } = require('playwright'), path = require('path');
exports.url = `file://${path.resolve(__dirname, '../snowbody.html')}?q=0`;
exports.launch = (more = [], o = {}) => chromium.launch({ ...o, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-watchdog', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-features=WebRtcHideLocalIpsWithMdns', ...more] });
exports.open = async (b, { size = [240, 135], name = '', lookup = null, until = 'ride', blind = false } = {}) => {
  const p = await (await b.newContext({ viewport: { width: size[0], height: size[1] } })).newPage(); p.errs = [];
  p.on('pageerror', (e) => { p.errs.push(String(e)); console.log(`${name} PAGE ERROR ${String(e.stack).slice(0, 500)}`); });
  p.on('console', (m) => { if (/^(warning|error)$/.test(m.type()) && !/GL Driver/.test(m.text())) { p.errs.push(m.text()); console.log(`${name} ${m.type()} ${m.text().slice(0, 300)}`); } });
  await p.route('https://raw.githubusercontent.com/**', (r) => r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: '{"version": 0}' })); // the same with and without a network: nothing newer
  if (lookup) await p.addInitScript((l) => { let s; Object.defineProperty(window, 'Snow', { configurable: true, get: () => s, set: (v) => { s = v; s.lookup = l; } }); }, lookup);
  await p.goto(exports.url);
  if (blind) { await p.waitForFunction(() => window.Snow?.game, null, { timeout: 100000, polling: 200 }); await p.evaluate(() => { const f = Snow.game.parts.frame, draw = f.draw; f.draw = (...a) => { if (window.seeing) draw.apply(f, a); }; }); } // where only what happens matters, nothing is drawn: many times faster
  // Software rendering now warms the whole mountain before the first ride.
  await p.waitForFunction((u) => window.Snow?.game && performance.getEntriesByName(u).length, until, { timeout: 240000, polling: 400 });
  return p;
};
exports.look = async (p, file, size = [800, 450]) => { if (!process.env.SHOTS) return; const was = p.viewportSize(); await p.setViewportSize({ width: size[0], height: size[1] }); await p.evaluate(() => new Promise((ok) => { window.seeing = true; let n = 0; const f = () => (++n > 2 ? ok() : requestAnimationFrame(f)); f(); })); await p.screenshot({ path: `${process.env.SHOTS}/${file}.png` }); await p.setViewportSize(was); await p.evaluate(() => { window.seeing = false; }); }; // bigger, for people to look at
let bad = 0; exports.ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) bad++; };
exports.done = async (b) => { await b.close(); console.log(bad ? `${bad} FAILED` : 'all good'); process.exit(bad ? 1 : 0); };
exports.fail = (e) => { console.error(String(e.stack).slice(0, 900)); process.exit(1); };
