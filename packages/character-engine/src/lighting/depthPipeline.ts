import { clamp, DEG2RAD } from '../math/geometry';
import type { CharacterColorTokens, Point2D, RasterLayerRegion } from '../types';

/**
 * Reusable 2.5D Volumetric Depth & Lighting Pipeline (Live2D / Inochi2D principles).
 *  1) Isolated multi-slot offscreen scratch buffers prevent compositing overlap bugs
 *  2) Exact alpha-masked cylindrical key/core/rim lighting (`source-atop` — zero bleed)
 *  3) Spine-anchored micro-parallax + Live2D-style Angle-X head turn offsets
 *  4) Sculpted back-of-head hair dome, back-bodice seam overlay, and fabric fold ripples
 */

type ScratchSlot = 'rigid' | 'skirt' | 'arm' | 'limb';
const scratchPool = new Map<ScratchSlot, { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D }>();

function getScratch(
  slot: ScratchSlot,
  w: number,
  h: number
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  if (typeof document === 'undefined') return null;
  let entry = scratchPool.get(slot);
  if (!entry) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    entry = { canvas, ctx };
    scratchPool.set(slot, entry);
  }
  const tw = Math.max(2, Math.ceil(w));
  const th = Math.max(2, Math.ceil(h));
  if (entry.canvas.width < tw || entry.canvas.height < th) {
    entry.canvas.width = Math.max(entry.canvas.width, tw);
    entry.canvas.height = Math.max(entry.canvas.height, th);
  }
  entry.ctx.setTransform(1, 0, 0, 1, 0, 0);
  entry.ctx.globalCompositeOperation = 'source-over';
  entry.ctx.globalAlpha = 1;
  entry.ctx.clearRect(0, 0, entry.canvas.width, entry.canvas.height);
  return entry;
}

export interface DepthParallaxOffsets {
  /** Back ear wisps stay tucked cleanly inside cranium (prevents ear-horn artifact) */
  hairBackX: number;
  /** Shared torso/waist/collar anchor keeps garment seams tightly sealed */
  torsoX: number;
  /** Free-hanging skirt hem flares softly relative to locked waist */
  skirtBackHemX: number;
  skirtFrontHemX: number;
  /** Subtle head & braid orbital motion around neck pivot */
  headX: number;
  /** Live2D Angle-X face feature shift inside the jaw contour */
  faceShiftX: number;
  /** Front hair crown shift for 2.5D skull curvature */
  frontHairShiftX: number;
  braidX: number;
  headLiftY: number;
}

export function computeDepthParallax(turnYaw: number, enabled: boolean): DepthParallaxOffsets {
  if (!enabled) {
    return {
      hairBackX: 0,
      torsoX: 0,
      skirtBackHemX: 0,
      skirtFrontHemX: 0,
      headX: 0,
      faceShiftX: 0,
      frontHairShiftX: 0,
      braidX: 0,
      headLiftY: 0,
    };
  }
  const yaw = clamp(turnYaw, -1, 1);
  return {
    hairBackX: yaw * 1.1,
    torsoX: yaw * 1.4,
    skirtBackHemX: -yaw * 2.2,
    skirtFrontHemX: yaw * 2.8,
    headX: yaw * 1.6,
    faceShiftX: yaw * 5.8,
    frontHairShiftX: yaw * 2.6,
    braidX: yaw * 2.0,
    headLiftY: -Math.abs(yaw) * 1.2,
  };
}

export interface CylindricalShadeOptions {
  turnYaw?: number;
  shadowStrength?: number;
  highlightStrength?: number;
  rimStrength?: number;
  depthDim?: number;
  solidOverlayColor?: string;
  solidOverlayAlpha?: number;
}

function applyCylindricalMask(
  sctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  shade: CylindricalShadeOptions
): void {
  const {
    turnYaw = 0,
    shadowStrength = 0,
    highlightStrength = 0,
    rimStrength = 0,
    depthDim = 0,
    solidOverlayColor,
    solidOverlayAlpha = 0,
  } = shade;

  sctx.globalCompositeOperation = 'source-atop';

  if (solidOverlayColor && solidOverlayAlpha > 0.01) {
    sctx.fillStyle = solidOverlayColor;
    sctx.globalAlpha = clamp(solidOverlayAlpha, 0, 1);
    sctx.fillRect(x, y, w, h);
    sctx.globalAlpha = 1;
  }

  if (shadowStrength > 0.005 || highlightStrength > 0.005 || rimStrength > 0.005) {
    const shift = clamp(turnYaw, -1, 1) * 0.18;
    const grad = sctx.createLinearGradient(x, y + h * 0.08, x + w, y + h * 0.22);
    const keyStop = clamp(0.18 - shift, 0.04, 0.44);
    const midStop = clamp(0.54 - shift * 0.55, 0.32, 0.72);
    const darkStop = clamp(0.84 - shift * 0.25, 0.64, 0.94);

    grad.addColorStop(0, `rgba(255, 248, 232, ${highlightStrength.toFixed(3)})`);
    grad.addColorStop(keyStop, `rgba(255, 248, 232, ${(highlightStrength * 0.42).toFixed(3)})`);
    grad.addColorStop(midStop, 'rgba(0, 0, 0, 0)');
    grad.addColorStop(darkStop, `rgba(28, 26, 38, ${shadowStrength.toFixed(3)})`);
    grad.addColorStop(1, `rgba(218, 228, 250, ${rimStrength.toFixed(3)})`);

    sctx.fillStyle = grad;
    sctx.fillRect(x, y, w, h);
  }

  if (depthDim > 0.005) {
    sctx.fillStyle = `rgba(30, 28, 40, ${clamp(depthDim, 0, 0.35).toFixed(3)})`;
    sctx.fillRect(x, y, w, h);
  }

  sctx.globalCompositeOperation = 'source-over';
}

export function drawShadedRigidLayer(
  ctx: CanvasRenderingContext2D,
  layer: RasterLayerRegion,
  restPivot: Point2D,
  targetPivot: Point2D,
  deltaDegCW: number,
  scaleX = 1,
  scaleY = 1,
  shade: CylindricalShadeOptions = {},
  clipPath?: Path2D
): void {
  const needsShade =
    (shade.shadowStrength ?? 0) > 0.005 ||
    (shade.highlightStrength ?? 0) > 0.005 ||
    (shade.rimStrength ?? 0) > 0.005 ||
    (shade.depthDim ?? 0) > 0.005 ||
    ((shade.solidOverlayAlpha ?? 0) > 0.01 && Boolean(shade.solidOverlayColor));

  if (!needsShade) {
    ctx.save();
    if (clipPath) ctx.clip(clipPath);
    ctx.translate(targetPivot.x, targetPivot.y);
    ctx.rotate(deltaDegCW * DEG2RAD);
    ctx.scale(scaleX, scaleY);
    ctx.translate(-restPivot.x, -restPivot.y);
    ctx.drawImage(layer.canvas, layer.x, layer.y, layer.w, layer.h);
    ctx.restore();
    return;
  }

  const cw = layer.canvas.width;
  const ch = layer.canvas.height;
  const scratch = getScratch('rigid', cw, ch);
  if (!scratch) return;
  const { canvas: sc, ctx: sctx } = scratch;

  sctx.drawImage(layer.canvas, 0, 0, cw, ch);
  applyCylindricalMask(sctx, 0, 0, cw, ch, shade);

  ctx.save();
  if (clipPath) ctx.clip(clipPath);
  ctx.translate(targetPivot.x, targetPivot.y);
  ctx.rotate(deltaDegCW * DEG2RAD);
  ctx.scale(scaleX, scaleY);
  ctx.translate(-restPivot.x, -restPivot.y);
  ctx.drawImage(sc, 0, 0, cw, ch, layer.x, layer.y, layer.w, layer.h);
  ctx.restore();
}

export interface CompositedRegionSpec {
  slot: Exclude<ScratchSlot, 'rigid'>;
  minX: number;
  minY: number;
  width: number;
  height: number;
  pixelScale?: number;
}

export function drawCompositedShadedGroup(
  ctx: CanvasRenderingContext2D,
  spec: CompositedRegionSpec,
  shade: CylindricalShadeOptions,
  drawGeometry: (sctx: CanvasRenderingContext2D) => void,
  drawInsideMask?: (sctx: CanvasRenderingContext2D) => void
): void {
  const scale = spec.pixelScale ?? 2.5;
  const pw = Math.ceil(spec.width * scale);
  const ph = Math.ceil(spec.height * scale);
  const scratch = getScratch(spec.slot, pw, ph);
  if (!scratch) {
    drawGeometry(ctx);
    return;
  }
  const { canvas: sc, ctx: sctx } = scratch;

  sctx.save();
  sctx.scale(scale, scale);
  sctx.translate(-spec.minX, -spec.minY);
  drawGeometry(sctx);
  sctx.restore();

  if (drawInsideMask) {
    sctx.save();
    sctx.globalCompositeOperation = 'source-atop';
    sctx.scale(scale, scale);
    sctx.translate(-spec.minX, -spec.minY);
    drawInsideMask(sctx);
    sctx.restore();
  }

  applyCylindricalMask(sctx, 0, 0, pw, ph, shade);
  ctx.drawImage(sc, 0, 0, pw, ph, spec.minX, spec.minY, spec.width, spec.height);
}

/**
 * Draws a sculpted back-of-bodice panel inside the bodice silhouette when turning away,
 * replacing front placket & frog buttons with a clean center-back tailoring seam.
 */
export function drawBackBodiceOverlay(
  ctx: CanvasRenderingContext2D,
  bodiceLayer: RasterLayerRegion,
  restPivot: Point2D,
  targetPivot: Point2D,
  deltaDegCW: number,
  scaleX: number,
  alpha: number,
  colors: CharacterColorTokens
): void {
  if (alpha <= 0.02) return;
  const cw = bodiceLayer.canvas.width;
  const ch = bodiceLayer.canvas.height;
  const scratch = getScratch('rigid', cw, ch);
  if (!scratch) return;
  const { canvas: sc, ctx: sctx } = scratch;

  sctx.drawImage(bodiceLayer.canvas, 0, 0, cw, ch);
  sctx.globalCompositeOperation = 'source-atop';

  // Smooth bamboo cream back-panel gradient hiding front lapel/buttons
  const grad = sctx.createLinearGradient(0, 0, cw, ch);
  grad.addColorStop(0, '#F6F2E9');
  grad.addColorStop(0.55, colors.garmentSecondary);
  grad.addColorStop(1, '#D3CBB9');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, cw, ch);

  // Subtle vertical back tailoring seam + shoulder blade darts
  sctx.strokeStyle = 'rgba(30, 36, 33, 0.24)';
  sctx.lineWidth = Math.max(1.5, cw * 0.008);
  sctx.beginPath();
  sctx.moveTo(cw * 0.51, ch * 0.06);
  sctx.lineTo(cw * 0.51, ch * 0.94);
  sctx.stroke();

  // Subtle shoulder blade princess darts
  sctx.strokeStyle = 'rgba(170, 160, 145, 0.38)';
  sctx.lineWidth = Math.max(1.2, cw * 0.006);
  sctx.beginPath();
  sctx.moveTo(cw * 0.3, ch * 0.22);
  sctx.quadraticCurveTo(cw * 0.37, ch * 0.45, cw * 0.31, ch * 0.85);
  sctx.moveTo(cw * 0.72, ch * 0.22);
  sctx.quadraticCurveTo(cw * 0.65, ch * 0.45, cw * 0.71, ch * 0.85);
  sctx.stroke();
  sctx.globalCompositeOperation = 'source-over';

  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.translate(targetPivot.x, targetPivot.y);
  ctx.rotate(deltaDegCW * DEG2RAD);
  ctx.scale(scaleX, 1);
  ctx.translate(-restPivot.x, -restPivot.y);
  ctx.drawImage(sc, 0, 0, cw, ch, bodiceLayer.x, bodiceLayer.y, bodiceLayer.w, bodiceLayer.h);
  ctx.restore();
}

/**
 * Draws a sculpted back-of-head hair dome with satin sheen arc and center hair parting
 * inside the head silhouette when facing away.
 */
export function drawBackHairDome(
  ctx: CanvasRenderingContext2D,
  headBaseLayer: RasterLayerRegion,
  restPivot: Point2D,
  targetPivot: Point2D,
  deltaDegCW: number,
  alpha: number,
  colors: CharacterColorTokens
): void {
  if (alpha <= 0.02) return;
  const cw = headBaseLayer.canvas.width;
  const ch = headBaseLayer.canvas.height;
  const scratch = getScratch('rigid', cw, ch);
  if (!scratch) return;
  const { canvas: sc, ctx: sctx } = scratch;

  sctx.drawImage(headBaseLayer.canvas, 0, 0, cw, ch);
  sctx.globalCompositeOperation = 'source-atop';

  const grad = sctx.createRadialGradient(cw * 0.44, ch * 0.32, cw * 0.05, cw * 0.5, ch * 0.45, cw * 0.62);
  grad.addColorStop(0, colors.hairHighlight);
  grad.addColorStop(0.45, colors.hair);
  grad.addColorStop(1, '#191418');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, cw, ch);

  // Crown hair parting line + curved satin hair shine arc
  sctx.strokeStyle = 'rgba(20, 16, 20, 0.55)';
  sctx.lineWidth = Math.max(1.5, cw * 0.01);
  sctx.beginPath();
  sctx.moveTo(cw * 0.5, ch * 0.12);
  sctx.lineTo(cw * 0.5, ch * 0.58);
  sctx.stroke();

  sctx.strokeStyle = 'rgba(130, 120, 132, 0.32)';
  sctx.lineWidth = Math.max(2.0, cw * 0.024);
  sctx.lineCap = 'round';
  sctx.beginPath();
  sctx.arc(cw * 0.5, ch * 0.44, cw * 0.28, Math.PI * 1.15, Math.PI * 1.85);
  sctx.stroke();
  sctx.globalCompositeOperation = 'source-over';

  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.translate(targetPivot.x, targetPivot.y);
  ctx.rotate(deltaDegCW * DEG2RAD);
  ctx.translate(-restPivot.x, -restPivot.y);
  ctx.drawImage(sc, 0, 0, cw, ch, headBaseLayer.x, headBaseLayer.y, headBaseLayer.w, headBaseLayer.h);
  ctx.restore();
}

export function drawContactShadowEllipse(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  rotationDegCW = 0,
  alpha = 0.16
): void {
  if (alpha <= 0.005) return;
  const rMax = Math.max(1, Math.max(rx, ry));
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotationDegCW * DEG2RAD);
  const grad = ctx.createRadialGradient(0, 0, 0.5, 0, 0, rMax);
  grad.addColorStop(0, `rgba(28, 22, 26, ${alpha.toFixed(3)})`);
  grad.addColorStop(0.6, `rgba(28, 22, 26, ${(alpha * 0.42).toFixed(3)})`);
  grad.addColorStop(1, 'rgba(28, 22, 26, 0)');
  ctx.scale(rx / rMax, ry / rMax);
  ctx.beginPath();
  ctx.arc(0, 0, rMax, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.restore();
}

export function drawWithDropShadow(
  ctx: CanvasRenderingContext2D,
  enabled: boolean,
  offsetX: number,
  offsetY: number,
  blur: number,
  color: string,
  drawFn: () => void
): void {
  if (!enabled) {
    drawFn();
    return;
  }
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowOffsetX = offsetX;
  ctx.shadowOffsetY = offsetY;
  ctx.shadowBlur = blur;
  drawFn();
  ctx.restore();
}
