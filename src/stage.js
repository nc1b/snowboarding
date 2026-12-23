// The first screen's camera: low and close, the rider on the right with the range and the evening sky behind, the menu on the left. It glides there from the game's own first picture.
(() => {
  const Snow = window.Snow ??= {}, { atan, atan2, tan, sin, cos, exp, PI, max, min } = Math;
  let game = null, at = null, since = 0, was = 0, from = null, last = null, left = 0;
  // around: which way round the rider we stand, from in front of the board's nose; across, high: where in the picture their chest is, -1 to 1; far, eye, wide: how near, how much higher than the chest, how wide the lens
  function place(aspect, now) {
    const open = document.body.classList.contains('menu-open'), slim = aspect < 1.05;
    if (Snow.wardrobe?.on) return { around: .8 + .5 * sin((now - Snow.wardrobe.since) / 2300), across: slim ? .1 : min(.6, 410 / innerWidth), high: -.2, far: 1.85, eye: .16, wide: 38 };
    if (slim) return { around: 1.75, across: open ? 0 : .1, high: open ? -.3 : .2, far: 4.6, eye: -.35, wide: 46 };
    return { around: 1.75 + .05 * sin(now / 6100), across: .4 + .06 * max(0, min(1, (aspect - 1.6) / .6)), high: -.34, far: 2.9, eye: -.35 + .025 * sin(now / 4300), wide: 46 };
  }
  function frame(now) { // true: the camera is ours just now
    if (!game) return false; const g = game, open = document.body.classList.contains('menu-open'), home = Snow.play.waits.has('menu') && g.flow.state === 'title' && Snow.people.dressed && (open || !Snow.close), dt = min(.1, (now - was) / 1000); was = now;
    const c = g.chase.cam, r = g.rider;
    if (!home && !Snow.wardrobe?.on) { // back to the game's own place, in one move as well; into the ride it finds the way by itself
      if (since) { left = now; at = null; since = 0; } const k = 1 - min(1, (now - left) / 1100), s = k * k * (3 - 2 * k); if (!last || !(s > 0) || g.flow.state !== 'title' || c.position.distanceTo(last.p) > 14) { last = null; return false; } // to the start of a race it's a cut: on a flight there all the snow on the way would have to be drawn
      c.position.lerp(last.p, s); c.position.y = max(c.position.y, g.terrain.height(c.position.x, c.position.z) + .3); c.quaternion.slerp(last.q, s); c.fov += (last.f - c.fov) * s; c.updateProjectionMatrix(); c.updateMatrixWorld(true); return true;
    }
    if (!since) { since = now; from = { p: c.position.clone(), q: c.quaternion.clone(), f: c.fov }; }
    const to = place(c.aspect, now), k = 1 - exp(-dt * 3.4); if (!at) at = to; else for (const x of Object.keys(to)) at[x] += (to[x] - at[x]) * k;
    const q = r.group.position, chest = r.rig.P[r.rig.B.chest2], x = q.x + chest.x * .5, z = q.z + chest.z * .5, y = q.y + (Snow.wardrobe?.on ? max(1.1, min(1.4, chest.y)) : 1.24), a = g.ride.heading + at.around, half = tan(at.wide * PI / 360);
    const px = x + sin(a) * at.far, pz = z - cos(a) * at.far, py = max(y + at.eye, g.terrain.height(px, pz) + .3), yaw = atan2(x - px, z - pz) + atan(at.across * half * c.aspect), pitch = atan((y - py) / at.far) - atan(at.high * half); // turned until the chest is where it should be
    c.fov = at.wide; c.position.set(px, py, pz); c.up.set(0, 1, 0); c.lookAt(px + sin(yaw), py + tan(pitch), pz + cos(yaw));
    const t = min(1, (now - since) / 2600), s = t * t * t * (t * (6 * t - 15) + 10); if (s < 1) { c.position.lerp(from.p, 1 - s); c.position.y = max(c.position.y, g.terrain.height(c.position.x, c.position.z) + .3); c.quaternion.slerp(from.q, 1 - s); c.fov += (from.f - c.fov) * (1 - s); }
    c.updateProjectionMatrix(); c.updateMatrixWorld(true); (last ??= { p: c.position.clone(), q: c.quaternion.clone() }).p.copy(c.position); last.q.copy(c.quaternion); last.f = c.fov; return true;
  }
  Snow.stage = { frame, ready(g) { game = g; }, again() { since = 0; at = null; } };
})();
