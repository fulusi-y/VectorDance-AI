import {
  ArrowRight,
  Bookmark,
  Check,
  Download,
  FileJson,
  Play,
  SkipForward,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useRef } from 'react';
import { Button } from '../../components/Button';
import { SliderField } from '../../components/SliderField';
import { Tooltip } from '../../components/Tooltip';
import { SAMPLE_DANCE_CLIPS } from '../../data/sampleDances';
import type { CharacterRigSpec } from '../../types/character';
import type { MotionData, MotionQualityReport } from '../../types/motion';
import type {
  AppPage,
  MotionLabTab,
  PipelineSourceType,
  PipelineStageId,
  PipelineStageStatuses,
  VideoViewportMode,
} from '../../types/pipeline';
import type { VlmDanceAnalysis } from '../../types/vlm';
import { downloadTextFile, formatTimecode } from '../../utils/formatters';

interface PipelineNodeInspectorProps {
  focusedStage: PipelineStageId;
  stageStatuses: PipelineStageStatuses;
  autoChain: boolean;
  sourceType: PipelineSourceType;
  selectedClipId: string;
  customTitle: string | null;
  videoAspectRatio: number;
  videoViewMode: VideoViewportMode;
  rawFrameCount: number;
  sourceDuration: number;
  motionData: MotionData | null;
  vlmAnalysis: VlmDanceAnalysis;
  availableCharacters: CharacterRigSpec[];
  activeCharacter: CharacterRigSpec;
  smoothing: number;
  exaggeration: number;
  preservePeaks: boolean;
  springFollow: boolean;
  captureHands: boolean;
  useVlmModulation: boolean;
  hasActiveVideo: boolean;
  qualityReport: MotionQualityReport;
  uploadProgress: number | null;
  isAnalyzingVlm: boolean;
  isSaving: boolean;
  onFocusStage: (stage: PipelineStageId) => void;
  onToggleAutoChain: () => void;
  onSelectClip: (clipId: string) => void;
  onUploadVideo: (file: File) => void;
  onChangeVideoViewMode: (mode: VideoViewportMode) => void;
  onToggleCaptureHands: (next: boolean) => void;
  onRunPoseExtract: () => void;
  onImportMotionJson: (file: File) => void;
  onRunMotionNormalize: () => void;
  onRunVlm: () => void;
  onSkipVlm: () => void;
  onToggleVlmModulation: () => void;
  onRunRetarget: () => void;
  onSelectCharacter: (id: string) => void;
  onChangeSmoothing: (v: number) => void;
  onChangeExaggeration: (v: number) => void;
  onTogglePreservePeaks: () => void;
  onToggleSpringFollow: () => void;
  onSaveProject: () => void;
  onOpenExport: () => void;
  onNavigate: (page: AppPage, tab?: MotionLabTab) => void;
  onSeek: (t: number) => void;
}

const STAGE_HEADERS: Record<PipelineStageId, { title: string; role: string }> = {
  video: { title: '环节 01 · 源视频输入', role: '参数检查 · 输入源与画幅属性' },
  pose: { title: '环节 02 · 姿态识别提取', role: '视觉采集 · MediaPipe 关键点提取' },
  vlm: { title: '环节 03 · VLM 动作理解', role: '可选并行 · 段落与顿点语义闭环' },
  motion: { title: '环节 04 · 标准动作数据', role: '核心中枢 · 滤波 / 导入 JSON 直驱' },
  retarget: { title: '环节 05 · 角色驱动引擎', role: '独立消费端 · 多比例骨骼适配' },
  export: { title: '环节 06 · 合成渲染输出', role: '终端输出 · 渲染导出与项目归档' },
};

function formatAspectLabel(ratio: number): string {
  if (Math.abs(ratio - 9 / 16) < 0.08) return '9:16 竖屏';
  if (Math.abs(ratio - 16 / 9) < 0.12) return '16:9 横屏';
  if (Math.abs(ratio - 3 / 4) < 0.08) return '3:4 竖屏';
  if (Math.abs(ratio - 4 / 3) < 0.08) return '4:3 横屏';
  if (Math.abs(ratio - 1) < 0.08) return '1:1 方屏';
  return `${ratio.toFixed(2)}:1`;
}

export function PipelineNodeInspector({
  focusedStage,
  stageStatuses,
  autoChain,
  sourceType,
  selectedClipId,
  customTitle,
  videoAspectRatio,
  videoViewMode,
  rawFrameCount,
  sourceDuration,
  motionData,
  vlmAnalysis,
  availableCharacters,
  activeCharacter,
  smoothing,
  exaggeration,
  preservePeaks,
  springFollow,
  captureHands,
  useVlmModulation,
  hasActiveVideo,
  qualityReport,
  uploadProgress,
  isAnalyzingVlm,
  isSaving,
  onFocusStage,
  onToggleAutoChain,
  onSelectClip,
  onUploadVideo,
  onChangeVideoViewMode,
  onToggleCaptureHands,
  onRunPoseExtract,
  onImportMotionJson,
  onRunMotionNormalize,
  onRunVlm,
  onSkipVlm,
  onToggleVlmModulation,
  onRunRetarget,
  onSelectCharacter,
  onChangeSmoothing,
  onChangeExaggeration,
  onTogglePreservePeaks,
  onToggleSpringFollow,
  onSaveProject,
  onOpenExport,
  onNavigate,
  onSeek,
}: PipelineNodeInspectorProps) {
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  const meta = STAGE_HEADERS[focusedStage];
  const activePresetTitle =
    SAMPLE_DANCE_CLIPS.find((c) => c.id === selectedClipId)?.title ?? '实测视频';

  return (
    <aside className="h-full flex flex-col rounded-xl bg-[var(--vd-surface)] border border-[var(--vd-border)] overflow-hidden">
      {/* Focused node header + Auto-chain switch */}
      <div className="px-4 py-3 border-b border-[var(--vd-border)] flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-[var(--vd-ink)] truncate">{meta.title}</h2>
          <p className="text-[11px] text-[var(--vd-ink-muted)] truncate">{meta.role}</p>
        </div>

        <label
          className="inline-flex items-center gap-1.5 text-xs text-[var(--vd-ink-muted)] shrink-0 cursor-pointer select-none"
          title="开启后将自动串联执行后续环节；关闭后可先看原视频，再手动逐步触发姿态提取、滤波与驱动。"
        >
          <input
            type="checkbox"
            checked={autoChain}
            onChange={onToggleAutoChain}
            className="w-3.5 h-3.5 accent-[var(--vd-accent)] cursor-pointer"
          />
          <span>自动串联</span>
        </label>
      </div>

      {/* Hidden inputs shared by Stage 1 & Stage 4 */}
      <input
        ref={videoInputRef}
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

      {/* Focused Stage Body: hairline-divided property inspector, no redundant video player */}
      <div className="p-4 flex-1 overflow-y-auto flex flex-col justify-between gap-4">
        {focusedStage === 'video' && (
          <div className="space-y-4">
            {/* Clean Key-Value Spec Table */}
            <dl className="pb-3 border-b border-[var(--vd-border)] space-y-2 text-xs">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[var(--vd-ink-muted)] shrink-0">当前输入源</dt>
                <dd className="font-medium text-[var(--vd-ink)] truncate">
                  {sourceType === 'empty'
                    ? '未载入'
                    : sourceType === 'uploaded_video'
                    ? customTitle || '本地视频'
                    : sourceType === 'imported_json'
                    ? `${customTitle || 'Motion JSON'} (直驱)`
                    : activePresetTitle}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[var(--vd-ink-muted)] shrink-0">时长与画幅</dt>
                <dd className="font-mono-tabular text-[var(--vd-ink)]">
                  {sourceType === 'empty'
                    ? '—'
                    : hasActiveVideo
                    ? `${sourceDuration.toFixed(1)}s · ${formatAspectLabel(videoAspectRatio)}`
                    : `${sourceDuration.toFixed(1)}s · 无原始视频`}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[var(--vd-ink-muted)] shrink-0">缓存状态</dt>
                <dd className="text-[var(--vd-ink)]">
                  {rawFrameCount > 0
                    ? `已提取 ${rawFrameCount} 帧并缓存`
                    : hasActiveVideo
                    ? '视频已就绪 · 待提取骨骼'
                    : '等待输入'}
                </dd>
              </div>
            </dl>

            {/* Monitor Display Mode Control */}
            {hasActiveVideo && (
              <div className="pb-3 border-b border-[var(--vd-border)] flex items-center justify-between gap-2 text-xs">
                <span className="text-[var(--vd-ink-muted)] shrink-0">左侧监视器视图</span>
                <div className="inline-flex p-0.5 rounded-md bg-[var(--vd-canvas)] border border-[var(--vd-border)]">
                  {(
                    [
                      { id: 'video', label: '原视频', disabled: false },
                      { id: 'overlay', label: '叠加', disabled: rawFrameCount === 0 },
                      { id: 'skeleton', label: '纯骨骼', disabled: rawFrameCount === 0 },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      disabled={item.disabled}
                      onClick={() => onChangeVideoViewMode(item.id)}
                      className={`px-2 py-1 rounded text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                        videoViewMode === item.id
                          ? 'bg-[var(--vd-surface)] text-[var(--vd-ink)]'
                          : 'text-[var(--vd-ink-muted)] hover:text-[var(--vd-ink)]'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Source Actions */}
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => videoInputRef.current?.click()}
                  disabled={uploadProgress !== null}
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{hasActiveVideo ? '替换视频' : '上传视频'}</span>
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => jsonInputRef.current?.click()}
                  disabled={uploadProgress !== null}
                >
                  <FileJson className="w-3.5 h-3.5" />
                  <span>导入 JSON</span>
                </Button>
              </div>

              <div className="space-y-1">
                <label htmlFor="inspector-preset-clip" className="text-xs text-[var(--vd-ink-muted)] block">
                  预置舞蹈样本与实测视频
                </label>
                <select
                  id="inspector-preset-clip"
                  value={sourceType === 'preset' ? selectedClipId : ''}
                  disabled={uploadProgress !== null}
                  onChange={(e) => {
                    if (e.target.value) onSelectClip(e.target.value);
                  }}
                  className="w-full text-xs bg-[var(--vd-canvas)] border border-[var(--vd-border)] rounded-lg px-2.5 py-2 text-[var(--vd-ink)] cursor-pointer disabled:opacity-50"
                >
                  <option value="" disabled>
                    选择预置实测视频或骨骼基准…
                  </option>
                  {SAMPLE_DANCE_CLIPS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.videoUrl ? '[实测视频] ' : '[骨骼样片] '}
                      {c.title} ({c.bpm} BPM)
                    </option>
                  ))}
                </select>
              </div>

              {!autoChain && hasActiveVideo && (
                <Button
                  variant="secondary"
                  size="sm"
                  className="w-full"
                  onClick={() => {
                    onFocusStage('pose');
                    onRunPoseExtract();
                  }}
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>进入环节 02：姿态识别提取</span>
                </Button>
              )}
            </div>
          </div>
        )}

        {focusedStage === 'pose' && (
          <div className="space-y-4">
            <dl className="pb-3 border-b border-[var(--vd-border)] space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[var(--vd-ink-muted)]">提取进度与帧数</dt>
                <dd className="font-mono-tabular font-medium text-[var(--vd-ink)]">
                  {uploadProgress !== null
                    ? `识别中 ${uploadProgress}%`
                    : rawFrameCount > 0
                    ? `${rawFrameCount} 帧 · ${sourceDuration.toFixed(1)}s`
                    : '待提取'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[var(--vd-ink-muted)]">识别模型</dt>
                <dd className="text-[var(--vd-ink)]">
                  {captureHands ? '全身 33 点 + 双手 42 点' : '全身 33 点（含脚跟脚尖）'}
                </dd>
              </div>
              {uploadProgress !== null && (
                <div className="pt-1">
                  <div className="w-full h-1.5 rounded-full bg-[var(--vd-canvas)] overflow-hidden">
                    <div
                      className="h-full bg-[var(--vd-accent)] transition-all"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}
            </dl>

            <label className="flex items-center justify-between gap-2 text-xs cursor-pointer">
              <span className="inline-flex items-center gap-1 font-medium text-[var(--vd-ink)]">
                <span>手势精细识别（42 点手部模型）</span>
                <Tooltip content="除 33 点全身+脚跟脚尖外，额外加载 Hand Landmarker 识别兰花指、食指点指、握拳与五指张开。手势舞建议开启。" />
              </span>
              <input
                type="checkbox"
                checked={captureHands}
                onChange={(e) => onToggleCaptureHands(e.target.checked)}
                className="w-4 h-4 accent-[var(--vd-accent)] cursor-pointer"
              />
            </label>

            {hasActiveVideo ? (
              <div className="space-y-2">
                <Button
                  variant="primary"
                  size="sm"
                  className="w-full"
                  disabled={uploadProgress !== null}
                  onClick={onRunPoseExtract}
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>
                    {uploadProgress !== null
                      ? `MediaPipe 正在识别 (${uploadProgress}%)`
                      : rawFrameCount > 0
                      ? '重新提取当前视频骨骼'
                      : '开始执行姿态识别'}
                  </span>
                </Button>

                {rawFrameCount > 0 && (
                  <Button
                    variant="secondary"
                    size="sm"
                    className="w-full"
                    onClick={() => onChangeVideoViewMode('overlay')}
                  >
                    <span>在左侧查看「视频 + 骨骼叠加」</span>
                  </Button>
                )}
              </div>
            ) : (
              <p className="text-xs text-[var(--vd-ink-muted)] leading-relaxed">
                当前输入源为内置骨骼基准（无原始视频）。如需从实测视频抽取骨骼，请切回「环节 01」上传或选用实测视频。
              </p>
            )}

            {!autoChain && rawFrameCount > 0 && (
              <div className="pt-2 border-t border-[var(--vd-border)]">
                <Button variant="secondary" size="sm" className="w-full" onClick={onRunMotionNormalize}>
                  <Play className="w-3.5 h-3.5" />
                  <span>下一步：生成标准 Motion Data</span>
                </Button>
              </div>
            )}
          </div>
        )}

        {focusedStage === 'vlm' && (
          <div className="space-y-4">
            <div className="pb-3 border-b border-[var(--vd-border)] space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-medium text-[var(--vd-ink)]">{vlmAnalysis.styleLabel}</span>
                <span className="font-mono-tabular text-[var(--vd-ink-muted)]">
                  {vlmAnalysis.tempoEstimateBpm} BPM
                </span>
              </div>
              <p className="text-[11px] text-[var(--vd-ink-muted)] leading-relaxed">
                {vlmAnalysis.summary}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="primary"
                size="sm"
                onClick={onRunVlm}
                disabled={isAnalyzingVlm || (rawFrameCount === 0 && !motionData)}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isAnalyzingVlm ? '分析中…' : '单独执行 VLM'}</span>
              </Button>
              <Button variant="secondary" size="sm" onClick={onSkipVlm}>
                <SkipForward className="w-3.5 h-3.5" />
                <span>跳过此环节</span>
              </Button>
            </div>

            <label className="flex items-center justify-between gap-2 text-xs cursor-pointer">
              <span className="inline-flex items-center gap-1 font-medium text-[var(--vd-ink)]">
                <span>语义闭环调优滤波</span>
                <Tooltip content="开启后，VLM 的动作分段强度与重拍事件将反馈给 Python OneEuro 滤波器，自动锁定顿点关键帧并分强度滤波。" />
              </span>
              <input
                type="checkbox"
                checked={useVlmModulation}
                onChange={onToggleVlmModulation}
                className="w-4 h-4 accent-[var(--vd-accent)] cursor-pointer"
              />
            </label>

            {vlmAnalysis.phases.length > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[var(--vd-ink)]">识别分段（点击跳转）</span>
                  <button
                    type="button"
                    onClick={() => onNavigate('motion-lab', 'vlm')}
                    className="text-[var(--vd-accent)] hover:underline cursor-pointer"
                  >
                    动作资产详情
                  </button>
                </div>
                <div className="divide-y divide-[var(--vd-border)] border border-[var(--vd-border)] rounded-lg max-h-36 overflow-y-auto">
                  {vlmAnalysis.phases.map((p, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => onSeek(p.start)}
                      className="w-full px-2.5 py-1.5 text-left hover:bg-[var(--vd-canvas)] flex items-center justify-between gap-2 text-xs cursor-pointer"
                    >
                      <span className="font-medium text-[var(--vd-ink)] truncate">{p.name}</span>
                      <span className="font-mono-tabular text-[11px] text-[var(--vd-ink-muted)] shrink-0">
                        {formatTimecode(p.start)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {focusedStage === 'motion' && (
          <div className="space-y-3.5">
            <dl className="pb-3 border-b border-[var(--vd-border)] space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <dt className="text-[var(--vd-ink-muted)]">中间协议资产</dt>
                <dd className="font-mono-tabular font-medium text-[var(--vd-ink)]">
                  {motionData ? `${motionData.frames.length} 帧 · v${motionData.version}` : '未生成'}
                </dd>
              </div>
              <p className="text-[11px] text-[var(--vd-ink-muted)]">
                可在此直接导入 Motion Data JSON 跳过前端识别并驱动角色，或导出当前标准化数据。
              </p>
            </dl>

            <div className="grid grid-cols-2 gap-2">
              <Button variant="secondary" size="sm" onClick={() => jsonInputRef.current?.click()}>
                <FileJson className="w-3.5 h-3.5" />
                <span>导入 JSON 直驱</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={!motionData}
                onClick={() => {
                  if (!motionData) return;
                  downloadTextFile(`motion_data_${Date.now()}.json`, JSON.stringify(motionData, null, 2));
                }}
              >
                <Download className="w-3.5 h-3.5" />
                <span>导出 JSON</span>
              </Button>
            </div>

            <SliderField
              id="smoothing-slider"
              label="时序平滑强度"
              value={smoothing}
              min={0}
              max={0.85}
              step={0.05}
              displayValue={`${Math.round(smoothing * 100)}%`}
              tooltip="由 Python 后端执行异常点修复与角路径滤波，消除高速动作抖动。"
              onChange={onChangeSmoothing}
            />

            <label className="flex items-center justify-between gap-3 text-xs cursor-pointer">
              <span className="font-medium text-[var(--vd-ink)]">保留舞蹈节奏波峰</span>
              <input
                type="checkbox"
                checked={preservePeaks}
                onChange={onTogglePreservePeaks}
                className="w-4 h-4 accent-[var(--vd-accent)] cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-3 text-xs cursor-pointer">
              <span className="inline-flex items-center gap-1 font-medium text-[var(--vd-ink)]">
                <span>VLM 语义闭环调优</span>
                {motionData?.source?.vlm_modulated && (
                  <span className="text-[10px] font-mono-tabular text-[var(--vd-accent)]">已生效</span>
                )}
              </span>
              <input
                type="checkbox"
                checked={useVlmModulation}
                onChange={onToggleVlmModulation}
                className="w-4 h-4 accent-[var(--vd-accent)] cursor-pointer"
              />
            </label>

            <div className="flex items-center gap-2 pt-1">
              <Button
                variant="primary"
                size="sm"
                className="flex-1"
                disabled={rawFrameCount === 0}
                onClick={onRunMotionNormalize}
              >
                <Play className="w-3.5 h-3.5" />
                <span>重算标准动作</span>
              </Button>
              <Button variant="secondary" size="sm" onClick={() => onNavigate('motion-lab', 'curves')}>
                查看曲线
              </Button>
            </div>
          </div>
        )}

        {focusedStage === 'retarget' && (
          <div className="space-y-3.5">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[var(--vd-ink)]">选择驱动角色模板</span>
                <button
                  type="button"
                  onClick={() => onNavigate('characters')}
                  className="text-[var(--vd-accent)] hover:underline cursor-pointer"
                >
                  导入 / 骨骼规范
                </button>
              </div>

              <div className="divide-y divide-[var(--vd-border)] border border-[var(--vd-border)] rounded-lg max-h-40 overflow-y-auto">
                {availableCharacters.map((char) => {
                  const selected = char.id === activeCharacter.id;
                  return (
                    <button
                      key={char.id}
                      type="button"
                      onClick={() => onSelectCharacter(char.id)}
                      className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[var(--vd-accent-soft)]'
                          : 'bg-[var(--vd-surface)] hover:bg-[var(--vd-canvas)]'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[var(--vd-ink)] truncate">
                          {char.name}
                          {char.isCustom ? ' · 自定义' : ''}
                        </p>
                        <p className="text-[11px] text-[var(--vd-ink-muted)] truncate">{char.styleTag}</p>
                      </div>
                      {selected && <Check className="w-3.5 h-3.5 text-[var(--vd-accent)] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <SliderField
              id="exaggeration-slider"
              label="肢体幅度夸张度"
              value={exaggeration}
              min={0.6}
              max={1.5}
              step={0.05}
              displayValue={`${exaggeration.toFixed(2)}x`}
              tooltip="缩放动作幅度并由角色关节极限自动钳制保护。"
              onChange={onChangeExaggeration}
            />

            <label className="flex items-center justify-between gap-3 text-xs cursor-pointer">
              <span className="inline-flex items-center gap-1 font-medium text-[var(--vd-ink)]">
                <span>发丝 / 裙摆弹簧跟随</span>
                <Tooltip content="二阶阻尼弹簧模拟非骨骼饰件的惯性随动。" />
              </span>
              <input
                type="checkbox"
                checked={springFollow}
                onChange={onToggleSpringFollow}
                className="w-4 h-4 accent-[var(--vd-accent)] cursor-pointer"
              />
            </label>

            <Button
              variant="primary"
              size="sm"
              className="w-full"
              disabled={!motionData}
              onClick={onRunRetarget}
            >
              <Play className="w-3.5 h-3.5" />
              <span>重算角色重定向</span>
            </Button>
          </div>
        )}

        {focusedStage === 'export' && (
          <div className="space-y-4">
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
              <div className="pb-2 border-b border-[var(--vd-border)]">
                <dt className="text-[var(--vd-ink-muted)]">姿态还原度</dt>
                <dd className="font-mono-tabular text-sm font-semibold text-[var(--vd-ink)] mt-0.5">
                  {qualityReport.pose_fidelity}%
                </dd>
              </div>
              <div className="pb-2 border-b border-[var(--vd-border)]">
                <dt className="text-[var(--vd-ink-muted)]">运动连贯性</dt>
                <dd className="font-mono-tabular text-sm font-semibold text-[var(--vd-ink)] mt-0.5">
                  {qualityReport.temporal_smoothness}%
                </dd>
              </div>
              <div className="pb-2 border-b border-[var(--vd-border)]">
                <dt className="text-[var(--vd-ink-muted)]">关键点置信度</dt>
                <dd className="font-mono-tabular text-sm font-semibold text-[var(--vd-ink)] mt-0.5">
                  {qualityReport.mean_confidence}%
                </dd>
              </div>
              <div className="pb-2 border-b border-[var(--vd-border)]">
                <dt className="text-[var(--vd-ink-muted)]">关节限位触发</dt>
                <dd className="font-mono-tabular text-sm font-semibold text-[var(--vd-ink)] mt-0.5">
                  {qualityReport.joint_limit_clamps} 次
                </dd>
              </div>
            </dl>

            <div className="space-y-2">
              <Button
                variant="primary"
                size="sm"
                className="w-full"
                disabled={stageStatuses.retarget !== 'ready'}
                onClick={onOpenExport}
              >
                <span>打开渲染导出弹窗 (MP4 / WebM)</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                className="w-full"
                disabled={!motionData || isSaving}
                onClick={onSaveProject}
              >
                <Bookmark className="w-3.5 h-3.5" />
                <span>{isSaving ? '正在归档…' : '保存当前方案到历史记录'}</span>
              </Button>
            </div>
          </div>
        )}

        {/* Stepper Footer */}
        <div className="pt-3 border-t border-[var(--vd-border)] flex items-center justify-between text-xs text-[var(--vd-ink-muted)]">
          <span>
            状态：
            <span className="font-medium text-[var(--vd-ink)]">
              {stageStatuses[focusedStage] === 'ready'
                ? '已产出结果'
                : stageStatuses[focusedStage] === 'skipped'
                ? '已旁路跳过'
                : stageStatuses[focusedStage] === 'running'
                ? '运行中'
                : '待执行'}
            </span>
          </span>

          {focusedStage !== 'export' && (
            <button
              type="button"
              onClick={() => {
                const order: PipelineStageId[] = ['video', 'pose', 'vlm', 'motion', 'retarget', 'export'];
                const next = order[order.indexOf(focusedStage) + 1];
                if (next) onFocusStage(next);
              }}
              className="inline-flex items-center gap-1 text-[var(--vd-accent)] hover:underline cursor-pointer"
            >
              <span>下一环节</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
