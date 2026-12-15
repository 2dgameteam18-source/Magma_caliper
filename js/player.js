(function (root) {
  'use strict';

  const Physics = root.MagmaCaliper ? root.MagmaCaliper.Physics : require('./physics.js');

  function createPlayer(spawnX, spawnY) {
    return {
      x: spawnX,
      y: spawnY,
      w: 28,
      h: 42,
      vx: 0,
      vy: 0,
      facing: 1,
      onGround: false,
      standingPlatform: null,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      invulnTimer: 0,
      state: 'idle', // idle | walking | jumping | falling
      animTimer: 0,
      dtStep: 0,
      spawnX: spawnX,
      spawnY: spawnY,
      checkpointX: spawnX,
      checkpointY: spawnY,
      lives: 3,
      maxLives: 3
    };
  }

  function updatePlayer(player, input, level, windState, dt) {
    player.dtStep = dt;
    player.animTimer += dt;
    if (player.invulnTimer > 0) player.invulnTimer = Math.max(0, player.invulnTimer - dt);

    const moveSpeed = 275;
    const accelGround = 2200;
    const accelAir = 1350;
    const frictionGround = 2000;
    const jumpVelocity = -585;

    let moveDir = 0;
    if (input.left) moveDir -= 1;
    if (input.right) moveDir += 1;

    if (moveDir !== 0) {
      player.facing = moveDir;
      const accel = player.onGround ? accelGround : accelAir;
      player.vx += moveDir * accel * dt;
      if (Math.abs(player.vx) > moveSpeed) {
        player.vx = moveDir * moveSpeed;
      }
    } else if (player.onGround) {
      const decel = frictionGround * dt;
      if (Math.abs(player.vx) <= decel) {
        player.vx = 0;
      } else {
        player.vx -= Math.sign(player.vx) * decel;
      }
    } else {
      player.vx *= Math.pow(0.45, dt);
    }

    // Wind effect on player (stronger when airborne, mild nudge on ground in strong gusts)
    if (windState && windState.active) {
      const windFactor = player.onGround ? 0.16 : 0.45;
      player.vx += windState.forceX * windFactor * dt;
      player.vx = Math.max(-360, Math.min(360, player.vx));
    }

    // Coyote time & jump buffering
    if (player.onGround) {
      player.coyoteTimer = 0.09;
    } else {
      player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
    }

    if (input.jumpPressed) {
      player.jumpBufferTimer = 0.11;
    } else {
      player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - dt);
    }

    let jumped = false;
    if (player.jumpBufferTimer > 0 && player.coyoteTimer > 0) {
      player.vy = jumpVelocity;
      player.onGround = false;
      player.standingPlatform = null;
      player.coyoteTimer = 0;
      player.jumpBufferTimer = 0;
      jumped = true;
    }

    // Variable jump height when space released early
    if (!input.jumpHeld && player.vy < -220) {
      player.vy += Physics.GRAVITY * 1.45 * dt;
    }

    // Gravity
    player.vy = Math.min(Physics.MAX_FALL_SPEED, player.vy + Physics.GRAVITY * dt);

    // Resolve collisions
    const colResult = Physics.resolvePlayerCollisions(player, level.platforms, level.width);

    // Animation state
    if (!player.onGround) {
      player.state = player.vy < 0 ? 'jumping' : 'falling';
    } else if (Math.abs(player.vx) > 20) {
      player.state = 'walking';
    } else {
      player.state = 'idle';
    }

    return {
      jumped: jumped,
      landed: colResult.justLanded
    };
  }

  function respawnAtCheckpoint(player) {
    player.x = player.checkpointX;
    player.y = player.checkpointY;
    player.vx = 0;
    player.vy = 0;
    player.standingPlatform = null;
    player.onGround = false;
    player.invulnTimer = 1.3;
  }

  const api = { createPlayer, updatePlayer, respawnAtCheckpoint };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.MagmaCaliper = root.MagmaCaliper || {};
  root.MagmaCaliper.Player = api;
})(typeof window !== 'undefined' ? window : globalThis);