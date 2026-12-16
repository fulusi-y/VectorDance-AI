import { useCallback, useEffect, useRef, useState } from 'react';
import { RenderExportDialog } from '../features/export/RenderExportDialog';
import { useDismissibleTips } from '../hooks/useDismissibleTips';
import { useMotionPipeline } from '../hooks/useMotionPipeline';
import { useTheme } from '../hooks/useTheme';
import { useTimelinePlayback } from '../hooks/useTimelinePlayback';
import { StudioLayout } from '../layouts/StudioLayout';
import { ArchitecturePage } from '../pages/ArchitecturePage';
import { CharacterLibraryPage } from '../pages/CharacterLibraryPage';
import { MotionLabPage } from '../pages/MotionLabPage';
import { StudioPage } from '../pages/StudioPage';
import type { AppPage, MotionLabTab } from '../types/pipeline';

export function AppShell() {
  useTheme();
  const [activePage, setActivePage] = useState<AppPage>('studio');
  const [motionLabTab, setMotionLabTab] = useState<MotionLabTab>('curves');
  const [exportOpen, setExportOpen] = useState(false);

  const pipeline = useMotionPipeline();
  const playback = useTimelinePlayback(pipeline.sourceDuration);
  const tips = useDismissibleTips();
  const stageSvgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    if (pipeline.runVersion > 0) {
      playback.seek(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pipeline.runVersion]);

  const handleNavigate = useCallback((page: AppPage, tab?: MotionLabTab) => {
    setActivePage(page);
    if (tab) {
      setMotionLabTab(tab);
    }
  }, []);

  const activeFrames = pipeline.activeFrames;

  return (
    <StudioLayout
      activePage={activePage}
      onNavigate={(p) => handleNavigate(p)}
      onOpenExport={() => setExportOpen(true)}
    >
      {activePage === 'studio' && (
        <StudioPage
          pipeline={pipeline}
          playback={playback}
          tips={tips}
          svgRef={stageSvgRef}
          onNavigate={handleNavigate}
          onOpenExport={() => setExportOpen(true)}
        />
      )}

      {activePage === 'motion-lab' && (
        <MotionLabPage
          pipeline={pipeline}
          tips={tips}
          activeTab={motionLabTab}
          onChangeTab={setMotionLabTab}
          onNavigate={handleNavigate}
        />
      )}

      {activePage === 'characters' && (
        <CharacterLibraryPage
          pipeline={pipeline}
          tips={tips}
          onNavigate={handleNavigate}
        />
      )}

      {activePage === 'architecture' && (
        <ArchitecturePage pipeline={pipeline} tips={tips} />
      )}

      <RenderExportDialog
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        rig={pipeline.activeCharacter}
        frames={activeFrames}
        motionData={pipeline.motionData}
        duration={pipeline.sourceDuration}
        backendHealth={pipeline.backendHealth}
        svgElement={stageSvgRef.current}
      />
    </StudioLayout>
  );
}
