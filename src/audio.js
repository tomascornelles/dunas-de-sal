const SOUND_NAMES = ['engine', 'hit', 'pickup', 'checkpoint', 'finish', 'fail'];

export function createAudio() {
  let context = null;
  let master = null;
  let engineSource = null;
  let engineGain = null;
  let enabled = true;
  let volume = 0.5;
  const buffers = new Map();

  function ensure() {
    if (!context) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return null;
      context = new AudioContextClass();
      master = context.createGain();
      master.gain.value = volume;
      master.connect(context.destination);
    }
    if (context.state === 'suspended') context.resume();
    return context;
  }

  function tone(frequency, duration, type = 'sine', slideTo = null) {
    const ctx = ensure();
    if (!ctx || !enabled) return;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + duration);
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
    oscillator.connect(gain).connect(master);
    oscillator.start();
    oscillator.stop(ctx.currentTime + duration + 0.02);
  }

  function noise(duration) {
    const ctx = ensure();
    if (!ctx || !enabled) return;
    const length = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    gain.gain.value = 0.25;
    source.buffer = buffer;
    source.connect(gain).connect(master);
    source.start();
  }

  function synth(name) {
    if (name === 'hit') noise(0.18);
    else if (name === 'pickup') tone(880, 0.16, 'sine', 1320);
    else if (name === 'checkpoint') {
      tone(660, 0.12, 'square');
      setTimeout(() => tone(990, 0.16, 'square'), 100);
    } else if (name === 'finish') {
      [523, 659, 784, 1047].forEach((frequency, i) => {
        setTimeout(() => tone(frequency, 0.2, 'triangle'), i * 110);
      });
    } else if (name === 'fail') tone(440, 0.5, 'sawtooth', 180);
  }

  function ensureEngine() {
    const ctx = ensure();
    if (!ctx || engineSource) return;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineGain.connect(master);

    if (buffers.has('engine')) {
      const source = ctx.createBufferSource();
      source.buffer = buffers.get('engine');
      source.loop = true;
      source.connect(engineGain);
      source.start();
      engineSource = source;
    } else {
      const oscillator = ctx.createOscillator();
      oscillator.type = 'sawtooth';
      oscillator.frequency.value = 60;
      oscillator.connect(engineGain);
      oscillator.start();
      engineSource = oscillator;
    }
  }

  return {
    unlock() {
      ensure();
    },
    setEnabled(value) {
      enabled = value;
      if (master && context) master.gain.value = value ? volume : 0;
    },
    setActive(active) {
      if (!context) return;
      if (active) context.resume();
      else context.suspend();
    },
    setVolume(value) {
      volume = value;
      if (master && context && enabled) master.gain.value = value;
    },
    isEnabled() {
      return enabled;
    },
    getVolume() {
      return volume;
    },
    setEngine(speed) {
      if (!enabled || !context) return;
      ensureEngine();
      if (!engineSource) return;
      const magnitude = Math.abs(speed);
      const targetGain = Math.min(0.12, 0.015 + magnitude * 0.0014);
      engineGain.gain.setTargetAtTime(targetGain, context.currentTime, 0.08);
      if (engineSource.frequency) {
        engineSource.frequency.setTargetAtTime(60 + magnitude * 2.2, context.currentTime, 0.08);
      } else {
        engineSource.playbackRate.setTargetAtTime(0.8 + magnitude / 100, context.currentTime, 0.08);
      }
    },
    play(name) {
      if (!enabled || !SOUND_NAMES.includes(name)) return;
      if (buffers.has(name) && name !== 'engine') {
        const ctx = ensure();
        if (!ctx) return;
        const source = ctx.createBufferSource();
        source.buffer = buffers.get(name);
        source.connect(master);
        source.start();
        return;
      }
      synth(name);
    },
    async loadOverrides(records) {
      const ctx = ensure();
      if (!ctx) return;
      for (const record of records) {
        if (!record.id.startsWith('sound-')) continue;
        const name = record.id.slice(6);
        if (!SOUND_NAMES.includes(name)) continue;
        try {
          const data = await record.blob.arrayBuffer();
          buffers.set(name, await ctx.decodeAudioData(data));
        } catch (error) {
          console.error(`No se pudo decodificar ${record.id}`, error);
        }
      }
    },
  };
}
