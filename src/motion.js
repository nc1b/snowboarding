// Motion sensing: whether this computer can do it, whether it's on, and how well it goes. The corner of the screen says it in two words, its own page in the menu says more.
// The camera is never turned on in here: whether there is one can be asked without.
(() => {
  const Snow = window.Snow ??= {}, ui = () => Snow.ui, { chair } = Snow, LAST = 'snow.motion';
  const kept = () => { try { return +localStorage.getItem(LAST) || 0; } catch { return 0; } }, keep = (n) => { try { localStorage.setItem(LAST, n); } catch { /* a page opened from disk may have no storage */ } };
  let game = null, source = null, cameras = null, allowed = 'unknown', label = '', before = kept(), read = 0, since = 0, rate = 0, steady = 0, now_ = '';

  async function look() { // cameras: how many there are; null: not known yet; -1: this browser lets no page have one
    const m = navigator.mediaDevices; if (!m?.getUserMedia) { cameras = -1; return changed(); }
    try { const all = (await m.enumerateDevices()).filter((d) => d.kind === 'videoinput'); cameras = all.length; label = all.find((d) => d.label)?.label.replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)$/i, '') ?? ''; } catch { cameras = null; }
    try { const p = await navigator.permissions.query({ name: 'camera' }); allowed = p.state; p.onchange = () => { allowed = p.state; look(); }; } catch { allowed = 'unknown'; }
    changed();
  }
  const changed = () => ui()?.refresh();
  navigator.mediaDevices?.addEventListener?.('devicechange', () => setTimeout(look, 500)); look();

  // tone: good, busy, idle, warn, off. chip: the corner. head and more: the page
  const SAYS = {
    on: ['good', 'Motion sensing on', 'It’s on', () => (steady < 2 || !rate ? 'Your rider does what you do.' : `Your rider does what you do. It reads you ${rate === 1 ? 'once' : `${rate} times`} a second${rate < 12 ? ': that’s slow, a lower graphics setting helps' : ''}.`)],
    lost: ['warn', 'Motion sensing: can’t see you', 'It’s on, but can’t see you', () => (dark() ? 'It’s too dark. Put a light in front of you.' : 'Come into the picture: a face and shoulders are enough when you sit.')],
    asking: ['busy', 'Allow the camera', 'Allow the camera', () => 'Your browser is asking. The picture stays on this computer: no video is ever sent.'],
    starting: ['busy', 'Motion sensing is starting', 'Starting', () => 'This takes a few seconds the first time.'],
    finding: ['busy', 'Looking for you', 'Looking for you', () => (dark() ? 'It’s too dark. Put a light in front of you.' : 'Show the camera your face and shoulders.')],
    scanning: ['busy', 'Scanning you', 'Scanning you', () => 'Sit still for two seconds and look at the screen.'],
    ready: ['idle', 'Motion sensing ready', 'This computer can do it', () => 'Turn it on, and your rider does what your body does.'],
    none: ['off', 'No camera found', 'No camera found', () => 'Plug in a webcam and it works at once. Until then you ride with the keys.'],
    blocked: ['warn', 'Camera blocked', 'The camera is blocked', () => 'Press the camera or lock sign beside the address bar and allow the camera. Then try again.'],
    cannot: ['off', 'No motion sensing here', 'Not in this browser', () => 'It lets no page from your disk use the camera. Chrome and Edge do.'],
    broken: ['off', 'Motion sensing won’t run', 'It won’t run in this browser', () => 'The body reader didn’t start. Chrome and Edge are the surest.'],
    unknown: ['idle', 'Motion sensing', 'Motion sensing', () => 'Looking for a camera.'],
  };
  const standing = () => game?.play.mode === 'body' && game.body.ready, dark = () => (standing() ? game.body.light < 34 : chair.me.state !== 'off' && chair.me.light < 34);
  function key() {
    const c = chair.me, b = game?.body;
    if (c.state === 'asking') return 'asking'; if (c.state === 'loading') return 'starting'; if (c.state === 'find') return c.seen ? 'scanning' : 'finding'; if (c.state !== 'off') return c.seen ? 'on' : 'lost';
    if (b?.state === 'camera') return 'asking'; if (standing()) return b.state === 'loading' ? 'starting' : b.state === 'look' ? (b.seen ? 'scanning' : 'finding') : !b.seen || (b.state === 'on' && b.lost) ? 'lost' : 'on';
    if (cameras === -1) return 'cannot'; if (c.broken || b?.why === 'model') return 'broken'; if (cameras === 0) return 'none'; if (allowed === 'denied') return 'blocked'; return cameras === null ? 'unknown' : 'ready';
  }
  function state() { const k = key(), [tone, chip, head, more] = SAYS[k]; return { key: k, tone, chip, head, more: more(), how: chair.me.state !== 'off' ? 'sit' : standing() || game?.body.state === 'camera' ? 'stand' : 'keys', works: /^(on|lost|asking|starting|finding|scanning|ready|unknown)$/.test(k) }; }

  function frame(now) { // how often a second a new picture of us has been read
    const current = standing() ? game.body : chair.me.state !== 'off' ? chair.me : null;
    const n = current === chair.me ? chair.me.count : current?.frames ?? 0;
    if (source !== current) { source = current; read = n; since = now; rate = steady = 0; }
    if (now - since > 1000) { rate = n >= read ? Math.round((n - read) * 1000 / (now - since)) : 0; read = n; since = now; steady = rate && key() === 'on' ? steady + 1 : 0; if (steady === 4) { before = rate; keep(rate); if (!label) look(); } }
    const k = key(); if (k !== now_) { now_ = k; changed(); }
  }
  function checks() { // [good, warn, off or idle, what, how it is]
    const s = state(), cam = cameras > 0 ? [allowed === 'denied' ? 'warn' : 'good', 'Camera', allowed === 'denied' ? 'Found, but blocked' : `${label || 'Found'}${allowed === 'granted' ? '' : '. Your browser asks before it’s used'}`] : ['off', 'Camera', cameras === 0 ? 'None found' : cameras === null ? 'Not known' : 'Not in this browser'];
    const reader = s.key === 'broken' ? ['off', 'Body reader', 'Won’t run in this browser'] : rate ? [rate < 12 ? 'warn' : 'good', 'Body reader', `${rate} pictures a second${rate < 12 ? ', slow' : ''}`] : before ? ['good', 'Body reader', `Worked here before: ${before} pictures a second`] : ['idle', 'Body reader', 'Turn it on to test it'];
    const you = /^(on|scanning)$/.test(s.key) ? ['good', 'You', 'In the picture'] : /^(lost|finding)$/.test(s.key) ? ['warn', 'You', dark() ? 'Too dark to see you' : 'Not in the picture'] : null; return [cam, reader, you].filter(Boolean);
  }
  Snow.motion = { state, checks, frame, look, ready(g) { game = g; }, get rate() { return rate; }, get cameras() { return cameras; } };
})();
