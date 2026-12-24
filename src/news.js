// Which version this is, whether there is a newer one, and getting it. The game is one file that people download and pass on: without this nobody can tell an old one from a new one.
(() => {
  const Snow = window.Snow ??= {}, own = Snow.edition?.version ?? 0, PAGE = 'github.com/nc1b/snowboarding', FROM = Snow.source ?? 'https://raw.githubusercontent.com/nc1b/snowboarding/main/';
  const me = { version: own, newest: null, state: '', part: 0 }; // state: '', loading, saved, soon (GitHub still hands out the old one), blocked
  const changed = () => Snow.home?.frame(); // the first screen says it, also while the mountain is still loading
  async function look() { // reads one small file and sends nothing
    if (own) try { const n = await (await fetch(`${FROM}src/version.json`, { cache: 'no-store', signal: AbortSignal.timeout(9000) })).json(); if (Number.isInteger(n.version) && n.version > own && n.version < 1e5) { me.newest = n.version; changed(); } } catch { /* no network, or one that keeps GitHub out: the game doesn't need it */ }
  }
  async function get() { // the new file, straight into the downloads
    if (!me.newest || /loading|saved/.test(me.state)) return; if (me.state === 'blocked') open(`https://${PAGE}`, '_blank', 'noopener'); me.state = 'loading'; me.part = 0; changed();
    try {
      const r = await fetch(`${FROM}snowbody.html`, { cache: 'no-store' }); if (!r.ok) throw new Error(r.status); const parts = [], from = r.body.getReader(); for (let n = 0; ;) { const { done, value } = await from.read(); if (done) break; parts.push(value); n += value.length; const was = me.part; me.part = Math.min(.99, n / 104e6); if (Math.floor(was * 100) !== Math.floor(me.part * 100)) changed(); }
      const file = new Blob(parts, { type: 'text/html' }), start = await file.slice(0, 4e6).text(), is = +/edition:\{"version": ?(\d+)/.exec(start)?.[1], whole = /<\/html>\s*$/.test(await file.slice(-60).text()); if (!whole) throw new Error('half a file'); if (is !== me.newest) { me.state = 'soon'; return; }
      const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = `snowbody-${me.newest}.html`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 120000); me.state = 'saved';
    } catch { me.state = 'blocked'; } finally { changed(); }
  }
  const says = () => (!me.newest ? '' : { '': `<b>Version ${me.newest} is out.</b> Get it`, loading: `Getting version ${me.newest}: ${Math.round(me.part * 100)}%`, saved: `<b>Saved.</b> Close this and open snowbody-${me.newest}.html from your downloads`, soon: `<b>Version ${me.newest}</b> is still on its way to GitHub. Try again in five minutes`, blocked: `This network blocks it. Get version ${me.newest} at ${PAGE}` }[me.state]);
  const file = (r) => (!own || !r || r.edition === own ? '' : r.edition > own ? 'newer' : 'older'); // somebody else's file, next to ours
  setTimeout(look, Snow.source ? 60 : 2000);
  Snow.news = { me, get, says, file, PAGE };
})();
