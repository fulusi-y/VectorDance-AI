import type { LayeredSolvePose, Point2D } from '../types';

export function drawSkeletonDebugOverlay(
  ctx: CanvasRenderingContext2D,
  pose: LayeredSolvePose
): void {
  const bones: Array<[Point2D, Point2D]> = [
    [pose.hipCenter, pose.shoulderCenter],
    [pose.shoulderCenter, pose.neckPivot],
    [pose.vLeftShoulder, pose.vLeftElbow],
    [pose.vLeftElbow, pose.vLeftWrist],
    [pose.vRightShoulder, pose.vRightElbow],
    [pose.vRightElbow, pose.vRightWrist],
    [pose.vLeftHip, pose.vLeftKnee],
    [pose.vLeftKnee, pose.vLeftAnkle],
    [pose.vRightHip, pose.vRightKnee],
    [pose.vRightKnee, pose.vRightAnkle],
  ];

  ctx.strokeStyle = 'rgba(29, 78, 216, 0.85)';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  for (const [a, b] of bones) {
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }

  const joints: Point2D[] = [
    pose.hipCenter,
    pose.shoulderCenter,
    pose.neckPivot,
    pose.vLeftShoulder,
    pose.vLeftElbow,
    pose.vLeftWrist,
    pose.vRightShoulder,
    pose.vRightElbow,
    pose.vRightWrist,
    pose.vLeftHip,
    pose.vLeftKnee,
    pose.vLeftAnkle,
    pose.vRightHip,
    pose.vRightKnee,
    pose.vRightAnkle,
  ];
  for (const pt of joints) {
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#1D4ED8';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}
