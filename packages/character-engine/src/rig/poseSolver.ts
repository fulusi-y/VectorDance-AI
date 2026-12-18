import { clamp, DEG2RAD, dist, polarDownPt, smoothstep } from '../math/geometry';
import type { LayeredRigManifest, LayeredSolvePose, MotionPoseInput, Point2D } from '../types';

export function solveLayeredRigPose(
  manifest: LayeredRigManifest,
  frame: MotionPoseInput,
  stageWidth = 400,
  stageHeight = 440
): LayeredSolvePose {
  const rest = manifest.rest;
  const spineDegCCW = frame.joints.spine_tilt ?? 0;
  const spineDegCW = -spineDegCCW;
  const headDegCCW = spineDegCCW + (frame.joints.head_tilt ?? 0);
  const headDegCW = -headDegCCW;

  const rawTorsoScale = frame.root.torso_scale ?? 1.0;
  const turnFacing = clamp(Math.abs(rawTorsoScale), 0, 1);
  const isBackView = rawTorsoScale < 0;
  // Smooth front->back cross-fade across the 85..103 degree profile window
  const backBlend = smoothstep(0.08, -0.22, rawTorsoScale);

  // Smooth signed 2.5D yaw sin(theta) that passes continuously through 0 at front/back
  const zLeftArm = frame.limb_depths?.left_arm ?? 0;
  const zRightArm = frame.limb_depths?.right_arm ?? 0;
  const zBias = clamp((zLeftArm - zRightArm) * 8, -1, 1);
  const turnYaw = Math.sqrt(Math.max(0, 1 - turnFacing * turnFacing)) * zBias;

  // Always keep torsoScaleX POSITIVE (0.68..1.0) so shoulders/hips never invert relative to limbs
  const torsoScaleX = 0.68 + 0.32 * turnFacing;

  const hipCenter: Point2D = {
    x: rest.hipCenter.x + (frame.root.x - 0.5) * 185,
    y: rest.hipCenter.y + (frame.root.y - 0.54) * 180,
  };

  const mapTorsoPt = (restPt: Point2D): Point2D => {
    const lx = (restPt.x - rest.hipCenter.x) * torsoScaleX;
    const yNorm = clamp((rest.hipCenter.y - restPt.y) / 160, 0, 1);
    const ly = restPt.y - rest.hipCenter.y + lx * turnYaw * 0.025 * yNorm;
    const rad = spineDegCW * DEG2RAD;
    return {
      x: hipCenter.x + lx * Math.cos(rad) - ly * Math.sin(rad),
      y: hipCenter.y + lx * Math.sin(rad) + ly * Math.cos(rad),
    };
  };

  const shoulderCenter = mapTorsoPt(rest.shoulderCenter);
  const neckPivot = mapTorsoPt(rest.neckPivot);
  const rawLeftShoulder = mapTorsoPt(rest.vLeftShoulder);
  const rawRightShoulder = mapTorsoPt(rest.vRightShoulder);
  const vLeftHip = mapTorsoPt(rest.vLeftHip);
  const vRightHip = mapTorsoPt(rest.vRightHip);

  // Subtle clavicle elevation when arms raise overhead (natural human deltoid shrug)
  const vLeftUpperAng = spineDegCCW + (frame.joints.right_shoulder ?? -18);
  const vRightUpperAng = spineDegCCW + (frame.joints.left_shoulder ?? 18);
  const lRaise = clamp((Math.abs(vLeftUpperAng) - 70) / 95, 0, 1);
  const rRaise = clamp((Math.abs(vRightUpperAng) - 70) / 95, 0, 1);

  const vLeftShoulder: Point2D = {
    x: rawLeftShoulder.x + lRaise * 2.5,
    y: rawLeftShoulder.y - lRaise * 4.2,
  };
  const vRightShoulder: Point2D = {
    x: rawRightShoulder.x - rRaise * 2.5,
    y: rawRightShoulder.y - rRaise * 4.2,
  };

  const lUpperLen = dist(rest.vLeftShoulder, rest.vLeftElbow);
  const lForeLen = dist(rest.vLeftElbow, rest.vLeftWrist);
  const rUpperLen = dist(rest.vRightShoulder, rest.vRightElbow);
  const rForeLen = dist(rest.vRightElbow, rest.vRightWrist);
  const lThighLen = dist(rest.vLeftHip, rest.vLeftKnee);
  const lShinLen = dist(rest.vLeftKnee, rest.vLeftAnkle);
  const rThighLen = dist(rest.vRightHip, rest.vRightKnee);
  const rShinLen = dist(rest.vRightKnee, rest.vRightAnkle);

  // Viewer-left arm (= anatomical RIGHT -> joints.right_*)
  const vLeftForeAng = vLeftUpperAng + (frame.joints.right_elbow ?? 0);
  const vLeftElbow = polarDownPt(vLeftShoulder, lUpperLen, vLeftUpperAng);
  const vLeftWrist = polarDownPt(vLeftElbow, lForeLen, vLeftForeAng);

  // Viewer-right arm (= anatomical LEFT -> joints.left_*)
  const vRightForeAng = vRightUpperAng + (frame.joints.left_elbow ?? 0);
  const vRightElbow = polarDownPt(vRightShoulder, rUpperLen, vRightUpperAng);
  const vRightWrist = polarDownPt(vRightElbow, rForeLen, vRightForeAng);

  // Viewer-left leg (= anatomical RIGHT -> joints.right_*)
  const vLeftThighAng = spineDegCCW + (frame.joints.right_hip ?? -4);
  const vLeftShinAng = vLeftThighAng + (frame.joints.right_knee ?? 0);
  const vLeftKnee = polarDownPt(vLeftHip, lThighLen, vLeftThighAng);
  const vLeftAnkle = polarDownPt(vLeftKnee, lShinLen, vLeftShinAng);

  // Viewer-right leg (= anatomical LEFT -> joints.left_*)
  const vRightThighAng = spineDegCCW + (frame.joints.left_hip ?? 4);
  const vRightShinAng = vRightThighAng + (frame.joints.left_knee ?? 0);
  const vRightKnee = polarDownPt(vRightHip, rThighLen, vRightThighAng);
  const vRightAnkle = polarDownPt(vRightKnee, rShinLen, vRightShinAng);

  // Articulated foot / pointe responsiveness driven by shin angle + ankle extension magnitude
  const rAnkleExt = Math.abs(frame.joints.right_ankle ?? 65) - 65;
  const lAnkleExt = Math.abs(frame.joints.left_ankle ?? 65) - 65;
  const vLeftFootDegCW = clamp(-vLeftShinAng * 0.42 - rAnkleExt * 0.35, -22, 22);
  const vRightFootDegCW = clamp(-vRightShinAng * 0.42 + lAnkleExt * 0.35, -22, 22);

  const stageScale = Math.min(stageWidth / manifest.svgW, stageHeight / 640) * 0.94;
  const maxShoeBottomSvgY = Math.max(vLeftAnkle.y + 32, vRightAnkle.y + 32);
  const isJumping = frame.root.y < 0.44;
  const floorLiftSvg = isJumping ? (0.44 - frame.root.y) * 280 : 0;
  const targetFloorSvgY = rest.floorY - floorLiftSvg;
  const verticalGroundShiftSvg = targetFloorSvgY - maxShoeBottomSvgY;

  const baseCenterX = stageWidth * 0.5;
  const stageOffsetX = baseCenterX - rest.hipCenter.x * stageScale;
  const stageOffsetY = stageHeight * 0.925 - rest.floorY * stageScale + verticalGroundShiftSvg * stageScale;

  const plantedFootX = vLeftAnkle.y >= vRightAnkle.y ? vLeftAnkle.x : vRightAnkle.x;
  const weightCenterSvgX = plantedFootX * 0.62 + hipCenter.x * 0.38;
  const shadowCenterX = stageOffsetX + weightCenterSvgX * stageScale;
  const shadowY = stageHeight * 0.93;
  const shadowScale = isJumping ? clamp(1 - floorLiftSvg / 180, 0.62, 1) : 1;

  const depths = frame.limb_depths;

  return {
    hipCenter,
    shoulderCenter,
    neckPivot,
    spineDegCW,
    headDegCW,
    torsoScaleX,
    turnYaw,
    turnFacing,
    isBackView,
    backBlend,
    vLeftShoulder,
    vLeftElbow,
    vLeftWrist,
    vRightShoulder,
    vRightElbow,
    vRightWrist,
    vLeftHip,
    vLeftKnee,
    vLeftAnkle,
    vLeftFootDegCW,
    vRightHip,
    vRightKnee,
    vRightAnkle,
    vRightFootDegCW,
    zArmLeft: depths?.right_arm ?? -0.01,
    zArmRight: depths?.left_arm ?? -0.02,
    zLegLeft: depths?.right_leg ?? 0.03,
    zLegRight: depths?.left_leg ?? 0.0,
    stageScale,
    stageOffsetX,
    stageOffsetY,
    shadowCenterX,
    shadowY,
    shadowScale,
    vLeftHandGesture: frame.hand_gestures?.right ?? 'open',
    vRightHandGesture: frame.hand_gestures?.left ?? 'open',
  };
}
