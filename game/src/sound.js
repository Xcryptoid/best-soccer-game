// Tiny synthesised match sounds (WebAudio, no files): a kick thump, the referee's
// whistle and a crowd swell for a goal. Everything is guarded: with no audio device,
// or before the first user gesture, the game simply stays silent.
export function createSound() {
  let ctx = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      return null;
    }
    return ctx;
  }

  function thump() {
    const ac = ensure();
    if (!ac) return;
    try {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(160, ac.currentTime);
      osc.frequency.exponentialRampToValueAtTime(55, ac.currentTime + 0.09);
      gain.gain.setValueAtTime(0.25, ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.12);
      osc.connect(gain).connect(ac.destination);
      osc.start();
      osc.stop(ac.currentTime + 0.13);
    } catch {
      // Sound is garnish; a failure never stops the match.
    }
  }

  function whistle(times) {
    const ac = ensure();
    if (!ac) return;
    try {
      for (let i = 0; i < times; i += 1) {
        const start = ac.currentTime + i * 0.28;
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(2350, start);
        osc.frequency.setValueAtTime(1950, start + 0.1);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.08, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.24);
        osc.connect(gain).connect(ac.destination);
        osc.start(start);
        osc.stop(start + 0.25);
      }
    } catch {
      // Sound is garnish; a failure never stops the match.
    }
  }

  function cheer() {
    const ac = ensure();
    if (!ac) return;
    try {
      const length = Math.floor(ac.sampleRate * 1.4);
      const buffer = ac.createBuffer(1, length, ac.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      const source = ac.createBufferSource();
      source.buffer = buffer;
      const filter = ac.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 900;
      filter.Q.value = 0.6;
      const gain = ac.createGain();
      gain.gain.setValueAtTime(0.22, ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 1.4);
      source.connect(filter).connect(gain).connect(ac.destination);
      source.start();
    } catch {
      // Sound is garnish; a failure never stops the match.
    }
  }

  return {
    /** Resume the audio device after a user gesture (browsers block it before one). */
    unlock() {
      const ac = ensure();
      if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
    },
    kick: thump,
    tackle: thump,
    goal() {
      cheer();
      whistle(1);
    },
    fullTime() {
      whistle(3);
    },
  };
}
