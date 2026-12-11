export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private noiseGain: GainNode | null = null;
  private muted = false;

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.5, this.ctx.currentTime, 0.05);
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    try {
      const ctx = new AudioContext();
      this.ctx = ctx;
      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.5;
      master.connect(ctx.destination);
      this.master = master;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 700;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 60;
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      osc.start();
      this.engineOsc = osc;
      this.engineGain = gain;
      this.engineFilter = filter;

      const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 500;
      const ng = ctx.createGain();
      ng.gain.value = 0;
      noise.connect(band);
      band.connect(ng);
      ng.connect(master);
      noise.start();
      this.noiseGain = ng;
    } catch {
      this.ctx = null;
    }
  }

  setEngine(speed: number, throttle: number, roughness: number): void {
    if (!this.ctx || !this.engineOsc || !this.engineGain || !this.engineFilter || !this.noiseGain) return;
    const now = this.ctx.currentTime;
    const ratio = Math.min(1, speed / 260);
    this.engineOsc.frequency.setTargetAtTime(55 + ratio * 150 + throttle * 25, now, 0.08);
    this.engineFilter.frequency.setTargetAtTime(420 + ratio * 1400, now, 0.1);
    this.engineGain.gain.setTargetAtTime(0.045 + throttle * 0.07 + ratio * 0.05, now, 0.1);
    this.noiseGain.gain.setTargetAtTime(Math.min(0.11, ratio * roughness * 0.18), now, 0.1);
  }

  silenceEngine(): void {
    if (!this.ctx || !this.engineGain || !this.noiseGain) return;
    const now = this.ctx.currentTime;
    this.engineGain.gain.setTargetAtTime(0, now, 0.1);
    this.noiseGain.gain.setTargetAtTime(0, now, 0.1);
  }

  private tone(freq: number, duration: number, type: OscillatorType, volume: number, slideTo?: number): void {
    if (!this.ctx || !this.master || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  /** Cambio de marcha: un golpe seco y breve, con el tono según suba o baje. */
  shift(up = true): void {
    this.tone(up ? 240 : 180, 0.075, 'square', 0.06, up ? 150 : 110);
  }

  /** Semáforo en verde: aviso de salida. */
  go(): void {
    this.tone(880, 0.3, 'triangle', 0.18);
    window.setTimeout(() => this.tone(1320, 0.22, 'triangle', 0.14), 100);
  }

  /** Cuenta atrás: pitido corto; el último es más agudo. */
  beep(last = false): void {
    this.tone(last ? 620 : 440, 0.12, 'square', 0.09);
  }

  checkpoint(): void {
    this.tone(660, 0.14, 'triangle', 0.18);
    window.setTimeout(() => this.tone(990, 0.22, 'triangle', 0.16), 90);
  }

  finish(): void {
    [523, 659, 784, 1047].forEach((f, i) => window.setTimeout(() => this.tone(f, 0.3, 'triangle', 0.16), i * 120));
  }

  crash(): void {
    this.tone(120, 0.22, 'sawtooth', 0.22, 45);
  }

  click(): void {
    this.tone(420, 0.06, 'square', 0.07);
  }

  fail(): void {
    [330, 260, 190].forEach((f, i) => window.setTimeout(() => this.tone(f, 0.35, 'sawtooth', 0.12), i * 180));
  }
}
