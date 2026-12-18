import { applyRigFrameExtensions } from './characterExtensions';
import {
  characterRegistry,
  type LoadedLayeredSvgAssets,
} from '@vectordance/character-engine';
import type { CharacterRigSpec, SvgSlotPart, SvgSlotPathPrimitive } from '../types/character';
import type { HandGesture, MotionFrame } from '../types/motion';
import type { SpringState } from '../utils/bezierSpring';
import { solveCharacterKinematics, type Point2D } from '../utils/kinematics';
import {
  buildHeadPrimitives,
  buildHandPrimitives,
  buildShoePath,
  buildTaperedLimbPath,
  buildTorsoGarmentLayers,
  lerpPoint,
} from '../utils/rigGeometry';

export interface RenderOptions {
  width: number;
  height: number;
  backgroundColor: string | null;
  showRigOverlay?: boolean;
  springOffset?: SpringState;
  layeredAssets?: LoadedLayeredSvgAssets | null;
}

type LimbKey = 'left_leg' | 'right_leg' | 'left_arm' | 'right_arm';

function drawPathPrimitives(ctx: CanvasRenderingContext2D, prims: SvgSlotPathPrimitive[]) {
  for (const prim of prims) {
    const path = new Path2D(prim.d);
    ctx.save();
    if (prim.opacity !== undefined) {
      ctx.globalAlpha = prim.opacity;
    }
    if (prim.fill && prim.fill !== 'none') {
      ctx.fillStyle = prim.fill;
      ctx.fill(path);
    }
    if (prim.stroke && prim.stroke !== 'none') {
      ctx.strokeStyle = prim.stroke;
      ctx.lineWidth = prim.strokeWidth ?? 1.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke(path);
    }
    ctx.restore();
  }
}

function drawCustomSegmentSlot(
  ctx: CanvasRenderingContext2D,
  slot: SvgSlotPart,
  a: Point2D,
  b: Point2D
) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.max(1, Math.hypot(dx, dy));
  const rad = Math.atan2(dy, dx) - Math.PI / 2;
  const s = (len / Math.max(1, slot.viewBox[1])) * (slot.scale ?? 1);
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(rad);
  ctx.scale(s, s);
  ctx.translate(-slot.pivot[0], -slot.pivot[1]);
  drawPathPrimitives(ctx, slot.paths);
  ctx.restore();
}

function drawCanvasHand(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angleDeg: number,
  gesture: HandGesture,
  rig: CharacterRigSpec,
  side: 'left' | 'right',
  torsoScale: number
) {
  const handScale = rig.appearance?.handScale ?? 1.15;
  const flipX = (side === 'left' ? -1 : 1) * (torsoScale >= 0 ? 1 : -1);
  const customHandSlot = rig.custom_slots?.[`hand_${gesture}` as keyof typeof rig.custom_slots];

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((-angleDeg * Math.PI) / 180);

  if (customHandSlot) {
    const s = ((22 * handScale) / Math.max(1, customHandSlot.viewBox[0])) * (customHandSlot.scale ?? 1);
    ctx.scale(flipX * s, s);
    ctx.translate(-customHandSlot.pivot[0], -customHandSlot.pivot[1]);
    drawPathPrimitives(ctx, customHandSlot.paths);
  } else {
    ctx.scale(flipX * handScale, handScale);
    drawPathPrimitives(ctx, buildHandPrimitives(gesture, rig.palette.skin, rig.palette.ink));
  }
  ctx.restore();
}

/**
 * Renders a CharacterRigSpec + MotionFrame directly onto a 2D Canvas context
 * matching SvgCharacterStage 1:1 via shared rigGeometry Path2D primitives.
 */
export function drawCharacterToCanvas(
  ctx: CanvasRenderingContext2D,
  rawFrame: MotionFrame,
  rig: CharacterRigSpec,
  options: RenderOptions
): void {
  const { width, height, backgroundColor } = options;
  ctx.clearRect(0, 0, width, height);

  if (backgroundColor) {
    ctx.fillStyle = backgroundColor;
    ctx.fillRect(0, 0, width, height);
  }

  const frame = applyRigFrameExtensions(rawFrame, rig);
  const scaleX = width / 400;
  const scaleY = height / 440;
  ctx.save();
  ctx.scale(scaleX, scaleY);

  const sp = options.springOffset || { offsetX: 0, offsetY: 0, velocityX: 0, velocityY: 0 };

  if (options.layeredAssets) {
    characterRegistry.getRenderer('layered-svg-hybrid').render(ctx, options.layeredAssets, {
      frame,
      spring: sp,
      stageWidth: 400,
      stageHeight: 440,
      isDarkStage: backgroundColor ? backgroundColor === '#0E1014' : false,
      showRigOverlay: options.showRigOverlay,
    });
    ctx.restore();
    return;
  }

  const pose = solveCharacterKinematics(frame, rig, 400, 440);
  const p = rig.proportions;
  const pal = rig.palette;
  const garment = rig.appearance?.garment ?? 'cropped_studio';
  const trouserRatio = rig.appearance?.trouserLength ?? 0.9;

  const torsoLayers = buildTorsoGarmentLayers(pose, rig, sp);
  const headPrimitives = buildHeadPrimitives(rig, pose.facing, sp);

  const drawLimbPath = (d: string, fill: string, strokeWidth = 1.8) => {
    drawPathPrimitives(ctx, [{ d, fill, stroke: pal.ink, strokeWidth }]);
  };

  const renderArm = (side: 'left' | 'right') => {
    const shoulder = side === 'left' ? pose.leftShoulder : pose.rightShoulder;
    const elbow = side === 'left' ? pose.leftElbow : pose.rightElbow;
    const wrist = side === 'left' ? pose.leftWrist : pose.rightWrist;
    const handDeg = side === 'left' ? pose.leftHandDeg : pose.rightHandDeg;
    const gesture = side === 'left' ? pose.leftHandGesture : pose.rightHandGesture;

    const rSh = p.limbThickness * 0.44;
    const rEl = p.limbThickness * 0.36;
    const rWr = p.limbThickness * 0.28;
    const hasSleeve =
      garment === 'street_jacket' || garment === 'silk_hanfu' || garment === 'mecha_chassis';
    const upperFill =
      garment === 'street_jacket'
        ? pal.secondary
        : garment === 'silk_hanfu' || garment === 'mecha_chassis'
        ? pal.primary
        : pal.skin;
    const cuffPt = lerpPoint(elbow, wrist, garment === 'silk_hanfu' ? 0.72 : 0.48);

    const upperPath = buildTaperedLimbPath(
      shoulder,
      elbow,
      garment === 'silk_hanfu' ? rSh * 1.1 : rSh,
      garment === 'silk_hanfu' ? rEl * 1.35 : rEl
    );
    const forePath = buildTaperedLimbPath(elbow, wrist, rEl, rWr);
    const useSeamlessSkinArm = !rig.custom_slots?.upper_arm && !rig.custom_slots?.forearm && !hasSleeve;

    if (useSeamlessSkinArm) {
      drawPathPrimitives(ctx, [
        { d: upperPath, fill: 'none', stroke: pal.ink, strokeWidth: 3.4 },
        { d: forePath, fill: 'none', stroke: pal.ink, strokeWidth: 3.4 },
      ]);
      ctx.beginPath();
      ctx.arc(elbow.x, elbow.y, rEl * 0.96, 0, Math.PI * 2);
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = 3.4;
      ctx.stroke();
      drawPathPrimitives(ctx, [{ d: upperPath, fill: upperFill, stroke: 'none' }]);
      ctx.beginPath();
      ctx.arc(elbow.x, elbow.y, rEl * 0.98, 0, Math.PI * 2);
      ctx.fillStyle = pal.skin;
      ctx.fill();
      drawPathPrimitives(ctx, [{ d: forePath, fill: pal.skin, stroke: 'none' }]);
    } else {
      if (rig.custom_slots?.upper_arm) {
        drawCustomSegmentSlot(ctx, rig.custom_slots.upper_arm, shoulder, elbow);
      } else {
        drawLimbPath(upperPath, upperFill);
      }

      if (rig.custom_slots?.forearm) {
        drawCustomSegmentSlot(ctx, rig.custom_slots.forearm, elbow, wrist);
      } else if (hasSleeve) {
        drawLimbPath(forePath, garment === 'mecha_chassis' ? pal.secondary : pal.skin, 1.7);
        if (garment !== 'mecha_chassis') {
          drawLimbPath(
            buildTaperedLimbPath(
              elbow,
              cuffPt,
              garment === 'silk_hanfu' ? rEl * 1.38 : rEl * 1.08,
              garment === 'silk_hanfu' ? rWr * 1.55 : rWr * 1.15
            ),
            garment === 'silk_hanfu' ? pal.secondary : pal.primary,
            1.6
          );
        }
      } else {
        drawLimbPath(forePath, pal.skin, 1.7);
      }
    }

    if (garment === 'cropped_studio') {
      ctx.beginPath();
      ctx.arc(shoulder.x, shoulder.y, rSh * 0.92, 0, Math.PI * 2);
      ctx.fillStyle = pal.secondary;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = pal.ink;
      ctx.stroke();
    } else if (garment === 'chibi_tunic') {
      drawLimbPath(buildTaperedLimbPath(shoulder, lerpPoint(shoulder, elbow, 0.48), rSh * 1.15, rSh * 1.05), pal.secondary, 1.6);
    }

    if (garment === 'mecha_chassis') {
      ctx.beginPath();
      ctx.arc(elbow.x, elbow.y, rEl * 0.95, 0, Math.PI * 2);
      ctx.fillStyle = pal.accent;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = pal.ink;
      ctx.stroke();
    }

    drawCanvasHand(ctx, wrist.x, wrist.y, handDeg, gesture, rig, side, pose.torsoScale);
  };

  const renderLeg = (side: 'left' | 'right') => {
    const hip = side === 'left' ? pose.leftHip : pose.rightHip;
    const knee = side === 'left' ? pose.leftKnee : pose.rightKnee;
    const ankle = side === 'left' ? pose.leftAnkle : pose.rightAnkle;
    const footTip = side === 'left' ? pose.leftFootTip : pose.rightFootTip;

    const rHip = p.limbThickness * 0.54;
    const rKnee = p.limbThickness * 0.42;
    const rAnk = p.limbThickness * 0.3;
    const cuffPt = lerpPoint(knee, ankle, trouserRatio);
    const isSkirtGarment = garment === 'chibi_tunic' || garment === 'mandarin_suit';
    const legSkinOrStocking = garment === 'chibi_tunic' ? '#FAF7F0' : pal.skin;
    const pantColor = isSkirtGarment ? legSkinOrStocking : pal.primary;
    const thighPath = buildTaperedLimbPath(
      hip,
      knee,
      garment === 'street_jacket' ? rHip * 1.12 : rHip,
      garment === 'street_jacket' ? rKnee * 1.18 : rKnee
    );
    const shinPath = buildTaperedLimbPath(knee, ankle, rKnee, rAnk);
    const useSeamlessLeg = !rig.custom_slots?.thigh && !rig.custom_slots?.shin && garment !== 'mecha_chassis';

    if (useSeamlessLeg) {
      drawPathPrimitives(ctx, [
        { d: thighPath, fill: 'none', stroke: pal.ink, strokeWidth: 3.4 },
        { d: shinPath, fill: 'none', stroke: pal.ink, strokeWidth: 3.4 },
      ]);
      ctx.beginPath();
      ctx.arc(knee.x, knee.y, rKnee * 0.98, 0, Math.PI * 2);
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = 3.4;
      ctx.stroke();
      drawPathPrimitives(ctx, [{ d: thighPath, fill: pantColor, stroke: 'none' }]);
      ctx.beginPath();
      ctx.arc(knee.x, knee.y, rKnee * 1.0, 0, Math.PI * 2);
      ctx.fillStyle = pantColor;
      ctx.fill();
      drawPathPrimitives(ctx, [{ d: shinPath, fill: legSkinOrStocking, stroke: 'none' }]);
      if (!isSkirtGarment) {
        drawLimbPath(
          buildTaperedLimbPath(
            knee,
            cuffPt,
            garment === 'street_jacket' ? rKnee * 1.18 : rKnee * 1.06,
            garment === 'street_jacket' ? rAnk * 1.35 : rAnk * 1.18
          ),
          pal.primary,
          1.6
        );
      }
    } else {
      if (rig.custom_slots?.thigh) {
        drawCustomSegmentSlot(ctx, rig.custom_slots.thigh, hip, knee);
      } else {
        drawLimbPath(thighPath, pantColor);
      }

      if (rig.custom_slots?.shin) {
        drawCustomSegmentSlot(ctx, rig.custom_slots.shin, knee, ankle);
      } else {
        drawLimbPath(shinPath, legSkinOrStocking, 1.7);
        if (!isSkirtGarment) {
          drawLimbPath(
            buildTaperedLimbPath(
              knee,
              cuffPt,
              garment === 'street_jacket' ? rKnee * 1.18 : rKnee * 1.06,
              garment === 'street_jacket' ? rAnk * 1.35 : rAnk * 1.18
            ),
            garment === 'mecha_chassis' ? pal.secondary : pal.primary,
            1.7
          );
        }
      }
    }

    if (garment === 'mecha_chassis') {
      ctx.beginPath();
      ctx.arc(knee.x, knee.y, rKnee * 0.95, 0, Math.PI * 2);
      ctx.fillStyle = pal.accent;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = pal.ink;
      ctx.stroke();
    }

    if (rig.custom_slots?.shoe) {
      drawCustomSegmentSlot(ctx, rig.custom_slots.shoe, ankle, footTip);
    } else {
      drawLimbPath(buildShoePath(ankle, footTip, rAnk), pal.footwear, 1.7);
    }
  };

  const renderLimbKey = (key: LimbKey) => {
    if (key === 'left_leg') renderLeg('left');
    else if (key === 'right_leg') renderLeg('right');
    else if (key === 'left_arm') renderArm('left');
    else renderArm('right');
  };

  // Ground shadow scaled dynamically to character hip proportion
  const shadowY = Math.min(
    416,
    Math.max(360, pose.leftAnkle.y, pose.rightAnkle.y, pose.leftFootTip.y, pose.rightFootTip.y) + 6
  );
  ctx.fillStyle = 'rgba(20,20,19,0.10)';
  ctx.beginPath();
  ctx.ellipse(pose.hipCenter.x, shadowY, Math.max(28, p.hipWidth * 1.28), 6.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Secondary scarf ribbon (parity with SvgCharacterStage: only when springOffset enabled)
  if (rig.spring.enabled && options.springOffset && rig.spring.feature === 'scarf') {
    ctx.beginPath();
    ctx.moveTo(pose.shoulderCenter.x, pose.shoulderCenter.y + 4);
    ctx.quadraticCurveTo(
      pose.shoulderCenter.x - 28 + sp.offsetX,
      pose.shoulderCenter.y + 38 + sp.offsetY,
      pose.shoulderCenter.x - 42 + sp.offsetX * 1.4,
      pose.shoulderCenter.y + 78 + sp.offsetY
    );
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.strokeStyle = pal.secondary;
    ctx.stroke();
  }

  // Back hair (negated angle aligns with polarDown FK convention)
  ctx.save();
  ctx.translate(pose.headCenter.x, pose.headCenter.y);
  ctx.rotate((-pose.headDeg * Math.PI) / 180);
  drawPathPrimitives(ctx, headPrimitives.backHair);
  ctx.restore();

  // Depth-sorted limbs
  const depths = frame.limb_depths;
  const items: Array<{ key: LimbKey; z: number }> = [
    { key: 'left_leg', z: depths?.left_leg ?? 0.02 },
    { key: 'right_leg', z: depths?.right_leg ?? -0.02 },
    { key: 'left_arm', z: depths?.left_arm ?? 0.02 },
    { key: 'right_arm', z: depths?.right_arm ?? -0.02 },
  ];
  items.sort((a, b) => b.z - a.z);

  for (const item of items) {
    if (item.z > 0.025) renderLimbKey(item.key);
  }

  // Neck & torso garments
  drawPathPrimitives(ctx, torsoLayers.underLayers);
  if (rig.custom_slots?.torso) {
    const tSlot = rig.custom_slots.torso;
    ctx.save();
    ctx.translate(pose.shoulderCenter.x, pose.shoulderCenter.y);
    ctx.rotate((-pose.spineDeg * Math.PI) / 180);
    ctx.scale(
      (p.shoulderWidth * pose.torsoScale) / Math.max(1, tSlot.viewBox[0]),
      p.torsoHeight / Math.max(1, tSlot.viewBox[1])
    );
    ctx.translate(-tSlot.pivot[0], -tSlot.pivot[1]);
    drawPathPrimitives(ctx, tSlot.paths);
    ctx.restore();
  } else {
    drawPathPrimitives(ctx, torsoLayers.upperLayers);
  }

  // Optional custom accessory slot
  if (rig.custom_slots?.accessory) {
    const aSlot = rig.custom_slots.accessory;
    const as =
      (p.shoulderWidth * Math.sign(pose.torsoScale || 1) * (aSlot.scale ?? 1)) /
      Math.max(1, aSlot.viewBox[0]);
    ctx.save();
    ctx.translate(pose.shoulderCenter.x, pose.shoulderCenter.y);
    ctx.rotate((-pose.spineDeg * Math.PI) / 180);
    ctx.scale(as, Math.abs(as));
    ctx.translate(-aSlot.pivot[0], -aSlot.pivot[1]);
    drawPathPrimitives(ctx, aSlot.paths);
    ctx.restore();
  }

  // Chest-drape front hair (e.g. twin braids)
  if (headPrimitives.frontHair.length > 0) {
    ctx.save();
    ctx.translate(pose.headCenter.x, pose.headCenter.y);
    ctx.rotate((-pose.headDeg * Math.PI) / 180);
    drawPathPrimitives(ctx, headPrimitives.frontHair);
    ctx.restore();
  }

  for (const item of items) {
    if (item.z <= 0.025) renderLimbKey(item.key);
  }

  // Head
  ctx.save();
  ctx.translate(pose.headCenter.x, pose.headCenter.y);
  ctx.rotate((-pose.headDeg * Math.PI) / 180);
  if (rig.custom_slots?.head) {
    const hSlot = rig.custom_slots.head;
    const hs =
      Math.min(
        (p.headRadius * 2.45) / Math.max(1, hSlot.viewBox[0]),
        (p.headRadius * 2.45) / Math.max(1, hSlot.viewBox[1])
      ) * (hSlot.scale ?? 1);
    ctx.scale(hs, hs);
    ctx.translate(-hSlot.pivot[0], -hSlot.pivot[1]);
    drawPathPrimitives(ctx, hSlot.paths);
  } else {
    drawPathPrimitives(ctx, headPrimitives.faceAndHair);
  }
  ctx.restore();

  ctx.restore();
}
