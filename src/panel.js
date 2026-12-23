// Everything of ours that is on the page: the race office, what lies over the picture while riding, the scan and the podium. The looks are in panel.css.
(() => {
  const Snow = window.Snow ??= {}, { rooms, riders, play, chair, course, rivals, music, goggles, mirror, weather, real, school, crash } = Snow, { COLOURS } = riders, { me } = rooms, { clock, nth } = play;
  const kept = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const keep = (k, v) => { try { localStorage.setItem(k, v); } catch { /* a page opened from disk may have no storage */ } };
  const pick = (k, list, or) => (list.includes(kept(k)) ? kept(k) : or);
  me.name = kept('snow.name') ? rooms.clean(kept('snow.name')) : '';
  { const c = Number(kept('snow.colour') ?? NaN); me.colour = Number.isInteger(c) && COLOURS[c] ? c : 0; }
  const like = { tab: 'friends', run: pick('snow.run', Object.keys(course.RUNS), 'sprint'), level: pick('snow.level', ['none', ...Object.keys(rivals.LEVELS)], 'medium') };
  real.me.style = pick('snow.style', Object.keys(real.STYLES), 'real');
  let game = null, busy = '', tried = '', quiet = 0, brief = 0, counted = 0, flashed = 0, listed = 0, song = null, mapped = '';

  const host = document.createElement('div'); host.id = 'snow';
  // The game takes any key or click for "ride": what happens in here stays in here.
  for (const t of ['click', 'keydown', 'keyup', 'keypress', 'pointerdown', 'pointerup', 'pointermove', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'touchmove', 'wheel']) host.addEventListener(t, (e) => e.stopPropagation(), { passive: true });
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>${'{{panel.css}}'}</style><div id="rush"></div><div id="tags"></div><button id="open" class="lean" aria-expanded="false" aria-controls="panel"></button><section id="panel" aria-label="Race" hidden></section>
    <ol id="tower" hidden></ol><svg id="map" hidden aria-hidden="true"></svg><div id="strip" hidden><div id="place" class="lean"></div><div id="time" class="lean"></div></div><div id="split" class="lean" role="status" hidden></div>
    <div id="count" aria-live="assertive"></div><div id="trick" hidden></div><div id="bar" hidden></div><div id="faces" class="lean" hidden></div>
    <div id="dash" hidden><div id="speed"></div><button id="boost" class="lean" aria-label="Boost">Boost</button><div id="edge" class="lean" hidden><svg viewBox="0 0 54 34" aria-hidden="true"><path class="floor" d="M1 29.500h52"/><g><path class="boot" d="M21 24V9.500h9.500l1.500 7 7 3.200V24z"/><rect class="board" x="12" y="24" width="31" height="4.500" rx="2"/></g></svg><p><b></b><span></span></p></div></div>
    <section id="lesson" aria-live="polite" hidden><h2></h2><p class="how"></p><p class="why"></p><div class="row"><button class="text" data-do="pass">Skip this one</button><button class="text" data-do="out">Leave the school</button></div></section>
    <div id="scan" hidden><h2 role="status"></h2><canvas width="800" height="500"></canvas><p></p><div class="row"></div></div><canvas id="ray" width="800" height="500" hidden></canvas><section id="end" aria-label="Results" hidden></section><div id="say" class="lean" role="status" hidden></div>`;
  const $ = (id) => root.getElementById(id), show = (e, on) => { if (e.hidden === on) e.hidden = !on; }, text = (e, t) => { if (e.textContent !== t) e.textContent = t; }, html = (e, t) => { if (e.was !== t) e.innerHTML = e.was = t; };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`), spaced = (c) => `${c.slice(0, 3)} ${c.slice(3)}`, css = (i) => COLOURS[i][1], bib = (n, c) => `<i class="bib" style="--c:${css(c)};font-style:normal">${n}</i>`;
  const jacket = (c, n = '') => `<svg viewBox="0 0 64 60" aria-hidden="true"><g stroke="#14233f" stroke-width="2.200" stroke-linejoin="round"><path d="M21 8 11 14 3 40l10 4 5-14v26h28V30l5 14 10-4-8-26-10-6Z" fill="${css(c)}"/><path d="M21 8q11 9 22 0l-3-4q-8-3-16 0Z" fill="${css(c)}"/></g><path d="M18.500 31h27v4h-27zM5.500 34.500l9.300 3.700-1.200 3.600-9.300-3.700zM58.500 34.500l-9.300 3.700 1.200 3.600 9.300-3.700z" fill="#168aa3"/><path d="M18.500 35h27v2.600h-27z" fill="#fff3d6"/>${n === '' ? '<path d="M32 13v42" stroke="#14233f" stroke-width="1.800"/>' : `<rect x="21.500" y="17" width="21" height="22" rx="1.500" fill="#fff" stroke="#14233f" stroke-width="1.800"/><text x="32" y="34" text-anchor="middle" font-size="16" font-weight="800" fill="#14233f">${n}</text>`}</svg>`;
  const WHY = { digits: 'The code is 6 numbers.', nobody: 'There’s no open room with that code. Check the numbers with your friend.', blocked: 'Found the room, but this Wi-Fi won’t let the two computers talk to each other. A phone hotspot usually works.',
    unreachable: 'Can’t reach the room service. Check your internet; some school networks block it.' };

  // ---- the race office ----
  const choice = (what, list, on) => `<div class="choice" role="group">${list.map(([k, n]) => `<button class="lean" data-do="${what}" data-of="${k}" aria-pressed="${k === on}">${n}</button>`).join('')}</div>`;
  const row = (name, what, list, on, about = '') => `<div class="pick"><h3>${name}</h3>${choice(what, list, on)}${about ? `<p class="soft">${about}</p>` : ''}</div>`, names = (o) => Object.entries(o).map(([k, x]) => [k, x.name ?? x]);
  const runs = () => row('Course', 'run', names(course.RUNS), like.run, `${course.RUNS[like.run].about}.`), rules = () => row('Riding', 'style', names(real.STYLES), real.me.style, real.STYLES[real.me.style].about) + row('Weather', 'sky', Object.entries(weather.MODES), weather.me.mode, 'New snow makes the piste slippery.');
  function draw() {
    const inside = rooms.inside && rooms.code, open = !$('panel').hidden; text($('open'), inside ? `Room ${spaced(rooms.code)}` : play.round ? 'Menu' : 'Race'); $('open').classList.toggle('in', !!inside || !!play.round); show($('open'), !open);
    if (!open) return;
    const digits = ($('code')?.value ?? tried).replace(/\D/g, ''), called = $('name')?.value ?? me.name, focus = root.activeElement?.id, top = $('panel').scrollTop, tab = rooms.role || busy ? 'friends' : like.tab, crew = [me, ...rooms.riders.values()];
    let h = `<header><h2>${busy || rooms.role ? (inside && !busy ? 'Your room' : busy) : 'Race'}</h2><button class="shut" data-do="shut" aria-label="Close">×</button></header>`;
    if (busy) h += '<p class="soft">This takes a few seconds.</p><button class="go quiet lean" data-do="leave">Cancel</button>';
    else if (rooms.role) {
      const lead = rooms.role === 'host';
      h += `<div class="bibs show" role="img" aria-label="Room code ${spaced(rooms.code ?? '')}">${bibs(rooms.code ?? '')}</div><p>${lead ? 'Friends open this same file, press Race and type this code.' : 'The host picks course, riding and weather, and starts the race. Until then, ride where you like.'}</p>
        <ul class="crew">${crew.map((r) => `<li>${bib(r.id + 1, r.colour)}${esc(r === me ? `${me.name || 'You'} (you)` : r.name)}${lead && r !== me ? `<button class="text" data-do="kick" data-of="${r.id}" aria-label="Take ${esc(r.name)} out of the room">Remove</button>` : ''}</li>`).join('')}</ul>
        ${lead ? (play.round ? '<button class="go quiet lean" data-do="end">Stop this race</button>' : `<div class="picks">${runs()}${rules()}</div><div class="stack"><button class="go lean" data-do="race">Start the race</button><button class="go quiet lean" data-do="tricks">Trick battle, 2 minutes</button></div>`) : ''}
        <div class="row">${lead ? `<button class="text" data-do="lock" aria-pressed="${rooms.locked}">${rooms.locked ? 'Unlock the room' : 'Lock the room'}</button><button class="text" data-do="copy">Copy the code</button>` : ''}<button class="text" data-do="leave">${lead ? 'Close the room' : 'Leave the room'}</button></div>`;
    } else {
      h += `<div class="tabs" role="tablist"><button class="lean" role="tab" data-do="tab" data-of="friends" aria-selected="${tab === 'friends'}">With friends</button><button class="lean" role="tab" data-do="tab" data-of="alone" aria-selected="${tab === 'alone'}">On your own</button></div>`;
      const looks = `<label class="field">Your name<input id="name" maxlength="14" autocomplete="off" spellcheck="false" placeholder="On your bib"></label><fieldset><legend>Your jacket</legend><div class="jackets">${COLOURS.map(([n], i) => `<button data-do="colour" data-of="${i}" aria-label="${n}" title="${n}" aria-pressed="${i === me.colour}">${jacket(i)}</button>`).join('')}</div></fieldset>`;
      if (tab === 'friends') h += `${looks}<button class="go lean" data-do="host">Start a room</button><hr><label class="stack"><h3>Join a friend: type their code</h3><div class="bibs">${bibs(digits, true)}<input id="code" inputmode="numeric" autocomplete="off" maxlength="9" aria-label="Six-digit room code"></div></label>`;
      else {
        const b = play.runs.best[like.run];
        h += `<div class="picks">${runs()}${row('Rivals', 'level', [['none', 'None'], ...names(rivals.LEVELS)], like.level)}${rules()}</div>
          ${play.round ? '<button class="go quiet lean" data-do="end">Stop this race</button>' : '<div class="stack"><button class="go lean" data-do="solo">Start the race</button><div class="two"><button class="go quiet lean" data-do="learn">Learn to ride</button><button class="go quiet lean" data-do="alone">Trick run</button></div></div>'}
          <div class="stack"><p>${b ? `Your best here is <b>${clock(b.time)}</b>. It rides along when you race again.` : 'Your first run here will be saved, so you can race it later.'}</p><div class="row">${b ? '<button class="text" data-do="save">Send it to a friend</button>' : ''}<button class="text" data-do="load">Race a friend’s run</button></div></div><hr>${looks}`;
      }
    }
    h += `<hr><div class="stack">${song ? `<div id="song"><span>Playing: <b>${esc(song[0])}</b> by ${esc(song[1])}</span><button class="text" data-do="skip">Next</button></div>` : ''}<p class="soft">← →: edges. ↓: stop. ↑: tuck. Space: jump. ${real.me.style === 'arcade' ? 'Shift: boost. ' : ''}F: snowball. ${rooms.role ? '1 to 6: react. T: catch up with a friend. ' : ''}C: ride from your chair with the camera. M: music and sound.</p></div>`;
    $('panel').innerHTML = h; $('panel').scrollTop = top;
    if ($('name')) $('name').value = called; if ($('code')) $('code').value = digits; if (focus) $(focus)?.focus({ preventScroll: true });
  }
  const bibs = (c, typing) => [0, 1, 2, null, 3, 4, 5].map((i) => (i === null ? '<i class="space"></i>' : `<i class="${typing && i === c.length ? 'next' : ''}">${c[i] ?? ''}</i>`)).join('');
  function open(on) { $('panel').hidden = !on; $('open').setAttribute('aria-expanded', on); if (on) { show($('end'), false); } draw(); if (!on) document.getElementById('view')?.focus(); side(); }
  function named() { if (!$('name')) return; const v = $('name').value.trim(); me.name = v ? rooms.clean(v) : ''; keep('snow.name', me.name); if (!me.name) me.name = `Rider ${10 + Math.floor(Math.random() * 90)}`; }
  async function going(words, f) { busy = words; draw(); try { await f; } finally { busy = ''; draw(); } }
  const acts = {
    shut: () => open(false), tab: (t) => { named(); like.tab = t; draw(); }, run: (k) => { like.run = k; keep('snow.run', k); draw(); }, level: (k) => { like.level = k; keep('snow.level', k); draw(); }, style: (k) => { real.me.style = k; keep('snow.style', k); draw(); }, sky: (k) => { weather.choose(k); draw(); },
    learn: () => { named(); open(false); school.start(); }, pass: () => school.skip(), out: () => school.end(), colour: (i) => { me.colour = +i; keep('snow.colour', i); draw(); },
    host: () => { named(); return going('Making your room', rooms.host()); },
    async join() { tried = $('code').value; named(); await going('Joining', rooms.join(tried)); tried = ''; open(false); tell(`You’re in, with ${rooms.riders.size === 1 ? [...rooms.riders.values()][0].name : `${rooms.riders.size} others`}. The host starts the race.`, 6000); },
    leave: () => { busy = ''; play.leave(); rooms.leave(); draw(); side(); },
    copy: async () => { const c = rooms.code; try { await navigator.clipboard.writeText(c); } catch { const t = document.createElement('input'); t.value = c; $('panel').append(t); t.select(); document.execCommand('copy'); t.remove(); } tell('Code copied.', 2000); },
    kick: (id) => rooms.kick(+id), lock: () => rooms.lock(!rooms.locked), skip: () => music.skip(),
    race: () => { open(false); play.start('race', like.run); }, tricks: () => { open(false); play.start('tricks', like.run); }, end: () => { play.end(); draw(); },
    solo: () => { named(); open(false); play.begin({ mode: 'race', run: like.run, level: like.level === 'none' ? null : like.level, ghost: play.runs.best[like.run] ?? null }); },
    alone: () => { named(); open(false); play.begin({ mode: 'tricks', run: like.run }); }, again: () => { if (last) { show($('end'), false); play.begin(last); } },
    save: async () => { const r = play.runs.best[like.run], a = document.createElement('a'); a.href = URL.createObjectURL(await play.bundle(r)); a.download = `${r.name} ${course.RUNS[r.run].name} ${clock(r.time).replace(':', '-')}.snowrun`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); tell('Send that file to a friend. They race it with “Race a friend’s run”.', 6000); },
    load: () => { const i = Object.assign(document.createElement('input'), { type: 'file', accept: '.snowrun' }); i.onchange = async () => { if (!i.files[0]) return; try { const run = await play.unbundle(i.files[0]); named(); open(false); last = { mode: 'race', run: run.run, ghost: { ...run, counts: true } }; play.begin(last); } catch (e) { tell(e.message); } }; i.click(); },
    chair: () => { chair.toggle(); if (chair.me.state !== 'off') open(false); }, ride: () => chair.go(), centre: () => chair.again(),
    toss: () => { play.toss(); }, hop: () => play.hop(), faces: () => show($('faces'), $('faces').hidden), face: (i) => { play.react(+i); show($('faces'), false); }, close: () => show($('end'), false),
  };
  let last = null;
  const wrong = (err) => { if (err.message !== 'left') tell(WHY[err.message] ?? err.message, 7000); };
  root.addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.id === 'open') return open(true);
    try { await acts[b.dataset.do]?.(b.dataset.of); } catch (err) { wrong(err); }
    if (!b.closest('#panel') || $('panel').hidden) document.getElementById('view')?.focus(); // back to the ride's keys
  });
  root.addEventListener('input', (e) => {
    if (e.target.id !== 'code') return;
    const d = e.target.value = e.target.value.replace(/\D/g, '').slice(0, 6); e.target.closest('.bibs').querySelectorAll('i').forEach((i) => i.remove()); e.target.insertAdjacentHTML('beforebegin', bibs(d, true));
    if (d.length === 6) acts.join().catch((err) => { wrong(err); $('code')?.select(); }); // nothing more to press
  });
  root.addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (!$('end').hidden) show($('end'), false); else open(false); } else if (e.key === 'Enter' && e.target.id === 'name') e.target.blur(); });
  const press = (on) => (e) => { play.boost.held = on; if (on) e.preventDefault(); }; $('boost').addEventListener('pointerdown', press(true)); for (const t of ['pointerup', 'pointercancel', 'pointerleave']) $('boost').addEventListener(t, press(false));

  // ---- over the picture ----
  function tell(words, ms = 4500) { text($('say'), words); show($('say'), true); clearTimeout(quiet); quiet = setTimeout(() => show($('say'), false), ms); }
  function count(words, ms = 0, small = '') { const c = $('count'); clearTimeout(counted); c.innerHTML = words ? `${esc(words)}${small ? `<small>${esc(small)}</small>` : ''}` : ''; c.classList.remove('beat'); if (words) { void c.offsetWidth; c.classList.add('beat'); } if (ms) counted = setTimeout(() => { c.innerHTML = ''; }, ms); }
  function trick(name, points) { const t = $('trick'), n = t.cloneNode(false); n.innerHTML = `${esc(name)}<span>${esc(points)}</span>`; n.hidden = false; t.replaceWith(n); clearTimeout(brief); brief = setTimeout(() => show(n, false), 2200); }
  function split({ n, time, place, of, gap }) { const s = $('split'), c = s.cloneNode(false); c.className = `lean ${gap === null ? 'even' : gap > 0 ? 'behind' : ''}`; c.textContent = `Checkpoint ${n}: ${gap === null ? clock(time) : `${gap > 0 ? '+' : '−'}${Math.abs(gap).toFixed(2)}`}${of > 1 ? `, ${nth(place)}` : ''}`; c.hidden = false; s.replaceWith(c); clearTimeout(flashed); flashed = setTimeout(() => show(c, false), 3500); }
  function passed() { const l = $('lesson'); l.classList.add('good'); play.beep(660, .12); setTimeout(() => play.beep(990, .2), 110); setTimeout(() => l.classList.remove('good'), 1450); }
  let taught = '', said = 0;
  function lesson() {
    const s = school.on && $('panel').hidden && game.flow.state !== 'title' ? school.step : null; show($('lesson'), !!s); if (!s) return; const l = $('lesson'); l.style.setProperty('--part', school.passed ? 1 : school.part.toFixed(3));
    const t = `${school.n}${s.how}`; if (t === taught) return; taught = t; text(l.querySelector('h2'), `${school.n + 1} of ${school.STEPS.length}. ${s.name}`); l.querySelector('.how').innerHTML = s.how; text(l.querySelector('.why'), s.why);
  }
  function edge(now) { // which edge we stand on, how steeply, and what the board is doing
    const m = real.me, r = game.ride, e = $('edge'), k = Math.max(-50, Math.min(50, m.tilt * 57.3)), g = e.querySelector('g'); g.setAttribute('transform', `${r.switch ? 'translate(55 0) scale(-1 1) ' : ''}rotate(${m.edge === 'Flat board' ? 0 : k.toFixed(1)} ${k > 0 ? 43 : 12} 28.5)`);
    const slips = r.strain > .5 && !r.air; e.classList.toggle('bad', slips || r.down > 0); if (now - said < 140) return; said = now;
    const on = r.air || r.seat || r.rail || r.down > 0 ? '' : r.ice > .5 ? ' on ice' : weather.me.lies > .25 ? ' on new snow' : r.powder > .5 ? ' in powder' : r.groomed > .5 ? ' on groomed snow' : '';
    text(e.querySelector('b'), m.edge === 'Flat board' ? m.edge : `${m.edge} ${m.deg}°`); text(e.querySelector('span'), slips ? 'The edge is slipping' : m.does + on);
  }
  function finish(place, time) { const alone = play.standing().length < 2; count(alone ? 'Finish' : nth(place), 3000, clock(time)); if (place === 1 && !alone) paper(); }
  function paper() { const c = ['#e8651b', '#ffd166', '#168aa3', '#1e62d0', '#f7fafd', '#c92a2a'], box = document.createElement('div'), r = (a, b) => a + Math.random() * (b - a); box.innerHTML = Array.from({ length: 60 }, (_, i) => `<i class="paper" style="left:${r(0, 100)}%;background:${c[i % 6]};--t:${r(2, 4)}s;--w:${r(0, .7)}s;--x:${r(-90, 90)}px;--r:${r(300, 1100)}deg"></i>`).join(''); $('tags').before(box); setTimeout(() => box.remove(), 5000); }
  function splat() {
    $('splat')?.remove(); const s = document.createElement('div'), r = (a, b) => a + Math.random() * (b - a); s.id = 'splat';
    s.innerHTML = Array.from({ length: 7 }, (_, i) => { const w = i ? r(5, 15) : r(22, 30); return `<i style="left:${i ? r(2, 88) : r(24, 48)}%;top:${i ? r(4, 78) : r(14, 40)}%;width:${w}vmax;height:${w * r(.7, 1)}vmax;border-radius:${r(40, 60)}% ${r(40, 60)}% ${r(38, 62)}% ${r(38, 62)}%;rotate:${r(0, 360)}deg"></i>`; }).join('');
    $('tags').before(s); setTimeout(() => s.remove(), 2000);
  }
  function emoji(id, face) { const f = document.createElement('div'); f.className = `face${id === me.id ? ' own' : ''}`; f.textContent = face; root.append(f); if (id !== me.id) faces.push({ id, f }); setTimeout(() => f.remove(), 2500); }
  const faces = [], tags = new Map();

  function map() { // the piste as it lies on the mountain, and everybody on it
    const r = play.round, on = r?.mode === 'race' && $('panel').hidden; show($('map'), !!on); if (!on) return;
    const m = $('map'), from = course.START, long = r.to - from, start = course.spot(from), X = (p) => (p.x - start.x) / long * 1000, Y = (p) => (start.z - p.z) / long * 1000;
    if (mapped !== r.run) {
      mapped = r.run; const pts = Array.from({ length: 121 }, (_, i) => course.spot(from + long * i / 120)).map((p) => [X(p), Y(p)]), xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), d = `M${pts.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L')}`, e = pts.at(-1);
      m.setAttribute('viewBox', `${Math.min(...xs) - 26} -26 ${Math.max(...xs) - Math.min(...xs) + 52} ${Math.max(...ys) + 52}`);
      m.innerHTML = `<g><path class="way" style="stroke:#14233f;stroke-width:17" d="${d}"/><path class="way" d="${d}"/><path class="done" pathLength="1000" stroke-dasharray="0 2000" d="${d}"/>${r.checks.map((c) => { const p = course.spot(c); return `<circle class="gate" cx="${X(p)}" cy="${Y(p)}" r="11"/>`; }).join('')}<rect class="end" x="${e[0] - 14}" y="${e[1] - 14}" width="28" height="28" rx="3"/></g><g class="all"></g>`;
    }
    const rows = play.standing(), all = m.lastChild; m.querySelector('.done').setAttribute('stroke-dasharray', `${Math.max(0, Math.min(1000, ((rows.find((x) => x.me)?.s ?? 0) - from) / long * 1000))} 2000`);
    while (all.children.length > rows.length) all.lastChild.remove(); while (all.children.length < rows.length) all.append(document.createElementNS('http://www.w3.org/2000/svg', 'circle'));
    [...rows].sort((a, b) => a.me - b.me).forEach((x, i) => { const p = course.spot(Math.max(from, Math.min(x.s, r.to))), c = all.children[i]; c.setAttribute('cx', X(p)); c.setAttribute('cy', Y(p)); c.setAttribute('r', x.me ? 21 : 15); c.setAttribute('class', x.me ? 'r me' : 'r'); c.setAttribute('fill', css(x.colour)); });
  }
  function side() { // who is where
    const on = !!game && $('panel').hidden, r = play.round, riding = on && game.flow.state !== 'title', rows = play.standing(), crowd = rooms.inside && rooms.riders.size > 0;
    show($('bar'), riding && crowd); if (!riding || !crowd) show($('faces'), false);
    if (riding && crowd && !$('bar').children.length) { $('bar').innerHTML = '<button class="lean" data-do="toss">Snowball<kbd>F</kbd></button><button class="lean" data-do="faces">React<kbd>1–6</kbd></button><button class="lean" data-do="hop">Catch up<kbd>T</kbd></button>'; $('faces').innerHTML = play.EMOJI.map((f, i) => `<button data-do="face" data-of="${i}" aria-label="React ${i + 1}">${f}</button>`).join(''); }
    show($('tower'), on && (r ? rows.length > 1 : crowd)); map(); if ($('tower').hidden) return;
    const list = r ? rows.map((x) => ({ ...x, v: r.mode === 'tricks' ? x.points.toLocaleString('en') : x.done !== null ? clock(x.done) : x.gap === null ? '' : x.gap === 0 ? (x === rows[0] ? 'Leader' : '+0.0') : `+${x.gap.toFixed(1)}` }))
      : [{ id: me.id, me: true, name: me.name || 'You', colour: me.colour, bib: me.id + 1, v: '' }, ...[...rooms.riders.values()].map((x) => { const s = riders.shown.get(x.id); return { ...x, bib: x.id + 1, v: s?.body && s.far < 5000 ? `${Math.round(s.far / 5) * 5} m` : '' }; })];
    html($('tower'), list.map((x) => `<li class="lean${x.me ? ' me' : ''}">${bib(x.bib, x.colour)}<b>${esc(x.name)}</b><span>${x.v}</span></li>`).join(''));
  }
  function results(o) {
    const { mode, rows, best, time, record, ghost, level } = o, solo = !rooms.role, mine = rows.findIndex((r) => r.me), tr = mode === 'tricks', val = (r) => (tr ? `${r.points.toLocaleString('en')} points` : r.time !== null ? `${r.about ? '~' : ''}${clock(r.time)}` : r.left > 0 ? `${(r.left / 1000).toFixed(1)} km to go` : 'still riding');
    last = solo ? { mode, run: o.run, level, ghost: ghost?.counts ? ghost : play.runs.best[o.run] ?? null } : null;
    const title = tr ? (rows.length > 1 ? `${mine === 0 ? 'You win' : `${esc(rows[0].name)} wins`} the trick battle` : `${rows[0].points.toLocaleString('en')} points`) : time === null && solo ? 'Race stopped' : rows.length > 1 ? (mine === 0 ? 'You win!' : `You finished ${nth(mine + 1)}`) : 'Finished';
    const under = tr ? (rows[mine]?.trick ? `Your best trick: ${esc(rows[mine].trick)}` : 'Jump, spin, flip and grab for points') : `${course.RUNS[o.run].name}${time !== null ? `, ${clock(time)}${record ? '. A new best!' : best !== null && best < time ? `. Your best is ${clock(best)}` : ''}` : ''}`;
    const top = rows.length > 1 && !(time === null && solo && !tr) ? [1, 0, 2].map((i) => (rows[i] ? `<div>${jacket(rows[i].colour, rows[i].bib)}<b>${esc(rows[i].name)}</b><span>${val(rows[i])}</span><div class="step" style="--c:${css(rows[i].colour)};height:${[92, 66, 48][i]}px">${i + 1}</div></div>` : '<div></div>')).join('') : '';
    $('end').innerHTML = `<header><h2>${title}</h2><p class="soft">${under}</p></header>${top ? `<div class="podium">${top}</div>` : ''}${rows.length > 3 ? `<ol class="rest">${rows.slice(3).map((r, i) => `<li class="${r.me ? 'me' : ''}"><em>${nth(i + 4)}</em>${bib(r.bib, r.colour)}${esc(r.name)}<span>${val(r)}</span></li>`).join('')}</ol>` : ''}<div class="buttons">${rooms.role === 'guest' ? '' : `<button class="go lean" data-do="${solo ? 'again' : mode}">Again</button>`}<button class="go quiet lean" data-do="close">${rooms.role === 'guest' ? 'Close' : 'Ride on'}</button></div>`;
    show($('end'), true); draw(); side();
  }
  function round() { show($('end'), false); if (!$('panel').hidden) open(false); draw(); side(); }

  // ---- the scan. For those who sit, goggles of our own; for those who stand, our beam over the game's ----
  function scan(now) {
    const { me: d } = chair, on = d.state !== 'off', box = $('scan'); show(box, on && $('panel').hidden); const t = now / 1000;
    if (on) {
      const small = d.state === 'on', s = Math.ceil(chair.left / 1000);
      const [head, below] = { asking: ['Allow the camera', 'It is only looked at in this page. No video is ever sent.'], loading: ['One moment', 'Waking the scanner'], find: d.seen ? ['Scanning you', 'Sit still and look at the screen'] : ['Where are you?', 'Show me your face and shoulders'], meet: ['That’s you!', `Move: your rider does what you do. Riding in ${s}`], on: ['', ''] }[d.state];
      text(box.querySelector('h2'), head); const p = box.querySelector('p'); text(p, small && !d.seen ? 'I can’t see you' : below); p.classList.toggle('lost', small && !d.seen); box.classList.toggle('small', small);
      html(box.querySelector('.row'), d.state === 'meet' ? '<button class="go lean" data-do="ride">Ride now</button>' : small ? '<button class="text" data-do="centre">Scan again</button><button class="text" data-do="chair">Turn off</button>' : '<button class="go quiet lean" data-do="chair">Use the keys instead</button>');
      if (!box.hidden) goggles.draw(box.querySelector('canvas').getContext('2d'), { video: d.video, points: d.points, seen: d.seen, scan: d.state === 'meet' ? 0 : d.scan, beam: d.state === 'find', big: !small, steer: d.steer, up: d.up, duck: d.duck, colour: css(me.colour), t });
    }
    const b = game?.body, ray = $('ray'), lens = game?.play.mode === 'body' && b.seen && /^(look|meet)$/.test(b.state) && $('panel').hidden ? document.querySelector('.hf .stage:not(.off) .lens') : null; show(ray, !!lens);
    if (lens) { // the game draws the picture and the figure with its own measures: from its goggles we only take where they are
      const r = lens.getBoundingClientRect(), g = ray.getContext('2d'); ray.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`; g.clearRect(0, 0, 800, 500); goggles.beam(g, null, null, null, t);
    }
  }

  // ---- every picture ----
  function hud() {
    const now = performance.now(), riding = game.flow.state !== 'title', r = play.round;
    for (const [id, t] of tags) if (!riders.shown.has(id)) { t.e.remove(); tags.delete(id); }
    for (const o of riders.shown.values()) {
      let t = tags.get(o.id);
      if (!t) { const e = document.createElement('div'); e.className = 'tag lean'; e.hidden = true; e.innerHTML = `${bib(o.bib ?? o.id + 1, o.colour)}<span></span>`; $('tags').append(e); tags.set(o.id, t = { e, span: e.lastChild }); }
      const p = riding && o.body?.group.visible && o.far < (r ? 420 : 900) ? riders.screen(o.body.pos, 2.2) : null, on = !!p && p.x > -.1 && p.x < 1.1 && p.y > -.1 && p.y < 1.1; show(t.e, on); if (!on) continue;
      text(t.span, o.far > 45 ? `${o.name} ${Math.round(o.far / 5) * 5} m` : o.name); t.e.classList.toggle('fast', !!(o.flags & 16)); t.e.style.zIndex = Math.round(1000 - o.far);
      t.at = [p.x * innerWidth, p.y * innerHeight]; t.e.style.transform = `translate(${t.at[0].toFixed(1)}px,${t.at[1].toFixed(1)}px) translate(-50%,-100%) scale(${Math.max(.72, Math.min(1, 1.12 - o.far / 160)).toFixed(3)})`;
    }
    for (let i = faces.length - 1; i >= 0; i--) { const { id, f } = faces[i], t = tags.get(id); if (!f.isConnected) { faces.splice(i, 1); continue; } const at = t && !t.e.hidden ? t.at : [innerWidth / 2, innerHeight * .3]; f.style.transform = `translate(${at[0].toFixed(1)}px,${(at[1] - 34).toFixed(1)}px) translate(-50%,-100%)`; }
    const clear = $('panel').hidden && $('end').hidden; show($('strip'), !!r?.on && clear);
    if (r?.on) {
      const s = play.score(me.id), t = (now - r.go) / 1000, n = play.standing().length; html($('place'), r.mode === 'tricks' ? `${s.points.toLocaleString('en')}` : n > 1 && r.place ? `${r.place}<small>${nth(r.place).replace(/\d+/, '')} of ${n}</small>` : `<small>${course.RUNS[r.run].name.split(' ')[0]}</small>`);
      text($('time'), r.mode === 'tricks' ? clock(Math.max(0, play.limit - t)).slice(0, -1) : s.done !== null ? clock(s.done) : clock(t).slice(0, -1));
    }
    const { boost } = play, dash = riding && clear && (!!r || rooms.inside || real.on || boost.kick > .02 || boost.held) && !game.ride.seat; show($('dash'), dash); show($('boost'), !real.on); show($('edge'), real.on); lesson();
    if (dash && real.on) edge(now);
    if (dash) { html($('speed'), `${Math.round((game.ride.speed || 0) * 3.6)}<small>km/h</small>`); const b = $('boost'); b.style.setProperty('--full', boost.full.toFixed(3)); b.classList.toggle('on', boost.on); b.classList.toggle('draft', boost.draft && !boost.on); text(b, boost.draft && !boost.on ? 'Slipstream' : 'Boost'); }
    const rush = $('rush').style; rush.opacity = (boost.kick * .75).toFixed(2); if (boost.kick > .02) rush.transform = `rotate(${(now * .37 % 5).toFixed(2)}deg)`;
    if (game.play.mode === 'body' && game.body.pose && game.body.frames !== read) { read = game.body.frames; mirror.take(game.body.pose.w, game.body.pose.p, now); }
    if (now - listed > 200) { listed = now; side(); }
  }
  let read = 0;
  addEventListener('keydown', (e) => { // before the game hears of it
    if (!game || e.composedPath().includes(host)) return;
    if (e.key === 'Shift') { play.boost.held = true; return; }
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || game.flow.state === 'title') return;
    const n = /^Digit([1-6])$/.exec(e.code)?.[1], f = { KeyF: () => play.toss(), KeyC: () => chair.toggle(), ...(rooms.inside && { KeyT: () => play.hop() }) }[e.code] ?? (n && rooms.inside ? () => play.react(n - 1) : null);
    if (f) { e.preventDefault(); e.stopImmediatePropagation(); f(); }
  }, true);
  addEventListener('keyup', (e) => { if (e.key === 'Shift') play.boost.held = false; }, true); addEventListener('blur', () => { play.boost.held = false; });
  rooms.on('change', () => { draw(); side(); });
  rooms.on('came', (r) => { if (rooms.role === 'host' || (rooms.inside && !busy)) tell(`${r.name} is here!`); });
  rooms.on('ended', (why) => tell(WHY[why] ?? why, 7000));

  // ---- where the game calls us. Whatever goes wrong in here must not stop the ride ----
  const guard = (what, f) => { let n = 0; return (...a) => { if (n > 30) return undefined; try { return f(...a); } catch (e) { if (!n++) console.error(`${what}:`, e); return undefined; } }; };
  const parts = [guard('weather', () => weather.frame(performance.now())), guard('riders', () => play.frame()), guard('hud', () => game && hud()), guard('scan', () => scan(performance.now()))];
  Snow.ready = guard('ready', (g, shader) => { game = Snow.game = g; riders.ready(g, shader); course.ready(g, shader); rivals.ready(g); music.ready(g); weather.ready(g); real.ready(g); crash.ready(g); play.ready(g); chair.ready(g); draw(); });
  Snow.frame = () => { for (const f of parts) f(); };
  Snow.steer = guard('steer', (f, how) => { if (!game) return; crash.before(); if (how === 'keys') chair.steer(f); real.steer(f, how); });
  Snow.step = guard('steps', (dt, f) => { chair.after(f); real.after(dt); play.step(dt, f); if (game) crash.step(dt); });
  Snow.pose = guard('mirror', (l, dt, ride, rig) => { const sits = /^(find|meet|on)$/.test(chair.me.state); if (sits || game?.play.mode === 'body') mirror.apply(l, dt, ride, rig, sits); });
  Snow.ui = { tell, count, trick, split, finish, passed, splat, emoji, results, round, song: (n, by) => { song = [n, by]; tell(`Now playing: ${n} by ${by}`, 3500); draw(); }, refresh: () => { draw(); side(); } };
  document.body.append(host); draw();
  document.querySelector('.way.desk')?.addEventListener('click', () => chair.start());
})();
