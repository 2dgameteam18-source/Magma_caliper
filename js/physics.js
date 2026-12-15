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

  const api = { GRAVITY, MAX_FALL_SPEED, rectsOverlap, isPlatformSolid, updatePlatforms };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.MagmaCaliper = root.MagmaCaliper || {};
  root.MagmaCaliper.Physics = api;
})(typeof window !== 'undefined' ? window : globalThis);