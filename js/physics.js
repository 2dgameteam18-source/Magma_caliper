(function (root) {
  'use strict';

  const GRAVITY = 1480;
  const MAX_FALL_SPEED = 860;

  function rectsOverlap(a, b) {
    return (
      a.x < b.x + b.w &&
      a.x + a.w > b.x &&
      a.y < b.y + b.h &&
      a.y + a.h > b.y
    );
  }

  function isPlatformSolid(plat) {
    if (!plat) return false;
    if (plat.type === 'crusted' && plat.crustState === 'gone') return false;
    return true;
  }

  function updatePlatforms(platforms, dt, elapsedTime) {
    for (let i = 0; i < platforms.length; i++) {
      const p = platforms[i];
      p.dx = 0;
      p.dy = 0;

      if (p.type === 'moving') {
        const startX = p.startX !== undefined ? p.startX : p.x;
        const startY = p.startY !== undefined ? p.startY : p.y;
        p.startX = startX;
        p.startY = startY;
        const endX = p.endX !== undefined ? p.endX : startX;
        const endY = p.endY !== undefined ? p.endY : startY;
        const speed = p.speed || 1.2;
        const phase = p.phase || 0;
        const t = (Math.sin(elapsedTime * speed + phase) + 1) * 0.5;
        const nextX = startX + (endX - startX) * t;
        const nextY = startY + (endY - startY) * t;
        p.dx = nextX - p.x;
        p.dy = nextY - p.y;
        p.x = nextX;
        p.y = nextY;
      } else if (p.type === 'crusted') {
        if (!p.crustState) p.crustState = 'solid';
        if (p.crustState === 'cracking') {
          p.crustTimer -= dt;
          if (p.crustTimer <= 0) {
            p.crustState = 'gone';
            p.crustRespawn = p.respawnDelay || 2.8;
          }
        } else if (p.crustState === 'gone') {
          p.crustRespawn -= dt;
          if (p.crustRespawn <= 0) {
            p.crustState = 'solid';
            p.crustTimer = p.crackDelay || 1.1;
          }
        }
      }
    }
  }

  function resolvePlayerCollisions(player, platforms, worldWidth) {
    const prevOnGround = player.onGround;
    player.onGround = false;
    let landedPlatform = null;

    // 1. Carry player by standing moving platform delta
    if (player.standingPlatform && isPlatformSolid(player.standingPlatform)) {
      player.x += player.standingPlatform.dx || 0;
      player.y += player.standingPlatform.dy || 0;
    }
    player.standingPlatform = null;

    // 2. Horizontal motion + solid AABB resolution
    player.x += player.vx * player.dtStep;
    if (player.x < 0) {
      player.x = 0;
      player.vx = 0;
    } else if (player.x + player.w > worldWidth) {
      player.x = worldWidth - player.w;
      player.vx = 0;
    }

    for (let i = 0; i < platforms.length; i++) {
      const p = platforms[i];
      if (!isPlatformSolid(p)) continue;
      if (rectsOverlap(player, p)) {
        if (player.vx > 0) {
          player.x = p.x - player.w;
          player.vx = 0;
        } else if (player.vx < 0) {
          player.x = p.x + p.w;
          player.vx = 0;
        }
      }
    }

    // 3. Vertical motion + solid AABB resolution
    player.y += player.vy * player.dtStep;
    if (player.y < 0) {
      player.y = 0;
      if (player.vy < 0) player.vy = 0;
    }

    for (let i = 0; i < platforms.length; i++) {
      const p = platforms[i];
      if (!isPlatformSolid(p)) continue;
      if (rectsOverlap(player, p)) {
        if (player.vy >= 0) {
          player.y = p.y - player.h;
          player.vy = 0;
          player.onGround = true;
          landedPlatform = p;
        } else if (player.vy < 0) {
          player.y = p.y + p.h;
          player.vy = 0;
        }
      }
    }

    player.standingPlatform = landedPlatform;
    if (landedPlatform && landedPlatform.type === 'crusted' && landedPlatform.crustState === 'solid') {
      landedPlatform.crustState = 'cracking';
      landedPlatform.crustTimer = landedPlatform.crackDelay || 1.1;
    }

    return { justLanded: !prevOnGround && player.onGround };
  }

  function getVentState(vent, elapsedTime) {
    const cycle = vent.cycleDuration || 4.5;
    const warn = vent.warnDuration || 1.1;
    const active = vent.activeDuration || 1.4;
    const idle = Math.max(0.4, cycle - warn - active);
    const t = ((elapsedTime + (vent.phaseOffset || 0)) % cycle + cycle) % cycle;

    if (t < idle) {
      return { state: 'idle', progress: t / idle };
    }
    if (t < idle + warn) {
      return { state: 'warning', progress: (t - idle) / warn };
    }
    return { state: 'active', progress: (t - idle - warn) / active };
  }

  function getVentPlumeRect(vent) {
    const len = vent.flameLength || 110;
    const dir = vent.dir || 'up';
    if (dir === 'up') {
      return { x: vent.x + 4, y: vent.y - len, w: Math.max(12, vent.w - 8), h: len };
    }
    if (dir === 'left') {
      return { x: vent.x - len, y: vent.y + 4, w: len, h: Math.max(12, vent.h - 8) };
    }
    if (dir === 'right') {
      return { x: vent.x + vent.w, y: vent.y + 4, w: len, h: Math.max(12, vent.h - 8) };
    }
    return { x: vent.x + 4, y: vent.y + vent.h, w: Math.max(12, vent.w - 8), h: len };
  }

  function getWindState(windConfig, elapsedTime) {
    if (!windConfig || !windConfig.enabled) {
      return { active: false, forceX: 0, dir: 1, intensity: 0 };
    }
    const period = windConfig.period || 7.0;
    const duration = windConfig.duration || 2.8;
    const phase = ((elapsedTime % period) + period) % period;
    const active = phase < duration;
    if (!active) {
      return { active: false, forceX: 0, dir: windConfig.dir || 1, intensity: 0 };
    }
    const cycleIndex = Math.floor(elapsedTime / period);
    const dir = windConfig.alternate ? (cycleIndex % 2 === 0 ? 1 : -1) : (windConfig.dir || 1);
    const ramp = Math.sin((phase / duration) * Math.PI);
    const force = (windConfig.strength || 165) * dir * Math.max(0.35, ramp);
    return { active: true, forceX: force, dir: dir, intensity: ramp };
  }

  function checkLavaCollision(entity, lavaZones, worldHeight) {
    if (entity.y + entity.h > worldHeight + 36) return true;
    const hitbox = {
      x: entity.x + 4,
      y: entity.y + 6,
      w: Math.max(4, entity.w - 8),
      h: Math.max(4, entity.h - 8)
    };
    for (let i = 0; i < lavaZones.length; i++) {
      if (rectsOverlap(hitbox, lavaZones[i])) {
        return true;
      }
    }
    return false;
  }

  function updateTokens(tokens, platforms, lavaZones, windState, player, dt, worldWidth, worldHeight) {
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      if (tok.collected) continue;

      if (tok.respawnTimer > 0) {
        tok.respawnTimer -= dt;
        if (tok.respawnTimer <= 0) {
          tok.x = tok.spawnX;
          tok.y = tok.spawnY;
          tok.vx = 0;
          tok.vy = 0;
          tok.falling = false;
        }
        continue;
      }

      if (tok.lightweight && windState.active) {
        const distToPlayer = Math.abs((tok.x + tok.r) - (player.x + player.w * 0.5));
        if (distToPlayer < 460 || tok.alwaysBlow) {
          tok.vx += (windState.forceX * 0.55) * dt;
        }
      }

      // Horizontal friction & move
      tok.vx *= Math.pow(0.25, dt);
      tok.x += tok.vx * dt;
      tok.x = Math.max(12, Math.min(worldWidth - tok.r * 2 - 12, tok.x));

      // Check if still supported by any solid platform underneath
      if (tok.lightweight) {
        const footProbe = { x: tok.x + tok.r - 4, y: tok.y + tok.r * 2 + 2, w: 8, h: 6 };
        let supported = false;
        for (let pIdx = 0; pIdx < platforms.length; pIdx++) {
          const p = platforms[pIdx];
          if (!isPlatformSolid(p)) continue;
          if (rectsOverlap(footProbe, p)) {
            supported = true;
            tok.y = p.y - tok.r * 2 - 4;
            tok.vy = 0;
            tok.falling = false;
            break;
          }
        }
        if (!supported) {
          tok.falling = true;
          tok.vy = Math.min(480, tok.vy + GRAVITY * 0.65 * dt);
          tok.y += tok.vy * dt;
          // Land on lower platform if encountered
          const box = { x: tok.x, y: tok.y, w: tok.r * 2, h: tok.r * 2 };
          for (let pIdx = 0; pIdx < platforms.length; pIdx++) {
            const p = platforms[pIdx];
            if (!isPlatformSolid(p)) continue;
            if (tok.vy > 0 && rectsOverlap(box, p)) {
              tok.y = p.y - tok.r * 2 - 4;
              tok.vy = 0;
              tok.falling = false;
              break;
            }
          }
          // If blown into lava, respawn at original perch after 5s so 100% remains possible
          if (checkLavaCollision({ x: tok.x, y: tok.y, w: tok.r * 2, h: tok.r * 2 }, lavaZones, worldHeight)) {
            tok.respawnTimer = 5.0;
          }
        }
      }
    }
  }

  const api = {
    GRAVITY,
    MAX_FALL_SPEED,
    rectsOverlap,
    isPlatformSolid,
    updatePlatforms,
    resolvePlayerCollisions,
    getVentState,
    getVentPlumeRect,
    getWindState,
    checkLavaCollision,
    updateTokens
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.MagmaCaliper = root.MagmaCaliper || {};
  root.MagmaCaliper.Physics = api;
})(typeof window !== 'undefined' ? window : globalThis);
