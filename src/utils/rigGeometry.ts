import type { CharacterRigSpec, SvgSlotPathPrimitive } from '../types/character';
import type { HandGesture } from '../types/motion';
import type { SpringState } from './bezierSpring';
import type { Point2D, SolvedCharacterPose } from './kinematics';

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

  // Subtle quadratic end-caps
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

  // Sole sits slightly toward +Y side or outer side depending on direction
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
      // Palm + curled fingers
      {
        d: 'M -5 0 C -6 4 -5 9.5 0 9.5 C 5 9.5 6 4 5 0 Z',
        fill: skin,
        stroke: ink,
        strokeWidth: 1.4,
      },
      // Extended crisp index finger
      {
        d: 'M -2.2 6 L -1.8 19.5 C -1.5 21 1.5 21 1.8 19.5 L 2.2 6 Z',
        fill: skin,
        stroke: ink,
        strokeWidth: 1.4,
      },
      // Thumb tuck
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
      // Sculpted palm
      {
        d: 'M -4.8 0 C -5.8 4 -4.8 9.2 0 9.5 C 4.8 9.2 5.8 4 4.8 0 Z',
        fill: skin,
        stroke: ink,
        strokeWidth: 1.35,
      },
      // Thumb splayed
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
      // 4 splayed fingers (pinky, ring, middle, index)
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
    // Classical dancer orchid hand (兰花指): pinched thumb-middle ring + arched index & pinky
    return [
      {
        d: 'M -4.5 0 C -5.5 4 -4.2 9 0 9.2 C 4.2 9 5.5 4 4.5 0 Z',
        fill: skin,
        stroke: ink,
        strokeWidth: 1.35,
      },
      // Arched index & pinky fingers (graceful S-curves)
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
      // Pinched thumb + middle finger ring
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

  // relaxed dancer palm with gentle finger contour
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

export interface TorsoGeometryBundle {
  underLayers: SvgSlotPathPrimitive[];
  upperLayers: SvgSlotPathPrimitive[];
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
  const pal = rig.palette;
  const garment = rig.appearance?.garment ?? 'cropped_studio';
  const isBack = pose.facing === 'back';

  const ls = pose.leftShoulder;
  const rs = pose.rightShoulder;
  const lh = pose.leftHip;
  const rh = pose.rightHip;

  const waistL = lerpPoint(ls, lh, 0.62);
  const waistR = lerpPoint(rs, rh, 0.62);
  const waistC = lerpPoint(waistL, waistR, 0.5);
  // Subtle waist taper toward center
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

  if (garment === 'mecha_chassis') {
    const mid = lerpPoint(pose.shoulderCenter, pose.hipCenter, 0.52);
    return {
      underLayers: [neckPath],
      upperLayers: [
        // Tapered mechanical torso
        {
          d: `M ${ls.x.toFixed(1)} ${ls.y.toFixed(1)} L ${rs.x.toFixed(1)} ${rs.y.toFixed(1)} L ${waistInR.x.toFixed(1)} ${waistInR.y.toFixed(1)} L ${rh.x.toFixed(1)} ${rh.y.toFixed(1)} L ${lh.x.toFixed(1)} ${lh.y.toFixed(1)} L ${waistInL.x.toFixed(1)} ${waistInL.y.toFixed(1)} Z`,
          fill: pal.primary,
          stroke: pal.ink,
          strokeWidth: 2,
        },
        // Chest armor plate + core reactor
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
      ],
    };
  }

  if (garment === 'silk_hanfu') {
    // Classical cross-collar bodice + flowing waist sash + pleated skirt silhouette
    const collarTip = lerpPoint(pose.shoulderCenter, waistC, 0.45);
    const skirtL = {
      x: lh.x - 16 * Math.sign(pose.torsoScale || 1) + spring.offsetX * 0.55,
      y: lh.y + 42 + spring.offsetY * 0.35,
    };
    const skirtR = {
      x: rh.x + 16 * Math.sign(pose.torsoScale || 1) + spring.offsetX * 0.55,
      y: rh.y + 42 + spring.offsetY * 0.35,
    };
    const sashEnd = {
      x: waistC.x - 14 + spring.offsetX * 1.15,
      y: waistC.y + 54 + spring.offsetY * 0.5,
    };

    return {
      underLayers: [neckPath],
      upperLayers: [
        // Flowing classical long skirt
        {
          d: `M ${waistInL.x.toFixed(1)} ${waistInL.y.toFixed(1)} L ${waistInR.x.toFixed(1)} ${waistInR.y.toFixed(1)} Q ${lerpPoint(waistInR, skirtR, 0.6).x.toFixed(1)} ${lerpPoint(waistInR, skirtR, 0.6).y.toFixed(1)} ${skirtR.x.toFixed(1)} ${skirtR.y.toFixed(1)} L ${skirtL.x.toFixed(1)} ${skirtL.y.toFixed(1)} Q ${lerpPoint(waistInL, skirtL, 0.6).x.toFixed(1)} ${lerpPoint(waistInL, skirtL, 0.6).y.toFixed(1)} ${waistInL.x.toFixed(1)} ${waistInL.y.toFixed(1)} Z`,
          fill: pal.secondary,
          stroke: pal.ink,
          strokeWidth: 1.8,
        },
        // Cross-collar bodice
        {
          d: `M ${ls.x.toFixed(1)} ${ls.y.toFixed(1)} L ${rs.x.toFixed(1)} ${rs.y.toFixed(1)} L ${waistInR.x.toFixed(1)} ${waistInR.y.toFixed(1)} L ${waistInL.x.toFixed(1)} ${waistInL.y.toFixed(1)} Z`,
          fill: pal.primary,
          stroke: pal.ink,
          strokeWidth: 1.8,
        },
        // Cross-collar trim (交领)
        ...(!isBack
          ? [
              {
                d: `M ${lerpPoint(ls, rs, 0.32).x.toFixed(1)} ${lerpPoint(ls, rs, 0.32).y.toFixed(1)} L ${collarTip.x.toFixed(1)} ${collarTip.y.toFixed(1)} L ${lerpPoint(ls, rs, 0.68).x.toFixed(1)} ${lerpPoint(ls, rs, 0.68).y.toFixed(1)}`,
                fill: 'none',
                stroke: pal.accent,
                strokeWidth: 3.2,
              },
            ]
          : []),
        // Waist sash (腰封) + trailing ribbon
        {
          d: `M ${waistInL.x.toFixed(1)} ${waistInL.y.toFixed(1)} L ${waistInR.x.toFixed(1)} ${waistInR.y.toFixed(1)} L ${lerpPoint(waistInR, rh, 0.35).x.toFixed(1)} ${lerpPoint(waistInR, rh, 0.35).y.toFixed(1)} L ${lerpPoint(waistInL, lh, 0.35).x.toFixed(1)} ${lerpPoint(waistInL, lh, 0.35).y.toFixed(1)} Z`,
          fill: pal.accent,
          stroke: pal.ink,
          strokeWidth: 1.4,
        },
        {
          d: `M ${waistC.x.toFixed(1)} ${waistC.y.toFixed(1)} Q ${(waistC.x + spring.offsetX * 0.6).toFixed(1)} ${(waistC.y + 26).toFixed(1)} ${sashEnd.x.toFixed(1)} ${sashEnd.y.toFixed(1)}`,
          fill: 'none',
          stroke: pal.accent,
          strokeWidth: 4.5,
        },
      ],
    };
  }

  if (garment === 'street_jacket') {
    const chestMid = lerpPoint(pose.shoulderCenter, waistC, 0.48);
    const jacketL = lerpPoint(ls, rs, 0.36);
    const jacketR = lerpPoint(ls, rs, 0.64);
    return {
      underLayers: [neckPath],
      upperLayers: [
        // Inner tee + pelvis block
        {
          d: `M ${ls.x.toFixed(1)} ${ls.y.toFixed(1)} L ${rs.x.toFixed(1)} ${rs.y.toFixed(1)} L ${rh.x.toFixed(1)} ${rh.y.toFixed(1)} L ${lh.x.toFixed(1)} ${lh.y.toFixed(1)} Z`,
          fill: pal.primary,
          stroke: pal.ink,
          strokeWidth: 1.8,
        },
        // Open streetwear jacket center panel
        ...(!isBack
          ? [
              {
                d: `M ${jacketL.x.toFixed(1)} ${jacketL.y.toFixed(1)} L ${jacketR.x.toFixed(1)} ${jacketR.y.toFixed(1)} L ${lerpPoint(lh, rh, 0.62).x.toFixed(1)} ${lerpPoint(lh, rh, 0.62).y.toFixed(1)} L ${lerpPoint(lh, rh, 0.38).x.toFixed(1)} ${lerpPoint(lh, rh, 0.38).y.toFixed(1)} Z`,
                fill: '#F3EFE6',
                stroke: pal.ink,
                strokeWidth: 1.4,
              },
              // Horizontal streetwear accent stripe
              {
                d: `M ${lerpPoint(ls, lh, 0.38).x.toFixed(1)} ${lerpPoint(ls, lh, 0.38).y.toFixed(1)} L ${chestMid.x.toFixed(1)} ${chestMid.y.toFixed(1)} L ${lerpPoint(rs, rh, 0.38).x.toFixed(1)} ${lerpPoint(rs, rh, 0.38).y.toFixed(1)}`,
                fill: 'none',
                stroke: pal.accent,
                strokeWidth: 2.5,
              },
            ]
          : []),
        // Hem rib band
        {
          d: `M ${lerpPoint(waistInL, lh, 0.72).x.toFixed(1)} ${lerpPoint(waistInL, lh, 0.72).y.toFixed(1)} L ${lerpPoint(waistInR, rh, 0.72).x.toFixed(1)} ${lerpPoint(waistInR, rh, 0.72).y.toFixed(1)} L ${rh.x.toFixed(1)} ${rh.y.toFixed(1)} L ${lh.x.toFixed(1)} ${lh.y.toFixed(1)} Z`,
          fill: pal.secondary,
          stroke: pal.ink,
          strokeWidth: 1.4,
        },
      ],
    };
  }

  if (garment === 'chibi_tunic') {
    const skirtL = {
      x: Math.min(lh.x, rh.x) - 18 + spring.offsetX * 0.6,
      y: pose.hipCenter.y + 30 + spring.offsetY * 0.35,
    };
    const skirtR = {
      x: Math.max(lh.x, rh.x) + 18 + spring.offsetX * 0.6,
      y: pose.hipCenter.y + 30 + spring.offsetY * 0.35,
    };
    return {
      underLayers: [neckPath],
      upperLayers: [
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
      ],
    };
  }

  // Default: 'cropped_studio' (Modern dance studio attire: sculpted crop bodice + subtle midriff + high-waist culottes)
  const midL = lerpPoint(ls, lh, 0.56);
  const midR = lerpPoint(rs, rh, 0.56);
  const cropL = lerpPoint(ls, lh, 0.47);
  const cropR = lerpPoint(rs, rh, 0.47);
  const neckDip = lerpPoint(pose.shoulderCenter, waistC, 0.16);
  return {
    underLayers: [neckPath],
    upperLayers: [
      // Subtle sculpted midriff between top & high-waist trousers
      {
        d: `M ${cropL.x.toFixed(1)} ${cropL.y.toFixed(1)} L ${cropR.x.toFixed(1)} ${cropR.y.toFixed(1)} L ${midR.x.toFixed(1)} ${midR.y.toFixed(1)} L ${midL.x.toFixed(1)} ${midL.y.toFixed(1)} Z`,
        fill: pal.skin,
        stroke: pal.ink,
        strokeWidth: 1.5,
      },
      // Cropped dance bodice
      {
        d: `M ${ls.x.toFixed(1)} ${ls.y.toFixed(1)} Q ${neckDip.x.toFixed(1)} ${neckDip.y.toFixed(1)} ${rs.x.toFixed(1)} ${rs.y.toFixed(1)} L ${cropR.x.toFixed(1)} ${cropR.y.toFixed(1)} L ${cropL.x.toFixed(1)} ${cropL.y.toFixed(1)} Z`,
        fill: pal.secondary,
        stroke: pal.ink,
        strokeWidth: 1.8,
      },
      // High-waisted dance trousers pelvis + waistband
      {
        d: `M ${midL.x.toFixed(1)} ${midL.y.toFixed(1)} L ${midR.x.toFixed(1)} ${midR.y.toFixed(1)} L ${rh.x.toFixed(1)} ${rh.y.toFixed(1)} L ${lh.x.toFixed(1)} ${lh.y.toFixed(1)} Z`,
        fill: pal.primary,
        stroke: pal.ink,
        strokeWidth: 1.8,
      },
      {
        d: `M ${midL.x.toFixed(1)} ${midL.y.toFixed(1)} L ${midR.x.toFixed(1)} ${midR.y.toFixed(1)}`,
        fill: 'none',
        stroke: pal.accent,
        strokeWidth: 2.2,
      },
    ],
  };
}

/**
 * Generates expressive illustrated head + hair + directional face primitives in local coordinates
 * centered on (0, 0) (which maps to headCenter rotated by headDeg).
 */
export function buildHeadPrimitives(
  rig: CharacterRigSpec,
  facing: string,
  spring: SpringState
): { backHair: SvgSlotPathPrimitive[]; faceAndHair: SvgSlotPathPrimitive[] } {
  const r = rig.proportions.headRadius;
  const pal = rig.palette;
  const hairStyle = rig.appearance?.hairStyle ?? 'high_ponytail';
  const isBack = facing === 'back';
  const eyeShift = facing === 'right' ? r * 0.22 : facing === 'left' ? -r * 0.22 : 0;

  const backHair: SvgSlotPathPrimitive[] = [];
  const faceAndHair: SvgSlotPathPrimitive[] = [];

  if (hairStyle === 'high_ponytail' && rig.spring.enabled) {
    const tailBaseX = isBack ? 0 : -r * 0.42;
    const tailBaseY = isBack ? r * 0.15 : -r * 0.35;
    backHair.push({
      d: `M ${tailBaseX} ${tailBaseY} Q ${tailBaseX - 18 + spring.offsetX * 0.85} ${tailBaseY + 18 + spring.offsetY * 0.5} ${tailBaseX - 12 + spring.offsetX * 1.2} ${tailBaseY + 48 + spring.offsetY}`,
      fill: 'none',
      stroke: pal.hair,
      strokeWidth: Math.max(8, r * 0.46),
    });
  } else if (hairStyle === 'classic_bun') {
    backHair.push({
      d: `M ${-r * 0.34} ${-r * 0.95} A ${r * 0.34} ${r * 0.34} 0 1 0 ${r * 0.34} ${-r * 0.95} A ${r * 0.34} ${r * 0.34} 0 1 0 ${-r * 0.34} ${-r * 0.95} Z`,
      fill: pal.hair,
      stroke: pal.ink,
      strokeWidth: 1.6,
    });
    // Ornamental hairpin accent
    backHair.push({
      d: `M ${-r * 0.65} ${-r * 1.15} L ${r * 0.65} ${-r * 0.88}`,
      fill: 'none',
      stroke: pal.accent,
      strokeWidth: 2.2,
    });
  } else if (hairStyle === 'bob_bangs') {
    backHair.push({
      d: `M ${-r * 1.08} ${-r * 0.2} C ${-r * 1.18} ${r * 0.9} ${-r * 0.6} ${r * 1.05} ${r * 0.6} ${r * 1.05} C ${r * 1.18} ${r * 0.9} ${r * 1.08} ${-r * 0.2} ${r * 1.08} ${-r * 0.2} Z`,
      fill: pal.hair,
      stroke: pal.ink,
      strokeWidth: 1.8,
    });
  }

  // Sculpted head contour (slight oval jawline rather than rigid circle)
  const jawY = r * 1.04;
  faceAndHair.push({
    d: `M ${-r * 0.92} ${-r * 0.12} C ${-r * 0.95} ${-r * 1.05} ${r * 0.95} ${-r * 1.05} ${r * 0.92} ${-r * 0.12} C ${r * 0.9} ${r * 0.62} ${r * 0.45} ${jawY} 0 ${jawY} C ${-r * 0.45} ${jawY} ${-r * 0.9} ${r * 0.62} ${-r * 0.92} ${-r * 0.12} Z`,
    fill: isBack && hairStyle !== 'mecha_crest' ? pal.hair : pal.skin,
    stroke: pal.ink,
    strokeWidth: 2,
  });

  if (hairStyle === 'mecha_crest') {
    faceAndHair.push({
      d: `M 0 ${-r} Q ${spring.offsetX * 0.55} ${-r - 13} ${spring.offsetX} ${-r - 24 + spring.offsetY * 0.3}`,
      fill: 'none',
      stroke: pal.ink,
      strokeWidth: 2.4,
    });
    faceAndHair.push({
      d: `M ${spring.offsetX - 4.2} ${-r - 24 + spring.offsetY * 0.3} A 4.2 4.2 0 1 0 ${spring.offsetX + 4.2} ${-r - 24 + spring.offsetY * 0.3} A 4.2 4.2 0 1 0 ${spring.offsetX - 4.2} ${-r - 24 + spring.offsetY * 0.3} Z`,
      fill: pal.accent,
      stroke: pal.ink,
      strokeWidth: 1.4,
    });
    if (!isBack) {
      faceAndHair.push({
        d: `M ${-10 + eyeShift} ${-3} L ${10 + eyeShift} ${-3} L ${9 + eyeShift} ${3.5} L ${-9 + eyeShift} ${3.5} Z`,
        fill: pal.primary,
        stroke: pal.ink,
        strokeWidth: 1.2,
      });
    }
    return { backHair, faceAndHair };
  }

  if (isBack) {
    return { backHair, faceAndHair };
  }

  // Side-swept bangs & hair crown
  if (hairStyle === 'short_layered') {
    faceAndHair.push({
      d: `M ${-r * 0.98} ${-r * 0.08} C ${-r * 1.05} ${-r * 1.15} ${r * 1.05} ${-r * 1.15} ${r * 0.98} ${-r * 0.08} Q ${r * 0.45} ${-r * 0.58} ${r * 0.12} ${-r * 0.25} Q ${-r * 0.18} ${-r * 0.55} ${-r * 0.55} ${-r * 0.22} Z`,
      fill: pal.hair,
      stroke: pal.ink,
      strokeWidth: 1.6,
    });
  } else {
    faceAndHair.push({
      d: `M ${-r * 0.96} ${-r * 0.05} C ${-r * 1.02} ${-r * 1.12} ${r * 1.02} ${-r * 1.12} ${r * 0.96} ${-r * 0.05} Q ${r * 0.35} ${-r * 0.55} 0 ${-r * 0.34} Q ${-r * 0.42} ${-r * 0.55} ${-r * 0.96} ${-r * 0.05} Z`,
      fill: pal.hair,
      stroke: pal.ink,
      strokeWidth: 1.6,
    });
  }

  // Facial features (clean editorial illustration: brows, expressive eyes, subtle mouth)
  if (rig.appearance?.showFaceDetails !== false) {
    const eyeY = r * 0.08;
    const eyeSep = r * 0.32;
    const lx = eyeShift - eyeSep;
    const rx = eyeShift + eyeSep;

    // Brows
    faceAndHair.push({
      d: `M ${(lx - 3.5).toFixed(1)} ${(eyeY - 4.8).toFixed(1)} Q ${lx.toFixed(1)} ${(eyeY - 6.2).toFixed(1)} ${(lx + 3.2).toFixed(1)} ${(eyeY - 4.8).toFixed(1)} M ${(rx - 3.2).toFixed(1)} ${(eyeY - 4.8).toFixed(1)} Q ${rx.toFixed(1)} ${(eyeY - 6.2).toFixed(1)} ${(rx + 3.5).toFixed(1)} ${(eyeY - 4.8).toFixed(1)}`,
      fill: 'none',
      stroke: pal.hair,
      strokeWidth: 1.4,
    });
    // Eyes
    faceAndHair.push({
      d: `M ${(lx - 2).toFixed(1)} ${eyeY.toFixed(1)} A 2 2.4 0 1 0 ${(lx + 2).toFixed(1)} ${eyeY.toFixed(1)} A 2 2.4 0 1 0 ${(lx - 2).toFixed(1)} ${eyeY.toFixed(1)} Z M ${(rx - 2).toFixed(1)} ${eyeY.toFixed(1)} A 2 2.4 0 1 0 ${(rx + 2).toFixed(1)} ${eyeY.toFixed(1)} A 2 2.4 0 1 0 ${(rx - 2).toFixed(1)} ${eyeY.toFixed(1)} Z`,
      fill: pal.ink,
    });
    // Subtle smile / lip line
    faceAndHair.push({
      d: `M ${(eyeShift - 3.2).toFixed(1)} ${(r * 0.48).toFixed(1)} Q ${eyeShift.toFixed(1)} ${(r * 0.58).toFixed(1)} ${(eyeShift + 3.2).toFixed(1)} ${(r * 0.48).toFixed(1)}`,
      fill: 'none',
      stroke: pal.secondary,
      strokeWidth: 1.3,
    });
  }

  return { backHair, faceAndHair };
}
