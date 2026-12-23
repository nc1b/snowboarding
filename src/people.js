// The people inside the snowboard clothes: eight faces and nine ways to wear one's hair, made with Blender (tools/people) from MakeHuman's free models.
// They are lit by the game's own skin and hair. What can be chosen is short: boy or girl, a skin tone, the hair and its colour, a hat or none.
(() => {
  const Snow = window.Snow ??= {};
  const SKINS = [ // name, on the page, face of the boy and of the girl, tint, eyes
    ['Very light', '#f6d8c4', 0, 4, [1.06, 1.05, 1.05], [.25, .5, .75]], ['Light', '#eec1a2', 2, 6, [1, 1, 1], [.2, .11, .06]], ['Tan', '#d9a47d', 3, 7, [.86, .8, .74], [.3, .2, .09]],
    ['Olive', '#b77f58', 3, 7, [.6, .5, .42], [.2, .11, .06]], ['Brown', '#8a5636', 1, 5, [1.75, 1.6, 1.5], [.16, .08, .05]], ['Dark', '#55331f', 1, 5, [1, 1, 1], [.12, .06, .04]]];
  const HAIR = [['Side part', 'short03'], ['Short', 'short02'], ['Curly', 'short01'], ['Combed', 'short04'], ['Afro', 'afro01'], ['Bob', 'bob02'], ['Layered', 'bob01'], ['Long', 'long01'], ['Ponytail', 'ponytail01'], ['Braid', 'braid01']];
  const TONES = [['Black', '#1d1a19', [.022, .018, .017]], ['Dark brown', '#46301f', [.075, .042, .024]], ['Brown', '#79512f', [.2, .1, .048]], ['Blond', '#d3ab66', [.62, .41, .19]], ['Red', '#a8441f', [.4, .095, .03]], ['Silver', '#c4c6ca', [.55, .56, .58]], ['Blue', '#2f6fd0', [.03, .15, .62]], ['Pink', '#e0689f', [.72, .12, .32]]];
  const PLAIN = { girl: 0, skin: 1, hair: 0, tone: 2, hat: 0 }, MOST = { girl: 1, skin: SKINS.length - 1, hair: HAIR.length - 1, tone: TONES.length - 1, hat: 1 }, KEYS = Object.keys(PLAIN);
  const clean = (o) => { const a = Array.isArray(o) ? Object.fromEntries(KEYS.map((k, i) => [k, o[i]])) : o ?? {}; return Object.fromEntries(KEYS.map((k) => [k, Number.isInteger(a[k]) && a[k] >= 0 && a[k] <= MOST[k] ? a[k] : PLAIN[k]])); }, pack = (o) => KEYS.map((k) => o[k]);
  const chance = (n) => { const r = (m) => Math.floor(Math.random() * m), girl = n === undefined ? r(2) : n % 2; return { girl, skin: r(6), hair: girl ? 5 + r(5) : r(5), tone: r(6), hat: r(3) ? 0 : 1 }; };

  let game = null, book = null, raw = null, Geo, Attr, Texture, V4; const shapes = new Map(), pictures = new Map();
  async function load() {
    const b = new Uint8Array(await new Response((await (await fetch('people.bin')).blob()).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), n = new DataView(b.buffer).getUint32(0, true); raw = b.buffer.slice(4 + n); book = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n)));
  }
  const step = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // No two skulls are alike, and every way to wear one's hair was fitted to the middle one: here it moves with the skull that is really under it, and a little out
  function skull(map, x, y, z) { // how far it is from its middle, that way
    const [around, up, low] = [32, 16, -.6], e = Math.max(0, Math.min(up - 1.001, (Math.asin(Math.max(-1, Math.min(1, y))) - low) / (Math.PI / 2 - low) * (up - 1))), a = (Math.atan2(z, x) / (2 * Math.PI) * around + around) % around, i = Math.floor(e), j = Math.floor(a) % around, k = (j + 1) % around, u = e - i, v = a - Math.floor(a), R = (i, j) => map[i * around + j] / 1e4;
    return (R(i, j) * (1 - u) + R(i + 1, j) * u) * (1 - v) + (R(i, k) * (1 - u) + R(i + 1, k) * u) * v;
  }
  const BAND = [.112, .111, .11, .104, .1005, .0965, .0945, .0945, .096]; // the goggles' strap lies on the hair, and the hair gives way: how far it is from the middle, every 15 degrees from the back of the head to the temple
  function fit(p, n, style, who, strap) {
    const own = book.faces[who].shell, mid = book.middle[book.fitted[style]], [near, far] = style === 'ponytail01' ? [.012, .025] : style === 'braid01' ? [.035, .05] : [.08, .1]; // a tail hangs over it
    for (let i = 0; i < n * 3; i += 3) { const x = p[i] + .015, y = p[i + 1] - 1.62, z = p[i + 2], r = Math.hypot(x, y, z), was = skull(mid, x / r, y / r, z / r), k = 1 + (1 - .5 * step(.03, .12, r - was)) * step(-.95, -.55, y / r) * (skull(own, x / r, y / r, z / r) - was + .0025) / r; p[i] = x * k - .015; p[i + 1] = y * k + 1.62; p[i + 2] = z * k;
      const t = (Math.PI - Math.abs(Math.atan2(z, x))) * 12 / Math.PI; if (!strap || t > 8) continue;
      const j = Math.min(7, Math.floor(t)), wide = Math.hypot(x, z) * k, most = BAND[j] + (BAND[j + 1] - BAND[j]) * (t - j) - .0015 + (Math.max(0, Math.abs(p[i + 1] - 1.602) - .031) / .03) ** 2 * .02; if (wide > most) { const q = 1 - (1 - most / wide) * (1 - step(near, far, r - was)); p[i] = x * k * q - .015; p[i + 2] = z * k * q; } }
  }
  function shape(kind, which, lod, hat = 0, who = 0, strap = 1) { // one of them, at one of four levels of detail, ready for the graphics card
    const id = `${kind}${which}/${lod}/${hat}/${kind === 'face' ? '' : `${who}${strap}`}`; if (shapes.has(id)) return shapes.get(id);
    const lods = kind === 'face' ? book.faces[which].lods : book.hairs[which], [n, nt, start] = lods[Math.min(lods.length - 1, lod)], even = (x) => x + (x & 1); let at = start;
    const take = (T, len) => { const a = new T(raw, at, len); at = even(at + a.byteLength); return a; }, mix = (a, k, by) => Float32Array.from({ length: n * k }, (_, i) => a[(i % k) * n + Math.floor(i / k)] / by);
    const p = mix(take(Int16Array, n * 3), 3, 18000), nor = mix(take(Int8Array, n * 3), 3, 127), uv = mix(take(Uint16Array, n * 2), 2, 65535), l = take(Uint8Array, n * 4), t = take(Uint16Array, nt * 3), lot = Uint8Array.from({ length: n * 4 }, (_, i) => l[(i % 4) * n + (i >> 2)]);
    const B = game.rider.rig.B, joint = new Uint16Array(n * 4), much = new Uint8Array(n * 4), long = kind !== 'face' && which === 'long01', gone = new Uint8Array(n); if (kind !== 'face') fit(p, n, which, who, strap);
    for (let i = 0; i < n; i++) {
      const j = i * 3, y = p[j + 1];
      if (hat) { // under the wool: pressed flat, or cut away
        const x = p[j] + .018, z = p[j + 2], brim = 1.628 - .055 * step(.05, -.1, x) + (kind === 'face' ? .02 : .004), over = step(brim - .012, brim + .012, y), r = Math.hypot(x, z), up = Math.max(0, y - 1.6), most = .078 * Math.sqrt(Math.max(.02, 1 - (up / .15) ** 2)); if (over > 0 && r > most) { const k = 1 - over * (1 - most / r); p[j] = x * k - .018; p[j + 2] = z * k; } if (over > 0 && y > 1.735) p[j + 1] = y + (1.735 - y) * over; if (y > brim + (kind === 'face' ? .03 : .012)) gone[i] = 1;
      }
      if (long && y < 1.42) gone[i] = 1; // further down the game's own loose strands take over, with the wind in them
      const head = kind === 'face' ? step(1.42, 1.5, y) : step(1.22, 1.5, y), neck = (1 - head) * (kind === 'face' ? step(1.35, 1.42, y) : step(1.1, 1.38, y)), c = Math.round(head * 255), d = Math.round(neck * 255); joint.set([B.head, B.neck, B.chest2, 0], i * 4); much.set([c, d, 255 - c - d, 0], i * 4);
    }
    const ix = []; for (let i = 0; i < nt; i++) { const a = t[i], b = t[nt + i], c = t[2 * nt + i]; if (!(gone[a] && gone[b] && gone[c])) ix.push(a, b, c); }
    const g = new Geo(); g.setAttribute('position', new Attr(p, 3)); g.setAttribute('normal', new Attr(nor, 3)); g.setAttribute('uv', new Attr(uv, 2)); g.setAttribute('lot', new Attr(lot, 4, true)); g.setAttribute('skinIndex', new Attr(joint, 4)); g.setAttribute('skinWeight', new Attr(much, 4, true)); g.setIndex(new Attr(Uint16Array.from(ix), 1)); shapes.set(id, g); return g;
  }
  function picture(name) { // comes when it is there; until then a plain one
    if (pictures.has(name)) return pictures.get(name); const t = { value: null }; pictures.set(name, t);
    t.there = fetch(`${name}.webp`).then((r) => r.blob()).then((b) => createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })).then((im) => { const x = new Texture(im); x.flipY = false; x.generateMipmaps = true; x.minFilter = 1008; x.anisotropy = 8; x.wrapS = x.wrapT = 1001; x.premultiplyAlpha = false; x.needsUpdate = true; t.value = x; }).catch((e) => console.warn('people', name, e)); return t;
  }

  // ---- which of the rider's own parts stay: clothes, gloves, boots, goggles. Head, scarf and hair make way for the person ----
  const thing = (m) => { const u = m.material?.uniforms; if (!u?.uSort && !u?.uHair) return null; if (u.uHair?.value === 2 || (!u.uMap?.value?.isTexture && u.uHair?.value === 0 && !u.uShape?.value?.isTexture)) return 'fluff'; if (u.uThrough) return u.uThrough.value > .5 ? 'scarf' : 'hat'; if (u.uMap?.value?.isTexture) return 'face'; return 'strands'; };
  const stays = (m, look) => { m.userData.thing ??= thing(m) ?? 'clothes'; const t = m.userData.thing; return t === 'clothes' || (t === 'hat' && look.hat === 1) || (t === 'strands' && HAIR[look.hair][1] === 'long01'); };
  const model = (kind) => game.rider.group.children[0].children.find((m) => (m.userData.thing ??= thing(m) ?? 'clothes') === kind && m.material.uniforms.uSort && (kind !== 'strands' || !m.material.transparent));

  class Person { // face and hair on somebody's bones: skeleton(s) says which
    constructor(parent, skeleton, shadow) { Object.assign(this, { parent, skeleton, shadow, look: null, face: null, hair: null, lod: -1, bare: false, wool: new V4(), cloth: [new V4(), new V4(), new V4()] }); }
    wear(look, coat) {
      this.look = look; const [, , boy, girl, tint, eyes] = SKINS[look.skin], tone = TONES[look.tone][2]; this.who = look.girl ? girl : boy; this.style = HAIR[look.hair][1]; this.cloth[0].set(...tint, 1); this.cloth[1].set(...tone, 1); this.cloth[2].set(...eyes, 0); this.wool.set(...(coat ?? [.75, .2, .03]), 1); this.lod = -1;
      this.maps = { uMap: picture(`skin${this.who}`), pore: picture(`pore${this.who}`), hair: picture(`hair-${this.style}`) };
    }
    mesh(from, more) {
      const kept = from.material.uniforms, data = from.material.userData; let c; from.material.uniforms = {}; from.material.userData = {}; try { c = from.material.clone(); } finally { from.material.uniforms = kept; from.material.userData = data; } c.uniforms = { ...kept, ...more, uLook: { value: this.cloth } }; c.userData = data;
      const m = new from.constructor(shape('face', 0, 3), c); m.bindMode = from.bindMode; m.bind(this.skeleton(from.skeleton), new game.rider.group.matrixWorld.constructor()); m.frustumCulled = false; m.renderOrder = from.renderOrder; m.userData.person = true; m.layers.mask = this.shadow ? 3 : 1; this.parent.add(m); return m;
    }
    show(far) { // the finer the nearer; and never before its pictures are there
      if (!this.look || !this.maps.uMap.value || !this.maps.pore.value || !this.maps.hair.value) { if (this.face) this.face.visible = this.hair.visible = false; return false; }
      if (!this.face) { const a = model('face'), b = model('strands'); if (!a || !b) return false; this.face = this.mesh(a, { uMap: { value: null }, uShape: { value: null } }); this.hair = this.mesh(b, { uShape: { value: null }, uHair: { value: 3 }, uClose: { value: 0 } }); }
      const fine = Snow.power?.level ?? 1, k = far / [.7, 1, 1.5, 2.4][fine], lod = k < 5 ? 0 : k < 13 ? 1 : k < 38 ? 2 : 3; this.face.visible = this.hair.visible = true; if (lod === this.lod) return true; this.lod = lod;
      this.face.geometry = shape('face', this.who, lod, this.look.hat); this.hair.geometry = shape('hair', this.style, lod, this.look.hat, this.who, this.bare ? 0 : 1); this.face.material.uniforms.uMap.value = this.maps.uMap.value; this.face.material.uniforms.uShape.value = this.maps.pore.value; this.hair.material.uniforms.uShape.value = this.maps.hair.value; return true;
    }
    hide() { if (this.face) this.face.visible = this.hair.visible = false; }
  }

  // ---- our own ----
  let mine = null, worn = '', ever = false;
  const { me } = Snow.rooms; me.look = { ...PLAIN };
  function frame() {
    if (!book) return; const skins = game.rider.group.children[0], look = me.look, coat = Snow.riders.dyeOf(me.id), key = `${pack(look)}/${coat}`;
    mine ??= new Person(skins, (s) => s, true); if (worn !== key) { worn = key; mine.wear(look, coat); }
    const inside = Snow.settings?.inside, there = mine.show(inside ? 99 : game.chase.cam.position.distanceTo(game.rider.group.position)) && !inside; if (inside) mine.hide(); ever ||= there;
    for (const m of skins.children) {
      if (m.userData.person) continue; const on = there ? stays(m, look) : !inside || (m.userData.thing ?? thing(m) ?? 'clothes') === 'clothes'; m.layers.mask = on ? 3 : 0;
      const u = m.material.uniforms; if (there && u.uLook && u.uLook.value !== mine.dress) dress(m, mine);
    }
  }
  // Goggles are one piece with gloves and boots: without them, whatever hangs on the head shrinks to nothing
  let flat = null;
  function goggles(on) {
    if (mine && mine.bare === on) { mine.bare = !on; mine.lod = -1; } // nothing presses the hair down any more
    const { rig } = game.rider, h = rig.B.head; for (const m of game.rider.group.children[0].children) {
      if (!/^(gear|glass)$/.test(m.material.name)) continue; const own = (m.userData.whole ??= m.skeleton); if (on) { m.skeleton = own; continue; }
      if (!m.userData.bare) { flat ??= { matrixWorld: own.bones[h].matrixWorld.clone() }; const bones = own.bones.slice(); bones[h] = flat; m.userData.bare = game.light.bones(new own.constructor(bones, own.boneInverses)); } m.skeleton = m.userData.bare;
    }
    if (flat) { const p = rig.P[rig.B.neck]; flat.matrixWorld.makeScale(0, 0, 0).setPosition(p.x, p.y, p.z); }
  }
  function dress(m, person) { const t = m.userData.thing, l = m.material.uniforms.uLook.value; if (t === 'hat') l[2].copy(person.wool); else if (t === 'strands') l[1].copy(person.cloth[1]); }

  Snow.people = { SKINS, HAIR, TONES, PLAIN, goggles, clean, pack, chance, Person, stays, frame, thing, dress, load, get there() { return !!book; }, get dressed() { return ever; }, // from then on we are who we chose to be, not the game's own rider
   
    ready(g) { game = g; const skin = g.rider.group.children[0].children[0]; Geo = skin.geometry.constructor; while (Object.getPrototypeOf(Geo).name || Object.getPrototypeOf(Geo) !== Function.prototype && Object.getPrototypeOf(Geo.prototype)?.setAttribute) { const up = Object.getPrototypeOf(Geo); if (!up.prototype?.setAttribute) break; Geo = up; } Attr = skin.geometry.index.constructor; Texture = Object.getPrototypeOf(skin.skeleton.boneTexture.constructor); V4 = g.rider.group.children[0].children.map((m) => m.material.uniforms?.uPast?.value?.constructor).find(Boolean); load().catch((e) => console.warn('people', e)); } };
})();
