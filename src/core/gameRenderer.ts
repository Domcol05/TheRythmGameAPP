import { APP_CONFIG } from '../config';
import type { RecLayout, SessionBar } from '../types';

export interface RenderFrameParams {
  rows: SessionBar[];
  activeRowIdx: number;
  activeColIdx: number;
  frac: number;
  layout: RecLayout;
  bpm: number;
  barNum: number;
  elapsedSec: number;
  videoEl?: HTMLVideoElement | null;
}

/**
 * Disegna un singolo frame 720×1280 @30fps su Canvas offscreen/visibile
 * con camera frontale specchiata (Split-Screen 34%/66% o Full Camera),
 * griglia 5×4, chip rime e pallina parabolica con scia.
 * Pronto per l'uso con MediaRecorder in M3.
 */
export function renderGameFrame(
  ctx: CanvasRenderingContext2D,
  params: RenderFrameParams,
): void {
  const { width, height } = ctx.canvas;
  const { rows, activeRowIdx, activeColIdx, frac, layout, bpm, barNum, elapsedSec, videoEl } = params;

  // Sfondo gradiente viola/indaco
  const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, '#6A42F4');
  bgGrad.addColorStop(0.48, '#4928CA');
  bgGrad.addColorStop(1, '#2E1690');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // 1) Layer Camera (Split-Screen 34% / Full Camera)
  const camHeight =
    layout === 'split' ? Math.round(height * APP_CONFIG.stageSplitCameraRatio) : height;

  ctx.save();
  if (layout === 'split') {
    roundRectPath(ctx, 0, 0, width, camHeight, 0, 0, 32, 32);
    ctx.clip();
  }

  if (videoEl && videoEl.readyState >= 2) {
    // Disegno camera specchiata con crop aspect-fill
    const vw = videoEl.videoWidth || width;
    const vh = videoEl.videoHeight || camHeight;
    const scale = Math.max(width / vw, camHeight / vh);
    const dw = vw * scale;
    const dh = vh * scale;
    const dx = (width - dw) / 2;
    const dy = (camHeight - dh) / 2;
    ctx.translate(width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(videoEl, dx, dy, dw, dh);
  } else {
    // Placeholder studio scuro se webcam non ancora attiva
    const camGrad = ctx.createRadialGradient(width / 2, camHeight * 0.38, 40, width / 2, camHeight * 0.45, width * 0.7);
    camGrad.addColorStop(0, '#4a2a8f');
    camGrad.addColorStop(0.55, '#24134c');
    camGrad.addColorStop(1, '#110926');
    ctx.fillStyle = camGrad;
    ctx.fillRect(0, 0, width, camHeight);
  }
  ctx.restore();

  if (layout === 'full') {
    const scrim = ctx.createLinearGradient(0, 0, 0, height);
    scrim.addColorStop(0, 'rgba(20,9,60,0.1)');
    scrim.addColorStop(0.45, 'rgba(20,9,60,0.68)');
    scrim.addColorStop(1, 'rgba(16,7,48,0.88)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, width, height);
  }

  // 2) Badge REC & info sessione
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.52)';
  roundRectPath(ctx, 28, 28, 178, 44, 22, 22, 22, 22);
  ctx.fill();
  ctx.fillStyle = '#FF3B5C';
  ctx.beginPath();
  ctx.arc(54, 50, 7, 0, Math.PI * 2);
  ctx.fill();
  const mins = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
  const secs = String(Math.floor(elapsedSec % 60)).padStart(2, '0');
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 20px -apple-system, system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(`REC ${mins}:${secs}`, 72, 51);

  const infoText = `${Math.round(bpm)} BPM · Barra ${barNum}`;
  ctx.font = '700 20px -apple-system, system-ui, sans-serif';
  const tw = ctx.measureText(infoText).width;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  roundRectPath(ctx, width - tw - 62, 28, tw + 34, 44, 22, 22, 22, 22);
  ctx.fill();
  ctx.fillStyle = '#FACC15';
  ctx.fillText(infoText, width - tw - 45, 51);
  ctx.restore();

  // 3) Griglia 5×4 (nella zona inferiore 66% in split mode)
  const gridTop = layout === 'split' ? camHeight + 56 : Math.round(height * 0.38);
  const gridBottom = height - 96;
  const gridCenterY = (gridTop + gridBottom) / 2;
  const padX = 28;
  const numColW = 36;
  const gap = 12;
  const rowH = 92;
  const rowStep = rowH + gap;
  const cellW = (width - padX * 2 - numColW * 2 - gap * 5) / 4;

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, gridTop - 24, width, gridBottom - gridTop + 48);
  ctx.clip();

  const startRow = Math.max(0, activeRowIdx - 2);
  const endRow = Math.min(rows.length - 1, activeRowIdx + 3);
  let activeCellCenterX = 0;
  let nextCellCenterX = 0;
  let activeRowTopY = 0;

  for (let r = startRow; r <= endRow; r++) {
    const row = rows[r];
    const y = gridCenterY + (r - activeRowIdx) * rowStep - rowH / 2;
    const dist = Math.abs(r - activeRowIdx);
    const rowAlpha = dist <= 1 ? 1 : dist === 2 ? 0.6 : 0.25;
    ctx.globalAlpha = rowAlpha;

    // Numeri di barra laterali
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.font = '700 18px -apple-system, system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(row.barNum), padX + numColW - 8, y + rowH / 2);
    ctx.textAlign = 'left';
    ctx.fillText(String(row.barNum), width - padX - numColW + 8, y + rowH / 2);

    for (let c = 0; c < 4; c++) {
      const x = padX + numColW + gap + c * (cellW + gap);
      const isAct = r === activeRowIdx && c === activeColIdx;

      if (r === activeRowIdx && c === activeColIdx) {
        activeCellCenterX = x + cellW / 2;
        activeRowTopY = y;
      }
      if (r === activeRowIdx && c === (activeColIdx + 1) % 4) {
        nextCellCenterX = x + cellW / 2;
      }

      if (isAct) {
        ctx.fillStyle = 'rgba(222, 214, 255, 0.92)';
        ctx.strokeStyle = '#FFFFFF';
      } else if (row.isCountIn) {
        ctx.fillStyle = 'rgba(20, 10, 62, 0.55)';
        ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      } else {
        ctx.fillStyle = 'rgba(21, 11, 66, 0.56)';
        ctx.strokeStyle = 'rgba(255,255,255,0.10)';
      }

      roundRectPath(ctx, x, y, cellW, rowH, 16, 16, 16, 16);
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Chip parola sulla 4a colonna
      if (c === 3 && row.show && row.word && row.color) {
        ctx.fillStyle = row.color.bg;
        roundRectPath(ctx, x, y, cellW, rowH, 16, 16, 16, 16);
        ctx.fill();
        ctx.fillStyle = row.color.border;
        roundRectPath(ctx, x, y + rowH - 6, cellW, 6, 0, 0, 16, 16);
        ctx.fill();

        ctx.fillStyle = '#181134';
        ctx.font = '800 22px -apple-system, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(row.word, x + cellW / 2, y + rowH / 2 - 2, cellW - 14);
      }
    }
  }

  // 4) Pallina parabolica + scia di 4 sfere
  ctx.globalAlpha = 1;
  if (activeCellCenterX > 0) {
    const yBase = activeRowTopY - 14;
    const xB = activeColIdx < 3 ? nextCellCenterX : activeCellCenterX;
    const arcH = activeColIdx === 3 ? 34 : 52;

    for (let t = 4; t >= 1; t--) {
      const tf = Math.max(0, frac - t * 0.09);
      const tx = activeCellCenterX + (xB - activeCellCenterX) * tf;
      const ty = yBase - 4 * arcH * tf * (1 - tf);
      const radius = 16 - t * 2.5;
      ctx.fillStyle = `rgba(255, 180, 60, ${0.48 - t * 0.09})`;
      ctx.beginPath();
      ctx.arc(tx, ty, radius, 0, Math.PI * 2);
      ctx.fill();
    }

    const bx = activeCellCenterX + (xB - activeCellCenterX) * frac;
    const by = yBase - 4 * arcH * frac * (1 - frac);
    const ballGrad = ctx.createRadialGradient(bx - 6, by - 6, 2, bx, by, 20);
    ballGrad.addColorStop(0, '#FFF3A1');
    ballGrad.addColorStop(0.4, '#FFBE24');
    ballGrad.addColorStop(0.9, '#F97316');
    ballGrad.addColorStop(1, '#C2410C');
    ctx.fillStyle = ballGrad;
    ctx.beginPath();
    ctx.arc(bx, by, 18, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  tl: number,
  tr: number,
  br: number,
  bl: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + tl, y);
  ctx.lineTo(x + w - tr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + tr);
  ctx.lineTo(x + w, y + h - br);
  ctx.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
  ctx.lineTo(x + bl, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - bl);
  ctx.lineTo(x, y + tl);
  ctx.quadraticCurveTo(x, y, x + tl, y);
  ctx.closePath();
}
