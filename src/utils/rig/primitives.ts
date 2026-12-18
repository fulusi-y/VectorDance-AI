import type { SvgSlotPathPrimitive } from '../../types/character';
import type { HandGesture } from '../../types/motion';
import type { Point2D } from '../kinematics';

export function lerpPoint(a: Point2D, b: Point2D, t: number): Point2D {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
  };
}

/**
 * Generates an anatomical tapered capsule SVG path between points A (radius rStart) and B (radius rEnd).
 * Works identically in React <path d={...}/> and Canvas2D new Path2D(d).
 */
export function buildTaperedLimbPath(
  a: Point2D,
  b: Point2D,
  rStart: number,
  rEnd: number
): string {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.5) {
    return `M ${a.x - rStart} ${a.y} A ${rStart} ${rStart} 0 1 0 ${a.x + rStart} ${a.y} A ${rStart} ${rStart} 0 1 0 ${a.x - rStart} ${a.y} Z`;
  }
  const nx = -dy / dist;
  const ny = dx / dist;
  const ux = dx / dist;
  const uy = dy / dist;

  const aLeft = { x: a.x + nx * rStart, y: a.y + ny * rStart };
  const aRight = { x: a.x - nx * rStart, y: a.y - ny * rStart };
  const bLeft = { x: b.x + nx * rEnd, y: b.y + ny * rEnd };
  const bRight = { x: b.x - nx * rEnd, y: b.y - ny * rEnd };

  const aCap = { x: a.x - ux * rStart * 0.9, y: a.y - uy * rStart * 0.9 };
  const bCap = { x: b.x + ux * rEnd * 0.9, y: b.y + uy * rEnd * 0.9 };

  return [
    `M ${aLeft.x.toFixed(1)} ${aLeft.y.toFixed(1)}`,
    `L ${bLeft.x.toFixed(1)} ${bLeft.y.toFixed(1)}`,
    `Q ${bCap.x.toFixed(1)} ${bCap.y.toFixed(1)} ${bRight.x.toFixed(1)} ${bRight.y.toFixed(1)}`,
    `L ${aRight.x.toFixed(1)} ${aRight.y.toFixed(1)}`,
    `Q ${aCap.x.toFixed(1)} ${aCap.y.toFixed(1)} ${aLeft.x.toFixed(1)} ${aLeft.y.toFixed(1)}`,
    'Z',
  ].join(' ');
}

/**
 * Generates an articulated dance shoe / sneaker silhouette along ankle -> footTip.
 */
export function buildShoePath(
  ankle: Point2D,
  footTip: Point2D,
  ankleRadius: number
): string {
  const dx = footTip.x - ankle.x;
  const dy = footTip.y - ankle.y;
  const dist = Math.max(8, Math.hypot(dx, dy));
  const ux = dx / dist;
  const uy = dy / dist;
  const nx = -uy;
  const ny = ux;

  const heel = { x: ankle.x - ux * ankleRadius * 0.8, y: ankle.y - uy * ankleRadius * 0.8 };
  const toe = { x: footTip.x + ux * 3.2, y: footTip.y + uy * 3.2 };
  const mid = lerpPoint(ankle, footTip, 0.52);

  const soleSign = nx * 0 + ny >= 0 ? 1 : -1;
  const archW = ankleRadius * 0.92;
  const toeW = ankleRadius * 0.65;

  const hTop = { x: heel.x - nx * archW * 0.7 * soleSign, y: heel.y - ny * archW * 0.7 * soleSign };
  const mTop = { x: mid.x - nx * archW * 0.65 * soleSign, y: mid.y - ny * archW * 0.65 * soleSign };
  const tTop = { x: toe.x - nx * toeW * 0.4 * soleSign, y: toe.y - ny * toeW * 0.4 * soleSign };
  const tBot = { x: toe.x + nx * toeW * 0.85 * soleSign, y: toe.y + ny * toeW * 0.85 * soleSign };
  const hBot = { x: heel.x + nx * archW * 0.95 * soleSign, y: heel.y + ny * archW * 0.95 * soleSign };

  return [
    `M ${hTop.x.toFixed(1)} ${hTop.y.toFixed(1)}`,
    `Q ${mTop.x.toFixed(1)} ${mTop.y.toFixed(1)} ${tTop.x.toFixed(1)} ${tTop.y.toFixed(1)}`,
    `Q ${(toe.x + ux * 2).toFixed(1)} ${(toe.y + uy * 2).toFixed(1)} ${tBot.x.toFixed(1)} ${tBot.y.toFixed(1)}`,
    `L ${hBot.x.toFixed(1)} ${hBot.y.toFixed(1)}`,
    `Q ${(heel.x - ux * 2).toFixed(1)} ${(heel.y - uy * 2).toFixed(1)} ${hTop.x.toFixed(1)} ${hTop.y.toFixed(1)}`,
    'Z',
  ].join(' ');
}

/**
 * Generates high-legibility expressive hand primitives in local coordinates
 * where (0, 0) is the wrist pivot and +Y points down the forearm axis.
 */
export function buildHandPrimitives(
  gesture: HandGesture,
  skin: string,
  ink: string
): SvgSlotPathPrimitive[] {
  if (gesture === 'fist') {
    return [
      {
        d: 'M -5.5 -1 C -6 3 -5.5 9.5 0 9.5 C 5.5 9.5 6 3 5.5 -1 Z',
        fill: skin,
        stroke: ink,
        strokeWidth: 1.4,
      },
      {
        d: 'M -5 3.5 L 5 3.5 M -2 1.2 L -2 5 M 1.5 1.2 L 1.5 5',
        fill: 'none',
        stroke: ink,
        strokeWidth: 1.1,
      },
      {
        d: 'M 4.5 1.5 C 7 3 6.5 7 2 7',
        fill: skin,
        stroke: ink,
        strokeWidth: 1.3,
      },
    ];
  }

  if (gesture === 'point') {
    return [
      {
        d: 'M -5 0 C -6 4 -5 9.5 0 9.5 C 5 9.5 6 4 5 0 Z',
        fill: skin,
        stroke: ink,
        strokeWidth: 1.4,
      },
      {
        d: 'M -2.2 6 L -1.8 19.5 C -1.5 21 1.5 21 1.8 19.5 L 2.2 6 Z',
        fill: skin,
        stroke: ink,
        strokeWidth: 1.4,
      },
      {
        d: 'M 4.2 1.5 C 7.5 3.2 7 7.5 2.6 7.5',
        fill: skin,
        stroke: ink,
        strokeWidth: 1.3,
      },
    ];
  }

  if (gesture === 'open') {
    return [
      {
        d: 'M -4.8 0 C -5.8 4 -4.8 9.2 0 9.5 C 4.8 9.2 5.8 4 4.8 0 Z',
        fill: skin,
        stroke: ink,
        strokeWidth: 1.35,
      },
      {
        d: 'M 4.2 2.5 L 10.5 7.5',
        fill: 'none',
        stroke: ink,
        strokeWidth: 3.3,
      },
      {
        d: 'M 4.2 2.5 L 10.5 7.5',
        fill: 'none',
        stroke: skin,
        strokeWidth: 1.8,
      },
      {
        d: 'M -4.2 7 L -8.6 15.8 M -1.6 8.5 L -3.5 19 M 1.4 8.5 L 2.6 19.6 M 3.8 7 L 7.6 16.5',
        fill: 'none',
        stroke: ink,
        strokeWidth: 3.1,
      },
      {
        d: 'M -4.2 7 L -8.6 15.8 M -1.6 8.5 L -3.5 19 M 1.4 8.5 L 2.6 19.6 M 3.8 7 L 7.6 16.5',
        fill: 'none',
        stroke: skin,
        strokeWidth: 1.7,
      },
    ];
  }

  if (gesture === 'orchid') {
    return [
      {
        d: 'M -4.5 0 C -5.5 4 -4.2 9 0 9.2 C 4.2 9 5.5 4 4.5 0 Z',
        fill: skin,
        stroke: ink,
        strokeWidth: 1.35,
      },
      {
        d: 'M 3.2 7 Q 8.5 12 9.5 18.5 M -3.5 7 Q -8 12 -9 16.8',
        fill: 'none',
        stroke: ink,
        strokeWidth: 2.9,
      },
      {
        d: 'M 3.2 7 Q 8.5 12 9.5 18.5 M -3.5 7 Q -8 12 -9 16.8',
        fill: 'none',
        stroke: skin,
        strokeWidth: 1.6,
      },
      {
        d: 'M 3.8 3.2 Q 4.5 11.5 0.5 13.5 Q -3 12 -0.8 7.5',
        fill: 'none',
        stroke: ink,
        strokeWidth: 2.6,
      },
      {
        d: 'M 3.8 3.2 Q 4.5 11.5 0.5 13.5 Q -3 12 -0.8 7.5',
        fill: 'none',
        stroke: skin,
        strokeWidth: 1.3,
      },
    ];
  }

  return [
    {
      d: 'M -4.2 0 C -5.2 4.5 -4.2 10.5 -1.5 14.5 C 0 16.2 2.2 15.5 3.6 12 C 4.8 8.5 5 3.8 4.2 0 Z',
      fill: skin,
      stroke: ink,
      strokeWidth: 1.35,
    },
    {
      d: 'M 3.6 3.5 C 6 5.5 5.6 9 3.5 10',
      fill: 'none',
      stroke: ink,
      strokeWidth: 1.2,
    },
  ];
}
