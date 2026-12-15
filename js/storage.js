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

  // Manages localStorage persistence, level unlocks (1..10), best stats, and confirmed resets.
  function createStorageManager(storageBackend) {
    function getBackend() {
      if (storageBackend) return storageBackend;
      try {
        return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
      } catch (_err) {
        return null;
      }
    }

    let state = load();

    function load() {
      const backend = getBackend();
      if (!backend) return createDefaultState();
      try {
        const text = backend.getItem(STORAGE_KEY);
        if (!text) return createDefaultState();
        return sanitizeState(JSON.parse(text));
      } catch (_err) {
        return createDefaultState();
      }
    }

    function save() {
      const backend = getBackend();
      if (!backend) return false;
      try {
        backend.setItem(STORAGE_KEY, JSON.stringify(state));
        return true;
      } catch (_err) {
        return false;
      }
    }

    function getState() {
      return state;
    }

    function isLevelUnlocked(levelId) {
      return levelId >= 1 && levelId <= state.unlockedLevel;
    }

    function isLevelCompleted(levelId) {
      return Boolean(state.completedLevels[levelId]);
    }

    function hasSavedProgress() {
      return state.unlockedLevel > 1 || Object.keys(state.completedLevels).length > 0;
    }

    function setLastPlayedLevel(levelId) {
      if (isLevelUnlocked(levelId)) {
        state.lastPlayedLevel = levelId;
        save();
      }
    }

    // Keeps only the player's highest score, fastest time, and most tokens per cleared level.
    function recordLevelCompletion(levelId, stats) {
      const prev = state.completedLevels[levelId];
      const score = Math.max(0, Math.round(stats.score || 0));
      const timeSec = Math.max(0, Number(stats.timeSec) || 0);
      const tokens = Math.max(0, Number(stats.tokensCollected) || 0);
      const maxTokens = Math.max(tokens, Number(stats.maxTokens) || 0);
      const accuracy = Math.max(0, Math.min(100, Math.round(stats.accuracy ?? 100)));

      state.completedLevels[levelId] = {
        bestScore: prev ? Math.max(prev.bestScore, score) : score,
        bestTime: prev && prev.bestTime > 0 ? Math.min(prev.bestTime, timeSec) : timeSec,
        tokensCollected: prev ? Math.max(prev.tokensCollected, tokens) : tokens,
        maxTokens: prev ? Math.max(prev.maxTokens, maxTokens) : maxTokens,
        accuracy: prev ? Math.max(prev.accuracy, accuracy) : accuracy
      };

      if (levelId >= state.unlockedLevel && levelId < TOTAL_LEVELS) {
        state.unlockedLevel = levelId + 1;
      }
      state.lastPlayedLevel = Math.min(TOTAL_LEVELS, Math.max(state.lastPlayedLevel, Math.min(levelId + 1, TOTAL_LEVELS)));
      save();
      return state;
    }

    function getTotals() {
      let totalScore = 0;
      let totalTokens = 0;
      let totalTime = 0;
      let completedCount = 0;
      for (let i = 1; i <= TOTAL_LEVELS; i++) {
        const entry = state.completedLevels[i];
        if (entry) {
          completedCount++;
          totalScore += entry.bestScore;
          totalTokens += entry.tokensCollected;
          totalTime += entry.bestTime;
        }
      }
      return { totalScore, totalTokens, totalTime, completedCount };
    }

    function setSoundEnabled(enabled) {
      state.soundEnabled = Boolean(enabled);
      save();
    }

    // Preserves the user's sound mute preference when clearing campaign progress.
    function resetProgress() {
      const keepSound = state.soundEnabled;
      state = createDefaultState();
      state.soundEnabled = keepSound;
      save();
      return state;
    }

    return {
      STORAGE_KEY,
      TOTAL_LEVELS,
      load,
      save,
      getState,
      isLevelUnlocked,
      isLevelCompleted,
      hasSavedProgress,
      setLastPlayedLevel,
      recordLevelCompletion,
      getTotals,
      setSoundEnabled,
      resetProgress
    };
  }

  const api = { createStorageManager, createDefaultState, STORAGE_KEY, TOTAL_LEVELS };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.MagmaCaliper = root.MagmaCaliper || {};
  root.MagmaCaliper.Storage = api;
})(typeof window !== 'undefined' ? window : globalThis);
