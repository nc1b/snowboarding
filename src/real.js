// Riding as it is. The snow, the edges and the forces are the game's own; what goes is its helping hand: nothing steers for you, a turn that is held comes round
// across the hill and stops you there, and whoever drops on to the wrong edge while sliding sideways is thrown. And a school in which all that is learned.
(() => {
  const Snow = window.Snow ??= {}, ui = () => Snow.ui, PI = Math.PI, turn = (a) => { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; };
  const STYLES = { real: { name: 'Real', about: 'Nobody steers for you. Edges catch, turns stop you.' }, arcade: { name: 'Arcade', about: 'Helps you stay on the piste, with boost on Shift.' } };
  const me = { style: 'real', edge: 'Flat board', does: 'Standing', deg: 0, tilt: 0, bite: 0 };
  let game = null, room = null, hold = 0, held = 0, slid = 0, wrong = 0, due = 0, from = null, calm = 0;
  const on = () => (Snow.school.on ? true : (room ?? me.style) === 'real'); // room: how the host wants a race to be ridden

  function ready(g) { // our own ride only: the computer's riders have their own way
    game = g; const ride = Object.getPrototypeOf(g.ride), { carry, unwind } = ride;
    ride.carry = function (e) { if (this === game.ride && on()) { this.nudge = this.aside = this.own = 0; return; } carry.call(this, e); };
    ride.unwind = function (e) { const k = unwind.call(this, e); return this === game.ride && on() ? 1 : k; };
  }

  function steer(f, how) { // a turn held until the board stands across the hill: there the uphill edge bites, and that is a stop
    const r = game.ride; if (due) { if (!r.air && !(r.down > 0)) { r.fall(due, 'edge'); ui().tell('You caught an edge. While you slide sideways, stay on the uphill one.', 4500); } due = 0; } // before the ride's own step, so that the game sees it and hears it
    if (!on() || r.air || r.rail || r.down > 0 || r.seat || Snow.held || r.way !== null) { hold = 0; return; }
    const off = turn((r.speed > 1 ? Math.atan2(r.vel.x, -r.vel.z) : r.heading + (r.switch ? PI : 0)) - r.fallLine), way = Math.sign(f.steer), firm = Math.abs(f.steer) > (how === 'body' ? .4 : .3) && f.crouch < .5;
    if (hold ? !firm || way !== held : !(firm && r.hill > .05 && way * off > 1.05 && r.kept * way > .8)) hold = 0; else { held = way; hold = Math.min(1, hold + .035); f.brake = Math.max(f.brake, hold); }
  }

  function after(dt) {
    const r = game.ride, v = r.speed, skid = Math.abs(r.skid), free = r.air || r.rail || r.down > 0 || r.seat;
    // The edge on the side one is sliding to must never touch: it stops dead, and the rider goes on
    const bite = !free && r.groundTime > .35 && !r.plunge && r.way === null ? r.steer * (r.switch ? -1 : 1) * Math.sign(r.slip) : 0; me.bite = bite;
    slid = r.brake > .5 ? .6 : Math.max(0, slid - dt); const most = slid ? .6 : 1.05; // out of a stop the board lies right across; in quick turns it only drifts a little, and nobody is thrown for that
    if (on() && bite > .35 && skid > most && skid < PI - most && Math.abs(r.slip) > 4) { if ((wrong += dt) > .03) { wrong = -1; if (Math.abs(r.slip) > 6.5 && game.play.mode === 'keys' && Snow.chair.me.state !== 'on') due = v * .5; else r.shake(.6, 'edge'); } } else wrong = Math.min(0, wrong + dt);
    // How far a stop takes
    if (!free && (r.brake > .3) && v > 5) from ??= { x: r.pos.x, z: r.pos.z, v }; if (from && (free || (r.brake < .2 && v > 1.5))) { if ((calm += dt) > .4) from = null; } else calm = 0;
    if (from && v < .7) { const d = Math.hypot(r.pos.x - from.x, r.pos.z - from.z); if (d > 2 && !Snow.play.round) ui().tell(`Stopped in ${Math.round(d)} m, from ${Math.round(from.v * 3.6)} km/h${Snow.weather.me.lies > .3 ? ', on new snow' : ''}.`, 3200); from = null; }
    // Said in a word
    const e = r.edge, a = Math.abs(e); me.tilt = e; me.deg = Math.round(a * 57.3); me.edge = free || a < .07 ? 'Flat board' : e > 0 ? 'Toe edge' : 'Heel edge';
    me.does = r.down > 0 ? 'Fallen' : r.seat ? 'On the lift' : r.air ? 'In the air' : r.rail ? 'On the rail' : v < .7 ? 'Standing' : r.brake > .4 ? 'Stopping' : skid > .85 && skid < PI - .85 ? 'Side-slipping' : skid > .2 && skid < PI - .2 ? 'Skidding' : a > .2 ? 'Carving' : r.crouch > .5 ? 'Tucked' : 'Gliding';
  }

  // ---- the school ----
  const camera = () => (game.play.mode === 'body' ? 'body' : Snow.chair.me.state === 'on' ? 'chair' : null), key = (k) => `<kbd>${k}</kbd>`;
  const side = (toes) => (toes !== game.ride.switch ? 'right' : 'left'), lean = (toes) => { const c = camera(); return c === 'body' ? (toes ? 'Lean over your toes' : 'Lean back over your heels') : c ? `Lean ${side(toes)}` : `Hold ${key(side(toes) === 'right' ? '→' : '←')}`; };
  const brakes = (toes) => { const c = camera(); return c ? `Put both hands up and ${c === 'body' ? (toes ? 'lean over your toes' : 'lean back over your heels') : `lean ${side(toes)}`}` : `Hold ${key('↓')} and ${key(side(toes) === 'right' ? '→' : '←')}`; };
  const heel = (r) => r.edge < -.2 && !r.air, toe = (r) => r.edge > .2 && !r.air, stood = (s, r, ok) => { if (r.speed > 5.5) s.ran = true; if (ok && s.ran && r.speed < .8 && !r.air && !(r.down > 0)) return 1; return s.ran ? Math.max(.15, 1 - r.speed / 12) : 0; };
  const STEPS = [
    { name: 'Let it run', how: () => (camera() ? 'Stay in the middle and do nothing.' : 'Press nothing.'), why: 'A flat board that points down the hill picks up speed by itself.', did: (s, r) => r.speed / 6 },
    { name: 'Turn on your heels', how: () => `${lean(false)}.`, why: 'Your weight goes back, the heel edge cuts in, and the board turns that way.', did: (s, r, dt) => (s.t = (s.t ?? 0) + (heel(r) && r.speed > 3 ? dt : 0)) / .9 },
    { name: 'Turn on your toes', how: () => `${lean(true)}.`, why: 'Knees and toes press down, and the toe edge pulls the board round the other way.', did: (s, r, dt) => (s.t = (s.t ?? 0) + (toe(r) && r.speed > 3 ? dt : 0)) / .9 },
    { name: 'Link four turns', how: () => 'One side, then the other, and again.', why: 'Change edges while the board points straight down the hill. That is the moment it is safe.', did(s, r) { if (r.down > 0) s.n = 0; const e = heel(r) ? -1 : toe(r) ? 1 : 0; if (e && e !== s.e && r.speed > 3) { s.e = e; s.n = (s.n ?? 0) + 1; } return (s.n ?? 0) / 4; } },
    { name: 'Stop on your heels', how: () => `Get some speed. Then ${brakes(false).replace(/^./, (c) => c.toLowerCase())} until you stand.`, why: 'The board swings across the hill, you sit back, and the uphill edge scrapes you to a stop.', did: (s, r) => { if (r.brake > .4 && r.edge < -.05) s.used = true; else if (r.speed > 8) s.used = false; return stood(s, r, s.used); } },
    { name: 'Stop on your toes', how: () => `Let go to get going. Then ${brakes(true).replace(/^./, (c) => c.toLowerCase())} until you stand.`, why: 'The same, facing the mountain: shins forward, heels up, weight on your toes.', did: (s, r) => { if (r.brake > .4 && r.edge > .05) s.used = true; else if (r.speed > 8) s.used = false; return stood(s, r, s.used); } },
    { name: 'Stop without braking', how: () => `Get going. Then ${lean(false).replace(/^./, (c) => c.toLowerCase())}, and don’t let go.`, why: 'A turn that never ends takes you across the hill until there is no more downhill left. It always works.', did: (s, r, dt, f) => { s.pulled = r.speed > 6 ? false : s.pulled || f.asked; return stood(s, r, !s.pulled); } },
    { name: 'Take off some speed', how: () => (camera() ? 'Going fast? Hands up for a moment, then ride on.' : `Going fast? Tap ${key('↓')} for a moment, then ride on.`), why: 'Let the board come back straight before you change edges. If the downhill edge touches while you slide sideways, it catches and throws you.', did(s, r) { if (r.brake > .3 && r.speed > 6) s.v ??= r.speed; if (s.v && r.brake < .15) { s.ok ||= s.v - r.speed > 2 && r.speed > 2; if (!s.ok) s.v = undefined; } return s.ok ? 1 : s.v ? .5 : 0; } },
    { name: 'Tuck', how: () => (camera() ? 'Get down low and stay there.' : `Hold ${key('↑')}.`), why: 'Small in the wind, you are much faster.', did: (s, r, dt) => (s.t = (s.t ?? 0) + (r.crouch > .5 && r.speed > 8 ? dt : 0)) / 1.5 },
    { name: 'Jump', how: () => (camera() === 'chair' ? 'Duck, then sit up quickly.' : camera() ? 'Duck, then stand up fast.' : `Hold ${key('Space')}, then let go.`), why: 'Land with the board pointing the way you fly, knees soft.', did(s, r) { for (const e of r.events) { if (e.type === 'pop') s.up = true; if (e.type === 'land' && s.up) s.ok = true; if (e.type === 'fall') s.up = false; } return s.ok ? 1 : s.up ? .5 : 0; } },
  ];
  const school = { on: false, n: 0, part: 0, passed: 0, STEPS,
    start() { if (!game) return ui().tell('As soon as the mountain is here.'); if (Snow.rooms.role) return ui().tell('The school is for one. Leave the room first.'); Snow.home.leave(); Snow.play.stop(); if (!game.play.mode) game.parts.ui.keysBtn.onclick(); game.flow.home(); Object.assign(school, { on: true, n: 0, part: 0, passed: 0, s: {} }); ui().refresh(); },
    skip() { if (!school.on) return; school.passed = 0; school.s = {}; school.part = 0; if (++school.n >= STEPS.length) school.end(true); ui().refresh(); },
    end(all = false) { if (!school.on) return; school.on = false; ui().refresh(); if (all) ui().tell('That is snowboarding: you can turn, stop and jump. Now race somebody.', 7000); },
    get step() { const x = STEPS[school.n]; return x && game ? { name: x.name, how: x.how(), why: x.why } : null; } };
  let asked = false;
  function teach(dt) {
    if (!school.on || game.flow.state !== 'ride') return;
    if (school.passed) { if (performance.now() - school.passed > 1500) school.skip(); return; }
    school.part = Math.max(0, Math.min(1, STEPS[school.n].did(school.s, game.ride, dt, { asked }) || 0)); if (school.part >= 1) { school.passed = performance.now(); ui().passed(); }
  }

  Snow.school = school;
  Snow.real = { me, STYLES, ready, steer(f, how) { if (!game) return; asked = f.brake > .5; steer(f, how); }, after(dt) { if (!game) return; after(dt); teach(dt); }, get on() { return on(); }, set room(s) { room = s && STYLES[s] ? s : null; }, get room() { return room; } };
})();
