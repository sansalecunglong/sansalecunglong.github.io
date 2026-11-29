// Nini AI worker — Candle (Rust -> WebAssembly), Qwen2.5-0.5B-Instruct GGUF Q4_K_M.
// Generation runs entirely inside this Web Worker so the page UI never freezes.
import init, { Model } from './pkg/candle_wasm_example_nini_qwen2.js';

let model = null;

function clean(t) {
  return t
    .replace(/<\|im_end\|>/g, '')
    .replace(/<\|endoftext\|>/g, '')
    .replace(/<\|im_start\|>/g, '')
    .trim();
}

function generate(text, maxTokens) {
  const t0 = performance.now();
  let full = model.chat(text, 0.6, 0.9, 1.1, 64, Date.now() % 1000000);
  let count = 1;
  while (count < maxTokens && !model.is_eos()) {
    full += model.next_token();
    count++;
    if (count % 10 === 0) {
      self.postMessage({ type: 'partial', text: clean(full), count });
    }
  }
  model.end_turn();
  const seconds = (performance.now() - t0) / 1000;
  return { text: clean(full), tokens: count, seconds, tps: count / seconds };
}

self.onmessage = async (e) => {
  const d = e.data;
  try {
    if (d.type === 'load') {
      const t0 = performance.now();
      await init();
      self.postMessage({ type: 'status', text: 'Đã nạp engine WASM, đang tải model từ Hugging Face...' });

      const resp = await fetch(d.modelUrl);
      if (!resp.ok) throw new Error('HTTP ' + resp.status + ' khi tải model');
      const total = Number(resp.headers.get('Content-Length')) || d.modelBytes || 0;
      const reader = resp.body.getReader();
      const chunks = [];
      let received = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        received += value.length;
        self.postMessage({ type: 'progress', received, total });
      }
      const weights = new Uint8Array(received);
      let off = 0;
      for (const c of chunks) { weights.set(c, off); off += c.length; }

      const tokResp = await fetch(d.tokenizerUrl);
      if (!tokResp.ok) throw new Error('HTTP ' + tokResp.status + ' khi tải tokenizer');
      const tokenizer = new Uint8Array(await tokResp.arrayBuffer());

      const tParse = performance.now();
      model = new Model(weights, tokenizer);
      const parseMs = performance.now() - tParse;
      model.start(d.system);
      self.postMessage({
        type: 'ready',
        loadMs: performance.now() - t0,
        parseMs,
        modelBytes: received,
      });
    } else if (d.type === 'chat') {
      if (!model) throw new Error('Model chưa sẵn sàng');
      const r = generate(d.text, d.maxTokens || 120);
      self.postMessage({ type: 'done', ...r });
    } else if (d.type === 'case') {
      // Fresh conversation per measurement case (same protocol as the previous round).
      if (!model) throw new Error('Model chưa sẵn sàng');
      model.start(d.system);
      const r = generate(d.text, d.maxTokens || 120);
      self.postMessage({ type: 'case-done', idx: d.idx, ...r });
    } else if (d.type === 'reset') {
      if (model) model.start(d.system);
      self.postMessage({ type: 'reset-done' });
    }
  } catch (err) {
    self.postMessage({ type: 'error', message: String((err && err.message) || err) });
  }
};
