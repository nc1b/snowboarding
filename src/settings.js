// What everybody can set to their own liking: graphics, view, keys, sound. It stays on their computer.
(() => {
  const Snow = window.Snow ??= {}, ui = () => Snow.ui;
  const kept = (k) => { try { return localStorage.getItem(k); } catch { return null; } }, keep = (k, v) => { try { localStorage.setItem(k, v); } catch { /* a page opened from disk may have no storage */ } };
  const CHOICES = {
    graphics: { auto: 'Auto', 0: 'Low', 1: 'Medium', 2: 'High', 3: 'Ultra' }, view: { normal: 'Normal', near: 'Close', far: 'Far', helmet: 'Helmet' }, units: { kmh: 'km/h', mph: 'mph' }, fps: { off: 'Off', on: 'On' },
  };
  const PLAIN = { graphics: 'auto', view: 'normal', units: 'kmh', fps: 'off', wide: 1, music: .8, sounds: 1 };
  const me = { ...PLAIN };
  try { const s = JSON.parse(kept('snow.settings') ?? '{}'); for (const [k, v] of Object.entries(s)) if (CHOICES[k] ? Object.hasOwn(CHOICES[k], v) : typeof PLAIN[k] === 'number' && typeof v === 'number' && v >= 0 && v <= 1.4) me[k] = v; } catch { /* then the plain ones */ }

  // ---- keys: whichever is pressed, the game hears the one it knows ----
  const KEYS = { // what it does, and the key the game knows it by
    left: ['Turn left', 'ArrowLeft'], right: ['Turn right', 'ArrowRight'], stop: ['Stop', 'ArrowDown'], tuck: ['Tuck', 'ArrowUp'], jump: ['Jump and grab', 'Space'], ball: ['Throw a snowball', 'KeyF'], boost: ['Boost (Arcade)', 'ShiftLeft'], view: ['Change the view', 'KeyV'],
    menu: ['Open the menu', 'Tab'], chair: ['Ride by camera, from a chair', 'KeyC'], hop: ['Catch up with a friend', 'KeyT'], top: ['Back to the top', 'KeyR'], sound: ['Music and sound', 'KeyM'],
  };
  const own = {}; try { const s = JSON.parse(kept('snow.keys') ?? '{}'); for (const [k, v] of Object.entries(s)) if (KEYS[k] && typeof v === 'string' && v.length < 24) own[k] = v; } catch { /* then the plain ones */ }
  const LABEL = { ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Space: 'Space', ShiftLeft: 'Shift', ShiftRight: 'Right Shift', ControlLeft: 'Ctrl', ControlRight: 'Right Ctrl', AltLeft: 'Alt', AltRight: 'Right Alt', Enter: 'Enter', Tab: 'Tab', Backspace: 'Backspace', Minus: '-', Equal: '=', Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: '’', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Backquote: '`', CapsLock: 'Caps Lock' };
  const say = (code) => LABEL[code] ?? code.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num '), key = (k) => own[k] ?? KEYS[k][1];
  let waiting = null; // the action whose new key is being pressed just now
  function press(e) {
    if (e.snow) return;
    if (waiting) { if (e.type !== 'keydown') return; e.preventDefault(); e.stopImmediatePropagation(); const k = waiting; waiting = null; if (e.code !== 'Escape' && e.code) bind(k, e.code); ui()?.refresh(); return; }
    if (document.activeElement?.id === 'snow') return; // typing into our own page
    const k = Object.keys(own).find((x) => own[x] === e.code); if (!k || KEYS[k][1] === e.code) return;
    e.preventDefault(); e.stopImmediatePropagation(); const as = new KeyboardEvent(e.type, { code: KEYS[k][1], key: KEYS[k][1] === 'ShiftLeft' ? 'Shift' : KEYS[k][1] === 'Space' ? ' ' : '', repeat: e.repeat, bubbles: true, cancelable: true }); as.snow = true; (e.target ?? document.body).dispatchEvent(as);
  }
  function bind(k, code) { // whoever had that key takes ours: no key ever does two things
    const had = key(k), other = Object.keys(KEYS).find((x) => x !== k && key(x) === code); own[k] = code; if (other) own[other] = had; for (const x of Object.keys(own)) if (own[x] === KEYS[x][1]) delete own[x]; keep('snow.keys', JSON.stringify(own));
  }
  addEventListener('keydown', press, true); addEventListener('keyup', press, true);

  // ---- and what it all does ----
  Snow.quality = me.graphics === 'auto' ? null : me.graphics; Snow.loud = me.sounds; // the game asks for these when it starts
  function set(k, v) {
    if (CHOICES[k] ? !Object.hasOwn(CHOICES[k], v) : typeof PLAIN[k] !== 'number') return; me[k] = CHOICES[k] ? v : +v; keep('snow.settings', JSON.stringify(me));
    if (k === 'graphics') { Snow.quality = v === 'auto' ? null : v; Snow.power?.give(v === 'auto' ? null : +v); } if (k === 'sounds') { Snow.loud = me.sounds; Snow.game?.audio.own?.(); }
  }
  function reset() { Object.assign(me, PLAIN); for (const k of Object.keys(own)) delete own[k]; keep('snow.keys', '{}'); keep('snow.settings', '{}'); for (const k of ['graphics', 'sounds']) set(k, me[k]); ui()?.refresh(); }

  // ---- the view: the game's own camera, nearer or further off; or from the rider's helmet ----
  let game = null, look = null, from = null, put = null, V3 = null, aim = 0, count = 0, since = 0, rate = 0, was = 0;
  function frame(now) {
    if (!game) return; count++; if (now - since > 1000) { rate = Math.round(count * 1000 / (now - since)); count = 0; since = now; }
    const p = Snow.power; if (p && p.aim !== aim) { aim = p.aim; dispatchEvent(new Event('resize')); } // so that a stronger picture gets the pixels for it
    Snow.wardrobe?.frame(); if (Snow.stage.frame(now)) { look = null; return; }
    const c = game.chase.cam, r = game.ride, riding = game.flow.state === 'ride' && !Snow.close && !r.seat; if (!riding) { look = null; return; }
    if (me.wide !== 1 && c.fov !== was) { was = c.fov = Math.max(20, Math.min(115, c.fov * me.wide)); c.updateProjectionMatrix(); }
    if (me.view === 'normal') { look = null; return; }
    V3 ??= r.pos.constructor; from ??= new V3();
    if (me.view === 'helmet') {
      const g = game.rider, h = g.rig.P[g.rig.B.head], q = g.rig.Q[g.rig.B.head], v = Math.hypot(r.vel.x, r.vel.z), f = new V3(1, 0, 0).applyQuaternion(q), to = v > 2.5 && !(r.down > 0) ? new V3(r.vel.x / v, Math.max(-.7, Math.min(.35, r.vel.y / v)) - .06, r.vel.z / v).lerp(f, .15).normalize() : f;
      look ??= to.clone(); look.lerp(to, .16).normalize(); from.copy(g.group.position).add(h).add(new V3(0, .13, 0)).addScaledVector(look, .17); c.position.copy(from); c.up.set(0, 1, 0).applyAxisAngle(look, Math.max(-.5, Math.min(.5, (r.lean || 0) * .4))); c.lookAt(from.x + look.x, from.y + look.y, from.z + look.z);
    } else {
      if (put && c.position.distanceToSquared(put) < 1e-9) return; const k = me.view === 'near' ? .7 : 1.65; from.copy(r.com); // the game's own camera has to have moved it since
      c.position.sub(from).multiplyScalar(k).add(from); c.position.y = Math.max(c.position.y, game.terrain.height(c.position.x, c.position.z) + .9); put ??= new V3(); put.copy(c.position);
    }
    c.updateMatrixWorld(true);
  }
  const next = () => { const l = Object.keys(CHOICES.view); set('view', l[(l.indexOf(me.view) + 1) % l.length]); ui()?.tell(`View: ${CHOICES.view[me.view].toLowerCase()}`, 1500); };
  Snow.settings = { me, CHOICES, KEYS, set, reset, key, say, next, frame, bind, ready(g) { game = g; }, wait(k) { waiting = waiting === k ? null : k; }, get waiting() { return waiting; }, get rate() { return rate; }, get inside() { return me.view === 'helmet' && !!look; },
    speed: (v) => (me.units === 'mph' ? [Math.round(v * 2.237), 'mph'] : [Math.round(v * 3.6), 'km/h']) };
})();
