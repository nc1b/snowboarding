// Everything the game would fetch is inside this page, as base64 in <script type="text/plain" data-file="...">.
// fetch() and Worker() are taught to look there first, so the page needs no server and no network.
(() => {
  const Snow = window.Snow ??= {}, names = new Set(Snow.files), blobs = new Map();
  const realFetch = window.fetch.bind(window), RealWorker = window.Worker;
  const whole = new Promise((ok) => { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ok, { once: true }); else ok(); });
  const base = (u) => String(u?.url ?? u).split(/[?#]/)[0].split('/').pop();
  const packed = (u) => !/^(blob|data):/.test(String(u?.url ?? u)) && names.has(base(u));
  const find = (name) => document.querySelector(`script[data-file="${CSS.escape(name)}"]`);
  function blob(name) {
    if (!blobs.has(name)) blobs.set(name, (async () => {
      let el = find(name);
      if (!el?.nextSibling) { await whole; el = find(name); } // the page may still be coming in, and this one with it
      // Avoid a multi-megabyte data URL on the main thread when the camera starts.
      const b = name === 'pose-model.wasm' && Uint8Array.fromBase64
        ? new Blob([Uint8Array.fromBase64(el.textContent)], { type: el.dataset.type })
        : await (await realFetch(`data:${el.dataset.type};base64,${el.textContent}`)).blob();
      el.remove(); // the text is no longer needed: ninety megabytes for the whole page
      return b;
    })());
    return blobs.get(name);
  }
  window.fetch = (u, o) => (packed(u) ? blob(base(u)).then((b) => new Response(b, { headers: { 'content-type': b.type } })) : realFetch(u, o));

  // A worker has to be there at once, but its script is still being unpacked: this stands in until it is.
  window.Worker = class {
    constructor(url, options) {
      if (!packed(url)) return new RealWorker(url, options);
      const name = base(url);
      this.waiting = []; this.onmessage = this.onerror = null; this.ended = false;
      (async () => {
        let code = await (await blob(name)).text();
        const model = name === 'pose-worker.js' && await (await blob('pose-model.wasm')).arrayBuffer();
        if (model) {
          Snow.bodyReader ??= URL.createObjectURL(new Blob([code], { type: 'text/javascript' })); // where a worker won't do, the game runs it in the page
          code = `{let got;const model=new Promise((r)=>{got=r});self.fetch=()=>model.then((b)=>new Response(b));
            addEventListener('message',function first(e){if(e.data?.model){e.stopImmediatePropagation();removeEventListener('message',first);got(e.data.model)}})}` + code;
        }
        if (this.ended) return;
        const at = this.url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' })), w = this.worker = new RealWorker(at, options);
        w.onmessage = (e) => { URL.revokeObjectURL(at); this.url = null; w.onmessage = (m) => this.onmessage?.(m); this.onmessage?.(e); };
        w.onerror = (e) => this.onerror?.(e);
        if (model) w.postMessage({ model }, [model]); // a page opened from disk may not share an address with its worker, but it may hand over the bytes
        for (const m of this.waiting) w.postMessage(...m);
        this.waiting = null;
      })().catch((e) => this.onerror?.(new ErrorEvent('error', { message: String(e), cancelable: true })));
    }
    postMessage(...m) { if (this.worker) this.worker.postMessage(...m); else if (!this.ended) this.waiting.push(m); }
    terminate() { this.ended = true; this.worker?.terminate(); if (this.url) URL.revokeObjectURL(this.url); }
  };

  Snow.game_ = async () => { // the packed files are gzip inside a WebAssembly file's custom section
    const b = new Uint8Array(await (await blob('game.wasm')).arrayBuffer()); let p = 9;
    const n = () => { let v = 0, s = 0, c; do { c = b[p++]; v |= (c & 127) << s; s += 7; } while (c & 128); return v; };
    n(); const name = n(); p += name;
    return new Response(new Blob([b.subarray(p)]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  };
})();
