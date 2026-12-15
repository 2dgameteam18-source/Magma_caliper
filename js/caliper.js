(function (root) {
  'use strict';

  const MAX_MM = 40;
  const TICKS_PER_MM = 20; // 1 tick = 0.05 mm
  const MAX_TICKS = MAX_MM * TICKS_PER_MM; // 800

  function mmToTicks(mm) {
    return Math.max(0, Math.min(MAX_TICKS, Math.round(mm * TICKS_PER_MM)));
  }

  function ticksToMm(ticks) {
    const clamped = Math.max(0, Math.min(MAX_TICKS, Math.round(ticks)));
    return clamped / TICKS_PER_MM;
  }

  function formatMm(mm) {
    return ticksToMm(mmToTicks(mm)).toFixed(2);
  }

  function evaluateTolerance(readingMm, targetMm, toleranceMm) {
    const rTicks = mmToTicks(readingMm);
    const minTicks = mmToTicks(targetMm - toleranceMm);
    const maxTicks = mmToTicks(targetMm + toleranceMm);
    return {
      inTolerance: rTicks >= minTicks && rTicks <= maxTicks,
      readingMm: ticksToMm(rTicks),
      minMm: ticksToMm(minTicks),
      maxMm: ticksToMm(maxTicks)
    };
  }

  function evaluateMeasurement(jawTicks, actualMm, toleranceTicks) {
    const actualTicks = mmToTicks(actualMm);
    const tol = Number.isInteger(toleranceTicks) ? toleranceTicks : 0;
    const diff = jawTicks - actualTicks;
    if (Math.abs(diff) <= tol) {
      return {
        correct: true,
        status: 'CORRECT MEASUREMENT',
        detail: 'Reading locked at ' + ticksToMm(actualTicks).toFixed(2) + ' mm. Now sort into ACCEPTED or REJECTED.'
      };
    }
    if (diff < 0) {
      return {
        correct: false,
        status: 'INCORRECT MEASUREMENT',
        detail: 'Jaws are over-compressed past the component edge! Open the jaw slightly.'
      };
    }
    return {
      correct: false,
      status: 'INCORRECT MEASUREMENT',
      detail: 'Gap detected between movable jaw and component! Close the jaws flush.'
    };
  }

  function evaluateSort(choice, challenge) {
    const tolResult = evaluateTolerance(challenge.actualMm, challenge.targetMm, challenge.toleranceMm);
    const expectedChoice = tolResult.inTolerance ? 'accept' : 'reject';
    if (choice === expectedChoice) {
      return {
        correct: true,
        expected: expectedChoice,
        status: choice === 'accept' ? 'COMPONENT ACCEPTED' : 'COMPONENT REJECTED',
        detail:
          choice === 'accept'
            ? 'COMPONENT ACCEPTED: ' + formatMm(challenge.actualMm) + ' mm is within ' + tolResult.minMm.toFixed(2) + '–' + tolResult.maxMm.toFixed(2) + ' mm.'
            : 'COMPONENT REJECTED: ' + formatMm(challenge.actualMm) + ' mm is outside ' + tolResult.minMm.toFixed(2) + '–' + tolResult.maxMm.toFixed(2) + ' mm.'
      };
    }
    return {
      correct: false,
      expected: expectedChoice,
      status: 'INCORRECT SORT',
      detail:
        expectedChoice === 'accept'
          ? 'Incorrect sort! ' + formatMm(challenge.actualMm) + ' mm is WITHIN ' + tolResult.minMm.toFixed(2) + '–' + tolResult.maxMm.toFixed(2) + ' mm. Try ACCEPTED.'
          : 'Incorrect sort! ' + formatMm(challenge.actualMm) + ' mm is OUTSIDE ' + tolResult.minMm.toFixed(2) + '–' + tolResult.maxMm.toFixed(2) + ' mm. Try REJECTED.'
    };
  }

  function createCaliperController(canvas, callbacks) {
    const ctx = canvas ? canvas.getContext('2d') : null;
    const state = {
      jawTicks: 400, // 20.00 mm default
      challenge: null,
      measured: false,
      dragging: false,
      dragOffsetPx: 0,
      lastFeedbackType: 'info',
      assistContact: false
    };

    // Caliper geometry in canvas coordinates (960 x 300)
    const GEOM = {
      zeroX: 118,
      pxPerMm: 14.2,
      beamY: 84,
      beamH: 40,
      jawTopY: 124,
      jawBottomY: 222
    };

    function getJawX() {
      return GEOM.zeroX + ticksToMm(state.jawTicks) * GEOM.pxPerMm;
    }

    function setJawTicks(nextTicks) {
      const clamped = Math.max(0, Math.min(MAX_TICKS, Math.round(nextTicks)));
      if (clamped !== state.jawTicks) {
        state.jawTicks = clamped;
        state.measured = false;
        if (callbacks && callbacks.onChange) callbacks.onChange(ticksToMm(state.jawTicks));
      }
      render();
    }

    function adjustTicks(deltaTicks) {
      setJawTicks(state.jawTicks + deltaTicks);
    }

    function loadChallenge(challenge, assistContact) {
      state.challenge = challenge;
      state.measured = false;
      state.assistContact = Boolean(assistContact);
      // Start jaw cleanly open past the component so player actively clamps it
      const openMm = Math.min(MAX_MM - 1, Math.max(6, challenge.actualMm + 4.5));
      state.jawTicks = mmToTicks(openMm);
      if (callbacks && callbacks.onChange) callbacks.onChange(ticksToMm(state.jawTicks));
      render();
    }

    function attemptMeasure() {
      if (!state.challenge) return null;
      const result = evaluateMeasurement(state.jawTicks, state.challenge.actualMm, 0);
      if (result.correct) {
        state.measured = true;
      }
      render();
      return result;
    }

    function attemptSort(choice) {
      if (!state.challenge || !state.measured) return null;
      return evaluateSort(choice, state.challenge);
    }

    function canvasPoint(evt) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: (evt.clientX - rect.left) * (canvas.width / rect.width),
        y: (evt.clientY - rect.top) * (canvas.height / rect.height)
      };
    }

    function bindEvents() {
      if (!canvas) return;
      canvas.addEventListener('mousedown', function (e) {
        const pt = canvasPoint(e);
        const jawX = getJawX();
        // Grab slider carriage or jaw area if close, else jump/slide jaw to clicked mm
        if (Math.abs(pt.x - jawX) < 120 && pt.y >= 64 && pt.y <= 240) {
          state.dragging = true;
          state.dragOffsetPx = pt.x - jawX;
        } else if (pt.x >= GEOM.zeroX - 10 && pt.x <= GEOM.zeroX + MAX_MM * GEOM.pxPerMm + 40 && pt.y >= 64 && pt.y <= 240) {
          const targetMm = (pt.x - GEOM.zeroX) / GEOM.pxPerMm;
          setJawTicks(mmToTicks(targetMm));
          state.dragging = true;
          state.dragOffsetPx = 0;
        }
      });

      root.addEventListener('mousemove', function (e) {
        if (!state.dragging) return;
        const pt = canvasPoint(e);
        const targetMm = (pt.x - state.dragOffsetPx - GEOM.zeroX) / GEOM.pxPerMm;
        setJawTicks(mmToTicks(targetMm));
      });

      root.addEventListener('mouseup', function () {
        state.dragging = false;
      });

      canvas.addEventListener('wheel', function (e) {
        e.preventDefault();
        const dir = e.deltaY < 0 ? 1 : -1;
        adjustTicks(dir);
      }, { passive: false });
    }

    function drawComponentShape(partType, x0, yCenter, widthPx) {
      const h = 42;
      const y0 = yCenter - h / 2;

      const grad = ctx.createLinearGradient(x0, y0, x0, y0 + h);
      grad.addColorStop(0, '#cfd8dc');
      grad.addColorStop(0.35, '#90a4ae');
      grad.addColorStop(0.7, '#546e7a');
      grad.addColorStop(1, '#37474f');

      ctx.save();
      ctx.fillStyle = grad;
      ctx.strokeStyle = '#eceff1';
      ctx.lineWidth = 1.5;

      if (partType === 'gear' || partType === 'flange') {
        ctx.fillRect(x0, y0 + 5, widthPx, h - 10);
        ctx.strokeRect(x0, y0 + 5, widthPx, h - 10);
        // Gear teeth ridges
        ctx.fillStyle = '#b0bec5';
        ctx.fillRect(x0 + widthPx * 0.25, y0, widthPx * 0.5, h);
        ctx.strokeRect(x0 + widthPx * 0.25, y0, widthPx * 0.5, h);
      } else if (partType === 'bushing' || partType === 'collar') {
        ctx.beginPath();
        ctx.roundRect(x0, y0 + 2, widthPx, h - 4, 3);
        ctx.fill();
        ctx.stroke();
        // Inner bore groove shading
        ctx.fillStyle = 'rgba(15, 20, 26, 0.45)';
        ctx.fillRect(x0 + 4, yCenter - 7, Math.max(4, widthPx - 8), 14);
      } else {
        // Precision cylinder / valve pin
        ctx.fillRect(x0, y0 + 4, widthPx, h - 8);
        ctx.strokeRect(x0, y0 + 4, widthPx, h - 8);
        ctx.fillStyle = 'rgba(255, 167, 38, 0.28)';
        ctx.fillRect(x0 + 2, y0 + 9, Math.max(2, widthPx - 4), 5);
      }

      // Crisp measurement right-edge marker line
      ctx.strokeStyle = '#ffd54f';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x0 + widthPx, y0 - 2);
      ctx.lineTo(x0 + widthPx, y0 + h + 2);
      ctx.stroke();
      ctx.restore();
    }

    function render() {}
    bindEvents();

    return {
      loadChallenge,
      adjustTicks,
      setJawTicks,
      attemptMeasure,
      attemptSort,
      render,
      getJawMm: function () { return ticksToMm(state.jawTicks); },
      getJawTicks: function () { return state.jawTicks; },
      isMeasured: function () { return state.measured; }
    };
  }

  const api = {
    MAX_MM,
    TICKS_PER_MM,
    MAX_TICKS,
    mmToTicks,
    ticksToMm,
    formatMm,
    evaluateTolerance,
    evaluateMeasurement,
    evaluateSort,
    createCaliperController
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.MagmaCaliper = root.MagmaCaliper || {};
  root.MagmaCaliper.Caliper = api;
})(typeof window !== 'undefined' ? window : globalThis);