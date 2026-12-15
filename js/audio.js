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

    return { isEnabled, setEnabled, startAmbience, stopAmbience };
  }
  const api = { createAudioManager };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.MagmaCaliper = root.MagmaCaliper || {};
  root.MagmaCaliper.Audio = api;
})(typeof window !== 'undefined' ? window : globalThis);