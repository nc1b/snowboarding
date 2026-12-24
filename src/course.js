// The race course: the mountain's own marked pistes, how far along them somebody is, and the gates and arches that are put up for a race.
(() => {
  const Snow = window.Snow ??= {}, line = Snow.line, along = [0];
  for (let i = 1; i < line.length; i++) along.push(along[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const START = 80; // below the summit, where there is room for ten side by side
  const RUNS = { // checks and finish: how far along, and how wide the piste is there to either side
    sprint: { name: 'Sprint', about: '1.3 km, about a minute and a half', to: 1420, wide: 9, checks: [465, 905], half: [10, 10] },
    own: { name: 'Your own', about: '', to: 0, wide: 0, checks: [], half: [] }, // as long as the leader wants it: see own()
    full: { name: 'Full run', about: '6.3 km down to the village, six minutes or so', to: 6385, wide: 10, checks: [1420, 2610, 3880, 5110], half: [9, 7, 8, 9] },
  };
  const RED = [.72, .035, .03], BLUE = [.03, .13, .62], WHITE = [.85, .87, .9], DARK = [.03, .05, .11];

  function find(x, z, hint) { // how far along; hint: where they were last time
    const look = (a, b) => {
      let best = null;
      for (let i = Math.max(0, a); i < Math.min(line.length - 1, b); i++) {
        const [ax, az] = line[i], dx = line[i + 1][0] - ax, dz = line[i + 1][1] - az, k = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))), off = Math.hypot(ax + dx * k - x, az + dz * k - z);
        if (!best || off < best.off) best = { i, off, s: along[i] + (along[i + 1] - along[i]) * k };
      }
      return best;
    };
    const near = hint === undefined ? null : look(hint - 3, hint + 9);
    if (near && near.off < 30) return near; // where the piste comes close to itself, the part they were on counts
    const all = look(0, line.length); return near && near.off < all.off + 25 ? near : all;
  }
  function spot(s) { // where on the mountain that is, and which way it goes there
    let i = 0; while (i < line.length - 2 && along[i + 1] < s) i++;
    const k = Math.max(0, Math.min(1, (s - along[i]) / (along[i + 1] - along[i]))), a = line[i], b = line[i + 1], p = line[Math.max(0, i - 1)], n = line[Math.min(line.length - 1, i + 2)], l = Math.hypot(n[0] - p[0], n[1] - p[1]);
    return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, dx: (n[0] - p[0]) / l, dz: (n[1] - p[1]) / l };
  }

  function own(long) { // a course of any length, with something to pass every now and then
    const n = long < 900 ? 1 : long < 2200 ? 2 : long < 4500 ? 3 : 4, to = START + long; Object.assign(RUNS.own, { to, about: `${(long / 1000).toFixed(long % 1000 ? 1 : 0)} km`, checks: Array.from({ length: n }, (_, i) => Math.round(START + long * (i + 1) / (n + 1))), half: [] }); return RUNS.own;
  }
  function room(s, most) { // how wide an arch can stand there, on ground that doesn't fall away under its feet
    const { x, z, dx, dz } = spot(s), h = (a, b) => game.terrain.height(a, b), mid = h(x, z); let w = 6; for (let k = 6; k <= most && [-1, 1].every((e) => Math.abs(h(x - dz * e * k, z + dx * e * k) - mid) < 3.2); k++) w = k; return w;
  }

  function grid(slot) { // two rows of five, with the arch in sight
    const p = spot(START - 17 - (slot > 4 ? 3.8 : 0)), side = [0, 2.3, -2.3, 4.6, -4.6][slot % 5]; return { x: p.x - p.dz * side, z: p.z + p.dx * side, heading: Math.atan2(p.dx, -p.dz) };
  }

  // ---- what is put up along it ----
  let game = null, Shader = null, up = null, building = null;
  const made = new Map();
  function shape(parts) { // everything in one piece: [corners, colour, where on the picture]
    const skin = game.rider.group.children[0].children[0], Geo = skin.geometry.constructor, Attr = skin.geometry.index.constructor, at = [], n = [], c = [], uv = [], ix = [];
    for (const { q, colour = WHITE, pic } of parts) {
      const [a, b, , d] = q, e = [0, 1, 2].map((i) => b[i] - a[i]), f = [0, 1, 2].map((i) => d[i] - a[i]), m = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...m) || 1, k = at.length / 3;
      q.forEach((p, i) => { at.push(...p); n.push(m[0] / l, m[1] / l, m[2] / l); c.push(...colour); uv.push(...(pic ? pic[i] : [0, 0])); });
      ix.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
    const g = new Geo(); g.setAttribute('position', new Attr(new Float32Array(at), 3)); g.setAttribute('normal', new Attr(new Float32Array(n), 3)); g.setAttribute('color', new Attr(new Float32Array(c), 3)); g.setAttribute('uv', new Attr(new Float32Array(uv), 2)); g.setIndex(new Attr(new (at.length / 3 > 65535 ? Uint32Array : Uint16Array)(ix), 1));
    return g;
  }
  function box(o, u, v, w, colour) { // from a corner, along three edges
    const p = (a, b, c) => [0, 1, 2].map((i) => o[i] + a * u[i] + b * v[i] + c * w[i]);
    return [[p(0, 0, 0), p(0, 1, 0), p(1, 1, 0), p(1, 0, 0)], [p(0, 0, 1), p(1, 0, 1), p(1, 1, 1), p(0, 1, 1)], [p(0, 0, 0), p(0, 0, 1), p(0, 1, 1), p(0, 1, 0)], [p(1, 0, 0), p(1, 1, 0), p(1, 1, 1), p(1, 0, 1)], [p(0, 1, 0), p(0, 1, 1), p(1, 1, 1), p(1, 1, 0)]].map((q) => ({ q, colour }));
  }
  function gates(run) {
    const h = (x, z) => game.terrain.height(x, z), parts = [];
    let turn = 0;
    for (let s = START + 45; s < run.to - 25; s += 48) {
      if (run.checks.some((c) => Math.abs(c - s) < 20)) continue;
      const { x, z, dx, dz } = spot(s), colour = turn++ % 2 ? BLUE : RED, mid = h(x, z), rx = -dz, rz = dx;
      for (const side of [-1, 1]) { // a flag between two poles on either side, turned to whoever comes down
        const gx = x + rx * side * 7.5, gz = z + rz * side * 7.5, y = h(gx, gz); if (Math.abs(y - mid) > 3.5) continue; // the ground falls away there
        for (const e of [-.4, .4]) parts.push(...box([gx + rx * e - .025, y - .4, gz + rz * e - .025], [.05, 0, 0], [0, 2.3, 0], [0, 0, .05], colour));
        const a = [gx - rx * .4, y + 1.15, gz - rz * .4], b = [gx + rx * .4, y + 1.15, gz + rz * .4], lift = (p) => [p[0], p[1] + .62, p[2]]; parts.push({ q: [a, b, lift(b), lift(a)], colour });
      }
    }
    return parts;
  }
  function arch(s, half) {
    const { x, z, dx, dz } = spot(s), rx = -dz, rz = dx, h = (a, b) => game.terrain.height(a, b), L = [x - rx * half, z - rz * half], R = [x + rx * half, z + rz * half], yl = h(...L), yr = h(...R), top = Math.max(yl, yr, h(x, z)) + 6.2, parts = [];
    for (const [p, y] of [[L, yl], [R, yr]]) parts.push(...box([p[0] - .22, y - .6, p[1] - .22], [.44, 0, 0], [0, top - y + .6, 0], [0, 0, .44], DARK), ...box([p[0] - .4, y - .6, p[1] - .4], [.8, 0, 0], [0, 1.7, 0], [0, 0, .8], [.85, .3, .05])); // padded at the foot
    const f = .12, face = (k, flip) => { const o = [dx * k, dz * k], a = [L[0] + o[0], top - 1.7, L[1] + o[1]], b = [R[0] + o[0], top - 1.7, R[1] + o[1]], q = [a, b, [b[0], top, b[2]], [a[0], top, a[2]]]; return flip ? { q: [q[1], q[0], q[3], q[2]], pic: [[0, 0], [1, 0], [1, 1], [0, 1]] } : { q, pic: [[0, 0], [1, 0], [1, 1], [0, 1]] }; };
    return { parts, banner: [face(-f, false), face(f, true)] };
  }
  function picture(text, kind) {
    const c = Object.assign(document.createElement('canvas'), { width: 1024, height: 128 }), g = c.getContext('2d');
    g.fillStyle = kind === 'check' ? '#1e62d0' : kind === 'finish' ? '#f7fafd' : '#e8651b'; g.fillRect(0, 0, 1024, 128);
    if (kind === 'finish') { g.fillStyle = '#14233f'; for (let x = 0; x < 32; x++) for (let y = 0; y < 4; y++) if ((x + y) % 2 && (x < 8 || x > 23)) g.fillRect(x * 32, y * 32, 32, 32); }
    g.fillStyle = kind === 'finish' ? '#14233f' : '#fff'; g.font = '800 100px Hush, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.save(); g.translate(512, 70); g.transform(1, 0, -.17, 1, 0, 0); g.fillText(text, 0, 0); g.restore();
    return c;
  }
  async function raise(name, preview = false) { // what a run needs, in place of what another needed
    if (name === 'own') { const k = `own ${RUNS.own.to}`; for (const [n, g] of made) if (n.startsWith('own ') && n !== k) { for (const m of g) { m.removeFromParent(); m.geometry.dispose(); } made.delete(n); } name = k; }
    if (!game || up === name) return;
    if (!preview) { up = name; for (const [n, g] of made) for (const m of g) m.visible = n === name; }
    if (!name || made.has(name)) return;
    const mine = building = (async () => {
      const run = RUNS[name.split(' ')[0]], Mesh = Object.getPrototypeOf(game.rider.group.children[0].children[0].constructor), Texture = Object.getPrototypeOf(game.rider.group.children[0].children[0].skeleton.boneTexture.constructor), meshes = [], stand = gates(run);
      await document.fonts?.load('800 100px Hush').catch(() => {});
      const lit = (t) => { const x = new Texture(t); x.anisotropy = 4; x.needsUpdate = true; return game.light.material({ side: 2, uniforms: { uBanner: { value: x } }, fragment: { pars: 'uniform sampler2D uBanner;', paint: 'c=texture2D(uBanner,vE.xy).rgb; c*=c*.9;' } }); };
      for (const [s, text, kind, half] of [[START, 'Start', 'start', 9], ...run.checks.map((c, i) => [c, `Checkpoint ${i + 1}`, 'check', run.half[i] ?? room(c, 9)]), [run.to, 'Finish', 'finish', run.wide || room(run.to, 10)]]) { const a = arch(s, half); stand.push(...a.parts); meshes.push(new Mesh(shape(a.banner), lit(picture(text, kind)))); }
      meshes.push(new Mesh(shape(stand), game.light.material({ vertexColors: true, side: 2, cloth: .2 })));
      for (const m of meshes) { m.frustumCulled = true; m.visible = false; m.updateMatrixWorld(true); }
      for (const m of meshes) { await game.light.bring?.(m); game.parts.scene.add(m); } // made ready first, so that nothing stutters
      made.set(name, meshes); for (const m of meshes) m.visible = up === name;
    })().catch((e) => { console.warn('course', e); made.set(name, []); });
    return mine;
  }
  async function preload() {
    for (const name of Object.keys(RUNS)) await raise(name, true);
  }
  Snow.course = { preload, line, along, RUNS, START, find, spot, grid, own, raise, ready(g, shader) { game = g; Shader = shader; }, get up() { return up; }, get built() { return made.has(up); }, get building() { return building; } };
})();
