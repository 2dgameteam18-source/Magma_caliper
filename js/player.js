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

  function drawPlayer(ctx, player, camX, camY) {
    if (player.invulnTimer > 0 && Math.floor(player.invulnTimer * 16) % 2 === 0) {
      return; // Invulnerability blink
    }
    const sx = Math.round(player.x - camX);
    const sy = Math.round(player.y - camY);
    const w = player.w;
    const h = player.h;

    ctx.save();
    ctx.translate(sx + w * 0.5, sy + h * 0.5);
    ctx.scale(player.facing, 1);

    const walkCycle = player.state === 'walking' ? Math.sin(player.animTimer * 14) : 0;
    const breathe = player.state === 'idle' ? Math.sin(player.animTimer * 4) * 1.2 : 0;

    // Shadow under explorer when grounded
    if (player.onGround) {
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath();
      ctx.ellipse(0, h * 0.5, 11, 3, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Legs
    ctx.fillStyle = '#37474f';
    const leftLegY = player.state === 'jumping' ? 6 : player.state === 'falling' ? 10 : 9 + walkCycle * 4;
    const rightLegY = player.state === 'jumping' ? 10 : player.state === 'falling' ? 6 : 9 - walkCycle * 4;
    ctx.fillRect(-8, leftLegY, 6, 11);
    ctx.fillRect(2, rightLegY, 6, 11);

    // Boots
    ctx.fillStyle = '#5d4037';
    ctx.fillRect(-9, leftLegY + 8, 8, 4);
    ctx.fillRect(1, rightLegY + 8, 8, 4);

    // Backpack / Caliper Case
    ctx.fillStyle = '#6d4c41';
    ctx.fillRect(-13, -7 + breathe, 6, 16);
    ctx.fillStyle = '#ffb300';
    ctx.fillRect(-12, -3 + breathe, 4, 3);

    // Torso (Volcanic explorer jacket)
    ctx.fillStyle = '#d84315';
    ctx.fillRect(-8, -9 + breathe, 16, 19);
    // Belt & caliper pouch
    ctx.fillStyle = '#263238';
    ctx.fillRect(-8, 4 + breathe, 16, 4);
    ctx.fillStyle = '#4dd0e1';
    ctx.fillRect(2, 4 + breathe, 5, 4);

    // Arm
    const armAngle = player.state === 'jumping' ? -0.8 : player.state === 'falling' ? -1.4 : walkCycle * 0.45;
    ctx.save();
    ctx.translate(2, -5 + breathe);
    ctx.rotate(armAngle);
    ctx.fillStyle = '#ff7043';
    ctx.fillRect(-2, 0, 5, 12);
    ctx.fillStyle = '#ffccbc';
    ctx.fillRect(-2, 10, 5, 4);
    ctx.restore();

    // Head
    ctx.fillStyle = '#ffccbc';
    ctx.fillRect(-7, -20 + breathe, 14, 12);

    // Explorer Helmet
    ctx.fillStyle = '#ffa000';
    ctx.beginPath();
    ctx.roundRect(-9, -24 + breathe, 18, 9, 4);
    ctx.fill();
    ctx.fillStyle = '#ffca28';
    ctx.fillRect(-6, -23 + breathe, 12, 3);

    // Headlamp & Visor Glow
    ctx.fillStyle = '#4dd0e1';
    ctx.fillRect(6, -21 + breathe, 4, 4);
    ctx.fillStyle = 'rgba(77, 208, 225, 0.16)';
    ctx.beginPath();
    ctx.moveTo(10, -19 + breathe);
    ctx.lineTo(54, -30 + breathe);
    ctx.lineTo(54, -8 + breathe);
    ctx.closePath();
    ctx.fill();

    // Eye
    ctx.fillStyle = '#1c1c1c';
    ctx.fillRect(3, -15 + breathe, 2, 3);

    ctx.restore();
  }

  const api = { createPlayer, updatePlayer, respawnAtCheckpoint, drawPlayer };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.MagmaCaliper = root.MagmaCaliper || {};
  root.MagmaCaliper.Player = api;
})(typeof window !== 'undefined' ? window : globalThis);
