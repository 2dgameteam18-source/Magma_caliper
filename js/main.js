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

    function getNearbyStation() {
      if (!currentLevel || !player) return null;
      const px = player.x + player.w * 0.5;
      const py = player.y + player.h * 0.5;
      for (let i = 0; i < currentLevel.stations.length; i++) {
        const st = currentLevel.stations[i];
        const sx = st.x + st.w * 0.5;
        const sy = st.y + st.h * 0.5;
        if (Math.abs(px - sx) < 58 && Math.abs(py - sy) < 64) {
          return st;
        }
      }
      return null;
    }

    function loadStationChallenge() {
      if (!activeStation) return;
      const idx = activeStation.challenges.findIndex(function (c) { return !c.completed; });
      if (idx === -1) {
        // Station completed!
        score += 150;
        ui.showToast('Station Cleared! +150 pts', 2200);
        closeMeasurementStation();
        syncHUD();
        return;
      }
      stationChallengeIndex = idx;
      const challenge = activeStation.challenges[idx];
      stationTimeRemaining = challenge.timeLimitSec || 0;
      stationAttemptsLeft = challenge.maxAttempts || 0;

      caliper.loadChallenge(challenge, activeStation.assistContact);
      refreshStationPanel();
      ui.setStationFeedback('info', 'Adjust the vernier jaw flush against the component right edge, then click MEASURE.');
    }

    function refreshStationPanel() {
      if (!activeStation) return;
      const challenge = activeStation.challenges[stationChallengeIndex];
      ui.updateStationUI({
        stationName: activeStation.name,
        indexDisplay: stationChallengeIndex + 1,
        totalInStation: activeStation.challenges.length,
        challenge: challenge,
        readingMm: caliper.getJawMm(),
        measured: caliper.isMeasured(),
        timeRemaining: stationTimeRemaining,
        attemptsLeft: stationAttemptsLeft
      });
    }

    function openMeasurementStation(station) {
      if (!station) return;
      const hasIncomplete = station.challenges.some(function (c) { return !c.completed; });
      if (!hasIncomplete) {
        ui.showToast('This station is already calibrated!');
        return;
      }
      activeStation = station;
      setState(STATES.MEASUREMENT_STATION);
      loadStationChallenge();
    }

    function closeMeasurementStation() {
      activeStation = null;
      if (gameState === STATES.MEASUREMENT_STATION) {
        setState(STATES.PLAYING);
        syncHUD();
      }
    }

    function handleStationMistake(feedbackText) {
      totalActions++;
      if (stationAttemptsLeft > 0) {
        stationAttemptsLeft--;
        if (stationAttemptsLeft <= 0) {
          audio.playLavaHit();
          applyDamage('Exhausted caliper attempts at forge station!', false);
          if (gameState === STATES.GAME_OVER) return;
          const challenge = activeStation.challenges[stationChallengeIndex];
          stationAttemptsLeft = challenge.maxAttempts;
          ui.setStationFeedback('error', feedbackText + ' Attempts exhausted (-1 Life)! Retrying component.');
          refreshStationPanel();
          return;
        }
      }
      ui.setStationFeedback('error', feedbackText);
      refreshStationPanel();
      syncHUD();
    }

    function handleMeasureClick() {
      if (gameState !== STATES.MEASUREMENT_STATION || !activeStation) return;
      const res = caliper.attemptMeasure();
      if (!res) return;

      if (res.correct) {
        score += 50;
        correctActions++;
        totalActions++;
        audio.playCorrectMeasurement();
        ui.setStationFeedback('success', res.status + ' — ' + res.detail);
        refreshStationPanel();
        syncHUD();
      } else {
        score = Math.max(0, score - 15);
        audio.playIncorrectMeasurement();
        handleStationMistake(res.status + ' — ' + res.detail + ' (-15 pts)');
      }
    }

    function handleSortClick(choice) {
      if (gameState !== STATES.MEASUREMENT_STATION || !activeStation) return;
      const challenge = activeStation.challenges[stationChallengeIndex];
      const res = caliper.attemptSort(choice);
      if (!res) return;

      if (res.correct) {
        score += 100;
        correctActions++;
        totalActions++;
        challenge.completed = true;
        if (choice === 'accept') audio.playAccept();
        else audio.playReject();

        ui.setStationFeedback('success', res.detail + ' (+100 pts)');
        syncHUD();
        setTimeout(function () {
          if (gameState === STATES.MEASUREMENT_STATION && activeStation) {
            loadStationChallenge();
          }
        }, 650);
      } else {
        score = Math.max(0, score - 30);
        audio.playIncorrectMeasurement();
        handleStationMistake(res.detail + ' (-30 pts)');
      }
    }

    function applyDamage(reason, shouldRespawn) {
      if (!player) return;
      player.lives--;
      lostLifeThisLevel = true;
      score = Math.max(0, score - 50);
      spawnParticles(player.x + player.w * 0.5, player.y + player.h * 0.5, '#ff5722', 18, 1.3);

      if (player.lives <= 0) {
        audio.playGameOver();
        const prog = getChallengeProgress();
        const collectedTokens = currentLevel.tokens.filter(function (t) { return t.collected; }).length;
        activeStation = null;
        ui.showGameOver({
          reason: reason,
          levelId: currentLevel.id,
          levelName: currentLevel.name,
          score: score,
          doneChallenges: prog.done,
          totalChallenges: prog.total,
          tokensCollected: collectedTokens,
          maxTokens: currentLevel.tokens.length
        });
        gameState = STATES.GAME_OVER;
        clearInputs();
        return;
      }

      if (shouldRespawn) {
        PlayerMod.respawnAtCheckpoint(player);
        ui.showToast('Ouch! Respawned at checkpoint (-1 Life, -50 pts)');
      } else {
        player.invulnTimer = 1.4;
        ui.showToast('Warning: -1 Life! (' + player.lives + ' left)');
      }
      syncHUD();
    }

    function completeCurrentLevel() {
      if (!lostLifeThisLevel) {
        score += 250;
      }
      const collectedTokens = currentLevel.tokens.filter(function (t) { return t.collected; }).length;
      const accuracy = totalActions > 0 ? Math.round((correctActions / totalActions) * 100) : 100;

      storage.recordLevelCompletion(currentLevel.id, {
        score: score,
        timeSec: levelTime,
        tokensCollected: collectedTokens,
        maxTokens: currentLevel.tokens.length,
        accuracy: accuracy
      });

      runStats.totalRunScore += score;
      runStats.totalRunTime += levelTime;

      if (currentLevel.id === 10) {
        audio.playVictory();
        gameState = STATES.FINAL_VICTORY;
        clearInputs();
        ui.showFinalVictory(levelSummaries, storage, runStats);
      } else {
        audio.playLevelComplete();
        gameState = STATES.LEVEL_COMPLETE;
        clearInputs();
        ui.showLevelComplete({
          levelId: currentLevel.id,
          score: score,
          tokensCollected: collectedTokens,
          maxTokens: currentLevel.tokens.length,
          accuracy: accuracy,
          timeSec: levelTime
        });
      }
    }

    function updatePlaying(dt) {
      levelTime += dt;
      Physics.updatePlatforms(currentLevel.platforms, dt, levelTime);
      const windState = Physics.getWindState(currentLevel.wind, levelTime);

      if (windState.active && levelTime - lastWindAudio > 3.2) {
        lastWindAudio = levelTime;
        audio.playWind();
      }

      // Spawn wind streaks
      if (windState.active && windParticles.length < 36) {
        windParticles.push({
          x: camX + (windState.dir > 0 ? -20 : canvas.width + 20),
          y: camY + Math.random() * canvas.height,
          len: 28 + Math.random() * 44,
          spd: (460 + Math.random() * 240) * windState.dir,
          life: 1.5
        });
      }

      const moveEvents = PlayerMod.updatePlayer(player, input, currentLevel, windState, dt);
      input.jumpPressed = false;
      if (moveEvents.jumped) {
        audio.playJump();
        spawnParticles(player.x + player.w * 0.5, player.y + player.h, '#bcaaa4', 6, 0.7);
      }
      if (moveEvents.landed) {
        audio.playLand();
        spawnParticles(player.x + player.w * 0.5, player.y + player.h, '#8d6e63', 5, 0.5);
      }

      // Update lightweight tokens with wind + gravity
      Physics.updateTokens(
        currentLevel.tokens,
        currentLevel.platforms,
        currentLevel.lavaZones,
        windState,
        player,
        dt,
        currentLevel.width,
        currentLevel.height
      );

      // Collect tokens
      for (let i = 0; i < currentLevel.tokens.length; i++) {
        const tok = currentLevel.tokens[i];
        if (tok.collected || tok.respawnTimer > 0) continue;
        const tokBox = { x: tok.x, y: tok.y, w: tok.r * 2, h: tok.r * 2 };
        if (Physics.rectsOverlap(player, tokBox)) {
          tok.collected = true;
          score += 50;
          audio.playToken();
          spawnParticles(tok.x + tok.r, tok.y + tok.r, '#ffd54f', 12, 0.9);
          syncHUD();
        }
      }

      // Activate checkpoints
      for (let i = 0; i < currentLevel.checkpoints.length; i++) {
        const cp = currentLevel.checkpoints[i];
        if (!cp.activated && Physics.rectsOverlap(player, cp)) {
          cp.activated = true;
          player.checkpointX = cp.x;
          player.checkpointY = cp.y + cp.h - player.h - 2;
          audio.playCheckpoint();
          spawnParticles(cp.x + cp.w * 0.5, cp.y + 14, '#2ee59d', 14, 1.0);
          ui.showToast('Checkpoint Activated!', 1800);
        }
      }

      // Check Lava Collision
      if (Physics.checkLavaCollision(player, currentLevel.lavaZones, currentLevel.height)) {
        audio.playLavaHit();
        applyDamage('Fell into molten lava!', true);
        return;
      }

      // Check Basalt Vents
      for (let i = 0; i < currentLevel.vents.length; i++) {
        const v = currentLevel.vents[i];
        const vs = Physics.getVentState(v, levelTime);
        if (vs.state === 'warning' && !v._warned) {
          v._warned = true;
          audio.playVentWarn();
        } else if (vs.state === 'active') {
          v._warned = false;
          if (!v._erupted) {
            v._erupted = true;
            audio.playVentErupt();
          }
          if (player.invulnTimer <= 0) {
            const plume = Physics.getVentPlumeRect(v);
            if (Physics.rectsOverlap(player, plume)) {
              player.vy = -340;
              audio.playLavaHit();
              applyDamage('Scorched by erupting basalt vent!', false);
              if (gameState === STATES.GAME_OVER) return;
            }
          }
        } else {
          v._warned = false;
          v._erupted = false;
        }
      }

      // Check Exit Gate
      const prog = getChallengeProgress();
      if (prog.done === prog.total && Physics.rectsOverlap(player, currentLevel.exitGate)) {
        completeCurrentLevel();
        return;
      }

      // Smooth Camera Follow
      const targetCamX = Math.max(0, Math.min(currentLevel.width - canvas.width, player.x + player.w * 0.5 - canvas.width * 0.42));
      const targetCamY = Math.max(0, Math.min(currentLevel.height - canvas.height, player.y + player.h * 0.5 - canvas.height * 0.55));
      camX += (targetCamX - camX) * Math.min(1, dt * 8);
      camY += (targetCamY - camY) * Math.min(1, dt * 8);
    }

    function updateStationTimer(dt) {
      if (!activeStation || stationTimeRemaining <= 0) return;
      stationTimeRemaining -= dt;
      if (stationTimeRemaining <= 0) {
        const ch = activeStation.challenges[stationChallengeIndex];
        stationTimeRemaining = ch.timeLimitSec;
        score = Math.max(0, score - 40);
        audio.playIncorrectMeasurement();
        ui.setStationFeedback('error', 'TIMED OBJECTIVE MISSED! Timer reset (-40 pts).');
        syncHUD();
      }
      refreshStationPanel();
    }

    function updateParticles(dt) {
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 320 * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }

      for (let i = windParticles.length - 1; i >= 0; i--) {
        const wp = windParticles[i];
        wp.x += wp.spd * dt;
        wp.life -= dt;
        if (wp.life <= 0) windParticles.splice(i, 1);
      }

      for (let i = 0; i < bgEmbers.length; i++) {
        const e = bgEmbers[i];
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        if (e.y < -10) {
          e.y = 730;
          e.x = Math.random() * 1280;
        }
      }
    }

  }
  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', boot);
  }
})(typeof window !== 'undefined' ? window : globalThis);