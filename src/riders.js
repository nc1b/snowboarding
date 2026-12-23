// The others on the mountain: how a rider's pose is put into a few hundred bytes, and the body that shows it again.
(() => {
  const Snow = window.Snow ??= {};
  const HEAD = 24, SIZE = 10, SCALE = 8000, HALF = Math.SQRT1_2, NEAR = .4;
  // The jacket keeps its folds and seams and gets another colour; how bright, in the scene's own light. The first is the one it came with.
  const COLOURS = [['Orange', '#ef7a2f', null], ['Blue', '#3b82f6', [.05, .2, .8]], ['Green', '#2fa84f', [.05, .42, .1]], ['Pink', '#ec5a97', [.85, .15, .42]], ['Yellow', '#fcc419', [.9, .58, .04]],
    ['Purple', '#8b5cf6', [.27, .09, .68]], ['White', '#f4f6f8', [.86, .88, .92]], ['Black', '#3f4650', [.035, .037, .045]], ['Red', '#e03131', [.62, .03, .03]], ['Teal', '#12b5b0', [.04, .5, .5]]];
  let game = null, Shader = null, V3, V4, Quat, M4, Group, probe = null, said = [], hung = [], loose = [], spare = [], worn = null, at = null, threads = null; // threads: the points of our own scarf and hair

  function ready(g, shader) {
    game = g; Shader = shader;
    const group = g.rider.group;
    V3 = group.position.constructor; Quat = group.quaternion.constructor; M4 = group.matrixWorld.constructor; Group = group.constructor;
    V4 = jacket()?.uniforms.uPast.value.constructor;
    // Fingers, trouser cuffs and eyes aren't sent: they hang on hand, shin and head the way ours do just now.
    const names = Object.entries(g.rider.rig.B), holds = (n) => (/^(thumb|index|middle|ring|little)/.test(n) ? `hand${n.at(-1)}` : /^cuff/.test(n) ? `shin${n[4]}` : /^eye/.test(n) ? 'head' : null);
    at = Object.fromEntries(names); said = names.filter(([n]) => !holds(n)).map(([, i]) => i);
    const u = group.children[0].children.map((m) => m.material.uniforms?.uLoose).find(Boolean); threads = u ? { all: u.value, count: u.value.length / 4 - 120 } : null; // then sixty of hair, and where those lie at rest
    hung = names.filter(([n]) => holds(n)).map(([n, i]) => ({ i, on: at[holds(n)], p: new V3(), q: new Quat() }));
    loose = names.filter(([n]) => /^(tail|turn|scarf|pompom)/.test(n)).map(([n, i]) => ({ i, on: at[/^scarf/.test(n) ? 'neck' : 'head'], p: new V3(), q: new Quat(), P: new V3(), Q: new Quat(), free: Math.min(1, (+/^(?:tail|scarf)(\d)/.exec(n)?.[1] || 0) / 3) })); // hair and scarf, for riders who are only computed: they fly as ours do
  }

  const jacket = () => game.rider.group.children[0].children.map((m) => m.material).find((m) => m.name === 'jacket' && m.uniforms?.uDye);

  // ---- a moment in 634 bytes: when, where, the board, and sixty joints, each a place (three times 16 bits) and a turn (32) ----
  function pack(id) {
    const { P, Q } = game.rider.rig, group = game.rider.group, board = group.children[1], r = game.ride;
    const buf = new ArrayBuffer(HEAD + (said.length + 1) * SIZE), v = new DataView(buf);
    v.setUint8(0, 1); v.setUint8(1, id); v.setUint8(2, said.length); v.setUint8(3, (board.scale.z < 0 ? 1 : 0) | (r.air ? 2 : 0) | (r.down > 0 ? 4 : 0) | (r.seat ? 8 : 0) | (Snow.play.boosting ? 16 : 0));
    v.setUint32(4, performance.now()); v.setFloat32(8, group.position.x); v.setFloat32(12, group.position.y); v.setFloat32(16, group.position.z); v.setFloat32(20, r.speed || 0);
    let o = HEAD;
    const put = (p, q) => {
      for (const x of [p.x, p.y, p.z]) { v.setInt16(o, Math.max(-32767, Math.min(32767, Math.round(x * SCALE) || 0))); o += 2; }
      const c = [q.x, q.y, q.z, q.w]; let big = 0; for (let i = 1; i < 4; i++) if (Math.abs(c[i]) > Math.abs(c[big])) big = i;
      const s = c[big] < 0 ? -1 : 1; let bits = big; // the largest of the four follows from the others
      for (let i = 0; i < 4; i++) if (i !== big) bits = bits * 1024 + Math.max(0, Math.min(1023, Math.round((s * c[i] / HALF * .5 + .5) * 1023) || 0));
      v.setUint32(o, bits); o += 4;
    };
    put(board.position, board.quaternion);
    for (const i of said) put(P[i], Q[i]);
    return buf;
  }
  function unpack(v) {
    const n = v.getUint8(2);
    if (v.getUint8(0) !== 1 || !said.length || n !== said.length || v.byteLength !== HEAD + (n + 1) * SIZE) return null;
    const pos = [v.getFloat32(8), v.getFloat32(12), v.getFloat32(16)];
    if (!pos.every((x) => Number.isFinite(x) && Math.abs(x) < 2e4)) return null;
    const a = new Float32Array((n + 1) * 7);
    for (let j = 0, o = HEAD, k = 0; j <= n; j++, o += SIZE, k += 7) {
      for (let i = 0; i < 3; i++) a[k + i] = v.getInt16(o + i * 2) / SCALE;
      const bits = v.getUint32(o + 6), big = bits >>> 30; let left = 1;
      for (let i = 3, at = 0; i >= 0; i--) if (i !== big) { const x = (((bits >>> at) & 1023) / 1023 - .5) * 2 * HALF; a[k + 3 + i] = x; left -= x * x; at += 10; }
      a[k + 3 + big] = Math.sqrt(Math.max(0, left));
    }
    return { t: v.getUint32(4), pos, speed: v.getFloat32(20) || 0, flags: v.getUint8(3), a };
  }

  // ---- what somebody did lately, and where they are at a moment in between ----
  class Track {
    constructor() { this.snaps = []; this.shift = Infinity; this.step = 70; }
    add(s, now) {
      const last = this.snaps.at(-1);
      if (last && s.t <= last.t && last.t - s.t < 5000) return; // came late
      if (last) this.step += (Math.min(1200, Math.max(20, s.t - last.t)) - this.step) * .15; // from far away they come seldom
      this.shift = Math.min(this.shift + .05, now - s.t); // their clock against ours, by the quickest message so far
      this.snaps.push(s); if (this.snaps.length > 40) this.snaps.shift();
    }
    at(now) {
      const s = this.snaps, t = now - this.shift - (this.step * 1.6 + 45);
      if (!s.length) return null;
      while (s.length > 2 && s[1].t <= t) s.shift();
      const a = s[0], b = s[1] ?? a, far = Math.hypot(b.pos[0] - a.pos[0], b.pos[2] - a.pos[2]) > 60; // started again elsewhere: nobody glides there
      return { a: far ? b : a, b, k: b === a || far ? 0 : Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t))) };
    }
  }

  // ---- the body: the game's own rider once more, with joints of its own ----
  function make() {
    const src = game.rider.group, skins = src.children[0], shared = skins.children[0].skeleton.bones[0], n = game.rider.rig.P.length;
    const group = new Group(), inner = new Group(), bones = Array.from({ length: n }, () => ({ matrixWorld: new M4() })), sets = new Map(), pairs = new Map();
    const P = Array.from({ length: n }, () => new V3()), Q = Array.from({ length: n }, () => new Quat()), v = new V3(), q = new Quat(), yaw = new Quat(), up = new V3(0, 1, 0), free = new V3(), one = new V3(1, 1, 1), dye = new V4(), coat_ = new V4(), rh = new Quat(), rn = new Quat(), clad = {}; let cloth = null, dressed = '', number = 1, has = 0; // has: the outfit they really have on
    // The board bends with bones of its own: those it can share with ours.
    const skeleton = (s) => { if (s.bones[0] !== shared) return s; if (!sets.has(s)) sets.set(s, game.light.bones(new s.constructor(bones, s.boneInverses))); return sets.get(s); };
    function dress(m) {
      const u = m.uniforms, own = {};
      if (m.name === 'jacket' && u?.uDye) own.uDye = { value: dye }; const snow = Snow.street.snow(m); if (snow) { for (const k of Snow.street.WORN) own[k] = { value: snow[k] }; clad[m.name] = own; dressed = ''; }
      if (u?.uLook) own.uLook = { value: u.uLook.value.map((x) => x.clone()) };
      if (u?.uLoose) { cloth ??= Float32Array.from(u.uLoose.value); own.uLoose = { value: cloth }; }
      if (!Object.keys(own).length) return m;
      const kept = m.userData; let c; // the same shader, so there is nothing new for the graphics card to build; whatever the scene sets stays shared
      m.uniforms = {}; m.userData = {}; try { c = m.clone(); } finally { m.uniforms = u; m.userData = kept; }
      c.uniforms = { ...u, ...own }; c.userData = kept;
      return c;
    }
    function copy(m) {
      const c = m.isSkinnedMesh ? new m.constructor(m.geometry, dress(m.material)) : m.isMesh ? new m.constructor(m.geometry, m.material) : new Group();
      if (m.isSkinnedMesh) { c.bindMode = m.bindMode; c.bind(skeleton(m.skeleton), new M4()); }
      c.frustumCulled = false; c.renderOrder = m.renderOrder;
      c.position.copy(m.position); c.quaternion.copy(m.quaternion); c.scale.copy(m.scale);
      pairs.set(m, { c, from: m.material });
      for (const k of m.children) c.add(copy(k));
      return c;
    }
    function drape(P, Q, vel, far) { // scarf and hair are cloth, worked out once, for our own rider: here they hang from another neck and head
      const src = threads, near = far < 70;
      for (const [from, to, on] of [[0, src.count, at.neck], [src.count, src.count + 60, at.head]]) {
        const a = P[on], o = game.rider.rig.P[on]; rh.copy(Q[on]).multiply(rn.copy(game.rider.rig.Q[on]).invert());
        for (let i = from * 4; i < to * 4; i += 4) {
          v.set(src.all[i] - o.x, src.all[i + 1] - o.y, src.all[i + 2] - o.z); const l = v.length(), k = near ? Math.min(1, Math.max(0, (l - .09) / .26)) : 1;
          free.copy(v).applyQuaternion(yaw); if (k < 1) free.lerp(v.applyQuaternion(rh), 1 - k);
          cloth[i] = a.x + free.x; cloth[i + 1] = a.y + free.y; cloth[i + 2] = a.z + free.z; cloth[i + 3] = src.all[i + 3];
        }
      }
    }
    const plank = copy(src.children[1]), shade = blot(skins.children[0]), { people } = Snow; let person = null, look = null;
    group.add(inner, plank, shade.mesh); group.visible = false; game.parts.scene.add(group);
    function follow(far) { // the rider's parts arrive one after the other, and change with how near we are
      for (const m of skins.children) if (!pairs.has(m) && !m.userData.person) inner.add(copy(m));
      if (look && people?.there) { person ??= new people.Person(inner, skeleton, false); if (person.look !== look) person.wear(look, look.coat); } const known = !!look && !!person && person.show(far), { street } = Snow, size = street.sizes(false, shown.size), want = look ? `${look.fit}/${look.colour}/${number}/${size}` : 'none';
      if (dressed !== want && clad.jacket && clad.trousers) { const fit = street.wear(clad, look?.fit ?? 0, look?.colour ?? 0, number, size); if (fit !== null) { dressed = want; has = fit; dye.copy(coat_); if (fit) dye.w = 0; } }
      for (const m of src.children[1].children) if (!pairs.has(m)) plank.add(copy(m));
      for (const [m, p] of pairs) {
        if (!m.parent) { p.c.removeFromParent(); pairs.delete(m); continue; }
        if (!m.isMesh) continue;
        const shapes = m.userData.shapes, now = street.of(m.geometry), shape = street.trim(shapes && far > 14 ? shapes[Math.max(shapes.indexOf(now), shapes.length - (far > 40 ? 1 : 2))] ?? now : now, m.material.name, has, known ? look.eyes : 0);
        if (p.c.geometry !== shape) p.c.geometry = shape;
        if (p.from !== m.material) { p.from = m.material; p.c.material = dress(m.material); p.dressed = null; }
        p.c.visible = m.visible && (!known || people.stays(m, look)); if (known && p.dressed !== look && p.c.material.uniforms?.uLook) { p.dressed = look; people.dress({ userData: m.userData, material: p.c.material }, person); }
      }
    }
    return {
      group, pos: group.position, vel: new V3(),
      strip() { if (clad.jacket && clad.trousers && Snow.street.wear(clad, 0) === 0) { has = 0; dressed = ''; } }, // whoever gets this body next doesn't start in somebody else's clothes
      wear(colour, who, bib = 1) { const c = COLOURS[colour]?.[2]; coat_.set(...(c ?? [0, 0, 0]), c ? 1 : 0); if (!has || !who?.fit) dye.copy(coat_); dressed = ''; number = +bib || 1; look = who ? { ...who, coat: c, colour } : null; },
      hide() { group.visible = this.there = false; }, there: false, lift: 0,
      pose({ a, b, k }, cam) {
        const pos = group.position.set(...[0, 1, 2].map((i) => a.pos[i] + (b.pos[i] - a.pos[i]) * k)), far = pos.distanceTo(cam.position);
        const dt = (b.t - a.t) / 1000; if (b.vel) this.vel.set(...b.vel); else if (dt > 0) this.vel.set(...[0, 1, 2].map((i) => (b.pos[i] - a.pos[i]) / dt)); else this.vel.set(0, 0, 0);
        if (far < 90) { probe ??= new game.ride.constructor(game.terrain, game.things); probe.ground(pos.x, pos.z); const under = b.flags & 14 ? 0 : Math.max(0, Math.min(.36, game.terrain.height(pos.x, pos.z) + probe.deep - .045 - pos.y)); this.lift += (under - this.lift) * .2; } else this.lift = 0;
        group.position.y += this.lift; // only our own board presses a track into the snow we see: the others ride on top of it, or their boards would be buried
        this.there = far < 1500 && pos.distanceTo(game.rider.group.position) > NEAR; group.visible = this.there && far > 2.3; // nobody stands inside anybody else, or right before the camera
        if (!group.visible) return far;
        follow(far);
        const A = a.a, B = b.a;
        const mix = (o, p, r) => {
          p.set(A[o] + (B[o] - A[o]) * k, A[o + 1] + (B[o + 1] - A[o + 1]) * k, A[o + 2] + (B[o + 2] - A[o + 2]) * k);
          let d = 0; for (let i = 3; i < 7; i++) d += A[o + i] * B[o + i];
          const s = d < 0 ? -k : k, w = (i) => A[o + i] * (1 - k) + B[o + i] * s;
          r.set(w(3), w(4), w(5), w(6)).normalize();
        };
        mix(0, plank.position, plank.quaternion); plank.scale.z = Math.abs(plank.scale.z) * (b.flags & 1 ? -1 : 1);
        said.forEach((i, j) => mix((j + 1) * 7, P[i], Q[i]));
        for (const h of hung) { P[h.i].copy(h.p).applyQuaternion(Q[h.on]).add(P[h.on]); Q[h.i].copy(Q[h.on]).multiply(h.q); }
        const w_ = b.vel ?? [this.vel.x, 0, this.vel.z], v_ = game.ride.vel; // fast at the root, further out by weight and wind: those don't care how a head is held, only which way the rider goes
        if (Math.hypot(v_.x, v_.z) < 1 || Math.hypot(w_[0], w_[2]) < 1) yaw.set(0, 0, 0, 1); else yaw.setFromAxisAngle(up, Math.atan2(w_[0], w_[2]) - Math.atan2(v_.x, v_.z));
        if (b.loose) {
          for (const h of loose) { P[h.i].copy(h.p).applyQuaternion(Q[h.on]).lerp(v.copy(h.P).applyQuaternion(yaw), h.free).add(P[h.on]); Q[h.i].copy(Q[h.on]).multiply(h.q).slerp(q.copy(yaw).multiply(h.Q), h.free); }
        }
        for (let i = 0; i < n; i++) bones[i].matrixWorld.compose(P[i], Q[i], one);
        person?.place(P[at.head], Q[at.head]); if (cloth && threads) drape(P, Q, b.vel ?? this.vel.toArray(), far);
        shade.lay(pos, far);
        group.updateMatrixWorld(true);
        return far;
      },
    };
  }
  function hang() { // once a picture: how our own fingers lie in our own hands
    const { P, Q } = game.rider.rig, q = new Quat();
    for (const list of [hung, loose]) for (const h of list) { q.copy(Q[h.on]).invert(); h.p.copy(P[h.i]).sub(P[h.on]).applyQuaternion(q); h.q.copy(q).multiply(Q[h.i]); if (h.P) { h.P.copy(P[h.i]).sub(P[h.on]); h.Q.copy(Q[h.i]); } }
  }
  function blot(skin) { // a soft shade on the snow under them: a true shadow only falls from one rider
    const Geo = skin.geometry.constructor, Attr = skin.geometry.index.constructor, Mesh = Object.getPrototypeOf(skin.constructor), g = new Geo(), up = new V3(0, 1, 0), n = new V3(), dim = { value: 1 };
    g.setAttribute('position', new Attr(new Float32Array([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1]), 3)); g.setIndex(new Attr(new Uint16Array([0, 2, 1, 0, 3, 2]), 1));
    const mesh = new Mesh(g, new Shader({ transparent: true, depthWrite: false, uniforms: { uDim: dim },
      vertexShader: 'varying vec2 vAt; void main(){ vAt=position.xz; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); gl_Position.z-=.0006*gl_Position.w; }',
      fragmentShader: 'uniform float uDim; varying vec2 vAt; void main(){ gl_FragColor=vec4(.05,.09,.2,uDim*(1.-smoothstep(.1,1.,length(vAt)))); }' }));
    mesh.frustumCulled = false;
    return { mesh, lay(pos, far) {
      const t = game.terrain, x = pos.x, z = pos.z, y = t.height(x, z), up_ = pos.y - y;
      mesh.position.set(0, y - pos.y + .05, 0);
      mesh.quaternion.setFromUnitVectors(up, n.set(t.height(x - .4, z) - t.height(x + .4, z), .8, t.height(x, z - .4) - t.height(x, z + .4)).normalize());
      mesh.scale.setScalar(.8 + Math.min(2, up_ * .15)); dim.value = .55 * Math.max(0, 1 - far / 120) * Math.max(0, 1 - up_ / 12);
    } };
  }

  // ---- who is shown ----
  const coats = new Map(); // id -> the colour they have to wear for now: a team's
  const shown = new Map(); // id -> { id, name, colour, track, body, far }
  function add(r) { remove(r.id); shown.set(r.id, { ...r, track: new Track(), body: null, far: Infinity }); }
  function remove(id) { const r = shown.get(id); if (!r) return; if (r.body) { r.body.hide(); spare.push(r.body); } shown.delete(id); } // the next one gets it
  function frame(now) {
    Snow.people?.frame(); const cam = game.chase.cam, { me } = Snow.rooms, mine = coats.get(me.id) ?? me.colour;
    const as = `${mine}/${!!Snow.people?.clad}`; if (worn !== as) { // our own jacket, too; street clothes come in their colour
      const m = jacket(), c = COLOURS[mine][2];
      if (m) { m.uniforms.uDye.value.set(...(c ?? [0, 0, 0]), c && !Snow.people?.clad ? 1 : 0); worn = as; }
    }
    if (!shown.size) return;
    hang();
    for (const r of shown.values()) {
      const at = r.track.at(now);
      if (!at) { r.body?.hide(); r.far = Infinity; continue; }
      if (!r.body) { r.body = spare.pop() ?? make(); r.body.strip(); r.worn = null; } const c = coats.get(r.id) ?? r.colour; if (r.worn !== c || r.seen !== r.look) { r.body.wear(r.worn = c, r.seen = r.look, r.bib ?? r.id + 1); }
      r.far = r.body.pose(at, cam); r.flags = at.b.flags;
    }
  }
  function screen(p, up = 0) { // where on the page a place on the mountain is; null: behind us
    const cam = game.chase.cam, e = cam.matrixWorldInverse.elements, f = cam.projectionMatrix.elements, y = p.y + up;
    const vx = e[0] * p.x + e[4] * y + e[8] * p.z + e[12], vy = e[1] * p.x + e[5] * y + e[9] * p.z + e[13], vz = e[2] * p.x + e[6] * y + e[10] * p.z + e[14];
    return vz > -.5 ? null : { x: ((f[0] * vx + f[8] * vz) / -vz + 1) / 2, y: (1 - (f[5] * vy + f[9] * vz) / -vz) / 2, far: -vz };
  }

  Snow.riders = { COLOURS, HEAD, coats, dyeOf: (id) => COLOURS[coats.get(id) ?? (id === Snow.rooms.me.id ? Snow.rooms.me.colour : shown.get(id)?.colour)]?.[2] ?? null, ready, get said() { return said; }, pack, unpack, Track, shown, add, remove, frame, screen, get V3() { return V3; }, get size() { return HEAD + (said.length + 1) * SIZE; } };
})();
