import { drawCompositedShadedGroup, drawShadedRigidLayer } from '../lighting/depthPipeline';
import { RAD2DEG } from '../math/geometry';
import { drawEditorialGestureHand } from '../mesh/editorialHands';
import { drawTwoBoneSkinnedMesh } from '../mesh/meshRasterizer';
import {
  drawShoulderSocketBridge,
  drawSleeveElbowBridge,
  drawWristCuffBridge,
} from '../mesh/sleeveBridge';
import type { LayeredSolvePose, LoadedLayeredSvgAssets, Point2D } from '../types';

export interface LimbRenderOptions {
  volume3D: boolean;
}

function computeArmBounds(shoulder: Point2D, elbow: Point2D, wrist: Point2D, pad = 30) {
  const minX = Math.min(shoulder.x, elbow.x, wrist.x) - pad;
  const maxX = Math.max(shoulder.x, elbow.x, wrist.x) + pad;
  const minY = Math.min(shoulder.y, elbow.y, wrist.y) - pad;
  const maxY = Math.max(shoulder.y, elbow.y, wrist.y) + pad;
  return {
    minX,
    minY,
    width: Math.max(12, maxX - minX),
    height: Math.max(12, maxY - minY),
  };
}

function computeLegBounds(hip: Point2D, knee: Point2D, ankle: Point2D, pad = 34) {
  const minX = Math.min(hip.x, knee.x, ankle.x) - pad;
  const maxX = Math.max(hip.x, knee.x, ankle.x) + pad;
  const minY = Math.min(hip.y, knee.y, ankle.y) - pad;
  const maxY = Math.max(hip.y, knee.y, ankle.y) + pad + 26;
  return {
    minX,
    minY,
    width: Math.max(16, maxX - minX),
    height: Math.max(24, maxY - minY),
  };
}

function forearmDegCWFromSegment(elbow: Point2D, wrist: Point2D): number {
  return Math.atan2(wrist.y - elbow.y, wrist.x - elbow.x) * RAD2DEG - 90;
}

function renderArmHand(
  ctx: CanvasRenderingContext2D,
  assets: LoadedLayeredSvgAssets,
  elbow: Point2D,
  wrist: Point2D,
  side: 'vLeft' | 'vRight',
  gesture: string,
  turnYaw: number,
  depthDim: number,
  volume3D: boolean
): void {
  const { rest, colors } = assets.manifest;
  const foreDegCW = forearmDegCWFromSegment(elbow, wrist);

  if (gesture === 'open') {
    // Use crisp native SVG splayed 5-finger hand for both sides (mirrored symmetrically on vLeft)
    const scaleX = side === 'vLeft' ? -1 : 1;
    const restRightForeDegCW = forearmDegCWFromSegment(rest.vRightElbow, rest.vRightWrist);
    drawShadedRigidLayer(
      ctx,
      assets.handRight,
      rest.vRightHandOrigin,
      wrist,
      foreDegCW - scaleX * restRightForeDegCW,
      scaleX,
      1,
      {
        turnYaw,
        shadowStrength: volume3D ? 0.08 : 0,
        highlightStrength: volume3D ? 0.08 : 0,
        depthDim,
      }
    );
    return;
  }

  if (gesture === 'relaxed' && side === 'vLeft') {
    const restForeDegCW = forearmDegCWFromSegment(rest.vLeftElbow, rest.vLeftWrist);
    drawShadedRigidLayer(
      ctx,
      assets.handLeft,
      rest.vLeftHandOrigin,
      wrist,
      foreDegCW - restForeDegCW,
      1,
      1,
      {
        turnYaw,
        shadowStrength: volume3D ? 0.08 : 0,
        highlightStrength: volume3D ? 0.08 : 0,
        depthDim,
      }
    );
    return;
  }

  drawEditorialGestureHand(ctx, wrist, foreDegCW, gesture, side, colors, depthDim);
}

/**
 * Renders viewer-left arm using DQS-skinned overlapping sleeve halves (shared wB=0.5 around elbow)
 * + textured deltoid cap + under-cuff wrist bridge inside ONE composited offscreen pass.
 */
export function renderArmViewerLeft(
  ctx: CanvasRenderingContext2D,
  assets: LoadedLayeredSvgAssets,
  pose: LayeredSolvePose,
  opts: LimbRenderOptions
): void {
  const { rest, colors } = assets.manifest;
  const depthDim = opts.volume3D && (pose.zArmLeft > 0.03 || pose.backBlend > 0.5) ? 0.11 : 0;
  const bounds = computeArmBounds(pose.vLeftShoulder, pose.vLeftElbow, pose.vLeftWrist, 30);

  drawCompositedShadedGroup(
    ctx,
    { slot: 'arm', ...bounds, pixelScale: 2.5 },
    {
      turnYaw: pose.turnYaw,
      shadowStrength: opts.volume3D ? 0.14 : 0,
      highlightStrength: opts.volume3D ? 0.10 : 0,
      rimStrength: opts.volume3D ? 0.08 : 0,
      depthDim,
    },
    (sctx) => {
      drawShoulderSocketBridge(
        sctx,
        pose.vLeftShoulder,
        pose.vLeftElbow,
        rest.shoulderSocketRadius,
        colors.garmentSecondary,
        colors.inkGarment,
        colors.garmentTrim
      );
      drawSleeveElbowBridge(
        sctx,
        pose.vLeftShoulder,
        pose.vLeftElbow,
        pose.vLeftWrist,
        colors.garmentSecondary,
        colors.inkGarment,
        8.8
      );
      // Draw wrist skin *under* sleeve cuff so cuff hem & gold button sit naturally on top
      drawWristCuffBridge(sctx, pose.vLeftElbow, pose.vLeftWrist, colors.skin, colors.inkSkin);
      drawTwoBoneSkinnedMesh(
        sctx,
        assets.armLeftUpper,
        rest.vLeftShoulder,
        rest.vLeftElbow,
        rest.vLeftWrist,
        pose.vLeftShoulder,
        pose.vLeftElbow,
        pose.vLeftWrist,
        12,
        4,
        0.18,
        'upper'
      );
      drawTwoBoneSkinnedMesh(
        sctx,
        assets.armLeftFore,
        rest.vLeftShoulder,
        rest.vLeftElbow,
        rest.vLeftWrist,
        pose.vLeftShoulder,
        pose.vLeftElbow,
        pose.vLeftWrist,
        12,
        4,
        0.18,
        'fore'
      );
    }
  );

  renderArmHand(
    ctx,
    assets,
    pose.vLeftElbow,
    pose.vLeftWrist,
    'vLeft',
    pose.vLeftHandGesture,
    pose.turnYaw,
    depthDim,
    opts.volume3D
  );
}

/**
 * Renders viewer-right arm (continuous DQS 2-bone skinned sleeve) with textured deltoid cap,
 * under-cuff wrist transition, and gesture-aware editorial hand.
 */
export function renderArmViewerRight(
  ctx: CanvasRenderingContext2D,
  assets: LoadedLayeredSvgAssets,
  pose: LayeredSolvePose,
  opts: LimbRenderOptions
): void {
  const { rest, colors } = assets.manifest;
  const depthDim = opts.volume3D && (pose.zArmRight > 0.03 || pose.backBlend > 0.5) ? 0.11 : 0;
  const bounds = computeArmBounds(pose.vRightShoulder, pose.vRightElbow, pose.vRightWrist, 30);

  drawCompositedShadedGroup(
    ctx,
    { slot: 'arm', ...bounds, pixelScale: 2.5 },
    {
      turnYaw: pose.turnYaw,
      shadowStrength: opts.volume3D ? 0.14 : 0,
      highlightStrength: opts.volume3D ? 0.10 : 0,
      rimStrength: opts.volume3D ? 0.08 : 0,
      depthDim,
    },
    (sctx) => {
      drawShoulderSocketBridge(
        sctx,
        pose.vRightShoulder,
        pose.vRightElbow,
        rest.shoulderSocketRadius,
        colors.garmentSecondary,
        colors.inkGarment,
        colors.garmentTrim
      );
      drawSleeveElbowBridge(
        sctx,
        pose.vRightShoulder,
        pose.vRightElbow,
        pose.vRightWrist,
        colors.garmentSecondary,
        colors.inkGarment,
        8.6
      );
      drawWristCuffBridge(sctx, pose.vRightElbow, pose.vRightWrist, colors.skin, colors.inkSkin);
      drawTwoBoneSkinnedMesh(
        sctx,
        assets.armRightSleeve,
        rest.vRightShoulder,
        rest.vRightElbow,
        rest.vRightWrist,
        pose.vRightShoulder,
        pose.vRightElbow,
        pose.vRightWrist,
        12,
        3,
        0.16
      );
    }
  );

  renderArmHand(
    ctx,
    assets,
    pose.vRightElbow,
    pose.vRightWrist,
    'vRight',
    pose.vRightHandGesture,
    pose.turnYaw,
    depthDim,
    opts.volume3D
  );
}

function renderLegUnified(
  ctx: CanvasRenderingContext2D,
  skinLayer: LoadedLayeredSvgAssets['legLeftSkin'],
  shoeLayer: LoadedLayeredSvgAssets['shoeLeft'],
  restHip: Point2D,
  restKnee: Point2D,
  restAnkle: Point2D,
  hip: Point2D,
  knee: Point2D,
  ankle: Point2D,
  footDegCW: number,
  isBack: boolean,
  turnYaw: number,
  opts: LimbRenderOptions
): void {
  const depthDim = opts.volume3D && isBack ? 0.12 : 0;
  const bounds = computeLegBounds(hip, knee, ankle, 34);

  if (!opts.volume3D) {
    drawTwoBoneSkinnedMesh(ctx, skinLayer, restHip, restKnee, restAnkle, hip, knee, ankle, 14, 2, 0.12);
    drawShadedRigidLayer(ctx, shoeLayer, restAnkle, ankle, footDegCW, 1, 1, {});
    return;
  }

  drawCompositedShadedGroup(
    ctx,
    { slot: 'limb', ...bounds, pixelScale: 2.5 },
    {
      turnYaw,
      shadowStrength: 0.15,
      highlightStrength: 0.10,
      rimStrength: 0.06,
      depthDim,
    },
    (sctx) => {
      drawTwoBoneSkinnedMesh(sctx, skinLayer, restHip, restKnee, restAnkle, hip, knee, ankle, 14, 2, 0.12);
      drawShadedRigidLayer(sctx, shoeLayer, restAnkle, ankle, footDegCW, 1, 1, {});
    }
  );
}

export function renderLegViewerLeft(
  ctx: CanvasRenderingContext2D,
  assets: LoadedLayeredSvgAssets,
  pose: LayeredSolvePose,
  opts: LimbRenderOptions
): void {
  const { rest } = assets.manifest;
  const isBack = pose.zLegLeft > pose.zLegRight;
  renderLegUnified(
    ctx,
    assets.legLeftSkin,
    assets.shoeLeft,
    rest.vLeftHip,
    rest.vLeftKnee,
    rest.vLeftAnkle,
    pose.vLeftHip,
    pose.vLeftKnee,
    pose.vLeftAnkle,
    pose.vLeftFootDegCW,
    isBack,
    pose.turnYaw,
    opts
  );
}

export function renderLegViewerRight(
  ctx: CanvasRenderingContext2D,
  assets: LoadedLayeredSvgAssets,
  pose: LayeredSolvePose,
  opts: LimbRenderOptions
): void {
  const { rest } = assets.manifest;
  const isBack = pose.zLegRight > pose.zLegLeft;
  renderLegUnified(
    ctx,
    assets.legRightSkin,
    assets.shoeRight,
    rest.vRightHip,
    rest.vRightKnee,
    rest.vRightAnkle,
    pose.vRightHip,
    pose.vRightKnee,
    pose.vRightAnkle,
    pose.vRightFootDegCW,
    isBack,
    pose.turnYaw,
    opts
  );
}
