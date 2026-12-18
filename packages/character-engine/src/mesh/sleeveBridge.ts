import { clamp } from '../math/geometry';
import type { Point2D, RasterLayerRegion } from '../types';

/**
 * Splits a pre-bent sleeve canvas into overlapping upper/forearm halves along the elbow bisector.
 * Uses a generous circular bleed cap + feathered transition so both DQS-skinned halves meet smoothly.
 */
export function splitBentSleeveCanvas(
  full: RasterLayerRegion,
  shoulder: Point2D,
  elbow: Point2D,
  wrist: Point2D,
  capRadiusSvg: number,
  texScale: number
): { upper: RasterLayerRegion; fore: RasterLayerRegion } {
  const uDir = { x: shoulder.x - elbow.x, y: shoulder.y - elbow.y };
  const uLen = Math.hypot(uDir.x, uDir.y) || 1;
  const fDir = { x: wrist.x - elbow.x, y: wrist.y - elbow.y };
  const fLen = Math.hypot(fDir.x, fDir.y) || 1;

  const nX = uDir.x / uLen - fDir.x / fLen;
  const nY = uDir.y / uLen - fDir.y / fLen;
  const nLen = Math.hypot(nX, nY) || 1;
  const bisX = nX / nLen;
  const bisY = nY / nLen;

  const capRadius = Math.max(capRadiusSvg, 16.5) * texScale;
  const ePx = (elbow.x - full.x) * texScale;
  const ePy = (elbow.y - full.y) * texScale;

  const buildHalf = (isUpper: boolean): RasterLayerRegion => {
    const c = document.createElement('canvas');
    c.width = full.canvas.width;
    c.height = full.canvas.height;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.drawImage(full.canvas, 0, 0);
      const imgData = ctx.getImageData(0, 0, c.width, c.height);
      const d = imgData.data;
      const w = c.width;
      const h = c.height;
      const sign = isUpper ? 1 : -1;
      for (let py = 0; py < h; py++) {
        for (let px = 0; px < w; px++) {
          const dx = px - ePx;
          const dy = py - ePy;
          const side = (dx * bisX + dy * bisY) * sign;
          const distSq = dx * dx + dy * dy;
          if (distSq <= capRadius * capRadius) {
            continue;
          }
          if (side < -5.0) {
            d[(py * w + px) * 4 + 3] = 0;
          } else if (side < 2.2) {
            const fade = clamp((side + 5.0) / 7.2, 0, 1);
            d[(py * w + px) * 4 + 3] = Math.round(d[(py * w + px) * 4 + 3] * fade);
          }
        }
      }
      ctx.putImageData(imgData, 0, 0);
    }
    return { canvas: c, x: full.x, y: full.y, w: full.w, h: full.h };
  };

  return { upper: buildHalf(true), fore: buildHalf(false) };
}

/**
 * Draws a subtle inner backing capsule under bent/extended sleeves so extreme elbow folds stay sealed.
 */
export function drawSleeveElbowBridge(
  ctx: CanvasRenderingContext2D,
  shoulder: Point2D,
  elbow: Point2D,
  wrist: Point2D,
  fill: string,
  ink: string,
  radius = 8.8
): void {
  const uAng = Math.atan2(shoulder.y - elbow.y, shoulder.x - elbow.x);
  const fAng = Math.atan2(wrist.y - elbow.y, wrist.x - elbow.x);

  const pA = { x: elbow.x + Math.cos(uAng) * 12, y: elbow.y + Math.sin(uAng) * 12 };
  const pB = { x: elbow.x + Math.cos(fAng) * 12, y: elbow.y + Math.sin(fAng) * 12 };

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.strokeStyle = ink;
  ctx.globalAlpha = 0.1;
  ctx.lineWidth = radius * 2 + 1.0;
  ctx.beginPath();
  ctx.moveTo(pA.x, pA.y);
  ctx.lineTo(elbow.x, elbow.y);
  ctx.lineTo(pB.x, pB.y);
  ctx.stroke();

  const grad = ctx.createRadialGradient(
    elbow.x - radius * 0.2,
    elbow.y - radius * 0.2,
    1.5,
    elbow.x,
    elbow.y,
    radius * 1.4
  );
  grad.addColorStop(0, fill);
  grad.addColorStop(1, '#E6DFD1');
  ctx.globalAlpha = 1;
  ctx.strokeStyle = grad;
  ctx.lineWidth = radius * 2;
  ctx.beginPath();
  ctx.moveTo(pA.x, pA.y);
  ctx.lineTo(elbow.x, elbow.y);
  ctx.lineTo(pB.x, pB.y);
  ctx.stroke();
  ctx.restore();
}

/**
 * Sculpted shoulder deltoid cap with subtle woven diamond cross-hatch matching bamboo fabric
 * so arm elevations blend cleanly into the bodice armhole without a stark blank oval.
 */
export function drawShoulderSocketBridge(
  ctx: CanvasRenderingContext2D,
  shoulder: Point2D,
  elbow: Point2D,
  radius: number,
  fill: string,
  ink: string,
  trimColor = '#C9A255'
): void {
  const dirX = elbow.x - shoulder.x;
  const dirY = elbow.y - shoulder.y;
  const len = Math.hypot(dirX, dirY) || 1;
  const ux = dirX / len;
  const uy = dirY / len;
  const capEnd = {
    x: shoulder.x + ux * (radius * 1.25),
    y: shoulder.y + uy * (radius * 1.25),
  };

  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = ink;
  ctx.globalAlpha = 0.08;
  ctx.lineWidth = radius * 2 + 1.0;
  ctx.beginPath();
  ctx.moveTo(shoulder.x, shoulder.y);
  ctx.lineTo(capEnd.x, capEnd.y);
  ctx.stroke();

  // Warm cream base matching sleeve gradient
  const grad = ctx.createRadialGradient(
    shoulder.x - radius * 0.25,
    shoulder.y - radius * 0.3,
    1.5,
    shoulder.x,
    shoulder.y,
    radius * 1.45
  );
  grad.addColorStop(0, fill);
  grad.addColorStop(1, '#E3DCCD');
  ctx.globalAlpha = 0.96;
  ctx.strokeStyle = grad;
  ctx.lineWidth = radius * 1.9;
  ctx.beginPath();
  ctx.moveTo(shoulder.x, shoulder.y);
  ctx.lineTo(capEnd.x, capEnd.y);
  ctx.stroke();

  // Subtle woven diamond accents inside socket cap
  ctx.beginPath();
  ctx.arc(shoulder.x + ux * 2, shoulder.y + uy * 2, radius * 0.85, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = trimColor;
  ctx.globalAlpha = 0.22;
  ctx.lineWidth = 0.65;
  const step = 7;
  for (let d = -14; d <= 14; d += step) {
    ctx.beginPath();
    ctx.moveTo(shoulder.x - 14, shoulder.y + d - 14);
    ctx.lineTo(shoulder.x + 14, shoulder.y + d + 14);
    ctx.moveTo(shoulder.x - 14, shoulder.y + d + 14);
    ctx.lineTo(shoulder.x + 14, shoulder.y + d - 14);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Slim tapered wrist transition rendered *under* the sleeve cuff edge so the cuff button & hem
 * overlap the wrist cleanly instead of being covered by an opaque skin blob.
 */
export function drawWristCuffBridge(
  ctx: CanvasRenderingContext2D,
  elbow: Point2D,
  wrist: Point2D,
  skinColor: string,
  inkColor: string
): void {
  const dx = wrist.x - elbow.x;
  const dy = wrist.y - elbow.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const pBack = { x: wrist.x - ux * 6.0, y: wrist.y - uy * 6.0 };
  const pFwd = { x: wrist.x + ux * 3.5, y: wrist.y + uy * 3.5 };

  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = inkColor;
  ctx.globalAlpha = 0.72;
  ctx.lineWidth = 8.4;
  ctx.beginPath();
  ctx.moveTo(pBack.x, pBack.y);
  ctx.lineTo(pFwd.x, pFwd.y);
  ctx.stroke();

  ctx.globalAlpha = 1;
  ctx.strokeStyle = skinColor;
  ctx.lineWidth = 6.2;
  ctx.beginPath();
  ctx.moveTo(pBack.x, pBack.y);
  ctx.lineTo(pFwd.x, pFwd.y);
  ctx.stroke();
  ctx.restore();
}
