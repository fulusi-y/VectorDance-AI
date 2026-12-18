import type { CharacterRigSpec, SvgSlotPathPrimitive } from '../../types/character';
import type { SpringState } from '../bezierSpring';
import type { Point2D, SolvedCharacterPose } from '../kinematics';
import { lerpPoint } from './primitives';

export interface TorsoFrame {
  pal: CharacterRigSpec['palette'];
  isBack: boolean;
  ls: Point2D;
  rs: Point2D;
  lh: Point2D;
  rh: Point2D;
  waistC: Point2D;
  waistInL: Point2D;
  waistInR: Point2D;
  neckTop: Point2D;
  neckW: number;
  perp: Point2D;
  neckPath: SvgSlotPathPrimitive;
}

export function buildSilkHanfuLayers(
  frame: TorsoFrame,
  pose: SolvedCharacterPose,
  spring: SpringState
): SvgSlotPathPrimitive[] {
  const { pal, isBack, ls, rs, lh, rh, waistC, waistInL, waistInR } = frame;
  const collarTip = lerpPoint(pose.shoulderCenter, waistC, 0.45);
  const sSign = Math.sign(pose.torsoScale || 1);
  const skirtL = {
    x: lh.x - 19 * sSign + spring.offsetX * 0.58,
    y: lh.y + 52 + spring.offsetY * 0.35,
  };
  const skirtR = {
    x: rh.x + 19 * sSign + spring.offsetX * 0.58,
    y: rh.y + 52 + spring.offsetY * 0.35,
  };
  const innerSkirtL = lerpPoint(skirtL, skirtR, 0.14);
  const innerSkirtR = lerpPoint(skirtL, skirtR, 0.86);
  const pleat1Top = lerpPoint(waistInL, waistInR, 0.28);
  const pleat1Bot = lerpPoint(skirtL, skirtR, 0.22);
  const pleat2Top = lerpPoint(waistInL, waistInR, 0.52);
  const pleat2Bot = lerpPoint(skirtL, skirtR, 0.5);
  const pleat3Top = lerpPoint(waistInL, waistInR, 0.74);
  const pleat3Bot = lerpPoint(skirtL, skirtR, 0.78);
  const sashEndL = {
    x: waistC.x - 12 + spring.offsetX * 1.15,
    y: waistC.y + 56 + spring.offsetY * 0.5,
  };
  const sashEndR = {
    x: waistC.x + 9 + spring.offsetX * 0.95,
    y: waistC.y + 44 + spring.offsetY * 0.42,
  };
  const jadeX = waistC.x + spring.offsetX * 0.26;
  const jadeY = waistC.y + 18 + spring.offsetY * 0.12;
  const tasselTipX = jadeX + spring.offsetX * 0.36;
  const tasselTipY = jadeY + 20 + spring.offsetY * 0.2;

  return [
    {
      d: `M ${waistInL.x.toFixed(1)} ${waistInL.y.toFixed(1)} L ${waistInR.x.toFixed(1)} ${waistInR.y.toFixed(1)} Q ${lerpPoint(waistInR, skirtR, 0.56).x.toFixed(1)} ${lerpPoint(waistInR, skirtR, 0.56).y.toFixed(1)} ${skirtR.x.toFixed(1)} ${skirtR.y.toFixed(1)} Q ${lerpPoint(skirtL, skirtR, 0.5).x.toFixed(1)} ${(Math.max(skirtL.y, skirtR.y) + 5).toFixed(1)} ${skirtL.x.toFixed(1)} ${skirtL.y.toFixed(1)} Q ${lerpPoint(waistInL, skirtL, 0.56).x.toFixed(1)} ${lerpPoint(waistInL, skirtL, 0.56).y.toFixed(1)} ${waistInL.x.toFixed(1)} ${waistInL.y.toFixed(1)} Z`,
      fill: pal.secondary,
      stroke: pal.ink,
      strokeWidth: 1.5,
    },
    {
      d: `M ${lerpPoint(waistInL, waistInR, 0.16).x.toFixed(1)} ${waistInL.y.toFixed(1)} L ${lerpPoint(waistInL, waistInR, 0.84).x.toFixed(1)} ${waistInR.y.toFixed(1)} L ${innerSkirtR.x.toFixed(1)} ${(innerSkirtR.y + 2).toFixed(1)} L ${innerSkirtL.x.toFixed(1)} ${(innerSkirtL.y + 2).toFixed(1)} Z`,
      fill: '#FAF4EB',
      opacity: 0.28,
    },
    {
      d: `M ${pleat1Top.x.toFixed(1)} ${(pleat1Top.y + 2).toFixed(1)} Q ${lerpPoint(pleat1Top, pleat1Bot, 0.5).x.toFixed(1)} ${lerpPoint(pleat1Top, pleat1Bot, 0.5).y.toFixed(1)} ${pleat1Bot.x.toFixed(1)} ${(pleat1Bot.y - 1).toFixed(1)} M ${pleat2Top.x.toFixed(1)} ${(pleat2Top.y + 2).toFixed(1)} L ${pleat2Bot.x.toFixed(1)} ${(pleat2Bot.y + 1).toFixed(1)} M ${pleat3Top.x.toFixed(1)} ${(pleat3Top.y + 2).toFixed(1)} Q ${lerpPoint(pleat3Top, pleat3Bot, 0.5).x.toFixed(1)} ${lerpPoint(pleat3Top, pleat3Bot, 0.5).y.toFixed(1)} ${pleat3Bot.x.toFixed(1)} ${(pleat3Bot.y - 1).toFixed(1)}`,
      fill: 'none',
      stroke: pal.ink,
      strokeWidth: 0.85,
      opacity: 0.28,
    },
    {
      d: `M ${skirtL.x.toFixed(1)} ${(skirtL.y - 2).toFixed(1)} Q ${lerpPoint(skirtL, skirtR, 0.5).x.toFixed(1)} ${(Math.max(skirtL.y, skirtR.y) + 3).toFixed(1)} ${skirtR.x.toFixed(1)} ${(skirtR.y - 2).toFixed(1)}`,
      fill: 'none',
      stroke: pal.accent,
      strokeWidth: 1.4,
      opacity: 0.85,
    },
    {
      d: `M ${ls.x.toFixed(1)} ${ls.y.toFixed(1)} L ${rs.x.toFixed(1)} ${rs.y.toFixed(1)} L ${waistInR.x.toFixed(1)} ${waistInR.y.toFixed(1)} L ${waistInL.x.toFixed(1)} ${waistInL.y.toFixed(1)} Z`,
      fill: pal.primary,
      stroke: pal.ink,
      strokeWidth: 1.55,
    },
    ...(!isBack
      ? [
          {
            d: `M ${lerpPoint(ls, rs, 0.3).x.toFixed(1)} ${lerpPoint(ls, rs, 0.3).y.toFixed(1)} L ${collarTip.x.toFixed(1)} ${collarTip.y.toFixed(1)} L ${lerpPoint(ls, rs, 0.7).x.toFixed(1)} ${lerpPoint(ls, rs, 0.7).y.toFixed(1)}`,
            fill: 'none',
            stroke: '#F6F1E7',
            strokeWidth: 4.8,
          },
          {
            d: `M ${lerpPoint(ls, rs, 0.3).x.toFixed(1)} ${lerpPoint(ls, rs, 0.3).y.toFixed(1)} L ${collarTip.x.toFixed(1)} ${collarTip.y.toFixed(1)} L ${lerpPoint(ls, rs, 0.7).x.toFixed(1)} ${lerpPoint(ls, rs, 0.7).y.toFixed(1)}`,
            fill: 'none',
            stroke: pal.accent,
            strokeWidth: 1.8,
          },
        ]
      : []),
    {
      d: `M ${waistInL.x.toFixed(1)} ${waistInL.y.toFixed(1)} L ${waistInR.x.toFixed(1)} ${waistInR.y.toFixed(1)} L ${lerpPoint(waistInR, rh, 0.34).x.toFixed(1)} ${lerpPoint(waistInR, rh, 0.34).y.toFixed(1)} L ${lerpPoint(waistInL, lh, 0.34).x.toFixed(1)} ${lerpPoint(waistInL, lh, 0.34).y.toFixed(1)} Z`,
      fill: pal.accent,
      stroke: pal.ink,
      strokeWidth: 1.25,
    },
    {
      d: `M ${waistC.x.toFixed(1)} ${(waistC.y + 1).toFixed(1)} Q ${(waistC.x + spring.offsetX * 0.6).toFixed(1)} ${(waistC.y + 28).toFixed(1)} ${sashEndL.x.toFixed(1)} ${sashEndL.y.toFixed(1)}`,
      fill: 'none',
      stroke: pal.accent,
      strokeWidth: 3.6,
    },
    {
      d: `M ${(waistC.x + 2).toFixed(1)} ${(waistC.y + 2).toFixed(1)} Q ${(waistC.x + 6 + spring.offsetX * 0.45).toFixed(1)} ${(waistC.y + 22).toFixed(1)} ${sashEndR.x.toFixed(1)} ${sashEndR.y.toFixed(1)}`,
      fill: 'none',
      stroke: '#85B3A0',
      strokeWidth: 2.3,
      opacity: 0.9,
    },
    ...(!isBack
      ? [
          {
            d: `M ${waistC.x.toFixed(1)} ${(waistC.y + 4).toFixed(1)} L ${jadeX.toFixed(1)} ${(jadeY - 4).toFixed(1)}`,
            fill: 'none',
            stroke: pal.accent,
            strokeWidth: 1.2,
          },
          {
            d: `M ${(jadeX - 4).toFixed(1)} ${jadeY.toFixed(1)} A 4 4 0 1 0 ${(jadeX + 4).toFixed(1)} ${jadeY.toFixed(1)} A 4 4 0 1 0 ${(jadeX - 4).toFixed(1)} ${jadeY.toFixed(1)} Z`,
            fill: '#85B3A0',
            stroke: pal.accent,
            strokeWidth: 1.25,
          },
          {
            d: `M ${jadeX.toFixed(1)} ${(jadeY + 4).toFixed(1)} Q ${(jadeX + spring.offsetX * 0.16).toFixed(1)} ${(jadeY + 12).toFixed(1)} ${tasselTipX.toFixed(1)} ${tasselTipY.toFixed(1)}`,
            fill: 'none',
            stroke: pal.secondary,
            strokeWidth: 2.1,
          },
        ]
      : []),
  ];
}

export function buildMandarinSuitLayers(
  frame: TorsoFrame,
  pose: SolvedCharacterPose,
  spring: SpringState
): SvgSlotPathPrimitive[] {
  const { pal, isBack, ls, rs, lh, rh, waistC, waistInL, waistInR, neckTop, neckW, perp } = frame;
  const swayX = spring.offsetX * 0.48;
  const swayY = spring.offsetY * 0.25;
  const skirtHemL = { x: lh.x - 12 * Math.sign(pose.torsoScale || 1) + swayX, y: lh.y + 62 + swayY };
  const skirtHemR = { x: rh.x + 12 * Math.sign(pose.torsoScale || 1) + swayX, y: rh.y + 62 + swayY };
  const skirtMid = lerpPoint(skirtHemL, skirtHemR, 0.45);
  const splitTop = lerpPoint(waistC, skirtMid, 0.56);
  const peplumL = lerpPoint(waistInL, lh, 0.72);
  const peplumR = lerpPoint(waistInR, rh, 0.85);
  const placketTop = lerpPoint(ls, rs, 0.5);
  const placketMid = lerpPoint(waistInL, waistInR, 0.34);
  const placketBot = lerpPoint(peplumL, peplumR, 0.32);

  const frogBtns = [0.28, 0.46, 0.72].map((t) => {
    const pt = lerpPoint(placketTop, placketBot, t);
    return {
      d: `M ${(pt.x - 5).toFixed(1)} ${pt.y.toFixed(1)} L ${(pt.x + 5).toFixed(1)} ${pt.y.toFixed(1)}`,
      fill: 'none',
      stroke: pal.accent,
      strokeWidth: 2.1,
    };
  });

  return [
    {
      d: `M ${waistInL.x.toFixed(1)} ${waistInL.y.toFixed(1)} L ${waistInR.x.toFixed(1)} ${waistInR.y.toFixed(1)} Q ${lerpPoint(waistInR, skirtHemR, 0.5).x.toFixed(1)} ${lerpPoint(waistInR, skirtHemR, 0.5).y.toFixed(1)} ${skirtHemR.x.toFixed(1)} ${skirtHemR.y.toFixed(1)} L ${lerpPoint(skirtMid, skirtHemR, 0.14).x.toFixed(1)} ${(skirtMid.y - 1).toFixed(1)} L ${splitTop.x.toFixed(1)} ${splitTop.y.toFixed(1)} L ${lerpPoint(skirtHemL, skirtMid, 0.86).x.toFixed(1)} ${(skirtMid.y + 1).toFixed(1)} L ${skirtHemL.x.toFixed(1)} ${skirtHemL.y.toFixed(1)} Q ${lerpPoint(waistInL, skirtHemL, 0.5).x.toFixed(1)} ${lerpPoint(waistInL, skirtHemL, 0.5).y.toFixed(1)} ${waistInL.x.toFixed(1)} ${waistInL.y.toFixed(1)} Z`,
      fill: pal.primary,
      stroke: pal.ink,
      strokeWidth: 1.5,
    },
    ...(!isBack
      ? [
          {
            d: `M ${lerpPoint(waistInL, waistInR, 0.42).x.toFixed(1)} ${waistInL.y.toFixed(1)} L ${splitTop.x.toFixed(1)} ${splitTop.y.toFixed(1)} L ${lerpPoint(skirtMid, skirtHemR, 0.14).x.toFixed(1)} ${(skirtMid.y - 1).toFixed(1)}`,
            fill: 'none',
            stroke: pal.accent,
            strokeWidth: 1.3,
          },
        ]
      : []),
    {
      d: `M ${ls.x.toFixed(1)} ${ls.y.toFixed(1)} L ${rs.x.toFixed(1)} ${rs.y.toFixed(1)} L ${waistInR.x.toFixed(1)} ${waistInR.y.toFixed(1)} L ${peplumR.x.toFixed(1)} ${(peplumR.y + 2).toFixed(1)} Q ${lerpPoint(peplumR, peplumL, 0.5).x.toFixed(1)} ${(Math.max(peplumL.y, peplumR.y) + 7).toFixed(1)} ${peplumL.x.toFixed(1)} ${(peplumL.y + 10).toFixed(1)} L ${waistInL.x.toFixed(1)} ${waistInL.y.toFixed(1)} Z`,
      fill: pal.secondary,
      stroke: pal.ink,
      strokeWidth: 1.5,
    },
    {
      d: `M ${(pose.shoulderCenter.x - perp.x * neckW * 1.18).toFixed(1)} ${(pose.shoulderCenter.y - perp.y * neckW * 1.18 + 2).toFixed(1)} L ${(neckTop.x - perp.x * neckW * 1.05).toFixed(1)} ${(neckTop.y - perp.y * neckW * 1.05 + 4).toFixed(1)} L ${(neckTop.x + perp.x * neckW * 1.05).toFixed(1)} ${(neckTop.y + perp.y * neckW * 1.05 + 4).toFixed(1)} L ${(pose.shoulderCenter.x + perp.x * neckW * 1.18).toFixed(1)} ${(pose.shoulderCenter.y + perp.y * neckW * 1.18 + 2).toFixed(1)} Z`,
      fill: pal.secondary,
      stroke: pal.ink,
      strokeWidth: 1.3,
    },
    ...(!isBack
      ? [
          {
            d: `M ${placketTop.x.toFixed(1)} ${(placketTop.y + 2).toFixed(1)} Q ${placketMid.x.toFixed(1)} ${placketMid.y.toFixed(1)} ${placketBot.x.toFixed(1)} ${(placketBot.y + 8).toFixed(1)}`,
            fill: 'none',
            stroke: pal.primary,
            strokeWidth: 2.0,
          },
          {
            d: `M ${placketTop.x.toFixed(1)} ${(placketTop.y + 2).toFixed(1)} Q ${placketMid.x.toFixed(1)} ${placketMid.y.toFixed(1)} ${placketBot.x.toFixed(1)} ${(placketBot.y + 8).toFixed(1)}`,
            fill: 'none',
            stroke: pal.accent,
            strokeWidth: 0.9,
          },
          ...frogBtns,
        ]
      : []),
  ];
}
