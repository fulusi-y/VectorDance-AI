import { Button } from '../components/Button';
import { DismissibleTip } from '../components/DismissibleTip';
import { GUIDE_TIPS } from '../data/guideTips';
import { CharacterBlueprintView } from '../features/characters/CharacterBlueprintView';
import type { useDismissibleTips } from '../hooks/useDismissibleTips';
import type { useMotionPipeline } from '../hooks/useMotionPipeline';
import type { AppPage, MotionLabTab } from '../types/pipeline';

interface CharacterLibraryPageProps {
  pipeline: ReturnType<typeof useMotionPipeline>;
  tips: ReturnType<typeof useDismissibleTips>;
  onNavigate: (page: AppPage, tab?: MotionLabTab) => void;
}

export function CharacterLibraryPage({
  pipeline,
  tips,
  onNavigate,
}: CharacterLibraryPageProps) {
  const tip = GUIDE_TIPS.character_retarget;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold tracking-tight text-[var(--vd-ink)]">
            角色模板与骨骼资产库
          </h1>
          <p className="text-sm text-[var(--vd-ink-muted)] mt-1">
            独立管理标准 2D 矢量角色（vd-character-rig/1.0），支持内置手势/脚尖/转身测验及自定义 SVG 槽位导入
          </p>
        </div>

        <Button variant="secondary" size="sm" onClick={() => onNavigate('studio')}>
          在工作台中使用当前角色
        </Button>
      </div>

      <DismissibleTip
        title={tip.title}
        body={tip.body}
        visible={tips.isVisible(tip.id)}
        onDismiss={() => tips.dismissTip(tip.id)}
      />

      <CharacterBlueprintView
        characters={pipeline.availableCharacters}
        selectedCharacterId={pipeline.selectedCharacterId}
        onSelectAndUse={pipeline.setSelectedCharacterId}
        onSaveCustomCharacter={pipeline.saveCustomCharacter}
        onDeleteCustomCharacter={pipeline.deleteCustomCharacter}
        onNavigate={onNavigate}
      />
    </div>
  );
}
