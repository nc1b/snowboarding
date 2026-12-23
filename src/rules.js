// What is played, by which rules, and who may say so. In a room that is the leader: whoever opened it, or somebody the lead was given to, or who knows a leader code.
// The host's computer keeps the rules and checks who is asking; everybody else only hears what holds.
(() => {
  const Snow = window.Snow ??= {}, { rooms } = Snow, { me } = rooms, ui = () => Snow.ui;
  const TEAMS = [['Red', 8], ['Blue', 1], ['Green', 2], ['Yellow', 4]].map(([name, colour]) => ({ name, colour })); // and the jacket they wear
  const CHOICES = { // every rule there is, and what can be chosen
    mode: { race: 'Race', knockout: 'Knockout', tricks: 'Tricks' }, run: { sprint: 'Sprint', full: 'Whole mountain', own: 'Your own' }, lives: { 0: 'Endless', 1: '1', 3: '3', 5: '5', 10: '10' }, teams: { 0: 'None', 2: '2', 3: '3', 4: '4' },
    win: { first: 'First one down', all: 'Everybody down' }, style: { real: 'Real', arcade: 'Arcade' }, sky: { changing: 'Changing', clear: 'Clear', snow: 'Snowing' }, crash: { on: 'On', off: 'Off' }, balls: { on: 'On', off: 'Off' },
  };
  const ABOUT = { mode: { race: 'The first to beat the course wins.', knockout: 'Every 20 seconds the last one loses a life. The last one left wins.', tricks: 'Two minutes. Jumps, spins and grabs score points.' }, lives: { 0: 'Fall as often as you like.', 1: 'One fall and you are out.' }, win: { first: 'The race is over when somebody is at the finish.', all: 'Everybody can ride to the finish.' } };
  const SHORT = 400, LONG = 6300;
  const own = { mode: 'race', run: 'sprint', long: 2500, lives: '0', teams: '0', win: 'first', style: 'real', sky: 'changing', crash: 'on', balls: 'on' }; // as we like them; and what holds in the room we are in:
  let held = null, picks = {}, leader = 0, master = false, pin = null;

  const now = () => held ?? own, leads = () => (rooms.inside ? leader === me.id : true), number = (x, a, b) => typeof x === 'number' && x >= a && x <= b;
  function clean(r, from = now()) { // whatever comes in, something that can be played comes out
    const out = { ...from }; if (!r || typeof r !== 'object') return out;
    for (const [k, list] of Object.entries(CHOICES)) { const v = r[k] === undefined ? undefined : String(r[k]); if (v !== undefined && Object.hasOwn(list, v)) out[k] = v; }
    if (number(r.long, SHORT, LONG)) out.long = Math.round(r.long / 50) * 50; return out;
  }
  const everybody = () => [me.id, ...rooms.riders.keys()].sort((a, b) => a - b);
  function team(id) { const n = +now().teams; if (!n || typeof id !== 'number') return null; return picks[id] < n ? picks[id] : everybody().indexOf(id) % n; } // who hasn't been put anywhere fills up
  function say() { if (rooms.role === 'host') rooms.send({ k: 'rules', rules: now(), picks, leader }); Snow.weather.choose(now().sky); ui()?.refresh(); }

  // ---- what the leader does ----
  function ask(what, more = {}) { if (!leads()) return; if (rooms.role === 'guest') rooms.send({ k: 'lead', what, ...more }); else act(what, more); }
  function act(what, m) { // only ever on the host's computer, or when we are alone
    if (what === 'set') { if (rooms.inside) held = clean(m.rules); else Object.assign(own, clean(m.rules)); say(); }
    else if (what === 'team' && Number.isInteger(m.id) && +now().teams) { picks = { ...picks, [m.id]: (team(m.id) + 1) % +now().teams }; say(); }
    else if (what === 'mix') { const all = everybody().sort(() => Math.random() - .5); picks = Object.fromEntries(all.map((id, i) => [id, i % (+now().teams || 1)])); say(); }
    else if (what === 'go') { if (!Snow.play.round) Snow.play.start(); }
    else if (what === 'over') { if (Snow.play.round) Snow.play.end(); }
    else if (what === 'kick' && Number.isInteger(m.id)) { if (m.id !== me.id) rooms.kick(m.id); }
    else if (what === 'lock') { rooms.lock(!rooms.locked); say(); }
    else if (what === 'give' && (m.id === 0 || rooms.riders.has(m.id))) give(m.id, false);
  }
  function give(id, sure) { leader = id; master = sure; say(); announce(); }
  function announce() { ui()?.tell(leader === me.id ? 'You lead the room now.' : `${leader === 0 && rooms.role !== 'host' ? rooms.riders.get(0)?.name ?? 'The host' : rooms.riders.get(leader)?.name ?? 'Somebody'} leads the room now.`, 4000); }

  // ---- leader codes: the room's own, four digits that the host can pass on; and one for whoever runs this game, of which only a slow hash is in here ----
  const MASTER = window.Snow.leader ?? null; // { salt, hash, rounds }, put in by build.py
  async function opens(code) {
    if (!MASTER || !crypto.subtle || typeof code !== 'string' || code.length > 80) return false;
    const raw = new TextEncoder(), key = await crypto.subtle.importKey('raw', raw.encode(code.trim().toLowerCase()), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: raw.encode(MASTER.salt), iterations: MASTER.rounds }, key, 256); return [...new Uint8Array(bits)].map((x) => x.toString(16).padStart(2, '0')).join('') === MASTER.hash;
  }
  const tries = new Map(); let waiting = false;
  async function knock(code, id) { // somebody types a leader code: checked here, by the host
    const n = tries.get(id) ?? { n: 0, t: 0 }, t = performance.now(); if (t - n.t > 60000) n.n = 0; n.t = t; tries.set(id, n); if (++n.n > 5 || waiting) return false;
    const c = String(code ?? '').trim(); if (pin && c === pin && !master) { give(id, false); return true; }
    waiting = true; try { if (await opens(c)) { if (rooms.role === 'host' && (id === me.id || rooms.riders.has(id))) { give(id, true); return true; } } } finally { waiting = false; } return false;
  }
  async function unlock(code) { if (rooms.role === 'guest') { rooms.send({ k: 'key', code: String(code).slice(0, 80) }); return; } if (!await knock(code, me.id)) ui().tell('That is not a leader code.'); }

  rooms.on('message', (m, from) => {
    if (rooms.role === 'host') {
      if (m.k === 'lead' && from === leader && from !== 0) act(m.what, m);
      else if (m.k === 'key') knock(m.code, from).then((yes) => { if (!yes) rooms.send({ k: 'nokey', id: from }); });
    } else if (from === 0) {
      if (m.k === 'rules') { held = clean(m.rules, own); picks = {}; for (const [id, t] of Object.entries(m.picks ?? {}).slice(0, 12)) if (number(t, 0, 3)) picks[id] = t; const was = leader; leader = Number.isInteger(m.leader) ? m.leader : 0; if (was !== leader && rooms.inside) announce(); ui()?.refresh(); }
      else if (m.k === 'nokey' && m.id === me.id) ui().tell('That is not a leader code.');
    }
  });
  rooms.on('came', () => { if (rooms.role === 'host') say(); });
  rooms.on('gone', (r) => { delete picks[r.id]; tries.delete(r.id); if (rooms.role === 'host' && r.id === leader) { leader = 0; master = false; say(); } });
  const alone = () => { held = null; picks = {}; leader = 0; master = false; pin = null; tries.clear(); };
  let was = false; rooms.on('change', () => { if (rooms.role === 'host' && !was) { was = true; held = { ...own }; leader = 0; pin = String(1000 + crypto.getRandomValues(new Uint32Array(1))[0] % 9000); } else if (!rooms.role) { was = false; alone(); } });
  Snow.rules = { TEAMS, CHOICES, ABOUT, SHORT, LONG, own, clean, team, ask, unlock, everybody, get now() { return now(); }, get leads() { return leads(); }, get leader() { return leader; }, get pin() { return rooms.role === 'host' && !master ? pin : null; }, get picks() { return picks; } };
})();
