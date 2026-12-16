import type { CharacterRigSpec } from '../types/character';
import type { HandGesture, MotionFrame } from '../types/motion';

export interface Point2D {
  x: number;
  y: number;
}

export interface SolvedCharacterPose {
  hipCenter: Point2D;
  shoulderCenter: Point2D;
  headCenter: Point2D;
  leftShoulder: Point2D;
  leftElbow: Point2D;
  leftWrist: Point2D;
  leftHandDeg: number;
  leftHandGesture: HandGesture;
  rightShoulder: Point2D;
  rightElbow: Point2D;
  rightWrist: Point2D;
  rightHandDeg: number;
  rightHandGesture: HandGesture;
  leftHip: Point2D;
  leftKnee: Point2D;
  leftAnkle: Point2D;
  leftFootTip: Point2D;
  rightHip: Point2D;
  rightKnee: Point2D;
  rightAnkle: Point2D;
  rightFootTip: Point2D;
  spineDeg: number;
  headDeg: number;
  torsoScale: number;
  facing: string;
}

const DEG2RAD = Math.PI / 180;

/**
 * Computes endpoint from origin given an angle in degrees where 0 deg points straight down (+Y),
 * +90 deg points right (+X), -90 deg points left (-X).
 */
export function polarDown(origin: Point2D, length: number, angleDeg: number): Point2D {
  const rad = angleDeg * DEG2RAD;
  return {
    x: origin.x + Math.sin(rad) * length,
    y: origin.y + Math.cos(rad) * length,
  };
}

/**
 * Solves 2D joint world positions in SVG stage coordinates (viewBox 0 0 400 440)
 * including articulated foot/toe points and hand gesture orientations.
 */
export function solveCharacterKinematics(
  frame: MotionFrame,
  rig: CharacterRigSpec,
  stageWidth = 400,
  stageHeight = 440
): SolvedCharacterPose {
  const p = rig.proportions;
  const hipCenter: Point2D = {
    x: frame.root.x * stageWidth,
    y: frame.root.y * stageHeight,
  };

  const spineDeg = frame.joints.spine_tilt ?? 0;
  const shoulderCenter = polarDown(hipCenter, p.torsoHeight, spineDeg + 180);
  const headDeg = spineDeg + (frame.joints.head_tilt ?? 0);
  const headCenter = polarDown(shoulderCenter, p.headRadius + 10, headDeg + 180);

  const spineRad = spineDeg * DEG2RAD;
  const perpX = Math.cos(spineRad);
  const perpY = -Math.sin(spineRad);

  const rawTorsoScale = frame.root.torso_scale ?? 1.0;
  const torsoScale =
    Math.abs(rawTorsoScale) < 0.16
      ? (rawTorsoScale >= 0 ? 0.16 : -0.16)
      : rawTorsoScale;

  // Anatomical left attaches at +perp * torsoScale (viewer-right in front view)
  const leftShoulder: Point2D = {
    x: shoulderCenter.x + perpX * (p.shoulderWidth * 0.5 * torsoScale),
    y: shoulderCenter.y + perpY * (p.shoulderWidth * 0.5 * torsoScale),
  };
  const rightShoulder: Point2D = {
    x: shoulderCenter.x - perpX * (p.shoulderWidth * 0.5 * torsoScale),
    y: shoulderCenter.y - perpY * (p.shoulderWidth * 0.5 * torsoScale),
  };

  const leftHip: Point2D = {
    x: hipCenter.x + perpX * (p.hipWidth * 0.5 * torsoScale),
    y: hipCenter.y + perpY * (p.hipWidth * 0.5 * torsoScale),
  };
  const rightHip: Point2D = {
    x: hipCenter.x - perpX * (p.hipWidth * 0.5 * torsoScale),
    y: hipCenter.y - perpY * (p.hipWidth * 0.5 * torsoScale),
  };

  const lUpperAngle = spineDeg + (frame.joints.left_shoulder ?? 15);
  const lForeAngle = lUpperAngle + (frame.joints.left_elbow ?? 0);
  const leftElbow = polarDown(leftShoulder, p.upperArmLength, lUpperAngle);
  const leftWrist = polarDown(leftElbow, p.forearmLength, lForeAngle);

  const rUpperAngle = spineDeg + (frame.joints.right_shoulder ?? -15);
  const rForeAngle = rUpperAngle + (frame.joints.right_elbow ?? 0);
  const rightElbow = polarDown(rightShoulder, p.upperArmLength, rUpperAngle);
  const rightWrist = polarDown(rightElbow, p.forearmLength, rForeAngle);

  const footLength = Math.max(12, p.limbThickness * 1.45);
  const lThighAngle = spineDeg + (frame.joints.left_hip ?? 5);
  const lShinAngle = lThighAngle + (frame.joints.left_knee ?? 0);
  const lFootAngle = lShinAngle + (frame.joints.left_ankle ?? (torsoScale >= 0 ? 65 : -65));
  const leftKnee = polarDown(leftHip, p.thighLength, lThighAngle);
  const leftAnkle = polarDown(leftKnee, p.shinLength, lShinAngle);
  const leftFootTip = polarDown(leftAnkle, footLength, lFootAngle);

  const rThighAngle = spineDeg + (frame.joints.right_hip ?? -5);
  const rShinAngle = rThighAngle + (frame.joints.right_knee ?? 0);
  const rFootAngle = rShinAngle + (frame.joints.right_ankle ?? (torsoScale >= 0 ? -65 : 65));
  const rightKnee = polarDown(rightHip, p.thighLength, rThighAngle);
  const rightAnkle = polarDown(rightKnee, p.shinLength, rShinAngle);
  const rightFootTip = polarDown(rightAnkle, footLength, rFootAngle);

  return {
    hipCenter,
    shoulderCenter,
    headCenter,
    leftShoulder,
    leftElbow,
    leftWrist,
    leftHandDeg: lForeAngle,
    leftHandGesture: frame.hand_gestures?.left ?? 'relaxed',
    rightShoulder,
    rightElbow,
    rightWrist,
    rightHandDeg: rForeAngle,
    rightHandGesture: frame.hand_gestures?.right ?? 'relaxed',
    leftHip,
    leftKnee,
    leftAnkle,
    leftFootTip,
    rightHip,
    rightKnee,
    rightAnkle,
    rightFootTip,
    spineDeg,
    headDeg,
    torsoScale,
    facing: frame.root.facing,
  };
}
