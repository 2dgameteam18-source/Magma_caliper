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

    // ==================== RENDERING ====================
    function renderBackground(theme, t, cameraX) {
      const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
      grad.addColorStop(0, theme ? theme.skyTop : '#14090b');
      grad.addColorStop(1, theme ? theme.skyBottom : '#36130d');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Parallax Layer 1: Distant volcanic silhouettes & glowing fissures
      ctx.save();
      const p1 = -(cameraX * 0.18) % 320;
      ctx.fillStyle = 'rgba(20, 12, 15, 0.65)';
      for (let x = p1 - 320; x < canvas.width + 320; x += 320) {
        ctx.beginPath();
        ctx.moveTo(x, 720);
        ctx.lineTo(x + 70, 210);
        ctx.lineTo(x + 155, 290);
        ctx.lineTo(x + 230, 160);
        ctx.lineTo(x + 320, 720);
        ctx.closePath();
        ctx.fill();

        // Background magma crack
        ctx.strokeStyle = 'rgba(255, 87, 34, 0.16)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x + 110, 720);
        ctx.lineTo(x + 130, 480);
        ctx.lineTo(x + 115, 340);
        ctx.stroke();
      }
      ctx.restore();

      // Parallax Layer 2: Industrial cavern gears / pipes / arches
      ctx.save();
      const p2 = -(cameraX * 0.35) % 420;
      const mach = theme ? theme.machinery : 'gears';
      for (let x = p2 - 420; x < canvas.width + 420; x += 420) {
        // Cave arch beam
        ctx.fillStyle = 'rgba(36, 28, 32, 0.55)';
        ctx.fillRect(x + 40, 0, 24, 720);
        ctx.fillRect(x, 90, 420, 16);

        if (mach === 'gears' || mach === 'pistons') {
          const gx = x + 220;
          const gy = 220;
          ctx.save();
          ctx.translate(gx, gy);
          ctx.rotate(t * 0.4);
          ctx.strokeStyle = 'rgba(120, 100, 105, 0.28)';
          ctx.lineWidth = 10;
          ctx.beginPath();
          ctx.arc(0, 0, 56, 0, Math.PI * 2);
          ctx.stroke();
          for (let g = 0; g < 8; g++) {
            ctx.rotate(Math.PI / 4);
            ctx.fillStyle = 'rgba(120, 100, 105, 0.25)';
            ctx.fillRect(-7, -70, 14, 18);
          }
          ctx.restore();
        }
        if (mach === 'pipes') {
          ctx.fillStyle = 'rgba(65, 75, 85, 0.28)';
          ctx.fillRect(x + 160, 0, 18, 420);
          ctx.fillRect(x + 280, 110, 16, 610);
        }
      }
      ctx.restore();

      // Rising ambient embers
      bgEmbers.forEach(function (e) {
        ctx.fillStyle = 'rgba(255, 167, 38, ' + e.alpha + ')';
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    function renderPlatforms(platforms, theme) {
      for (let i = 0; i < platforms.length; i++) {
        const p = platforms[i];
        const sx = Math.round(p.x - camX);
        const sy = Math.round(p.y - camY);

        if (p.type === 'crusted') {
          if (p.crustState === 'gone') {
            ctx.strokeStyle = 'rgba(255, 138, 101, 0.32)';
            ctx.setLineDash([6, 6]);
            ctx.strokeRect(sx, sy, p.w, p.h);
            ctx.setLineDash([]);
            continue;
          }
          const shake = p.crustState === 'cracking' ? Math.sin(levelTime * 50) * 2.5 : 0;
          ctx.fillStyle = p.crustState === 'cracking' ? '#6d2f22' : '#4a332d';
          ctx.fillRect(sx + shake, sy, p.w, p.h);
          ctx.fillStyle = p.crustState === 'cracking' ? '#ff7043' : '#795548';
          ctx.fillRect(sx + shake, sy, p.w, 6);
          // Crack lines
          ctx.strokeStyle = p.crustState === 'cracking' ? '#ffd54f' : '#2b1b17';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(sx + shake + p.w * 0.3, sy);
          ctx.lineTo(sx + shake + p.w * 0.35, sy + p.h);
          ctx.moveTo(sx + shake + p.w * 0.7, sy);
          ctx.lineTo(sx + shake + p.w * 0.64, sy + p.h);
          ctx.stroke();
          continue;
        }

        if (p.type === 'moving') {
          // Guide rail line
          ctx.strokeStyle = 'rgba(77, 208, 225, 0.22)';
          ctx.lineWidth = 2;
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          ctx.moveTo(p.startX + p.w * 0.5 - camX, p.startY + p.h * 0.5 - camY);
          ctx.lineTo(p.endX + p.w * 0.5 - camX, p.endY + p.h * 0.5 - camY);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.fillStyle = '#37474f';
          ctx.fillRect(sx, sy, p.w, p.h);
          ctx.fillStyle = '#4dd0e1';
          ctx.fillRect(sx, sy, p.w, 5);
          // Thruster glow dots
          ctx.fillStyle = '#ff9800';
          ctx.fillRect(sx + 8, sy + p.h - 4, 16, 4);
          ctx.fillRect(sx + p.w - 24, sy + p.h - 4, 16, 4);
          continue;
        }

        if (p.type === 'steel') {
          ctx.fillStyle = '#2c353d';
          ctx.fillRect(sx, sy, p.w, p.h);
          ctx.fillStyle = '#546e7a';
          ctx.fillRect(sx, sy, p.w, 7);
          // Caution chevron trim
          ctx.fillStyle = '#ffb300';
          for (let rx = sx + 8; rx < sx + p.w - 14; rx += 28) {
            ctx.fillRect(rx, sy + 9, 10, 3);
          }
          continue;
        }

        // Basalt or Bridge
        ctx.fillStyle = theme.basaltMain;
        ctx.fillRect(sx, sy, p.w, p.h);
        ctx.fillStyle = theme.basaltTop;
        ctx.fillRect(sx, sy, p.w, 10);
        // Basalt bevel & glowing magma vein accents
        ctx.strokeStyle = 'rgba(255, 87, 34, 0.2)';
        ctx.lineWidth = 1.5;
        for (let vx = sx + 30; vx < sx + p.w - 20; vx += 75) {
          ctx.beginPath();
          ctx.moveTo(vx, sy + 14);
          ctx.lineTo(vx + 12, sy + 36);
          ctx.lineTo(vx + 4, sy + Math.min(p.h - 10, 65));
          ctx.stroke();
        }
      }
    }

    function renderLava(lavaZones) {
      for (let i = 0; i < lavaZones.length; i++) {
        const l = lavaZones[i];
        const sx = l.x - camX;
        const sy = l.y - camY;

        const grad = ctx.createLinearGradient(0, sy, 0, sy + l.h);
        grad.addColorStop(0, '#ffab00');
        grad.addColorStop(0.28, '#ff5722');
        grad.addColorStop(1, '#b71c1c');
        ctx.fillStyle = grad;
        ctx.fillRect(sx, sy, l.w, l.h);

        // Animated undulating surface crust waves
        ctx.fillStyle = '#ffd54f';
        ctx.beginPath();
        ctx.moveTo(sx, sy + 6);
        for (let wx = 0; wx <= l.w; wx += 14) {
          const wave = Math.sin(levelTime * 4.5 + wx * 0.08 + i) * 3.5;
          ctx.lineTo(sx + wx, sy + wave);
        }
        ctx.lineTo(sx + l.w, sy + 8);
        ctx.lineTo(sx, sy + 8);
        ctx.closePath();
        ctx.fill();
      }
    }

    function renderVents(vents) {
      for (let i = 0; i < vents.length; i++) {
        const v = vents[i];
        const sx = v.x - camX;
        const sy = v.y - camY;
        const vs = Physics.getVentState(v, levelTime);

        ctx.fillStyle = vs.state === 'warning' ? '#ff9800' : vs.state === 'active' ? '#ff3d00' : '#4e342e';
        ctx.fillRect(sx, sy, v.w, v.h);
        ctx.strokeStyle = '#ffd54f';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(sx, sy, v.w, v.h);

        if (vs.state === 'warning') {
          // Warning indicator bar & steam puffs
          const blink = Math.floor(levelTime * 12) % 2 === 0;
          ctx.fillStyle = blink ? '#ffd54f' : '#ff5722';
          ctx.font = 'bold 12px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('▲ WARN ▲', sx + v.w * 0.5, sy - 10);
        } else if (vs.state === 'active') {
          const plume = Physics.getVentPlumeRect(v);
          const px = plume.x - camX;
          const py = plume.y - camY;
          const fGrad = ctx.createLinearGradient(px, py + plume.h, px, py);
          fGrad.addColorStop(0, '#ffd54f');
          fGrad.addColorStop(0.5, '#ff5722');
          fGrad.addColorStop(1, 'rgba(255, 61, 0, 0.15)');
          ctx.fillStyle = fGrad;
          const jitter = Math.sin(levelTime * 35 + i) * 3;
          ctx.fillRect(px + jitter * 0.5, py, plume.w, plume.h);
        }
      }
    }

    function renderCheckpoints(checkpoints) {
      for (let i = 0; i < checkpoints.length; i++) {
        const cp = checkpoints[i];
        const sx = cp.x - camX;
        const sy = cp.y - camY;
        ctx.fillStyle = '#455a64';
        ctx.fillRect(sx + 12, sy + 12, 8, cp.h - 12);
        ctx.fillStyle = cp.activated ? '#2ee59d' : '#ffab40';
        ctx.beginPath();
        ctx.arc(sx + 16, sy + 12, 10, 0, Math.PI * 2);
        ctx.fill();
        if (cp.activated) {
          ctx.fillStyle = 'rgba(46, 229, 157, 0.25)';
          ctx.beginPath();
          ctx.arc(sx + 16, sy + 12, 18, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    function renderStations(stations, nearby) {
      for (let i = 0; i < stations.length; i++) {
        const st = stations[i];
        const sx = st.x - camX;
        const sy = st.y - camY;
        const done = st.challenges.every(function (c) { return c.completed; });

        // Workbench Pedestal
        ctx.fillStyle = '#263238';
        ctx.fillRect(sx, sy + 18, st.w, st.h - 18);
        ctx.strokeStyle = done ? '#2ee59d' : '#ffab40';
        ctx.lineWidth = 2;
        ctx.strokeRect(sx, sy + 18, st.w, st.h - 18);

        // Caliper Hologram Screen
        ctx.fillStyle = done ? '#0b3b2c' : '#102a36';
        ctx.fillRect(sx + 6, sy, st.w - 12, 24);
        ctx.strokeStyle = done ? '#2ee59d' : '#4dd0e1';
        ctx.strokeRect(sx + 6, sy, st.w - 12, 24);

        // Mini caliper icon
        ctx.fillStyle = done ? '#2ee59d' : '#ffd54f';
        ctx.font = 'bold 11px Consolas, monospace';
        ctx.textAlign = 'center';
        const rem = st.challenges.filter(function (c) { return !c.completed; }).length;
        ctx.fillText(done ? 'OK' : rem + '×', sx + st.w * 0.5, sy + 16);

        if (nearby && nearby.id === st.id && !done) {
          const pulse = Math.sin(levelTime * 6) * 3;
          ctx.fillStyle = 'rgba(15, 18, 24, 0.9)';
          ctx.fillRect(sx - 26, sy - 34 + pulse, 110, 24);
          ctx.strokeStyle = '#ffd54f';
          ctx.strokeRect(sx - 26, sy - 34 + pulse, 110, 24);
          ctx.fillStyle = '#ffd54f';
          ctx.font = 'bold 12px sans-serif';
          ctx.fillText('[E] MEASURE', sx + st.w * 0.5, sy - 18 + pulse);
        }
      }
    }

    function renderTokens(tokens) {
      for (let i = 0; i < tokens.length; i++) {
        const tok = tokens[i];
        if (tok.collected || tok.respawnTimer > 0) continue;
        const bob = Math.sin(levelTime * 4 + i) * 3;
        const cx = tok.x + tok.r - camX;
        const cy = tok.y + tok.r - camY + bob;

        // Outer halo
        ctx.fillStyle = tok.lightweight ? 'rgba(77, 208, 225, 0.25)' : 'rgba(255, 213, 79, 0.22)';
        ctx.beginPath();
        ctx.arc(cx, cy, tok.r + 5, 0, Math.PI * 2);
        ctx.fill();

        // Spinning disc
        const scaleX = Math.max(0.35, Math.abs(Math.cos(levelTime * 3 + i)));
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(scaleX, 1);
        ctx.fillStyle = '#ffd54f';
        ctx.beginPath();
        ctx.arc(0, 0, tok.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = tok.lightweight ? '#4dd0e1' : '#ff6f00';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.fillStyle = '#fff8e1';
        ctx.fillRect(-2, -5, 4, 10);
        ctx.restore();
      }
    }

    function renderExitGate(gate, open, remaining) {
      const sx = gate.x - camX;
      const sy = gate.y - camY;

      ctx.fillStyle = '#2b2428';
      ctx.fillRect(sx - 6, sy - 6, gate.w + 12, gate.h + 6);

      if (open) {
        const swirl = ctx.createRadialGradient(
          sx + gate.w * 0.5, sy + gate.h * 0.5, 4,
          sx + gate.w * 0.5, sy + gate.h * 0.5, gate.w * 0.8
        );
        swirl.addColorStop(0, '#e0f7fa');
        swirl.addColorStop(0.5, '#2ee59d');
        swirl.addColorStop(1, '#00695c');
        ctx.fillStyle = swirl;
        ctx.fillRect(sx, sy, gate.w, gate.h);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('EXIT OPEN', sx + gate.w * 0.5, sy - 12);
      } else {
        ctx.fillStyle = '#3b1c1c';
        ctx.fillRect(sx, sy, gate.w, gate.h);
        ctx.strokeStyle = '#ff5722';
        ctx.lineWidth = 2;
        ctx.strokeRect(sx, sy, gate.w, gate.h);
        ctx.fillStyle = '#ffab40';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('LOCKED (' + remaining + ')', sx + gate.w * 0.5, sy - 12);
      }
    }

    function renderParticlesAndWind() {
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x - camX, p.y - camY, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      ctx.strokeStyle = 'rgba(178, 235, 242, 0.45)';
      ctx.lineWidth = 2;
      for (let i = 0; i < windParticles.length; i++) {
        const wp = windParticles[i];
        const sx = wp.x - camX;
        const sy = wp.y - camY;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + wp.len, sy);
        ctx.stroke();
      }
    }

    function renderMenuScene() {
      renderBackground({ skyTop: '#16090b', skyBottom: '#42150c', machinery: 'gears' }, menuTime, menuTime * 28);
      // Decorative menu lava floor
      renderLava([{ x: 0, y: 635, w: 1280, h: 90 }]);
      // Basalt foreground ledge
      ctx.fillStyle = '#2d2024';
      ctx.fillRect(0, 580, 380, 140);
      ctx.fillRect(920, 560, 360, 160);
    }

    function renderGame() {
      if (!currentLevel || !player) {
        renderMenuScene();
        return;
      }

      renderBackground(currentLevel.theme, levelTime, camX);

      // Signposts (tutorial tips)
      if (currentLevel.signposts) {
        currentLevel.signposts.forEach(function (sp) {
          ctx.fillStyle = 'rgba(16, 13, 16, 0.8)';
          ctx.font = 'bold 12px sans-serif';
          const tw = ctx.measureText(sp.text).width + 18;
          ctx.fillRect(sp.x - camX - tw * 0.5, sp.y - camY - 16, tw, 24);
          ctx.strokeStyle = '#ff9800';
          ctx.strokeRect(sp.x - camX - tw * 0.5, sp.y - camY - 16, tw, 24);
          ctx.fillStyle = '#ffd54f';
          ctx.textAlign = 'center';
          ctx.fillText(sp.text, sp.x - camX, sp.y - camY);
        });
      }

      renderPlatforms(currentLevel.platforms, currentLevel.theme);
      renderLava(currentLevel.lavaZones);
      renderVents(currentLevel.vents);
      renderCheckpoints(currentLevel.checkpoints);

      const nearby = getNearbyStation();
      renderStations(currentLevel.stations, nearby);

      const prog = getChallengeProgress();
      renderExitGate(currentLevel.exitGate, prog.done === prog.total, prog.total - prog.done);

      renderTokens(currentLevel.tokens);
      PlayerMod.drawPlayer(ctx, player, camX, camY);
      renderParticlesAndWind();

      // Active wind banner indicator on canvas
      const windState = Physics.getWindState(currentLevel.wind, levelTime);
      if (windState.active) {
        ctx.fillStyle = 'rgba(0, 96, 100, 0.72)';
        ctx.fillRect(canvas.width * 0.5 - 125, 62, 250, 26);
        ctx.strokeStyle = '#4dd0e1';
        ctx.strokeRect(canvas.width * 0.5 - 125, 62, 250, 26);
        ctx.fillStyle = '#e0f7fa';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(windState.dir > 0 ? '💨 WIND GUST →→→' : '💨 ←←← WIND GUST', canvas.width * 0.5, 79);
      }
    }

    // ==================== KEYBOARD & LIFECYCLE ====================
    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (gameState === STATES.PLAYING) {
          clearInputs();
          ui.setPauseLevelLabel('Level ' + currentLevel.id + ': ' + currentLevel.name);
          setState(STATES.PAUSED);
          e.preventDefault();
        } else if (gameState === STATES.PAUSED) {
          setState(STATES.PLAYING);
          e.preventDefault();
        } else if (gameState === STATES.MEASUREMENT_STATION) {
          closeMeasurementStation();
          e.preventDefault();
        }
        return;
      }

      if (gameState === STATES.MEASUREMENT_STATION) {
        const step = e.shiftKey ? 10 : 1;
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          audio.playCaliperTick();
          caliper.adjustTicks(step);
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          audio.playCaliperTick();
          caliper.adjustTicks(-step);
        } else if (e.key === 'Enter' && !caliper.isMeasured()) {
          e.preventDefault();
          handleMeasureClick();
        }
        return;
      }

      if (gameState !== STATES.PLAYING) return;

      if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') {
        input.left = true;
      } else if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') {
        input.right = true;
      } else if (e.code === 'Space' || e.key === ' ') {
        e.preventDefault();
        if (!input.jumpHeld) input.jumpPressed = true;
        input.jumpHeld = true;
      } else if (e.key === 'e' || e.key === 'E') {
        e.preventDefault();
        const st = getNearbyStation();
        if (st) {
          openMeasurementStation(st);
        } else {
          ui.showToast('Move next to a Caliper Bench to measure!', 1500);
        }
      }
    });

    window.addEventListener('keyup', function (e) {
      if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') {
        input.left = false;
      } else if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') {
        input.right = false;
      } else if (e.code === 'Space' || e.key === ' ') {
        input.jumpHeld = false;
      }
    });

    document.addEventListener('visibilitychange', function () {
      if (document.hidden && gameState === STATES.PLAYING) {
        clearInputs();
        ui.setPauseLevelLabel('Level ' + currentLevel.id + ': ' + currentLevel.name);
        setState(STATES.PAUSED);
      }
    });

    window.addEventListener('blur', function () {
      clearInputs();
    });

    // Single requestAnimationFrame Main Loop
    let lastTimestamp = 0;
    let rafId = null;

    function mainLoop(timestamp) {
      if (!lastTimestamp) lastTimestamp = timestamp;
      const rawDt = (timestamp - lastTimestamp) / 1000;
      lastTimestamp = timestamp;
      const dt = Math.min(rawDt, 0.05);

      menuTime += dt;
      updateParticles(dt);

      if (gameState === STATES.PLAYING) {
        updatePlaying(dt);
        renderGame();
      } else if (gameState === STATES.MEASUREMENT_STATION) {
        updateStationTimer(dt);
        renderGame();
      } else if (gameState === STATES.MAIN_MENU || gameState === STATES.HOW_TO_PLAY || gameState === STATES.LEVEL_SELECT || gameState === STATES.FINAL_VICTORY) {
        renderMenuScene();
      } else {
        renderGame();
      }

      rafId = requestAnimationFrame(mainLoop);
    }

    // Initialize UI & Start Loop
    ui.updateSoundButtons(audio.isEnabled());
    setState(STATES.MAIN_MENU);
    if (!rafId) {
      rafId = requestAnimationFrame(mainLoop);
    }

    // Expose read-only inspection hooks for debugging/automated browser verification
    root.__MAGMA_DEBUG__ = {
      getState: function () { return gameState; },
      getLevelId: function () { return currentLevel ? currentLevel.id : null; },
      getScore: function () { return score; },
      getLives: function () { return player ? player.lives : 0; },
      getChallengeProgress: getChallengeProgress,
      getPlayerPos: function () { return player ? { x: player.x, y: player.y, state: player.state } : null; },
      setPlayerPos: function (x, y) {
        if (player) { player.x = x; player.y = y; player.vx = 0; player.vy = 0; }
      },
      openStationByIndex: function (idx) {
        if (currentLevel && currentLevel.stations[idx]) {
          openMeasurementStation(currentLevel.stations[idx]);
        }
      },
      getCaliper: function () { return caliper; }
    };
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', boot);
  }
})(typeof window !== 'undefined' ? window : globalThis);
