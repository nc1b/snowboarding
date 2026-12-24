// Who is in the room, and how their computers reach each other. Nothing in here knows about the game or the page.
//
// A room is six digits. They are looked up through PeerJS's free public service, which introduces the two computers to each other;
// from then on they talk directly (WebRTC). Every guest is connected to the host, who passes things on to everybody else.
(() => {
  const Snow = window.Snow ??= {};
  const MOST = 10, VERSION = 2, HEAD = 24, ROOM = 'snowbody-room-', EDITION = Snow.edition?.version ?? 0;
  const ICE = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' },
    { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478'], username: 'peerjs', credential: 'peerjsp' }] }; // PeerJS's own defaults
  const PASSED = new Set(['done', 'trick', 'ball', 'hit', 'emoji', 'crash', 'life', 'look']), ASKED = new Set(['lead', 'key']), SAID = new Set(['go', 'over', 'sky', 'rules', 'cut', 'nokey']); // what they may ask the host; what only the host says // what guests may tell everybody

  const me = { id: 0, name: '', colour: 0, wears: [], at: null }, riders = new Map(); // everybody else: id -> { id, name, colour, look }; look, wears: a few small numbers, whatever they mean
  let clock = null; // how far the host's clock is ahead of ours, and how long that answer took
  let role = null, code = null, locked = false, links = [], peer = null, joining = null, inside = false, visit = 0; // visit: anything still on its way from an earlier one is dropped

  const ears = new Map();
  const on = (type, f) => { if (!ears.has(type)) ears.set(type, []); ears.get(type).push(f); };
  const tell = (type, ...a) => { for (const f of ears.get(type) ?? []) f(...a); };
  const clean = (s) => String(s ?? '').replace(/[\u0000-\u001f\u007f<>&"]/g, '').trim().slice(0, 14) || 'Rider';
  const few = (a) => (Array.isArray(a) ? a.slice(0, 8).map((x) => (Number.isInteger(x) && x >= 0 && x < 64 ? x : 0)) : []);
  const dice = (n) => [...crypto.getRandomValues(new Uint32Array(n))].map((x) => x % 10).join('');
  const normal = (s) => { const c = String(s ?? '').replace(/\D/g, ''); return c.length === 6 ? c : null; };

  // ---- one connection ----
  function link(conn) {
    const l = { id: null, open: false, over: false, pc: null, moves: null, at: null, slow: false, odd: false, turns: new Map(), count: 0, since: 0 };
    l.say = (m) => { if (conn.open) conn.send(JSON.stringify(m)); };
    l.close = () => conn.close();
    conn.on('open', () => {
      if (l.over || l.open) return;
      l.open = true; l.pc = conn.peerConnection;
      l.moves = l.pc.createDataChannel('moves', { negotiated: true, id: 100, ordered: false, maxRetransmits: 0 }); // the newest is all that matters: nothing is ever sent twice
      l.moves.binaryType = 'arraybuffer'; l.moves.onmessage = (e) => { if (e.data instanceof ArrayBuffer) moved(l, e.data); };
      l.pc.addEventListener('connectionstatechange', () => { // a lid that was closed says nothing; a bad moment of Wi-Fi may pass
        const s = l.pc.connectionState; clearTimeout(l.away);
        if (/failed|closed/.test(s)) lost(l); else if (s === 'disconnected') l.away = setTimeout(() => lost(l), 8000);
      });
      if (role === 'guest') l.say({ k: 'hello', v: VERSION, name: me.name, colour: me.colour, look: me.wears, e: EDITION });
      else setTimeout(() => { if (l.id === null) drop(l); }, 10000); // never said who they are
      setTimeout(async () => { // through somebody else's relay we ask for less
        try {
          const all = [...(await l.pc.getStats()).values()], pair = all.find((s) => s.type === 'candidate-pair' && s.nominated && s.state === 'succeeded');
          l.slow = [pair?.localCandidateId, pair?.remoteCandidateId].some((id) => all.find((s) => s.id === id)?.candidateType === 'relay');
        } catch { /* closed meanwhile */ }
      }, 4000);
    });
    conn.on('data', (d) => heard(l, d)); conn.on('close', () => lost(l)); conn.on('error', () => lost(l));
    setTimeout(() => { if (!l.open) lost(l); }, 25000);
    links.push(l);
    return l;
  }
  function drop(l) { l.over = true; links = links.filter((x) => x !== l); try { l.close(); } catch { /* closed already */ } }
  function lost(l) {
    if (l.over) return;
    drop(l);
    if (role === 'guest') end(inside ? 'The room has closed.' : 'blocked');
    else if (l.id !== null) { gone(l.id, true); tell('change'); }
  }
  function end(why) { const j = joining; reset(); if (j) j.no(new Error(why)); else tell('ended', why); tell('change'); }
  function reset() {
    for (const l of [...links]) drop(l);
    for (const id of [...riders.keys()]) gone(id, false);
    const p = peer; peer = null; p?.destroy(); visit++;
    role = code = joining = clock = null; locked = inside = false; me.id = 0; clearInterval(asking);
  }
  const all = (m, but) => { for (const l of links) if (l.open && l.id !== null && l !== but) l.say(m); };

  // ---- would it work here? The lookup service has to answer, and two computers have to find a way to each other ----
  async function check() { // good: yes; near: perhaps only within this network; unreachable: no
    if (role) return 'good'; let p = null;
    const answers = await new Promise((ok) => { setTimeout(() => ok(false), 9000); try { p = new window.Peer(`snowbody-check-${dice(12)}`, { debug: 0, config: ICE, ...Snow.lookup }); p.on('open', () => ok(true)); p.on('error', () => ok(false)); } catch { ok(false); } }); p?.destroy();
    if (!answers) return 'unreachable'; if (!window.RTCPeerConnection) return 'near'; const pc = new RTCPeerConnection(ICE);
    const out = await new Promise((ok) => { setTimeout(() => ok(false), 6000); pc.onicecandidate = (e) => { if (!e.candidate) ok(false); else if (/ typ (srflx|relay)/.test(e.candidate.candidate)) ok(true); }; pc.createDataChannel('x'); pc.createOffer().then((o) => pc.setLocalDescription(o)).catch(() => ok(false)); }); pc.close(); return out ? 'good' : 'near';
  }

  // ---- the lookup service ----
  const open = (id) => new Promise((ok) => {
    let p, over = false, wait = 2000; const mine = visit;
    const settle = (how) => { if (over) return; over = true; clearTimeout(late); if (mine !== visit) how = 'left'; if (how === 'ok') peer = p; else p?.destroy(); ok(how); };
    const late = setTimeout(() => settle('unreachable'), 12000);
    try { p = new window.Peer(id, { debug: 0, config: ICE, ...Snow.lookup }); } catch { settle('unreachable'); return; }
    p.on('open', () => { wait = 2000; settle('ok'); });
    p.on('connection', (conn) => { if (role === 'host' && peer === p) link(conn); else conn.close(); });
    p.on('error', (e) => {
      if (!over) settle(e.type === 'unavailable-id' ? 'taken' : 'unreachable');
      else if (peer !== p) return;
      else if (e.type === 'peer-unavailable' && joining) end('nobody');
      else if (e.type === 'unavailable-id' && role === 'host') renew(); // away for so long that somebody else has our code now
    });
    p.on('disconnected', () => { // whoever is here stays; but the host has to be findable for the next one
      if (!over || peer !== p || role !== 'host' || p.destroyed) return;
      setTimeout(() => { if (peer === p && p.disconnected && !p.destroyed) p.reconnect(); }, wait); wait = Math.min(wait * 2, 30000);
    });
  });
  async function renew() {
    const old = peer; peer = null; old?.destroy(); code = null; tell('change');
    for (let i = 0; i < 5; i++) {
      const c = dice(6), how = await open(ROOM + c);
      if (how === 'left') return null;
      if (how === 'ok') { code = c; break; }
      if (how === 'unreachable') break;
    }
    tell('change');
    return code;
  }

  // ---- one clock for everybody, so that "Go!" is the same moment for all ----
  let asking = 0;
  function ask() { let n = 0; const one = () => { if (clock) clock.took += 2; links[0]?.say({ k: 'ping', a: performance.now() }); }; clearInterval(asking); one(); asking = setInterval(() => { if (++n < 5 || n % 20 === 0) one(); }, 700); }
  function answered(m) { const now = performance.now(), took = now - m.a; if (!Number.isFinite(m.b) || !(took >= 0 && took < 4000)) return; if (!clock || took < clock.took) clock = { ahead: m.b - (m.a + took / 2), took }; }

  // ---- what people do ----
  async function host() { // the code; fails with: unreachable, left
    reset(); role = 'host'; inside = true; tell('change');
    const mine = visit, c = await renew();
    if (mine !== visit) throw new Error('left');
    if (!c) { reset(); tell('change'); throw new Error('unreachable'); }
    return c;
  }
  async function join(text) { // fails with: digits, nobody, blocked, unreachable, left, or a sentence from the host
    const c = normal(text);
    if (!c) throw new Error('digits');
    reset(); role = 'guest'; code = c; tell('change');
    const mine = joining = {}, done = new Promise((ok, no) => { mine.ok = ok; mine.no = no; });
    open(`snowbody-${dice(16)}`).then((how) => {
      if (how === 'left' || joining !== mine) return; // given up meanwhile
      if (how !== 'ok') end('unreachable'); else link(peer.connect(ROOM + c, { reliable: true, serialization: 'raw' }));
    });
    return done;
  }
  function leave() { const j = joining; reset(); j?.no(new Error('left')); tell('change'); }
  function kick(id) {
    const l = links.find((x) => x.id === id);
    if (role !== 'host' || !l) return;
    l.say({ k: 'no', why: 'The host has taken you out of the room.' }); l.id = null; setTimeout(() => drop(l), 500); gone(id, true); tell('change');
  }
  function lock(yes) { if (role === 'host') { locked = !!yes; tell('change'); } }

  // ---- what is said ----
  function came(r) {
    const id = r?.id, c = r?.colour;
    if (!Number.isInteger(id) || id < 0 || id >= MOST || id === me.id || riders.has(id)) return;
    const rider = { id, name: clean(r.name), colour: Number.isInteger(c) && c >= 0 && c < MOST ? c : 0, look: few(r.look), edition: Number.isInteger(r.e) && r.e > 0 && r.e < 1e5 ? r.e : 0 }; // edition: of their file; 0: from before they had numbers
    riders.set(id, rider); tell('came', rider);
  }
  function gone(id, say) { const r = riders.get(id); if (!r) return; riders.delete(id); tell('gone', r, say); if (role === 'host') all({ k: 'bye', id }); }
  function heard(l, data) {
    if (l.over || typeof data !== 'string' || data.length > 4000) return;
    const now = performance.now();
    if (now - l.since > 1000) { l.since = now; l.count = 0; }
    if (++l.count > 60) return; // nobody has that much to say
    let m; try { m = JSON.parse(data); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (role === 'host') fromGuest(l, m); else if (role === 'guest') fromHost(m);
  }
  function fromGuest(l, m) {
    if (l.id === null) {
      if (m.k !== 'hello' || l.refused) return;
      const no = (why) => { l.refused = true; l.say({ k: 'no', why }); setTimeout(() => drop(l), 500); };
      if (m.v !== VERSION) return no('Your file is a different version from the host’s. Everybody needs the same one.');
      if (locked) return no('The host has locked this room.');
      let id = 1; while (riders.has(id)) id++;
      if (id >= MOST) return no(`That room is full: ${MOST} riders is the most.`);
      const worn = new Set([me, ...riders.values()].map((r) => r.colour)); // a jacket colour each
      let colour = Number.isInteger(m.colour) && m.colour >= 0 && m.colour < MOST ? m.colour : 0;
      for (let i = 0; worn.has(colour) && i < MOST; i++) colour = i;
      const show = ({ id, name, colour, look, wears, edition = EDITION }) => ({ id, name, colour, look: wears ?? look, e: edition });
      l.say({ k: 'welcome', id, colour, riders: [show(me), ...[...riders.values()].map(show)] });
      l.id = id; came({ id, name: m.name, colour, look: m.look, e: m.e }); all({ k: 'join', ...show(riders.get(id)) }, l); tell('change');
    } else if (m.k === 'ping') { if (Number.isFinite(m.a)) l.say({ k: 'pong', a: m.a, b: performance.now() }); }
    else if (ASKED.has(m.k)) tell('message', m, l.id);
    else if (PASSED.has(m.k)) { if (m.k === 'look') { m.look = few(m.look); riders.get(l.id).look = m.look; } m.from = l.id; tell('message', m, l.id); all(m, l); }
  }
  function fromHost(m) {
    if (m.k === 'no') return end(typeof m.why === 'string' ? m.why.slice(0, 120) : 'The room has closed.');
    if (m.k === 'welcome' && !inside) {
      if (!Number.isInteger(m.id) || m.id < 1 || m.id >= MOST) return;
      me.id = m.id; me.colour = Number.isInteger(m.colour) && m.colour >= 0 && m.colour < MOST ? m.colour : me.colour; inside = true;
      for (const r of (Array.isArray(m.riders) ? m.riders : []).slice(0, MOST)) came(r);
      peer?.disconnect(); // we have been introduced
      const j = joining; joining = null; j?.ok(); ask(); tell('in'); tell('change');
    } else if (!inside) return;
    else if (m.k === 'pong') answered(m);
    else if (m.k === 'join') { came(m); tell('change'); }
    else if (m.k === 'bye') { gone(m.id, true); tell('change'); }
    else if (SAID.has(m.k)) tell('message', m, 0);
    else if (PASSED.has(m.k) && riders.has(m.from)) tell('message', m, m.from);
  }
  const send = (m) => { if (role === 'host') all({ ...m, from: 0 }); else if (inside) links[0]?.say(m); };

  // ---- moves: who is far away needs fewer of them ----
  function pass(from, at, to, buf, slow) {
    if (!to.open || to.id === null || to.moves?.readyState !== 'open' || to.moves.bufferedAmount > 40000) return;
    const far = at && to.at ? Math.hypot(at[0] - to.at[0], at[1] - to.at[1]) : 0, every = (far > 300 ? 8 : far > 100 ? 3 : 1) * (slow || to.slow ? 2 : 1), n = (to.turns.get(from) ?? every) + 1;
    if (n < every) { to.turns.set(from, n); return; }
    to.turns.set(from, 0); to.moves.send(buf);
  }
  function move(buf) { // ours
    const v = new DataView(buf); me.at = [v.getFloat32(8), v.getFloat32(16)];
    if (role === 'host') for (const l of links) pass(0, me.at, l, buf, false);
    else { const l = links[0]; if (inside && l?.moves?.readyState === 'open' && l.moves.bufferedAmount < 40000 && !(l.slow && (l.odd = !l.odd))) l.moves.send(buf); }
  }
  function moved(l, buf) { // theirs
    if (l.over || buf.byteLength < HEAD || buf.byteLength > 4000) return;
    const v = new DataView(buf), at = [v.getFloat32(8), v.getFloat32(16)];
    if (v.getUint8(0) !== 1 || !at.every(Number.isFinite)) return;
    if (role === 'host') {
      if (l.id === null) return;
      v.setUint8(1, l.id); l.at = at; // nobody moves anybody else
      for (const o of links) if (o !== l) pass(l.id, at, o, buf, l.slow);
    }
    if (riders.has(v.getUint8(1))) tell('moves', v.getUint8(1), v);
  }

  addEventListener('pagehide', () => { for (const l of [...links]) drop(l); peer?.destroy(); });
  Snow.rooms = { MOST, me, riders, on, tell, clean, normal, host, join, leave, kick, lock, send, move, check,
    get role() { return role; }, get code() { return code; }, get locked() { return locked; }, get inside() { return inside; }, here(t) { return clock && Number.isFinite(t) ? t - clock.ahead : null; }, get links() { return links; } };
})();
