import type { CharacterRigSpec, SvgSlotPathPrimitive } from '../../types/character';
import type { SpringState } from '../bezierSpring';

/**
 * Generates expressive illustrated head + hair + directional face primitives in local coordinates
 * centered on (0, 0) (which maps to headCenter rotated by headDeg).
 */
export function buildHeadPrimitives(
  rig: CharacterRigSpec,
  facing: string,
  spring: SpringState
): {
  backHair: SvgSlotPathPrimitive[];
  faceAndHair: SvgSlotPathPrimitive[];
  frontHair: SvgSlotPathPrimitive[];
} {
  const r = rig.proportions.headRadius;
  const pal = rig.palette;
  const hairStyle = rig.appearance?.hairStyle ?? 'high_ponytail';
  const isBack = facing === 'back';
  const eyeShift = facing === 'right' ? r * 0.22 : facing === 'left' ? -r * 0.22 : 0;

  const backHair: SvgSlotPathPrimitive[] = [];
  const faceAndHair: SvgSlotPathPrimitive[] = [];
  const frontHair: SvgSlotPathPrimitive[] = [];

  if (hairStyle === 'high_ponytail' && rig.spring.enabled) {
    const tailBaseX = isBack ? 0 : -r * 0.42;
    const tailBaseY = isBack ? r * 0.15 : -r * 0.42;
    backHair.push({
      d: `M ${tailBaseX} ${tailBaseY} Q ${tailBaseX - 18 + spring.offsetX * 0.85} ${tailBaseY + 18 + spring.offsetY * 0.5} ${tailBaseX - 13 + spring.offsetX * 1.25} ${tailBaseY + 50 + spring.offsetY}`,
      fill: 'none',
      stroke: pal.hair,
      strokeWidth: Math.max(8, r * 0.44),
    });
    backHair.push({
      d: `M ${(tailBaseX - 1).toFixed(1)} ${(tailBaseY + 4).toFixed(1)} Q ${(tailBaseX - 16 + spring.offsetX * 0.85).toFixed(1)} ${(tailBaseY + 18 + spring.offsetY * 0.5).toFixed(1)} ${(tailBaseX - 12 + spring.offsetX * 1.15).toFixed(1)} ${(tailBaseY + 38 + spring.offsetY * 0.8).toFixed(1)}`,
      fill: 'none',
      stroke: '#5C545A',
      strokeWidth: 2.1,
      opacity: 0.55,
    });
    backHair.push({
      d: `M ${(tailBaseX - 4.2).toFixed(1)} ${(tailBaseY - 1.5).toFixed(1)} L ${(tailBaseX + 3.2).toFixed(1)} ${(tailBaseY + 2.8).toFixed(1)}`,
      fill: 'none',
      stroke: pal.accent,
      strokeWidth: 3.4,
    });
  } else if (hairStyle === 'classic_bun') {
    backHair.push({
      d: `M ${-r * 0.36} ${-r * 0.96} A ${r * 0.36} ${r * 0.34} 0 1 0 ${r * 0.36} ${-r * 0.96} A ${r * 0.36} ${r * 0.34} 0 1 0 ${-r * 0.36} ${-r * 0.96} Z`,
      fill: pal.hair,
      stroke: pal.ink,
      strokeWidth: 1.4,
    });
    const pinTipX = r * 0.78;
    const pinTipY = -r * 0.86;
    const swayX = rig.spring.enabled ? Math.max(-10, Math.min(10, spring.offsetX * 0.35)) : 0;
    backHair.push({
      d: `M ${-r * 0.68} ${-r * 1.18} L ${pinTipX} ${pinTipY}`,
      fill: 'none',
      stroke: pal.accent,
      strokeWidth: 2.2,
    });
    backHair.push({
      d: `M ${(pinTipX - 3).toFixed(1)} ${pinTipY.toFixed(1)} A 3 3 0 1 0 ${(pinTipX + 3).toFixed(1)} ${pinTipY.toFixed(1)} A 3 3 0 1 0 ${(pinTipX - 3).toFixed(1)} ${pinTipY.toFixed(1)} Z`,
      fill: '#85B3A0',
      stroke: pal.accent,
      strokeWidth: 1.1,
    });
    backHair.push({
      d: `M ${pinTipX.toFixed(1)} ${(pinTipY + 3).toFixed(1)} Q ${(pinTipX + swayX * 0.5).toFixed(1)} ${(pinTipY + 9).toFixed(1)} ${(pinTipX + swayX).toFixed(1)} ${(pinTipY + 15).toFixed(1)}`,
      fill: 'none',
      stroke: pal.accent,
      strokeWidth: 1.15,
    });
    backHair.push({
      d: `M ${(pinTipX + swayX - 1.8).toFixed(1)} ${(pinTipY + 16.5).toFixed(1)} A 1.8 2.4 0 1 0 ${(pinTipX + swayX + 1.8).toFixed(1)} ${(pinTipY + 16.5).toFixed(1)} A 1.8 2.4 0 1 0 ${(pinTipX + swayX - 1.8).toFixed(1)} ${(pinTipY + 16.5).toFixed(1)} Z`,
      fill: '#FAF6F0',
      stroke: pal.accent,
      strokeWidth: 0.9,
    });
  } else if (hairStyle === 'bob_bangs') {
    backHair.push({
      d: `M ${-r * 1.08} ${-r * 0.2} C ${-r * 1.18} ${r * 0.9} ${-r * 0.6} ${r * 1.05} ${r * 0.6} ${r * 1.05} C ${r * 1.18} ${r * 0.9} ${r * 1.08} ${-r * 0.2} ${r * 1.08} ${-r * 0.2} Z`,
      fill: pal.hair,
      stroke: pal.ink,
      strokeWidth: 1.8,
    });
  } else if (hairStyle === 'twin_braids') {
    backHair.push({
      d: `M ${-r * 0.85} ${r * 0.15} C ${-r * 1.02} ${r * 0.68} ${-r * 0.9} ${r * 1.1} ${-r * 0.65} ${r * 1.25} L ${-r * 0.45} ${r * 0.72} Z M ${r * 0.85} ${r * 0.15} C ${r * 1.02} ${r * 0.68} ${r * 0.9} ${r * 1.1} ${r * 0.65} ${r * 1.25} L ${r * 0.45} ${r * 0.72} Z`,
      fill: pal.hair,
      stroke: pal.ink,
      strokeWidth: 1.3,
    });
    const sx = rig.spring.enabled ? Math.max(-14, Math.min(14, spring.offsetX * 0.42)) : 0;
    const sy = rig.spring.enabled ? Math.max(-6, Math.min(10, spring.offsetY * 0.22)) : 0;
    [-1, 1].forEach((side) => {
      const rx = side * r * 0.72;
      const ry = r * 0.48;
      const midX = rx + sx * 0.45;
      const midY = ry + r * 1.65 + sy * 0.4;
      const tieX = rx + sx * 0.9;
      const tieY = ry + r * 2.55 + sy * 0.8;
      const tipX = tieX + sx * 0.25;
      const tipY = tieY + r * 0.62;
      frontHair.push({
        d: `M ${rx.toFixed(1)} ${ry.toFixed(1)} C ${(rx + side * 4.5).toFixed(1)} ${(ry + r * 0.6).toFixed(1)} ${(midX - side * 4).toFixed(1)} ${(midY - r * 0.35).toFixed(1)} ${tieX.toFixed(1)} ${tieY.toFixed(1)}`,
        fill: 'none',
        stroke: pal.ink,
        strokeWidth: 7.4,
      });
      frontHair.push({
        d: `M ${rx.toFixed(1)} ${ry.toFixed(1)} C ${(rx + side * 4.5).toFixed(1)} ${(ry + r * 0.6).toFixed(1)} ${(midX - side * 4).toFixed(1)} ${(midY - r * 0.35).toFixed(1)} ${tieX.toFixed(1)} ${tieY.toFixed(1)}`,
        fill: 'none',
        stroke: pal.hair,
        strokeWidth: 5.2,
      });
      frontHair.push({
        d: `M ${(tieX - 3.6).toFixed(1)} ${tieY.toFixed(1)} L ${(tieX + 3.6).toFixed(1)} ${tieY.toFixed(1)}`,
        fill: 'none',
        stroke: '#C84B31',
        strokeWidth: 2.8,
      });
      frontHair.push({
        d: `M ${(tieX - 2.3).toFixed(1)} ${(tieY + 1.2).toFixed(1)} Q ${tipX.toFixed(1)} ${tipY.toFixed(1)} ${(tieX + 2.3).toFixed(1)} ${(tieY + 1.2).toFixed(1)} Z`,
        fill: pal.hair,
        stroke: pal.ink,
        strokeWidth: 1.1,
      });
    });
  }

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
    return { backHair, faceAndHair, frontHair };
  }

  if (isBack) {
    return { backHair, faceAndHair, frontHair: [] };
  }

  if (hairStyle === 'short_layered') {
    faceAndHair.push({
      d: `M ${-r * 0.98} ${-r * 0.08} C ${-r * 1.05} ${-r * 1.15} ${r * 1.05} ${-r * 1.15} ${r * 0.98} ${-r * 0.08} Q ${r * 0.45} ${-r * 0.58} ${r * 0.12} ${-r * 0.25} Q ${-r * 0.18} ${-r * 0.55} ${-r * 0.55} ${-r * 0.22} Z`,
      fill: pal.hair,
      stroke: pal.ink,
      strokeWidth: 1.6,
    });
  } else if (hairStyle === 'twin_braids') {
    faceAndHair.push({
      d: `M ${-r * 0.98} ${-r * 0.02} C ${-r * 1.06} ${-r * 1.18} ${r * 1.06} ${-r * 1.18} ${r * 0.98} ${-r * 0.02} C ${r * 0.72} ${-r * 0.45} ${r * 0.36} ${-r * 0.62} 0 ${-r * 0.68} C ${-r * 0.36} ${-r * 0.62} ${-r * 0.72} ${-r * 0.45} ${-r * 0.98} ${-r * 0.02} Z`,
      fill: pal.hair,
      stroke: pal.ink,
      strokeWidth: 1.5,
    });
    faceAndHair.push({
      d: `M 0 ${-r * 1.06} L 0 ${-r * 0.68}`,
      fill: 'none',
      stroke: pal.ink,
      strokeWidth: 1.1,
    });
  } else {
    faceAndHair.push({
      d: `M ${-r * 0.96} ${-r * 0.05} C ${-r * 1.02} ${-r * 1.12} ${r * 1.02} ${-r * 1.12} ${r * 0.96} ${-r * 0.05} Q ${r * 0.35} ${-r * 0.55} 0 ${-r * 0.34} Q ${-r * 0.42} ${-r * 0.55} ${-r * 0.96} ${-r * 0.05} Z`,
      fill: pal.hair,
      stroke: pal.ink,
      strokeWidth: 1.6,
    });
  }

  if (rig.appearance?.showFaceDetails !== false) {
    const eyeY = r * 0.08;
    const eyeSep = r * 0.33;
    const lx = eyeShift - eyeSep;
    const rx = eyeShift + eyeSep;

    faceAndHair.push({
      d: `M ${(lx - 4.2).toFixed(1)} ${(eyeY + 5.8).toFixed(1)} A 3.8 2.1 0 1 0 ${(lx + 3.4).toFixed(1)} ${(eyeY + 5.8).toFixed(1)} A 3.8 2.1 0 1 0 ${(lx - 4.2).toFixed(1)} ${(eyeY + 5.8).toFixed(1)} Z M ${(rx - 3.4).toFixed(1)} ${(eyeY + 5.8).toFixed(1)} A 3.8 2.1 0 1 0 ${(rx + 4.2).toFixed(1)} ${(eyeY + 5.8).toFixed(1)} A 3.8 2.1 0 1 0 ${(rx - 3.4).toFixed(1)} ${(eyeY + 5.8).toFixed(1)} Z`,
      fill: '#E79A8F',
      opacity: 0.28,
    });
    faceAndHair.push({
      d: `M ${(lx - 3.6).toFixed(1)} ${(eyeY - 4.9).toFixed(1)} Q ${lx.toFixed(1)} ${(eyeY - 6.3).toFixed(1)} ${(lx + 3.2).toFixed(1)} ${(eyeY - 5.0).toFixed(1)} M ${(rx - 3.2).toFixed(1)} ${(eyeY - 5.0).toFixed(1)} Q ${rx.toFixed(1)} ${(eyeY - 6.3).toFixed(1)} ${(rx + 3.6).toFixed(1)} ${(eyeY - 4.9).toFixed(1)}`,
      fill: 'none',
      stroke: pal.hair,
      strokeWidth: 1.25,
    });
    faceAndHair.push({
      d: `M ${(lx - 3.1).toFixed(1)} ${(eyeY - 0.6).toFixed(1)} Q ${lx.toFixed(1)} ${(eyeY - 2.6).toFixed(1)} ${(lx + 2.9).toFixed(1)} ${(eyeY - 0.4).toFixed(1)} M ${(rx - 2.9).toFixed(1)} ${(eyeY - 0.4).toFixed(1)} Q ${rx.toFixed(1)} ${(eyeY - 2.6).toFixed(1)} ${(rx + 3.1).toFixed(1)} ${(eyeY - 0.6).toFixed(1)}`,
      fill: 'none',
      stroke: pal.ink,
      strokeWidth: 1.3,
    });
    faceAndHair.push({
      d: `M ${(lx - 1.75).toFixed(1)} ${(eyeY + 0.3).toFixed(1)} A 1.75 2.0 0 1 0 ${(lx + 1.75).toFixed(1)} ${(eyeY + 0.3).toFixed(1)} A 1.75 2.0 0 1 0 ${(lx - 1.75).toFixed(1)} ${(eyeY + 0.3).toFixed(1)} Z M ${(rx - 1.75).toFixed(1)} ${(eyeY + 0.3).toFixed(1)} A 1.75 2.0 0 1 0 ${(rx + 1.75).toFixed(1)} ${(eyeY + 0.3).toFixed(1)} A 1.75 2.0 0 1 0 ${(rx - 1.75).toFixed(1)} ${(eyeY + 0.3).toFixed(1)} Z`,
      fill: pal.ink,
    });
    faceAndHair.push({
      d: `M ${(lx + 0.4).toFixed(1)} ${(eyeY - 0.4).toFixed(1)} A 0.65 0.65 0 1 0 ${(lx + 1.7).toFixed(1)} ${(eyeY - 0.4).toFixed(1)} A 0.65 0.65 0 1 0 ${(lx + 0.4).toFixed(1)} ${(eyeY - 0.4).toFixed(1)} Z M ${(rx + 0.4).toFixed(1)} ${(eyeY - 0.4).toFixed(1)} A 0.65 0.65 0 1 0 ${(rx + 1.7).toFixed(1)} ${(eyeY - 0.4).toFixed(1)} A 0.65 0.65 0 1 0 ${(rx + 0.4).toFixed(1)} ${(eyeY - 0.4).toFixed(1)} Z`,
      fill: '#FFFFFF',
      opacity: 0.9,
    });
    faceAndHair.push({
      d: `M ${(eyeShift - 0.9).toFixed(1)} ${(r * 0.31).toFixed(1)} Q ${eyeShift.toFixed(1)} ${(r * 0.36).toFixed(1)} ${(eyeShift + 0.9).toFixed(1)} ${(r * 0.31).toFixed(1)}`,
      fill: 'none',
      stroke: pal.ink,
      strokeWidth: 0.9,
      opacity: 0.42,
    });
    faceAndHair.push({
      d: `M ${(eyeShift - 3.3).toFixed(1)} ${(r * 0.5).toFixed(1)} Q ${eyeShift.toFixed(1)} ${(r * 0.61).toFixed(1)} ${(eyeShift + 3.3).toFixed(1)} ${(r * 0.5).toFixed(1)}`,
      fill: 'none',
      stroke: '#BC5D5E',
      strokeWidth: 1.45,
    });

    const earY = r * 0.24;
    if (hairStyle === 'classic_bun') {
      [-1, 1].forEach((side) => {
        const ex = side * r * 0.94;
        faceAndHair.push({
          d: `M ${ex.toFixed(1)} ${(earY - 1).toFixed(1)} L ${ex.toFixed(1)} ${(earY + 5.5).toFixed(1)}`,
          fill: 'none',
          stroke: pal.accent,
          strokeWidth: 1.0,
        });
        faceAndHair.push({
          d: `M ${(ex - 2.1).toFixed(1)} ${(earY + 7.2).toFixed(1)} A 2.1 2.4 0 1 0 ${(ex + 2.1).toFixed(1)} ${(earY + 7.2).toFixed(1)} A 2.1 2.4 0 1 0 ${(ex - 2.1).toFixed(1)} ${(earY + 7.2).toFixed(1)} Z`,
          fill: '#FAF6F0',
          stroke: pal.accent,
          strokeWidth: 0.85,
        });
      });
    } else if (hairStyle === 'high_ponytail') {
      [-1, 1].forEach((side) => {
        const ex = side * r * 0.92;
        faceAndHair.push({
          d: `M ${(ex - 1.9).toFixed(1)} ${earY.toFixed(1)} A 1.9 1.9 0 1 0 ${(ex + 1.9).toFixed(1)} ${earY.toFixed(1)} A 1.9 1.9 0 1 0 ${(ex - 1.9).toFixed(1)} ${earY.toFixed(1)} Z`,
          fill: '#FAF6F0',
          stroke: pal.accent,
          strokeWidth: 0.95,
        });
      });
    }
  }

  return { backHair, faceAndHair, frontHair };
}
