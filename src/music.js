// The music. Three tracks that anybody may use (CC0), played through a filter that the ride turns: open at speed, far away in the air, wide open again on landing.
// In a race the big moment of the track falls on "Go!". It goes by the game's own sound button (M).
(() => {
  const Snow = window.Snow ??= {};
  const TRACKS = [ // drop: where the bass comes in, in seconds
    { file: 'black-diamond.opus', name: 'Black Diamond', by: 'Joth', drop: 64 * 240 / 143 },
    { file: 'hyper-ultra-racing.opus', name: 'Hyper Ultra-Racing', by: 'cynicmusic', drop: 11.1, end: 75.5 },
    { file: 'awake.opus', name: 'Awake!', by: 'cynicmusic', drop: 0 },
  ];
  const LOUD = .5, OPEN = 19000;
  let game = null, ctx = null, filter = null, bus = null, now_ = null, next = 0, dead = 0, landed = -9, wasAir = false, quiet = true, want = null, cut = 0, loud = 0;
  Snow.tunes = true; // the game's own music leaves the stage to us

  function wake() { // a page may only make a sound once somebody has touched it
    if (ctx || dead >= TRACKS.length) return;
    try {
      ctx = new (window.AudioContext ?? window.webkitAudioContext)({ latencyHint: 'playback' });
      filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 600; filter.Q.value = .6; bus = ctx.createGain(); bus.gain.value = 0;
      const cap = ctx.createDynamicsCompressor(); cap.threshold.value = -6; cap.ratio.value = 8; cap.attack.value = .004; cap.release.value = .2; filter.connect(bus).connect(cap).connect(ctx.destination);
    } catch { dead = TRACKS.length; give(); }
  }
  function give() { Snow.tunes = false; game?.audio.own?.(); } // nothing of ours will play here: the game's own again
  function prepare(t) {
    return t.ready ??= (async () => {
      const b = await (await fetch(t.file)).blob(), el = t.el = new Audio();
      el.preload = 'auto';
      await new Promise((ok, no) => {
        el.addEventListener('canplay', ok, { once: true });
        el.addEventListener('error', () => no(new Error(t.name)), { once: true });
        el.src = URL.createObjectURL(new Blob([b], { type: 'audio/ogg; codecs=opus' }));
      });
      el.addEventListener('ended', () => { if (now_ === t) play(next); });
    })();
  }
  function preload() {
    // Browsers may postpone canplay until the first tap. Never block riding on it.
    return Promise.race([Promise.allSettled(TRACKS.map(prepare)), new Promise((ok) => setTimeout(ok, 5000))]);
  }
  async function deck(i) {
    const t = TRACKS[i];
    await prepare(t);
    if (!t.gain) {
      t.gain = ctx.createGain(); t.gain.gain.value = 0; ctx.createMediaElementSource(t.el).connect(t.gain).connect(filter);
    }
    return t;
  }
  let asked = 0;
  async function play(i, from = 0, fade = .6) {
    const mine = ++asked; wake(); if (!ctx) return;
    next = (i + 1) % TRACKS.length;
    let t; try { t = await deck(i); } catch (e) { console.warn('music', e); if (++dead >= TRACKS.length) give(); else if (mine === asked) play(next); return; }
    if (mine !== asked) return;
    const old = now_; now_ = t; want = null; t.el.playbackRate = 1; const c = ctx.currentTime;
    if (old && old !== t) { old.gain.gain.cancelScheduledValues(c); old.gain.gain.setTargetAtTime(0, c, fade / 3); setTimeout(() => { if (now_ !== old) old.el.pause(); }, fade * 1500 + 200); }
    const offset = typeof from === 'function' ? from() : from;
    t.el.currentTime = Math.max(0, offset); t.gain.gain.cancelScheduledValues(c); t.gain.gain.setTargetAtTime(1, c, fade / 4);
    if (offset < 0) { t.el.pause(); quiet = true; }
    else if (!quiet) t.el.play().catch(() => {});
    if (old !== t || !told) { told = true; Snow.ui?.song?.(t.name, t.by); }
  }
  let told = false;

  // go: when the race starts, on this page's clock. The track is begun so that its drop comes then.
  function race(go) {
    const i = next, t = TRACKS[i], lead = () => t.drop - (go - performance.now()) / 1000;
    // Start syncing when the new track is ready. Until then frames still see the old track.
    play(i, () => { want = { go, t }; return lead(); }, .3);
  }
  const skip = () => play(next);

  function frame(now, dt) {
    if (!ctx || !game) return;
    const r = game.ride, s = game.flow.state, on = game.audio.stage === 0 && !document.hidden && dead < TRACKS.length && !!now_ && (!want || now >= want.go - want.t.drop * 1000);
    if (on && ctx.state === 'suspended') ctx.resume().catch(() => {});
    if (on === quiet) { quiet = !on; if (on) now_.el.play().catch(() => {}); else setTimeout(() => { if (quiet) now_?.el.pause(); }, 900); } // M, or another tab
    if (want) {
      const left = want.go - now, { el, drop } = want.t, target = drop - left / 1000;
      if (target >= 0 && left < 2600 && on && !el.paused && el.readyState >= 2) {
        const off = el.currentTime - target;
        // A slow frame can skip the end of the countdown. Correct large delays once on Go, too.
        if (Math.abs(off) > .18 && !el.seeking) el.currentTime = target;
        else if (left > 250) el.playbackRate = Math.abs(off) > .012 ? 1 - Math.max(-.06, Math.min(.06, off * 1.5)) : 1;
      }
      if (left <= 250) el.playbackRate = 1;
      // A seek can still be pending on Go after a slow frame. Give it a chance
      // to finish before we stop checking the new track against the race clock.
      if (left <= 0 && (!on || left < -2500 || (!el.seeking && el.readyState >= 2))) want = null;
    }
    if (now_?.end && now_.el.currentTime > now_.end && next !== undefined && !now_.over) { const t = now_; t.over = true; play(next, 0, 2).finally(() => { t.over = false; }); }
    const air = r.air && r.airTime > .3 && s === 'ride'; if (wasAir && !air && !(r.down > 0)) landed = now; wasAir = air;
    let open = OPEN, vol = 1; const v = r.speed || 0, held = Snow.held;
    if (s !== 'ride') { open = 750; vol = .62; } else if (r.down > 0) { open = 380; vol = .8; } else if (air) { open = 620; vol = .85; } else if (held) { open = 900 + 5200 * Math.max(0, 1 - (want ? want.go - now : 0) / 4200) ** 2; vol = .9; } else if (v < 11) open = 1500 + (OPEN - 1500) * (Math.max(0, v - 2) / 9) ** 2;
    if (now - landed < 900) { open = OPEN; vol = 1.12; }
    if (Snow.play?.boosting) vol *= 1.08;
    const c = ctx.currentTime, F = Math.log(open), G = on ? LOUD * vol * (Snow.settings?.me.music ?? .8) / .8 : 0; if (Math.abs(F - cut) > .02) { filter.frequency.setTargetAtTime(open, c, F > cut ? .045 : .13); cut = F; } if (Math.abs(G - loud) > .004) { bus.gain.setTargetAtTime(G, c, G > loud ? .06 : .16); loud = G; }
  }
  for (const t of ['pointerup', 'keydown', 'touchend']) addEventListener(t, () => { if (!Snow.loading && !ctx) { wake(); if (ctx && !now_) play(0); } }, { capture: true, passive: true });
  Snow.music = { TRACKS, preload, play, race, skip, frame, ready(g) { game = g; if (dead >= TRACKS.length) give(); }, get track() { return now_; }, get level() { return { cut: Math.exp(cut), loud, quiet, state: ctx?.state, at: now_?.el.currentTime }; }, get ctx() { return ctx; } };
})();
