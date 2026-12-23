// Choosing one's rider: boy or girl, skin tone, hair. The rider stands there meanwhile and is seen from close by.
(() => {
  const Snow = window.Snow ??= {}, { people, rooms, riders, page } = Snow, { me } = rooms, { SKINS, HAIR, TONES } = people, { COLOURS } = riders, { esc, css, jacket, keep, kept } = page;
  try { me.look = people.clean(JSON.parse(kept('snow.look') ?? 'null') ?? people.chance()); } catch { me.look = people.chance(); } // the first time somebody of their own, not the same one for everybody
  me.wears = people.pack(me.look); let on = false, since = 0;
  const dots = (what, list, now) => `<div class="dots${list.length > 7 ? ' many' : ''}">${list.map(([n, c], i) => `<button data-do="pick" data-of="${what}:${i}" style="--c:${c}" aria-label="${n}" title="${n}" aria-pressed="${i === now}"></button>`).join('')}</div>`;
  function menu() {
    const l = me.look, chip = (what, i, n) => `<button class="lean" data-do="pick" data-of="${what}:${i}" aria-pressed="${l[what] === i}">${n}</button>`;
    return `<div class="choice big">${chip('girl', 0, 'Boy')}${chip('girl', 1, 'Girl')}</div><div class="stack"><h3>Skin</h3>${dots('skin', SKINS, l.skin)}</div><div class="stack"><h3>Hair</h3><div class="choice wrap">${HAIR.map(([n], i) => chip('hair', i, n)).join('')}</div>${dots('tone', TONES, l.tone)}</div><div class="pick"><h3>Beanie</h3><div class="choice">${chip('hat', 0, 'Off')}${chip('hat', 1, 'On')}</div></div>
      <fieldset><legend>Jacket</legend><div class="jackets">${COLOURS.map(([n], i) => `<button data-do="colour" data-of="${i}" aria-label="${n}" title="${n}" aria-pressed="${i === me.colour}">${jacket(i)}</button>`).join('')}</div></fieldset><button class="text" data-do="chance">Surprise me</button>`;
  }
  function wear(look) { me.look = people.clean(look); me.wears = people.pack(me.look); keep('snow.look', JSON.stringify(me.look)); rooms.send({ k: 'look', look: me.wears }); Snow.office.draw(); }
  function pick(kv) { const [k, v] = kv.split(':'), look = { ...me.look, [k]: +v }; if (k === 'girl' && +v !== me.look.girl) { const long = me.look.hair > 4; if (!!+v !== long) look.hair = +v ? 5 : 0; } wear(look); }
  function meet(yes) { if (yes === on) return; on = yes; since = performance.now(); if (!on && Snow.game) people.goggles(true); document.body.classList.toggle('fitting', on); }
  function frame() { if (on && Snow.game) people.goggles(false); } // the whole face can be seen; where the camera stands says stage.js
  rooms.on('message', (m, from) => { if (m.k !== 'look') return; const r = riders.shown.get(from); if (r) r.look = people.clean(m.look); });
  Snow.wardrobe = { menu, pick, meet, frame, chance: () => wear(people.chance()), slide() {}, get on() { return on; }, get since() { return since; } };
})();
