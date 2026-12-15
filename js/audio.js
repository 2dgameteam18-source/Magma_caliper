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

    return { isEnabled: function () { return enabled; }, playTone, playNoiseBurst };
  }
  const api = { createAudioManager };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.MagmaCaliper = root.MagmaCaliper || {};
  root.MagmaCaliper.Audio = api;
})(typeof window !== 'undefined' ? window : globalThis);