// Everything the game would fetch is inside this page, as base64 in <script type="text/plain" data-file="...">.
// fetch() and Worker() are taught to look there first, so the page needs no server and no network.
(() => {
  const Snow = window.Snow ??= {}, names = new Set(Snow.files), blobs = new Map();
  Snow.loading = true;
  const realFetch = window.fetch.bind(window), RealWorker = window.Worker;
  const whole = new Promise((ok) => { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ok, { once: true }); else ok(); });
  const base = (u) => String(u?.url ?? u).split(/[?#]/)[0].split('/').pop();
  const packed = (u) => !/^(blob|data):/.test(String(u?.url ?? u)) && names.has(base(u));
  const find = (name) => document.querySelector(`script[data-file="${CSS.escape(name)}"]`);
  function blob(name) {
    if (!blobs.has(name)) blobs.set(name, (async () => {
      let el = find(name);
      if (!el?.nextSibling) { await whole; el = find(name); } // the page may still be coming in, and this one with it
      if (!el) throw new Error(`Missing game file: ${name}`);
      // Decode straight to bytes where possible. Older browsers can still open the file offline.
      const b = Uint8Array.fromBase64
        ? new Blob([Uint8Array.fromBase64(el.textContent)], { type: el.dataset.type })
        : await (await realFetch(`data:${el.dataset.type};base64,${el.textContent}`)).blob();
      el.remove(); // the text is no longer needed: ninety megabytes for the whole page
      return b;
    })());
    return blobs.get(name);
  }
  window.fetch = (u, o) => (packed(u) ? blob(base(u)).then((b) => new Response(b, { headers: { 'content-type': b.type } })) : realFetch(u, o));

  // Both control modes use the same model. The first one chosen takes the warm worker.
  let reader = null;
  window.Worker = class {
    constructor(url, options) {
      if (!packed(url)) return new RealWorker(url, options);
      const name = base(url);
      if (name === 'pose-worker.js' && reader) {
        const warm = reader; reader = null;
        queueMicrotask(() => { if (!warm.ended) warm.onmessage?.({ data: { type: 'ready' } }); });
        return warm;
      }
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

  // Prepare the model without opening the camera. If workers are unavailable the
  // camera controls can retry on demand and keyboard play is still available.
  function prepareReader() {
    if (!navigator.mediaDevices?.getUserMedia || !RealWorker) return;
    return new Promise((resolve) => {
      const w = new Worker('pose-worker.js');
      const finish = (ready) => {
        clearTimeout(timer); w.onerror = w.onmessage = null;
        if (ready) reader = w;
        else w.terminate();
        resolve();
      };
      const timer = setTimeout(() => finish(false), 15000);
      w.onerror = (e) => { e.preventDefault(); finish(false); };
      w.onmessage = ({ data }) => {
        if (data.type === 'ready' || data.type === 'error') finish(data.type === 'ready');
      };
    });
  }

  async function game() { // the packed files are gzip inside a WebAssembly file's custom section
    const b = new Uint8Array(await (await blob('game.wasm')).arrayBuffer()); let p = 9;
    const n = () => { let v = 0, s = 0, c; do { c = b[p++]; v |= (c & 127) << s; s += 7; } while (c & 128); return v; };
    n(); const name = n(); p += name;
    return new Response(new Blob([b.subarray(p)]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  }

  Snow.launch = async () => {
    // The last inline script runs after the whole manifest. Yield between batches
    // so the progress bar can paint, and release the large base64 strings as we go.
    let last = performance.now(), done = 0;
    for (const name of names) {
      await blob(name);
      done++;
      if (performance.now() - last > 10) {
        Snow.home.progress(20 * done / names.size, 'Unpacking game files');
        await new Promise((resolve) => setTimeout(resolve, 0));
        last = performance.now();
      }
    }
    Snow.home.progress(20, 'Preparing the mountain');
    Snow.prepared = Promise.all([prepareReader(), Snow.music.preload()]);
    const script = document.createElement('script');
    script.src = URL.createObjectURL(new Blob([await game()], { type: 'text/javascript' }));
    script.onload = () => URL.revokeObjectURL(script.src);
    script.onerror = () => Snow.home.failed(new Error('Could not start the game'));
    document.body.append(script);
  };

  Snow.finishLoading = async (draw, gl) => {
    await Promise.all([Snow.prepared, Snow.people.prepared]);
    Snow.home.progress(92, 'Preparing the race courses');
    await Snow.course.preload();
    Snow.home.progress(96, 'Getting the riders ready');
    await Snow.rivals.preload();
    // Uploading the last textures and drawing can still be queued on the GPU.
    // Wait for this frame without blocking the loading screen or reading pixels.
    Snow.home.progress(99, 'Drawing the mountain');
    draw();
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!fence) return;
    gl.flush();
    while (!gl.isContextLost() && gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED) {
      await new Promise((resolve) => setTimeout(resolve, 16));
    }
    gl.deleteSync(fence);
  };
})();
