// node test/seated.cjs — normalized MediaPipe landmarks with the person sitting off-centre.
const assert = require('node:assert/strict');
global.window = {};
require('../src/seated.js');
require('../src/mirror.js');
const { seated, mirror } = window.Snow;

for (const aspect of [4 / 3, 16 / 9, 3 / 4]) {
  const me = {}, controls = seated(me), width = .35;
  let now = 0;
  // Horizontal coordinates in camera pixels run opposite to a player's right.
  function pose({ lean = 0, turn = 0, tilt = 0, drop = 0, nod = 0, hands = 0 } = {}) {
    const point = (x, y) => [.43 - (lean + x) * width / aspect, .51 + (drop + y) * width, 0, 1];
    const p = Array.from({ length: 33 }, () => point(0, 0));
    p[0] = point(turn, -.6 + nod);
    p[11] = point(-.5, -tilt / 2); p[12] = point(.5, tilt / 2);
    p[15] = point(-.65, hands ? -.5 : .8); p[16] = point(.65, hands === 2 ? -.5 : .8);
    return p;
  }
  const hold = (o, n = 6, ms = 40) => {
    for (let i = 0; i < n; i++) controls.read(pose(o), aspect, now += ms);
  };
  hold({}, 20); hold({ lean: .4 }, 13);
  assert(!controls.zero, 'movement cannot complete a partial scan');
  controls.read(null, aspect, now += 400);
  assert(!me.seen && !me.scan, 'loss clears a partial scan');
  hold({}, 4, 390);
  assert(!controls.zero, 'four sparse observations are not enough');
  hold({}, 5, 300);
  assert(controls.zero && me.seen && !me.steer, 'calibrates even at low frame rates');
  hold({ turn: .35, nod: .3 });
  assert(!me.steer && !me.duck, 'looking aside or nodding alone does not turn or tuck');
  hold({ lean: -.25 });
  assert(me.steer < -.60 && me.steer > -.75, 'left lean turns left proportionally');
  hold({ lean: .25 }, 2);
  assert(me.steer > .5, 'turn can reverse in two frames');
  hold({ lean: .4 });
  assert(me.steer > .95, 'right lean turns right');
  hold({ tilt: -.35 });
  assert(me.steer < -.3, 'shoulder tilt steers with a centred head');
  hold({});
  assert.equal(me.steer, 0, 'returns to level');
  hold({ drop: .30 }); assert(me.duck);
  hold({ drop: .16 }); assert(me.duck, 'a small rise holds the tuck');
  hold({}, 1); assert(controls.pop(now) > .5, 'a quick rise jumps');
  assert.equal(controls.pop(now), 0, 'a jump fires once');
  hold({ drop: .28 });
  for (let i = 28; i >= 0; i--) hold({ drop: i / 100 }, 1);
  assert(!me.duck && !controls.pop(now), 'a slow rise does not jump');
  hold({ hands: 1 }); assert(!me.up);
  hold({ drop: .27 }); hold({ hands: 2, tilt: .25 });
  assert(me.up && !me.duck && !controls.pop(now), 'both wrists brake and cancel a jump');
  controls.expire(now + 350);
  assert(!me.seen && !me.up && !me.steer && !me.duck);
  hold({ drop: .3 }); controls.read(null, aspect, now += 350); hold({});
  assert(!controls.pop(now), 'reappearing after a tracking gap does not jump');
  const neutral = pose(), tilted = pose({ tilt: .2 });
  mirror.forget(); mirror.take(neutral, neutral, now, aspect, true);
  const s = mirror.take(tilted, tilted, now + 40, aspect, true);
  assert(Math.abs(mirror.rest.roll - s.roll / 2) < 1e-6, 'each calibration sample counts once per angle');
  const roll = mirror.rest.roll;
  mirror.take(neutral, neutral, now + 80, aspect, false);
  assert.equal(mirror.rest.roll, roll, 'riding does not move the calibrated reference');
}
console.log('ok  seated steering, calibration, braking, ducking, jumping and tracking loss at three camera aspect ratios');
