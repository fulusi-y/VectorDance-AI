import { clamp, rotatePointAround } from './math/geometry';
import type {
  CharacterColorTokens,
  ExpressionLayerConfig,
  ExpressionMood,
  ExpressionState,
  MotionPoseInput,
  Point2D,
} from './types';

export function resolveExpressionState(
  frame: MotionPoseInput,
  config: ExpressionLayerConfig,
  overrideMood?: ExpressionMood
): ExpressionState {
  const rootLift = clamp((0.54 - frame.root.y) * 5.0, 0, 1);
  const armEnergy = clamp(
    (Math.abs(frame.joints.left_shoulder ?? 0) + Math.abs(frame.joints.right_shoulder ?? 0)) / 240,
    0,
    1
  );
  const energy = clamp(rootLift * 0.65 + armEnergy * 0.35, 0, 1);

  let mood: ExpressionMood = overrideMood ?? 'serene';
  if (!overrideMood) {
    const evText = (frame.events ?? []).join(' ');
    if (/跃|跳|高点|burst|leap|jump/i.test(evText) || rootLift > 0.45) {
      mood = 'joy';
    } else if (/蓄力|转|focus|turn|prep/i.test(evText)) {
      mood = 'focused';
    } else if (/起势|柔|收势|tender|flow/i.test(evText)) {
      mood = 'tender';
    } else {
      mood = 'serene';
    }
  }

  const period = Math.max(2.2, config.blinkPeriodSec);
  const phase = frame.t % period;
  const blinkStart = period - 0.19;
  let blink = 0;
  if (phase >= blinkStart) {
    const u = (phase - blinkStart) / 0.19;
    blink = Math.sin(u * Math.PI);
  }

  const browLift = mood === 'joy' ? -0.9 * (0.4 + energy * 0.6) : mood === 'focused' ? 0.5 : 0;
  const blushAlpha = mood === 'joy' ? 0.28 : mood === 'tender' ? 0.22 : 0.14;

  return { mood, blink, energy, browLift, blushAlpha };
}

function mapBakedHeadPt(p: Point2D, cfg: ExpressionLayerConfig): Point2D {
  const rot = rotatePointAround(p, cfg.bakedPivot, cfg.bakedDegCW);
  return { x: rot.x + cfg.bakedTranslateX, y: rot.y };
}

export function drawExpressionOverlay(
  ctx: CanvasRenderingContext2D,
  expression: ExpressionState,
  cfg: ExpressionLayerConfig,
  colors: CharacterColorTokens
): void {
  const lEye = mapBakedHeadPt(cfg.leftEyeCenter, cfg);
  const rEye = mapBakedHeadPt(cfg.rightEyeCenter, cfg);
  const lCheek = mapBakedHeadPt(cfg.leftCheek, cfg);
  const rCheek = mapBakedHeadPt(cfg.rightCheek, cfg);

  if (expression.blushAlpha > 0.02) {
    ctx.save();
    ctx.fillStyle = colors.cheekBlush;
    ctx.globalAlpha = expression.blushAlpha;
    ctx.beginPath();
    ctx.ellipse(lCheek.x, lCheek.y, 7.5, 4.0, 0, 0, Math.PI * 2);
    ctx.ellipse(rCheek.x, rCheek.y, 7.5, 4.0, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (expression.blink > 0.08) {
    ctx.save();
    const lidScaleY = expression.blink;
    for (const eye of [lEye, rEye]) {
      ctx.beginPath();
      ctx.ellipse(
        eye.x,
        eye.y,
        cfg.eyeRx + 1.1,
        cfg.eyeRy * (0.45 + 0.85 * lidScaleY),
        0,
        0,
        Math.PI * 2
      );
      ctx.fillStyle = colors.skin;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(eye.x - cfg.eyeRx * 0.95, eye.y + 0.2);
      ctx.quadraticCurveTo(
        eye.x,
        eye.y + cfg.eyeRy * (expression.mood === 'joy' ? -0.9 : 0.95) * lidScaleY,
        eye.x + cfg.eyeRx * 0.95,
        eye.y + 0.2
      );
      ctx.strokeStyle = colors.inkGarment;
      ctx.lineWidth = 1.65;
      ctx.lineCap = 'round';
      ctx.stroke();
    }
    ctx.restore();
  }
}
