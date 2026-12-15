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

  const api = { MAX_MM, TICKS_PER_MM, MAX_TICKS, mmToTicks, ticksToMm, formatMm, evaluateTolerance, evaluateMeasurement, evaluateSort };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.MagmaCaliper = root.MagmaCaliper || {};
  root.MagmaCaliper.Caliper = api;
})(typeof window !== 'undefined' ? window : globalThis);