// Riding from a chair. The game's own way wants the whole body, standing sideways; this one a face and shoulders.
// The same networks look at the picture, thirty times a second, in this page. To the ride it is a rider with the keys who can press them softly;
// to the rider on the snow it is a body to copy (src/mirror.js).
(() => {
  const Snow = window.Snow ??= {}, ui = () => Snow.ui, W = 320, H = 240, FULL = .5, DEAD = .06, SCAN = 2200, MEET = 5500;
  const me = { state: 'off', seen: false, steer: 0, duck: false, up: false, points: null, scan: 0, video: null, ms: 0, count: 0, light: 99, broken: false }; // state: off, asking, loading, find (and scan), meet, on
  let game = null, stream = null, worker = null, ctx = null, zero = null, sum = null, busy = 0, awake = false, pop = 0, low = 0, lowest = 0, rose = 0, seen = 0, before = 0, kept = null, patience = 0, run = 0, met = 0;
  const NO = ' The arrow keys still work.', say = { NotAllowedError: 'The camera is blocked. Allow it beside the address bar, then try again.', NotFoundError: 'No camera found. Plug one in and try again.', NotReadableError: 'Another app is using the camera. Close it and try again.' };

  function keys() { if (game && game.play.mode !== 'keys') game.parts.ui.keysBtn.onclick(); }
  async function start() {
    if (me.state !== 'off') return;
    const mine = ++run; set('asking'); Snow.play.waits.add('chair'); keys();
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw { name: 'NotFoundError' };
      const s = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 }, facingMode: 'user' }, audio: false });
      if (mine !== run) { for (const t of s.getTracks()) t.stop(); return; }
      stream = s; stream.getVideoTracks()[0].addEventListener('ended', () => { if (mine === run) stop('The camera stopped.' + NO); });
      me.video = Object.assign(document.createElement('video'), { muted: true, playsInline: true, srcObject: stream }); await me.video.play();
      if (mine !== run) return;
      ctx ??= Object.assign(document.createElement('canvas'), { width: W, height: H }).getContext('2d', { willReadFrequently: true });
      set('loading'); worker = new Worker('pose-worker.js');
      worker.onerror = (e) => { e.preventDefault?.(); if (mine === run) { me.broken = true; stop('Motion sensing won’t run in this browser.' + NO); } };
      worker.onmessage = ({ data }) => {
        if (mine !== run) return;
        if (data.type === 'ready') { awake = true; set('find'); patience = setTimeout(() => { if (mine === run && me.state === 'find') { Snow.play.waits.delete('chair'); if (!document.body.classList.contains('menu-open')) ui().tell('I can’t see you yet. The arrow keys work, too.'); } }, 25000); look(); }
        else if (data.type === 'pose') { busy = 0; me.ms = data.ms; me.count++; read(data.pose); }
        else if (data.type === 'unreadable') busy = 0;
        else if (data.type === 'error') { me.broken = true; stop('Motion sensing won’t run in this browser.' + NO); }
      };
    } catch (e) { if (mine === run) stop(say[e?.name] ?? 'The camera won’t open.' + NO); }
  }
  function stop(why = '') {
    run++; clearTimeout(patience); for (const t of stream?.getTracks() ?? []) t.stop(); worker?.terminate(); if (me.video) me.video.srcObject = null;
    stream = worker = zero = sum = me.points = me.video = null; awake = me.seen = me.duck = me.up = Snow.close = false; busy = pop = me.steer = me.scan = 0;
    Snow.mirror.forget(); Snow.play.waits.delete('chair'); set('off'); if (why) ui().tell(why, 7000);
  }
  function set(s) { me.state = s; ui()?.refresh(); }

  function look() { // a picture whenever the last one has been read
    if (!awake || !me.video) return;
    const mine = run, now = performance.now();
    if ((!busy || now - busy > 3000) && me.video.readyState >= 2) {
      busy = now; ctx.drawImage(me.video, 0, 0, W, H); const d = ctx.getImageData(0, 0, W, H).data; if (me.count % 15 === 0) { let sum = 0, n = 0; for (let i = 0; i < d.length; i += 1604) { sum += d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11; n++; } me.light = sum / n; }
      worker.postMessage({ picture: { data: d, width: W, height: H }, t: performance.timeOrigin + now }, [d.buffer]);
    }
    setTimeout(() => { if (mine === run) look(); }, 30);
  }
  function read(pose) {
    const p = pose?.p, now = performance.now(), dt = Math.min(.2, (now - before) / 1000); before = now;
    const at = (i) => ({ x: p[i][0] * W / H, y: p[i][1] }), inside = (q) => q.x > -.05 && q.x < W / H + .05 && q.y > -.05 && q.y < 1.1, sure = (i) => (p[i][3] ?? 1) > .5;
    const nose = p && at(0), l = p && at(11), r = p && at(12), wide = p ? Math.hypot(l.x - r.x, l.y - r.y) : 0;
    if (!p || wide < .1 || !inside(nose) || !sure(0) || !sure(11) || !sure(12)) { if (now - seen > 600) { me.seen = me.duck = me.up = false; me.steer = 0; me.points = null; me.scan = Math.max(0, me.scan - dt); } return; }
    seen = now; me.seen = true; me.points = p; Snow.mirror.take(pose.w, p, now);
    if (!zero) { // the scan: who sits still for a moment says where the middle is
      sum ??= { x: nose.x, y: nose.y, wide };
      const off = Math.hypot(nose.x - sum.x, nose.y - sum.y) / wide, k = 1 - Math.exp(-dt * 4); sum.x += (nose.x - sum.x) * k; sum.y += (nose.y - sum.y) * k; sum.wide += (wide - sum.wide) * k;
      me.scan = Math.max(0, me.scan + (off < .12 ? dt * 1000 / SCAN : -dt)); // moving about holds it up
      if (me.scan < 1) return;
      zero = { ...sum }; me.scan = 0; clearTimeout(patience);
      if (game?.flow.state === 'title') { met = now; Snow.close = true; set('meet'); } else { Snow.play.waits.delete('chair'); set('on'); } // at the summit there is time to look at each other
    }
    if (me.state === 'meet' && now - met > MEET) go();
    const lean = (nose.x - zero.x) / zero.wide, drop = (nose.y - zero.y) / zero.wide, size = Math.abs(lean);
    if (size < .12 && Math.abs(drop) < .1) { zero.x += (nose.x - zero.x) * dt * .12; zero.y += (nose.y - zero.y) * dt * .12; } // people sink into their chairs
    const want = -Math.sign(lean) * Math.min(1, Math.max(0, size - DEAD) / (FULL - DEAD)); // the camera sees us the other way round
    me.steer += (want - me.steer) * (1 - Math.exp(-dt * 18));
    me.up = [15, 16].every((i) => sure(i) && inside(at(i)) && at(i).y < Math.min(l.y, r.y) - zero.wide * .3);
    if (me.duck ? drop > .16 : drop > .3) { if (!me.duck) { me.duck = true; low = now; lowest = 0; } lowest = Math.max(lowest, drop); rose = now; }
    else if (me.duck) { me.duck = false; if (now - low > 110) pop = Math.min(1, .45 + (rose - low) / 1500 + lowest * .3); } // up again: a jump
  }
  function go() { if (me.state !== 'meet') return; Snow.close = false; pop = 0; Snow.play.waits.delete('chair'); set('on'); }

  // ---- what the ride gets, in place of keys pressed all the way ----
  function steer(f) {
    if (me.state !== 'on') return;
    const r = game.ride; kept = f.steer; // the keys ease from where they were, so that is put back afterwards
    if (Math.abs(f.steer) < .05) f.steer = me.steer * .95;
    if (r.seat) { if (pop) { f.pop = 1; pop = 0; } return; }
    if (me.duck) f.crouch = 1;
    if (r.air) { if (Math.abs(me.steer) > .3) f.spin = me.steer; if (me.duck) f.grab = 1; if (me.up) f.flip = -1; pop = 0; }
    else { if (me.up) f.brake = 1; if (pop) { f.pop = Math.max(f.pop, pop); f.crouch = 0; pop = 0; } }
  }
  function after(f) { if (kept !== null) { f.steer = kept; kept = null; } }
  Snow.chair = { me, start, stop, go, steer, after, ready(g) { game = g; if (me.state !== 'off') keys(); }, toggle() { if (me.state === 'off') start(); else stop(); }, again() { if (!awake) return; zero = sum = null; me.scan = 0; Snow.mirror.forget(); set('find'); },
    get zero() { return zero; }, get left() { return me.state === 'meet' ? Math.max(0, MEET - (performance.now() - met)) : 0; } };
})();
