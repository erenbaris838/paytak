// Makes a voice higher, lower or shivering while its owner is a chicken, a giant or a block of ice (13.0).
// Two read heads run through the same second of sound a little too fast or too slow and are faded into each other.
class PkFx extends AudioWorkletProcessor {
  constructor() { super(); this.b = new Float32Array(16384); this.w = 0; this.ph = 0; this.r = 1; this.t = 1; this.m = 0; this.tr = 0; this.tw = 0; this.k = 0; this.port.onmessage = e => { this.t = e.data.r || 1; this.tw = e.data.tr || 0; }; }
  process(inp, out) {
    const i = inp[0] && inp[0][0], o = out[0] && out[0][0]; if (!o) return true; const B = this.b, M = B.length - 1, W = 2300, P = Math.PI;
    for (let n = 0; n < o.length; n++) {
      const x = i ? i[n] : 0; B[this.w & M] = x; this.r += (this.t - this.r) * 0.0005; this.tr += (this.tw - this.tr) * 0.001; this.m += ((Math.abs(this.r - 1) > 0.02 ? 1 : 0) - this.m) * 0.002; let y = x;
      if (this.m > 0.001) {
        this.ph += (1 - this.r) / W; this.ph -= Math.floor(this.ph); const a = this.ph, b = a < 0.5 ? a + 0.5 : a - 0.5, wa = Math.sin(P * a) ** 2, wb = 1 - wa;
        let p = this.w - a * W - 2, f = Math.floor(p), u = p - f; const ya = B[f & M] * (1 - u) + B[(f + 1) & M] * u; p = this.w - b * W - 2; f = Math.floor(p); u = p - f; const yb = B[f & M] * (1 - u) + B[(f + 1) & M] * u; y = x * (1 - this.m) + (ya * wa + yb * wb) * this.m;
      }
      if (this.tr > 0.001) { this.k += 12 / sampleRate; if (this.k > 1) this.k -= 1; y *= 1 - this.tr * (0.5 + 0.5 * Math.sin(this.k * 2 * P)); } o[n] = y; this.w++;
    }
    return true;
  }
}
registerProcessor('pkfx', PkFx);
