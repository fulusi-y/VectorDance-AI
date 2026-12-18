import { Download, FileCode, Film, X } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../../components/Button';
import { SegmentedControl } from '../../components/SegmentedControl';
import { exportCharacterDanceVideo } from '../../lib/videoExporter';
import type { CharacterRigSpec } from '../../types/character';
import type { MotionData, MotionFrame } from '../../types/motion';
import type { BackendCapabilities } from '../../types/pipeline';
import { downloadTextFile } from '../../utils/formatters';

interface RenderExportDialogProps {
  open: boolean;
  onClose: () => void;
  rig: CharacterRigSpec;
  frames: MotionFrame[];
  motionData: MotionData | null;
  duration: number;
  backendHealth: BackendCapabilities | null;
  svgElement: SVGSVGElement | null;
}

export function RenderExportDialog({
  open,
  onClose,
  rig,
  frames,
  motionData,
  duration,
  backendHealth,
  svgElement,
}: RenderExportDialogProps) {
  const [format, setFormat] = useState<'mp4' | 'webm'>('mp4');
  const [fps, setFps] = useState<'24' | '30' | '60'>('30');
  const [transparent, setTransparent] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  if (!open) return null;

  const handleExportVideo = async () => {
    setProgress(2);
    setStatusNote(null);
    try {
      const effectiveFormat = transparent ? 'webm' : format;
      const result = await exportCharacterDanceVideo({
        frames,
        duration,
        rig,
        fps: Number(fps),
        format: effectiveFormat,
        transparent,
        onProgress: setProgress,
      });
      setStatusNote(
        result.usedFfmpeg
          ? `已通过 Python FFmpeg 编码导出 ${result.filename}`
          : `已导出矢量渲染视频 ${result.filename}`
      );
    } catch (err) {
      setStatusNote(err instanceof Error ? err.message : '视频导出失败');
    } finally {
      setProgress(null);
    }
  };

  const handleExportSvgFrame = () => {
    if (!svgElement) return;
    const serializer = new XMLSerializer();
    const source = serializer.serializeToString(svgElement);
    downloadTextFile(`vectordance_${rig.id}_frame.svg`, source, 'image/svg+xml');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4"
    >
      <div className="w-full max-w-lg rounded-2xl bg-[var(--vd-surface)] border border-[var(--vd-border)] shadow-[var(--vd-shadow-lg)] overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--vd-border)] flex items-center justify-between gap-4">
          <h2 id="export-dialog-title" className="text-base font-semibold text-[var(--vd-ink)]">
            渲染与资产导出
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭导出窗口"
            className="p-1.5 rounded-md text-[var(--vd-ink-muted)] hover:text-[var(--vd-ink)] hover:bg-[var(--vd-surface-muted)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 text-sm">
          <div className="flex items-center justify-between gap-4">
            <span className="text-xs font-medium text-[var(--vd-ink)]">输出视频格式</span>
            <SegmentedControl
              ariaLabel="输出视频格式"
              value={transparent ? 'webm' : format}
              onChange={(v) => setFormat(v)}
              options={[
                { value: 'mp4', label: 'MP4 (H.264)' },
                { value: 'webm', label: 'WebM (VP9)' },
              ]}
            />
          </div>

          <div className="flex items-center justify-between gap-4">
            <span className="text-xs font-medium text-[var(--vd-ink)]">目标重采样帧率</span>
            <SegmentedControl
              ariaLabel="目标导出帧率"
              value={fps}
              onChange={setFps}
              options={[
                { value: '24', label: '24 FPS' },
                { value: '30', label: '30 FPS' },
                { value: '60', label: '60 FPS' },
              ]}
            />
          </div>

          <label className="flex items-center justify-between gap-3 text-xs cursor-pointer">
            <span className="font-medium text-[var(--vd-ink)]">
              导出透明 Alpha 通道背景（自动使用 WebM）
            </span>
            <input
              type="checkbox"
              checked={transparent}
              onChange={(e) => setTransparent(e.target.checked)}
              className="w-4 h-4 accent-[var(--vd-accent)] cursor-pointer"
            />
          </label>

          <p className="text-xs text-[var(--vd-ink-muted)]">
            编码通道：浏览器离线矢量光栅化 +{' '}
            {backendHealth?.renderer.ffmpeg_available
              ? 'Python FFmpeg 后端封装可用'
              : 'WebM 直出'}
          </p>

          {progress !== null && (
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-mono-tabular text-[var(--vd-ink-muted)]">
                <span>正在按时间戳插值渲染并编码…</span>
                <span>{progress}%</span>
              </div>
              <div className="h-1.5 rounded-full bg-[var(--vd-surface-muted)] overflow-hidden">
                <div
                  className="h-full bg-[var(--vd-accent)] transition-all duration-150"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {statusNote && (
            <p className="text-xs text-[var(--vd-success)] font-medium">{statusNote}</p>
          )}

          <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--vd-border)]">
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={!motionData}
                onClick={() => {
                  if (!motionData) return;
                  downloadTextFile(
                    `vectordance_motion_${Date.now()}.json`,
                    JSON.stringify(motionData, null, 2)
                  );
                }}
              >
                <FileCode className="w-3.5 h-3.5" />
                <span>Motion JSON</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={!svgElement}
                onClick={handleExportSvgFrame}
              >
                <Download className="w-3.5 h-3.5" />
                <span>当前帧 SVG</span>
              </Button>
            </div>

            <Button
              variant="primary"
              size="md"
              onClick={handleExportVideo}
              disabled={progress !== null}
            >
              <Film className="w-4 h-4" />
              <span>{progress !== null ? '导出中…' : '渲染并导出视频'}</span>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
