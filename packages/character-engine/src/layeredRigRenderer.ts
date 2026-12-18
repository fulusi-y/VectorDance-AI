import { drawEnvelopeSkirtMesh, drawSpringStrandMesh } from './clothSolver';
import { drawExpressionOverlay, resolveExpressionState } from './expressionSystem';
import {
  computeDepthParallax,
  drawBackBodiceOverlay,
  drawBackHairDome,
  drawContactShadowEllipse,
  drawShadedRigidLayer,
  drawWithDropShadow,
} from './lighting/depthPipeline';
import { DEG2RAD, normalizeDeg, rotatePointAround, smoothstep } from './math/geometry';
import {
  renderArmViewerLeft,
  renderArmViewerRight,
  renderLegViewerLeft,
  renderLegViewerRight,
} from './rig/limbRenderer';
import { drawSkeletonDebugOverlay } from './rig/overlayRenderer';
import { solveLayeredRigPose } from './rig/poseSolver';
import type {
  CharacterRenderContext,
  CharacterRendererStrategy,
  LoadedLayeredSvgAssets,
  Point2D,
} from './types';

export { solveLayeredRigPose } from './rig/poseSolver';

/**
 * Slim orchestrator implementing the Hybrid 2.5D Layered SVG Rendering Strategy.
 * Composes:
 *  - Locked torso/waist/collar spine anchors (zero seam gap)
 *  - Live2D-style Angle-X split head (headBase + shifting/foreshortened headFace + frontHair + backHairDome)
 *  - Back-of-bodice cross-fade hiding front buttons when turned away
 *  - DQS-skinned bent & straight sleeves with woven deltoid caps and editorial hand gestures
 *  - Alpha-masked skirt drape & shaded legs/shoes
 */
export const layeredSvgRendererStrategy: CharacterRendererStrategy = {
  id: 'layered-svg-hybrid',
  render(
    ctx: CanvasRenderingContext2D,
    assets: LoadedLayeredSvgAssets,
    renderCtx: CharacterRenderContext
  ): void {
    const { manifest } = assets;
    const { rest, colors, skirt, expression: exprCfg } = manifest;
    const {
      frame,
      spring,
      stageWidth,
      stageHeight,
      isDarkStage,
      showRigOverlay,
      expressionOverride,
      enableVolume3D = true,
    } = renderCtx;

    const pose = solveLayeredRigPose(manifest, frame, stageWidth, stageHeight);
    const expr = resolveExpressionState(frame, exprCfg, expressionOverride);
    const deltaHeadDegCW = normalizeDeg(pose.headDegCW - rest.bakedHeadDegCW);
    const px = computeDepthParallax(pose.turnYaw, enableVolume3D);
    const limbOpts = { volume3D: enableVolume3D };
    const backDim = enableVolume3D ? pose.backBlend * 0.08 : 0;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    // Grounded soft contact shadow weighted to the planted foot
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(
      pose.shadowCenterX,
      pose.shadowY,
      (enableVolume3D ? 60 : 56) * pose.shadowScale,
      (enableVolume3D ? 8.2 : 7.2) * pose.shadowScale,
      0,
      0,
      Math.PI * 2
    );
    ctx.fillStyle = isDarkStage ? 'rgba(0,0,0,0.52)' : 'rgba(20,20,19,0.12)';
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(pose.stageOffsetX, pose.stageOffsetY);
    ctx.scale(pose.stageScale, pose.stageScale);

    // 1. Back Hair wisps (tucked cleanly inside skull, never peeking as black horns) & Back Skirt
    drawShadedRigidLayer(
      ctx,
      assets.hairBack,
      rest.neckPivot,
      { x: pose.neckPivot.x + px.hairBackX, y: pose.neckPivot.y + px.headLiftY },
      deltaHeadDegCW,
      1,
      1,
      { depthDim: enableVolume3D ? 0.12 : 0 }
    );
    drawEnvelopeSkirtMesh(ctx, assets.skirtBack, manifest, pose, spring, skirt.rowsBack, skirt.colsBack, {
      anchorX: px.torsoX,
      hemParallaxX: px.skirtBackHemX,
      volume3D: enableVolume3D,
      depthDim: enableVolume3D ? 0.12 + backDim : 0,
    });

    // 2. Back-plane arms
    const leftArmBack = pose.zArmLeft > 0.03 || pose.backBlend > 0.45;
    const rightArmBack = pose.zArmRight > 0.03 || pose.backBlend > 0.45;
    if (leftArmBack) renderArmViewerLeft(ctx, assets, pose, limbOpts);
    if (rightArmBack) renderArmViewerRight(ctx, assets, pose, limbOpts);

    // 3. Pelvis & Depth-sorted shaded legs
    drawShadedRigidLayer(
      ctx,
      assets.pelvis,
      rest.hipCenter,
      { x: pose.hipCenter.x + px.torsoX, y: pose.hipCenter.y },
      pose.spineDegCW,
      pose.torsoScaleX,
      1,
      { shadowStrength: enableVolume3D ? 0.14 : 0, depthDim: backDim, turnYaw: pose.turnYaw }
    );
    if (pose.zLegLeft >= pose.zLegRight) {
      renderLegViewerLeft(ctx, assets, pose, limbOpts);
      renderLegViewerRight(ctx, assets, pose, limbOpts);
    } else {
      renderLegViewerRight(ctx, assets, pose, limbOpts);
      renderLegViewerLeft(ctx, assets, pose, limbOpts);
    }

    // 4. Neck/Collar + Chin Contact AO Shadow
    drawShadedRigidLayer(
      ctx,
      assets.neckCollar,
      rest.hipCenter,
      { x: pose.hipCenter.x + px.torsoX, y: pose.hipCenter.y },
      pose.spineDegCW,
      pose.torsoScaleX,
      1,
      {
        shadowStrength: enableVolume3D ? 0.1 : 0,
        highlightStrength: enableVolume3D ? 0.08 : 0,
        depthDim: backDim,
        turnYaw: pose.turnYaw,
      }
    );
    if (enableVolume3D) {
      drawContactShadowEllipse(ctx, pose.neckPivot.x + px.torsoX, pose.neckPivot.y + 4.0, 10.5, 5.5, pose.spineDegCW, 0.16);
    }

    // 5. Front Skirt (alpha-clipped volume sheen, fold ripples & waist AO shadow)
    drawEnvelopeSkirtMesh(ctx, assets.skirtFront, manifest, pose, spring, skirt.rowsFront, skirt.colsFront, {
      anchorX: px.torsoX,
      hemParallaxX: px.skirtFrontHemX,
      volume3D: enableVolume3D,
      depthDim: backDim,
      castWaistAO: enableVolume3D,
    });

    // 6. Bodice + Smooth Back-of-Garment Seam Overlay when turning away
    const bodiceTarget = { x: pose.hipCenter.x + px.torsoX, y: pose.hipCenter.y };
    drawShadedRigidLayer(
      ctx,
      assets.bodice,
      rest.hipCenter,
      bodiceTarget,
      pose.spineDegCW,
      pose.torsoScaleX,
      1,
      {
        turnYaw: pose.turnYaw,
        shadowStrength: enableVolume3D ? 0.14 : 0,
        highlightStrength: enableVolume3D ? 0.12 : 0,
        rimStrength: enableVolume3D ? 0.09 : 0,
        depthDim: backDim,
      }
    );
    if (pose.backBlend > 0.05) {
      drawBackBodiceOverlay(
        ctx,
        assets.bodice,
        rest.hipCenter,
        bodiceTarget,
        pose.spineDegCW,
        pose.torsoScaleX,
        pose.backBlend * 0.96,
        colors
      );
    }

    // 7. Front-plane arms
    if (!rightArmBack) renderArmViewerRight(ctx, assets, pose, limbOpts);
    if (!leftArmBack) renderArmViewerLeft(ctx, assets, pose, limbOpts);

    // 8. Twin Braids (soft drop shadow onto bodice; render after head when facing back)
    const mapHeadPre = (pt: Point2D): Point2D => {
      const r = rotatePointAround(pt, exprCfg.bakedPivot, exprCfg.bakedDegCW);
      return { x: r.x + exprCfg.bakedTranslateX, y: r.y };
    };
    const braidLRest = mapHeadPre(rest.braidLeftPre);
    const braidRRest = mapHeadPre(rest.braidRightPre);
    const braidLRot = rotatePointAround(braidLRest, rest.neckPivot, deltaHeadDegCW);
    const braidRRot = rotatePointAround(braidRRest, rest.neckPivot, deltaHeadDegCW);
    const shiftX = pose.neckPivot.x - rest.neckPivot.x + px.braidX;
    const shiftY = pose.neckPivot.y - rest.neckPivot.y + px.headLiftY;

    const drawBraids = () => {
      drawWithDropShadow(ctx, enableVolume3D, 1.8, 3.0, 3.5, 'rgba(30, 22, 26, 0.18)', () => {
        drawSpringStrandMesh(
          ctx,
          assets.braidLeft,
          braidLRest,
          { x: braidLRot.x + shiftX, y: braidLRot.y + shiftY },
          rest.braidLength,
          deltaHeadDegCW,
          spring
        );
        drawSpringStrandMesh(
          ctx,
          assets.braidRight,
          braidRRest,
          { x: braidRRot.x + shiftX, y: braidRRot.y + shiftY },
          rest.braidLength,
          deltaHeadDegCW,
          spring
        );
      });
    };

    if (pose.backBlend <= 0.45) {
      drawBraids();
    }

    // 9. Multi-Layer Live2D Angle-X Head + Sculpted Back-of-Head Hair Dome
    const headTarget = { x: pose.neckPivot.x + px.headX, y: pose.neckPivot.y + px.headLiftY };
    const faceFade = 1 - smoothstep(0.02, 0.35, pose.backBlend);
    const faceScaleX = enableVolume3D ? 0.86 + 0.14 * pose.turnFacing : 1;

    drawWithDropShadow(ctx, enableVolume3D, 0, 2.2, 3.5, 'rgba(30, 22, 26, 0.10)', () => {
      // Base skull, ears & jawline
      drawShadedRigidLayer(
        ctx,
        assets.headBase,
        rest.neckPivot,
        headTarget,
        deltaHeadDegCW,
        1,
        1,
        {
          turnYaw: pose.turnYaw,
          highlightStrength: enableVolume3D ? 0.08 : 0,
          shadowStrength: enableVolume3D ? 0.09 : 0,
        }
      );
    });

    // Facial features & procedural blink/blush with Angle-X shift & horizontal foreshortening
    if (faceFade > 0.02) {
      ctx.save();
      ctx.globalAlpha = faceFade;
      const faceTarget = {
        x: headTarget.x + px.faceShiftX,
        y: headTarget.y,
      };
      drawShadedRigidLayer(
        ctx,
        assets.headFace,
        rest.neckPivot,
        faceTarget,
        deltaHeadDegCW,
        faceScaleX,
        1,
        {}
      );
      ctx.translate(faceTarget.x, faceTarget.y);
      ctx.rotate(deltaHeadDegCW * DEG2RAD);
      ctx.scale(faceScaleX, 1);
      ctx.translate(-rest.neckPivot.x, -rest.neckPivot.y);
      drawExpressionOverlay(ctx, expr, exprCfg, colors);
      ctx.restore();
    }

    // Front bangs / hair crown with slight depth parallax over face
    drawShadedRigidLayer(
      ctx,
      assets.headFrontHair,
      rest.neckPivot,
      { x: headTarget.x + px.frontHairShiftX, y: headTarget.y },
      deltaHeadDegCW,
      1,
      1,
      {
        turnYaw: pose.turnYaw,
        highlightStrength: enableVolume3D ? 0.06 : 0,
      }
    );

    // Smooth back-of-head sculpted hair dome when facing away
    if (pose.backBlend > 0.05) {
      drawBackHairDome(
        ctx,
        assets.headBase,
        rest.neckPivot,
        headTarget,
        deltaHeadDegCW,
        pose.backBlend * 0.98,
        colors
      );
    }

    if (pose.backBlend > 0.45) {
      drawBraids();
    }

    if (showRigOverlay) {
      drawSkeletonDebugOverlay(ctx, pose);
    }

    ctx.restore();
  },
};
