import type { SvgSlotPathPrimitive } from '../../types/character';
import type { SpringState } from '../bezierSpring';
import type { SolvedCharacterPose } from '../kinematics';
import type { TorsoFrame } from './classicGarments';
import { lerpPoint } from './primitives';

export function buildMechaChassisLayers(
  frame: TorsoFrame,
  pose: SolvedCharacterPose
): SvgSlotPathPrimitive[] {
  const { pal, ls, rs, lh, rh, waistInL, waistInR } = frame;
  const mid = lerpPoint(pose.shoulderCenter, pose.hipCenter, 0.52);
  return [
    {
      d: `M ${ls.x.toFixed(1)} ${ls.y.toFixed(1)} L ${rs.x.toFixed(1)} ${rs.y.toFixed(1)} L ${waistInR.x.toFixed(1)} ${waistInR.y.toFixed(1)} L ${rh.x.toFixed(1)} ${rh.y.toFixed(1)} L ${lh.x.toFixed(1)} ${lh.y.toFixed(1)} L ${waistInL.x.toFixed(1)} ${waistInL.y.toFixed(1)} Z`,
      fill: pal.primary,
      stroke: pal.ink,
      strokeWidth: 2,
    },
    {
      d: `M ${lerpPoint(ls, rs, 0.15).x.toFixed(1)} ${lerpPoint(ls, rs, 0.15).y.toFixed(1)} L ${lerpPoint(ls, rs, 0.85).x.toFixed(1)} ${lerpPoint(ls, rs, 0.85).y.toFixed(1)} L ${lerpPoint(waistInL, waistInR, 0.78).x.toFixed(1)} ${lerpPoint(waistInL, waistInR, 0.78).y.toFixed(1)} L ${lerpPoint(waistInL, waistInR, 0.22).x.toFixed(1)} ${lerpPoint(waistInL, waistInR, 0.22).y.toFixed(1)} Z`,
      fill: pal.secondary,
      stroke: pal.ink,
      strokeWidth: 1.5,
    },
    {
      d: `M ${mid.x - 7} ${mid.y} A 7 7 0 1 0 ${mid.x + 7} ${mid.y} A 7 7 0 1 0 ${mid.x - 7} ${mid.y} Z`,
      fill: pal.accent,
      stroke: pal.ink,
      strokeWidth: 1.5,
    },
  ];
}

export function buildStreetJacketLayers(
  frame: TorsoFrame,
  pose: SolvedCharacterPose
): SvgSlotPathPrimitive[] {
  const { pal, isBack, ls, rs, lh, rh, waistC, waistInL, waistInR } = frame;
  const chestMid = lerpPoint(pose.shoulderCenter, waistC, 0.48);
  const jacketL = lerpPoint(ls, rs, 0.36);
  const jacketR = lerpPoint(ls, rs, 0.64);
  return [
    {
      d: `M ${ls.x.toFixed(1)} ${ls.y.toFixed(1)} L ${rs.x.toFixed(1)} ${rs.y.toFixed(1)} L ${rh.x.toFixed(1)} ${rh.y.toFixed(1)} L ${lh.x.toFixed(1)} ${lh.y.toFixed(1)} Z`,
      fill: pal.primary,
      stroke: pal.ink,
      strokeWidth: 1.8,
    },
    ...(!isBack
      ? [
          {
            d: `M ${jacketL.x.toFixed(1)} ${jacketL.y.toFixed(1)} L ${jacketR.x.toFixed(1)} ${jacketR.y.toFixed(1)} L ${lerpPoint(lh, rh, 0.62).x.toFixed(1)} ${lerpPoint(lh, rh, 0.62).y.toFixed(1)} L ${lerpPoint(lh, rh, 0.38).x.toFixed(1)} ${lerpPoint(lh, rh, 0.38).y.toFixed(1)} Z`,
            fill: '#F3EFE6',
            stroke: pal.ink,
            strokeWidth: 1.4,
          },
          {
            d: `M ${lerpPoint(ls, lh, 0.38).x.toFixed(1)} ${lerpPoint(ls, lh, 0.38).y.toFixed(1)} L ${chestMid.x.toFixed(1)} ${chestMid.y.toFixed(1)} L ${lerpPoint(rs, rh, 0.38).x.toFixed(1)} ${lerpPoint(rs, rh, 0.38).y.toFixed(1)}`,
            fill: 'none',
            stroke: pal.accent,
            strokeWidth: 2.5,
          },
        ]
      : []),
    {
      d: `M ${lerpPoint(waistInL, lh, 0.72).x.toFixed(1)} ${lerpPoint(waistInL, lh, 0.72).y.toFixed(1)} L ${lerpPoint(waistInR, rh, 0.72).x.toFixed(1)} ${lerpPoint(waistInR, rh, 0.72).y.toFixed(1)} L ${rh.x.toFixed(1)} ${rh.y.toFixed(1)} L ${lh.x.toFixed(1)} ${lh.y.toFixed(1)} Z`,
      fill: pal.secondary,
      stroke: pal.ink,
      strokeWidth: 1.4,
    },
  ];
}

export function buildChibiTunicLayers(
  frame: TorsoFrame,
  pose: SolvedCharacterPose,
  spring: SpringState
): SvgSlotPathPrimitive[] {
  const { pal, isBack, ls, rs, lh, rh, waistInL, waistInR } = frame;
  const skirtL = {
    x: Math.min(lh.x, rh.x) - 18 + spring.offsetX * 0.6,
    y: pose.hipCenter.y + 30 + spring.offsetY * 0.35,
  };
  const skirtR = {
    x: Math.max(lh.x, rh.x) + 18 + spring.offsetX * 0.6,
    y: pose.hipCenter.y + 30 + spring.offsetY * 0.35,
  };
  return [
    {
      d: `M ${ls.x.toFixed(1)} ${ls.y.toFixed(1)} L ${rs.x.toFixed(1)} ${rs.y.toFixed(1)} L ${waistInR.x.toFixed(1)} ${waistInR.y.toFixed(1)} L ${waistInL.x.toFixed(1)} ${waistInL.y.toFixed(1)} Z`,
      fill: pal.primary,
      stroke: pal.ink,
      strokeWidth: 2,
    },
    {
      d: `M ${(Math.min(lh.x, rh.x) - 3).toFixed(1)} ${pose.hipCenter.y.toFixed(1)} L ${(Math.max(lh.x, rh.x) + 3).toFixed(1)} ${pose.hipCenter.y.toFixed(1)} L ${skirtR.x.toFixed(1)} ${skirtR.y.toFixed(1)} L ${skirtL.x.toFixed(1)} ${skirtL.y.toFixed(1)} Z`,
      fill: pal.secondary,
      stroke: pal.ink,
      strokeWidth: 2,
    },
    ...(!isBack
      ? [
          {
            d: `M ${lerpPoint(ls, rs, 0.34).x.toFixed(1)} ${lerpPoint(ls, rs, 0.34).y.toFixed(1)} Q ${pose.shoulderCenter.x.toFixed(1)} ${(pose.shoulderCenter.y + 11).toFixed(1)} ${lerpPoint(ls, rs, 0.66).x.toFixed(1)} ${lerpPoint(ls, rs, 0.66).y.toFixed(1)}`,
            fill: '#F7F3EA',
            stroke: pal.ink,
            strokeWidth: 1.5,
          },
        ]
      : []),
  ];
}

export function buildCroppedStudioLayers(
  frame: TorsoFrame,
  pose: SolvedCharacterPose
): SvgSlotPathPrimitive[] {
  const { pal, isBack, ls, rs, lh, rh, waistC, neckW, perp } = frame;
  const midL = lerpPoint(ls, lh, 0.56);
  const midR = lerpPoint(rs, rh, 0.56);
  const cropL = lerpPoint(ls, lh, 0.47);
  const cropR = lerpPoint(rs, rh, 0.47);
  const neckDip = lerpPoint(pose.shoulderCenter, waistC, 0.16);
  const neckBaseL = {
    x: pose.shoulderCenter.x - perp.x * neckW * 1.04,
    y: pose.shoulderCenter.y - perp.y * neckW * 1.04 + 1.5,
  };
  const neckBaseR = {
    x: pose.shoulderCenter.x + perp.x * neckW * 1.04,
    y: pose.shoulderCenter.y + perp.y * neckW * 1.04 + 1.5,
  };
  const chokerMid = lerpPoint(neckBaseL, neckBaseR, 0.5);
  const beltCenter = lerpPoint(midL, midR, 0.5);
  return [
    {
      d: `M ${cropL.x.toFixed(1)} ${cropL.y.toFixed(1)} L ${cropR.x.toFixed(1)} ${cropR.y.toFixed(1)} L ${midR.x.toFixed(1)} ${midR.y.toFixed(1)} L ${midL.x.toFixed(1)} ${midL.y.toFixed(1)} Z`,
      fill: pal.skin,
      stroke: pal.ink,
      strokeWidth: 1.35,
    },
    {
      d: `M ${ls.x.toFixed(1)} ${ls.y.toFixed(1)} Q ${neckDip.x.toFixed(1)} ${neckDip.y.toFixed(1)} ${rs.x.toFixed(1)} ${rs.y.toFixed(1)} L ${cropR.x.toFixed(1)} ${cropR.y.toFixed(1)} L ${cropL.x.toFixed(1)} ${cropL.y.toFixed(1)} Z`,
      fill: pal.secondary,
      stroke: pal.ink,
      strokeWidth: 1.55,
    },
    ...(!isBack
      ? [
          {
            d: `M ${lerpPoint(ls, rs, 0.22).x.toFixed(1)} ${lerpPoint(ls, rs, 0.22).y.toFixed(1)} Q ${lerpPoint(pose.shoulderCenter, waistC, 0.28).x.toFixed(1)} ${lerpPoint(pose.shoulderCenter, waistC, 0.28).y.toFixed(1)} ${lerpPoint(cropL, cropR, 0.78).x.toFixed(1)} ${lerpPoint(cropL, cropR, 0.78).y.toFixed(1)}`,
            fill: 'none',
            stroke: '#FAF4EB',
            strokeWidth: 1.15,
            opacity: 0.42,
          },
          {
            d: `M ${neckBaseL.x.toFixed(1)} ${(neckBaseL.y - 3.5).toFixed(1)} Q ${chokerMid.x.toFixed(1)} ${(chokerMid.y - 1).toFixed(1)} ${neckBaseR.x.toFixed(1)} ${(neckBaseR.y - 3.5).toFixed(1)}`,
            fill: 'none',
            stroke: pal.accent,
            strokeWidth: 1.3,
          },
          {
            d: `M ${(chokerMid.x - 1.9).toFixed(1)} ${(chokerMid.y + 0.2).toFixed(1)} A 1.9 2.3 0 1 0 ${(chokerMid.x + 1.9).toFixed(1)} ${(chokerMid.y + 0.2).toFixed(1)} A 1.9 2.3 0 1 0 ${(chokerMid.x - 1.9).toFixed(1)} ${(chokerMid.y + 0.2).toFixed(1)} Z`,
            fill: pal.accent,
            stroke: pal.ink,
            strokeWidth: 0.6,
          },
        ]
      : []),
    {
      d: `M ${midL.x.toFixed(1)} ${midL.y.toFixed(1)} L ${midR.x.toFixed(1)} ${midR.y.toFixed(1)} L ${rh.x.toFixed(1)} ${rh.y.toFixed(1)} L ${lh.x.toFixed(1)} ${lh.y.toFixed(1)} Z`,
      fill: pal.primary,
      stroke: pal.ink,
      strokeWidth: 1.55,
    },
    {
      d: `M ${midL.x.toFixed(1)} ${midL.y.toFixed(1)} L ${midR.x.toFixed(1)} ${midR.y.toFixed(1)}`,
      fill: 'none',
      stroke: pal.accent,
      strokeWidth: 2.0,
    },
    ...(!isBack
      ? [
          {
            d: `M ${(beltCenter.x - 2.6).toFixed(1)} ${(beltCenter.y - 2).toFixed(1)} L ${(beltCenter.x + 2.6).toFixed(1)} ${(beltCenter.y - 2).toFixed(1)} L ${(beltCenter.x + 2.6).toFixed(1)} ${(beltCenter.y + 2).toFixed(1)} L ${(beltCenter.x - 2.6).toFixed(1)} ${(beltCenter.y + 2).toFixed(1)} Z`,
            fill: '#FAF4EB',
            stroke: pal.accent,
            strokeWidth: 1.1,
          },
        ]
      : []),
  ];
}
