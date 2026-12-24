// node test/camera.cjs — exercise the seated camera loop without a webcam, film or browser.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

const origin = 1700000000000, aspect = 16 / 9, timers = new Map(), videos = new Map(), pictures = new Set();
let now = 1000, id = 0, track, worker, readbacks = 0;
const Snow = { play: { waits: new Set() }, ui: { refresh() {}, tell() {} } };
const browser = vm.createContext({
  Snow, performance: { timeOrigin: origin, now: () => now },
  setTimeout(fn, ms) { timers.set(++id, { fn, at: now + ms }); return id; },
  setInterval(fn, ms) { timers.set(++id, { fn, at: now + ms, ms }); return id; },
  clearTimeout: (key) => timers.delete(key),
  clearInterval: (key) => timers.delete(key),
  navigator: { mediaDevices: { async getUserMedia() {
    track = new EventTarget();
    track.stop = function () { this.stopped = true; };
    const tracks = [track];
    return { getTracks: () => tracks, getVideoTracks: () => tracks };
  } } },
  document: {
    hidden: false, addEventListener() {}, body: { classList: { contains: () => false } },
    createElement(tag) {
      if (tag === 'canvas') return { getContext() { return {
        canvas: this, drawImage() {}, getImageData(x, y, w, h) { readbacks++; return { data: new Uint8ClampedArray(w * h * 4) }; },
      }; } };
      assert.equal(tag, 'video');
      return {
        videoWidth: 640, videoHeight: 360, readyState: 4, play() {}, pause() {},
        get currentTime() { return now / 1000; },
        requestVideoFrameCallback(fn) { videos.set(++id, fn); return id; },
        cancelVideoFrameCallback: (key) => videos.delete(key),
      };
    },
  },
  VideoFrame: class {
    clone() { const copy = new browser.VideoFrame(); pictures.add(copy); return copy; }
    close() { pictures.delete(this); }
  },
  Worker: class {
    constructor() { worker = this; }
    terminate() { this.ended = true; }
    postMessage(msg) {
      if (!msg.frame && !msg.picture) return;
      assert(!this.ended && !this.pending, 'at most one inference can be outstanding');
      assert.equal(msg.seated, true, 'seated frames bypass the full-body crop');
      assert(msg.t >= origin && msg.t <= origin + now);
      this.pending = msg;
    }
    send(data) { this.onmessage?.({ data }); }
    reply(pose) {
      const { t } = this.pending;
      this.pending = null;
      this.send({ type: 'pose', t, pose, ms: 10, aspect, light: 128 });
    }
  },
});
browser.window = browser;
for (const name of ['mirror', 'seated', 'chair']) {
  const filename = path.join(__dirname, '../src', name + '.js');
  vm.runInContext(fs.readFileSync(filename, 'utf8'), browser, { filename });
}
const { chair } = Snow, { me } = chair;
const game = { play: { mode: 'keys' }, flow: { state: 'ride' }, ride: {} };
chair.ready(game);

function pose(dx = 0, hands = false, drop = 0) {
  const p = Array.from({ length: 33 }, () => [.5 + dx, .3, 0, 1]);
  for (const side of [0, 1]) {
    const s = side ? -1 : 1;
    p[7 + side][0] += s * .05;
    p[11 + side] = [.5 + dx + s * .13, .53, 0, 1];
    p[15 + side] = [.5 + dx + s * .18, hands ? .18 : .86, 0, 1];
  }
  for (const point of p) point[1] += drop;
  return { p, w: p };
}
// Each tick presents a new image. Omit the reply to simulate a busy worker.
function tick(result, presented = true) {
  now += 40;
  for (const [key, timer] of [...timers]) if (now >= timer.at) {
    if (timer.ms) timer.at += timer.ms; else timers.delete(key);
    timer.fn();
  }
  if (presented) for (const [key, fn] of [...videos]) if (videos.delete(key)) fn(now, { captureTime: now, mediaTime: now / 1000 });
  if (result !== undefined && worker.pending) worker.reply(result);
}
function calibrate() {
  assert.equal(me.state, 'find');
  for (let i = 0; i < 100 && me.state === 'find'; i++) tick(pose());
  assert.equal(me.state, 'on');
  assert(me.seen && !Snow.play.waits.has('chair'));
}
function stopped() {
  assert.equal(me.state, 'off');
  assert(!me.video && !me.seen && !Snow.play.waits.has('chair'));
  assert(track.stopped && worker.ended, 'release the camera and worker');
  assert(!timers.size && !videos.size && !pictures.size, 'release all timers, callbacks and retained camera frames');
}

(async () => {
  await chair.start();
  assert.equal(me.state, 'loading');
  worker.send({ type: 'ready' });
  tick();
  assert(worker.pending.frame instanceof browser.VideoFrame);
  const capture = worker.pending.t;
  worker.send({ type: 'pose', t: capture - 1, pose: pose() });
  assert(!me.seen, 'ignore replies for other frames');
  worker.reply(pose());
  assert(pictures.has(me.picture) && me.lag === origin + now - capture, 'the preview and tracking result share a capture time');
  calibrate();
  assert.equal(readbacks, 0, 'no canvas readback when video frames can be transferred');

  const before = me.count;
  for (let i = 0; i < 10; i++) tick(pose(), false);
  assert(me.count > before && videos.size === 1, 'a delayed compositor cannot stop the camera or duplicate the loop');
  for (let i = 0; i < 10; i++) tick(pose(0, true));
  assert(me.up);
  const keys = { steer: 0, pop: 0, brake: 0, crouch: 0 };
  chair.steer(keys); assert.equal(keys.brake, 1); chair.after(keys);
  keys.brake = 0;
  tick();
  chair.again();
  worker.reply(pose(0, true));
  assert(!me.seen, 'rescan discards a frame already in flight');
  assert(!me.up && !me.duck && !me.steer, 'rescan releases held gestures immediately');
  calibrate();
  for (let i = 0; i < 10; i++) tick(pose(.1));
  chair.steer(keys); assert(keys.steer < -.1, 'leaning left reaches the board'); chair.after(keys);
  assert.equal(keys.steer, 0, 'the camera leaves the keyboard accumulator alone');
  keys.steer = .4; chair.steer(keys); assert.equal(keys.steer, .4, 'turn keys take priority'); chair.after(keys);
  keys.steer = 0;
  for (let i = 0; i < 6; i++) tick(pose(0, false, .14));
  chair.steer(keys); assert.equal(keys.crouch, 1); chair.after(keys);
  tick(pose()); chair.steer(keys); assert(keys.pop > 0 && !keys.crouch); chair.after(keys);
  assert.equal(keys.pop, 0, 'a jump is never left in the keyboard state');
  for (let i = 0; i < 6; i++) tick(pose(0, false, .14));
  tick(pose()); Snow.held = true; chair.steer(keys); chair.after(keys);
  Snow.held = false; chair.steer(keys); assert.equal(keys.pop, 0, 'no queued jump from the starting grid'); chair.after(keys);
  tick(pose(.1, true));
  for (let i = 0; i < 25; i++) tick(null);
  assert(!me.seen && !me.steer && !me.up && !me.duck, 'loss of tracking releases the controls');

  tick();
  const stalled = worker, frame = worker.pending;
  assert(frame);
  for (let i = 0; i < 100; i++) tick();
  assert.equal(stalled.pending, frame, 'busy worker gets no backlog');
  stalled.reply(pose(0, true));
  assert(!me.seen, 'stale results do not resume tracking');
  tick();
  chair.stop();
  stopped();

  browser.VideoFrame.prototype.rotation = 90;
  await chair.start();
  worker.send({ type: 'ready' });
  assert(worker.pending.picture, 'rotated video uses the same oriented pixels for pose and preview');
  chair.stop();
  stopped();

  delete browser.VideoFrame;
  await chair.start();
  delete me.video.requestVideoFrameCallback;
  stalled.reply(pose(0, true));
  assert(!me.seen && !me.up, 'a late result from the previous session is ignored');
  worker.send({ type: 'ready' });
  tick();
  const image = worker.pending.picture;
  assert(readbacks > 0 && Math.abs(image.width / image.height - aspect) < .01, 'canvas fallback respects camera aspect');
  worker.reply(pose());
  calibrate();
  track.dispatchEvent(new Event('ended'));
  stopped();
  console.log('ok  seated camera, calibration, tracking loss, restart and canvas fallback');
})().catch((err) => { console.error(err); process.exitCode = 1; });
