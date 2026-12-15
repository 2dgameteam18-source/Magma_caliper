(function (root) {
  'use strict';

  const MC = root.MagmaCaliper;
  const Storage = MC.Storage;
  const AudioMod = MC.Audio;
  const Physics = MC.Physics;
  const PlayerMod = MC.Player;
  const CaliperMod = MC.Caliper;
  const LevelsMod = MC.Levels;
  const UIMod = MC.UI;

  const STATES = {
    MAIN_MENU: 'MAIN_MENU',
    HOW_TO_PLAY: 'HOW_TO_PLAY',
    LEVEL_SELECT: 'LEVEL_SELECT',
    PLAYING: 'PLAYING',
    MEASUREMENT_STATION: 'MEASUREMENT_STATION',
    PAUSED: 'PAUSED',
    LEVEL_COMPLETE: 'LEVEL_COMPLETE',
    GAME_OVER: 'GAME_OVER',
    FINAL_VICTORY: 'FINAL_VICTORY'
  };

  function boot() {
    const canvas = document.getElementById('game-canvas');
    const ctx = canvas.getContext('2d');
    const caliperCanvas = document.getElementById('caliper-canvas');

    const storage = Storage.createStorageManager();
    const audio = AudioMod.createAudioManager(storage.getState().soundEnabled);
    const levelSummaries = LevelsMod.getLevelSummaries();

    let gameState = STATES.MAIN_MENU;
    let showResetModal = false;
    let currentLevel = null;
    let player = null;
    let camX = 0;
    let camY = 0;
    let levelTime = 0;
    let score = 0;
    let correctActions = 0;
    let totalActions = 0;
    let lostLifeThisLevel = false;
    let particles = [];
    let windParticles = [];
    let bgEmbers = [];
    let menuTime = 0;
    let lastWindAudio = -10;
    let runStats = { totalRunScore: 0, totalRunTime: 0 };

    // Active station session state
    let activeStation = null;
    let stationChallengeIndex = 0;
    let stationTimeRemaining = 0;
    let stationAttemptsLeft = 0;

    // Input state
    const input = {
      left: false,
      right: false,
      jumpHeld: false,
      jumpPressed: false
    };

    function clearInputs() {
      input.left = false;
      input.right = false;
      input.jumpHeld = false;
      input.jumpPressed = false;
    }

    // Initialize ambient particles
    for (let i = 0; i < 45; i++) {
      bgEmbers.push({
        x: Math.random() * 1280,
        y: Math.random() * 720,
        vy: -18 - Math.random() * 34,
        vx: (Math.random() - 0.5) * 14,
        r: 1.5 + Math.random() * 2.5,
        alpha: 0.3 + Math.random() * 0.6
      });
    }

    const caliper = CaliperMod.createCaliperController(caliperCanvas, {
      onChange: function (mm) {
        ui.updateStationReading(mm);
      }
    });

    const ui = UIMod.createUIController({
      onPlayGame: function () {
        audio.unlock();
        runStats = { totalRunScore: 0, totalRunTime: 0 };
        startLevel(1);
      },
      onContinue: function () {
        audio.unlock();
        startLevel(storage.getState().lastPlayedLevel || 1);
      },
      onOpenLevelSelect: function () {
        audio.unlock();
        setState(STATES.LEVEL_SELECT);
      },
      onOpenHowToPlay: function () {
        audio.unlock();
        setState(STATES.HOW_TO_PLAY);
      },
      onBackToMenu: function () {
        setState(STATES.MAIN_MENU);
      },
      onToggleSound: function () {
        const next = !audio.isEnabled();
        audio.setEnabled(next);
        storage.setSoundEnabled(next);
        ui.updateSoundButtons(next);
      },
      onRequestReset: function () {
        showResetModal = true;
        ui.showScreen(gameState, true);
      },
      onConfirmReset: function () {
        storage.resetProgress();
        showResetModal = false;
        ui.renderLevelSelect(levelSummaries, storage);
        ui.updateMainMenu(storage);
        ui.showScreen(gameState, false);
        ui.showToast('Progress reset to Level 1.');
      },
      onCancelReset: function () {
        showResetModal = false;
        ui.showScreen(gameState, false);
      },
      onPause: function () {
        if (gameState === STATES.PLAYING) {
          clearInputs();
          ui.setPauseLevelLabel('Level ' + currentLevel.id + ': ' + currentLevel.name);
          setState(STATES.PAUSED);
        }
      },
      onResume: function () {
        if (gameState === STATES.PAUSED) {
          setState(STATES.PLAYING);
        }
      },
      onRestartLevel: function () {
        if (currentLevel) {
          startLevel(currentLevel.id);
        }
      },
      onNextLevel: function () {
        if (currentLevel && currentLevel.id < 10) {
          startLevel(currentLevel.id + 1);
        }
      },
      onPlayAgain: function () {
        runStats = { totalRunScore: 0, totalRunTime: 0 };
        startLevel(1);
      },
      onSelectLevel: function (levelId) {
        audio.unlock();
        startLevel(levelId);
      },
      onCloseStation: function () {
        closeMeasurementStation();
      },
      onAdjustJaw: function (deltaTicks) {
        if (gameState !== STATES.MEASUREMENT_STATION) return;
        audio.playCaliperTick();
        caliper.adjustTicks(deltaTicks);
      },
      onMeasure: function () {
        handleMeasureClick();
      },
      onSort: function (choice) {
        handleSortClick(choice);
      }
    });

    function setState(nextState) {
      gameState = nextState;
      clearInputs();
      if (nextState === STATES.MAIN_MENU) {
        ui.updateMainMenu(storage);
      } else if (nextState === STATES.LEVEL_SELECT) {
        ui.renderLevelSelect(levelSummaries, storage);
      }
      ui.showScreen(nextState, showResetModal);
    }

    function getChallengeProgress() {
      if (!currentLevel) return { done: 0, total: 0, nextChallenge: null };
      let done = 0;
      let total = 0;
      let nextChallenge = null;
      currentLevel.stations.forEach(function (st) {
        st.challenges.forEach(function (c) {
          total++;
          if (c.completed) done++;
          else if (!nextChallenge) nextChallenge = c;
        });
      });
      return { done: done, total: total, nextChallenge: nextChallenge };
    }

    function startLevel(levelId) {
      const cloned = LevelsMod.cloneLevel(levelId);
      if (!cloned) return;
      currentLevel = cloned;
      storage.setLastPlayedLevel(levelId);
      player = PlayerMod.createPlayer(currentLevel.spawn.x, currentLevel.spawn.y);
      levelTime = 0;
      score = 0;
      correctActions = 0;
      totalActions = 0;
      lostLifeThisLevel = false;
      particles = [];
      windParticles = [];
      activeStation = null;
      camX = Math.max(0, player.x - canvas.width * 0.35);
      camY = Math.max(0, Math.min(currentLevel.height - canvas.height, player.y - canvas.height * 0.55));
      setState(STATES.PLAYING);
      syncHUD();
      ui.showToast('Level ' + currentLevel.id + ': ' + currentLevel.name, 2200);
    }

    function syncHUD() {
      if (!currentLevel || !player) return;
      const prog = getChallengeProgress();
      const collectedTokens = currentLevel.tokens.filter(function (t) { return t.collected; }).length;
      const acc = totalActions > 0 ? Math.round((correctActions / totalActions) * 100) : 100;
      const nextSpecText = prog.nextChallenge
        ? prog.nextChallenge.targetMm.toFixed(2) + ' ±' + prog.nextChallenge.toleranceMm.toFixed(2) + ' mm'
        : 'Reach Exit Portal!';

      ui.updateHUD({
        levelId: currentLevel.id,
        levelName: currentLevel.name,
        lives: player.lives,
        maxLives: player.maxLives,
        score: score,
        tokensCollected: collectedTokens,
        totalTokens: currentLevel.tokens.length,
        doneChallenges: prog.done,
        totalChallenges: prog.total,
        nextSpecText: nextSpecText,
        accuracy: acc,
        gateOpen: prog.done === prog.total
      });
    }

    function spawnParticles(x, y, color, count, speedScale) {
      const scale = speedScale || 1;
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const spd = (40 + Math.random() * 140) * scale;
        particles.push({
          x: x,
          y: y,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd - 45,
          life: 0.4 + Math.random() * 0.45,
          maxLife: 0.85,
          r: 2 + Math.random() * 3,
          color: color
        });
      }
    }

  }
  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', boot);
  }
})(typeof window !== 'undefined' ? window : globalThis);