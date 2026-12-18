import { drawCompositedShadedGroup, drawContactShadowEllipse } from './lighting/depthPipeline';
import { clamp, DEG2RAD, smoothstep } from './math/geometry';
import { drawQuadGrid } from './mesh/meshRasterizer';
import type {
  LayeredRigManifest,
  LayeredSolvePose,
  Point2D,
  RasterLayerRegion,
  SpringVector,
} from './types';

function sampleLegCenterX(hip: Point2D, knee: Point2D, ankle: Point2D, y: number): number {
  if (y <= hip.y) return hip.x;
  if (y <= knee.y) {
    const t = clamp((y - hip.y) / Math.max(1, knee.y - hip.y), 0, 1);
    return hip.x + (knee.x - hip.x) * t;
  }
  const t = clamp((y - knee.y) / Math.max(1, ankle.y - knee.y), 0, 1);
  return knee.x + (ankle.x - knee.x) * t;
}

export interface SkirtRenderOptions {
  /** Shared waist X offset locked to the bodice anchor (prevents waist seam drift) */
  anchorX?: number;
  /** Differential free-hem orbital sway offset */
  hemParallaxX?: number;
  /** Enables alpha-masked cylindrical volume lighting */
  volume3D?: boolean;
  /** Optional darkening tint (e.g. back skirt or back-view turn) */
  depthDim?: number;
  /** Optional bodice->skirt AO contact shadow drawn strictly inside the skirt silhouette */
  castWaistAO?: boolean;
}

/**
 * Leg-Envelope Constrained Skirt Cloth Solver with guaranteed non-crossing bounds
 * and exact alpha-masked 2.5D cylindrical lighting (zero bowtie or unclipped grey wedges).
 */
export function drawEnvelopeSkirtMesh(
  ctx: CanvasRenderingContext2D,
  layer: RasterLayerRegion,
  manifest: LayeredRigManifest,
  pose: LayeredSolvePose,
  spring: SpringVector,
  rows: number,
  cols: number,
  opts: SkirtRenderOptions = {}
): void {
  const {
    anchorX = 0,
    hemParallaxX = 0,
    volume3D = false,
    depthDim = 0,
    castWaistAO = false,
  } = opts;

  const { rest, skirt } = manifest;
  const waistY = skirt.waistY;
  const hemY = skirt.hemBottomY;
  const spineRad = pose.spineDegCW * DEG2RAD;
  const cS = Math.cos(spineRad);
  const sS = Math.sin(spineRad);
  const absScaleX = Math.max(0.5, Math.abs(pose.torsoScaleX));

  const grid: Point2D[][] = [];
  const uvs: Array<Array<[number, number]>> = [];
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (let r = 0; r <= rows; r++) {
    const tv = r / rows;
    const sy = layer.y + tv * layer.h;
    const vPx = tv * layer.canvas.height;

    const clothT = clamp((sy - waistY) / Math.max(1, hemY - waistY), 0, 1);
    const wrapWeight = smoothstep(0.0, 0.24, clothT);
    const swayWeight = clothT * clothT;

    const restLeftX = skirt.restWaistLeftX + (skirt.restHemLeftX - skirt.restWaistLeftX) * clothT;
    const restRightX = skirt.restWaistRightX + (skirt.restHemRightX - skirt.restWaistRightX) * clothT;
    const restSpan = Math.max(1, restRightX - restLeftX);

    const baseEdge = (rx: number): Point2D => {
      const lx = (rx - rest.hipCenter.x) * absScaleX;
      const ly = sy - rest.hipCenter.y;
      return {
        x: pose.hipCenter.x + lx * cS - ly * sS + anchorX + hemParallaxX * clothT,
        y: pose.hipCenter.y + lx * sS + ly * cS,
      };
    };

    const rawL = baseEdge(restLeftX);
    const rawR = baseEdge(restRightX);
    // Guarantee non-crossing screen-space left/right order (prevents bowtie spikes)
    const baseL = rawL.x <= rawR.x ? rawL : rawR;
    const baseR = rawL.x <= rawR.x ? rawR : rawL;
    const rowMidY = (baseL.y + baseR.y) * 0.5;

    const legAX = sampleLegCenterX(pose.vLeftHip, pose.vLeftKnee, pose.vLeftAnkle, rowMidY);
    const legBX = sampleLegCenterX(pose.vRightHip, pose.vRightKnee, pose.vRightAnkle, rowMidY);
    const minLegX = Math.min(legAX, legBX);
    const maxLegX = Math.max(legAX, legBX);

    const pad = skirt.thighPad + (skirt.hemPad - skirt.thighPad) * clothT;
    const targetLeftX = Math.min(baseL.x, minLegX - pad);
    const targetRightX = Math.max(baseR.x, maxLegX + pad);

    const swayX = spring.offsetX * skirt.swayFactor * swayWeight;
    const swayY = spring.offsetY * 0.28 * swayWeight;
    const finalLeftX = baseL.x + (targetLeftX - baseL.x) * wrapWeight + swayX;
    const finalRightX = baseR.x + (targetRightX - baseR.x) * wrapWeight + swayX;

    const extraFlare = Math.max(0, finalRightX - finalLeftX - (baseR.x - baseL.x));
    const liftY = Math.min(18, extraFlare * 0.14) * clothT;

    const rowPts: Point2D[] = [];
    const rowUv: Array<[number, number]> = [];
    for (let c = 0; c <= cols; c++) {
      const tu = c / cols;
      const sx = layer.x + tu * layer.w;
      const uPx = tu * layer.canvas.width;

      const normX = (sx - restLeftX) / restSpan;
      const x = finalLeftX + (finalRightX - finalLeftX) * normX;
      const edgeArch = Math.pow(Math.abs(normX - 0.5) * 2, 1.5);
      const y = baseL.y + (baseR.y - baseL.y) * normX - liftY * edgeArch + swayY;

      rowPts.push({ x, y });
      rowUv.push([uPx, vPx]);
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    grid.push(rowPts);
    uvs.push(rowUv);
  }

  const drawInsideMask = castWaistAO || volume3D;
  const needsCompositing = drawInsideMask || depthDim > 0.005;
  if (!needsCompositing || !Number.isFinite(minX)) {
    drawQuadGrid(ctx, layer.canvas, grid, uvs);
    return;
  }

  const padPx = 8;
  const rx = minX - padPx;
  const ry = minY - padPx;
  const rw = Math.max(8, maxX - minX + padPx * 2);
  const rh = Math.max(8, maxY - minY + padPx * 2);

  drawCompositedShadedGroup(
    ctx,
    { slot: 'skirt', minX: rx, minY: ry, width: rw, height: rh, pixelScale: 2.5 },
    {
      turnYaw: pose.turnYaw,
      highlightStrength: volume3D ? 0.10 : 0,
      shadowStrength: volume3D ? 0.22 : 0,
      rimStrength: volume3D ? 0.09 : 0,
      depthDim,
    },
    (sctx) => {
      drawQuadGrid(sctx, layer.canvas, grid, uvs);
    },
    drawInsideMask
      ? (sctx) => {
          if (castWaistAO) {
            drawContactShadowEllipse(
              sctx,
              pose.hipCenter.x + anchorX,
              pose.hipCenter.y + 8,
              34 * absScaleX,
              18,
              pose.spineDegCW,
              0.26
            );
          }
          if (volume3D && grid.length >= 2) {
            // Subtle vertical cloth drape fold highlights inside the skirt silhouette
            const top = grid[0];
            const bot = grid[grid.length - 1];
            const midTop = top[Math.floor(top.length * 0.48)];
            const midBot = bot[Math.floor(bot.length * 0.48)];
            const rightTop = top[Math.floor(top.length * 0.72)];
            const rightBot = bot[Math.floor(bot.length * 0.72)];

            sctx.save();
            sctx.lineCap = 'round';
            const foldGrad = sctx.createLinearGradient(midTop.x - 16, midTop.y, midTop.x + 18, midBot.y);
            foldGrad.addColorStop(0, 'rgba(255, 250, 238, 0.09)');
            foldGrad.addColorStop(0.5, 'rgba(12, 16, 15, 0.16)');
            foldGrad.addColorStop(1, 'rgba(255, 250, 238, 0.05)');
            sctx.strokeStyle = foldGrad;
            sctx.lineWidth = 14;
            sctx.beginPath();
            sctx.moveTo(midTop.x, midTop.y + 18);
            sctx.lineTo(midBot.x, midBot.y - 6);
            sctx.stroke();

            sctx.strokeStyle = 'rgba(255, 250, 238, 0.06)';
            sctx.lineWidth = 10;
            sctx.beginPath();
            sctx.moveTo(rightTop.x, rightTop.y + 22);
            sctx.lineTo(rightBot.x, rightBot.y - 8);
            sctx.stroke();
            sctx.restore();
          }
        }
      : undefined
  );
}

export function drawSpringStrandMesh(
  ctx: CanvasRenderingContext2D,
  layer: RasterLayerRegion,
  restRoot: Point2D,
  targetRoot: Point2D,
  strandLength: number,
  deltaHeadDegCW: number,
  spring: SpringVector,
  rows = 6
): void {
  const grid: Point2D[][] = [];
  const uvs: Array<Array<[number, number]>> = [];
  for (let r = 0; r <= rows; r++) {
    const tv = r / rows;
    const sy = layer.y + tv * layer.h;
    const vPx = tv * layer.canvas.height;
    const strandT = clamp((sy - restRoot.y) / Math.max(1, strandLength), 0, 1);
    const sway = strandT * strandT;
    const effDeg = deltaHeadDegCW * (1 - 0.65 * sway);
    const rad = effDeg * DEG2RAD;
    const rowPts: Point2D[] = [];
    const rowUv: Array<[number, number]> = [];
    for (let c = 0; c <= 1; c++) {
      const tu = c;
      const sx = layer.x + tu * layer.w;
      const dx = sx - restRoot.x;
      const dy = sy - restRoot.y;
      rowPts.push({
        x: targetRoot.x + dx * Math.cos(rad) - dy * Math.sin(rad) + spring.offsetX * 1.15 * sway,
        y: targetRoot.y + dx * Math.sin(rad) + dy * Math.cos(rad) + spring.offsetY * 0.25 * sway,
      });
      rowUv.push([tu * layer.canvas.width, vPx]);
    }
    grid.push(rowPts);
    uvs.push(rowUv);
  }
  drawQuadGrid(ctx, layer.canvas, grid, uvs);
}
