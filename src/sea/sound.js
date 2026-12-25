// Everything you hear is synthesised: a sea made of filtered noise, and a soft
// plucked instrument in one pentatonic scale, so no two sounds can ever clash.

const SCALE = [0, 2, 4, 7, 9];
const hz = (step, root = 196) => root * 2 ** (Math.floor(step / 5) + SCALE[((step % 5) + 5) % 5] / 12);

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
    this.out.connect(ctx.destination);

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
  whale() {
    this.slide(92, 158, 4.4, 0.11);
    this.slide(184, 300, 4, 0.025);
  }

  /** Called every frame: the sea breathes, and now and then a few notes drift by. */
  tick(time, speed, night) {
    if (!this.on) return;
    const now = this.ctx.currentTime;
    this.sea.gain.setTargetAtTime(0.12 + 0.05 * Math.sin(time * 0.5) + speed * 0.012, now, 0.3);
    this.lp.frequency.setTargetAtTime(340 + speed * 55, now, 0.4);
    if (time > this.next) {
      const n = 1 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i++) {
        this.phrase = Math.max(0, Math.min(11, this.phrase + Math.floor(Math.random() * 5) - 2));
        this.pluck(this.phrase, 0.05, { delay: i * 0.42, len: 4.5, bright: 0.5 });
      }
      if (Math.random() < 0.4) this.pluck(this.phrase % 5 - 5, 0.07, { len: 6, bright: 0.3 });
      this.next = time + 3 + Math.random() * (night > 0.5 ? 6 : 4);
    }
  }

  dispose() {
    this.ctx?.close();
  }
}
