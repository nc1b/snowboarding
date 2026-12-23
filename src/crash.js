// Riders are solid. Who runs into somebody goes down, and so does the other one: both with the weight and the speed they had. A brush at walking pace only pushes.
// Everybody works out their own fall. In a room, whoever sees the crash tells the other; the computer's riders fall here.
(() => {
  const Snow = window.Snow ??= {}, { rooms, riders } = Snow, { me } = rooms, ui = () => Snow.ui, { hypot, max, min } = Math;
  const REACH = .92, HARD = 3.4, SAFE = 2.5, WAKE = 1.2; // metres between two middles; metres a second; seconds nobody is hit again after getting up; and after a start
  let game = null, clear = 0, wasDown = false, due = null; const met = new Map(); // with whom, and when

  const now = () => performance.now() / 1000;
  const name = (id) => riders.shown.get(id)?.name ?? 'Somebody';
  function others() { // everybody who could be run into: where they are, how fast, and whether they are lying there
    const list = [], round = Snow.play.round;
    for (const r of riders.shown.values()) {
      if (round && Snow.play.score(r.id).out !== null) continue; // who is out is only a spectator
      if (r.id === 'ghost' || !r.body?.there) continue;
      const rival = round?.rivals.find((x) => x.id === r.id); if (rival) list.push({ id: r.id, rival, p: rival.ride.pos, v: rival.ride.vel, lies: rival.ride.down > 0, safe: rival.safe > 0 });
      else if (!(r.flags & 8)) list.push({ id: r.id, p: r.body.pos, v: r.body.vel, lies: !!(r.flags & 4), safe: false }); // not on the lift
    }
    return list;
  }
  function touch(a, b, reach = REACH) { // from b to a: how close, which way, how fast they close in
    const dx = a.p.x - b.p.x, dz = a.p.z - b.p.z, d = hypot(dx, dz); if (d > reach || Math.abs(a.p.y - b.p.y) > (b.lies || a.lies ? .7 : 1.45)) return null;
    const n = d > .05 ? [dx / d, dz / d] : [1, 0], vx = a.v.x - b.v.x, vz = a.v.z - b.v.z; return { d, n, closing: -(vx * n[0] + vz * n[1]), fast: hypot(vx, vz) };
  }
  function trade(v, n, closing) { const j = closing * .62; v.x += n[0] * j; v.z += n[1] * j; v.y += min(1.6, closing * .12); } // equal weights, and not much of a bounce
  function kick(ride, n, hard) { // the blow lands on shoulders and head, the board stays behind: that is what turns people over
    const b = ride.falling.doll.body, k = min(4.5, hard * .32); for (const [i, w] of [[1, 1], [2, 1.25], [12, .7], [3, 1], [4, 1], [11, -.55]]) { b[i].v.x += n[0] * k * w; b[i].v.z += n[1] * k * w; }
    const spin = (Math.random() < .5 ? -1 : 1) * min(5, hard * .4); for (const i of [0, 1, 12]) b[i].w.y += spin;
  }
  const down = (ride, at, n, fast) => { Object.getPrototypeOf(ride).fall.call(ride, max(6.6, fast), 'person', { x: at.x, z: at.z, r: .3, kind: 'person' }, n[0], n[1]); if (ride.down > 0) kick(ride, n, fast); return ride.down > 0; };

  function fall(at, n, closing, fast, words) { // us; before the ride's next step, so that the game sees and hears it as any other fall
    due = { at: { x: at.x, z: at.z }, n, closing, fast, words };
  }
  function before() {
    if (!due) return; const d = due, r = game.ride; due = null; if (r.down > 0 || r.seat || game.flow.state !== 'ride') return;
    trade(r.vel, d.n, d.closing); if (r.air) r.air = false; if (down(r, d.at, d.n, d.fast)) { Snow.play.boost.held = false; ui().tell(d.words, 2600); }
  }

  function step(dt) {
    const r = game.ride, t = now(), riding = game.flow.state === 'ride' && !r.seat && !Snow.held && !(Snow.rules.now.crash === 'off' && (rooms.inside || Snow.play.round)) && Snow.play.playing();
    if (r.down > 0) wasDown = true; else if (wasDown) { wasDown = false; clear = t + SAFE; }
    if (Snow.held || game.flow.state !== 'ride') clear = max(clear, t + WAKE);
    const list = others(), mine = { p: r.pos, v: r.vel, lies: r.down > 0 };
    if (riding && !mine.lies && t > clear && !due) for (const o of list) {
      if (o.safe || t - (met.get(o.id) ?? -9) < 1) continue; const c = touch(mine, o, o.lies ? .75 : REACH); if (!c) continue;
      if (c.closing > HARD || (c.fast > 6 && c.closing > 1.2)) {
        met.set(o.id, t); const theirs = hypot(o.v.x, o.v.z) > r.speed; fall(o.p, c.n, c.closing, c.fast, o.lies ? `You went over ${name(o.id)}!` : theirs ? `${name(o.id)} ran into you!` : `You ran into ${name(o.id)}!`);
        if (o.rival) o.rival.crash(r.pos, [-c.n[0], -c.n[1]], c.closing, c.fast); else rooms.send({ k: 'crash', at: o.id, v: [r.vel.x, r.vel.y, r.vel.z].map((x) => Math.round(x * 100) / 100) });
      } else if (!o.lies) { // side by side: shoulders push
        const push = (REACH - c.d) * .5; r.pos.x += c.n[0] * push; r.pos.z += c.n[1] * push; if (c.closing > 0) { r.vel.x += c.n[0] * c.closing * .6; r.vel.z += c.n[1] * c.closing * .6; if (c.closing > 1) { met.set(o.id, t - .5); r.shake(.15, 'person'); } }
        if (o.rival) { o.rival.ride.pos.x -= c.n[0] * push; o.rival.ride.pos.z -= c.n[1] * push; }
      }
    }
    const rivals = list.filter((o) => o.rival); // and the computer's riders with each other
    for (let i = 0; i < rivals.length; i++) for (let j = i + 1; j < rivals.length; j++) {
      const a = rivals[i], b = rivals[j]; if (a.safe || b.safe || (a.lies && b.lies)) continue; const c = touch(a, b, a.lies || b.lies ? .7 : REACH); if (!c) continue;
      if (c.closing > HARD + 1.2 && !a.lies && !b.lies) { a.rival.crash(b.p, c.n, c.closing, c.fast); b.rival.crash(a.p, [-c.n[0], -c.n[1]], c.closing, c.fast); }
      else { const push = (REACH - c.d) * .5; for (const [o, s] of [[a, 1], [b, -1]]) if (!o.lies) { o.p.x += s * c.n[0] * push; o.p.z += s * c.n[1] * push; if (c.closing > 0) { o.v.x += s * c.n[0] * c.closing * .5; o.v.z += s * c.n[1] * c.closing * .5; } } }
    }
  }

  const number = (x) => typeof x === 'number' && Math.abs(x) < 80;
  rooms.on('message', (m, from) => { // they saw it first
    if (m.k !== 'crash' || m.at !== me.id || !Array.isArray(m.v) || m.v.length !== 3 || !m.v.every(number) || !game) return;
    const o = riders.shown.get(from), r = game.ride, t = now(); if (!o?.body || r.down > 0 || t < clear || game.flow.state !== 'ride' || Snow.held || t - (met.get(from) ?? -9) < 1) return;
    const dx = r.pos.x - o.body.pos.x, dz = r.pos.z - o.body.pos.z, d = hypot(dx, dz); if (d > 14) return; met.set(from, t); // by now both have moved on a little
    const vx = r.vel.x - m.v[0], vz = r.vel.z - m.v[2], fast = hypot(vx, vz), n = fast > 1 ? [-vx / fast, -vz / fast] : [dx / (d || 1), dz / (d || 1)];
    fall({ x: r.pos.x - n[0] * .8, z: r.pos.z - n[1] * .8 }, n, min(fast, 16), max(fast, HARD), hypot(m.v[0], m.v[2]) > r.speed ? `${name(from)} ran into you!` : `You and ${name(from)} ran into each other!`);
  });
  rooms.on('gone', (r) => met.delete(r.id));
  Snow.crash = { ready(g) { game = g; }, before, step, down, trade, kick, SAFE, get clear() { return clear - now(); }, set clear(s) { clear = now() + s; } };
})();
