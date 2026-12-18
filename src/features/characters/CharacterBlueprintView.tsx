import { Moon, SlidersHorizontal, Sun, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '../../components/Button';
import { Select } from '../../components/Select';
import { CHARACTER_TEST_CLIPS, type CharacterTestClipId } from '../../data/characterTestMotion';
import { useTheme } from '../../hooks/useTheme';
import { useTimelinePlayback } from '../../hooks/useTimelinePlayback';
import type { CharacterRigSpec } from '../../types/character';
import type { AppPage, MotionLabTab, StageBackgroundMode } from '../../types/pipeline';
import { SvgCharacterStage } from '../character/SvgCharacterStage';
import { CharacterImportPanel } from './CharacterImportPanel';
import { CharacterInspectorPanel } from './CharacterInspectorPanel';
import { CharacterRosterRail } from './CharacterRosterRail';
import { CharacterTestCapsule, type ExpressionChoice } from './CharacterTestCapsule';

interface CharacterBlueprintViewProps {
  characters: CharacterRigSpec[];
  selectedCharacterId: string;
  onSelectAndUse: (id: string) => void;
  onSaveCustomCharacter: (rig: CharacterRigSpec) => Promise<CharacterRigSpec>;
  onDeleteCustomCharacter: (id: string) => Promise<void>;
  onNavigate: (page: AppPage, tab?: MotionLabTab) => void;
}

export function CharacterBlueprintView({
  characters,
  selectedCharacterId,
  onSelectAndUse,
  onSaveCustomCharacter,
  onDeleteCustomCharacter,
  onNavigate,
}: CharacterBlueprintViewProps) {
  const { theme, toggleTheme } = useTheme();
  const [stageBg, setStageBg] = useState<StageBackgroundMode>('paper');
  const [testClipId, setTestClipId] = useState<CharacterTestClipId>('gesture_showcase');
  const [exprChoice, setExprChoice] = useState<ExpressionChoice>('auto');
  const [volume3D, setVolume3D] = useState(true);
  const [desktopInspectorOpen, setDesktopInspectorOpen] = useState(true);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);
  const [importDrawerOpen, setImportDrawerOpen] = useState(false);

  const activeTestClip =
    CHARACTER_TEST_CLIPS.find((c) => c.id === testClipId) ?? CHARACTER_TEST_CLIPS[0];
  const testPlayback = useTimelinePlayback(activeTestClip.duration);

  useEffect(() => {
    testPlayback.seek(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTestClip.id]);

  const activeRig = characters.find((c) => c.id === selectedCharacterId) ?? characters[0];
  const isLayeredAsset = Boolean(activeRig.layered_svg_url);

  useEffect(() => {
    setExprChoice('auto');
  }, [activeRig.id]);

  const inspectorNode = (
    <CharacterInspectorPanel
      activeRig={activeRig}
      onSaveCustomCharacter={onSaveCustomCharacter}
      onOpenImport={() => setImportDrawerOpen(true)}
    />
  );

  return (
    <div className="flex-1 min-h-0 w-full flex flex-col overflow-hidden bg-[var(--vd-canvas)]">
      {/* Slim Full-Bleed Action Bar (40px) */}
      <div className="h-10 shrink-0 px-4 border-b border-[var(--vd-border)] bg-[var(--vd-surface)] flex items-center justify-between gap-3 overflow-hidden">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-semibold text-[var(--vd-ink)] whitespace-nowrap shrink-0">
            角色资产库
          </span>
          <span aria-hidden="true" className="text-[var(--vd-border-strong)] shrink-0">
            /
          </span>
          <span className="text-xs text-[var(--vd-ink-muted)] truncate">
            {activeRig.name} · {activeRig.styleTag}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div className="md:hidden">
            <Select
              ariaLabel="切换角色"
              align="right"
              menuMinWidth={190}
              value={activeRig.id}
              onChange={onSelectAndUse}
              options={characters.map((c) => ({ value: c.id, label: c.name, meta: c.styleTag }))}
            />
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'light' ? '切换深色主题' : '切换浅色主题'}
            className="inline-flex items-center justify-center w-7 h-7 rounded-md text-[var(--vd-ink-muted)] hover:text-[var(--vd-ink)] hover:bg-[var(--vd-surface-muted)] transition-colors cursor-pointer shrink-0"
          >
            {theme === 'light' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => setDesktopInspectorOpen((v) => !v)}
            aria-label={desktopInspectorOpen ? '收起资产检查器' : '展开资产检查器'}
            className={`hidden lg:inline-flex items-center justify-center w-7 h-7 rounded-md transition-colors cursor-pointer shrink-0 ${
              desktopInspectorOpen
                ? 'bg-[var(--vd-accent-soft)] text-[var(--vd-accent)]'
                : 'text-[var(--vd-ink-muted)] hover:text-[var(--vd-ink)] hover:bg-[var(--vd-surface-muted)]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setMobileInspectorOpen(true)}
            aria-label="打开资产检查器"
            className="lg:hidden inline-flex items-center justify-center w-7 h-7 rounded-md text-[var(--vd-ink-muted)] hover:text-[var(--vd-ink)] hover:bg-[var(--vd-surface-muted)] transition-colors cursor-pointer shrink-0"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </button>

          <span aria-hidden="true" className="h-4 w-px bg-[var(--vd-border)] mx-0.5 hidden sm:inline-block" />

          <Button
            variant="primary"
            size="sm"
            onClick={() => onNavigate('studio')}
            className="h-7 px-3 rounded-md text-xs whitespace-nowrap"
          >
            应用到工作台
          </Button>
        </div>
      </div>

      {/* Main Seamless 3-Pane Asset Workstation */}
      <div className="flex-1 min-h-0 flex w-full overflow-hidden relative">
        <CharacterRosterRail
          characters={characters}
          activeRigId={activeRig.id}
          onSelect={onSelectAndUse}
          onDeleteCustom={onDeleteCustomCharacter}
          onOpenImport={() => setImportDrawerOpen(true)}
        />

        <div className="flex-1 min-w-0 min-h-0 relative flex flex-col overflow-hidden">
          <SvgCharacterStage
            bare
            rig={activeRig}
            frames={activeTestClip.frames}
            currentTime={testPlayback.currentTime}
            springFollow={true}
            stageBg={stageBg}
            onChangeStageBg={setStageBg}
            enableVolume3D={volume3D}
            expressionOverride={
              isLayeredAsset ? (exprChoice === 'auto' ? undefined : exprChoice) : undefined
            }
          />

          <CharacterTestCapsule
            isPlaying={testPlayback.isPlaying}
            currentTime={testPlayback.currentTime}
            testClipId={testClipId}
            isLayeredAsset={isLayeredAsset}
            exprChoice={exprChoice}
            volume3D={volume3D}
            onTogglePlay={testPlayback.togglePlay}
            onChangeClip={setTestClipId}
            onChangeExpr={setExprChoice}
            onToggleVolume3D={() => setVolume3D((v) => !v)}
          />
        </div>

        {desktopInspectorOpen && (
          <aside
            aria-label="资产属性检查器"
            className="hidden lg:flex w-[300px] xl:w-[320px] min-w-0 shrink-0 h-full border-l border-[var(--vd-border)] bg-[var(--vd-surface)] flex-col overflow-hidden"
          >
            <div className="h-9 px-4 border-b border-[var(--vd-border)] flex items-center justify-between shrink-0">
              <span className="text-[11px] font-semibold text-[var(--vd-ink-muted)] tracking-wide">
                资产属性检查器
              </span>
              <button
                type="button"
                onClick={() => setDesktopInspectorOpen(false)}
                aria-label="收起属性检查器"
                className="inline-flex items-center justify-center w-6 h-6 rounded-md text-[var(--vd-ink-muted)] hover:text-[var(--vd-ink)] hover:bg-[var(--vd-surface-muted)] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            {inspectorNode}
          </aside>
        )}

        {mobileInspectorOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex justify-end bg-black/35 backdrop-blur-xs">
            <div className="w-[320px] max-w-[92vw] h-full bg-[var(--vd-surface)] border-l border-[var(--vd-border)] flex flex-col shadow-[var(--vd-shadow-lg)]">
              <div className="h-10 px-4 border-b border-[var(--vd-border)] flex items-center justify-between shrink-0">
                <span className="text-xs font-semibold text-[var(--vd-ink)]">资产属性检查器</span>
                <button
                  type="button"
                  onClick={() => setMobileInspectorOpen(false)}
                  aria-label="关闭属性检查器"
                  className="inline-flex items-center justify-center w-7 h-7 rounded-md text-[var(--vd-ink-muted)] hover:text-[var(--vd-ink)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {inspectorNode}
            </div>
          </div>
        )}

        {importDrawerOpen && (
          <div
            className="fixed inset-0 z-50 flex justify-end bg-black/35 backdrop-blur-xs"
            onClick={() => setImportDrawerOpen(false)}
          >
            <div
              className="w-[460px] max-w-[94vw] h-full bg-[var(--vd-surface)] border-l border-[var(--vd-border)] flex flex-col shadow-[var(--vd-shadow-lg)]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="h-11 px-5 border-b border-[var(--vd-border)] flex items-center justify-between shrink-0">
                <span className="text-xs font-semibold text-[var(--vd-ink)]">
                  导入自定义角色资产（JSON / 分层 SVG）
                </span>
                <button
                  type="button"
                  onClick={() => setImportDrawerOpen(false)}
                  aria-label="关闭导入抽屉"
                  className="inline-flex items-center justify-center w-7 h-7 rounded-md text-[var(--vd-ink-muted)] hover:text-[var(--vd-ink)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 min-h-0 overflow-y-auto p-5">
                <CharacterImportPanel
                  activeRig={activeRig}
                  onImportComplete={async (rig) => {
                    const saved = await onSaveCustomCharacter(rig);
                    setImportDrawerOpen(false);
                    return saved;
                  }}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
