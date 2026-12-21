/* صدا — همه‌چیز به‌صورت زنده با Web Audio سنتز می‌شود (بدون فایل صوتی) */

export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.started = false;
    this.nodes = {};
  }

  init() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = 0.9;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.knee.value = 22;
    comp.ratio.value = 5;
    comp.attack.value = 0.004;
    comp.release.value = 0.22;
    master.connect(comp).connect(ctx.destination);

    // فضای ساده: تأخیر کوتاه با فیدبک و فیلتر → حس سالن سنگی
    const delay = ctx.createDelay(0.6);
    delay.delayTime.value = 0.13;
    const fb = ctx.createGain(); fb.gain.value = 0.26;
    const damp = ctx.createBiquadFilter(); damp.type = "lowpass"; damp.frequency.value = 2200;
    const wet = ctx.createGain(); wet.gain.value = 0.3;
    master.connect(delay); delay.connect(damp).connect(fb).connect(delay);
    damp.connect(wet).connect(comp);

    this.nodes = { master, delay, wet };
    this.noiseBuf = this._noise(2.4);
    this._startAmbient();
  }

  _noise(seconds) {
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  _env(gain, t0, a, d, peak = 1) {
    gain.gain.cancelScheduledValues(t0);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(peak, t0 + a);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + a + d);
  }

  _startAmbient() {
    const ctx = this.ctx;
    const g = ctx.createGain();
    g.gain.value = 0.0001;
    g.gain.exponentialRampToValueAtTime(this.muted ? 0.0001 : 0.16, ctx.currentTime + 3);

    // باد بیابان
    const wind = ctx.createBufferSource();
    wind.buffer = this.noiseBuf; wind.loop = true;
    const wf = ctx.createBiquadFilter(); wf.type = "bandpass"; wf.frequency.value = 420; wf.Q.value = 0.7;
    const wg = ctx.createGain(); wg.gain.value = 0.5;
    wind.connect(wf).connect(wg).connect(g);
    wind.start();

    // لایهٔ آرام (پد) — فاصلهٔ پنجم
    const padGain = ctx.createGain(); padGain.gain.value = 0.22;
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 760;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.05;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 240;
    lfo.connect(lfoGain).connect(lp.frequency); lfo.start();
    [55, 82.4, 110, 164.8].forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = i % 2 ? "sine" : "triangle";
      o.frequency.value = f;
      o.detune.value = (Math.random() - 0.5) * 12;
      const og = ctx.createGain(); og.gain.value = 0.18 / (i + 1);
      o.connect(og).connect(lp); o.start();
    });
    lp.connect(padGain).connect(g);
    g.connect(this.nodes.master);

    this.nodes.ambient = g;
  }

  setMuted(m) {
    this.muted = m;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.nodes.master.gain.cancelScheduledValues(t);
    this.nodes.master.gain.linearRampToValueAtTime(m ? 0.0001 : 0.9, t + 0.25);
  }

  _burst({ freq = 800, q = 1, dur = 0.18, gain = 0.4, type = "bandpass", sweepTo = null, when = 0 }) {
    const ctx = this.ctx; if (!ctx) return;
    const t = ctx.currentTime + when;
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf;
    src.playbackRate.value = 1;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    const g = ctx.createGain();
    this._env(g, t, 0.008, dur, gain);
    src.connect(f).connect(g).connect(this.nodes.master);
    src.start(t); src.stop(t + dur + 0.1);
  }

  _tone({ freq = 440, to = null, dur = 0.3, gain = 0.2, type = "sine", when = 0 }) {
    const ctx = this.ctx; if (!ctx) return;
    const t = ctx.currentTime + when;
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur * 0.9);
    const g = ctx.createGain(); this._env(g, t, 0.01, dur, gain);
    o.connect(g).connect(this.nodes.master);
    o.start(t); o.stop(t + dur + 0.12);
  }

  swing() {
    this._burst({ freq: 1250, sweepTo: 260, q: 1.6, dur: 0.17, gain: 0.22 });
    this._tone({ freq: 210, to: 120, dur: 0.12, gain: 0.07, type: "triangle" });
  }
  hit() {
    this._burst({ freq: 2400, sweepTo: 400, q: 0.9, dur: 0.1, gain: 0.4 });
    this._tone({ freq: 148, to: 60, dur: 0.16, gain: 0.28, type: "square" });
  }
  hurt() {
    this._tone({ freq: 96, to: 52, dur: 0.32, gain: 0.32, type: "sawtooth" });
    this._burst({ freq: 500, sweepTo: 120, dur: 0.28, gain: 0.25, type: "lowpass" });
  }
  death() {
    this._burst({ freq: 900, sweepTo: 90, dur: 0.5, gain: 0.3, type: "lowpass" });
    this._tone({ freq: 180, to: 44, dur: 0.5, gain: 0.14, type: "triangle" });
  }
  dash() {
    this._burst({ freq: 300, sweepTo: 1800, q: 1.1, dur: 0.3, gain: 0.16 });
  }
  step() {
    this._burst({ freq: 180, q: 0.7, dur: 0.07, gain: 0.06, type: "lowpass" });
  }
  lit() {
    const ctx = this.ctx; if (!ctx) return;
    [220, 277.2, 329.6, 440, 554.4].forEach((f, i) => {
      this._tone({ freq: f, dur: 1.5, gain: 0.13, type: "sine", when: i * 0.07 });
    });
    this._burst({ freq: 700, sweepTo: 3200, dur: 0.9, gain: 0.18 });
    this._tone({ freq: 65, dur: 1.2, gain: 0.3, type: "sine" });
  }
  victory() {
    const seq = [261.6, 329.6, 392, 523.2, 659.2, 784];
    seq.forEach((f, i) => {
      this._tone({ freq: f, dur: 2.4, gain: 0.11, type: "triangle", when: i * 0.16 });
      this._tone({ freq: f / 2, dur: 2.6, gain: 0.07, type: "sine", when: i * 0.16 });
    });
  }
  defeat() {
    [220, 196, 174.6, 146.8].forEach((f, i) => {
      this._tone({ freq: f, to: f * 0.94, dur: 1.4, gain: 0.13, type: "triangle", when: i * 0.28 });
    });
  }
  ui() {
    this._tone({ freq: 880, to: 660, dur: 0.1, gain: 0.05, type: "sine" });
  }
  wave() {
    this._tone({ freq: 82, dur: 1.6, gain: 0.24, type: "sine" });
    this._tone({ freq: 123, dur: 1.2, gain: 0.12, type: "triangle", when: 0.1 });
    this._burst({ freq: 260, sweepTo: 900, dur: 0.8, gain: 0.12, when: 0.05 });
  }
}