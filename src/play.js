// What there is to do on the mountain: races, tricks for points and boost, snowballs, reactions, catching up. With friends, or against the computer's riders and runs that were kept.
(() => {
  const Snow = window.Snow ??= {}, { rooms, riders, course, rivals, rules } = Snow, { me } = rooms, ui = () => Snow.ui;
  const COUNT = 5200, TRICKS = 120, LAST = 60, CUT = 20, MARK = 25, G = 9.81, EMOJI = ['👋', '😂', '🔥', '😱', '👏', '❤️'];
  let game = null, round = null, early = null, V3 = null;
  const number = (x, lo, hi) => typeof x === 'number' && Number.isFinite(x) && x >= lo && x <= hi, fit = (x, a, b) => Math.max(a, Math.min(b, x));
  const clock = (t) => { const d = Math.floor(t * 100 + 1e-6); return `${Math.floor(d / 6000)}:${String(Math.floor(d / 100) % 60).padStart(2, '0')}.${String(d % 100).padStart(2, '0')}`; };
  const name = (id) => (id === me.id ? me.name || 'You' : riders.shown.get(id)?.name ?? 'Somebody'), bib = (id) => (typeof id === 'number' ? id + 1 : riders.shown.get(id)?.bib ?? '★');

  // ---- who has what ----
  const scores = new Map(); // id -> { points, best, most, done, hits, in, lives, out }
  const fresh = (is) => ({ points: 0, best: null, most: 0, done: null, hits: 0, in: is, lives: round?.lives ?? 0, out: null }), score = (id) => { if (!scores.has(id)) scores.set(id, fresh(false)); return scores.get(id); };
  const present = () => [me.id, ...rooms.riders.keys(), ...(round?.rivals ?? []).map((r) => r.id), ...(round?.ghost?.counts ? ['ghost'] : [])];

  // ---- the mountain waits while there is a reason to: a camera that isn't ready ----
  const waits = new Set();
  function ready(g) {
    game = g; V3 = riders.V3;
    let own = g.flow.hold; // the game has a reason of its own as long as it is loading
    Object.defineProperty(g.flow, 'hold', { configurable: true, get: () => own || waits.size > 0, set: (v) => { own = v; } });
    if (early) { const e = early; early = null; begin(e); }
  }
  function line(slot) { const g = course.grid(slot); game.ride.reset(g.x, g.z, g.heading); }

  // ---- rounds ----
  function begin(o = {}) { // rules: what the leader has chosen; the rest is for whoever rides alone
    const { level = null, ghost = null, count = COUNT } = o;
    if (!game) { early = o; ui().tell('As soon as the mountain is here.'); return; }
    const R = rules.clean({ ...o.rules, ...Object.fromEntries(['mode', 'run', 'style'].filter((k) => o[k]).map((k) => [k, o[k]])) }), { mode, run } = R; if (run === 'own') course.own(R.long);
    stop(); Snow.school.end(); Snow.real.room = R.style; if (Snow.chair?.me.state === 'meet') Snow.chair.go();
    round = { rules: R, mode, run, level, lives: +R.lives, teams: rooms.inside ? +R.teams : 0, to: course.RUNS[run].to, checks: course.RUNS[run].checks, go: performance.now() + count, on: false, first: null, end: 0, kept: mode === 'race' && run !== 'own' ? [] : null, from: 0, last: 0, n: 9, next: 0, looked: 0, passed: new Map(), rivals: [], ghost, place: 0, cut: CUT };
    Snow.home?.leave(); if (!game.play.mode) game.parts.ui.keysBtn.onclick(); // whoever hasn't chosen yet rides with the keys
    game.flow.home(); line(me.id); Snow.held = true; boost.full = .35;
    if (level && !rooms.role) {
      round.rivals = rivals.gather(level);
      round.rivals.forEach((r, i) => { const g = course.grid(i + 1); r.id = `rival${i}`; r.put(g.x, g.z, g.heading); riders.add({ id: r.id, name: r.name, colour: r.colour, bib: r.bib, look: { ...Snow.people.clean(rivals.LOOKS[r.name]), ...(!Snow.street.easy && { fit: 0 }) } }); riders.shown.get(r.id).track = { at: () => ({ a: r.snap, b: r.snap, k: 0 }) }; });
    }
    if (ghost) { riders.add({ id: 'ghost', name: ghost.counts ? ghost.name : 'Your best', colour: ghost.colour, bib: '★' }); riders.shown.get('ghost').track = { at: () => trace(ghost, round ? (performance.now() - round.go) / 1000 : 0) }; }
    for (const id of present()) { scores.set(id, fresh(true)); if (round.teams) riders.coats.set(id, rules.TEAMS[rules.team(id)].colour); }
    course.raise(mode === 'tricks' ? null : run); Snow.music?.race(round.go); ui().round();
  }
  function stop() { Snow.held = false; const r = round; round = null; riders.coats.clear(); for (const x of r?.rivals ?? []) { riders.remove(x.id); scores.delete(x.id); } if (r) rivals.release(r.rivals); if (r?.ghost) { riders.remove('ghost'); scores.delete('ghost'); } if (r) { Snow.real.room = null; course.raise(null); ui().count(''); } }
  const start = () => { const R = rules.now; if (rooms.role === 'host') rooms.send({ k: 'go', rules: R, picks: rules.picks, at: performance.now() + COUNT }); begin({ rules: R }); };
  const end = () => { if (rooms.role === 'host') rooms.send({ k: 'over' }); over(); };

  // ---- how far everybody is, and when they were where: places and gaps come from that ----
  function mark(id, s, t) {
    let h = round.passed.get(id); if (!h) round.passed.set(id, h = { s: course.START - 25, t: 0, marks: [], hint: undefined });
    if (s > h.s) { for (let k = Math.floor(h.s / MARK) + 1; k * MARK <= s; k++) h.marks[k] = h.t + (t - h.t) * (k * MARK - h.s) / (s - h.s); h.s = s; } h.t = t; return h;
  }
  function survey(now) {
    const t = (now - round.go) / 1000, p = game.ride.pos, m = round.passed.get(me.id), f = course.find(p.x, p.z, m?.hint); mark(me.id, f.s, t).hint = f.i;
    if (now - round.looked < 90) return; round.looked = now;
    for (const r of riders.shown.values()) {
      const rival = round.rivals.find((x) => x.id === r.id); if (rival) { mark(r.id, rival.s, t); if (rival.s >= round.to && score(r.id).done === null && score(r.id).out === null) { score(r.id).done = round.passed.get(r.id).marks[Math.floor(round.to / MARK)] ?? t; round.first ??= now; } continue; }
      if (!r.body || !Number.isFinite(r.far)) continue; const h = round.passed.get(r.id), g = course.find(r.body.pos.x, r.body.pos.z, h?.hint); mark(r.id, g.s, t).hint = g.i;
      if (r.id === 'ghost' && t >= round.ghost.time) score('ghost').done = round.ghost.time;
    }
  }
  function standing() { // everybody in this round, first to last; who is out comes last, the first one out at the very end
    if (!round) return [];
    const rows = present().filter((id) => score(id).in).map((id) => { const h = round.passed.get(id); return { id, name: name(id), colour: riders.coats.get(id) ?? (id === me.id ? me.colour : riders.shown.get(id)?.colour ?? 0), bib: bib(id), me: id === me.id, team: round.teams ? rules.team(id) : null, s: h?.s ?? 0, marks: h?.marks ?? [], ...score(id) }; });
    rows.sort(round.mode === 'tricks' ? (a, b) => (a.out !== null) - (b.out !== null) || b.points - a.points : (a, b) => (a.out !== null) - (b.out !== null) || (a.out !== null ? b.out - a.out : (a.done ?? 1e9) - (b.done ?? 1e9) || b.s - a.s));
    const lead = rows[0]; for (const r of rows) { const k = Math.floor(r.s / MARK); r.gap = r === lead ? 0 : r.done !== null ? r.done - lead.done : r.marks[k] !== undefined && lead.marks[k] !== undefined ? Math.max(0, r.marks[k] - lead.marks[k]) : null; }
    return rows;
  }
  function finished(id, t) {
    const s = score(id); if (!round || round.mode === 'tricks' || s.done !== null || s.out !== null || !s.in) return;
    s.done = t; round.first ??= performance.now(); const place = standing().findIndex((r) => r.id === id) + 1;
    if (id === me.id) { ui().finish(place, t); round.end = performance.now() + (rooms.role ? 1e9 : 3200); } else if (rooms.role) ui().tell(`${name(id)} finished ${nth(place)}, ${clock(t)}`, 4000);
    ui().refresh();
  }

  // ---- lives: every fall costs one. Out is out: one can ride on, but not win any more ----
  function hurt(id) {
    if (!round?.on || !round.lives) return; const s = score(id); if (!s.in || s.out !== null || s.done !== null) return;
    s.lives--; if (id === me.id) { rooms.send({ k: 'life', n: s.lives }); if (s.lives > 0) ui().tell(s.lives === 1 ? 'Your last life!' : `${s.lives} lives left.`, 2600); }
    if (s.lives <= 0) out(id); else ui().refresh();
  }
  function out(id) {
    const s = score(id); if (!round || s.out !== null) return; s.lives = 0; s.out = (performance.now() - round.go) / 1000; round.kept = id === me.id ? null : round.kept;
    if (id === me.id) { ui().count('Out!', 1800); ui().tell('No lives left. Ride on and watch the others.', 4500); } else ui().tell(`${name(id)} is out!`, 2600); ui().refresh();
  }
  const playing = () => { const s = scores.get(me.id); return !round || !s?.in || s.out === null; };
  function knock() { // the last one loses a life; the host says who that is
    const alive = standing().filter((r) => r.out === null && r.done === null), last = alive.at(-1); if (alive.length < 2 || !last) return; beep(330, .25); setTimeout(() => beep(220, .4), 160);
    if (typeof last.id === 'number' && last.id !== me.id) rooms.send({ k: 'cut', id: last.id }); else { if (last.id === me.id) ui().tell('Last! That costs a life.', 2600); hurt(last.id); }
  }

  const nth = (n) => `${n}${['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? 'th'}`;
  function over() {
    if (!round) return;
    const r = round, mine = score(me.id), t = (performance.now() - r.go) / 1000, rows = standing().map((x) => { // whoever is still on the way gets the time they are heading for
      const guess = x.done === null && x.out === null && typeof x.id !== 'number' && x.s > course.START + 50 ? t + (r.to - x.s) / Math.max(7, (x.s - course.START) / t) : null; return { ...x, time: x.done ?? guess, about: guess !== null };
    });
    if (r.mode !== 'tricks') rows.sort((a, b) => (a.out !== null) - (b.out !== null) || (a.out !== null ? b.out - a.out : (a.time ?? 1e9) - (b.time ?? 1e9) || b.s - a.s));
    let teams = null;
    if (r.teams) { // a point for everybody left behind; in tricks, all their points together
      teams = rules.TEAMS.slice(0, r.teams).map((x, i) => ({ ...x, points: 0, names: [], i })); rows.forEach((x, i) => { const g = teams[x.team]; g.names.push(x.name); g.points += r.mode === 'tricks' ? x.points : x.out !== null ? 0 : rows.length - i; });
      const first = r.rules.win === 'first' && r.mode === 'race' && rows[0]?.done !== null ? rows[0].team : null; teams = teams.filter((x) => x.names.length).sort((a, b) => (b.i === first) - (a.i === first) || b.points - a.points);
    }
    const put = { mode: r.mode, run: r.run, rules: r.rules, level: r.level, ghost: r.ghost, time: mine.done, best: runs.best[r.run]?.time ?? null, record: !!r.record, teams, rows: rows.map((x) => ({ name: x.name, colour: x.colour, fit: (x.me ? me.look : riders.shown.get(x.id)?.look)?.fit ?? 0, bib: x.bib, me: x.me, team: x.team, points: x.points, trick: x.best, time: x.time, about: x.about, out: x.out, left: Math.max(0, r.to - x.s) })) };
    stop(); ui().results(put);
  }
  function rounds(now) {
    if (!round) return;
    const r = round, left = r.go - now, mine = score(me.id), judge = rooms.role !== 'guest';
    if (!r.on) {
      if (left <= 0) { if (game.flow.hold || game.flow.state === 'title') { if (left < -20000) Snow.held = false; return; } r.on = true; Snow.held = false; ui().count('Go!', 1000); beep(880, .5); return; }
      const n = Math.ceil(left / 1000); if (n <= 3 && n !== r.n) { r.n = n; ui().count(String(n)); beep(440, .14); }
      return;
    }
    survey(now); const t = -left / 1000, h = r.passed.get(me.id), rows = standing(), place = rows.findIndex((x) => x.me) + 1;
    if (place && r.place && place !== r.place && mine.done === null && mine.out === null && t > 4) { const o = place < r.place ? rows[place] : rows[place - 2]; if (o && o.out === null && now - (r.said ?? 0) > 2500) { r.said = now; ui().tell(place < r.place ? `You passed ${o.name}` : `${o.name} passed you`, 1800); } } r.place = place;
    const alive = rows.filter((x) => x.out === null && x.done === null), lone = r.lives > 0 && rows.length > 1 && alive.length <= 1 && rows.every((x) => x.done === null); // everybody else is out
    if (judge && !alive.length && mine.out !== null) r.end ||= now + 1800; if (judge && lone) r.end = Math.min(r.end || Infinity, now + 1500);
    if (r.mode === 'tricks') { if (t > TRICKS || (judge && r.end && now > r.end)) end(); return; }
    if (r.mode === 'knockout' && judge && t > r.cut) { r.cut += CUT; knock(); }
    if (r.kept && mine.done === null && now - r.last >= 125 && game.flow.state === 'ride') { r.last = now; if (!r.kept.length) r.from = now - r.go; r.kept.push(riders.pack(0)); }
    if (mine.done === null && mine.out === null && r.next < r.checks.length && h.s >= r.checks[r.next]) { // a checkpoint: against the best of the others there, or against our own best run
      const at = Math.floor(r.checks[r.next] / MARK), here = h.marks[at] ?? t, others = rows.filter((x) => !x.me && x.marks[at] !== undefined).map((x) => x.marks[at]), g = r.ghost && !r.ghost.counts ? r.passed.get('ghost')?.marks[at] : undefined;
      r.next++; beep(660, .12); setTimeout(() => beep(990, .16), 90); ui().split({ n: r.next, time: here, place, of: rows.length, gap: others.length ? here - Math.min(...others) : g !== undefined ? here - g : null });
    }
    if (mine.done === null && mine.out === null && h.s >= r.to && t > 5) {
      const { kept, from } = r, time = h.marks[Math.floor(r.to / MARK)] ?? t; r.kept = null; rooms.send({ k: 'done', t: time }); finished(me.id, time); for (const [i, f] of [523, 659, 784, 1047].entries()) setTimeout(() => beep(f, .3), i * 110);
      if (kept?.length > 10) keep({ run: r.run, name: me.name || 'You', colour: me.colour, time, start: from, frames: kept });
    }
    if (!judge) return;
    if ((r.rules.win === 'first' || r.mode === 'knockout') && r.first) r.end = Math.min(r.end || Infinity, r.first + 3000); // the first to beat it has won
    if ((r.end && now > r.end) || (rooms.role === 'host' && (present().every((id) => !score(id).in || score(id).done !== null || score(id).out !== null) || (r.first && now - r.first > LAST * 1000))) || (!rooms.role && t > 1500)) end();
  }

  // ---- boost: tricks and slipstreams fill it, Shift spends it. With a camera it goes when they tuck ----
  const boost = { full: .35, on: false, held: false, draft: false, kick: 0 };
  function push(dt, f) {
    const r = game.ride, able = game.flow.state === 'ride' && !Snow.held && !(r.down > 0) && !r.seat, camera = game.play.mode === 'body' || Snow.chair?.me.state === 'on', v = Math.hypot(r.vel.x, r.vel.z);
    const want = !Snow.real.on && (boost.held || (camera && f?.crouch > .5 && (boost.on || boost.full > .3))), was = boost.on; boost.on = able && want && boost.full > (was ? 0 : .06);
    const go = (a) => { if (!r.air && v > 1.5) { r.vel.x += r.vel.x / v * a * dt; r.vel.z += r.vel.z / v * a * dt; } };
    if (boost.on) { boost.full = Math.max(0, boost.full - dt * .36); if (v < 30) go(7.5); if (!was) whoosh(1); }
    boost.draft = false; // close behind somebody the air is thinner
    if (able && v > 7) for (const o of riders.shown.values()) if (o.id !== 'ghost' && o.body?.group.visible) { const dx = o.body.pos.x - r.pos.x, dz = o.body.pos.z - r.pos.z, d = Math.hypot(dx, dz); if (d > 2 && d < 13 && (dx * r.vel.x + dz * r.vel.z) / (d * v) > .93) { boost.draft = true; break; } }
    if (boost.draft) { boost.full = Math.min(1, boost.full + dt * .15); if (v < 27) go(Snow.real.on ? .7 : 1.3); }
    boost.kick += ((boost.on ? 1 : 0) - boost.kick) * (1 - Math.exp(-dt * (boost.on ? 7 : 3)));
  }
  let fov = 0;
  function rush() { const c = game.chase.cam; if (boost.kick > .01 && c.fov !== fov) { fov = c.fov = Math.min(110, c.fov * (1 + .17 * boost.kick)); c.updateProjectionMatrix(); } }

  // ---- tricks: what the ride itself says about a jump, put into words and points ----
  let jump = null, held = null, slide = 0;
  function trick({ spun = 0, flips = 0, way = -1, grabs = new Map(), air = 0, drop = 0, rail = 0 }) {
    const parts = [], half = Math.round(Math.abs(spun) / Math.PI); let points = 0;
    if (flips > 0) { parts.push(`${['', '', 'Double ', 'Triple '][flips] ?? `${flips}× `}${way > 0 ? 'Frontflip' : 'Backflip'}`); points += 250 * flips * (flips + 1); }
    if (half > 0) { parts.push(String(half * 180)); points += 60 * half * (half + 1); }
    for (const [g, t] of grabs) if (t > .25) { parts.push(g[0].toUpperCase() + g.slice(1)); points += 150 + 200 * Math.min(2, t); }
    if (rail > .3) { parts.push('Rail slide'); points += 200 + 150 * Math.min(4, rail); }
    if (air > 1.4 && !parts.length) parts.push('Big air');
    if (air > .8) points += 100 * air;
    if (drop > 12) { parts.push(`${Math.round(drop)} m drop`); points += 12 * drop; }
    return parts.length ? { name: parts.join(' ').slice(0, 48), points: Math.min(20000, Math.round(points * (1 + .5 * (parts.length - 1)) / 10) * 10) } : null;
  }
  function award(t) {
    const s = score(me.id); s.points += t.points; if (t.points > s.most) { s.most = t.points; s.best = t.name; } boost.full = Math.min(1, boost.full + t.points / 1600);
    ui().trick(t.name, `+${t.points.toLocaleString('en')}`); rooms.send({ k: 'trick', name: t.name, points: t.points, total: s.points }); ui().refresh();
  }
  function tricks(dt) {
    const r = game.ride;
    for (const e of r.events) {
      if (e.type === 'land') { const t = trick({ ...jump, ...e, grabs: jump?.grabs, way: jump?.way, rail: slide }); slide = 0; jump = null; if (t) held = { t, wait: .45 }; } // a moment to see whether they stay up
      else if (e.type === 'fall') { hurt(me.id); if (held) { ui().trick(held.t.name, 'wiped out'); held = null; } jump = null; slide = 0; }
    }
    if (r.air) {
      jump ??= { grabs: new Map(), way: -1 };
      if (r.grab > .6 && r.grabKind) jump.grabs.set(r.grabKind, (jump.grabs.get(r.grabKind) ?? 0) + dt);
      const w = r.flipTo || r.flipV; if (Math.abs(w) > .3) jump.way = Math.sign(w);
    } else if (r.rail) slide += dt; else if (slide && !jump) { const t = trick({ rail: slide }); slide = 0; if (t) held = { t, wait: .3 }; }
    if (held && (held.wait -= dt) <= 0 && !(r.down > 0)) { award(held.t); held = null; }
  }

  // ---- snowballs: every screen lets the same ball fly; whether it hit is for the one it was thrown at to say ----
  const balls = [], pool = []; let looks = null, thrown = -1e9, last = null, angry = 0;
  function ball(size) {
    if (!looks) {
      const skin = game.rider.group.children[0].children[0], Geo = skin.geometry.constructor, Attr = skin.geometry.index.constructor, g = new Geo(), at = [], ix = [], W = 10, H = 7;
      for (let y = 0; y <= H; y++) for (let x = 0; x <= W; x++) { const a = y / H * Math.PI, b = x / W * 2 * Math.PI; at.push(Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)); }
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * (W + 1) + x; ix.push(i, i + 1, i + W + 1, i + 1, i + W + 2, i + W + 1); }
      g.setAttribute('position', new Attr(new Float32Array(at), 3)); g.setAttribute('normal', new Attr(new Float32Array(at), 3)); g.setIndex(new Attr(new Uint16Array(ix), 1));
      looks = { g, m: game.light.material({ color: 0xf4f8fd }), Mesh: Object.getPrototypeOf(skin.constructor) };
    }
    const mesh = pool.pop() ?? Object.assign(new looks.Mesh(looks.g, looks.m), { frustumCulled: false });
    mesh.scale.setScalar(size); mesh.visible = true; if (!mesh.parent) game.parts.scene.add(mesh);
    return mesh;
  }
  function fly(from, p, v, size = .085, life = 4) { if (balls.length < 90) balls.push({ from, p: new V3(...p), v: new V3(...v), life, mesh: ball(size), bit: from === null }); }
  function burst(p, v) { for (let i = 0; i < 9; i++) fly(null, [p.x, p.y, p.z], [v.x * .15 + (Math.random() - .5) * 4, Math.random() * 3 + v.y * .1, v.z * .15 + (Math.random() - .5) * 4], .02 + Math.random() * .03, .7); }
  function flight(dt) {
    const mine = game.ride.pos;
    for (let i = balls.length - 1; i >= 0; i--) {
      const b = balls[i], x = b.p.x, y = b.p.y, z = b.p.z;
      b.p.addScaledVector(b.v, dt); b.p.y -= G * dt * dt / 2; b.v.y -= G * dt; b.life -= dt;
      let end = b.life <= 0 || b.p.y < game.terrain.height(b.p.x, b.p.z);
      if (!b.bit) {
        const near = (c, was, r) => { // the nearest it came on its way since the last picture, both of us moving
          const ax = x - was.x, ay = y - was.y - .95, az = z - was.z, dx = b.p.x - c.x - ax, dy = b.p.y - c.y - .95 - ay, dz = b.p.z - c.z - az, n = dx * dx + dy * dy + dz * dz, k = n ? fit(-(ax * dx + ay * dy + az * dz) / n, 0, 1) : 0;
          return Math.hypot(ax + dx * k, (ay + dy * k) * .7, az + dz * k) < r;
        };
        if (b.from !== me.id && game.flow.state === 'ride' && near(mine, last, .7)) {
          end = true; if (typeof b.from === 'number') rooms.send({ k: 'hit', by: b.from }); struck(me.id, b.from); ui().splat();
          if (!game.ride.air && !(game.ride.down > 0)) game.ride.shake(.12, 'snowball'); // a wobble, never a fall
        } else for (const r of riders.shown.values()) if (r.id !== b.from && r.id !== 'ghost' && r.body?.group.visible && near(r.body.pos, r.body.pos, .75)) { end = true; const v = round?.rivals.find((o) => o.id === r.id); if (v) { v.hit(); struck(r.id, b.from); } break; }
      }
      if (end) { if (!b.bit) { burst(b.p, b.v); puff(b.p); } b.mesh.visible = false; pool.push(b.mesh); balls.splice(balls.indexOf(b), 1); continue; }
      b.mesh.position.copy(b.p); b.mesh.updateMatrixWorld(true);
    }
    last.copy(mine);
  }
  const lob = (p, d, far, v, speed = 24) => { const t = Math.max(.15, far / speed); return [0, 1, 2].map((i) => v[i] + d[i] / t + (i === 1 ? G * t / 2 : 0)); };
  function toss() {
    const now = performance.now(), r = game?.ride;
    if (!r || now - thrown < 700 || game.flow.state !== 'ride' || r.down > 0 || Snow.held || !playing()) return false;
    if (rooms.inside && rules.now.balls === 'off') { ui().tell('Snowballs are switched off.', 1800); return false; }
    thrown = now;
    const e = game.chase.cam.matrixWorld.elements, look = [-e[8], -e[9], -e[10]], p = [r.pos.x, r.pos.y + 1.45, r.pos.z];
    let best = null;
    for (const o of riders.shown.values()) { // at whoever we are looking at, and where they will be
      if (o.id === 'ghost' || !o.body?.group.visible) continue;
      const d = [o.body.pos.x - p[0], o.body.pos.y + 1 - p[1], o.body.pos.z - p[2]], far = Math.hypot(...d), ahead = (d[0] * look[0] + d[1] * look[1] + d[2] * look[2]) / far;
      if (far < 60 && (ahead > .5 || far < 8) && (!best || far < best.far)) best = { d, far, v: o.body.vel };
    }
    const flat = Math.hypot(look[0], look[2]) || 1, v = best ? lob(p, best.d, best.far, [best.v.x, best.v.y, best.v.z]) : [r.vel.x + look[0] / flat * 18, r.vel.y + 4, r.vel.z + look[2] / flat * 18];
    const short = (a) => a.map((x) => Math.round(x * 100) / 100);
    fly(me.id, p, v); rooms.send({ k: 'ball', p: short(p), v: short(v) }); whoosh(0);
    return true;
  }
  function tease(now) { // the computer's riders throw, too
    if (!round?.on || !round.rivals.length || now < angry || score(me.id).done !== null || round.rules.balls === 'off') return;
    angry = now + 3500 + Math.random() * 5000; const near = round.rivals.map((r) => ({ r, d: r.ride.pos.distanceTo(game.ride.pos) })).filter((x) => x.d > 3 && x.d < 24).sort((a, b) => a.d - b.d)[0]; if (!near || (now - round.go) / 1000 < 8) return;
    const p = near.r.ride.pos, m = game.ride.pos, v = game.ride.vel, wild = () => (Math.random() - .5) * near.d * .16; fly(near.r.id, [p.x, p.y + 1.45, p.z], lob(null, [m.x - p.x + wild(), m.y - p.y - .5 + wild() * .4, m.z - p.z + wild()], near.d, [v.x, v.y, v.z], 20));
  }
  function struck(whom, by) { score(by).hits++; if (by === me.id) { ui().tell(`You hit ${name(whom)}!`, 1800); award({ name: 'Snowball hit', points: 100 }); } else if (whom === me.id || rooms.role) ui().tell(`${name(by)} hit ${whom === me.id ? 'you' : name(whom)}!`, 1800); }

  // ---- small things ----
  function react(i) { if (!rooms.role || !EMOJI[i] || performance.now() - (react.last ?? -1e9) < 400) return; react.last = performance.now(); rooms.send({ k: 'emoji', i }); ui().emoji(me.id, EMOJI[i]); }
  function hop() { // to where a friend was a moment ago: somebody has just ridden there, so nothing stands in the way
    if (!game || game.flow.state !== 'ride') return;
    if (round) { ui().tell('No jumping ahead during a race.'); return; }
    const here = game.ride.pos, able = [...riders.shown.values()].filter((r) => typeof r.id === 'number' && r.body && r.track.snaps?.length && !(r.flags & 14)).map((r) => ({ r, d: r.body.pos.distanceTo(here), ahead: r.body.pos.z < here.z }));
    const to = able.sort((a, b) => b.ahead - a.ahead || a.d - b.d)[0];
    if (!to) { ui().tell(rooms.riders.size ? 'Nobody to join just now: they’re in the air or on a lift. Try again.' : 'There’s nobody else here yet.'); return; }
    const { pos, vel } = to.r.body, v = Math.hypot(vel.x, vel.z), dx = v > 1 ? vel.x / v : 0, dz = v > 1 ? vel.z / v : -1, go = Math.min(v, 14);
    game.ride.reset(pos.x - dx * 3, pos.z - dz * 3, Math.atan2(dx, -dz)); game.ride.vel.set(dx * go, Math.min(0, vel.y), dz * go); game.chase.cut();
    ui().tell(`You’re with ${to.r.name}.`, 2500);
  }

  // ---- sounds ----
  let sound = null;
  const audio = () => { if (!game || game.audio.muted) return null; try { sound ??= new AudioContext(); if (sound.state === 'suspended') sound.resume().catch(() => {}); } catch { return null; } return sound; };
  function beep(f, s) { const c = audio(); if (!c) return; const o = c.createOscillator(), g = c.createGain(), t = c.currentTime; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.2, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + s); o.connect(g).connect(c.destination); o.start(t); o.stop(t + s); }
  function hiss(from, to, loud, s) {
    const c = audio(); if (!c) return;
    const n = c.createBuffer(1, c.sampleRate * s | 0, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const b = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime; b.buffer = n; f.type = 'bandpass'; f.Q.value = .7;
    f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + s); g.gain.setValueAtTime(loud, t); g.gain.exponentialRampToValueAtTime(.0001, t + s); b.connect(f).connect(g).connect(c.destination); b.start(t);
  }
  const whoosh = (big) => (big ? hiss(260, 2400, .2, .7) : hiss(500, 1600, .12, .22)), puff = (p) => { const far = p.distanceTo(game.ride.pos); if (far < 40) hiss(1500, 380, .5 / (1 + far / 5), .18); };

  // ---- runs that are kept: the best of each course, and files to send to a friend. They need no network at all ----
  const MAGIC = 'SNOWRUN2';
  async function bundle(run) {
    const head = new TextEncoder().encode(`${MAGIC}${JSON.stringify({ run: run.run, name: run.name, colour: run.colour, time: run.time, start: run.start, size: run.frames[0].byteLength })}\n`);
    return new Response(new Blob([head, ...run.frames]).stream().pipeThrough(new CompressionStream('gzip'))).blob();
  }
  async function unbundle(blob) {
    const wrong = () => new Error('That file isn’t a Snowbody run.');
    if (blob.size > 3e7) throw wrong();
    let b;
    try {
      const parts = [], reader = blob.stream().pipeThrough(new DecompressionStream('gzip')).getReader(); let n = 0;
      for (;;) { const { value, done } = await reader.read(); if (done) break; parts.push(value); if ((n += value.length) > 6e7) throw wrong(); }
      b = new Uint8Array(await new Blob(parts).arrayBuffer());
    } catch { throw wrong(); }
    const cut = b.subarray(0, 400).indexOf(10); let h;
    try { const text = new TextDecoder().decode(b.subarray(0, cut)); if (!text.startsWith(MAGIC)) throw 0; h = JSON.parse(text.slice(MAGIC.length)); } catch { throw wrong(); }
    const n = (b.length - cut - 1) / h.size;
    if (!Object.hasOwn(course.RUNS, h.run) || !number(h.time, 5, 3600) || !number(h.start, 0, 60000) || (game && h.size !== riders.size) || !Number.isInteger(n) || n < 10 || n > 40000) throw wrong();
    return { run: h.run, name: rooms.clean(h.name), colour: Number.isInteger(h.colour) && riders.COLOURS[h.colour] ? h.colour : 0, time: h.time, start: h.start, frames: Array.from({ length: n }, (_, i) => b.slice(cut + 1 + i * h.size, cut + 1 + (i + 1) * h.size).buffer) };
  }
  function trace(run, t) { // where they were at that time
    run.snaps ??= run.frames.map((f) => riders.unpack(new DataView(f))).filter(Boolean);
    const s = run.snaps; if (!s.length) return null;
    const at = s[0].t - run.start + Math.max(0, t) * 1000; let i = run.i ?? 0; if (!s[i] || s[i].t > at) i = 0; while (i < s.length - 2 && s[i + 1].t <= at) i++; run.i = i;
    const a = s[i], b = s[i + 1] ?? a; return { a, b, k: b === a ? 0 : fit((at - a.t) / (b.t - a.t), 0, 1) };
  }
  const base = () => new Promise((ok, no) => { const r = indexedDB.open('snowbody', 1); r.onupgradeneeded = () => r.result.createObjectStore('runs'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const runs = { best: {}, last: null };
  for (const k of Object.keys(course.RUNS)) base().then((d) => new Promise((ok) => { const r = d.transaction('runs').objectStore('runs').get(k); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); }))
    .then(async (b) => { if (b) { const r = await unbundle(b); runs.best[k] ??= r; ui()?.refresh(); } }).catch(() => { /* a page opened from disk may have no storage */ });
  async function keep(run) {
    runs.last = run; const was = runs.best[run.run]; if (was && run.time >= was.time) return;
    runs.best[run.run] = run; if (round) round.record = !!was; ui().refresh();
    try { const b = await bundle(run), d = await base(); d.transaction('runs', 'readwrite').objectStore('runs').put(b, run.run); } catch { /* it still counts until the page is closed */ }
  }

  // ---- from the others ----
  rooms.on('came', (r) => { riders.add({ ...r, bib: r.id + 1, look: Snow.people.clean(r.look) }); scores.delete(r.id); });
  rooms.on('gone', (r, say) => { riders.remove(r.id); scores.delete(r.id); round?.passed.delete(r.id); if (say) ui()?.tell(`${r.name} has left.`); });
  rooms.on('moves', (id, v) => { const r = riders.shown.get(id), s = r && game && riders.unpack(v); if (s) r.track.add(s, performance.now()); });
  rooms.on('in', () => { stop(); early = null; scores.clear(); });
  rooms.on('ended', () => { stop(); early = null; scores.clear(); });
  rooms.on('message', (m, from) => {
    if (m.k === 'go' && from === 0) begin({ count: fit((rooms.here(m.at) ?? performance.now() + COUNT) - performance.now(), 600, COUNT + 400), rules: m.rules });
    else if (m.k === 'over' && from === 0) over();
    else if (m.k === 'cut' && from === 0) { if (m.id === me.id && round) { ui().tell('Last! That costs a life.', 2600); hurt(me.id); } }
    else if (m.k === 'life' && round && Number.isInteger(m.n)) { const s = score(from); if (s.in && s.out === null) { s.lives = fit(m.n, 0, 10); if (!s.lives) out(from); else ui().refresh(); } }
    else if (m.k === 'done' && number(m.t, 5, 3600)) finished(from, m.t);
    else if (m.k === 'emoji' && EMOJI[m.i]) ui().emoji(from, EMOJI[m.i]);
    else if (m.k === 'trick' && typeof m.name === 'string' && number(m.points, 0, 20000) && number(m.total, 0, 1e7)) {
      const s = score(from), t = m.name.replace(/[^\w ×]/g, '').slice(0, 48); s.points = m.total; if (m.points > s.most) { s.most = m.points; s.best = t; }
      if (m.points >= 400) ui().tell(`${name(from)}: ${t}, +${m.points.toLocaleString('en')}`, 3000); ui().refresh();
    } else if (m.k === 'ball' && game && [m.p, m.v].every((a) => Array.isArray(a) && a.length === 3 && a.every((x) => number(x, -2e4, 2e4))) && Math.hypot(...m.v) < 120) fly(from, m.p, m.v);
    else if (m.k === 'hit' && Number.isInteger(m.by) && m.by !== from && (m.by === me.id || rooms.riders.has(m.by))) struck(from, m.by);
  });

  // ---- every step, and every picture ----
  function step(dt, f) {
    if (!game) return;
    tricks(dt); push(dt, f);
    if (round?.on) { const mine = round.passed.get(me.id)?.s ?? 0; for (const r of round.rivals) { r.step(dt, r.s - mine); const lies = r.ride.down > 0; if (lies && !r.lay) hurt(r.id); r.lay = lies; } tease(performance.now()); }
  }
  let sent = 0, before = 0;
  function frame() {
    if (!game) return;
    const now = performance.now(), dt = Math.min(.1, (now - before) / 1000); before = now; last ??= game.ride.pos.clone();
    rush(); rounds(now); riders.frame(now); if (balls.length) flight(dt); else last.copy(game.ride.pos);
    if (rooms.inside && rooms.riders.size && now - sent > 66) { sent = now; rooms.move(riders.pack(me.id)); }
    Snow.music?.frame(now, dt);
  }
  Snow.play = { EMOJI, waits, audio, beep, scores, score, ready, frame, step, trick, begin, start, end, stop, over, toss, react, hop, bundle, unbundle, trace, runs, standing, hurt, playing, CUT, nth, clock, balls, boost, fly,
    leave() { stop(); early = null; scores.clear(); }, get boosting() { return boost.on; }, get round() { return round; }, get limit() { return TRICKS; } };
})();
