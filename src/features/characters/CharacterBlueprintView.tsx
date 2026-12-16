import { Check, Download, Pause, Play, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '../../components/Button';
import { SegmentedControl } from '../../components/SegmentedControl';
import { SliderField } from '../../components/SliderField';
import { CHARACTER_TEST_CLIPS, type CharacterTestClipId } from '../../data/characterTestMotion';
import { useTimelinePlayback } from '../../hooks/useTimelinePlayback';
import { CHARACTER_SLOT_SPEC } from '../../lib/characterExtensions';
import { buildTemplateRigJson, CHARACTER_SCHEMA_VERSION } from '../../lib/characterSchema';
import type { CharacterRigSpec, GarmentStyle, HairStyle } from '../../types/character';
import type { AppPage, MotionLabTab, StageBackgroundMode } from '../../types/pipeline';
import { downloadTextFile, formatTimecode } from '../../utils/formatters';
import { SvgCharacterStage } from '../character/SvgCharacterStage';
import { CharacterImportPanel } from './CharacterImportPanel';

interface CharacterBlueprintViewProps {
  characters: CharacterRigSpec[];
  selectedCharacterId: string;
  onSelectAndUse: (id: string) => void;
  onSaveCustomCharacter: (rig: CharacterRigSpec) => Promise<CharacterRigSpec>;
  onDeleteCustomCharacter: (id: string) => Promise<void>;
  onNavigate: (page: AppPage, tab?: MotionLabTab) => void;
}

type InspectorTab = 'spec' | 'import' | 'extensions';

const GARMENT_LABELS: Record<GarmentStyle, string> = {
  cropped_studio: '现代舞修身舞衣',
  street_jacket: '街头夹克工装裤',
  silk_hanfu: '古典交领舞裙',
  chibi_tunic: '舞台翻领短裙',
  mecha_chassis: '几何机械装甲',
};

const HAIR_LABELS: Record<HairStyle, string> = {
  high_ponytail: '利落高马尾',
  short_layered: '层次短发',
  classic_bun: '盘发发簪',
  bob_bangs: '齐刘海波波头',
  mecha_crest: '几何阻尼天线',
};

export function CharacterBlueprintView({
  characters,
  selectedCharacterId,
  onSelectAndUse,
  onSaveCustomCharacter,
  onDeleteCustomCharacter,
  onNavigate,
}: CharacterBlueprintViewProps) {
  const [stageBg, setStageBg] = useState<StageBackgroundMode>('paper');
  const [activeTab, setActiveTab] = useState<InspectorTab>('spec');
  const [testClipId, setTestClipId] = useState<CharacterTestClipId>('gesture_showcase');

  const activeTestClip =
    CHARACTER_TEST_CLIPS.find((c) => c.id === testClipId) ?? CHARACTER_TEST_CLIPS[0];
  const testPlayback = useTimelinePlayback(activeTestClip.duration);

  useEffect(() => {
    testPlayback.seek(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTestClip.id]);

  const activeRig: CharacterRigSpec =
    characters.find((c) => c.id === selectedCharacterId) ?? characters[0];

  // Quick customizer state initialized from activeRig
  const [customName, setCustomName] = useState(`${activeRig.name} · 定制版`);
  const [customGarment, setCustomGarment] = useState<GarmentStyle>(
    activeRig.appearance?.garment ?? 'cropped_studio'
  );
  const [customHair, setCustomHair] = useState<HairStyle>(
    activeRig.appearance?.hairStyle ?? 'high_ponytail'
  );
  const [customPrimary, setCustomPrimary] = useState(activeRig.palette.primary);
  const [customSecondary, setCustomSecondary] = useState(activeRig.palette.secondary);
  const [customHairColor, setCustomHairColor] = useState(activeRig.palette.hair);
  const [customHandScale, setCustomHandScale] = useState(activeRig.appearance?.handScale ?? 1.15);
  const [isSavingCustom, setIsSavingCustom] = useState(false);

  useEffect(() => {
    setCustomName(`${activeRig.name.replace(/ · 定制版$/, '')} · 定制版`);
    setCustomGarment(activeRig.appearance?.garment ?? 'cropped_studio');
    setCustomHair(activeRig.appearance?.hairStyle ?? 'high_ponytail');
    setCustomPrimary(activeRig.palette.primary);
    setCustomSecondary(activeRig.palette.secondary);
    setCustomHairColor(activeRig.palette.hair);
    setCustomHandScale(activeRig.appearance?.handScale ?? 1.15);
  }, [activeRig]);

  const handleSaveCustomized = async () => {
    setIsSavingCustom(true);
    try {
      const cloned: CharacterRigSpec = {
        ...activeRig,
        id: `custom_${Date.now()}`,
        schema_version: CHARACTER_SCHEMA_VERSION,
        isCustom: true,
        name: customName.trim() || `${activeRig.name} · 定制版`,
        subtitle: `${GARMENT_LABELS[customGarment]} · ${HAIR_LABELS[customHair]}`,
        styleTag: '自定义造型',
        palette: {
          ...activeRig.palette,
          primary: customPrimary,
          secondary: customSecondary,
          hair: customHairColor,
        },
        appearance: {
          ...activeRig.appearance,
          garment: customGarment,
          hairStyle: customHair,
          handScale: customHandScale,
          showFaceDetails: customGarment !== 'mecha_chassis',
        },
      };
      await onSaveCustomCharacter(cloned);
      setActiveTab('spec');
    } finally {
      setIsSavingCustom(false);
    }
  };

  return (
    <div className="grid lg:grid-cols-12 gap-6 items-start">
      {/* Left: Character selector list + Rig Schema / Import / Extension Workbench */}
      <div className="lg:col-span-7 space-y-5">
        <div className="grid sm:grid-cols-2 gap-3.5">
          {characters.map((char) => {
            const active = char.id === activeRig.id;
            return (
              <div
                key={char.id}
                onClick={() => onSelectAndUse(char.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectAndUse(char.id);
                  }
                }}
                className={`p-4 rounded-xl border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--vd-surface)] border-[var(--vd-accent)]'
                    : 'bg-[var(--vd-surface)] border-[var(--vd-border)] hover:border-[var(--vd-ink-muted)]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-[var(--vd-ink)] truncate">
                      {char.name}
                    </h3>
                    <p className="text-xs text-[var(--vd-ink-muted)] mt-0.5 truncate">
                      {char.styleTag} · 策略 {char.retarget_profile}
                      {char.isCustom ? ' · 已导入' : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {char.isCustom && (
                      <button
                        type="button"
                        aria-label={`删除自定义角色 ${char.name}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteCustomCharacter(char.id);
                        }}
                        className="p-1 rounded text-[var(--vd-ink-muted)] hover:text-[var(--vd-danger)] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {active && <Check className="w-4 h-4 text-[var(--vd-accent)] mt-0.5" />}
                  </div>
                </div>
                <p className="text-xs text-[var(--vd-ink-muted)] mt-2.5 leading-relaxed line-clamp-2">
                  {char.notes}
                </p>
              </div>
            );
          })}
        </div>

        {/* Focused 3-Tab Rig Workbench */}
        <section className="p-5 rounded-xl bg-[var(--vd-surface)] border border-[var(--vd-border)] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SegmentedControl
              ariaLabel="角色规范与导入工具"
              value={activeTab}
              onChange={setActiveTab}
              options={[
                { value: 'spec', label: '骨骼与造型规范' },
                { value: 'import', label: '导入角色 (JSON/SVG)' },
                { value: 'extensions', label: '定制与扩展点' },
              ]}
            />

            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => downloadTextFile(`${activeRig.id}.rig.json`, buildTemplateRigJson(activeRig))}
              >
                <Download className="w-3.5 h-3.5" />
                <span>导出 Rig</span>
              </Button>
              <Button variant="primary" size="sm" onClick={() => onNavigate('studio')}>
                应用到工作台
              </Button>
            </div>
          </div>

          {activeTab === 'spec' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-base font-semibold text-[var(--vd-ink)]">
                  {activeRig.name} · Rig 参数总览
                </h2>
                <span className="font-mono-tabular text-xs text-[var(--vd-ink-muted)]">
                  {activeRig.schema_version || CHARACTER_SCHEMA_VERSION}
                </span>
              </div>

              <div className="grid sm:grid-cols-5 gap-4 py-3 border-y border-[var(--vd-border)] text-xs">
                <div>
                  <span className="text-[var(--vd-ink-muted)]">头部半径</span>
                  <p className="font-mono-tabular text-sm font-semibold mt-0.5">
                    {activeRig.proportions.headRadius}px
                  </p>
                </div>
                <div>
                  <span className="text-[var(--vd-ink-muted)]">躯干长度</span>
                  <p className="font-mono-tabular text-sm font-semibold mt-0.5">
                    {activeRig.proportions.torsoHeight}px
                  </p>
                </div>
                <div>
                  <span className="text-[var(--vd-ink-muted)]">上肢总长</span>
                  <p className="font-mono-tabular text-sm font-semibold mt-0.5">
                    {activeRig.proportions.upperArmLength + activeRig.proportions.forearmLength}px
                  </p>
                </div>
                <div>
                  <span className="text-[var(--vd-ink-muted)]">下肢总长</span>
                  <p className="font-mono-tabular text-sm font-semibold mt-0.5">
                    {activeRig.proportions.thighLength + activeRig.proportions.shinLength}px
                  </p>
                </div>
                <div>
                  <span className="text-[var(--vd-ink-muted)]">手势清晰倍率</span>
                  <p className="font-mono-tabular text-sm font-semibold mt-0.5">
                    {(activeRig.appearance?.handScale ?? 1.15).toFixed(2)}x
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-[var(--vd-ink-muted)]">
                  服饰裁剪 · 遮挡层级与防穿模规则
                </h3>
                <ul className="space-y-1.5 text-xs text-[var(--vd-ink)]">
                  {activeRig.zOrderRules.map((rule, i) => (
                    <li key={i} className="py-1 border-b border-[var(--vd-border)] last:border-b-0">
                      {rule}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {activeTab === 'import' && (
            <CharacterImportPanel
              activeRig={activeRig}
              onImportComplete={onSaveCustomCharacter}
            />
          )}

          {activeTab === 'extensions' && (
            <div className="space-y-5">
              {/* Quick Clone & Wardrobe/Color/Hand Customizer */}
              <div className="space-y-3 pb-4 border-b border-[var(--vd-border)]">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[var(--vd-ink)]">
                    基于当前骨骼定制造型并保存为新角色
                  </h3>
                  <Button
                    variant="primary"
                    size="sm"
                    disabled={isSavingCustom}
                    onClick={handleSaveCustomized}
                  >
                    {isSavingCustom ? '保存中…' : '另存为新角色'}
                  </Button>
                </div>

                <div className="grid sm:grid-cols-3 gap-3 text-xs">
                  <label className="space-y-1 block">
                    <span className="text-[var(--vd-ink-muted)] block">角色名称</span>
                    <input
                      type="text"
                      value={customName}
                      onChange={(e) => setCustomName(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-md bg-[var(--vd-canvas)] border border-[var(--vd-border)] text-[var(--vd-ink)]"
                    />
                  </label>

                  <label className="space-y-1 block">
                    <span className="text-[var(--vd-ink-muted)] block">服装版型</span>
                    <select
                      value={customGarment}
                      onChange={(e) => setCustomGarment(e.target.value as GarmentStyle)}
                      className="w-full px-2.5 py-1.5 rounded-md bg-[var(--vd-canvas)] border border-[var(--vd-border)] text-[var(--vd-ink)] cursor-pointer"
                    >
                      {(Object.keys(GARMENT_LABELS) as GarmentStyle[]).map((g) => (
                        <option key={g} value={g}>
                          {GARMENT_LABELS[g]}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1 block">
                    <span className="text-[var(--vd-ink-muted)] block">发型设计</span>
                    <select
                      value={customHair}
                      onChange={(e) => setCustomHair(e.target.value as HairStyle)}
                      className="w-full px-2.5 py-1.5 rounded-md bg-[var(--vd-canvas)] border border-[var(--vd-border)] text-[var(--vd-ink)] cursor-pointer"
                    >
                      {(Object.keys(HAIR_LABELS) as HairStyle[]).map((h) => (
                        <option key={h} value={h}>
                          {HAIR_LABELS[h]}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="grid sm:grid-cols-4 gap-3 items-center text-xs">
                  <label className="flex items-center gap-2">
                    <input
                      type="color"
                      value={customPrimary}
                      onChange={(e) => setCustomPrimary(e.target.value)}
                      className="w-7 h-7 rounded border border-[var(--vd-border)] cursor-pointer"
                    />
                    <span className="text-[var(--vd-ink-muted)]">主服装色</span>
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="color"
                      value={customSecondary}
                      onChange={(e) => setCustomSecondary(e.target.value)}
                      className="w-7 h-7 rounded border border-[var(--vd-border)] cursor-pointer"
                    />
                    <span className="text-[var(--vd-ink-muted)]">撞色辅色</span>
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="color"
                      value={customHairColor}
                      onChange={(e) => setCustomHairColor(e.target.value)}
                      className="w-7 h-7 rounded border border-[var(--vd-border)] cursor-pointer"
                    />
                    <span className="text-[var(--vd-ink-muted)]">发色</span>
                  </label>
                  <div>
                    <SliderField
                      id="custom-hand-scale"
                      label="手型放大"
                      value={customHandScale}
                      min={0.9}
                      max={1.45}
                      step={0.05}
                      displayValue={`${customHandScale.toFixed(2)}x`}
                      onChange={setCustomHandScale}
                    />
                  </div>
                </div>
              </div>

              {/* Semantic SVG Slot & Plugin Extension Registry Spec */}
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-[var(--vd-ink-muted)]">
                  标准扩展点清单（SVG 图层绑定槽位与重定向钩子）
                </h3>
                <div className="divide-y divide-[var(--vd-border)] border border-[var(--vd-border)] rounded-lg text-xs max-h-52 overflow-y-auto">
                  {CHARACTER_SLOT_SPEC.map((item) => (
                    <div key={item.slot} className="px-3 py-2 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <span className="font-mono-tabular font-medium text-[var(--vd-ink)]">
                          {item.label}
                        </span>
                        <p className="text-[11px] text-[var(--vd-ink-muted)] truncate">
                          {item.anchorRule}
                        </p>
                      </div>
                      <span className="text-[11px] text-[var(--vd-ink-muted)] shrink-0">
                        {item.requiredForSvg ? 'SVG 必需' : '可选覆盖'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Right: Standalone built-in Character Test Stage (decoupled from Studio runs) */}
      <div className="lg:col-span-5 space-y-3">
        <div className="p-3 rounded-xl bg-[var(--vd-surface)] border border-[var(--vd-border)] flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={testPlayback.togglePlay}
              aria-label={testPlayback.isPlaying ? '暂停测试动作' : '播放测试动作'}
              className="w-8 h-8 rounded-lg bg-[var(--vd-accent)] text-white flex items-center justify-center hover:bg-[var(--vd-accent-hover)] transition-colors cursor-pointer shrink-0"
            >
              {testPlayback.isPlaying ? (
                <Pause className="w-3.5 h-3.5" />
              ) : (
                <Play className="w-3.5 h-3.5 ml-0.5" />
              )}
            </button>
            <span className="font-mono-tabular text-xs text-[var(--vd-ink-muted)] shrink-0">
              {formatTimecode(testPlayback.currentTime)}
            </span>
          </div>

          <select
            aria-label="选择角色标准测试动作"
            value={testClipId}
            onChange={(e) => setTestClipId(e.target.value as CharacterTestClipId)}
            className="text-xs font-medium text-[var(--vd-ink)] bg-[var(--vd-canvas)] border border-[var(--vd-border)] rounded-lg px-2.5 py-1.5 cursor-pointer min-w-0 flex-1 max-w-[240px]"
          >
            {CHARACTER_TEST_CLIPS.map((clip) => (
              <option key={clip.id} value={clip.id}>
                {clip.label}
              </option>
            ))}
          </select>
        </div>

        <div className="h-[520px]">
          <SvgCharacterStage
            rig={activeRig}
            frames={activeTestClip.frames}
            currentTime={testPlayback.currentTime}
            springFollow={true}
            stageBg={stageBg}
            onChangeStageBg={setStageBg}
          />
        </div>
      </div>
    </div>
  );
}
