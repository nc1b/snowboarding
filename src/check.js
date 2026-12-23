// Does the game fit this computer? Four answers, for the settings: motion sensing, graphics, friends, sound.
(() => {
  const Snow = window.Snow ??= {}, { rooms, motion } = Snow; let wifi = '', asking = false, card_ = null;
  function card() { // the graphics card by the name people know it by; null as long as the game hasn't opened it
    if (card_ || !Snow.game) return card_; const gl = document.getElementById('view')?.getContext('webgl2'), x = gl?.getExtension('WEBGL_debug_renderer_info'), full = String((x && gl.getParameter(x.UNMASKED_RENDERER_WEBGL)) ?? gl?.getParameter(gl.RENDERER) ?? '');
    const soft = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(full), name = (/^ANGLE \([^,]*, (?:ANGLE Metal Renderer: )?(.*?)(?: \(0x[0-9a-f]+\))?(?: Direct3D.*| \(.*|, .*|\))$/i.exec(full)?.[1] ?? full).replace(/\(R\)|\(TM\)|Mesa |, or similar/gi, '').replace(/\s+/g, ' ').trim();
    return card_ = { name: soft ? '' : name.slice(0, 44), soft };
  }
  const WIFI = { '': ['idle', 'Not tested on this Wi-Fi yet'], good: ['good', 'Works on this Wi-Fi'], near: ['warn', 'This Wi-Fi may keep computers apart. If a friend can’t join, use a phone hotspot'], unreachable: ['off', 'This network blocks it. A phone hotspot usually works'] };
  function rows() {
    const m = motion.state(), c = card(), p = Snow.power, names = ['low', 'medium', 'high', 'ultra'], fps = Snow.settings.rate, a = Snow.game?.audio, tone = { busy: 'good', idle: 'good' }[m.tone] ?? m.tone;
    return [
      [m.key === 'unknown' ? 'idle' : tone, 'Motion sensing', { on: 'Works, and is on', lost: 'On, but can’t see you', ready: 'Works here: a camera is ready' }[m.key] ?? m.chip, 'motion'],
      !c ? ['idle', 'Graphics', 'The mountain is still loading'] : c.soft ? ['warn', 'Graphics', 'No graphics card in use, so it’s slow. Turn on graphics acceleration in the browser’s settings under System'] : [fps && fps < 24 ? 'warn' : 'good', 'Graphics', `${c.name || 'Works'}: ${names[p?.level ?? 1]}${fps ? `, ${fps} fps` : ''}`],
      rooms.inside ? ['good', 'Friends', 'You’re in a room right now'] : asking ? ['busy', 'Friends', 'Testing the Wi-Fi'] : [WIFI[wifi][0], 'Friends', WIFI[wifi][1], 'wifi'],
      !a ? ['idle', 'Sound', 'Comes with the mountain'] : a.stage === 2 ? ['off', 'Sound', 'All sound is off'] : ['good', 'Sound', a.stage === 1 ? 'On, without music' : 'On'],
    ];
  }
  async function test() { if (asking) return; asking = true; Snow.office.draw(); try { wifi = await rooms.check(); } finally { asking = false; Snow.office.draw(); } }
  Snow.check = { rows, test, card, get wifi() { return wifi; } };
})();
