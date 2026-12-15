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

    function drawInspectionLoupe(jawMm, actualMm) {
      // Two circular loupes on the right side of the canvas:
      // 1) Contact Zoom (20x)  2) Vernier Alignment Zoom (5x)
      const cx1 = 835;
      const cy1 = 92;
      const r1 = 68;

      // Loupe 1: Jaw-Component Edge Contact (20x scale: 1 mm = 220 px -> 0.05 mm = 11 px!)
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx1, cy1, r1, 0, Math.PI * 2);
      ctx.fillStyle = '#090d12';
      ctx.fill();
      ctx.clip();

      const zoomPxPerMm = 220;
      const diffMm = jawMm - actualMm;
      const centerEdgeX = cx1;
      const jawEdgeX = centerEdgeX + diffMm * zoomPxPerMm;

      // Component body on left
      ctx.fillStyle = '#78909c';
      ctx.fillRect(cx1 - r1, cy1 - 28, r1, 56);
      ctx.strokeStyle = '#ffd54f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(centerEdgeX, cy1 - 32);
      ctx.lineTo(centerEdgeX, cy1 + 32);
      ctx.stroke();

      // Movable jaw face on right
      const isFlush = Math.abs(diffMm) < 0.001;
      const isOverlap = diffMm < -0.001;
      ctx.fillStyle = isOverlap ? 'rgba(255, 77, 90, 0.72)' : 'rgba(176, 190, 197, 0.9)';
      ctx.fillRect(jawEdgeX, cy1 - 44, r1 * 2, 88);
      ctx.strokeStyle = isFlush ? '#2ee59d' : isOverlap ? '#ff4d5a' : '#4dd0e1';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(jawEdgeX, cy1 - 44);
      ctx.lineTo(jawEdgeX, cy1 + 44);
      ctx.stroke();

      // Flush indicator text inside loupe
      ctx.fillStyle = isFlush ? '#2ee59d' : isOverlap ? '#ff8a93' : '#b2ebf2';
      ctx.font = 'bold 11px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(isFlush ? 'FLUSH CONTACT' : isOverlap ? 'OVER-TIGHT!' : 'GAP: ' + diffMm.toFixed(2) + 'mm', cx1, cy1 + 52);
      ctx.restore();

      ctx.strokeStyle = Math.abs(diffMm) < 0.001 ? '#2ee59d' : '#ffab40';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx1, cy1, r1, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#b0bec5';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('20× JAW CONTACT', cx1, cy1 + r1 + 13);

      // Loupe 2: Vernier Scale Alignment Zoom
      const cx2 = 835;
      const cy2 = 228;
      const r2 = 58;
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx2, cy2, r2, 0, Math.PI * 2);
      ctx.fillStyle = '#111821';
      ctx.fill();
      ctx.clip();

      const vZoom = 34; // px per mm inside vernier loupe
      const alignedIdx = Math.round((jawMm * 20) % 20);
      const centerMm = jawMm + alignedIdx * 0.95;

      // Upper main scale ticks
      ctx.strokeStyle = '#eceff1';
      ctx.fillStyle = '#cfd8dc';
      ctx.font = '10px Consolas, monospace';
      ctx.textAlign = 'center';
      const minMain = Math.floor(centerMm - 2);
      const maxMain = Math.ceil(centerMm + 2);
      for (let m = minMain; m <= maxMain; m++) {
        if (m < 0 || m > MAX_MM) continue;
        const tx = cx2 + (m - centerMm) * vZoom;
        ctx.lineWidth = m % 5 === 0 ? 2 : 1.2;
        ctx.beginPath();
        ctx.moveTo(tx, cy2 - 26);
        ctx.lineTo(tx, cy2 - 2);
        ctx.stroke();
        ctx.fillText(String(m), tx, cy2 - 30);
      }

      // Lower vernier scale ticks around aligned mark
      for (let k = Math.max(0, alignedIdx - 2); k <= Math.min(20, alignedIdx + 2); k++) {
        const posMm = jawMm + k * 0.95;
        const tx = cx2 + (posMm - centerMm) * vZoom;
        const isAligned = k === alignedIdx;
        ctx.strokeStyle = isAligned ? '#2ee59d' : '#4dd0e1';
        ctx.lineWidth = isAligned ? 2.5 : 1.2;
        ctx.beginPath();
        ctx.moveTo(tx, cy2 + 2);
        ctx.lineTo(tx, cy2 + 24);
        ctx.stroke();
        ctx.fillStyle = isAligned ? '#2ee59d' : '#80deea';
        ctx.fillText('.' + String(k * 5).padStart(2, '0'), tx, cy2 + 37);
      }

      ctx.strokeStyle = '#37474f';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx2 - r2, cy2);
      ctx.lineTo(cx2 + r2, cy2);
      ctx.stroke();
      ctx.restore();

      ctx.strokeStyle = '#4dd0e1';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx2, cy2, r2, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#80deea';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('VERNIER ALIGNMENT', cx2, cy2 + r2 + 13);
    }

    function render() {
      if (!ctx) return;
      const W = canvas.width;
      const H = canvas.height;
      ctx.clearRect(0, 0, W, H);

      // Workshop blueprint background grid
      ctx.fillStyle = '#0d1117';
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(77, 208, 225, 0.06)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < W; gx += 24) {
        ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke();
      }
      for (let gy = 0; gy < H; gy += 24) {
        ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke();
      }

      const jawMm = ticksToMm(state.jawTicks);
      const jawX = getJawX();

      // Main Steel Beam (0 to 40 mm + tail)
      const beamGrad = ctx.createLinearGradient(0, GEOM.beamY, 0, GEOM.beamY + GEOM.beamH);
      beamGrad.addColorStop(0, '#cfd8dc');
      beamGrad.addColorStop(0.5, '#b0bec5');
      beamGrad.addColorStop(1, '#78909c');
      ctx.fillStyle = beamGrad;
      ctx.fillRect(GEOM.zeroX - 34, GEOM.beamY, MAX_MM * GEOM.pxPerMm + 90, GEOM.beamH);
      ctx.strokeStyle = '#37474f';
      ctx.lineWidth = 2;
      ctx.strokeRect(GEOM.zeroX - 34, GEOM.beamY, MAX_MM * GEOM.pxPerMm + 90, GEOM.beamH);

      // Fixed Left Jaw
      ctx.fillStyle = '#90a4ae';
      ctx.beginPath();
      ctx.moveTo(GEOM.zeroX - 28, GEOM.beamY);
      ctx.lineTo(GEOM.zeroX, GEOM.beamY);
      ctx.lineTo(GEOM.zeroX, GEOM.jawBottomY);
      ctx.lineTo(GEOM.zeroX - 10, GEOM.jawBottomY);
      ctx.lineTo(GEOM.zeroX - 28, GEOM.jawTopY + 32);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Upper inside-jaw horn (aesthetic realism)
      ctx.beginPath();
      ctx.moveTo(GEOM.zeroX - 16, GEOM.beamY);
      ctx.lineTo(GEOM.zeroX, GEOM.beamY);
      ctx.lineTo(GEOM.zeroX, GEOM.beamY - 34);
      ctx.lineTo(GEOM.zeroX - 16, GEOM.beamY - 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Main Scale Millimetre Graduations (0..40 mm)
      ctx.fillStyle = '#102027';
      ctx.strokeStyle = '#102027';
      ctx.font = 'bold 11px Consolas, monospace';
      ctx.textAlign = 'center';
      for (let mm = 0; mm <= MAX_MM; mm++) {
        const x = GEOM.zeroX + mm * GEOM.pxPerMm;
        const tickLen = mm % 10 === 0 ? 18 : mm % 5 === 0 ? 13 : 8;
        ctx.lineWidth = mm % 5 === 0 ? 1.6 : 1;
        ctx.beginPath();
        ctx.moveTo(x, GEOM.beamY + GEOM.beamH);
        ctx.lineTo(x, GEOM.beamY + GEOM.beamH - tickLen);
        ctx.stroke();
        if (mm % 5 === 0) {
          ctx.fillText(String(mm), x, GEOM.beamY + 16);
        }
      }

      // Metal Component placed between fixed jaw (0) and actualMm
      if (state.challenge) {
        const compWidth = state.challenge.actualMm * GEOM.pxPerMm;
        drawComponentShape(state.challenge.partType, GEOM.zeroX, 174, compWidth);
      }

      // Movable Vernier Carriage & Jaw
      const vernierSpanPx = 19 * GEOM.pxPerMm; // 20 vernier divisions = 19 mm
      const carriageW = vernierSpanPx + 24;
      const carriageGrad = ctx.createLinearGradient(0, GEOM.beamY - 6, 0, GEOM.beamY + GEOM.beamH + 26);
      carriageGrad.addColorStop(0, '#546e7a');
      carriageGrad.addColorStop(0.5, '#37474f');
      carriageGrad.addColorStop(1, '#263238');

      // Movable lower jaw
      ctx.fillStyle = '#b0bec5';
      ctx.strokeStyle = '#263238';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(jawX, GEOM.beamY + GEOM.beamH);
      ctx.lineTo(jawX + 26, GEOM.beamY + GEOM.beamH);
      ctx.lineTo(jawX + 26, GEOM.jawTopY + 34);
      ctx.lineTo(jawX + 10, GEOM.jawBottomY);
      ctx.lineTo(jawX, GEOM.jawBottomY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Movable upper horn
      ctx.beginPath();
      ctx.moveTo(jawX, GEOM.beamY);
      ctx.lineTo(jawX + 16, GEOM.beamY - 12);
      ctx.lineTo(jawX, GEOM.beamY - 34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Vernier slider body (with window showing main scale above)
      ctx.fillStyle = carriageGrad;
      ctx.strokeStyle = state.dragging ? '#ffd54f' : '#78909c';
      ctx.lineWidth = 2;
      ctx.fillRect(jawX - 4, GEOM.beamY + GEOM.beamH - 2, carriageW, 30);
      ctx.strokeRect(jawX - 4, GEOM.beamY + GEOM.beamH - 2, carriageW, 30);

      // Thumb grip knurling
      ctx.fillStyle = '#ff9800';
      ctx.fillRect(jawX + carriageW - 36, GEOM.beamY + GEOM.beamH + 20, 28, 12);
      ctx.strokeStyle = '#263238';
      for (let k = 0; k < 5; k++) {
        ctx.beginPath();
        ctx.moveTo(jawX + carriageW - 32 + k * 5, GEOM.beamY + GEOM.beamH + 22);
        ctx.lineTo(jawX + carriageW - 32 + k * 5, GEOM.beamY + GEOM.beamH + 30);
        ctx.stroke();
      }

      // 20-division Vernier Scale graduations (0.95 mm pitch)
      const alignedIdx = Math.round((jawMm * 20) % 20);
      for (let i = 0; i <= 20; i++) {
        const vx = jawX + i * 0.95 * GEOM.pxPerMm;
        const isAligned = i === alignedIdx;
        ctx.strokeStyle = isAligned ? '#2ee59d' : '#4dd0e1';
        ctx.lineWidth = isAligned ? 2 : 1;
        const tH = i % 2 === 0 ? 11 : 7;
        ctx.beginPath();
        ctx.moveTo(vx, GEOM.beamY + GEOM.beamH - 2);
        ctx.lineTo(vx, GEOM.beamY + GEOM.beamH - 2 + tH);
        ctx.stroke();
      }

      // Vernier "0" label & aligned reading callout
      ctx.fillStyle = '#ffd54f';
      ctx.font = 'bold 10px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('0', jawX, GEOM.beamY + GEOM.beamH + 20);

      // Instruction hint at bottom left
      ctx.fillStyle = '#90a4ae';
      ctx.font = '12px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('Drag the slider, scroll wheel, or press ↑ / ↓ to adjust jaws in exact 0.05 mm steps.', 26, H - 16);

      // Draw Contact + Vernier Inspection Loupes
      if (state.challenge) {
        drawInspectionLoupe(jawMm, state.challenge.actualMm);
      }
    }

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
