// Seated controls use the face and shoulders only. All distances are in shoulder widths,
// measured in the camera's actual aspect ratio. Positive steering is the player's right.
(() => {
  const Snow = window.Snow ??= {}, SCAN = 1800, LOST = 300;
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
  function seated(me) {
    let zero, centre, seen, previous, since, samples, low, peak, jump, recent;
    function clear() {
      me.steer = me.scan = 0;
      me.up = me.duck = me.seen = false;
      me.points = centre = seen = previous = jump = null;
      recent = [];
    }
    function reset() { zero = null; clear(); }
    function expire(now, missing = false) {
      // While scanning, allow a slow reader time to finish. Once riding, stale input must
      // release promptly. A confirmed missing person always uses the short timeout.
      if (seen !== null && now - seen > (zero || missing ? LOST : 1000)) clear();
    }
    function read(p, aspect, at, now = at) {
      const visible = (i) => {
        const q = p?.[i];
        return q && (q[3] ?? 1) > .5 && q[0] > -.02 && q[0] < 1.02 && q[1] > -.02 && q[1] < 1.02;
      };
      if (!visible(0) || !visible(11) || !visible(12)) { expire(now, true); return false; }
      const [nose, left, right] = [p[0], p[11], p[12]];
      const dx = (left[0] - right[0]) * aspect, dy = right[1] - left[1], wide = Math.hypot(dx, dy);
      if (!(wide > .10) || Math.abs(dx) < wide * .6) { expire(now, true); return false; }

      expire(now);
      // Measure movement between captures, but count tracking loss from the last result.
      // Counting model time twice would make the controls flicker on a slow camera.
      const dt = previous === null ? 1 / 30 : clamp((at - previous) / 1000, .001, .2);
      previous = at;
      seen = now; me.seen = true; me.points = p;
      const x = (left[0] + right[0]) * .5 * aspect, y = (left[1] + right[1]) * .5;
      const face = nose[0] * aspect, tilt = dy / wide;
      if (!zero) {
        // Average one continuous, still interval. Don't learn an off-centre lean during the ride.
        if (!centre || Math.hypot(x - centre.x, y - centre.y) > wide * .10 ||
            Math.hypot(face - centre.face, nose[1] - centre.nose) > wide * .13 ||
            Math.abs(tilt - centre.tilt) > .15 || Math.abs(wide - centre.wide) > wide * .18) {
          centre = { x, y, face, nose: nose[1], wide, tilt }; since = at; samples = 1;
        } else {
          const k = 1 / ++samples;
          const sample = { x, y, face, nose: nose[1], wide, tilt };
          for (const key in centre) centre[key] += (sample[key] - centre[key]) * k;
        }
        me.scan = Math.min((at - since) / SCAN, samples / 7);
        if (me.scan < 1) return true;
        zero = centre; me.scan = 0;
      }

      // The camera sees horizontal motion in reverse. Dropping the right shoulder also
      // turns right. Limit how much turning just the head can change the board's edge.
      const shift = (zero.x - x) / zero.wide;
      const head = clamp((zero.face - face) / zero.wide - shift, -.22, .22);
      const lean = shift + .20 * head + .52 * (tilt - zero.tilt);
      const target = Math.sign(lean) * clamp((Math.abs(lean) - .05) / .30, 0, 1);
      me.steer += (target - me.steer) * (1 - Math.exp(-dt * 30));
      if (!target && Math.abs(me.steer) < .02) me.steer = 0;

      // Compare each wrist with its own shoulder, even while steering. Braking wins over a jump.
      me.up = [15, 16].every((i) => visible(i) && p[i][1] < p[i - 4][1] - zero.wide * (me.up ? .10 : .20));
      if (me.up) { me.duck = false; jump = null; recent.length = 0; return true; }
      const drop = (.6 * (y - zero.y) + .4 * (nose[1] - zero.nose)) / zero.wide;
      if (!me.duck && drop > .22) { me.duck = true; low = at; peak = drop; }
      if (me.duck) {
        peak = Math.max(peak, drop);
        recent.push({ drop, at });
        while (recent[0].at < at - 230) recent.shift();
        if (drop < .12) {
          me.duck = false;
          // A deliberate quick rise jumps. Easing out of a tuck just lets the rider straighten.
          if (at - low >= 110 && recent.some((q) => q.drop - drop > .10)) {
            jump = { at, power: Math.min(1, .45 + (at - low) / 1500 + peak * .3) };
          }
          recent.length = 0;
        }
      }
      return true;
    }
    function pop(now) {
      const power = jump && now - jump.at < LOST ? jump.power : 0;
      jump = null; return power;
    }
    reset();
    return { reset, clear, read, expire, pop, get zero() { return zero; } };
  }
  Snow.seated = seated;
})();
