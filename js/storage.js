(function (root) {
  'use strict';

  const STORAGE_KEY = 'magma_caliper_save_v1';
  const TOTAL_LEVELS = 10;

  function createDefaultState() {
    return {
      unlockedLevel: 1,
      lastPlayedLevel: 1,
      completedLevels: {}, // { [levelId]: { bestScore, bestTime, tokensCollected, maxTokens, accuracy } }
      soundEnabled: true
    };
  }

  // Clamps and validates persisted save fields so corrupted localStorage data cannot break progression.
  function sanitizeState(raw) {
    const def = createDefaultState();
    if (!raw || typeof raw !== 'object') return def;

    const unlocked = Number.isInteger(raw.unlockedLevel)
      ? Math.max(1, Math.min(TOTAL_LEVELS, raw.unlockedLevel))
      : 1;
    const lastPlayed = Number.isInteger(raw.lastPlayedLevel)
      ? Math.max(1, Math.min(unlocked, raw.lastPlayedLevel))
      : 1;

    const completed = {};
    if (raw.completedLevels && typeof raw.completedLevels === 'object') {
      for (let i = 1; i <= TOTAL_LEVELS; i++) {
        const entry = raw.completedLevels[i];
        if (entry && typeof entry === 'object') {
          completed[i] = {
            bestScore: Math.max(0, Number(entry.bestScore) || 0),
            bestTime: Math.max(0, Number(entry.bestTime) || 0),
            tokensCollected: Math.max(0, Number(entry.tokensCollected) || 0),
            maxTokens: Math.max(0, Number(entry.maxTokens) || 0),
            accuracy: Math.max(0, Math.min(100, Number(entry.accuracy) || 0))
          };
        }
      }
    }

    return {
      unlockedLevel: unlocked,
      lastPlayedLevel: lastPlayed,
      completedLevels: completed,
      soundEnabled: typeof raw.soundEnabled === 'boolean' ? raw.soundEnabled : true
    };
  }


  const api = { createDefaultState, sanitizeState, STORAGE_KEY, TOTAL_LEVELS };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; }
  root.MagmaCaliper = root.MagmaCaliper || {};
  root.MagmaCaliper.Storage = api;
})(typeof window !== 'undefined' ? window : globalThis);