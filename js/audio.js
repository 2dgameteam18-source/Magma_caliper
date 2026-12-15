(function (root) {
  'use strict';

  // Procedural Web Audio synthesizer; silently degrades when audio hardware or API is absent.
  function createAudioManager(initialEnabled) {
    let enabled = initialEnabled !== false;
    let ctx = null;
    let masterGain = null;
    let ambienceNode = null;
    let ambienceGain = null;
    let ambienceRunning = false;

    // Browser autoplay policies require creating/resuming AudioContext after a user gesture.
    function ensureContext() {
      if (!enabled) return null;
      if (ctx) {
        if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
          ctx.resume().catch(function () {});
        }
        return ctx;
      }
      try {
        const AudioCtx = root.AudioContext || root.webkitAudioContext;
        if (!AudioCtx) return null;
        ctx = new AudioCtx();
        masterGain = ctx.createGain();
        masterGain.gain.value = enabled ? 0.35 : 0;
        masterGain.connect(ctx.destination);
        return ctx;
      } catch (_err) {
        ctx = null;
        return null;
      }
    }

    function playTone(freq, duration, type, volume, freqEnd) {
      if (!enabled) return;
      const ac = ensureContext();
      if (!ac || !masterGain) return;
      try {
        const now = ac.currentTime;
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = type || 'sine';
        osc.frequency.setValueAtTime(freq, now);
        if (freqEnd) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
        }
        gain.gain.setValueAtTime(volume ?? 0.25, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
        osc.connect(gain);
        gain.connect(masterGain);
        osc.start(now);
        osc.stop(now + duration + 0.02);
      } catch (_err) {}
    }

    // Filtered noise burst used for footsteps, lava splashes, wind gusts, and vent eruptions.
    function playNoiseBurst(duration, filterFreq, volume) {
      if (!enabled) return;
      const ac = ensureContext();
      if (!ac || !masterGain) return;
      try {
        const sampleCount = Math.max(1, Math.floor(ac.sampleRate * duration));
        const buffer = ac.createBuffer(1, sampleCount, ac.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < sampleCount; i++) {
          data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
        }
        const src = ac.createBufferSource();
        src.buffer = buffer;

        const filter = ac.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = filterFreq || 600;

        const gain = ac.createGain();
        gain.gain.value = volume ?? 0.2;

        src.connect(filter);
        filter.connect(gain);
        gain.connect(masterGain);
        src.start();
      } catch (_err) {}
    }

    // Generates a looping brown-noise volcanic rumble passed through a 180 Hz low-pass filter.
    function startAmbience() {
      if (!enabled || ambienceRunning) return;
      const ac = ensureContext();
      if (!ac || !masterGain) return;
      try {
        const seconds = 2;
        const sampleCount = ac.sampleRate * seconds;
        const buffer = ac.createBuffer(1, sampleCount, ac.sampleRate);
        const data = buffer.getChannelData(0);
        let lastOut = 0;
        for (let i = 0; i < sampleCount; i++) {
          const white = Math.random() * 2 - 1;
          lastOut = (lastOut + 0.03 * white) / 1.03;
          data[i] = lastOut * 2.5;
        }
        const src = ac.createBufferSource();
        src.buffer = buffer;
        src.loop = true;

        const filter = ac.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 180;

        const gain = ac.createGain();
        gain.gain.value = 0.14;

        src.connect(filter);
        filter.connect(gain);
        gain.connect(masterGain);
        src.start();

        ambienceNode = src;
        ambienceGain = gain;
        ambienceRunning = true;
      } catch (_err) {}
    }

    function stopAmbience() {
      if (!ambienceRunning) return;
      try {
        if (ambienceNode) ambienceNode.stop();
      } catch (_err) {}
      ambienceNode = null;
      ambienceGain = null;
      ambienceRunning = false;
    }

    function setEnabled(nextEnabled) {
      enabled = Boolean(nextEnabled);
      if (masterGain && ctx) {
        masterGain.gain.setValueAtTime(enabled ? 0.35 : 0, ctx.currentTime);
      }
      if (!enabled) {
        stopAmbience();
      } else {
        startAmbience();
      }
    }

    function isEnabled() {
      return enabled;
    }

    return {
      isEnabled,
      setEnabled,
      unlock: function () {
        if (enabled) {
          ensureContext();
          startAmbience();
        }
      },
      startAmbience,
      stopAmbience,
      playJump: function () {
        playTone(210, 0.14, 'square', 0.16, 460);
      },
      playLand: function () {
        playNoiseBurst(0.08, 280, 0.12);
      },
      playToken: function () {
        playTone(660, 0.09, 'triangle', 0.22, 880);
        setTimeout(function () { playTone(990, 0.14, 'sine', 0.22, 1320); }, 55);
      },
      playCaliperTick: function () {
        playTone(1200, 0.025, 'triangle', 0.08, 950);
      },
      playCorrectMeasurement: function () {
        playTone(523.25, 0.1, 'triangle', 0.22);
        setTimeout(function () { playTone(659.25, 0.15, 'triangle', 0.22); }, 80);
      },
      playIncorrectMeasurement: function () {
        playTone(190, 0.18, 'sawtooth', 0.2, 130);
      },
      playAccept: function () {
        playTone(523.25, 0.09, 'sine', 0.2);
        setTimeout(function () { playTone(659.25, 0.09, 'sine', 0.2); }, 70);
        setTimeout(function () { playTone(783.99, 0.16, 'sine', 0.24); }, 140);
      },
      playReject: function () {
        playTone(440, 0.09, 'triangle', 0.2);
        setTimeout(function () { playTone(587.33, 0.14, 'triangle', 0.22); }, 70);
      },
      playLavaHit: function () {
        playNoiseBurst(0.32, 420, 0.3);
        playTone(150, 0.28, 'sawtooth', 0.22, 65);
      },
      playVentWarn: function () {
        playNoiseBurst(0.18, 700, 0.08);
      },
      playVentErupt: function () {
        playNoiseBurst(0.35, 950, 0.25);
        playTone(110, 0.25, 'sawtooth', 0.16, 75);
      },
      playWind: function () {
        playNoiseBurst(0.45, 520, 0.07);
      },
      playCheckpoint: function () {
        playTone(440, 0.1, 'sine', 0.2);
        setTimeout(function () { playTone(880, 0.2, 'sine', 0.22); }, 80);
      },
      playLevelComplete: function () {
        [523.25, 659.25, 783.99, 1046.5].forEach(function (f, idx) {
          setTimeout(function () { playTone(f, 0.18, 'triangle', 0.24); }, idx * 95);
        });
      },
      playGameOver: function () {
        [330, 277.18, 220, 164.81].forEach(function (f, idx) {
          setTimeout(function () { playTone(f, 0.22, 'sawtooth', 0.18); }, idx * 130);
        });
      },
      playVictory: function () {
        [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach(function (f, idx) {
          setTimeout(function () { playTone(f, 0.24, 'triangle', 0.26); }, idx * 110);
        });
      }
    };
  }

  const api = { createAudioManager };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.MagmaCaliper = root.MagmaCaliper || {};
  root.MagmaCaliper.Audio = api;
})(typeof window !== 'undefined' ? window : globalThis);
