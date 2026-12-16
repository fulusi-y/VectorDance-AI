import { FileJson, Film, Upload } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '../../components/Button';
import { Tooltip } from '../../components/Tooltip';
import { CHARACTER_RIGS } from '../../data/characters';
import { SAMPLE_DANCE_CLIPS } from '../../data/sampleDances';
import type { MotionFrame, RawPoseFrame } from '../../types/motion';
import type {
  AppPage,
  MotionLabTab,
  PipelineSourceType,
  VideoViewportMode,
} from '../../types/pipeline';
import type { VlmDanceAnalysis } from '../../types/vlm';
import { formatTimecode } from '../../utils/formatters';
import { sampleMotionFrameAtTime } from '../../utils/interpolation';
import { solveCharacterKinematics } from '../../utils/kinematics';

interface VideoStagePanelProps {
  selectedClipId: string;
  sourceType: PipelineSourceType;
  activeVideoSrc: string | null;
  videoAspectRatio: number;
  videoViewMode: VideoViewportMode;
  customTitle: string | null;
  rawFrames: RawPoseFrame[];
  motionFrames: MotionFrame[];
  currentTime: number;
  isPlaying: boolean;
  uploadProgress: number | null;
  isAnalyzingVlm: boolean;
  vlmAnalysis: VlmDanceAnalysis;
  onChangeVideoViewMode: (mode: VideoViewportMode) => void;
  onSelectClip: (clipId: string) => void;
  onUploadVideo: (file: File) => void;
  onImportMotionJson: (file: File) => void;
  onNavigate: (page: AppPage, tab?: MotionLabTab) => void;
}

const BONE_PAIRS: Array<[string, string]> = [
  ['left_shoulder', 'right_shoulder'],
  ['left_shoulder', 'left_hip'],
  ['right_shoulder', 'right_hip'],
  ['left_hip', 'right_hip'],
  ['left_shoulder', 'left_elbow'],
  ['left_elbow', 'left_wrist'],
  ['left_wrist', 'left_index'],
  ['left_wrist', 'left_pinky'],
  ['right_shoulder', 'right_elbow'],
  ['right_elbow', 'right_wrist'],
  ['right_wrist', 'right_index'],
  ['right_wrist', 'right_pinky'],
  ['left_hip', 'left_knee'],
  ['left_knee', 'left_ankle'],
  ['left_ankle', 'left_heel'],
  ['left_heel', 'left_foot_index'],
  ['left_ankle', 'left_foot_index'],
  ['right_hip', 'right_knee'],
  ['right_knee', 'right_ankle'],
  ['right_ankle', 'right_heel'],
  ['right_heel', 'right_foot_index'],
  ['right_ankle', 'right_foot_index'],
];

export function VideoStagePanel({
  selectedClipId,
  sourceType,
  activeVideoSrc,
  videoAspectRatio,
  videoViewMode,
  customTitle,
  rawFrames,
  motionFrames,
  currentTime,
  isPlaying,
  uploadProgress,
  isAnalyzingVlm,
  vlmAnalysis,
  onChangeVideoViewMode,
  onSelectClip,
  onUploadVideo,
  onImportMotionJson,
  onNavigate,
}: VideoStagePanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);
  const viewportContainerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const lastSeekMsRef = useRef<number>(0);
  const [dragActive, setDragActive] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [containerSize, setContainerSize] = useState({ width: 0, height: 0 });

  const hasRawPose = rawFrames.length > 0;
  const hasRealVideo = Boolean(activeVideoSrc);

  // Effective viewport display mode respecting available media
  const resolvedMode: VideoViewportMode = !hasRealVideo
    ? 'skeleton'
    : videoViewMode === 'overlay' && !hasRawPose
    ? 'video'
    : videoViewMode;

  useEffect(() => {
    setVideoReady(false);
  }, [activeVideoSrc]);

  useEffect(() => {
    const el = viewportContainerRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      setContainerSize({
        width: Math.max(0, Math.floor(rect.width - 16)),
        height: Math.max(0, Math.floor(rect.height - 16)),
      });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid || !activeVideoSrc) return;
    const now = performance.now();

    if (isPlaying) {
      if (vid.paused && vid.readyState >= 2) {
        vid.play().catch(() => {});
      }
      if (
        vid.readyState >= 2 &&
        !vid.seeking &&
        Math.abs(vid.currentTime - currentTime) > 0.55 &&
        now - lastSeekMsRef.current > 450
      ) {
        lastSeekMsRef.current = now;
        vid.currentTime = currentTime;
      }
    } else {
      if (!vid.paused) {
        vid.pause();
      }
      if (
        vid.readyState >= 2 &&
        !vid.seeking &&
        Math.abs(vid.currentTime - currentTime) > 0.05 &&
        now - lastSeekMsRef.current > 60
      ) {
        lastSeekMsRef.current = now;
        vid.currentTime = currentTime;
      }
    }
  }, [currentTime, isPlaying, activeVideoSrc, resolvedMode]);

  const currentRawFrame = useMemo(() => {
    if (!rawFrames.length) return null;
    let best = rawFrames[0];
    let minDiff = Math.abs(best.t - currentTime);
    for (let i = 1; i < rawFrames.length; i += 1) {
      const diff = Math.abs(rawFrames[i].t - currentTime);
      if (diff < minDiff) {
        minDiff = diff;
        best = rawFrames[i];
      }
    }
    return best;
  }, [rawFrames, currentTime]);

  const canonicalStickPose = useMemo(() => {
    if (sourceType !== 'imported_json' || !motionFrames.length) return null;
    const f = sampleMotionFrameAtTime(motionFrames, currentTime);
    if (!f) return null;
    return solveCharacterKinematics(f, CHARACTER_RIGS[0], 400, 440);
  }, [sourceType, motionFrames, currentTime]);

  const activePhase = useMemo(() => {
    return vlmAnalysis.phases.find(
      (p) => currentTime >= p.start && currentTime <= p.end
    );
  }, [vlmAnalysis.phases, currentTime]);

  const kp = currentRawFrame?.keypoints;
  const effectiveRatio = activeVideoSrc ? Math.max(0.35, Math.min(2.2, videoAspectRatio)) : 400 / 440;
  const svgH = 440;
  const svgW = Math.round(svgH * effectiveRatio);

  const stageBox = useMemo(() => {
    const availW = containerSize.width > 40 ? containerSize.width : 340;
    const availH = containerSize.height > 40 ? containerSize.height : 340;
    let boxW = availW;
    let boxH = boxW / effectiveRatio;
    if (boxH > availH) {
      boxH = availH;
      boxW = boxH * effectiveRatio;
    }
    return {
      width: Math.max(120, Math.round(boxW)),
      height: Math.max(120, Math.round(boxH)),
    };
  }, [containerSize, effectiveRatio]);

  const stageTitle =
    sourceType === 'imported_json'
      ? '环节 04 · 动作数据直驱预览'
      : sourceType === 'empty'
      ? '环节 01 · 选择输入源'
      : resolvedMode === 'video'
      ? '环节 01 · 源舞蹈视频'
      : resolvedMode === 'overlay'
      ? '环节 02 · 原视频与骨骼叠加'
      : '环节 02 · 提取骨骼视图';

  return (
    <section
      onDragOver={(e) => {
        e.preventDefault();
        setDragActive(true);
      }}
      onDragLeave={() => setDragActive(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragActive(false);
        const file = e.dataTransfer.files?.[0];
        if (!file) return;
        if (file.type.startsWith('video/')) {
          onUploadVideo(file);
        } else if (file.name.endsWith('.json')) {
          onImportMotionJson(file);
        }
      }}
      className={`h-full flex flex-col rounded-xl bg-[var(--vd-surface)] border transition-colors overflow-hidden ${
        dragActive ? 'border-[var(--vd-accent)]' : 'border-[var(--vd-border)]'
      }`}
    >
      <div className="px-3.5 py-2.5 border-b border-[var(--vd-border)] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <h2 className="text-sm font-semibold text-[var(--vd-ink)] truncate">
            {stageTitle}
          </h2>
          <Tooltip content="可随时切换查看「原视频」「视频+骨骼叠加」「纯骨骼」三种视图。上传视频后可立即回放原始画面，再按需执行或自动触发姿态提取。" />
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {sourceType !== 'empty' && sourceType !== 'imported_json' && (
            <div
              role="group"
              aria-label="左侧视口显示模式"
              className="inline-flex p-0.5 rounded-md bg-[var(--vd-surface-muted)] border border-[var(--vd-border)] text-[11px]"
            >
              {(
                [
                  { id: 'video', label: '原视频', disabled: !hasRealVideo },
                  { id: 'overlay', label: '叠加', disabled: !hasRealVideo || !hasRawPose },
                  { id: 'skeleton', label: '纯骨骼', disabled: !hasRawPose },
                ] as const
              ).map((m) => {
                const active = resolvedMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    disabled={m.disabled}
                    onClick={() => onChangeVideoViewMode(m.id)}
                    className={`px-2 py-1 rounded font-medium transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                      active
                        ? 'bg-[var(--vd-surface)] text-[var(--vd-ink)]'
                        : 'text-[var(--vd-ink-muted)] hover:text-[var(--vd-ink)]'
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="video/mp4,video/webm,video/quicktime"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onUploadVideo(file);
              e.target.value = '';
            }}
          />
          <input
            ref={jsonInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onImportMotionJson(file);
              e.target.value = '';
            }}
          />
          <Button
            variant="secondary"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploadProgress !== null}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{uploadProgress !== null ? `${uploadProgress}%` : '上传视频'}</span>
          </Button>
        </div>
      </div>

      {/* Clean source switcher */}
      <div className="px-3.5 py-2 border-b border-[var(--vd-border)] flex items-center justify-between gap-3 bg-[var(--vd-canvas)]/50">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <label htmlFor="source-clip-select" className="text-xs text-[var(--vd-ink-muted)] shrink-0">
            输入源
          </label>
          <select
            id="source-clip-select"
            value={
              sourceType === 'empty'
                ? '__empty__'
                : sourceType === 'uploaded_video'
                ? '__uploaded__'
                : sourceType === 'imported_json'
                ? '__imported__'
                : selectedClipId
            }
            onChange={(e) => {
              const v = e.target.value;
              if (v !== '__empty__' && v !== '__uploaded__' && v !== '__imported__') {
                onSelectClip(v);
              }
            }}
            className="text-xs font-medium text-[var(--vd-ink)] bg-[var(--vd-surface)] border border-[var(--vd-border)] rounded-md px-2.5 py-1 min-w-0 max-w-full truncate cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--vd-accent)]"
          >
            {sourceType === 'empty' && <option value="__empty__">空白待命 · 请上传或选择样片</option>}
            {SAMPLE_DANCE_CLIPS.map((clip) => (
              <option key={clip.id} value={clip.id}>
                {clip.videoUrl ? '[实测视频] ' : '[骨骼样片] '}
                {clip.title} ({clip.bpm} BPM)
              </option>
            ))}
            {sourceType === 'uploaded_video' && (
              <option value="__uploaded__">[本地视频] {customTitle || '已上传'}</option>
            )}
            {sourceType === 'imported_json' && (
              <option value="__imported__">[Motion JSON] {customTitle || '已导入'}</option>
            )}
          </select>
        </div>
        <span className="font-mono-tabular text-xs text-[var(--vd-ink-muted)] shrink-0">
          {formatTimecode(currentTime)}
        </span>
      </div>

      {/* Source Monitor Viewport */}
      <div
        ref={viewportContainerRef}
        className="relative flex-1 min-h-0 bg-[#16181C] flex items-center justify-center overflow-hidden p-2"
      >
        {/* Non-blocking extraction progress banner so the uploaded dance video remains visible */}
        {(uploadProgress !== null || isAnalyzingVlm) && (
          <div className="absolute top-0 inset-x-0 z-30 bg-black/80 backdrop-blur-xs border-b border-white/10 px-3 py-1.5 flex items-center justify-between gap-3 text-[11px] text-white">
            <span className="truncate">
              {uploadProgress !== null
                ? `环节 02 · MediaPipe 正在识别视频骨骼 (${uploadProgress}%)`
                : '环节 03 · VLM 正在并行分析动作阶段…'}
            </span>
            {uploadProgress !== null && (
              <div className="w-24 h-1.5 rounded-full bg-white/20 overflow-hidden shrink-0">
                <div
                  className="h-full bg-[var(--vd-accent)] transition-all"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            )}
          </div>
        )}

        {/* Synthetic preset hint banner: clarifies why there's no MP4 behind synthetic benchmarks & offers 1-click real video */}
        {(sourceType === 'preset' && !hasRealVideo) && (
          <div className="absolute top-2 inset-x-2 z-20 px-2.5 py-1.5 rounded-md bg-black/65 border border-white/10 text-[11px] text-white/80 flex items-center justify-between gap-2">
            <span className="truncate">内置骨骼基准样片（无源视频文件）</span>
            <button
              type="button"
              onClick={() => onSelectClip('silk_solo_real')}
              className="inline-flex items-center gap-1 text-[var(--vd-accent)] hover:underline shrink-0 cursor-pointer"
            >
              <Film className="w-3 h-3" />
              <span>看实测舞蹈视频</span>
            </button>
          </div>
        )}

        {sourceType === 'empty' && (
          <div className="relative z-10 px-6 text-center space-y-4 max-w-xs">
            <div className="space-y-1">
              <p className="text-sm font-medium text-white">已清空工作台，准备就绪</p>
              <p className="text-xs text-white/60 leading-relaxed">
                环节 01 可上传或选择舞蹈视频并预览原始画面，或直接导入 Motion JSON 进入环节 04。
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <Button variant="primary" size="sm" onClick={() => fileInputRef.current?.click()}>
                <Upload className="w-3.5 h-3.5" />
                <span>上传本地舞蹈视频（环节 01）</span>
              </Button>
              <Button variant="secondary" size="sm" onClick={() => onSelectClip('silk_solo_real')}>
                <Film className="w-3.5 h-3.5" />
                <span>载入内置实测视频 (16.4s)</span>
              </Button>
              <Button variant="secondary" size="sm" onClick={() => jsonInputRef.current?.click()}>
                <FileJson className="w-3.5 h-3.5" />
                <span>导入 Motion JSON（环节 04 直驱）</span>
              </Button>
            </div>
          </div>
        )}

        {sourceType === 'imported_json' && (
          <div className="relative w-full h-full flex items-center justify-center">
            {canonicalStickPose ? (
              <svg viewBox="0 0 400 440" className="w-full h-full">
                <g stroke="rgba(255,255,255,0.08)" strokeWidth="1">
                  <line x1="40" y1="402" x2="360" y2="402" />
                  <line x1="200" y1="32" x2="200" y2="402" strokeDasharray="3 6" />
                </g>
                <polygon
                  points={`${canonicalStickPose.leftShoulder.x},${canonicalStickPose.leftShoulder.y} ${canonicalStickPose.rightShoulder.x},${canonicalStickPose.rightShoulder.y} ${canonicalStickPose.rightHip.x},${canonicalStickPose.rightHip.y} ${canonicalStickPose.leftHip.x},${canonicalStickPose.leftHip.y}`}
                  fill="rgba(255,255,255,0.08)"
                  stroke="rgba(243,242,236,0.45)"
                  strokeWidth="1.5"
                />
                {[
                  [canonicalStickPose.hipCenter, canonicalStickPose.shoulderCenter],
                  [canonicalStickPose.shoulderCenter, canonicalStickPose.headCenter],
                  [canonicalStickPose.leftShoulder, canonicalStickPose.leftElbow],
                  [canonicalStickPose.leftElbow, canonicalStickPose.leftWrist],
                  [canonicalStickPose.rightShoulder, canonicalStickPose.rightElbow],
                  [canonicalStickPose.rightElbow, canonicalStickPose.rightWrist],
                  [canonicalStickPose.leftHip, canonicalStickPose.leftKnee],
                  [canonicalStickPose.leftKnee, canonicalStickPose.leftAnkle],
                  [canonicalStickPose.rightHip, canonicalStickPose.rightKnee],
                  [canonicalStickPose.rightKnee, canonicalStickPose.rightAnkle],
                ].map(([a, b], idx) => (
                  <line
                    key={idx}
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke="rgba(243,242,236,0.88)"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                  />
                ))}
                <circle
                  cx={canonicalStickPose.headCenter.x}
                  cy={canonicalStickPose.headCenter.y}
                  r="14"
                  fill="rgba(255,255,255,0.06)"
                  stroke="rgba(243,242,236,0.85)"
                  strokeWidth="2"
                />
              </svg>
            ) : (
              <p className="text-xs text-white/70">已载入标准 Motion Data JSON</p>
            )}
            <div className="absolute top-2.5 left-3 px-2 py-1 rounded bg-black/55 text-[11px] text-white/80">
              Motion JSON 直驱骨架预览（已旁路源视频环节）
            </div>
          </div>
        )}

        {(sourceType === 'uploaded_video' || sourceType === 'preset') && (
          <div
            className="relative flex items-center justify-center shrink-0"
            style={{
              width: `${stageBox.width}px`,
              height: `${stageBox.height}px`,
            }}
          >
            {/* Raw Video Layer: visible in 'video' and 'overlay' modes */}
            {activeVideoSrc && (
              <>
                {!videoReady && resolvedMode !== 'skeleton' && (
                  <div className="absolute inset-0 flex items-center justify-center text-xs text-white/60 pointer-events-none">
                    视频帧解码中…
                  </div>
                )}
                <video
                  ref={videoRef}
                  src={activeVideoSrc}
                  muted
                  playsInline
                  loop
                  preload="auto"
                  onLoadedData={(e) => {
                    setVideoReady(true);
                    const vid = e.currentTarget;
                    vid.currentTime = currentTime;
                    if (isPlaying) vid.play().catch(() => {});
                  }}
                  onCanPlay={() => setVideoReady(true)}
                  className={`w-full h-full object-fill rounded-md transition-opacity ${
                    resolvedMode === 'skeleton' ? 'opacity-0 pointer-events-none' : 'opacity-100'
                  }`}
                />
              </>
            )}

            {/* Extracted Pose Layer: visible in 'overlay' and 'skeleton' modes */}
            {(resolvedMode === 'overlay' || resolvedMode === 'skeleton') && currentRawFrame && (
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="absolute inset-0 w-full h-full pointer-events-none"
                aria-label="提取的人体关键点与骨骼线"
              >
                {resolvedMode === 'skeleton' && (
                  <g stroke="rgba(255,255,255,0.08)" strokeWidth="1">
                    <line x1="28" y1="404" x2={svgW - 28} y2="404" />
                    <line x1="65" y1="378" x2={svgW - 65} y2="378" />
                    <line x1="95" y1="358" x2={svgW - 95} y2="358" />
                    <line x1={svgW / 2} y1="358" x2={svgW / 2} y2="404" />
                    <line
                      x1={svgW / 2}
                      y1="32"
                      x2={svgW / 2}
                      y2="358"
                      strokeDasharray="3 6"
                      stroke="rgba(255,255,255,0.06)"
                    />
                  </g>
                )}

                {resolvedMode === 'skeleton' &&
                  kp?.left_shoulder &&
                  kp?.right_shoulder &&
                  kp?.left_hip &&
                  kp?.right_hip && (
                    <polygon
                      points={`${kp.left_shoulder.x * svgW},${kp.left_shoulder.y * svgH} ${kp.right_shoulder.x * svgW},${kp.right_shoulder.y * svgH} ${kp.right_hip.x * svgW},${kp.right_hip.y * svgH} ${kp.left_hip.x * svgW},${kp.left_hip.y * svgH}`}
                      fill="rgba(255,255,255,0.06)"
                    />
                  )}

                {BONE_PAIRS.map(([a, b]) => {
                  const pa = currentRawFrame.keypoints[a];
                  const pb = currentRawFrame.keypoints[b];
                  if (!pa || !pb) return null;
                  const lowConf = pa.visibility < 0.5 || pb.visibility < 0.5;
                  return (
                    <line
                      key={`${a}-${b}`}
                      x1={pa.x * svgW}
                      y1={pa.y * svgH}
                      x2={pb.x * svgW}
                      y2={pb.y * svgH}
                      stroke={lowConf ? '#E0963B' : 'rgba(243,242,236,0.92)'}
                      strokeWidth={lowConf ? 2 : 2.6}
                      strokeDasharray={lowConf ? '5 4' : undefined}
                      strokeLinecap="round"
                    />
                  );
                })}

                {kp?.nose && kp?.left_shoulder && kp?.right_shoulder && (
                  <>
                    <line
                      x1={(kp.left_shoulder.x + kp.right_shoulder.x) * 0.5 * svgW}
                      y1={(kp.left_shoulder.y + kp.right_shoulder.y) * 0.5 * svgH}
                      x2={kp.nose.x * svgW}
                      y2={kp.nose.y * svgH}
                      stroke="rgba(243,242,236,0.7)"
                      strokeWidth="2.2"
                    />
                    <circle
                      cx={kp.nose.x * svgW}
                      cy={kp.nose.y * svgH}
                      r={activeVideoSrc ? 10 : 14}
                      fill="rgba(255,255,255,0.05)"
                      stroke="rgba(243,242,236,0.85)"
                      strokeWidth="1.8"
                    />
                  </>
                )}

                {Object.entries(currentRawFrame.keypoints).map(([name, pt]) => {
                  const occluded = pt.visibility < 0.5;
                  return (
                    <circle
                      key={name}
                      cx={pt.x * svgW}
                      cy={pt.y * svgH}
                      r={occluded ? 4.5 : 3.5}
                      fill={occluded ? '#E0963B' : '#EE643E'}
                      stroke="#16181C"
                      strokeWidth="1.2"
                    />
                  );
                })}
              </svg>
            )}
          </div>
        )}

        {sourceType !== 'empty' && (
          <div className="absolute inset-x-0 bottom-0 z-20 px-4 py-2 bg-gradient-to-t from-black/85 via-black/45 to-transparent text-white flex items-center justify-between gap-3 text-xs">
            <p className="font-medium truncate">
              {activePhase ? `${activePhase.name} · ${activePhase.note}` : vlmAnalysis.styleLabel}
            </p>
            <button
              type="button"
              onClick={() => onNavigate('motion-lab', 'vlm')}
              className="text-white/90 hover:text-white underline underline-offset-4 shrink-0 cursor-pointer"
            >
              动作语义
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
