import { DEG2RAD } from '../math/geometry';
import type { CharacterColorTokens, Point2D } from '../types';

/**
 * High-craft editorial hand gesture renderer matching He Ran's warm skin (#F5DACA),
 * knuckle/palm shading (#CBB5A8), and fine 1.15px editorial ink contour (#4E4641).
 * Invoked for expressive gestures (`orchid`, `point`, `fist`, `relaxed`) while preserving
 * native SVG open hands cleanly.
 */
export function drawEditorialGestureHand(
  ctx: CanvasRenderingContext2D,
  wrist: Point2D,
  forearmDegCW: number,
  gesture: string,
  side: 'vLeft' | 'vRight',
  colors: CharacterColorTokens,
  depthDim = 0
): void {
  const mirrorX = side === 'vLeft' ? -1 : 1;
  // Convert forearm angle (0 = straight down +Y, +deg = viewer right? Wait: polarDownPt uses +sin, +cos)
  // Note: forearm vector from elbow->wrist in screen coords:
  ctx.save();
  ctx.translate(wrist.x, wrist.y);
  ctx.rotate(forearmDegCW * DEG2RAD);
  ctx.scale(mirrorX * 0.94, 0.94);

  if (depthDim > 0.01) {
    ctx.filter = `brightness(${(1 - depthDim * 0.65).toFixed(2)})`;
  }

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const drawFilled = (pathStr: string, strokeWidth = 1.15) => {
    const p = new Path2D(pathStr);
    ctx.fillStyle = colors.skin;
    ctx.fill(p);
    ctx.strokeStyle = colors.inkSkin;
    ctx.lineWidth = strokeWidth;
    ctx.stroke(p);
  };

  if (gesture === 'orchid') {
    // Graceful classical 兰花指 (pinched thumb-middle ring + arched index & pinky)
    drawFilled(
      'M -4.4 -3.0 L -4.6 1.5 C -5.5 6.8 -4.0 12.2 -1.2 15.8 C 0.6 17.5 3.4 16.6 4.4 14.0 C 5.8 10.2 6.0 4.6 4.8 1.2 L 4.4 -3.0 Z'
    );
    // Arched index finger
    drawFilled(
      'M 3.2 4.5 C 7.4 6.5 11.4 11.2 12.8 17.2 C 13.1 18.6 11.8 19.2 10.8 18.0 C 9.2 14.4 6.6 10.8 3.8 8.8 Z'
    );
    // Arched pinky finger
    drawFilled(
      'M -3.5 7.5 C -6.8 11.2 -9.4 15.4 -9.8 19.2 C -9.9 20.6 -8.4 20.9 -7.7 19.5 C -6.5 16.4 -4.5 13.2 -2.4 10.6 Z'
    );
    // Pinched thumb + middle/ring finger circle
    drawFilled(
      'M 4.4 1.8 C 6.8 5.2 6.6 11.2 3.2 14.8 C 1.4 16.6 -1.0 15.8 -0.6 13.4 C 0.8 11.8 2.6 10.2 2.4 7.6 Z'
    );
    // Subtle palm shadow crease
    ctx.beginPath();
    ctx.moveTo(0.8, 7.2);
    ctx.quadraticCurveTo(2.4, 11.5, 1.0, 14.0);
    ctx.strokeStyle = colors.skinShadow;
    ctx.lineWidth = 0.85;
    ctx.stroke();
  } else if (gesture === 'point') {
    // Graceful curled palm + extended sculpted index finger
    drawFilled(
      'M -4.6 -3.0 L -4.8 2.0 C -5.6 7.5 -4.2 12.8 0 13.6 C 4.2 13.8 6.2 8.8 5.2 2.2 L 4.6 -3.0 Z'
    );
    // Extended index finger
    drawFilled(
      'M 1.4 10.5 L 2.2 28.5 C 2.4 30.2 4.6 30.2 4.8 28.4 L 4.8 9.8 Z'
    );
    // Tucked thumb
    drawFilled(
      'M 4.4 1.6 C 7.6 3.8 7.8 8.8 4.4 10.6 C 2.6 11.2 1.8 9.4 3.2 7.8 Z'
    );
    // Knuckle shadow lines
    ctx.beginPath();
    ctx.moveTo(-3.2, 11.0);
    ctx.quadraticCurveTo(-1.0, 11.8, 1.0, 11.2);
    ctx.strokeStyle = colors.inkSkin;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 0.8;
    ctx.stroke();
  } else if (gesture === 'fist') {
    // Compact expressive dancer fist
    drawFilled(
      'M -4.8 -3.0 L -5.2 2.5 C -6.0 7.6 -4.5 12.8 0.2 13.2 C 5.0 13.2 6.4 8.0 5.4 2.5 L 4.8 -3.0 Z'
    );
    drawFilled(
      'M 4.4 1.6 C 7.4 3.6 7.4 8.6 3.4 9.8 C 1.4 10.2 1.2 8.0 3.0 6.8 Z'
    );
    ctx.beginPath();
    ctx.moveTo(-3.8, 7.6);
    ctx.quadraticCurveTo(0, 8.8, 3.6, 7.8);
    ctx.moveTo(-1.4, 7.8);
    ctx.lineTo(-1.4, 12.2);
    ctx.moveTo(1.6, 7.8);
    ctx.lineTo(1.6, 12.2);
    ctx.strokeStyle = colors.inkSkin;
    ctx.globalAlpha = 0.42;
    ctx.lineWidth = 0.85;
    ctx.stroke();
  } else {
    // 'relaxed': soft slightly curved editorial dancer palm
    drawFilled(
      'M -4.8 -3.0 L -4.8 1.5 C -5.4 6.8 -4.4 13.5 -2.6 22.8 C -2.2 24.4 -0.6 24.2 -0.2 22.5 L 0.2 16.5 L 1.4 24.2 C 1.8 25.8 3.4 25.6 3.8 23.8 L 4.2 15.8 L 5.6 21.8 C 6.2 23.2 7.6 22.6 7.4 21.0 C 7.2 16.0 6.4 10.5 6.8 6.4 C 8.8 7.8 10.8 9.2 11.8 8.6 C 12.8 7.8 12.0 5.8 9.8 3.4 C 7.8 1.4 5.8 0.2 4.8 -1.2 L 4.8 -3.0 Z'
    );
    ctx.beginPath();
    ctx.moveTo(2.0, 6.2);
    ctx.quadraticCurveTo(0.2, 11.0, -1.6, 14.2);
    ctx.strokeStyle = colors.skinShadow;
    ctx.lineWidth = 0.9;
    ctx.stroke();
  }

  ctx.restore();
}
