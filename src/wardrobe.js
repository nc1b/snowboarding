// Choosing one's rider: boy or girl, skin tone, hair. The rider stands there meanwhile and is seen from close by.
(() => {
  const Snow = window.Snow ??= {}, { people, rooms, riders, page } = Snow, { me } = rooms, { SKINS, HAIR, TONES } = people, { COLOURS } = riders, { esc, css, jacket, keep, kept } = page;
  try { me.look = people.clean(JSON.parse(kept('snow.look') ?? 'null') ?? people.chance()); } catch { me.look = people.chance(); } // the first time somebody of their own, not the same one for everybody
  me.wears = people.pack(me.look); let on = false, turn = 0, since = 0;
  const dots = (what, list, now) => `<div class="dots">${list.map(([n, c], i) => `<button data-do="look" data-of="${what}:${i}" style="--c:${c}" aria-label="${n}" title="${n}" aria-pressed="${i === now}"></button>`).join('')}</div>`;
  function menu() {
    const l = me.look, chip = (what, i, n) => `<button class="lean" data-do="look" data-of="${what}:${i}" aria-pressed="${l[what] === i}">${n}</button>`;
    return `<div class="choice big">${chip('girl', 0, 'Boy')}${chip('girl', 1, 'Girl')}</div><div class="stack"><h3>Skin</h3>${dots('skin', SKINS, l.skin)}</div><div class="stack"><h3>Hair</h3><div class="choice wrap">${HAIR.map(([n], i) => chip('hair', i, n)).join('')}</div>${dots('tone', TONES, l.tone)}</div><div class="pick"><h3>Beanie</h3><div class="choice">${chip('hat', 0, 'Off')}${chip('hat', 1, 'On')}</div></div>
      <fieldset><legend>Jacket</legend><div class="jackets">${COLOURS.map(([n], i) => `<button data-do="colour" data-of="${i}" aria-label="${n}" title="${n}" aria-pressed="${i === me.colour}">${jacket(i)}</button>`).join('')}</div></fieldset><button class="text" data-do="chance">Surprise me</button>`;
  }
  function wear(look) { me.look = people.clean(look); me.wears = people.pack(me.look); keep('snow.look', JSON.stringify(me.look)); rooms.send({ k: 'look', look: me.wears }); Snow.office.draw(); }
  function pick(kv) { const [k, v] = kv.split(':'), look = { ...me.look, [k]: +v }; if (k === 'girl' && +v !== me.look.girl) { const long = me.look.hair > 4; if (!!+v !== long) look.hair = +v ? 5 : 0; } wear(look); }
  function meet(yes) { if (yes === on) return; on = yes; since = performance.now(); if (!on && Snow.game) people.goggles(true); document.body.classList.toggle('fitting', on); }
  function frame(now) { // the camera comes round to the front, and the rider stands beside the menu
    const g = Snow.game; if (!on || !g) return false; const c = g.chase.cam, V3 = riders.V3, r = g.rider, h = r.rig.P[r.rig.B.head], q = r.group.position, wide = innerWidth > 700; turn = g.ride.heading + .8 + .55 * Math.sin((now - since) / 2300);
    people.goggles(false); const far = 1.75, at = new V3(q.x + h.x * .8, q.y + h.y - .1, q.z + h.z * .8), side = new V3(Math.cos(turn), 0, Math.sin(turn)); c.fov = 38; c.position.set(at.x + Math.sin(turn) * far, at.y + .16, at.z - Math.cos(turn) * far); c.position.y = Math.max(c.position.y, g.terrain.height(c.position.x, c.position.z) + .5);
    const shift = wide ? Math.tan(c.fov * Math.PI / 360) * c.aspect * far * Math.min(.62, 430 / innerWidth) : 0; at.addScaledVector(side, shift); c.up.set(0, 1, 0); c.lookAt(at.x, at.y, at.z); c.updateProjectionMatrix(); c.updateMatrixWorld(true); return true; // seen from the front, our right is the picture's left
  }
  rooms.on('message', (m, from) => { if (m.k !== 'look') return; const r = riders.shown.get(from); if (r) r.look = people.clean(m.look); });
  Snow.wardrobe = { menu, pick, meet, frame, chance: () => wear(people.chance()), slide() {}, get on() { return on; } };
})();
