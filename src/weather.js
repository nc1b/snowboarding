// The weather. Now and then it snows: flakes and gusts, grey light, short sight, and new snow on the piste, on which edges hold less and stopping takes longer.
// In a room it is the host's weather that everybody gets.
(() => {
  const Snow = window.Snow ??= {}, { rooms } = Snow, ui = () => Snow.ui, fit = (x) => Math.max(0, Math.min(1, x));
  const MODES = { changing: 'Changing', clear: 'Clear', snow: 'Snowing' };
  const LESS = .32, GLIDE = .3; // with new snow on it: how much less an edge holds there, how much easier a board slides
  const me = { mode: 'changing', want: 0, now: 0, lies: 0 }; // how hard it is going to snow, how hard it does, how much new snow lies on the piste; each 0 to 1
  let game = null, wait = 30 + Math.random() * 45, dome = 0, told = false, wind = null;

  const theirs = () => rooms.role === 'guest';
  function set(want, say = true) { want = fit(want); if (want === me.want) return; const more = want > me.want; me.want = want; if (say && more !== told) { told = more; ui()?.tell(more ? 'It’s starting to snow. The piste gets slippery: brake early.' : 'The snow is stopping. The grip comes back.', 5000); } share(); }
  const share = () => { if (rooms.role === 'host') rooms.send({ k: 'sky', want: me.want, now: Math.round(me.now * 100) / 100, lies: Math.round(me.lies * 100) / 100 }); };
  function choose(mode) { if (!MODES[mode] || theirs() || (mode === me.mode && game)) return; me.mode = mode; if (!game) return; if (mode === 'snow') set(.9); else if (mode === 'clear') set(0); else { wait = 20 + Math.random() * 40; if (me.want) wait += 30; } }

  function pass(dt) { // time goes by
    const riding = game.flow.state !== 'title';
    if (!theirs() && me.mode === 'changing' && riding && !Snow.school?.on && (wait -= dt) <= 0) { if (me.want) { set(0); wait = 55 + Math.random() * 70; } else { set(.6 + Math.random() * .4); wait = 50 + Math.random() * 50; } }
    const goal = Snow.school?.on ? 0 : me.want, d = goal - me.now; me.now += Math.sign(d) * Math.min(Math.abs(d), dt * .11);
    me.lies = fit(me.lies + (me.now > .05 ? me.now * dt / 22 : -dt / 60)); if (Snow.school?.on) me.lies = Math.max(0, me.lies - dt / 4);
    blow();
  }
  function blow() { // the wind that brings it
    const loud = me.now > .02 && game.flow.state !== 'title' ? me.now : 0; if (!loud && !wind) return;
    const c = Snow.play.audio(); if (!c) { if (wind) wind.g.gain.value = 0; return; }
    if (!wind || wind.c !== c) {
      const b = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), d = b.getChannelData(0), s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); let low = 0;
      for (let i = 0; i < d.length; i++) { low += (Math.random() * 2 - 1 - low) * .12; d[i] = low * 2.4; } for (let i = 0; i < 4000; i++) { const k = i / 4000; d[i] = d[i] * k + d[d.length - 4000 + i] * (1 - k); } // so that it goes round without a click
      s.buffer = b; s.loop = true; s.loopEnd = 4 - 4000 / c.sampleRate; f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = .9; g.gain.value = 0; s.connect(f).connect(g).connect(c.destination); s.start(); wind = { c, f, g };
    }
    const t = c.currentTime, gust = .55 + .3 * Math.sin(t * .7) + .15 * Math.sin(t * 1.9 + 1); wind.g.gain.setTargetAtTime(loud * gust * .3, t, .4); wind.f.frequency.setTargetAtTime(300 + 420 * gust * loud, t, .5);
  }

  // ---- what the board feels: for every ride there is, the computer's too ----
  function ready(g) {
    game = g; const ride = Object.getPrototypeOf(g.ride), own = ride.ground;
    ride.ground = function (x, z) { own.call(this, x, z); const n = me.lies; this.hold = 1 - LESS * n * (1 - .5 * this.powder); this.glide = 1 - GLIDE * n; this.fluff = .9 * n; };
  }

  // ---- what the eye sees: the game asks once a picture, after it has worked out its own light ----
  const sky = {
    get flakes() { return me.now * ((Snow.power?.level ?? 1) ? 1 : .45); }, // fewer for a weak computer
    light(u, y, soft) {
      const w = me.now ** .8; if (w < .003) return;
      const grey = (v, k, up) => { const m = (v.x + v.y + v.z) / 3 * up; v.set(v.x + (m * .96 - v.x) * k, v.y + (m - v.y) * k, v.z + (m * 1.05 - v.z) * k); };
      u.uSunColor.value.multiplyScalar(1 - .93 * w); const [over, below, near, side, mist] = u.uAir.value; // no shadows: the light comes from everywhere
      for (const v of [over, below, side, mist, u.uOver.value]) grey(v, .85 * w, 1 + 1.1 * w); near.multiplyScalar(1 - .85 * w); u.uLand.value.multiplyScalar(1 - .8 * w);
      u.uHaze.value += w * w * .0034 / (Math.exp(-Math.max(-1, y / 380)) * .00026 + .000016); u.uLow.value = Math.max(u.uLow.value, 1.25 * w); soft.fog += .0034 * w * w;
    },
    get stale() { return Math.abs(me.now - dome) > .015 || (dome > 0 && me.now === 0); },
    dome(t) { // the sky itself: one grey
      dome = me.now; const w = me.now ** .7 * .94; if (w < .003) return;
      let r = 0, g = 0, b = 0; const n = t.length / 4; for (let i = 0; i < t.length; i += 4) { r += t[i]; g += t[i + 1]; b += t[i + 2]; }
      const m = (r + g + b) / n / 3 * 1.25; for (let i = 0; i < t.length; i += 4) { t[i] += (m * .97 - t[i]) * w; t[i + 1] += (m - t[i + 1]) * w; t[i + 2] += (m * 1.04 - t[i + 2]) * w; }
    },
  };

  // ---- one sky over everybody ----
  const number = (x) => typeof x === 'number' && x >= 0 && x <= 1;
  rooms.on('message', (m, from) => { if (m.k !== 'sky' || from !== 0 || ![m.want, m.now, m.lies].every(number)) return; set(m.want); if (Math.abs(me.now - m.now) > .2) me.now = m.now; if (Math.abs(me.lies - m.lies) > .15) me.lies = m.lies; });
  rooms.on('came', () => share());
  rooms.on('ended', () => { me.mode = 'changing'; wait = 60; });

  Snow.sky = sky; let last = 0;
  Snow.weather = { me, MODES, set, choose, ready, frame(now) { if (!game) return; const dt = Math.min(.1, (now - last) / 1000); last = now; pass(dt); }, get theirs() { return theirs(); } };
})();
