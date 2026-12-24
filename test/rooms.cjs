// Rooms alone, without the mountain, so it takes seconds:  node test/rooms.cjs         ten riders, with a lookup server of our own
//                                                          node test/rooms.cjs --live  three riders, through the real one
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const live = process.argv.includes('--live'), MANY = live ? 3 : 10, shots = process.env.SHOTS, src = (f) => fs.readFileSync(path.join(__dirname, '../src', f), 'utf8').replace("${'{{panel.css}}'}", () => fs.readFileSync(path.join(__dirname, '../src/panel.css'), 'utf8'));
const parts = /OURS = \[(.*?)\]/.exec(fs.readFileSync(path.join(__dirname, '../build.py'), 'utf8'))[1].match(/[\w./]+\.js/g).filter((f) => f !== 'boot.js'); // the same as in the game, in the same order
let bad = 0; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) bad++; };
(async () => {
  const server = live ? null : require('peer').PeerServer({ host: '127.0.0.1', port: 9010, path: '/' }); if (server) await new Promise((r) => setTimeout(r, 400));
  const proxy = live && process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY } : undefined;
  const b = await chromium.launch({ proxy, args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] });
  const open = async (name, k) => {
    const p = await (await b.newContext({ viewport: { width: 900, height: 700 } })).newPage(); p.on('pageerror', (e) => ok(false, `${name}: ${e}`));
    await p.setContent('<title>x</title><body style="background:#6a8eb7;margin:0"><canvas id="view" tabindex="0"></canvas>');
    await p.evaluate(([lookup, version]) => { window.Snow = { files: [], edition: version && { version }, source: 'http://127.0.0.1:9/', lookup, line: Array.from({ length: 160 }, (_, i) => [40 * Math.sin(i / 9), 2400 - i * 42]) }; window.leaked = 0; for (const t of ['keydown', 'click', 'pointerdown']) addEventListener(t, () => { window.leaked++; }); }, [live ? {} : { host: '127.0.0.1', port: 9010, path: '/', secure: false }, k === 2 ? 4 : 5]); // Cy has an older file
    for (const f of parts) await p.addScriptTag({ content: src(f) });
    await p.click('#home [data-of=friends]'); await p.fill('#name', name); return p;
  };
  const state = (p) => p.evaluate(() => ({ role: Snow.rooms.role, id: Snow.rooms.me.id, colour: Snow.rooms.me.colour, riders: [...Snow.rooms.riders.values()], code: Snow.rooms.code, said: Snow.ui && document.querySelector('#snow').shadowRoot.querySelector('#say').textContent }));
  const size = (p, n, ms = 10000) => p.waitForFunction((n) => Snow.rooms.riders.size === n, n, { timeout: ms });
  const said = (p, re) => p.waitForFunction((s) => new RegExp(s).test(document.querySelector('#snow').shadowRoot.querySelector('#say').textContent), re.source, { timeout: 20000 }).then(() => true, () => false);

  const people = await Promise.all(['Ana', 'Ben', '<b>Cy</b>', 'Dee', 'Eli', 'Fay', 'Gus', 'Hal', 'Ivy', 'Jo'].slice(0, MANY).map(open)), [host, ...guests] = people;
  if (shots) await host.screenshot({ path: `${shots}/ui-home.png` });
  await host.click('[data-do=host]'); await host.waitForFunction(() => Snow.rooms.code, null, { timeout: 20000 });
  const { code } = await state(host); ok(/^\d{6}$/.test(code), `a room code of six digits: ${code}`);
  ok((await host.textContent('.bibs.show')).replace(/\s/g, '') === code, 'the host sees it');

  const type = async (p, c) => { await p.fill('#code', ''); await p.locator('#code').pressSequentially(c); };
  await type(guests[0], String((+code + 1) % 1e6).padStart(6, '0')); ok(await said(guests[0], /no open room/), 'a wrong code is explained');
  ok(await guests[0].inputValue('#code') !== '', 'and still there to correct');
  const t = Date.now();
  await Promise.all(guests.map((p, i) => type(p, i % 2 ? code : `${code.slice(0, 3)} ${code.slice(3)}`)));
  await Promise.all(people.map((p) => size(p, MANY - 1))); ok(true, `${MANY} riders together, ${((Date.now() - t) / 1000).toFixed(1)} s after typing the code`);
  const all = await Promise.all(people.map(state));
  ok(new Set(all.map((s) => s.id)).size === MANY && new Set(all.map((s) => s.colour)).size === MANY, 'everyone has a place and a jacket colour of their own');
  ok(all.every((s) => s.riders.every((r) => all.find((o) => o.id === r.id).colour === r.colour)), 'and everyone agrees on whose is whose');
  ok(all[0].riders.some((r) => r.name === 'bCy/b'), 'names can’t carry markup');
  const crew = (p) => p.evaluate(() => { const r = document.querySelector('#snow').shadowRoot, shut = r.querySelector('#panel').hidden; if (shut) Snow.office.open(true); const l = [...r.querySelectorAll('.crew li')].map((l) => l.textContent.replace(/\s+/g, ' ')); if (shut) Snow.office.open(false); return l; }), seen = await crew(host), theirs = await crew(guests[1]);
  ok(seen.filter((x) => /older file/.test(x)).length === 1 && /Cy.*older file/.test(seen.find((x) => /older/.test(x))), 'everybody sees who has an older file of the game'); ok(theirs.filter((x) => /newer file/.test(x)).length === MANY - 1 && await said(guests[1], /Your file is older/), 'and who has it is told so');
  await guests[0].evaluate(() => { document.querySelector('#snow').shadowRoot.getElementById('panel').hidden && Snow.office.open(true); Snow.office.acts.page('rider'); }); for (const x of ['girl:1', 'skin:4', 'hair:8', 'tone:6', 'fit:2', 'hat:3', 'eyes:1']) await guests[0].click(`[data-of="${x}"]`); await guests[0].evaluate(() => { Snow.office.acts.page('race'); Snow.office.open(false); }); await guests[0].waitForTimeout(400);
  ok((await Promise.all(people.map((p, i) => i === 1 || p.evaluate((id) => { const l = Snow.riders.shown.get(id).look; return l.girl === 1 && l.skin === 4 && l.hair === 8 && l.tone === 6 && l.fit === 2 && l.hat === 3 && l.eyes === 1; }, all[1].id)))).every(Boolean), 'everybody sees the rider somebody has chosen: a girl, brown skin, a blue ponytail, varsity jacket, cap turned round, shades');
  ok((await Promise.all(people.map((p) => p.evaluate(() => window.leaked)))).every((n) => n === 0), 'nothing typed or clicked in the panel reaches the game');
  if (shots) { await host.screenshot({ path: `${shots}/ui-room.png` }); await guests[0].evaluate(() => Snow.office.open(true)); await guests[0].screenshot({ path: `${shots}/ui-guest.png` }); }

  // moves and messages, passed on by the host and never under somebody else's name
  await Promise.all(people.map((p) => p.evaluate(() => { window.got = { moves: new Set(), emoji: [] }; Snow.rooms.on('moves', (id) => got.moves.add(id)); Snow.rooms.on('message', (m, from) => { if (m.k === 'emoji') got.emoji.push([from, m.i]); }); })));
  await Promise.all(people.map((p) => p.evaluate(async () => { for (let i = 0; i < 12; i++) { const v = new DataView(new ArrayBuffer(634)); v.setUint8(0, 1); v.setUint8(1, 0); v.setUint8(2, 60); v.setUint32(4, performance.now()); Snow.rooms.move(v.buffer); await new Promise((r) => setTimeout(r, 60)); } })));
  await guests[1].evaluate(() => Snow.rooms.send({ k: 'emoji', i: 3, from: 0 })); await guests[1].waitForTimeout(500);
  const got = await Promise.all(people.map((p) => p.evaluate(() => ({ moves: [...got.moves].sort(), emoji: got.emoji }))));
  ok(got.every((g, i) => g.moves.length === MANY - 1 && !g.moves.includes(all[i].id)), 'everyone’s moves reach everyone else');
  ok(got.every((g, i) => (i === 2 ? !g.emoji.length : g.emoji.length === 1 && g.emoji[0][0] === all[2].id && g.emoji[0][1] === 3)), 'so do reactions, under the right name');

  if (!live) {
    const late = await open('Late'); await type(late, code); ok(await said(late, /full/), 'an eleventh is told the room is full'); ok((await state(host)).riders.length === 9, 'and nobody is disturbed');
    await host.click(`[data-do=kick][data-of="${all[9].id}"]`); ok(await said(guests[8], /taken you out/), 'the host can take somebody out'); await Promise.all(people.slice(0, 9).map((p) => size(p, 8)));
    await host.click('[data-do=lock]'); await type(late, code); ok(await said(late, /locked/), 'and lock the room'); await host.click('[data-do=lock]');
    await type(late, code); await size(late, 9); ok(true, 'unlocked, a free place can be taken'); 
    await late.goto('about:blank'); await Promise.all(people.slice(0, 9).map((p) => size(p, 8, 3000))); ok(true, 'closing the page is noticed at once');
    await guests[7].context().close(); const gone = Date.now(); await Promise.all(people.slice(0, 8).map((p) => size(p, 7, 25000))); ok(true, `a computer that just dies, after ${((Date.now() - gone) / 1000).toFixed(0)} s`);
  }
  await guests[0].evaluate(() => Snow.ui && document.querySelector('#snow').shadowRoot.querySelector('#panel').hidden && Snow.office.show('race'));
  await guests[0].click('[data-do=leave]'); await size(host, MANY - (live ? 2 : 4)); ok((await state(guests[0])).role === null, 'a guest can leave');
  await type(guests[0], code); await size(host, MANY - (live ? 1 : 3)); ok(true, 'and come back with the same code');
  await host.click('[data-do=leave]'); ok(await said(guests[1], /closed/), 'when the host closes the room, everybody is told'); ok((await state(guests[1])).riders.length === 0, 'and rides on alone');
  await type(await (async () => { if (await guests[1].evaluate(() => document.querySelector('#snow').shadowRoot.querySelector('#panel').hidden)) await guests[1].click('#home [data-of=friends]'); return guests[1]; })(), code); ok(await said(guests[1], /no open room/), 'a closed room’s code is dead');
  await b.close(); server?.close?.(); console.log(bad ? `${bad} FAILED` : 'all good'); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(String(e.stack).slice(0, 700)); process.exit(1); });
