// Riding from a chair. The camera supplies soft key presses and a pose for the player's rig.
(() => {
  const Snow = window.Snow ??= {}, ui = () => Snow.ui, MEET = 5500;
  const me = { state: 'off', video: null, picture: null, ms: 0, lag: 0, count: 0, light: 99, broken: false };
  const controls = Snow.seated(me);
  let game = null, stream = null, worker = null, run = 0, met = 0, patience, watchdog, callback, timer;
  let pending = null, fallback = false, lastFrame = -1, lastSent = 0, readyAt = null, missed = 0;
  const NO = ' The arrow keys still work.', say = { NotAllowedError: 'The camera is blocked. Allow it beside the address bar, then try again.', NotFoundError: 'No camera found. Plug one in and try again.', NotReadableError: 'Another app is using the camera. Close it and try again.' };
  function set(s) { me.state = s; ui()?.refresh(); }
  function keys() { if (game && (game.play.mode !== 'keys' || game.body?.state === 'camera')) game.parts.ui.keysBtn.onclick(); }
  function failed() { me.broken = true; stop('Motion sensing won’t run in this browser.' + NO); }

  async function start() {
    if (me.state !== 'off') return;
    const mine = ++run;
    me.broken = false; Snow.play.waits.add('chair'); set('asking'); keys();
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw { name: 'NotFoundError' };
      const s = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 }, facingMode: 'user' }, audio: false });
      if (mine !== run) { for (const t of s.getTracks()) t.stop(); return; }
      stream = s;
      stream.getVideoTracks()[0].addEventListener('ended', () => { if (mine === run) stop('The camera stopped.' + NO); });
      me.video = Object.assign(document.createElement('video'), { muted: true, playsInline: true, srcObject: stream });
      await me.video.play();
      if (mine !== run) return;
      set('loading'); worker = new Worker('pose-worker.js');
      worker.onerror = (e) => { e.preventDefault?.(); if (mine === run) failed(); };
      worker.onmessage = ({ data }) => {
        if (mine !== run) return;
        if (data.type === 'ready') {
          readyAt = performance.now(); fallback = typeof VideoFrame !== 'function';
          again(); look(mine);
        } else if (data.type === 'error') failed();
        else if (data.type === 'pose' || data.type === 'unreadable') receive(data);
      };
      const loading = performance.now();
      let checked = loading;
      watchdog = setInterval(() => {
        if (mine !== run || document.hidden) return;
        const now = performance.now(), paused = now - checked > 1000;
        checked = now;
        if (paused) return; // the whole page was suspended, let camera messages catch up
        if (me.state === 'loading' && now - loading > 20000) return failed();
        if (pending && now - pending.at > 5000) return failed();
        // A busy compositor can stop delivering video callbacks while the track keeps
        // advancing. Sample once from this existing timer rather than starting a second loop.
        if (readyAt !== null && !pending && now - (lastSent || readyAt) > 150) capture();
        if (readyAt !== null && now - (lastSent || readyAt) > 8000) return stop('The camera stopped.' + NO);
        controls.expire(now);
        if (me.state === 'meet' && now - met > MEET + 750) go();
      }, 150);
    } catch (e) { if (mine === run) stop((say[e?.name] ?? 'The camera won’t open.') + NO); }
  }

  function stop(why = '') {
    run++; clearTimeout(patience); clearInterval(watchdog); clearTimeout(timer);
    me.video?.cancelVideoFrameCallback?.(callback);
    for (const t of stream?.getTracks() ?? []) t.stop();
    worker?.terminate(); if (me.video) me.video.srcObject = null;
    pending?.picture.close?.(); me.picture?.close?.();
    stream = worker = pending = me.picture = me.video = spare = null;
    readyAt = null; lastFrame = -1; lastSent = missed = me.count = me.ms = me.lag = 0; me.light = 99;
    controls.reset(); Snow.mirror.forget(); Snow.close = false;
    Snow.play.waits.delete('chair'); set('off'); if (why) ui().tell(why, 7000);
  }

  // Only one picture may be in flight. New camera frames supersede skipped ones, never queue.
  // Keep a reference to that exact picture for the goggles until the next result arrives.
  let spare = null;
  function send(video, at) {
    const t = performance.timeOrigin + at;
    if (!fallback) {
      let frame, picture;
      try {
        frame = new VideoFrame(video, { timestamp: Math.round(at * 1000) });
        // copyTo() in the worker reads coded pixels. Let drawImage apply a phone's
        // rotation or flip so the landmarks and preview stay in the same orientation.
        if (!frame.rotation && !frame.flip) {
          picture = frame.clone();
          worker.postMessage({ seated: true, frame, t }, [frame]);
          pending = { picture, at, t }; return;
        }
      } catch { /* unsupported frame format or transfer */ }
      frame?.close(); picture?.close(); fallback = true;
    }
    const width = 320, height = Math.round(width * video.videoHeight / video.videoWidth);
    const picture = spare ?? document.createElement('canvas'); spare = null;
    if (picture.width !== width || picture.height !== height) { picture.width = width; picture.height = height; }
    const ctx = picture.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(video, 0, 0, width, height);
    const { data } = ctx.getImageData(0, 0, width, height);
    worker.postMessage({ seated: true, picture: { data, width, height }, t }, [data.buffer]);
    pending = { picture, at, t };
  }
  function look(mine, meta) {
    if (mine !== run || !me.video) return;
    const v = me.video;
    const next = (_, info) => look(mine, info);
    if (v.requestVideoFrameCallback) callback = v.requestVideoFrameCallback(next);
    else timer = setTimeout(next, 33);
    capture(meta);
  }
  function capture(meta) {
    const v = me.video, now = performance.now();
    if (document.hidden || pending || v.readyState < 2 || !v.videoWidth || !v.videoHeight) return;
    const frame = v.getVideoPlaybackQuality?.().totalVideoFrames || (meta?.mediaTime ?? v.currentTime);
    // Leave some CPU for the mountain when inference alone takes most of a frame.
    if (frame === lastFrame || (lastSent && now - lastSent < Math.max(24, Math.min(85, me.ms * 1.25)))) return;
    lastFrame = frame; lastSent = now;
    try { send(v, now); } catch { if (++missed >= 3) failed(); }
  }
  function receive(data) {
    if (!pending || (data.t != null && data.t !== pending.t)) return;
    const { picture, at, discard } = pending; pending = null;
    const now = performance.now();
    if (data.type === 'unreadable' || discard || document.hidden || now - at > 500) {
      picture.close?.();
      if (data.type === 'unreadable') {
        if (fallback && ++missed >= 3) return failed();
        fallback = true;
      }
      controls.expire(now); return;
    }
    if (me.picture?.close) me.picture.close(); else spare = me.picture;
    me.picture = picture; missed = 0; me.ms = data.ms; me.lag = now - at; me.light = data.light ?? 99; me.count++;
    const aspect = data.aspect || me.video.videoWidth / me.video.videoHeight;
    const { p, w } = data.pose ?? {};
    me.points = null;
    if (controls.read(p, aspect, at, now)) {
      if (!controls.zero && !me.scan) Snow.mirror.forget();
      if (w) Snow.mirror.take(w, p, at, aspect, me.state === 'find');
      if (me.state === 'find' && controls.zero) {
        clearTimeout(patience);
        if (game?.flow.state === 'title') { met = now; Snow.close = true; set('meet'); }
        else go();
      } else if (me.state === 'meet' && now - met >= MEET) go();
    }
    if (!game) ui()?.preview?.(); // scanning can finish before the mountain has loaded
  }

  function again() {
    if (readyAt === null) return;
    if (pending) pending.discard = true;
    controls.reset(); Snow.mirror.forget(); Snow.close = false;
    set('find'); clearTimeout(patience);
    patience = setTimeout(() => {
      if (me.state !== 'find' || me.seen) return;
      Snow.play.waits.delete('chair');
      if (!document.body.classList.contains('menu-open')) ui().tell('I can’t see you yet. The arrow keys work, too.');
    }, 25000);
  }
  function go() {
    if (!controls.zero || (me.state !== 'meet' && me.state !== 'find')) return;
    Snow.close = false; controls.pop(performance.now()); Snow.play.waits.delete('chair'); set('on');
  }
  document.addEventListener('visibilitychange', () => {
    if (!worker) return;
    if (document.hidden) { if (pending) pending.discard = true; controls.clear(); }
    else lastSent = performance.now();
  });

  // The game reuses the keyboard object. Restore its steering accumulator and never leave
  // an unconsumed jump for the next run (the title and starting grid skip physics).
  let kept = null, jumping = false;
  function steer(f) {
    if (me.state !== 'on') return;
    const now = performance.now(); controls.expire(now);
    const pop = controls.pop(now), r = game.ride;
    if (!me.seen || game.flow.state === 'title' || Snow.held || r.down > 0) return;
    kept = f.steer;
    if (Math.abs(f.steer) < .05) f.steer = me.steer * .95;
    if (r.air) {
      if (Math.abs(me.steer) > .3 && !f.spin) f.spin = me.steer;
      if (me.duck) f.grab = 1;
      if (me.up) f.flip = -1;
    } else if (me.up) f.brake = 1;
    else if (pop && !f.pop) { f.pop = r.seat ? 1 : pop; f.crouch = 0; jumping = true; }
    else if (me.duck && !r.seat) f.crouch = 1;
  }
  function after(f) {
    if (kept !== null) { f.steer = kept; kept = null; }
    if (jumping) { f.pop = 0; jumping = false; }
  }
  Snow.chair = { me, start, stop, go, again, steer, after, ready(g) { game = g; if (me.state !== 'off') keys(); },
    toggle() { if (me.state === 'off') start(); else stop(); },
    get zero() { return controls.zero; }, get left() { return me.state === 'meet' ? Math.max(0, MEET - (performance.now() - met)) : 0; } };
})();
