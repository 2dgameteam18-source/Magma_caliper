(function (root) {
  'use strict';

  // Controls DOM overlays, HUD readouts, level selection grid, and station feedback panels.
  function createUIController(handlers) {
    const els = {
      hud: document.getElementById('hud'),
      hudLevelName: document.getElementById('hud-level-name'),
      hudLives: document.getElementById('hud-lives'),
      hudScore: document.getElementById('hud-score'),
      hudTokens: document.getElementById('hud-tokens'),
      hudObjectives: document.getElementById('hud-objectives'),
      hudTarget: document.getElementById('hud-target'),
      hudAccuracy: document.getElementById('hud-accuracy'),
      hudStatus: document.getElementById('hud-status'),
      btnHudSound: document.getElementById('btn-hud-sound'),
      btnHudPause: document.getElementById('btn-hud-pause'),
      toast: document.getElementById('toast-banner'),

      screens: {
        MAIN_MENU: document.getElementById('screen-main-menu'),
        HOW_TO_PLAY: document.getElementById('screen-how-to-play'),
        LEVEL_SELECT: document.getElementById('screen-level-select'),
        RESET_CONFIRM: document.getElementById('screen-reset-confirm'),
        MEASUREMENT_STATION: document.getElementById('screen-station'),
        PAUSED: document.getElementById('screen-pause'),
        LEVEL_COMPLETE: document.getElementById('screen-level-complete'),
        GAME_OVER: document.getElementById('screen-game-over'),
        FINAL_VICTORY: document.getElementById('screen-victory')
      },

      btnPlayGame: document.getElementById('btn-play-game'),
      btnContinue: document.getElementById('btn-continue'),
      btnLevelSelect: document.getElementById('btn-level-select'),
      btnHowToPlay: document.getElementById('btn-how-to-play'),
      btnMenuSound: document.getElementById('btn-menu-sound'),
      menuFooterStats: document.getElementById('menu-footer-stats'),

      btnHowtoBack: document.getElementById('btn-howto-back'),
      levelGrid: document.getElementById('level-grid'),
      levelSelectSummary: document.getElementById('level-select-summary'),
      btnResetProgress: document.getElementById('btn-reset-progress'),
      btnLevelsBack: document.getElementById('btn-levels-back'),
      btnConfirmReset: document.getElementById('btn-confirm-reset'),
      btnCancelReset: document.getElementById('btn-cancel-reset'),

      stationName: document.getElementById('station-name'),
      stationProgressTitle: document.getElementById('station-progress-title'),
      stationTimer: document.getElementById('station-timer'),
      stationAttempts: document.getElementById('station-attempts'),
      btnStationClose: document.getElementById('btn-station-close'),
      specPartName: document.getElementById('spec-part-name'),
      specTarget: document.getElementById('spec-target'),
      specTolerance: document.getElementById('spec-tolerance'),
      specRange: document.getElementById('spec-range'),
      specReading: document.getElementById('spec-reading'),
      stationFeedback: document.getElementById('station-feedback'),
      btnMeasure: document.getElementById('btn-measure'),
      btnSortAccept: document.getElementById('btn-sort-accept'),
      btnSortReject: document.getElementById('btn-sort-reject'),

      pauseLevelLabel: document.getElementById('pause-level-label'),
      btnResume: document.getElementById('btn-resume'),
      btnPauseRestart: document.getElementById('btn-pause-restart'),
      btnPauseSound: document.getElementById('btn-pause-sound'),
      btnPauseMenu: document.getElementById('btn-pause-menu'),

      completeTitle: document.getElementById('complete-title'),
      completeStats: document.getElementById('complete-stats'),
      btnNextLevel: document.getElementById('btn-next-level'),
      btnCompleteReplay: document.getElementById('btn-complete-replay'),
      btnCompleteMenu: document.getElementById('btn-complete-menu'),

      gameoverReason: document.getElementById('gameover-reason'),
      gameoverStats: document.getElementById('gameover-stats'),
      btnGameoverRetry: document.getElementById('btn-gameover-retry'),
      btnGameoverMenu: document.getElementById('btn-gameover-menu'),

      victoryStats: document.getElementById('victory-stats'),
      victoryLevelsList: document.getElementById('victory-levels-list'),
      btnVictoryAgain: document.getElementById('btn-victory-again'),
      btnVictoryMenu: document.getElementById('btn-victory-menu')
    };

    let toastTimer = null;

    // Blur clicked buttons so pressing SPACE to jump never re-activates the last focused UI button.
    function blurButton(evt) {
      if (evt && evt.currentTarget && typeof evt.currentTarget.blur === 'function') {
        evt.currentTarget.blur();
      }
    }

    // Shows the active screen overlay and displays the gameplay HUD only during active play/stations.
    function showScreen(stateName, showResetModal) {
      Object.keys(els.screens).forEach(function (key) {
        const el = els.screens[key];
        if (!el) return;
        if (key === stateName || (showResetModal && key === 'RESET_CONFIRM')) {
          el.classList.remove('hidden');
        } else {
          el.classList.add('hidden');
        }
      });

      const showHud = stateName === 'PLAYING' || stateName === 'MEASUREMENT_STATION';
      els.hud.classList.toggle('hidden', !showHud);
    }

    function showToast(text, durationMs) {
      if (!els.toast) return;
      els.toast.textContent = text;
      els.toast.classList.remove('hidden');
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(function () {
        els.toast.classList.add('hidden');
      }, durationMs || 2400);
    }

    function updateSoundButtons(enabled) {
      const label = enabled ? 'SOUND: ON' : 'SOUND: OFF';
      if (els.btnMenuSound) els.btnMenuSound.textContent = label;
      if (els.btnPauseSound) els.btnPauseSound.textContent = label;
      if (els.btnHudSound) els.btnHudSound.textContent = enabled ? '🔊' : '🔇';
    }

    function updateMainMenu(storage) {
      const hasSave = storage.hasSavedProgress();
      const saveState = storage.getState();
      const totals = storage.getTotals();
      els.btnContinue.classList.toggle('hidden', !hasSave);
      if (hasSave) {
        els.btnContinue.textContent = 'CONTINUE (LEVEL ' + saveState.lastPlayedLevel + ')';
      }
      els.menuFooterStats.textContent = hasSave
        ? 'Cleared: ' + totals.completedCount + '/10 Levels  •  Best Score: ' + totals.totalScore + '  •  Tokens: ' + totals.totalTokens
        : '10 Volcanic Caverns • Precision 0.05 mm Vernier Mechanics';
    }

    return { showScreen, showToast, updateSoundButtons, updateMainMenu };
  }
  const api = { createUIController };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.MagmaCaliper = root.MagmaCaliper || {};
  root.MagmaCaliper.UI = api;
})(typeof window !== 'undefined' ? window : globalThis);