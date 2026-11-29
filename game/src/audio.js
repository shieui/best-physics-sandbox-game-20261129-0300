// audio.js — tiny synthesised sounds, no audio files: a soft thunk when
// something heavy lands, a click when a part is placed, and a little
// arpeggio when a challenge is won. Everything is guarded: if the
// browser refuses audio, the game plays on silently.
export function createAudio() {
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

  function tone(freq, seconds, type, gain) {
    const ac = ensure();
    if (!ac || ac.state === 'suspended') return;
    try {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = type || 'sine';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(gain || 0.08, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + seconds);
      osc.connect(g);
      g.connect(ac.destination);
      osc.start();
      osc.stop(ac.currentTime + seconds);
    } catch {
      // Sound is garnish; never let it break the game.
    }
  }

  return {
    unlock() {
      ensure();
    },
    place() {
      tone(520, 0.07, 'triangle', 0.06);
    },
    thud(strength) {
      if (strength < 0.25) return;
      tone(90 + strength * 40, 0.12, 'sine', Math.min(0.14, strength * 0.1));
    },
    win() {
      [523, 659, 784, 1047].forEach((f, i) => {
        setTimeout(() => tone(f, 0.18, 'triangle', 0.09), i * 90);
      });
    },
  };
}
