// The menu: races and rooms, the rider, the settings.
(() => {
  const Snow = window.Snow ??= {}, { page, rooms, riders, play, chair, course, rivals, music, weather, real, school, rules, settings, motion, check } = Snow, { root, $, show, text, esc, spaced, css, bib, jacket, kept, keep, pick, tell, side } = page, { COLOURS } = riders, { me } = rooms, { clock } = play;
  const like = page.like = { page: 'race', tab: 'friends', level: pick('snow.level', ['none', ...Object.keys(rivals.LEVELS)], 'medium'), more: false };
  let busy = '', tried = '', last = null;
  me.name = kept('snow.name') ? rooms.clean(kept('snow.name')) : ''; { const c = Number(kept('snow.colour') ?? NaN); me.colour = Number.isInteger(c) && COLOURS[c] ? c : 0; }
  try { Object.assign(rules.own, rules.clean(JSON.parse(kept('snow.rules') ?? '{}'), rules.own)); } catch { /* then the plain ones */ }
  course.own(rules.own.long); real.me.style = rules.own.style; weather.me.mode = rules.own.sky;
  const WHY = { digits: 'The code is 6 numbers.', nobody: 'There’s no open room with that code. Check the numbers with your friend.', blocked: 'Found the room, but this Wi-Fi won’t let the two computers talk to each other. A phone hotspot usually works.',
    unreachable: 'Can’t reach the room service. Check your internet; some school networks block it.' };

  const choice = (what, list, on, of = '') => `<div class="choice${list.length > 4 ? ' five' : ''}" role="group">${list.map(([k, n]) => `<button class="lean" data-do="${what}" data-of="${of}${k}" aria-pressed="${String(k) === String(on)}">${n}</button>`).join('')}</div>`;
  const row = (name, what, list, on, about = '', of = '') => `<div class="pick"><h3>${name}</h3>${choice(what, list, on, of)}${about ? `<p class="soft">${about}</p>` : ''}</div>`;
  const slide = (name, id, min, max, step, value, says) => `<label class="pick slide"><h3>${name}</h3><span><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${value}"><b>${says(value)}</b></span></label>`;
  const SAYS = { long: (v) => `${(v / 1000).toFixed(v % 1000 ? 2 : 0).replace(/0$/, '')} km`, wide: (v) => `${Math.round(v * 100)}%`, music: (v) => `${Math.round(v * 100)}%`, sounds: (v) => `${Math.round(v * 100)}%` };
  const bibs = (c, typing) => [0, 1, 2, null, 3, 4, 5].map((i) => (i === null ? '<i class="space"></i>' : `<i class="${typing && i === c.length ? 'next' : ''}">${c[i] ?? ''}</i>`)).join('');
  const rule = (name, k, list = Object.entries(rules.CHOICES[k])) => row(name, 'rule', k === 'lives' ? [0, 1, 3, 5, 10].map((n) => [n, rules.CHOICES.lives[n]]) : k === 'teams' ? [0, 2, 3, 4].map((n) => [n, rules.CHOICES.teams[n]]) : list, rules.now[k], rules.ABOUT[k]?.[rules.now[k]] ?? (k === 'run' && rules.now.run !== 'own' ? `${course.RUNS[rules.now.run].about}.` : k === 'style' ? real.STYLES[rules.now.style].about : k === 'sky' ? 'New snow makes the piste slippery.' : ''), `${k}:`);
  function board(room) { // every rule there is
    const n = rules.now, race = n.mode !== 'tricks';
    return `<div class="picks">${rule('Mode', 'mode')}${race ? rule('Course', 'run') : ''}${race && n.run === 'own' ? slide('Length', 'long', rules.SHORT, rules.LONG, 50, n.long, SAYS.long) : ''}${rule('Lives', 'lives')}${room ? rule('Teams', 'teams') : row('Rivals', 'level', [['none', 'None'], ...Object.entries(rivals.LEVELS).map(([k, l]) => [k, l.name])], like.level)}
      ${like.more ? `${n.mode === 'race' ? rule('It ends', 'win') : ''}${rule('Riding', 'style')}${rule('Weather', 'sky')}${rule('Crashes', 'crash')}${rule('Snowballs', 'balls')}` : ''}</div><button class="text" data-do="more" aria-expanded="${like.more}">${like.more ? 'Fewer rules' : 'More rules: riding, weather, crashes'}</button>`;
  }
  const told = () => { const n = rules.now, C = rules.CHOICES; return [C.mode[n.mode], n.mode === 'tricks' ? '' : n.run === 'own' ? SAYS.long(n.long) : C.run[n.run].toLowerCase(), +n.lives ? `${n.lives} ${n.lives === '1' ? 'life' : 'lives'}` : '', +n.teams ? `${n.teams} teams` : '', `${C.style[n.style].toLowerCase()} riding`, n.crash === 'off' ? 'no crashes' : ''].filter(Boolean).join(', '); };

  function room() {
    const lead = rules.leads, host = rooms.role === 'host', crew = [me, ...rooms.riders.values()], teams = +rules.now.teams, inside = rooms.code;
    return `<div class="bibs show" role="img" aria-label="Room code ${spaced(inside ?? '')}">${bibs(inside ?? '')}</div><p>${host ? 'Friends open this same file, press “Race with friends” and type this code.' : `${esc(rules.leader === me.id ? 'You lead' : `${crew.find((r) => r.id === rules.leader)?.name ?? 'The host'} leads`)} this room.`}</p>
      <ul class="crew">${crew.map((r) => { const t = teams ? rules.TEAMS[rules.team(r.id)] : null; return `<li>${bib(r.id + 1, t?.colour ?? r.colour)}<span>${esc(r === me ? `${me.name || 'You'} (you)` : r.name)}${r.id === rules.leader ? '<small>leader</small>' : ''}${r !== me && Snow.news.file(r) ? `<small class="file">${Snow.news.file(r)} file</small>` : ''}</span>${t ? `<button class="team" data-do="team" data-of="${r.id}" style="--c:${css(t.colour)}" ${lead ? '' : 'disabled'} aria-label="${esc(r.name || 'You')}: team ${t.name}">${t.name}</button>` : ''}${lead && r !== me ? `<button class="text" data-do="give" data-of="${r.id}">Make leader</button>${r.id ? `<button class="text" data-do="kick" data-of="${r.id}" aria-label="Take ${esc(r.name)} out of the room">Remove</button>` : ''}` : ''}</li>`; }).join('')}</ul>
      ${lead ? (play.round ? '<button class="go quiet lean" data-do="end">Stop this race</button>' : `${board(true)}${teams ? '<button class="text" data-do="mix">Mix the teams</button>' : ''}<div class="start"><button class="go lean" data-do="race">${rules.now.mode === 'tricks' ? 'Start the trick battle' : 'Start the race'}</button></div>`) : `<p><b>${told()}.</b> Until the start, ride where you like.</p>${play.waits.has('menu') ? '<button class="go quiet lean" data-do="home" data-of="free">Free ride until the start</button>' : ''}`}
      <hr>${rules.pin ? `<p class="soft">Leader code of this room: <b>${rules.pin}</b>. Whoever types it below in their own menu leads the room.</p>` : ''}
      <form class="secret" data-do="key"><label class="field">${lead ? 'Another leader code' : 'I have a leader code'}<span><input id="key" type="password" autocomplete="off" maxlength="80" spellcheck="false"><button class="go quiet lean" type="submit">Use it</button></span></label></form>
      <div class="row">${host ? `<button class="text" data-do="copy">Copy the room code</button>` : ''}${lead ? `<button class="text" data-do="lock">${rooms.locked ? 'Unlock the room' : 'Lock the room'}</button>` : ''}<button class="text" data-do="leave">${host ? 'Close the room' : 'Leave the room'}</button></div>`;
  }
  function race(digits) {
    if (busy) return `<h3>${busy}</h3><p class="soft">This takes a few seconds.</p><button class="go quiet lean" data-do="leave">Cancel</button>`; if (rooms.role) return room();
    const tab = like.tab, tabs = `<div class="tabs" role="tablist"><button class="lean" role="tab" data-do="tab" data-of="friends" aria-selected="${tab === 'friends'}">With friends</button><button class="lean" role="tab" data-do="tab" data-of="alone" aria-selected="${tab === 'alone'}">On your own</button></div>`;
    if (tab === 'friends') return `${tabs}<label class="field">Your name<input id="name" maxlength="14" autocomplete="off" spellcheck="false" placeholder="On your bib"></label><button class="go lean" data-do="host">Start a room</button><hr><label class="stack"><h3>Join a friend: type their code</h3><div class="bibs">${bibs(digits, true)}<input id="code" inputmode="numeric" autocomplete="off" maxlength="9" aria-label="Six-digit room code"></div></label><hr>${list([check.rows()[2]])}`;
    const b = rules.now.mode === 'race' ? play.runs.best[rules.now.run] : null;
    return `${tabs}${board(false)}${play.round ? '<button class="go quiet lean" data-do="end">Stop this race</button>' : `<div class="start"><button class="go lean" data-do="solo">${rules.now.mode === 'tricks' ? 'Start the trick run' : 'Start the race'}</button></div><button class="go quiet lean" data-do="learn">Learn to ride: turning and stopping</button>`}
      <div class="stack">${b ? `<p>Your best here is <b>${clock(b.time)}</b>. It rides along when you race again.</p>` : ''}<div class="row">${b ? '<button class="text" data-do="save">Send it to a friend</button>' : ''}<button class="text" data-do="load">Race a friend’s run</button></div></div>`;
  }
  const looks = () => Snow.wardrobe?.menu() ?? `<fieldset><legend>Your jacket</legend><div class="jackets">${COLOURS.map(([n], i) => `<button data-do="colour" data-of="${i}" aria-label="${n}" title="${n}" aria-pressed="${i === me.colour}">${jacket(i)}</button>`).join('')}</div></fieldset>`;
  const row_ = ([tone, what, how, act]) => `<i class="mark ${tone}"></i><b>${what}</b><span>${esc(how)}</span>${act ? `<button class="text" data-do="${act}">${act === 'wifi' ? 'Test' : 'More'}</button>` : ''}`, list = (rows) => `<ul class="checks">${rows.map((x) => `<li>${row_(x)}</li>`).join('')}</ul>`;
  const MOVES = { sit: [['Lean left or right', 'Turn'], ['Duck', 'Go faster'], ['Duck and come up quickly', 'Jump'], ['Both hands up', 'Stop']], stand: [['Stand sideways, lean', 'Turn'], ['Bend your knees', 'Go faster'], ['Bend and stand up fast', 'Jump'], ['Both hands up', 'Stop']] };
  function sense() { // everything about riding with one's body
    const s = motion.state(), on = s.how !== 'keys', live = chair.me.state !== 'off';
    return `<div class="status"><i class="mark ${s.key === 'ready' ? 'good' : s.tone}"></i><div><h2>${s.head}</h2><p>${s.more}</p></div></div>${live ? '<div class="glass"><canvas width="400" height="250"></canvas></div>' : ''}
      ${on ? `<div class="two"><button class="go quiet lean" data-do="again_">Scan again</button><button class="go quiet lean" data-do="steer" data-of="keys">Turn it off</button></div>` : s.works ? '<div class="stack"><button class="go lean" data-do="steer" data-of="sit">Turn it on, sitting</button><button class="go quiet lean" data-do="steer" data-of="stand">Turn it on, standing</button></div>' : '<button class="go quiet lean" data-do="look">Look again</button>'}
      <h3>${on ? 'Your' : 'Then your'} body is the controller</h3><dl class="moves">${MOVES[s.how === 'stand' ? 'stand' : 'sit'].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl><h3>On this computer</h3>${list(motion.checks())}<p class="soft">The picture is only looked at in this page. No video is ever sent or kept.</p>`;
  }
  let ticked = 0;
  function tick(now) { // what changes by itself, without touching the buttons under somebody's finger
    if ($('panel').hidden || now - ticked < 500) return; ticked = now; const rows = like.page === 'motion' ? motion.checks() : like.page === 'settings' ? check.rows() : null; if (!rows) return; // on the other pages nothing does
    const all = $('panel').querySelectorAll('.checks li'); if (all.length !== rows.length) return draw(); rows.forEach((x, i) => page.html(all[i], row_(x))); if (like.page === 'motion') text($('panel').querySelector('.status p'), motion.state().more);
  }
  function setup() {
    const s = settings.me, p = Snow.power, C = settings.CHOICES, names = ['Low', 'Medium', 'High', 'Ultra'], level = names[p?.level ?? 1], coming = p && p.aim > p.level ? ` ${names[p.aim]} comes as soon as you stand still or ride the lift.` : '';
    return `<h3>This computer</h3>${list(check.rows())}<hr><h3>Picture</h3><div class="picks">${row('Graphics', 'set', Object.entries(C.graphics).sort((a, b) => (b[0] === 'auto') - (a[0] === 'auto')), s.graphics, `${s.graphics === 'auto' ? 'Adapts to your computer while you play. ' : ''}Now: ${level.toLowerCase()}, ${((p?.pixels ?? 0) / 1e6).toFixed(1)} megapixels${settings.rate ? `, ${settings.rate} fps` : ''}.${coming}`, 'graphics:')}${row('View', 'set', Object.entries(C.view), s.view, `${settings.say(settings.key('view'))} changes it while you ride.`, 'view:')}${slide('Angle', 'wide', .75, 1.3, .05, s.wide, SAYS.wide)}${row('Speed in', 'set', Object.entries(C.units), s.units, '', 'units:')}${row('Show fps', 'set', Object.entries(C.fps), s.fps, '', 'fps:')}</div><hr><h3>Sound</h3><div class="picks">${slide('Music', 'music', 0, 1, .05, s.music, SAYS.music)}${slide('Sounds', 'sounds', 0, 1, .05, s.sounds, SAYS.sounds)}</div>
      ${page.song ? `<div id="song"><span>Playing: <b>${esc(page.song[0])}</b> by ${esc(page.song[1])}</span><button class="text" data-do="skip">Next</button></div>` : ''}<hr><h3>Keys</h3><ul class="keys">${Object.entries(settings.KEYS).map(([k, [name]]) => `<li><span>${name}</span><button data-do="bind" data-of="${k}" class="${settings.waiting === k ? 'on' : ''}">${settings.waiting === k ? 'Press a key' : esc(settings.say(settings.key(k)))}</button></li>`).join('')}</ul><p class="soft">In a room, 1 to 6 send a reaction. W A S D always work like the arrows.</p><button class="text" data-do="reset">Set everything back</button>`;
  }
  const PAGES = { race: 'Race', rider: 'Rider', motion: 'Motion', settings: 'Settings' };
  function draw() {
    const inside = rooms.inside && rooms.code, on = !$('panel').hidden; text($('open'), inside ? `Room ${spaced(rooms.code)}` : 'Menu'); show($('open'), !on && !play.waits.has('menu')); Snow.wardrobe?.meet(on && like.page === 'rider');
    if (!on) return;
    const digits = ($('code')?.value ?? tried).replace(/\D/g, ''), called = $('name')?.value ?? me.name, code = $('key')?.value ?? '', focus = root.activeElement?.id, top = $('panel').scrollTop;
    $('panel').innerHTML = `<header><nav>${Object.entries(PAGES).map(([k, n]) => `<button data-do="page" data-of="${k}" aria-current="${like.page === k ? 'page' : 'false'}">${n}</button>`).join('')}</nav><button class="shut" data-do="shut" aria-label="Close">×</button></header>${like.page === 'race' ? race(digits) : like.page === 'rider' ? looks() : like.page === 'motion' ? sense() : setup()}${play.waits.has('menu') || play.round || !Snow.game ? '' : '<hr><button class="text" data-do="main">Back to the main menu</button>'}`;
    $('panel').scrollTop = top; if ($('name')) $('name').value = called; if ($('code')) $('code').value = digits; if ($('key')) $('key').value = code; if (focus) $(focus)?.focus({ preventScroll: true });
  }
  function shown(p, tab) { named(); like.page = p; if (tab) like.tab = tab; $('panel').scrollTop = 0; open(true); $('panel').focus({ preventScroll: true }); }
  function open(on) { $('panel').hidden = !on; document.body.classList.toggle('menu-open', on); $('open').setAttribute('aria-expanded', on); if (on) show($('end'), false); else { named(); if (settings.waiting) settings.wait(settings.waiting); } draw(); Snow.home?.frame(); if (!on) document.getElementById('view')?.focus(); side(); }
  function named() { if (!$('name')) return; const v = $('name').value.trim(); me.name = v ? rooms.clean(v) : ''; keep('snow.name', me.name); if (!me.name) me.name = `Rider ${10 + Math.floor(Math.random() * 90)}`; }
  async function going(words, f) { busy = words; draw(); try { await f; } finally { busy = ''; draw(); } }
  function change(k, v) { // a rule
    rules.ask('set', { rules: { ...rules.now, [k]: v } }); if (!rooms.inside) { keep('snow.rules', JSON.stringify(rules.own)); if (k === 'style') real.me.style = v; if (k === 'long') course.own(rules.own.long); } draw();
  }
  const run = () => { const n = rules.now; return n.mode === 'race' ? play.runs.best[n.run] ?? null : null; };
  const acts = {
    shut: () => open(false), page: (k) => { named(); like.page = k; $('panel').scrollTop = 0; draw(); }, tab: (t) => { named(); like.tab = t; draw(); }, more: () => { like.more = !like.more; draw(); }, rule: (kv) => { const [k, v] = kv.split(':'); change(k, v); }, level: (k) => { like.level = k; keep('snow.level', k); draw(); }, colour: (i) => { me.colour = +i; keep('snow.colour', i); draw(); },
    set: (kv) => { const [k, v] = kv.split(':'); settings.set(k, v); draw(); if (k === 'graphics') setTimeout(draw, 1200); }, bind: (k) => { settings.wait(k); draw(); $('panel').focus(); }, reset: () => settings.reset(), skip: () => music.skip(),
    host: () => { named(); return going('Making your room', rooms.host()); },
    async join() { tried = $('code').value; named(); await going('Joining', rooms.join(tried)); tried = ''; like.page = 'race'; draw(); tell(`You’re in, with ${rooms.riders.size === 1 ? [...rooms.riders.values()][0].name : `${rooms.riders.size} others`}. The leader starts the race.`, 6000); },
    leave: () => { busy = ''; play.leave(); rooms.leave(); draw(); side(); },
    copy: async () => { const c = rooms.code; try { await navigator.clipboard.writeText(c); } catch { const t = document.createElement('input'); t.value = c; $('panel').append(t); t.select(); document.execCommand('copy'); t.remove(); } tell('Code copied.', 2000); },
    kick: (id) => rules.ask('kick', { id: +id }), give: (id) => rules.ask('give', { id: +id }), team: (id) => rules.ask('team', { id: +id }), mix: () => rules.ask('mix'), lock: () => rules.ask('lock'), key: async () => { const c = $('key').value.trim(); $('key').value = ''; if (c) await rules.unlock(c); },
    race: () => { open(false); rules.ask('go'); }, end: () => { rules.ask('over'); draw(); }, learn: () => { named(); open(false); school.start(); }, pass: () => school.skip(), out: () => school.end(),
    solo: () => { named(); open(false); last = { rules: { ...rules.own }, level: like.level === 'none' ? null : like.level }; play.begin({ ...last, ghost: run() }); }, again: () => { show($('end'), false); if (rooms.role) rules.ask('go'); else if (last) play.begin({ ...last, ghost: last.ghost?.counts ? last.ghost : run() }); },
    save: async () => { const r = run(), a = document.createElement('a'); a.href = URL.createObjectURL(await play.bundle(r)); a.download = `${r.name} ${course.RUNS[r.run].name} ${clock(r.time).replace(':', '-')}.snowrun`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); tell('Send that file to a friend. They race it with “Race a friend’s run”.', 6000); },
    load: () => { const i = Object.assign(document.createElement('input'), { type: 'file', accept: '.snowrun' }); i.onchange = async () => { if (!i.files[0]) return; try { const r = await play.unbundle(i.files[0]); named(); open(false); last = { mode: 'race', run: r.run, ghost: { ...r, counts: true } }; play.begin(last); } catch (e) { tell(e.message); } }; i.click(); },
    chair: () => chair.toggle(), ride: () => chair.go(), centre: () => chair.again(), again_: () => { if (motion.state().how === 'stand') Snow.game.body.again(); else chair.again(); }, look: () => { chair.me.broken = false; motion.look(); }, wifi: () => check.test(), motion: () => shown('motion'),
    home: (k) => Snow.home.acts[k]?.(), steer: async (how) => { if (how === 'stand' && $('panel').hidden === false) open(false); await Snow.home.steer(how); draw(); }, main: () => Snow.home.back(),
    toss: () => { play.toss(); }, hop: () => play.hop(), faces: () => show($('faces'), $('faces').hidden), face: (i) => { play.react(+i); show($('faces'), false); }, close: () => show($('end'), false), pick: (kv) => Snow.wardrobe.pick(kv), chance: () => Snow.wardrobe.chance(),
  };
  const wrong = (err) => { if (err.message !== 'left') { console.info('menu:', err.message); tell(WHY[err.message] ?? err.message, 7000); } };
  root.addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b || b.disabled || b.type === 'submit' && b.form?.dataset.do) return;
    if (b.id === 'open') return open(true); if (b.id === 'sense') return like.page === 'motion' && !$('panel').hidden ? open(false) : shown('motion');
    try { await acts[b.dataset.do]?.(b.dataset.of); } catch (err) { wrong(err); }
    if (!b.closest('#panel') || $('panel').hidden) document.getElementById('view')?.focus(); // back to the ride's keys
  });
  root.addEventListener('submit', (e) => { e.preventDefault(); Promise.resolve(acts[e.target.dataset.do]?.()).catch(wrong); });
  root.addEventListener('input', (e) => {
    const { id, value } = e.target;
    if (id === 'code') { const d = e.target.value = value.replace(/\D/g, '').slice(0, 6); e.target.closest('.bibs').querySelectorAll('i').forEach((i) => i.remove()); e.target.insertAdjacentHTML('beforebegin', bibs(d, true)); if (d.length === 6) acts.join().catch((err) => { wrong(err); $('code')?.select(); }); } // nothing more to press
    else if (e.target.type === 'range') { e.target.nextElementSibling.textContent = SAYS[id]?.(+value) ?? value; if (id === 'long') return; if (settings.me[id] !== undefined) settings.set(id, value); else Snow.wardrobe?.slide(id, +value); }
  });
  root.addEventListener('change', (e) => { if (e.target.id === 'long') change('long', +e.target.value); });
  root.addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (!$('end').hidden) show($('end'), false); else open(false); } else if (e.key === 'Enter' && e.target.id === 'name') e.target.blur(); });
  Snow.office = { draw, open, show: shown, tick, acts, like, get last() { return last; } };
  draw();
})();
