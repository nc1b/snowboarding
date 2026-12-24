// The goggles: what the scan sees. The game has a pair for those who stand; this is the same pair for those who sit, and the beam that goes over both.
// The camera's picture is only drawn here, on this screen. It is never kept or sent.
(() => {
  const Snow = window.Snow ??= {}, W = 800, H = 500;
  const EDGE = Array.from({ length: 220 }, (_, t) => { // the game's own goggles, line for line
    const o = t / 220 * Math.PI * 2 - Math.PI / 2, i = Math.cos(o), a = Math.sin(o), c = Math.sign(i) * Math.abs(i) ** (2 / 3.1), r = Math.sign(a) * Math.abs(a) ** (2 / 3.1), h = r > .6 ? 34 * Math.exp(-((c / .17) ** 2)) : 0;
    return [W / 2 + c * (W / 2 - 62) * (1 - .05 * r), H / 2 + r * (H / 2 - 34) - h];
  });
  const glass = new Path2D(); EDGE.forEach(([x, y], i) => glass[i ? 'lineTo' : 'moveTo'](x, y)); glass.closePath();
  const POINTS = [0, 2, 5, 7, 8, 11, 12, 13, 14, 15, 16, 19, 20, 23, 24, 25, 26, 27, 28, 31, 32], BONES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];
  let tint = null, warm = null;

  function rim(g, from, to, colour, wide) {
    g.beginPath(); for (let i = Math.round(from * 220); i <= Math.round(to * 220); i++) g.lineTo(...EDGE[(i % 220 + 220) % 220]);
    g.strokeStyle = colour; g.lineWidth = wide; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke();
  }
  function beam(g, at, X, Y, t) { // at: 0 to 1, how far the scan has come; it goes down, and up again
    const y = H * (.08 + .84 * (.5 - .5 * Math.cos(t * 2.6))), down = Math.sin(t * 2.6) > 0 ? 1 : -1;
    g.save(); g.clip(glass);
    const f = g.createLinearGradient(0, y - 90 * down, 0, y); f.addColorStop(0, '#ffe38a00'); f.addColorStop(1, '#ffe38a70'); g.fillStyle = f; g.fillRect(0, Math.min(y, y - 90 * down), W, 90);
    g.shadowColor = '#ffd166'; g.shadowBlur = 24; g.fillStyle = '#fffbe8'; g.fillRect(0, y - 2.5, W, 5); g.shadowBlur = 0;
    if (at) {
      const p = at.points, seen = (i) => (p[i][3] ?? 1) > .5 && p[i][0] > 0 && p[i][0] < 1 && p[i][1] > 0 && p[i][1] < 1;
      g.lineWidth = 3; g.strokeStyle = '#ffffffb0'; g.setLineDash([2, 9]); g.lineCap = 'round';
      for (const [a, b] of BONES) if (seen(a) && seen(b)) { g.beginPath(); g.moveTo(X(p[a]), Y(p[a])); g.lineTo(X(p[b]), Y(p[b])); g.stroke(); }
      g.setLineDash([]);
      for (const i of POINTS) if (seen(i)) { const x = X(p[i]), y_ = Y(p[i]), hot = Math.max(0, 1 - Math.abs(y_ - y) / 70); g.beginPath(); g.arc(x, y_, 7 + 9 * hot, 0, 7); g.fillStyle = hot > .05 ? '#ffd166' : '#fff'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#14233f'; g.stroke(); }
    }
    g.restore();
  }

  // ---- head and shoulders, in the clothes they'll ride in ----
  function bust(g, p, X, Y, k, o) {
    const at = (i) => [X(p[i]), Y(p[i])], sh = [at(11), at(12)], w = Math.max(60, Math.hypot(sh[0][0] - sh[1][0], sh[0][1] - sh[1][1])), nose = at(0), ears = [(X(p[7]) + X(p[8])) / 2, (Y(p[7]) + Y(p[8])) / 2], tilt = Math.atan2(Y(p[8]) - Y(p[7]), X(p[8]) - X(p[7])), neck = [(sh[0][0] + sh[1][0]) / 2, (sh[0][1] + sh[1][1]) / 2];
    const sure = (i) => (p[i][3] ?? 1) > .5 && p[i][1] < 1.04 && p[i][0] > -.04 && p[i][0] < 1.04, limb = (a, b, r1, r2) => { const n = Math.atan2(b[1] - a[1], b[0] - a[0]), q = new Path2D(); q.arc(a[0], a[1], r1, n + Math.PI / 2, n - Math.PI / 2); q.arc(b[0], b[1], r2, n - Math.PI / 2, n + Math.PI / 2); q.closePath(); return q; };
    const parts = [], add = (path, fill) => parts.push([path, fill]);
    add(limb([neck[0], neck[1] + w * .12], [neck[0], neck[1] + w * 1.5], w * .42, w * .4), o.colour); add(limb(sh[0], sh[1], w * .19, w * .19), o.colour);
    const c = Math.cos(tilt), s = Math.sin(tilt), head = (x, y) => [ears[0] + (x * c - y * s) * w, ears[1] + (x * s + y * c) * w], r = .27;
    for (const i of [0, 1]) if (sure(13 + i)) { add(limb(sh[i], at(13 + i), w * .17, w * .145), o.colour); if (sure(15 + i)) { const e = at(13 + i), h = at(15 + i); parts.push([limb(e, h, w * .145, w * .12), o.colour, 1]); parts.push([limb(h, [h[0] + (h[0] - e[0]) * .18, h[1] + (h[1] - e[1]) * .18], w * .13, w * .12), '#d9d13a', 1]); } }
    add(limb([neck[0] - w * .08, neck[1] - w * .06], [neck[0] + w * .08, neck[1] - w * .06], w * .15, w * .15), '#ffd23f');
    const face = new Path2D(); face.arc(...head(0, 0), w * r, 0, 7); add(face, '#e9b892');
    const pom = new Path2D(); pom.arc(...head(0, -r * 1.5), w * .1, 0, 7); add(pom, '#ffe08a');
    const hat = new Path2D(); hat.arc(...head(0, -.06), w * r * 1.04, tilt + Math.PI, tilt); hat.closePath(); add(hat, '#168aa3'); add(limb(head(-r * .92, -.07), head(r * .92, -.07), w * .058, w * .058), '#ffe08a');
    const look = Math.max(-.12, Math.min(.12, (nose[0] - ears[0]) / w)); add(limb(head(look - .13, .03), head(look + .13, .03), w * .062, w * .062), '#142038');
    g.lineJoin = 'round'; for (const late of [undefined, 1]) { g.strokeStyle = o.edge; g.lineWidth = w * .1; for (const [q, , l] of parts) if (l === late) g.stroke(q); for (const [q, f, l] of parts) if (l === late) { g.fillStyle = f; g.fill(q); } } // hands come before the chest
  }

  function draw(g, o) { // o: picture, points, scan (0..1), beam, seen, big, steer, up, duck, colour, t
    const c = g.canvas, k = o.big ? 1 : .5; if (c.width !== W * k) { c.width = W * k; c.height = H * k; }
    g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, W, H);
    if (!tint) { tint = g.createLinearGradient(0, 0, W * .25, H); tint.addColorStop(0, '#ffb45a'); tint.addColorStop(.45, '#e0627a'); tint.addColorStop(1, '#3a54b8'); warm = g.createLinearGradient(0, 0, 0, H); warm.addColorStop(0, '#ffe7cf'); warm.addColorStop(.5, '#c79ab8'); warm.addColorStop(1, '#6d7fc0'); }
    const v = o.picture, a = v ? (v.displayWidth || v.width) / (v.displayHeight || v.height) : 4 / 3, S = Math.max(H, W / a * .86), X = (p) => W / 2 + (.5 - p[0]) * a * S, Y = (p) => H / 2 + (p[1] - .5) * S; // as in a mirror
    g.save(); g.clip(glass); g.fillStyle = '#2b3a63'; g.fillRect(0, 0, W, H);
    if (v) {
      g.save(); g.translate(W, 0); g.scale(-1, 1); g.drawImage(v, W / 2 - a * S / 2, H / 2 - S / 2, a * S, S); g.restore();
      if (o.big) {
        g.globalCompositeOperation = 'color'; g.fillStyle = tint; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'multiply'; g.fillStyle = warm; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over';
      }
    }
    if (o.points && o.seen) bust(g, o.points, X, Y, k, { colour: o.colour, edge: o.up ? '#ffb3a0' : o.duck ? '#ffe38a' : '#fff' });
    else { g.globalAlpha = .34 + .12 * Math.sin(o.t * 3); g.fillStyle = '#fff'; g.beginPath(); g.arc(W / 2, H * .4, 74, 0, 7); g.fill(); g.beginPath(); g.ellipse(W / 2, H * .98, 190, 190, 0, Math.PI, 0); g.fill(); g.globalAlpha = 1; } // here is where a head should be
    g.globalAlpha = .13; g.fillStyle = '#fff'; for (const [p, q] of [[.1, .22], [.26, .3]]) { g.beginPath(); g.moveTo(W * p + 120, 0); g.lineTo(W * q + 120, 0); g.lineTo(W * q - 90, H); g.lineTo(W * p - 90, H); g.fill(); } g.globalAlpha = 1; g.restore();
    if (o.beam) beam(g, o.points && o.seen ? { points: o.points } : null, X, Y, o.t);
    for (const x of [0, W - 44]) { g.fillStyle = '#168aa3'; g.fillRect(x, H * .38, 44, H * .2); g.fillStyle = '#ffe08a'; g.fillRect(x, H * .45, 44, H * .06); }
    rim(g, 0, 1, '#fff', 36); rim(g, 0, 1, '#14213a', 26);
    if (o.scan > .01) rim(g, 0, Math.min(1, o.scan), '#ffd166', 16); else if (Math.abs(o.steer) > .04) rim(g, o.steer < 0 ? .5 : .5 - .22 * o.steer, o.steer < 0 ? .5 - .22 * o.steer : .5, '#ff9a3d', 16);
  }
  Snow.goggles = { W, H, draw, beam, glass };
})();
