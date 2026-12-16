import { History, Plus } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../components/Button';
import { DismissibleTip } from '../components/DismissibleTip';
import { SegmentedControl } from '../components/SegmentedControl';
import { GUIDE_TIPS } from '../data/guideTips';
import { SvgCharacterStage } from '../features/character/SvgCharacterStage';
import { HistoryDrawer } from '../features/pipeline/HistoryDrawer';
import { PipelineContextStrip } from '../features/pipeline/PipelineContextStrip';
import { PipelineNodeCanvas } from '../features/pipeline/PipelineNodeCanvas';
import { PipelineNodeInspector } from '../features/pipeline/PipelineNodeInspector';
import { VideoStagePanel } from '../features/pipeline/VideoStagePanel';
import { MotionTimelineBar } from '../features/timeline/MotionTimelineBar';
import type { useDismissibleTips } from '../hooks/useDismissibleTips';
import type { useMotionPipeline } from '../hooks/useMotionPipeline';
import type { useTimelinePlayback } from '../hooks/useTimelinePlayback';
import type { AppPage, MotionLabTab } from '../types/pipeline';

interface StudioPageProps {
  pipeline: ReturnType<typeof useMotionPipeline>;
  playback: ReturnType<typeof useTimelinePlayback>;
  tips: ReturnType<typeof useDismissibleTips>;
  svgRef: React.RefObject<SVGSVGElement | null>;
  onNavigate: (page: AppPage, tab?: MotionLabTab) => void;
  onOpenExport: () => void;
}

type WorkflowViewMode = 'form' | 'canvas';

export function StudioPage({
  pipeline,
  playback,
  tips,
  svgRef,
  onNavigate,
  onOpenExport,
}: StudioPageProps) {
  const [historyOpen, setHistoryOpen] = useState(false);
  const [workflowView, setWorkflowView] = useState<WorkflowViewMode>('form');
  const activeFrames = pipeline.activeFrames;
  const tip = GUIDE_TIPS.studio_pipeline;
  const sourceTitle =
    pipeline.sourceType === 'empty'
      ? '未载入动作源'
      : pipeline.customTitle || pipeline.activePreset.title;

  const modeBadge =
    pipeline.sourceType === 'empty'
      ? '空白待命'
      : pipeline.sourceType === 'imported_json'
      ? 'Motion JSON 直驱模式'
      : '视频全链路模式';

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 className="font-display text-xl font-bold tracking-tight text-[var(--vd-ink)]">
            动作编排工作台
          </h1>
          <span className="text-xs text-[var(--vd-ink-muted)]">
            {modeBadge} · {sourceTitle} · {pipeline.activeCharacter.name}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {tips.dismissedCount > 0 && (
            <button
              type="button"
              onClick={tips.resetTips}
              className="text-xs text-[var(--vd-ink-muted)] hover:text-[var(--vd-ink)] underline underline-offset-4 mr-1 cursor-pointer"
            >
              显示提示
            </button>
          )}

          <SegmentedControl
            ariaLabel="工作台流程视图模式"
            value={workflowView}
            onChange={setWorkflowView}
            options={[
              { value: 'form', label: '分步表单' },
              { value: 'canvas', label: '节点画布' },
            ]}
          />

          <Button variant="secondary" size="sm" onClick={pipeline.startBlankWorkspace}>
            <Plus className="w-3.5 h-3.5" />
            <span>新建空白流程</span>
          </Button>

          <Button variant="secondary" size="sm" onClick={() => setHistoryOpen(true)}>
            <History className="w-3.5 h-3.5" />
            <span>历史记录 ({pipeline.savedProjects.length})</span>
          </Button>
        </div>
      </div>

      {/* Studio-scoped Pipeline View: Form Strip OR Visual DAG Node Canvas */}
      {workflowView === 'form' ? (
        <PipelineContextStrip
          focusedStage={pipeline.focusedStage}
          stageStatuses={pipeline.stageStatuses}
          sourceType={pipeline.sourceType}
          sourceTitle={sourceTitle}
          hasActiveVideo={Boolean(pipeline.activeVideoSrc)}
          rawFrameCount={pipeline.rawFrames.length}
          vlmAnalysis={pipeline.vlmAnalysis}
          motionData={pipeline.motionData}
          activeCharacter={pipeline.activeCharacter}
          onFocusStage={pipeline.setFocusedStage}
        />
      ) : (
        <PipelineNodeCanvas
          focusedStage={pipeline.focusedStage}
          stageStatuses={pipeline.stageStatuses}
          sourceType={pipeline.sourceType}
          sourceTitle={sourceTitle}
          hasActiveVideo={Boolean(pipeline.activeVideoSrc)}
          rawFrameCount={pipeline.rawFrames.length}
          vlmAnalysis={pipeline.vlmAnalysis}
          motionData={pipeline.motionData}
          activeCharacter={pipeline.activeCharacter}
          onFocusStage={pipeline.setFocusedStage}
          onRunPoseExtract={() => pipeline.runPoseExtractionStage()}
          onRunMotionNormalize={() => pipeline.runMotionNormalizeStage()}
          onRunVlm={() => pipeline.runVlmStage()}
          onSkipVlm={pipeline.skipVlmStage}
          onRunRetarget={() => pipeline.runRetargetStage()}
          onOpenExport={onOpenExport}
        />
      )}

      <DismissibleTip
        title={tip.title}
        body={tip.body}
        visible={tips.isVisible(tip.id)}
        onDismiss={() => tips.dismissTip(tip.id)}
      />

      {pipeline.errorMsg && (
        <div
          role="alert"
          className="px-4 py-2 rounded-xl bg-[var(--vd-surface)] border border-[var(--vd-danger)]/40 text-xs text-[var(--vd-danger)] flex items-center justify-between gap-4"
        >
          <span>{pipeline.errorMsg}</span>
          <button
            type="button"
            onClick={() => pipeline.setErrorMsg(null)}
            className="underline shrink-0 cursor-pointer"
          >
            关闭
          </button>
        </div>
      )}

      {/* Balanced 3-Column Stage Row */}
      <div className="grid lg:grid-cols-12 gap-4 items-stretch lg:h-[450px]">
        <div className="lg:col-span-4 h-[380px] lg:h-full min-h-0">
          <VideoStagePanel
            selectedClipId={pipeline.selectedClipId}
            sourceType={pipeline.sourceType}
            activeVideoSrc={pipeline.activeVideoSrc}
            videoAspectRatio={pipeline.sourceAspectRatio}
            videoViewMode={pipeline.videoViewMode}
            customTitle={pipeline.customTitle}
            rawFrames={pipeline.rawFrames}
            motionFrames={activeFrames}
            currentTime={playback.currentTime}
            isPlaying={playback.isPlaying}
            uploadProgress={pipeline.uploadProgress}
            isAnalyzingVlm={pipeline.isAnalyzingVlm}
            vlmAnalysis={pipeline.vlmAnalysis}
            onChangeVideoViewMode={pipeline.setVideoViewMode}
            onSelectClip={pipeline.selectPresetClip}
            onUploadVideo={pipeline.uploadDanceVideo}
            onImportMotionJson={pipeline.importMotionJson}
            onNavigate={onNavigate}
          />
        </div>

        <div className="lg:col-span-4 h-[380px] lg:h-full min-h-0">
          <SvgCharacterStage
            rig={pipeline.activeCharacter}
            frames={activeFrames}
            currentTime={playback.currentTime}
            springFollow={pipeline.springFollow}
            stageBg={pipeline.stageBg}
            onChangeStageBg={pipeline.setStageBg}
            svgRef={svgRef}
          />
        </div>

        <div className="lg:col-span-4 lg:h-full min-h-0">
          <PipelineNodeInspector
            focusedStage={pipeline.focusedStage}
            stageStatuses={pipeline.stageStatuses}
            autoChain={pipeline.autoChain}
            sourceType={pipeline.sourceType}
            selectedClipId={pipeline.selectedClipId}
            customTitle={pipeline.customTitle}
            videoAspectRatio={pipeline.sourceAspectRatio}
            videoViewMode={pipeline.videoViewMode}
            rawFrameCount={pipeline.rawFrames.length}
            sourceDuration={pipeline.sourceDuration}
            motionData={pipeline.motionData}
            vlmAnalysis={pipeline.vlmAnalysis}
            availableCharacters={pipeline.availableCharacters}
            activeCharacter={pipeline.activeCharacter}
            smoothing={pipeline.smoothing}
            exaggeration={pipeline.exaggeration}
            preservePeaks={pipeline.preservePeaks}
            springFollow={pipeline.springFollow}
            captureHands={pipeline.captureHands}
            useVlmModulation={pipeline.useVlmModulation}
            hasActiveVideo={Boolean(pipeline.activeVideoSrc)}
            qualityReport={pipeline.qualityReport}
            uploadProgress={pipeline.uploadProgress}
            isAnalyzingVlm={pipeline.isAnalyzingVlm}
            isSaving={pipeline.isSaving}
            onFocusStage={pipeline.setFocusedStage}
            onToggleAutoChain={() => pipeline.setAutoChain((v) => !v)}
            onSelectClip={pipeline.selectPresetClip}
            onUploadVideo={pipeline.uploadDanceVideo}
            onChangeVideoViewMode={pipeline.setVideoViewMode}
            onToggleCaptureHands={(next) => {
              pipeline.setCaptureHands(next);
              if (pipeline.activeVideoSrc) {
                pipeline.runPoseExtractionStage(next);
              }
            }}
            onRunPoseExtract={() => pipeline.runPoseExtractionStage()}
            onImportMotionJson={pipeline.importMotionJson}
            onRunMotionNormalize={() => pipeline.runMotionNormalizeStage()}
            onRunVlm={() => pipeline.runVlmStage()}
            onSkipVlm={pipeline.skipVlmStage}
            onToggleVlmModulation={pipeline.setUseVlmModulation}
            onRunRetarget={() => pipeline.runRetargetStage()}
            onSelectCharacter={pipeline.setSelectedCharacterId}
            onChangeSmoothing={pipeline.setSmoothing}
            onChangeExaggeration={pipeline.setExaggeration}
            onTogglePreservePeaks={pipeline.setPreservePeaks}
            onToggleSpringFollow={() => pipeline.setSpringFollow((v) => !v)}
            onSaveProject={pipeline.saveCurrentProject}
            onOpenExport={onOpenExport}
            onNavigate={onNavigate}
            onSeek={playback.seek}
          />
        </div>
      </div>

      {/* Unified Synchronized Multi-Track Timeline */}
      <MotionTimelineBar
        duration={pipeline.sourceDuration}
        currentTime={playback.currentTime}
        isPlaying={playback.isPlaying}
        playbackRate={playback.playbackRate}
        frames={activeFrames}
        vlmAnalysis={pipeline.vlmAnalysis}
        onTogglePlay={playback.togglePlay}
        onSeek={playback.seek}
        onChangeSpeed={playback.setPlaybackRate}
      />

      <HistoryDrawer
        open={historyOpen}
        records={pipeline.savedProjects}
        onClose={() => setHistoryOpen(false)}
        onLoadRecord={pipeline.loadProject}
        onDeleteRecord={pipeline.removeProject}
        onStartNewBlank={pipeline.startBlankWorkspace}
      />
    </div>
  );
}
