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

    // Builds all 10 cavern tiles, locking levels beyond unlockedLevel while keeping cleared levels replayable.
    function renderLevelSelect(summaries, storage) {
      const totals = storage.getTotals();
      const saveState = storage.getState();
      els.levelSelectSummary.textContent = totals.completedCount + '/10 Cleared • ' + totals.totalTokens + ' Tokens';
      els.levelGrid.innerHTML = '';

      summaries.forEach(function (lvl) {
        const unlocked = storage.isLevelUnlocked(lvl.id);
        const completed = saveState.completedLevels[lvl.id];

        const btn = document.createElement('button');
        btn.className = 'level-tile' + (unlocked ? '' : ' locked') + (completed ? ' completed' : '');
        btn.disabled = !unlocked;
        btn.dataset.levelId = String(lvl.id);

        const statusBadge = completed ? '✔ CLEARED' : unlocked ? '▶ UNLOCKED' : '🔒 LOCKED';
        const scoreLine = completed
          ? 'Best: ' + completed.bestScore + ' pts • ' + completed.tokensCollected + '/' + lvl.tokenCount + ' tok'
          : lvl.challengeCount + ' challenges • ' + lvl.tokenCount + ' tokens';

        btn.innerHTML =
          '<div class="level-num">LEVEL ' + lvl.id + ' • ' + statusBadge + '</div>' +
          '<div class="level-tile-name">' + lvl.name + '</div>' +
          '<div class="level-diff">' + lvl.difficulty + '</div>' +
          '<div class="level-meta">' + scoreLine + '</div>';

        btn.addEventListener('click', function (e) {
          blurButton(e);
          if (unlocked && handlers.onSelectLevel) {
            handlers.onSelectLevel(lvl.id);
          }
        });
        els.levelGrid.appendChild(btn);
      });
    }

    function updateHUD(data) {
      els.hudLevelName.textContent = data.levelId + '. ' + data.levelName;
      let hearts = '';
      for (let i = 0; i < data.maxLives; i++) {
        hearts += i < data.lives ? '♥' : '♡';
      }
      els.hudLives.textContent = hearts;
      els.hudScore.textContent = String(data.score);
      els.hudTokens.textContent = data.tokensCollected + ' / ' + data.totalTokens;
      els.hudObjectives.textContent = data.doneChallenges + ' / ' + data.totalChallenges + ' Challenges';
      els.hudTarget.textContent = data.nextSpecText;
      els.hudAccuracy.textContent = data.accuracy + '%';

      if (data.gateOpen) {
        els.hudStatus.textContent = 'PORTAL OPEN';
        els.hudStatus.className = 'hud-value status-open';
      } else {
        els.hudStatus.textContent = 'GATE LOCKED';
        els.hudStatus.className = 'hud-value status-locked';
      }
    }

    function updateStationUI(info) {
      els.stationName.textContent = info.stationName.toUpperCase();
      els.stationProgressTitle.textContent = 'Component ' + info.indexDisplay + ' of ' + info.totalInStation;
      els.specPartName.textContent = info.challenge.partName;
      els.specTarget.textContent = info.challenge.targetMm.toFixed(2) + ' mm';
      els.specTolerance.textContent = '±' + info.challenge.toleranceMm.toFixed(2) + ' mm';
      const minMm = (info.challenge.targetMm - info.challenge.toleranceMm).toFixed(2);
      const maxMm = (info.challenge.targetMm + info.challenge.toleranceMm).toFixed(2);
      els.specRange.textContent = minMm + ' – ' + maxMm + ' mm';
      els.specReading.textContent = info.readingMm.toFixed(2) + ' mm';

      if (info.timeRemaining > 0) {
        els.stationTimer.classList.remove('hidden');
        els.stationTimer.textContent = 'TIME: ' + Math.ceil(info.timeRemaining) + 's';
      } else {
        els.stationTimer.classList.add('hidden');
      }

      if (info.challenge.maxAttempts > 0) {
        els.stationAttempts.classList.remove('hidden');
        els.stationAttempts.textContent = 'ATTEMPTS: ' + info.attemptsLeft + '/' + info.challenge.maxAttempts;
      } else {
        els.stationAttempts.classList.add('hidden');
      }

      els.btnMeasure.disabled = info.measured;
      els.btnSortAccept.disabled = !info.measured;
      els.btnSortReject.disabled = !info.measured;
    }

    function updateStationReading(mm) {
      els.specReading.textContent = mm.toFixed(2) + ' mm';
    }

    function setStationFeedback(type, message) {
      els.stationFeedback.className = 'station-feedback ' + (type || 'info');
      els.stationFeedback.textContent = message;
    }

    function renderStatBoxes(container, items) {
      container.innerHTML = items
        .map(function (item) {
          return '<div class="stat-box"><span class="stat-label">' + item.label + '</span><span class="stat-val">' + item.value + '</span></div>';
        })
        .join('');
    }

    function showLevelComplete(stats) {
      els.completeTitle.textContent = 'LEVEL ' + stats.levelId + ' CLEARED!';
      renderStatBoxes(els.completeStats, [
        { label: 'LEVEL SCORE', value: stats.score },
        { label: 'TOKENS COLLECTED', value: stats.tokensCollected + ' / ' + stats.maxTokens },
        { label: 'ACCURACY', value: stats.accuracy + '%' },
        { label: 'CLEAR TIME', value: stats.timeSec.toFixed(1) + 's' }
      ]);
      els.btnNextLevel.classList.toggle('hidden', stats.levelId >= 10);
      showScreen('LEVEL_COMPLETE');
    }

    function showGameOver(stats) {
      els.gameoverReason.textContent = stats.reason || 'You lost all lives in the volcanic foundry.';
      renderStatBoxes(els.gameoverStats, [
        { label: 'LEVEL', value: stats.levelId + '. ' + stats.levelName },
        { label: 'SCORE', value: stats.score },
        { label: 'CHALLENGES', value: stats.doneChallenges + ' / ' + stats.totalChallenges },
        { label: 'TOKENS', value: stats.tokensCollected + ' / ' + stats.maxTokens }
      ]);
      showScreen('GAME_OVER');
    }

    function showFinalVictory(summaries, storage, runStats) {
      const totals = storage.getTotals();
      const saveState = storage.getState();
      const totalScore = Math.max(totals.totalScore, runStats.totalRunScore || 0);
      const totalTokens = totals.totalTokens;
      const totalTime = totals.totalTime > 0 ? totals.totalTime : (runStats.totalRunTime || 0);

      renderStatBoxes(els.victoryStats, [
        { label: 'TOTAL SCORE', value: totalScore },
        { label: 'TOTAL TOKENS', value: totalTokens },
        { label: 'LEVELS CLEARED', value: '10 / 10' },
        { label: 'TOTAL TIME', value: totalTime.toFixed(1) + 's' }
      ]);

      els.victoryLevelsList.innerHTML = summaries
        .map(function (lvl) {
          const entry = saveState.completedLevels[lvl.id];
          const scoreText = entry ? entry.bestScore + ' pts' : 'Cleared';
          return (
            '<div class="victory-level-chip">' +
            '<strong>✔ L' + lvl.id + ': ' + lvl.name + '</strong>' +
            '<span>' + scoreText + '</span>' +
            '</div>'
          );
        })
        .join('');

      showScreen('FINAL_VICTORY');
    }

    function bindEvents() {
      const bindClick = function (el, fn) {
        if (!el) return;
        el.addEventListener('click', function (e) {
          blurButton(e);
          fn();
        });
      };

      bindClick(els.btnPlayGame, handlers.onPlayGame);
      bindClick(els.btnContinue, handlers.onContinue);
      bindClick(els.btnLevelSelect, handlers.onOpenLevelSelect);
      bindClick(els.btnHowToPlay, handlers.onOpenHowToPlay);
      bindClick(els.btnMenuSound, handlers.onToggleSound);
      bindClick(els.btnHudSound, handlers.onToggleSound);
      bindClick(els.btnPauseSound, handlers.onToggleSound);
      bindClick(els.btnHudPause, handlers.onPause);

      bindClick(els.btnHowtoBack, handlers.onBackToMenu);
      bindClick(els.btnLevelsBack, handlers.onBackToMenu);
      bindClick(els.btnResetProgress, handlers.onRequestReset);
      bindClick(els.btnConfirmReset, handlers.onConfirmReset);
      bindClick(els.btnCancelReset, handlers.onCancelReset);

      bindClick(els.btnStationClose, handlers.onCloseStation);
      bindClick(els.btnMeasure, handlers.onMeasure);
      bindClick(els.btnSortAccept, function () { handlers.onSort('accept'); });
      bindClick(els.btnSortReject, function () { handlers.onSort('reject'); });

      document.querySelectorAll('.btn-step').forEach(function (btn) {
        btn.addEventListener('click', function (e) {
          blurButton(e);
          const delta = parseInt(btn.dataset.delta, 10) || 0;
          handlers.onAdjustJaw(delta);
        });
      });

      bindClick(els.btnResume, handlers.onResume);
      bindClick(els.btnPauseRestart, handlers.onRestartLevel);
      bindClick(els.btnPauseMenu, handlers.onBackToMenu);

      bindClick(els.btnNextLevel, handlers.onNextLevel);
      bindClick(els.btnCompleteReplay, handlers.onRestartLevel);
      bindClick(els.btnCompleteMenu, handlers.onBackToMenu);

      bindClick(els.btnGameoverRetry, handlers.onRestartLevel);
      bindClick(els.btnGameoverMenu, handlers.onBackToMenu);

      bindClick(els.btnVictoryAgain, handlers.onPlayAgain);
      bindClick(els.btnVictoryMenu, handlers.onBackToMenu);
    }

    bindEvents();

    return {
      showScreen,
      showToast,
      updateSoundButtons,
      updateMainMenu,
      renderLevelSelect,
      updateHUD,
      updateStationUI,
      updateStationReading,
      setStationFeedback,
      showLevelComplete,
      showGameOver,
      showFinalVictory,
      setPauseLevelLabel: function (txt) {
        if (els.pauseLevelLabel) els.pauseLevelLabel.textContent = txt;
      }
    };
  }

  const api = { createUIController };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.MagmaCaliper = root.MagmaCaliper || {};
  root.MagmaCaliper.UI = api;
})(typeof window !== 'undefined' ? window : globalThis);
