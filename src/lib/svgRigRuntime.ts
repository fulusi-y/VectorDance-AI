import { applyRigFrameExtensions } from '../lib/characterExtensions';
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
  rig: CharacterRigSpec
) {
  const handScale = rig.appearance?.handScale ?? 1.15;
  const customHandSlot = rig.custom_slots?.[`hand_${gesture}` as keyof typeof rig.custom_slots];

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((-angleDeg * Math.PI) / 180);

  if (customHandSlot) {
    const s = ((22 * handScale) / Math.max(1, customHandSlot.viewBox[0])) * (customHandSlot.scale ?? 1);
    ctx.scale(s, s);
    ctx.translate(-customHandSlot.pivot[0], -customHandSlot.pivot[1]);
    drawPathPrimitives(ctx, customHandSlot.paths);
  } else {
    ctx.scale(handScale, handScale);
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

  const pose = solveCharacterKinematics(frame, rig, 400, 440);
  const p = rig.proportions;
  const pal = rig.palette;
  const garment = rig.appearance?.garment ?? 'cropped_studio';
  const trouserRatio = rig.appearance?.trouserLength ?? 0.9;
  const sp = options.springOffset || { offsetX: 0, offsetY: 0, velocityX: 0, velocityY: 0 };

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

    if (rig.custom_slots?.upper_arm) {
      drawCustomSegmentSlot(ctx, rig.custom_slots.upper_arm, shoulder, elbow);
    } else {
      drawLimbPath(
        buildTaperedLimbPath(
          shoulder,
          elbow,
          garment === 'silk_hanfu' ? rSh * 1.1 : rSh,
          garment === 'silk_hanfu' ? rEl * 1.35 : rEl
        ),
        upperFill
      );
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

    if (rig.custom_slots?.forearm) {
      drawCustomSegmentSlot(ctx, rig.custom_slots.forearm, elbow, wrist);
    } else if (hasSleeve) {
      drawLimbPath(buildTaperedLimbPath(elbow, wrist, rEl, rWr), garment === 'mecha_chassis' ? pal.secondary : pal.skin, 1.7);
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
      drawLimbPath(buildTaperedLimbPath(elbow, wrist, rEl, rWr), pal.skin, 1.7);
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

    drawCanvasHand(ctx, wrist.x, wrist.y, handDeg, gesture, rig);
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
    const legSkinOrStocking = garment === 'chibi_tunic' ? '#FAF7F0' : pal.skin;
    const pantColor = garment === 'chibi_tunic' ? legSkinOrStocking : pal.primary;

    if (rig.custom_slots?.thigh) {
      drawCustomSegmentSlot(ctx, rig.custom_slots.thigh, hip, knee);
    } else {
      drawLimbPath(
        buildTaperedLimbPath(
          hip,
          knee,
          garment === 'street_jacket' ? rHip * 1.12 : rHip,
          garment === 'street_jacket' ? rKnee * 1.18 : rKnee
        ),
        pantColor
      );
    }

    if (rig.custom_slots?.shin) {
      drawCustomSegmentSlot(ctx, rig.custom_slots.shin, knee, ankle);
    } else {
      drawLimbPath(buildTaperedLimbPath(knee, ankle, rKnee, rAnk), legSkinOrStocking, 1.7);
      if (garment !== 'chibi_tunic') {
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

  // Ground shadow
  const shadowY = Math.min(
    416,
    Math.max(360, pose.leftAnkle.y, pose.rightAnkle.y, pose.leftFootTip.y, pose.rightFootTip.y) + 6
  );
  ctx.fillStyle = 'rgba(20,20,19,0.10)';
  ctx.beginPath();
  ctx.ellipse(pose.hipCenter.x, shadowY, 42, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Secondary scarf ribbon
  if (rig.spring.enabled && rig.spring.feature === 'scarf') {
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

  // Back hair
  ctx.save();
  ctx.translate(pose.headCenter.x, pose.headCenter.y);
  ctx.rotate((pose.headDeg * Math.PI) / 180);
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
    ctx.rotate((pose.spineDeg * Math.PI) / 180);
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

  for (const item of items) {
    if (item.z <= 0.025) renderLimbKey(item.key);
  }

  // Head
  ctx.save();
  ctx.translate(pose.headCenter.x, pose.headCenter.y);
  ctx.rotate((pose.headDeg * Math.PI) / 180);
  if (rig.custom_slots?.head) {
    const hSlot = rig.custom_slots.head;
    const hs = ((p.headRadius * 2.4 * (hSlot.scale ?? 1)) / Math.max(1, hSlot.viewBox[0]));
    ctx.scale(hs, hs);
    ctx.translate(-hSlot.pivot[0], -hSlot.pivot[1]);
    drawPathPrimitives(ctx, hSlot.paths);
  } else {
    drawPathPrimitives(ctx, headPrimitives.faceAndHair);
  }
  ctx.restore();

  ctx.restore();
}
