// Riding as it is: stops, held turns, caught edges, and what new snow does to all that. Nothing is drawn; the ride is stepped by hand, so it is the same every time.
const { launch, open, ok, done, fail } = require('./mountain.cjs');
(async () => {
  const b = await launch(), p = await open(b, { blind: true });
  await p.evaluate(() => { // a wide, even slope, and a rider with keys we hold
    window.go = (style, snow, speed, plan, most = 14) => {
      const g = Snow.game, r = g.ride, q = Snow.course.spot(1010), h = Math.atan2(q.dx, -q.dz), f = { steer: 0, live: 0, lay: -1, own: -1, crouch: 0, pop: 0, brake: 0, spin: 0, half: 0, flip: 0, grab: 0, hand: 0, calm: 0, wild: 0, small: 0, romp: 0, fresh: 0, gentle: 0, yes: false, back: false };
      Snow.real.me.style = style; Object.assign(Snow.weather.me, { want: snow, now: snow, lies: snow });
      Snow.held = false; g.ride.place(q.x, q.z, h, speed); let t = 0, fell = false, top = 0; const x = r.pos.x, z = r.pos.z, log = [];
      while (t < most) {
        const k = plan(t, r) ?? {}; f.steer += ((k.steer ?? 0) - f.steer) * (1 - Math.exp(-22 / 120)); f.brake = k.brake ?? 0; f.crouch = k.crouch ?? 0;
        r.events.length = 0; Snow.real.steer(f, 'keys'); r.step(1 / 120, f); Snow.real.after(1 / 120); t += 1 / 120; top = Math.max(top, r.speed);
        fell ||= r.down > 0; log.push(r.speed); if (fell || k.end) break; if (r.speed < .5 && t > 1 && !k.stay) break;
      }
      Snow.held = true; return { t, far: Math.hypot(r.pos.x - x, r.pos.z - z), v: r.speed, fell, edge: r.edge, top, log, off: Math.abs(((Math.atan2(Math.sin(r.heading - r.fallLine), Math.cos(r.heading - r.fallLine))) * 57.3)) };
    };
    Snow.game.parts.ui.keysBtn.onclick(); Snow.held = true; // between two runs the game's own steps stand still, and during one it has no turn
  });
  const run = (...a) => p.evaluate(([style, snow, v, plan, most]) => window.go(style, snow, v, eval(plan), most), a);
  const left = '(t)=>({brake:1,steer:-.6})', right = '(t)=>({brake:1,steer:.6})';
  const heel = await run('real', 0, 13, left), toe = await run('real', 0, 13, right), wet = await run('real', 1, 13, left);
  ok(heel.v < .6 && !heel.fell && heel.edge < 0, `a stop on the heel edge from 47 km/h: ${heel.far.toFixed(1)} m, ${heel.t.toFixed(1)} s`);
  ok(toe.v < .6 && !toe.fell && toe.edge > 0, `a stop on the toe edge: ${toe.far.toFixed(1)} m, ${toe.t.toFixed(1)} s`);
  ok(wet.v < .6 && wet.far > heel.far * 1.35, `on new snow it takes longer: ${wet.far.toFixed(1)} m`);
  const held = await run('real', 0, 9, '(t)=>({steer:.75,stay:t<12})', 12), helped = await run('arcade', 0, 9, '(t)=>({steer:.75,stay:t<12})', 12);
  ok(held.v < .6 && !held.fell, `a turn that is held ends in a stop, without the brake (${held.v.toFixed(1)} m/s after 12 s, board ${held.off.toFixed(0)}° off the fall line)`);
  ok(helped.v > 2, `with the helping hand it goes on down (${helped.v.toFixed(1)} m/s)`);
  const on = await run('real', 0, 9, '(t)=>t<9?{steer:.75,stay:true}:{stay:true}', 16); ok(on.v > 2 && !on.fell, `and let go, it runs again (${on.v.toFixed(1)} m/s)`);
  const quick = await run('real', 0, 15, '(t)=>({steer:Math.sin(t*3.6)>0?.8:-.8,stay:true})', 9); ok(!quick.fell, 'quick turns from edge to edge throw nobody');
  const caught = await run('real', 0, 15, '(t)=>t<.55?{brake:1,steer:-.7}:{steer:.9}', 5), saved = await run('arcade', 0, 15, '(t)=>t<.55?{brake:1,steer:-.7}:{steer:.9}', 5);
  ok(caught.fell, 'from a side-slip on to the wrong edge: a fall'); ok(!saved.fell, 'not with the helping hand');
  const dry = await run('real', 0, 6, '()=>({stay:true})', 7), slick = await run('real', 1, 6, '()=>({stay:true})', 7); ok(slick.v > dry.v, `new snow is faster under a flat board (${dry.v.toFixed(1)} and ${slick.v.toFixed(1)} m/s)`);
  ok(!p.errs.length, 'no errors'); await done(b);
})().catch(fail);
