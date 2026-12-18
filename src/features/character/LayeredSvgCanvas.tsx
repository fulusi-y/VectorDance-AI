import { useEffect, useRef, useState } from 'react';
import {
  characterRegistry,
  type ExpressionMood,
  type LoadedLayeredSvgAssets,
} from '@vectordance/character-engine';
import type { MotionFrame } from '../../types/motion';
import type { SpringState } from '../../utils/bezierSpring';

interface LayeredSvgCanvasProps {
  svgUrl: string;
  frame: MotionFrame;
  spring: SpringState;
  isDarkStage: boolean;
  showRigOverlay: boolean;
  characterName: string;
  expressionOverride?: ExpressionMood;
  enableVolume3D?: boolean;
}

/**
 * High-DPI Canvas2D viewport that renders and animates a complete original layered editorial SVG
 * via 2D DQS mesh skinning, independent skirt cloth simulation, spring braids, and ground contact.
 */
export function LayeredSvgCanvas({
  svgUrl,
  frame,
  spring,
  isDarkStage,
  showRigOverlay,
  characterName,
  expressionOverride,
  enableVolume3D = true,
}: LayeredSvgCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [assets, setAssets] = useState<LoadedLayeredSvgAssets | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [size, setSize] = useState({ width: 400, height: 440 });

  useEffect(() => {
    let cancelled = false;
    setLoadError(null);
    characterRegistry
      .loadAssetsByUrl(svgUrl)
      .then((loaded) => {
        if (!cancelled) setAssets(loaded);
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : '无法加载原画 SVG 资产');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [svgUrl]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 1 && rect.height > 1) {
        setSize({ width: Math.round(rect.width), height: Math.round(rect.height) });
      }
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !assets) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2.5, window.devicePixelRatio || 1);
    const backingW = Math.max(2, Math.round(size.width * dpr));
    const backingH = Math.max(2, Math.round(size.height * dpr));
    if (canvas.width !== backingW || canvas.height !== backingH) {
      canvas.width = backingW;
      canvas.height = backingH;
    }

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size.width, size.height);

    // Preserve logical 400 x 440 stage coordinate space centered ("object-contain")
    const scale = Math.min(size.width / 400, size.height / 440);
    const drawW = 400 * scale;
    const drawH = 440 * scale;
    const offsetX = (size.width - drawW) * 0.5;
    const offsetY = (size.height - drawH) * 0.5;

    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    characterRegistry.getRenderer('layered-svg-hybrid').render(ctx, assets, {
      frame,
      spring,
      stageWidth: 400,
      stageHeight: 440,
      isDarkStage,
      showRigOverlay,
      expressionOverride,
      enableVolume3D,
    });

    ctx.restore();
  }, [
    assets,
    frame,
    spring,
    isDarkStage,
    showRigOverlay,
    expressionOverride,
    enableVolume3D,
    size.width,
    size.height,
  ]);

  if (loadError) {
    return (
      <div className="w-full h-full flex items-center justify-center px-6 text-center text-xs text-[var(--vd-danger)]">
        {loadError}
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative w-full h-full">
      <canvas
        ref={canvasRef}
        className="w-full h-full block"
        aria-label={`${characterName} 原画蒙皮动画视口`}
      />
      {!assets && (
        <div
          className={`absolute inset-0 flex items-center justify-center text-xs ${
            isDarkStage ? 'text-white/60' : 'text-[var(--vd-ink-muted)]'
          }`}
        >
          正在解析原画分层与建立蒙皮网格…
        </div>
      )}
    </div>
  );
}
