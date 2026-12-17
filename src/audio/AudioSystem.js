/**
 * Procedural Web Audio API soundscape & tactile maritime SFX for Pruva.
 * Produces ocean waves, gulls, VHF radio clicks, ship foghorns, telegraph bells,
 * rope creaks, crane winches, diesel engines, and coin chimes without external audio files.
 */
export class AudioSystem {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.sfxGain = null;
    this.ambienceGain = null;
    this.muted = false;
    this.started = false;
    this._noiseBuffer = null;
    this._gullTimer = 4.0;
  }

  unlock() {
    if (this.started) {
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0.0 : 0.7;
    this.masterGain.connect(this.ctx.destination);

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 0.85;
    this.sfxGain.connect(this.masterGain);

    this.ambienceGain = this.ctx.createGain();
    this.ambienceGain.gain.value = 0.24;
    this.ambienceGain.connect(this.masterGain);

    this._noiseBuffer = this._createNoiseBuffer(3.0);
    this._startOceanAmbience();
    this.started = true;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0.0 : 0.7, this.ctx.currentTime, 0.05);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  _createNoiseBuffer(seconds) {
    const length = Math.floor(this.ctx.sampleRate * seconds);
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // Soft pink-ish filtered noise
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.15;
    }
    return buffer;
  }

  _startOceanAmbience() {
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 340;
    filter.Q.value = 0.7;

    // Gentle wave swell LFO modulating filter & gain
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.13;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 180;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);

    src.connect(filter);
    filter.connect(this.ambienceGain);
    src.start();
    lfo.start();
  }

  update(dt) {
    if (!this.started || this.muted || !this.ctx) return;
    this._gullTimer -= dt;
    if (this._gullTimer <= 0) {
      this._gullTimer = 9 + Math.random() * 14;
      this.playSeagull();
    }
  }

  playSeagull() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const cries = 1 + (Math.random() > 0.45 ? 1 : 0);
    for (let i = 0; i < cries; i++) {
      const start = t + i * 0.22;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      const base = 1350 + Math.random() * 350;
      osc.frequency.setValueAtTime(base, start);
      osc.frequency.exponentialRampToValueAtTime(base * 1.32, start + 0.06);
      osc.frequency.exponentialRampToValueAtTime(base * 0.78, start + 0.17);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.045, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.19);

      osc.connect(gain);
      gain.connect(this.ambienceGain);
      osc.start(start);
      osc.stop(start + 0.2);
    }
  }

  playRadioCall() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    // Brief VHF squelch burst
    const squelch = this.ctx.createBufferSource();
    squelch.buffer = this._noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 1800;
    bp.Q.value = 2.0;
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.14, t);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    squelch.connect(bp);
    bp.connect(sg);
    sg.connect(this.sfxGain);
    squelch.start(t);
    squelch.stop(t + 0.1);

    // Two-tone maritime dispatch chime
    [660, 880].forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, t + 0.08 + idx * 0.09);
      g.gain.setValueAtTime(0.0001, t + 0.08 + idx * 0.09);
      g.gain.linearRampToValueAtTime(0.11, t + 0.095 + idx * 0.09);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28 + idx * 0.09);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t + 0.08 + idx * 0.09);
      osc.stop(t + 0.32 + idx * 0.09);
    });
  }

  playHorn(shipClass = "tug") {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const baseFreq =
      shipClass === "container" || shipClass === "bulk"
        ? 92
        : shipClass === "tanker"
        ? 106
        : shipClass === "coaster"
        ? 138
        : 185;
    const duration = shipClass === "tug" ? 0.32 : 0.68;

    [1.0, 1.498].forEach((ratio, idx) => {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(baseFreq * ratio, t);
      osc.frequency.linearRampToValueAtTime(baseFreq * ratio * 0.985, t + duration);

      filter.type = "lowpass";
      filter.frequency.value = baseFreq * 4.2;

      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(idx === 0 ? 0.14 : 0.08, t + 0.06);
      g.gain.setValueAtTime(idx === 0 ? 0.14 : 0.08, t + duration * 0.7);
      g.gain.exponentialRampToValueAtTime(0.0001, t + duration);

      osc.connect(filter);
      filter.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + duration + 0.04);
    });
  }

  playOrderConfirm() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    // Crisp brass telegraph click + bell ping
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(980, t);
    osc.frequency.exponentialRampToValueAtTime(1420, t + 0.04);
    g.gain.setValueAtTime(0.11, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.14);
  }

  playSelect() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(680, t + 0.045);
    g.gain.setValueAtTime(0.07, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.08);
  }

  playRopeTie() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(210, t);
    osc.frequency.exponentialRampToValueAtTime(95, t + 0.12);
    g.gain.setValueAtTime(0.14, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.15);
  }

  playCargoDrop() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(58, t + 0.14);
    g.gain.setValueAtTime(0.16, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.18);
  }

  playFuelPump() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(420, t);
    osc.frequency.linearRampToValueAtTime(640, t + 0.18);
    g.gain.setValueAtTime(0.09, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.23);
  }

  playCashEarned() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    [784, 987.77, 1318.5].forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      const st = t + i * 0.065;
      osc.frequency.setValueAtTime(f, st);
      g.gain.setValueAtTime(0.0001, st);
      g.gain.linearRampToValueAtTime(0.13, st + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, st + 0.34);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(st);
      osc.stop(st + 0.35);
    });
  }

  playWarning() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    [290, 220].forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sawtooth";
      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 600;
      const st = t + i * 0.12;
      osc.frequency.setValueAtTime(f, st);
      g.gain.setValueAtTime(0.09, st);
      g.gain.exponentialRampToValueAtTime(0.0001, st + 0.15);
      osc.connect(filter);
      filter.connect(g);
      g.connect(this.sfxGain);
      osc.start(st);
      osc.stop(st + 0.16);
    });
  }
}
