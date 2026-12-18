import type { CharacterRigSpec, SvgSlotPathPrimitive } from '../../types/character';
import type { SpringState } from '../bezierSpring';
import type { SolvedCharacterPose } from '../kinematics';
import {
  buildMandarinSuitLayers,
  buildSilkHanfuLayers,
  type TorsoFrame,
} from './classicGarments';
import {
  buildChibiTunicLayers,
  buildCroppedStudioLayers,
  buildMechaChassisLayers,
  buildStreetJacketLayers,
} from './modernGarments';
import { lerpPoint } from './primitives';

export interface TorsoGeometryBundle {
  underLayers: SvgSlotPathPrimitive[];
  upperLayers: SvgSlotPathPrimitive[];
}

function buildTorsoFrame(
  pose: SolvedCharacterPose,
  rig: CharacterRigSpec
): TorsoFrame {
  const pal = rig.palette;
  const isBack = pose.facing === 'back';
  const ls = pose.leftShoulder;
  const rs = pose.rightShoulder;
  const lh = pose.leftHip;
  const rh = pose.rightHip;

  const waistL = lerpPoint(ls, lh, 0.62);
  const waistR = lerpPoint(rs, rh, 0.62);
  const waistC = lerpPoint(waistL, waistR, 0.5);
  const cinch = 0.84;
  const waistInL = lerpPoint(waistC, waistL, cinch);
  const waistInR = lerpPoint(waistC, waistR, cinch);

  const neckTop = lerpPoint(pose.shoulderCenter, pose.headCenter, 0.42);
  const neckW = Math.max(5, Math.abs(pose.torsoScale) * 5.2);
  const spineDir = {
    x: (pose.shoulderCenter.x - pose.hipCenter.x) / Math.max(1, rig.proportions.torsoHeight),
    y: (pose.shoulderCenter.y - pose.hipCenter.y) / Math.max(1, rig.proportions.torsoHeight),
  };
  const perp = { x: -spineDir.y, y: spineDir.x };

  const neckPath: SvgSlotPathPrimitive = {
    d: [
      `M ${(pose.shoulderCenter.x - perp.x * neckW).toFixed(1)} ${(pose.shoulderCenter.y - perp.y * neckW + 3).toFixed(1)}`,
      `L ${(neckTop.x - perp.x * neckW * 0.85).toFixed(1)} ${(neckTop.y - perp.y * neckW * 0.85).toFixed(1)}`,
      `L ${(neckTop.x + perp.x * neckW * 0.85).toFixed(1)} ${(neckTop.y + perp.y * neckW * 0.85).toFixed(1)}`,
      `L ${(pose.shoulderCenter.x + perp.x * neckW).toFixed(1)} ${(pose.shoulderCenter.y + perp.y * neckW + 3).toFixed(1)}`,
      'Z',
    ].join(' '),
    fill: pal.skin,
    stroke: pal.ink,
    strokeWidth: 1.6,
  };

  return { pal, isBack, ls, rs, lh, rh, waistC, waistInL, waistInR, neckTop, neckW, perp, neckPath };
}

/**
 * Generates tailored garment layers (collar, bodice, waist, belt/sash, pleated hem/skirt)
 * responsive to torsoScale (front/side/back turning perspective).
 */
export function buildTorsoGarmentLayers(
  pose: SolvedCharacterPose,
  rig: CharacterRigSpec,
  spring: SpringState
): TorsoGeometryBundle {
  const frame = buildTorsoFrame(pose, rig);
  const garment = rig.appearance?.garment ?? 'cropped_studio';

  let upperLayers: SvgSlotPathPrimitive[];
  switch (garment) {
    case 'mecha_chassis':
      upperLayers = buildMechaChassisLayers(frame, pose);
      break;
    case 'silk_hanfu':
      upperLayers = buildSilkHanfuLayers(frame, pose, spring);
      break;
    case 'mandarin_suit':
      upperLayers = buildMandarinSuitLayers(frame, pose, spring);
      break;
    case 'street_jacket':
      upperLayers = buildStreetJacketLayers(frame, pose);
      break;
    case 'chibi_tunic':
      upperLayers = buildChibiTunicLayers(frame, pose, spring);
      break;
    default:
      upperLayers = buildCroppedStudioLayers(frame, pose);
      break;
  }

  return { underLayers: [frame.neckPath], upperLayers };
}
