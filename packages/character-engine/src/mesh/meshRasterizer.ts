import {
  clamp,
  DEG2RAD,
  dist,
  makeBoneTransform,
  skinPointTwoBoneDQS,
  smoothstep,
} from '../math/geometry';
import type { Point2D, RasterLayerRegion } from '../types';

/** Draws a rigid ("堆积木") high-DPI raster layer anchored at a pivot. */
export function drawRigidLayer(
  ctx: CanvasRenderingContext2D,
  layer: RasterLayerRegion,
  restPivot: Point2D,
  targetPivot: Point2D,
  deltaDegCW: number,
  scaleX = 1,
  scaleY = 1
): void {
  ctx.save();
  ctx.translate(targetPivot.x, targetPivot.y);
  ctx.rotate(deltaDegCW * DEG2RAD);
  ctx.scale(scaleX, scaleY);
  ctx.translate(-restPivot.x, -restPivot.y);
  ctx.drawImage(layer.canvas, layer.x, layer.y, layer.w, layer.h);
  ctx.restore();
}

/**
 * Affine-textured triangle rasterizer with 0.7px centroid dilation
 * to close hairline anti-aliasing cracks between adjacent triangles.
 */
export function drawTexturedTriangle(
  ctx: CanvasRenderingContext2D,
  img: HTMLCanvasElement,
  u0: number,
  v0: number,
  u1: number,
  v1: number,
  u2: number,
  v2: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): void {
  const denom = (u1 - u0) * (v2 - v0) - (u2 - u0) * (v1 - v0);
  if (Math.abs(denom) < 1e-4) return;

  const inv = 1 / denom;
  const a = ((x1 - x0) * (v2 - v0) - (x2 - x0) * (v1 - v0)) * inv;
  const b = ((y1 - y0) * (v2 - v0) - (y2 - y0) * (v1 - v0)) * inv;
  const c = ((u1 - u0) * (x2 - x0) - (u2 - u0) * (x1 - x0)) * inv;
  const d = ((u1 - u0) * (y2 - y0) - (u2 - u0) * (y1 - y0)) * inv;
  const e = x0 - a * u0 - c * v0;
  const f = y0 - b * u0 - d * v0;

  const cx = (x0 + x1 + x2) / 3;
  const cy = (y0 + y1 + y2) / 3;
  const expand = 0.7;
  const ex = (px: number, py: number): [number, number] => {
    const dx = px - cx;
    const dy = py - cy;
    const len = Math.hypot(dx, dy) || 1;
    return [px + (dx / len) * expand, py + (dy / len) * expand];
  };
  const [px0, py0] = ex(x0, y0);
  const [px1, py1] = ex(x1, y1);
  const [px2, py2] = ex(x2, y2);

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(px0, py0);
  ctx.lineTo(px1, py1);
  ctx.lineTo(px2, py2);
  ctx.closePath();
  ctx.clip();
  ctx.transform(a, b, c, d, e, f);
  ctx.drawImage(img, 0, 0);
  ctx.restore();
}

export function drawQuadGrid(
  ctx: CanvasRenderingContext2D,
  img: HTMLCanvasElement,
  grid: Point2D[][],
  uvs: Array<Array<[number, number]>>
): void {
  const rows = grid.length - 1;
  const cols = grid[0].length - 1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const p00 = grid[r][c];
      const p10 = grid[r][c + 1];
      const p01 = grid[r + 1][c];
      const p11 = grid[r + 1][c + 1];
      const uv00 = uvs[r][c];
      const uv10 = uvs[r][c + 1];
      const uv01 = uvs[r + 1][c];
      const uv11 = uvs[r + 1][c + 1];
      drawTexturedTriangle(ctx, img, uv00[0], uv00[1], uv10[0], uv10[1], uv11[0], uv11[1], p00.x, p00.y, p10.x, p10.y, p11.x, p11.y);
      drawTexturedTriangle(ctx, img, uv00[0], uv00[1], uv11[0], uv11[1], uv01[0], uv01[1], p00.x, p00.y, p11.x, p11.y, p01.x, p01.y);
    }
  }
}

export function drawTwoBoneSkinnedMesh(
  ctx: CanvasRenderingContext2D,
  layer: RasterLayerRegion,
  restA: Point2D,
  restB: Point2D,
  restC: Point2D,
  targetA: Point2D,
  targetB: Point2D,
  targetC: Point2D,
  rows = 12,
  cols = 2,
  jointBlendHalfRange = 0.14,
  halfMode: 'full' | 'upper' | 'fore' = 'full'
): void {
  const bone1 = makeBoneTransform(restA, restB, targetA, targetB);
  const bone2 = makeBoneTransform(restB, restC, targetB, targetC);
  const uLen = dist(restA, restB);
  const fLen = dist(restB, restC);
  const totalLen = Math.max(1, uLen + fLen);
  const jointT = uLen / totalLen;

  const grid: Point2D[][] = [];
  const uvs: Array<Array<[number, number]>> = [];

  for (let r = 0; r <= rows; r++) {
    const tv = r / rows;
    const sy = layer.y + tv * layer.h;
    const vPx = tv * layer.canvas.height;
    const rowPts: Point2D[] = [];
    const rowUv: Array<[number, number]> = [];
    for (let c = 0; c <= cols; c++) {
      const tu = c / cols;
      const sx = layer.x + tu * layer.w;
      const uPx = tu * layer.canvas.width;

      const seg1Proj = clamp(
        ((sx - restA.x) * (restB.x - restA.x) + (sy - restA.y) * (restB.y - restA.y)) /
          Math.max(1, uLen * uLen),
        0,
        1
      );
      const seg2Proj = clamp(
        ((sx - restB.x) * (restC.x - restB.x) + (sy - restB.y) * (restC.y - restB.y)) /
          Math.max(1, fLen * fLen),
        0,
        1
      );
      const p1 = { x: restA.x + (restB.x - restA.x) * seg1Proj, y: restA.y + (restB.y - restA.y) * seg1Proj };
      const p2 = { x: restB.x + (restC.x - restB.x) * seg2Proj, y: restB.y + (restC.y - restB.y) * seg2Proj };
      const d1 = dist({ x: sx, y: sy }, p1);
      const d2 = dist({ x: sx, y: sy }, p2);
      const boneT = d1 <= d2 ? (seg1Proj * uLen) / totalLen : (uLen + seg2Proj * fLen) / totalLen;

      let wB = smoothstep(jointT - jointBlendHalfRange, jointT + jointBlendHalfRange, boneT);
      if (halfMode === 'upper') {
        wB = Math.min(wB, 0.58);
      } else if (halfMode === 'fore') {
        wB = Math.max(wB, 0.42);
      }
      rowPts.push(skinPointTwoBoneDQS({ x: sx, y: sy }, bone1, bone2, wB));
      rowUv.push([uPx, vPx]);
    }
    grid.push(rowPts);
    uvs.push(rowUv);
  }

  drawQuadGrid(ctx, layer.canvas, grid, uvs);
}
