export function createAudioEngine(initialMuted = false) {
  let ctx = null;
  let muted = Boolean(initialMuted);
  let windNode = null;
  let windGain = null;
  let windFilter = null;

  function ensureContext() {
    if (muted) return null;
    if (!ctx && typeof window !== 'undefined') {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        try {
          ctx = new AC();
        } catch {
          return null;
        }
      }
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function unlock() {
    ensureContext();
  }

  function stopContinuous() {
    if (windGain && ctx) {
      try {
        windGain.gain.cancelScheduledValues(ctx.currentTime);
        windGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.03);
      } catch {
        // ignore
      }
    }
    if (windNode) {
      try {
        windNode.stop();
        windNode.disconnect();
      } catch {
        // ignore
      }
      windNode = null;
      windGain = null;
      windFilter = null;
    }
  }

  function setMuted(flag) {
    muted = Boolean(flag);
    if (muted) {
      stopContinuous();
    }
  }

  function isMuted() {
    return muted;
  }

  function playTone({
    freqStart = 440,
    freqEnd = 440,
    duration = 0.12,
    type = 'triangle',
    gainPeak = 0.18,
    delay = 0,
  }) {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freqStart), now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(Math.max(0.001, gainPeak), now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playNoiseBurst({ duration = 0.16, gainPeak = 0.16, filterFreq = 900, delay = 0 }) {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime + delay;
    const bufLen = Math.max(1, Math.floor(c.sampleRate * duration));
    const buf = c.createBuffer(1, bufLen, c.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      ch[i] = Math.random() * 2 - 1;
    }
    const src = c.createBufferSource();
    src.buffer = buf;
    const filt = c.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(filterFreq, now);
    const g = c.createGain();
    g.gain.setValueAtTime(Math.max(0.001, gainPeak), now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filt);
    filt.connect(g);
    g.connect(c.destination);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  function playTap(speedRatio, vehicleId) {
    const r = Math.max(0, Math.min(1.2, speedRatio || 0));
    const base = 220 + r * 420;
    playTone({ freqStart: base, freqEnd: base * 1.38, duration: 0.065, type: 'triangle', gainPeak: 0.16 });
    if (vehicleId === 'yellow_bike' && Math.random() < 0.28) {
      playTone({ freqStart: 1680, freqEnd: 1720, duration: 0.11, type: 'sine', gainPeak: 0.08 });
    } else if (vehicleId === 'delivery_ebike') {
      playTone({ freqStart: 320 + r * 520, freqEnd: 460 + r * 560, duration: 0.07, type: 'sawtooth', gainPeak: 0.06 });
    }
  }

  function playCountdownTick(urgent) {
    playTone({
      freqStart: urgent ? 880 : 620,
      freqEnd: urgent ? 960 : 620,
      duration: 0.08,
      type: 'square',
      gainPeak: urgent ? 0.14 : 0.09,
    });
  }

  function playSlowMoEnter() {
    playTone({ freqStart: 560, freqEnd: 150, duration: 0.28, type: 'sine', gainPeak: 0.18 });
  }

  function playLaunch(rating) {
    if (rating === 'PERFECT') {
      playNoiseBurst({ duration: 0.26, gainPeak: 0.22, filterFreq: 680 });
      playTone({ freqStart: 260, freqEnd: 780, duration: 0.24, type: 'sawtooth', gainPeak: 0.18 });
      playTone({ freqStart: 523, freqEnd: 1046, duration: 0.3, type: 'triangle', gainPeak: 0.2, delay: 0.05 });
    } else if (rating === 'GREAT') {
      playTone({ freqStart: 360, freqEnd: 720, duration: 0.2, type: 'triangle', gainPeak: 0.18 });
      playTone({ freqStart: 540, freqEnd: 810, duration: 0.22, type: 'sine', gainPeak: 0.14, delay: 0.04 });
    } else {
      // Comedic slide-whistle crash + clatter
      playTone({ freqStart: 640, freqEnd: 130, duration: 0.34, type: 'sawtooth', gainPeak: 0.16 });
      playNoiseBurst({ duration: 0.18, gainPeak: 0.18, filterFreq: 1300, delay: 0.06 });
    }
  }

  function playRocketBoost() {
    playNoiseBurst({ duration: 0.55, gainPeak: 0.25, filterFreq: 520 });
    playTone({ freqStart: 140, freqEnd: 920, duration: 0.48, type: 'sawtooth', gainPeak: 0.16 });
  }

  function playBounce(intensity = 0.6) {
    const k = Math.max(0.2, Math.min(1, intensity));
    playTone({ freqStart: 150 + k * 90, freqEnd: 70, duration: 0.14, type: 'sine', gainPeak: 0.18 * k });
    playNoiseBurst({ duration: 0.09, gainPeak: 0.1 * k, filterFreq: 450 });
  }

  function playLandmark(isSpace) {
    if (isSpace) {
      playTone({ freqStart: 660, freqEnd: 1320, duration: 0.18, type: 'sine', gainPeak: 0.14 });
      playTone({ freqStart: 990, freqEnd: 1580, duration: 0.22, type: 'triangle', gainPeak: 0.12, delay: 0.08 });
    } else {
      playTone({ freqStart: 587, freqEnd: 880, duration: 0.14, type: 'triangle', gainPeak: 0.14 });
    }
  }

  function playUnlock() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((n, i) => {
      playTone({ freqStart: n, freqEnd: n, duration: 0.16, type: 'triangle', gainPeak: 0.16, delay: i * 0.075 });
    });
  }

  function updateWind(speedRatio, active) {
    if (!active || muted) {
      if (windNode) stopContinuous();
      return;
    }
    const c = ensureContext();
    if (!c) return;
    if (!windNode) {
      const len = c.sampleRate * 2;
      const buf = c.createBuffer(1, len, c.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = c.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filt = c.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.value = 500;
      filt.Q.value = 1.4;
      const g = c.createGain();
      g.gain.value = 0.001;
      src.connect(filt);
      filt.connect(g);
      g.connect(c.destination);
      src.start();
      windNode = src;
      windFilter = filt;
      windGain = g;
    }
    const r = Math.max(0, Math.min(1.3, speedRatio || 0));
    try {
      windFilter.frequency.setTargetAtTime(360 + r * 900, c.currentTime, 0.08);
      windGain.gain.setTargetAtTime(0.018 + r * 0.045, c.currentTime, 0.08);
    } catch {
      // ignore
    }
  }

  return {
    unlock,
    setMuted,
    isMuted,
    playTap,
    playCountdownTick,
    playSlowMoEnter,
    playLaunch,
    playRocketBoost,
    playBounce,
    playLandmark,
    playUnlock,
    updateWind,
    stopContinuous,
  };
}
