// The first screen: the name, what there is to do, and what to steer with. The mountain waits behind it (play.waits) until something is chosen.
(() => {
  const Snow = window.Snow ??= {}, { page, play, chair, rooms, office, school, motion, news } = Snow, { root, $, show, html, esc, spaced, tell, keep, kept } = page, { waits } = play;
  let game = null, at = 0, on = false, tidy = false, early = false, drawn = '';
  waits.add('menu');
  const list = () => [
    rooms.inside && rooms.code ? ['friends', `Room ${spaced(rooms.code)}`, rooms.riders.size ? `${rooms.riders.size + 1} riders are here` : 'Waiting for your friends'] : ['friends', 'Race with friends', 'Up to 10 riders, one 6-digit code'],
    ['alone', 'Race on your own', 'Against the computer, or your best run'], ['free', 'Free ride', 'The whole mountain, no clock'], ['learn', 'Learn to ride', 'Turning, stopping and jumping, step by step'], ['rider', 'Your rider', 'Outfits, caps, shades, hair and skin'], ['settings', 'Settings', 'Graphics, keys, sound, and what this computer can do'],
  ];
  const fresh = () => news.me.version > 0 && kept('snow.seen') !== String(news.me.version); // there is something new to put on, until one has looked
  const WAYS = { keys: 'Keys', sit: 'Body, sitting', stand: 'Body, standing' };

  // ---- what we steer with ----
  const meeting = () => { // the camera and the player are getting to know each other: that needs the whole screen
    const b = game?.body; if (/^(asking|loading|find|meet)$/.test(chair.me.state)) return true; return b?.state === 'camera' || (game?.play.mode === 'body' && b.ready && !(b.state === 'on' || (b.state === 'meet' && b.met > 3.2)));
  };
  async function steer(how) {
    const now = motion.state().how; if (how === now && !(how === 'keys' && game?.play.mode === 'body')) return; if (how !== 'keys' && !motion.state().works) return office.show('motion');
    if (now === 'sit') chair.stop(); if (how === 'keys') { if (game?.play.mode === 'body' || game?.body.state === 'camera') game.parts.ui.keysBtn.onclick(); return Snow.ui.refresh(); }
    if (how === 'sit') return chair.start(); if (!game) return tell('As soon as the mountain is here.');
    await game.parts.ui.bodyBtn.onclick(); if (game.play.mode !== 'body' && chair.me.state === 'off' && game.body.why) { motion.look(); tell(document.querySelector('.hf .note')?.textContent.replace(/\s+/g, ' ') || 'The camera won’t open.', 6000); } Snow.ui.refresh();
  }

  // ---- how far the mountain has come: the game leaves a mark at every step ----
  const loading = $('loading'), bar = loading.querySelector('.progress');
  const STEPS = new Map([
    ['script', [24, 'Starting the graphics engine']], ['heights', [27, 'Mapping the slopes']],
    ['rider', [30, 'Preparing the rider']], ['files', [32, 'Building the mountain']],
    ['on the card', [40, 'Preparing lighting and shadows']], ['shaders', [48, 'Drawing the summit']],
    ['title', [52, 'Preparing the snow']], ['ground and snow', [60, 'Building the slopes']],
    ['people', [68, 'Preparing the crowds']], ['flags', [74, 'Planting the forest']],
    ['near things', [78, 'Setting up the lifts']], ['people and lifts', [81, 'Shaping the cliffs']],
    ['rocks ready', [84, 'Finishing the lighting']], ['lights ready', [86, 'Preparing the scenery']],
    ['scene ready', [88, 'Building the village']], ['village', [90, 'Finishing the scenery']],
  ]);
  let observer, percent = 0;
  function progress(part, label) {
    if (!Snow.loading || part < percent) return; // some steps run alongside each other
    percent = Math.round(part);
    page.text(bar.querySelector('span'), label); page.text(bar.querySelector('b'), percent + '%');
    bar.style.setProperty('--part', percent / 100); bar.setAttribute('aria-valuenow', percent);
    bar.setAttribute('aria-valuetext', label + ', ' + percent + '%');
  }
  function failed(e) {
    observer?.disconnect(); console.error('Loading Snowbody', e);
    const message = bar.querySelector('span'), retry = loading.querySelector('button');
    bar.removeAttribute('role'); message.setAttribute('role', 'alert');
    page.text(message, 'Snowbody couldn’t finish loading. Try again or open a fresh download.');
    show(bar.querySelector('i'), false); show(bar.querySelector('b'), false);
    show(retry, true); retry.onclick = () => location.reload();
  }
  function loaded() {
    observer?.disconnect(); progress(100, 'Ready');
    const still = document.getElementById('first');
    if (still) { still.classList.add('clear'); setTimeout(() => still.remove(), 800); }
    Snow.loading = false; show(loading, false); show($('sense'), true); frame();
  }
  if (Snow.loading) {
    loading.prepend($('home').querySelector('.logo').cloneNode());
    show(loading, true); show($('sense'), false); document.body.classList.add('home');
    observer = new PerformanceObserver((list) => {
      for (const { name } of list.getEntries()) if (STEPS.has(name)) progress(...STEPS.get(name));
    });
    observer.observe({ entryTypes: ['mark'] });
  }

  // ---- leaving, and coming back ----
  function leave() { if (!waits.has('menu')) return; if (!game) { early = true; document.getElementById('first')?.classList.add('pressed'); } else if (!game.play.mode) game.parts.ui.keysBtn.onclick(); waits.delete('menu'); frame(); }
  function back() { if (!game || play.round) return; school.end(); waits.add('menu'); game.flow.home(); Snow.stage.again(); office.open(false); }
  const acts = {
    friends: () => office.show('race', 'friends'), alone: () => office.show('race', 'alone'), free: () => { office.open(false); leave(); document.getElementById('view')?.focus(); }, learn: () => { school.start(); document.getElementById('view')?.focus(); },
    rider: () => { keep('snow.seen', String(news.me.version)); office.show('rider'); }, settings: () => office.show('settings'), sound: () => { game?.audio.turn(); drawn = ''; }, credits: () => document.querySelector('.hf .who')?.click(), update: () => { news.get(); draw(); }, version: () => open(`https://${news.PAGE}`, '_blank', 'noopener'),
  };

  // ---- the picture ----
  function draw() {
    const how = motion.state().how, s = game?.audio.stage, items = list(), told = news.says(), sign = JSON.stringify([items, how, s, motion.state().works, told, fresh()]); if (sign === drawn) return; drawn = sign; const held = root.activeElement?.closest?.('#home') && root.activeElement.dataset.of;
    html($('home').querySelector('nav'), items.map(([k, name, what], i) => `<button class="item lean${i === at ? ' now' : ''}${i > 3 ? ' half' : ''}" data-do="home" data-of="${k}"><i></i><b>${esc(name)}${k === 'rider' && fresh() ? '<em>New</em>' : ''}</b><small>${esc(what)}</small></button>`).join(''));
    html($('home').querySelector('.ways'), `<h3>Steer with</h3><div class="choice" role="group">${Object.entries(WAYS).map(([k, n]) => `<button class="lean${k !== 'keys' && !motion.state().works ? ' cannot' : ''}" data-do="steer" data-of="${k}" aria-pressed="${k === how}">${n}</button>`).join('')}</div>`);
    html($('home').querySelector('.links'), `${told ? `<button class="news lean" data-do="home" data-of="update"><span>${told}</span></button>` : ''}${s === undefined ? '' : `<button class="text" data-do="home" data-of="sound">${['Music on', 'Music off', 'All sound off'][s]}</button>`}<button class="text" data-do="home" data-of="credits">Credits</button>${news.me.version ? `<button class="text" data-do="home" data-of="version" title="The newest one is at ${news.PAGE}">Version ${news.me.version}</button>` : ''}`);
    if (held) $('home').querySelector(`[data-of="${held}"]`)?.focus({ preventScroll: true });
  }
  function point(i, focus) { const all = [...$('home').querySelectorAll('.item')]; at = (i + all.length) % all.length; all.forEach((b, k) => b.classList.toggle('now', k === at)); if (focus) all[at].focus({ preventScroll: true }); }
  function frame() {
    if (Snow.loading) return;
    const here = waits.has('menu'), open = !$('panel').hidden; if (here) Snow.close = meeting() && !open; else if (game?.play.mode === 'body') Snow.close = false; // while they get to know each other the camera stands close behind the rider: who leans to the left sees them lean to the left
    const yes = here && !open && $('end').hidden && !meeting(), small = yes || (here && open); if (small !== tidy) document.body.classList.toggle('home', tidy = small); show($('open'), !here && !open); // and whatever the game shows of the camera keeps to its corner
    if (yes !== on) { on = yes; show($('home'), on); if (on) { drawn = ''; draw(); point(at, root.activeElement === null); } } else if (on) draw();
  }
  $('home').addEventListener('pointerover', (e) => { const b = e.target.closest('.item'); if (b && e.pointerType !== 'touch') point([...$('home').querySelectorAll('.item')].indexOf(b)); });
  $('home').addEventListener('focusin', (e) => { const b = e.target.closest('.item'); if (b) point([...$('home').querySelectorAll('.item')].indexOf(b)); });

  // ---- the game takes any key and any click for “ride”. Here, only what is chosen counts ----
  addEventListener('keydown', (e) => {
    if (!waits.has('menu') || document.querySelector('dialog[open],#sorry') || e.metaKey || e.ctrlKey || e.altKey || e.key === 'Tab') return; const ours = document.activeElement?.id === 'snow'; if (!on) { if (!ours) { e.stopImmediatePropagation(); if (e.key === 'Escape') { if (!$('panel').hidden) office.open(false); else if (meeting()) steer('keys'); } } return; }
    const step = { ArrowDown: 1, KeyS: 1, ArrowUp: -1, KeyW: -1, ArrowRight: 1, ArrowLeft: -1 }[e.code], ways = root.activeElement?.closest('.ways'); if (ways && /Left|Right/.test(e.code)) { const l = [...ways.querySelectorAll('button')]; l[(l.indexOf(root.activeElement) + step + l.length) % l.length].focus(); }
    else if (step) { e.preventDefault(); point(at + step, true); } else if (/^(Enter|Space)$/.test(e.code) && !root.activeElement?.closest('#home')) { e.preventDefault(); if (!e.repeat) acts[list()[at][0]](); }
    if (!ours || step) e.stopImmediatePropagation();
  }, true);
  for (const t of ['click', 'pointerdown', 'pointerup', 'touchstart', 'touchend']) addEventListener(t, (e) => { if (waits.has('menu') && e.target?.id === 'view') e.stopImmediatePropagation(); }, true);
  Snow.home = { leave, back, steer, frame, acts, progress, failed, loaded, get on() { return on; }, ready(g) { game = g; if (early && !g.play.mode) g.parts.ui.keysBtn.onclick(); } };
  frame();
})();
