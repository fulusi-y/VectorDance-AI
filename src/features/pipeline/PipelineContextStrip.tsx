import { ArrowRight } from 'lucide-react';
import { getStatusDisplayLabel } from '../../lib/pipelineGraph';
import type { CharacterRigSpec } from '../../types/character';
import type { MotionData } from '../../types/motion';
import type {
  PipelineSourceType,
  PipelineStageId,
  PipelineStageStatuses,
} from '../../types/pipeline';
import type { VlmDanceAnalysis } from '../../types/vlm';

interface PipelineContextStripProps {
  focusedStage: PipelineStageId;
  stageStatuses: PipelineStageStatuses;
  sourceType: PipelineSourceType;
  sourceTitle: string;
  hasActiveVideo: boolean;
  rawFrameCount?: number;
  vlmAnalysis: VlmDanceAnalysis;
  motionData: MotionData | null;
  activeCharacter: CharacterRigSpec;
  onFocusStage: (stage: PipelineStageId) => void;
}

export function PipelineContextStrip({
  focusedStage,
  stageStatuses,
  sourceType,
  sourceTitle,
  hasActiveVideo,
  rawFrameCount = 0,
  vlmAnalysis,
  motionData,
  activeCharacter,
  onFocusStage,
}: PipelineContextStripProps) {
  const frameCount = motionData?.frames.length ?? 0;
  const phaseCount = vlmAnalysis.phases.length;

  const nodes: Array<{
    id: PipelineStageId;
    step: string;
    title: string;
    summary: string;
  }> = [
    {
      id: 'video',
      step: '01',
      title: '源视频输入',
      summary:
        stageStatuses.video === 'skipped'
          ? '已旁路 (JSON直驱)'
          : sourceType === 'empty'
          ? '待上传或选样片'
          : hasActiveVideo
          ? sourceTitle
          : `${sourceTitle} (无视频)`,
    },
    {
      id: 'pose',
      step: '02',
      title: '姿态识别提取',
      summary:
        stageStatuses.pose === 'skipped'
          ? '已旁路 (JSON直驱)'
          : stageStatuses.pose === 'running'
          ? 'MediaPipe 提取中'
          : rawFrameCount > 0
          ? `${rawFrameCount} 帧骨骼`
          : '待执行骨骼识别',
    },
    {
      id: 'vlm',
      step: '03',
      title: 'VLM 动作理解',
      summary:
        stageStatuses.vlm === 'skipped'
          ? '已跳过 · 可选节点'
          : stageStatuses.vlm === 'running'
          ? '语义分析中'
          : phaseCount > 0
          ? `${phaseCount} 段 · ${vlmAnalysis.tempoEstimateBpm} BPM`
          : '可选并行环节',
    },
    {
      id: 'motion',
      step: '04',
      title: '标准动作数据',
      summary:
        frameCount > 0
          ? `${frameCount} 帧 · v1.0`
          : sourceType === 'empty'
          ? '可导入 JSON 直驱'
          : '待归一化处理',
    },
    {
      id: 'retarget',
      step: '05',
      title: '角色驱动引擎',
      summary: activeCharacter.name,
    },
    {
      id: 'export',
      step: '06',
      title: '合成渲染输出',
      summary: stageStatuses.retarget === 'ready' ? 'MP4 / WebM 就绪' : '等待动作输入',
    },
  ];

  return (
    <nav
      aria-label="工作台管线流程"
      className="p-2 rounded-xl bg-[var(--vd-surface)] border border-[var(--vd-border)] grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1.5"
    >
      {nodes.map((node, idx) => {
        const status = stageStatuses[node.id];
        const highlighted = focusedStage === node.id;

        return (
          <div key={node.id} className="flex items-center gap-1 min-w-0">
            <button
              type="button"
              onClick={() => onFocusStage(node.id)}
              className={`w-full px-2.5 py-2 rounded-lg text-left border transition-colors cursor-pointer min-w-0 ${
                highlighted
                  ? 'bg-[var(--vd-accent-soft)] border-[var(--vd-accent)]/60'
                  : 'bg-[var(--vd-canvas)]/55 border-transparent hover:border-[var(--vd-border)] hover:bg-[var(--vd-canvas)]'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5 text-[11px]">
                <span className="font-mono-tabular text-[var(--vd-ink-muted)] shrink-0">
                  环节 {node.step}
                </span>
                <span
                  className={
                    status === 'ready'
                      ? 'text-[var(--vd-success)] font-medium truncate'
                      : status === 'error'
                      ? 'text-[var(--vd-danger)] font-medium truncate'
                      : status === 'running'
                      ? 'text-[var(--vd-accent)] font-medium truncate'
                      : 'text-[var(--vd-ink-muted)] truncate'
                  }
                >
                  {getStatusDisplayLabel(status)}
                </span>
              </div>
              <p className="text-xs font-semibold text-[var(--vd-ink)] truncate mt-0.5">
                {node.title}
              </p>
              <p className="text-[11px] text-[var(--vd-ink-muted)] truncate mt-0.5">
                {node.summary}
              </p>
            </button>

            {idx < nodes.length - 1 && (
              <ArrowRight
                className="w-3 h-3 text-[var(--vd-ink-muted)]/60 shrink-0 hidden lg:block"
                aria-hidden="true"
              />
            )}
          </div>
        );
      })}
    </nav>
  );
}
