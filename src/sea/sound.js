// Everything you hear is synthesised: a sea made of filtered noise, and a soft
// plucked instrument in one pentatonic scale, so no two sounds can ever clash.

const SCALE = [0, 2, 4, 7, 9];
const hz = (step, root = 196) => root * 2 ** (Math.floor(step / 5) + SCALE[((step % 5) + 5) % 5] / 12);

// The score. Every landmark holds one instrument, all reading from the same slow
// clock and the same four chords, so whatever route you sail, it fits together.
const BEAT = 0.4;
const CHORDS = [[0, 2, 3, 5], [-1, 0, 2, 4], [1, 3, 4, 6], [0, 1, 3, 5]];
const TUNE = [7, null, 9, 8, null, 5, null, null, 7, null, 10, 9, null, 8, null, 6, 5, null, 7, 8, null, 10, null, null, 9, null, 8, 7, null, 5, null, null];

const VOICES = {
  harp: { parts: [[1, 1], [2, 0.35], [3, 0.12]], attack: 0.006, len: 2.4 },
  choir: { parts: [[1, 0.6], [1.005, 0.6], [2, 0.18], [0.5, 0.35]], attack: 2, len: 7.5 },
  box: { parts: [[1, 1], [3.9, 0.2], [6.7, 0.06]], attack: 0.003, len: 1.7 },
  bell: { parts: [[1, 1], [2.76, 0.35], [5.4, 0.1], [0.5, 0.5]], attack: 0.01, len: 6 },
  glass: { parts: [[1, 1], [2, 0.12]], attack: 0.03, len: 1.5 },
  wood: { parts: [[1, 1], [3.93, 0.3]], attack: 0.003, len: 0.55 },
  bow: { parts: [[1, 1], [2, 0.3], [3, 0.12]], attack: 2.6, len: 3.1 },
  drip: { parts: [[1, 1], [1.5, 0.2]], attack: 0.004, len: 0.9 },
  brass: { parts: [[1, 1], [2, 0.5], [3, 0.28], [4, 0.1]], attack: 1.1, len: 5 },
  tin: { parts: [[1, 1], [2.41, 0.4], [4.2, 0.16]], attack: 0.002, len: 1 },
  string: { parts: [[1, 1], [2, 0.45], [3, 0.26], [4, 0.14], [5, 0.07]], attack: 0.012, len: 2.8 },
  drum: { parts: [[1, 1], [1.6, 0.2]], attack: 0.006, len: 0.8 },
};

/** What each landmark plays on step n of a chord: [voice, scale step, volume] */
const PARTS = {
  tree: (n, c) => (n % 8 === 7 ? [] : [["harp", c[[0, 2, 1, 3, 2, 3, 1][n % 8]] + (n % 16 > 8 ? 5 : 0), 0.055]]),
  arch: (n, c) => (n % 16 === 0 ? c.slice(0, 3).map((s) => ["choir", s, 0.035]) : []),
  house: (n, c, all) => (TUNE[all % 32] === null ? [] : [["box", TUNE[all % 32] + 5, 0.045]]),
  light: (n, c) => (n === 0 ? [["bell", c[0] - 5, 0.11]] : n === 8 ? [["bell", c[2] - 5, 0.06]] : []),
  stairs: (n) => (n % 16 < 9 ? [["glass", 5 + (n % 16), 0.032]] : []),
  stones: (n, c) => ([0, 3, 6, 8, 11, 14].includes(n % 16) ? [["wood", c[(n * 3) % 4], 0.085]] : []),
  door: (n, c) => (n % 8 === 0 ? [["bow", c[n % 16 ? 3 : 1] + 5, 0.038]] : []),
  // the ones that have to be woken first
  falls: (n, c) => (n % 2 ? [["drip", c[(n * 5) % 4] + 10 - (n % 3), 0.024]] : []),
  peak: (n, c) => (n % 16 === 0 ? [["brass", c[0] - 5, 0.04], ["brass", c[2] - 5, 0.026]] : []),
  sheep: (n, c) => ([2, 5, 6, 11, 13].includes(n) ? [["tin", c[n % 4] + 5, 0.022]] : []),
  deer: (n, c) => (n % 4 === 2 ? [["glass", c[(n >> 2) % 4] + 10, 0.028]] : []),
  harp: (n, c) => (n % 8 < 6 ? [["string", c[[0, 1, 2, 3, 2, 1][n % 8]] + (n > 7 ? 5 : 0), 0.034]] : []),
  turtle: (n, c) => (n % 8 === 0 ? [["drum", -10, 0.16]] : n % 8 === 1 ? [["drum", -10, 0.09]] : n === 12 ? [["choir", c[0] - 5, 0.03]] : []),
};

export class Sound {
  constructor() {
    this.on = false;
    this.next = 0;
    this.phrase = 4;
  }

  start() {
    const ctx = (this.ctx = new AudioContext());
    this.out = ctx.createGain();
    this.out.gain.value = 0;
    // a gentle ceiling, for when everything plays at once
    const ceiling = ctx.createDynamicsCompressor();
    ceiling.threshold.value = -16;
    ceiling.ratio.value = 5;
    this.out.connect(ceiling).connect(ctx.destination);

    const rate = ctx.sampleRate;
    const room = ctx.createBuffer(2, rate * 3.8, rate);
    for (let ch = 0; ch < 2; ch++) {
      const d = room.getChannelData(ch);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3.2;
    }
    this.verb = ctx.createConvolver();
    this.verb.buffer = room;
    const wet = ctx.createGain();
    wet.gain.value = 0.55;
    this.verb.connect(wet).connect(this.out);

    const hiss = ctx.createBuffer(1, rate * 6, rate);
    const d = hiss.getChannelData(0);
    let b = 0;
    for (let i = 0; i < d.length; i++) d[i] = (b = (b + (Math.random() * 2 - 1) * 0.03) / 1.02) * 6;
    // cross-fade the seam so the loop doesn't tick
    const seam = rate / 2;
    for (let i = 0; i < seam; i++) d[i] = d[i] * (i / seam) + d[d.length - seam + i] * (1 - i / seam);
    const src = ctx.createBufferSource();
    src.buffer = hiss;
    src.loop = true;
    src.loopEnd = 5.5;
    this.lp = ctx.createBiquadFilter();
    this.lp.type = "lowpass";
    this.lp.frequency.value = 420;
    this.sea = ctx.createGain();
    this.sea.gain.value = 0.16;
    src.connect(this.lp).connect(this.sea).connect(this.out);
    src.start();

    // rain is brighter noise
    const patter = ctx.createBuffer(1, rate * 3, rate);
    const pd = patter.getChannelData(0);
    for (let i = 0; i < pd.length; i++) pd[i] = (Math.random() * 2 - 1) * (Math.random() < 0.02 ? 1 : 0.22);
    const rain = ctx.createBufferSource();
    rain.buffer = patter;
    rain.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = 3200;
    band.Q.value = 0.4;
    this.rain = ctx.createGain();
    this.rain.gain.value = 0;
    rain.connect(band).connect(this.rain).connect(this.out);
    rain.start();

    // falling water, and the wind there is on top of things
    const air = (type, frequency, Q, buffer) => {
      const s = ctx.createBufferSource();
      const f = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      const pan = ctx.createStereoPanner();
      Object.assign(s, { buffer, loop: true });
      f.type = type;
      f.frequency.value = frequency;
      f.Q.value = Q;
      gain.gain.value = 0;
      s.connect(f).connect(gain).connect(pan).connect(this.out);
      s.start();
      return { gain: gain.gain, pan: pan.pan, tone: f.frequency };
    };
    this.roar = air("lowpass", 900, 0.3, patter);
    this.wind = air("bandpass", 520, 1.4, hiss);

    this.parts = {};
    for (const id of Object.keys(PARTS)) {
      const gain = ctx.createGain();
      const pan = ctx.createStereoPanner();
      gain.gain.value = 0;
      gain.connect(pan);
      pan.connect(this.out);
      pan.connect(this.verb);
      this.parts[id] = { gain, pan, level: 0 };
      if (id === "harp") {
        // the strings can be played whether or not the towers are joining in
        const wet = (this.parts[id].wet = ctx.createGain());
        wet.connect(this.out);
        wet.connect(this.verb);
      }
    }
    this.step = 0;
    this.clock = ctx.currentTime + 0.3;
  }

  voice(name, step, vol, t, to) {
    const { ctx } = this;
    const { parts, attack, len } = VOICES[name];
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    if (name === "bow") g.gain.linearRampToValueAtTime(0, t + len);
    else g.gain.exponentialRampToValueAtTime(0.0002, t + len);
    g.connect(to);
    for (const [m, a] of parts) {
      const o = ctx.createOscillator();
      const v = ctx.createGain();
      o.frequency.value = hz(step) * m;
      v.gain.value = a;
      o.connect(v).connect(g);
      o.start(t);
      o.stop(t + len + 0.05);
    }
  }

  /** near: { tree: { level: 0..1, pan: -1..1 }, ... } */
  score(near) {
    const now = this.ctx.currentTime;
    for (const [id, { level, pan }] of Object.entries(near)) {
      const p = this.parts[id];
      p.level = level;
      p.gain.gain.setTargetAtTime(level, now, 0.5);
      p.pan.pan.setTargetAtTime(pan, now, 0.3);
    }
    if (this.clock < now - 0.3) this.clock = now + 0.05;
    while (this.clock < now + 0.18) {
      const chord = CHORDS[Math.floor(this.step / 16) % CHORDS.length];
      for (const [id, part] of Object.entries(PARTS)) {
        const p = this.parts[id];
        if (p.level < 0.02) continue;
        // a player's timing, not a machine's
        for (const [voice, s, vol] of part(this.step % 16, chord, this.step))
          this.voice(voice, s, vol * (0.85 + Math.random() * 0.3), this.clock + Math.random() * 0.018, p.gain);
      }
      this.step++;
      this.clock += BEAT;
    }
  }

  /** One low held note and its fifth, for when everything else has stopped. */
  hush() {
    this.slide(98, 98.5, 7, 0.06);
    this.slide(147, 147.4, 6.5, 0.022);
  }

  horn() {
    this.slide(98, 100, 3.2, 0.09, "triangle");
    this.slide(147, 148, 3, 0.03);
  }

  toggle(on) {
    if (on && !this.ctx) this.start();
    if (!this.ctx) return;
    this.on = on;
    if (on) this.ctx.resume();
    this.out.gain.setTargetAtTime(on ? 0.8 : 0, this.ctx.currentTime, 0.4);
  }

  pluck(step, vol = 0.12, { len = 2.6, delay = 0, bright = 1 } = {}) {
    if (!this.on) return;
    const { ctx } = this;
    const t = ctx.currentTime + delay;
    const f = hz(step);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0002, t + len);
    g.connect(this.out);
    g.connect(this.verb);
    [[1, 1], [2.001, 0.28 * bright], [3.01, 0.1 * bright]].forEach(([m, a]) => {
      const o = ctx.createOscillator();
      const v = ctx.createGain();
      o.frequency.value = f * m;
      v.gain.value = a;
      o.connect(v).connect(g);
      o.start(t);
      o.stop(t + len);
    });
  }

  chord(steps, vol = 0.09, gap = 0.12) {
    steps.forEach((s, i) => this.pluck(s, vol, { delay: i * gap, len: 4 }));
  }

  slide(from, to, len, vol, type = "sine") {
    if (!this.on) return;
    const { ctx } = this;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + len * 0.55);
    o.frequency.exponentialRampToValueAtTime(from * 0.85, t + len);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + len * 0.25);
    g.gain.linearRampToValueAtTime(0, t + len);
    o.connect(g);
    g.connect(this.out);
    g.connect(this.verb);
    o.start(t);
    o.stop(t + len);
  }

  meow() {
    this.slide(520, 830, 0.42, 0.06, "triangle");
  }
  /** Unmistakable. */
  baa(k = 1, vol = 0.05) {
    if (!this.on) return;
    const { ctx } = this;
    const t = ctx.currentTime;
    const len = 0.55 + Math.random() * 0.3;
    const o = ctx.createOscillator();
    const shake = ctx.createOscillator();
    const deep = ctx.createGain();
    const mouth = ctx.createBiquadFilter();
    const g = ctx.createGain();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(300 * k, t);
    o.frequency.linearRampToValueAtTime(255 * k, t + len);
    shake.frequency.value = 9;
    deep.gain.value = vol * 0.5;
    mouth.type = "bandpass";
    mouth.frequency.value = 900 * k;
    mouth.Q.value = 1.1;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.05);
    g.gain.linearRampToValueAtTime(0, t + len);
    shake.connect(deep).connect(g.gain);
    o.connect(mouth).connect(g);
    g.connect(this.out);
    g.connect(this.verb);
    for (const q of [o, shake]) {
      q.start(t);
      q.stop(t + len);
    }
  }
  /** One string of the harp. */
  twang(step, vol = 0.09, delay = 0) {
    if (this.on) this.voice("string", step, vol, this.ctx.currentTime + delay, this.parts.harp.wet);
  }
  whale() {
    this.slide(92, 158, 4.4, 0.11);
    this.slide(184, 300, 4, 0.025);
  }

  /** Called every frame: the sea breathes, and now and then a few notes drift by. */
  tick(time, speed, night, near, rain, { falls, wind } = {}, gust = 0) {
    if (!this.on) return;
    const now = this.ctx.currentTime;
    if (falls) {
      this.roar.gain.setTargetAtTime(falls.level * 0.34, now, 0.5);
      this.roar.pan.setTargetAtTime(falls.pan, now, 0.3);
      this.roar.tone.setTargetAtTime(500 + falls.level * 1500, now, 0.5);
      // always a breath of it, and more when a gust comes by
      const air = Math.min(1.5, gust);
      this.wind.gain.setTargetAtTime(wind * (0.5 + 0.2 * Math.sin(time * 0.7)) + air * 0.05, now, 0.6);
      this.wind.tone.setTargetAtTime(480 + air * 260 + 170 * Math.sin(time * 0.43) + 90 * Math.sin(time * 1.1), now, 0.5);
    }
    this.sea.gain.setTargetAtTime(0.12 + 0.05 * Math.sin(time * 0.5) + speed * 0.012, now, 0.3);
    this.lp.frequency.setTargetAtTime(340 + speed * 55, now, 0.4);
    this.rain.gain.setTargetAtTime(rain * 0.16, now, 0.8);
    this.score(near);
    if (time > this.next) {
      const n = 1 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i++) {
        this.phrase = Math.max(0, Math.min(11, this.phrase + Math.floor(Math.random() * 5) - 2));
        this.pluck(this.phrase, 0.05, { delay: i * 0.42, len: 4.5, bright: 0.5 });
      }
      if (Math.random() < 0.4) this.pluck(this.phrase % 5 - 5, 0.07, { len: 6, bright: 0.3 });
      this.next = time + 5 + Math.random() * (night > 0.5 ? 9 : 6);
    }
  }

  dispose() {
    this.ctx?.close();
  }
}
