import { Bone } from 'lucide-react';
import { useMemo, useState } from 'react';
import { SegmentedControl } from '../../components/SegmentedControl';
import { applyRigFrameExtensions } from '../../lib/characterExtensions';
import type { CharacterRigSpec, SvgSlotPart, SvgSlotPathPrimitive } from '../../types/character';
import type { HandGesture, MotionFrame } from '../../types/motion';
import type { StageBackgroundMode } from '../../types/pipeline';
import { type SpringState } from '../../utils/bezierSpring';
import { formatAngle } from '../../utils/formatters';
import { sampleMotionFrameAtTime } from '../../utils/interpolation';
import { solveCharacterKinematics, type Point2D } from '../../utils/kinematics';
import {
  buildHeadPrimitives,
  buildHandPrimitives,
  buildShoePath,
  buildTaperedLimbPath,
  buildTorsoGarmentLayers,
  lerpPoint,
} from '../../utils/rigGeometry';
import type { ExpressionMood } from '@vectordance/character-engine';
import { LayeredSvgCanvas } from './LayeredSvgCanvas';

interface SvgCharacterStageProps {
  rig: CharacterRigSpec;
  frames: MotionFrame[];
  currentTime: number;
  springFollow: boolean;
  stageBg: StageBackgroundMode;
  onChangeStageBg: (bg: StageBackgroundMode) => void;
  svgRef?: React.RefObject<SVGSVGElement | null>;
  /** Full-bleed chromeless mode with floating frosted controls (used inside Studio workbench) */
  bare?: boolean;
  /** Optional expression mood preview override for layered original SVG characters */
  expressionOverride?: ExpressionMood;
  /** Enables 2.5D cylindrical shading, AO contact shadows, and parallax on layered rigs */
  enableVolume3D?: boolean;
}

type LimbKey = 'left_leg' | 'right_leg' | 'left_arm' | 'right_arm';

function renderSlotPrimitives(paths: SvgSlotPathPrimitive[], keyPrefix: string) {
  return paths.map((prim, idx) => (
    <path
      key={`${keyPrefix}-${idx}`}
      d={prim.d}
      fill={prim.fill ?? 'none'}
      stroke={prim.stroke ?? 'none'}
      strokeWidth={prim.strokeWidth ?? 1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      opacity={prim.opacity ?? 1}
    />
  ));
}

function renderCustomSegmentSlot(
  slot: SvgSlotPart,
  a: Point2D,
  b: Point2D,
  keyPrefix: string
) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.max(1, Math.hypot(dx, dy));
  const deg = (Math.atan2(dy, dx) * 180) / Math.PI - 90;
  const s = (len / Math.max(1, slot.viewBox[1])) * (slot.scale ?? 1);
  return (
    <g
      key={keyPrefix}
      transform={`translate(${a.x.toFixed(1)}, ${a.y.toFixed(1)}) rotate(${deg.toFixed(1)}) scale(${s.toFixed(3)}) translate(${-slot.pivot[0]}, ${-slot.pivot[1]})`}
    >
      {renderSlotPrimitives(slot.paths, keyPrefix)}
    </g>
  );
}

function renderHand(
  x: number,
  y: number,
  angleDeg: number,
  gesture: HandGesture,
  rig: CharacterRigSpec,
  keyPrefix: string,
  side: 'left' | 'right',
  torsoScale: number
) {
  const handScale = rig.appearance?.handScale ?? 1.15;
  const flipX = (side === 'left' ? -1 : 1) * (torsoScale >= 0 ? 1 : -1);
  const customHandSlot = rig.custom_slots?.[`hand_${gesture}` as keyof typeof rig.custom_slots];

  if (customHandSlot) {
    const s = ((22 * handScale) / Math.max(1, customHandSlot.viewBox[0])) * (customHandSlot.scale ?? 1);
    return (
      <g
        transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)}) rotate(${(-angleDeg).toFixed(1)}) scale(${(flipX * s).toFixed(3)}, ${s.toFixed(3)}) translate(${-customHandSlot.pivot[0]}, ${-customHandSlot.pivot[1]})`}
      >
        {renderSlotPrimitives(customHandSlot.paths, keyPrefix)}
      </g>
    );
  }

  const prims = buildHandPrimitives(gesture, rig.palette.skin, rig.palette.ink);
  return (
    <g
      transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)}) rotate(${(-angleDeg).toFixed(1)}) scale(${(flipX * handScale).toFixed(2)}, ${handScale.toFixed(2)})`}
    >
      {renderSlotPrimitives(prims, keyPrefix)}
    </g>
  );
}

export function SvgCharacterStage({
  rig,
  frames,
  currentTime,
  springFollow,
  stageBg,
  onChangeStageBg,
  svgRef,
  bare = false,
  expressionOverride,
  enableVolume3D = true,
}: SvgCharacterStageProps) {
  const [showRigOverlay, setShowRigOverlay] = useState(false);

  const sampledFrame = useMemo(
    () => sampleMotionFrameAtTime(frames, currentTime),
    [frames, currentTime]
  );

  const activeFrame = useMemo(
    () => (sampledFrame ? applyRigFrameExtensions(sampledFrame, rig) : null),
    [sampledFrame, rig]
  );

  const spring: SpringState = useMemo(() => {
    if (!activeFrame || !springFollow || !rig.spring.enabled || frames.length < 2) {
      return { offsetX: 0, offsetY: 0, velocityX: 0, velocityY: 0 };
    }
    const lookbackDt = 0.06;
    const prevFrame = sampleMotionFrameAtTime(frames, Math.max(0, currentTime - lookbackDt));
    if (!prevFrame) {
      return { offsetX: 0, offsetY: 0, velocityX: 0, velocityY: 0 };
    }
    const vx = (activeFrame.root.x - prevFrame.root.x) / lookbackDt;
    const vy = (activeFrame.root.y - prevFrame.root.y) / lookbackDt;
    const compliance = 110 / Math.max(40, rig.spring.stiffness);
    const offsetX = Math.max(-32, Math.min(32, -vx * 45 * compliance));
    const offsetY = Math.max(-20, Math.min(20, -vy * 36 * compliance));
    return { offsetX, offsetY, velocityX: vx, velocityY: vy };
  }, [activeFrame, frames, currentTime, springFollow, rig.spring.enabled, rig.spring.stiffness]);

  const pose = useMemo(() => {
    if (!activeFrame) return null;
    return solveCharacterKinematics(activeFrame, rig, 400, 440);
  }, [activeFrame, rig]);

  const { backLimbs, frontLimbs } = useMemo(() => {
    const depths = activeFrame?.limb_depths;
    const items: Array<{ key: LimbKey; z: number }> = [
      { key: 'left_leg', z: depths?.left_leg ?? 0.02 },
      { key: 'right_leg', z: depths?.right_leg ?? -0.02 },
      { key: 'left_arm', z: depths?.left_arm ?? 0.02 },
      { key: 'right_arm', z: depths?.right_arm ?? -0.02 },
    ];
    items.sort((a, b) => b.z - a.z);
    return {
      backLimbs: items.filter((it) => it.z > 0.025).map((it) => it.key),
      frontLimbs: items.filter((it) => it.z <= 0.025).map((it) => it.key),
    };
  }, [activeFrame?.limb_depths]);

  const stageBgClass =
    stageBg === 'transparent'
      ? 'stage-checkerboard bg-[var(--vd-canvas)]'
      : stageBg === 'obsidian'
      ? 'bg-[#0E1014]'
      : 'bg-[var(--vd-stage-paper)]';

  const p = rig.proportions;
  const pal = rig.palette;
  const garment = rig.appearance?.garment ?? 'cropped_studio';
  const trouserRatio = rig.appearance?.trouserLength ?? 0.9;
  const clampedCount = activeFrame?.clamped_joints?.length ?? 0;

  const renderArm = (side: 'left' | 'right') => {
    if (!pose) return null;
    const shoulder = side === 'left' ? pose.leftShoulder : pose.rightShoulder;
    const elbow = side === 'left' ? pose.leftElbow : pose.rightElbow;
    const wrist = side === 'left' ? pose.leftWrist : pose.rightWrist;
    const handDeg = side === 'left' ? pose.leftHandDeg : pose.rightHandDeg;
    const gesture = side === 'left' ? pose.leftHandGesture : pose.rightHandGesture;

    const rSh = p.limbThickness * 0.44;
    const rEl = p.limbThickness * 0.36;
    const rWr = p.limbThickness * 0.28;

    const hasSleeve =
      garment === 'street_jacket' || garment === 'silk_hanfu' || garment === 'mecha_chassis';
    const upperFill =
      garment === 'street_jacket'
        ? pal.secondary
        : garment === 'silk_hanfu' || garment === 'mecha_chassis'
        ? pal.primary
        : pal.skin;

    const cuffPt = lerpPoint(elbow, wrist, garment === 'silk_hanfu' ? 0.72 : 0.48);

    const upperPath = buildTaperedLimbPath(
      shoulder,
      elbow,
      garment === 'silk_hanfu' ? rSh * 1.1 : rSh,
      garment === 'silk_hanfu' ? rEl * 1.35 : rEl
    );
    const forePath = buildTaperedLimbPath(elbow, wrist, rEl, rWr);
    const useSeamlessSkinArm = !rig.custom_slots?.upper_arm && !rig.custom_slots?.forearm && !hasSleeve;

    return (
      <g key={`${side}_arm`}>
        {useSeamlessSkinArm ? (
          <>
            {/* Two-pass seamless outline-under-fill: eliminates hard black elbow cut seams */}
            <path d={upperPath} fill="none" stroke={pal.ink} strokeWidth="3.4" strokeLinejoin="round" strokeLinecap="round" />
            <circle cx={elbow.x} cy={elbow.y} r={rEl * 0.96} fill="none" stroke={pal.ink} strokeWidth="3.4" />
            <path d={forePath} fill="none" stroke={pal.ink} strokeWidth="3.4" strokeLinejoin="round" strokeLinecap="round" />
            <path d={upperPath} fill={upperFill} stroke="none" />
            <circle cx={elbow.x} cy={elbow.y} r={rEl * 0.98} fill={pal.skin} stroke="none" />
            <path d={forePath} fill={pal.skin} stroke="none" />
          </>
        ) : (
          <>
            {rig.custom_slots?.upper_arm ? (
              renderCustomSegmentSlot(rig.custom_slots.upper_arm, shoulder, elbow, `${side}-uarm`)
            ) : (
              <path
                d={upperPath}
                fill={upperFill}
                stroke={pal.ink}
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
            )}

            {rig.custom_slots?.forearm ? (
              renderCustomSegmentSlot(rig.custom_slots.forearm, elbow, wrist, `${side}-farm`)
            ) : hasSleeve ? (
              <>
                <path
                  d={forePath}
                  fill={garment === 'mecha_chassis' ? pal.secondary : pal.skin}
                  stroke={pal.ink}
                  strokeWidth="1.7"
                  strokeLinejoin="round"
                />
                {garment !== 'mecha_chassis' && (
                  <path
                    d={buildTaperedLimbPath(
                      elbow,
                      cuffPt,
                      garment === 'silk_hanfu' ? rEl * 1.38 : rEl * 1.08,
                      garment === 'silk_hanfu' ? rWr * 1.55 : rWr * 1.15
                    )}
                    fill={garment === 'silk_hanfu' ? pal.secondary : pal.primary}
                    stroke={pal.ink}
                    strokeWidth="1.6"
                  />
                )}
              </>
            ) : (
              <path
                d={forePath}
                fill={pal.skin}
                stroke={pal.ink}
                strokeWidth="1.7"
                strokeLinejoin="round"
              />
            )}
          </>
        )}

        {/* Sleeveless cap or shoulder seam accent */}
        {garment === 'cropped_studio' && (
          <circle cx={shoulder.x} cy={shoulder.y} r={rSh * 0.92} fill={pal.secondary} stroke={pal.ink} strokeWidth="1.5" />
        )}
        {garment === 'chibi_tunic' && (
          <path
            d={buildTaperedLimbPath(shoulder, lerpPoint(shoulder, elbow, 0.48), rSh * 1.15, rSh * 1.05)}
            fill={pal.secondary}
            stroke={pal.ink}
            strokeWidth="1.6"
          />
        )}

        {garment === 'mecha_chassis' && (
          <circle cx={elbow.x} cy={elbow.y} r={rEl * 0.95} fill={pal.accent} stroke={pal.ink} strokeWidth="1.5" />
        )}

        {renderHand(wrist.x, wrist.y, handDeg, gesture, rig, `${side}-hand`, side, pose.torsoScale)}
      </g>
    );
  };

  const renderLeg = (side: 'left' | 'right') => {
    if (!pose) return null;
    const hip = side === 'left' ? pose.leftHip : pose.rightHip;
    const knee = side === 'left' ? pose.leftKnee : pose.rightKnee;
    const ankle = side === 'left' ? pose.leftAnkle : pose.rightAnkle;
    const footTip = side === 'left' ? pose.leftFootTip : pose.rightFootTip;

    const rHip = p.limbThickness * 0.54;
    const rKnee = p.limbThickness * 0.42;
    const rAnk = p.limbThickness * 0.30;

    const cuffPt = lerpPoint(knee, ankle, trouserRatio);
    const isSkirtGarment = garment === 'chibi_tunic' || garment === 'mandarin_suit';
    const legSkinOrStocking = garment === 'chibi_tunic' ? '#FAF7F0' : pal.skin;
    const pantColor = isSkirtGarment ? legSkinOrStocking : pal.primary;
    const thighPath = buildTaperedLimbPath(
      hip,
      knee,
      garment === 'street_jacket' ? rHip * 1.12 : rHip,
      garment === 'street_jacket' ? rKnee * 1.18 : rKnee
    );
    const shinPath = buildTaperedLimbPath(knee, ankle, rKnee, rAnk);
    const useSeamlessLeg = !rig.custom_slots?.thigh && !rig.custom_slots?.shin && garment !== 'mecha_chassis';

    return (
      <g key={`${side}_leg`}>
        {useSeamlessLeg ? (
          <>
            {/* Two-pass seamless outline-under-fill: eliminates hard black knee cut seams */}
            <path d={thighPath} fill="none" stroke={pal.ink} strokeWidth="3.4" strokeLinejoin="round" strokeLinecap="round" />
            <circle cx={knee.x} cy={knee.y} r={rKnee * 0.98} fill="none" stroke={pal.ink} strokeWidth="3.4" />
            <path d={shinPath} fill="none" stroke={pal.ink} strokeWidth="3.4" strokeLinejoin="round" strokeLinecap="round" />
            <path d={thighPath} fill={pantColor} stroke="none" />
            <circle cx={knee.x} cy={knee.y} r={rKnee * 1.0} fill={pantColor} stroke="none" />
            <path d={shinPath} fill={legSkinOrStocking} stroke="none" />
            {!isSkirtGarment && (
              <path
                d={buildTaperedLimbPath(
                  knee,
                  cuffPt,
                  garment === 'street_jacket' ? rKnee * 1.18 : rKnee * 1.06,
                  garment === 'street_jacket' ? rAnk * 1.35 : rAnk * 1.18
                )}
                fill={pal.primary}
                stroke={pal.ink}
                strokeWidth="1.6"
              />
            )}
          </>
        ) : (
          <>
            {rig.custom_slots?.thigh ? (
              renderCustomSegmentSlot(rig.custom_slots.thigh, hip, knee, `${side}-thigh`)
            ) : (
              <path
                d={thighPath}
                fill={pantColor}
                stroke={pal.ink}
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
            )}

            {rig.custom_slots?.shin ? (
              renderCustomSegmentSlot(rig.custom_slots.shin, knee, ankle, `${side}-shin`)
            ) : (
              <>
                <path
                  d={shinPath}
                  fill={legSkinOrStocking}
                  stroke={pal.ink}
                  strokeWidth="1.7"
                  strokeLinejoin="round"
                />
                {!isSkirtGarment && (
                  <path
                    d={buildTaperedLimbPath(
                      knee,
                      cuffPt,
                      garment === 'street_jacket' ? rKnee * 1.18 : rKnee * 1.06,
                      garment === 'street_jacket' ? rAnk * 1.35 : rAnk * 1.18
                    )}
                    fill={garment === 'mecha_chassis' ? pal.secondary : pal.primary}
                    stroke={pal.ink}
                    strokeWidth="1.7"
                  />
                )}
              </>
            )}
          </>
        )}

        {garment === 'mecha_chassis' && (
          <circle cx={knee.x} cy={knee.y} r={rKnee * 0.95} fill={pal.accent} stroke={pal.ink} strokeWidth="1.5" />
        )}

        {/* Articulated shoe / foot silhouette */}
        {rig.custom_slots?.shoe ? (
          renderCustomSegmentSlot(rig.custom_slots.shoe, ankle, footTip, `${side}-shoe`)
        ) : (
          <path
            d={buildShoePath(ankle, footTip, rAnk)}
            fill={pal.footwear}
            stroke={pal.ink}
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
        )}
      </g>
    );
  };

  const renderLimb = (key: LimbKey) => {
    switch (key) {
      case 'left_leg':
        return renderLeg('left');
      case 'right_leg':
        return renderLeg('right');
      case 'left_arm':
        return renderArm('left');
      case 'right_arm':
        return renderArm('right');
    }
  };

  const torsoLayers = useMemo(() => {
    if (!pose) return null;
    return buildTorsoGarmentLayers(pose, rig, spring);
  }, [pose, rig, spring]);

  const headPrimitives = useMemo(() => {
    if (!pose) return null;
    return buildHeadPrimitives(rig, pose.facing, spring);
  }, [pose, rig, spring]);

  const shadowY = pose
    ? Math.max(pose.leftAnkle.y, pose.rightAnkle.y, pose.leftFootTip.y, pose.rightFootTip.y) + 6
    : 402;

  const bareGridStyle =
    bare && stageBg === 'paper'
      ? 'bg-[radial-gradient(rgba(17,19,24,0.065)_1px,transparent_1px)] [background-size:24px_24px]'
      : bare && stageBg === 'obsidian'
      ? 'bg-[radial-gradient(rgba(255,255,255,0.06)_1px,transparent_1px)] [background-size:24px_24px]'
      : '';

  const isDarkStage = stageBg === 'obsidian';

  return (
    <section
      aria-label={`${rig.name} 矢量角色驱动视口`}
      className={
        bare
          ? 'relative h-full w-full flex flex-col overflow-hidden'
          : 'h-full flex flex-col rounded-2xl bg-[var(--vd-surface)] border border-[var(--vd-border)] overflow-hidden'
      }
    >
      {/* Framed 44px Header (kept only for secondary pages where bare=false) */}
      {!bare && (
        <div className="h-11 px-3.5 border-b border-[var(--vd-border)] flex items-center justify-between gap-2 shrink-0 bg-[var(--vd-surface)]">
          <div className="flex items-center gap-2 min-w-0 text-xs">
            <span className="font-semibold text-[var(--vd-ink)] truncate">{rig.name}</span>
            <span aria-hidden="true" className="text-[var(--vd-border-strong)]">·</span>
            <span className="text-[var(--vd-ink-muted)] truncate hidden sm:inline">{rig.styleTag}</span>
            {clampedCount > 0 && (
              <>
                <span aria-hidden="true" className="text-[var(--vd-border-strong)]">·</span>
                <span className="text-[var(--vd-warning)] font-mono-tabular font-medium whitespace-nowrap">
                  限位 {clampedCount}
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <SegmentedControl
              ariaLabel="视口背景模式"
              size="sm"
              value={stageBg}
              onChange={onChangeStageBg}
              options={[
                { value: 'paper', label: '纸感' },
                { value: 'transparent', label: '透明' },
                { value: 'obsidian', label: '暗幕' },
              ]}
            />

            <button
              type="button"
              onClick={() => setShowRigOverlay((v) => !v)}
              title="显示 / 隐藏骨骼约束调试线"
              aria-label="显示骨骼约束调试线"
              className={`inline-flex items-center justify-center w-7 h-7 rounded-lg border transition-colors cursor-pointer shrink-0 ${
                showRigOverlay
                  ? 'bg-[var(--vd-accent-soft)] border-[var(--vd-accent)]/40 text-[var(--vd-accent)]'
                  : 'border-[var(--vd-border)] text-[var(--vd-ink-muted)] hover:text-[var(--vd-ink)] hover:bg-[var(--vd-surface-muted)]'
              }`}
            >
              <Bone className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Vector Character Viewport */}
      <div
        className={`relative flex-1 min-h-0 flex items-center justify-center transition-colors ${stageBgClass} ${bareGridStyle} ${
          bare ? 'p-4' : ''
        }`}
      >
        {/* Subtle Drafting Corner Marks matching VideoStagePanel */}
        {bare && (
          <div
            className={`pointer-events-none absolute inset-4 opacity-20 ${
              isDarkStage ? 'text-white' : 'text-[var(--vd-ink)]'
            }`}
            aria-hidden="true"
          >
            <span className="absolute top-0 left-0 w-3.5 h-3.5 border-t border-l border-current" />
            <span className="absolute top-0 right-0 w-3.5 h-3.5 border-t border-r border-current" />
            <span className="absolute bottom-0 left-0 w-3.5 h-3.5 border-b border-l border-current" />
            <span className="absolute bottom-0 right-0 w-3.5 h-3.5 border-b border-r border-current" />
          </div>
        )}

        {/* Frosted Floating HUD Control Island (Top) when bare=true */}
        {bare && (
          <div className="pointer-events-none absolute top-3 left-3 right-3 z-20 flex items-center justify-between gap-2">
            <div
              className={`pointer-events-auto inline-flex items-center gap-2 px-3 py-1.5 rounded-xl backdrop-blur-md border text-[11px] max-w-[60%] ${
                isDarkStage
                  ? 'bg-black/45 border-white/10 text-white/90'
                  : 'bg-[var(--vd-surface)]/80 border-[var(--vd-border)] text-[var(--vd-ink)] shadow-[var(--vd-shadow-sm)]'
              }`}
            >
              <span className="font-semibold truncate">{rig.name}</span>
              <span
                aria-hidden="true"
                className={isDarkStage ? 'text-white/30' : 'text-[var(--vd-border-strong)]'}
              >
                ·
              </span>
              <span
                className={`truncate hidden sm:inline ${
                  isDarkStage ? 'text-white/60' : 'text-[var(--vd-ink-muted)]'
                }`}
              >
                {rig.styleTag}
              </span>
              {clampedCount > 0 && (
                <span className="text-[var(--vd-warning)] font-mono-tabular font-medium whitespace-nowrap">
                  限位 {clampedCount}
                </span>
              )}
            </div>

            <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
              <div
                className={`inline-flex items-center p-0.5 rounded-xl backdrop-blur-md border ${
                  isDarkStage
                    ? 'bg-black/45 border-white/10'
                    : 'bg-[var(--vd-surface)]/80 border-[var(--vd-border)] shadow-[var(--vd-shadow-sm)]'
                }`}
              >
                {(
                  [
                    { value: 'paper', label: '纸感' },
                    { value: 'transparent', label: '透明' },
                    { value: 'obsidian', label: '暗幕' },
                  ] as const
                ).map((opt) => {
                  const active = stageBg === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => onChangeStageBg(opt.value)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all whitespace-nowrap cursor-pointer ${
                        active
                          ? isDarkStage
                            ? 'bg-white text-[#111317] shadow-xs'
                            : 'bg-[var(--vd-ink)] text-[var(--vd-surface)] shadow-xs'
                          : isDarkStage
                          ? 'text-white/70 hover:text-white'
                          : 'text-[var(--vd-ink-muted)] hover:text-[var(--vd-ink)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setShowRigOverlay((v) => !v)}
                title="显示 / 隐藏骨骼约束调试线"
                aria-label="显示骨骼约束调试线"
                className={`inline-flex items-center justify-center w-8 h-8 rounded-xl backdrop-blur-md border transition-colors cursor-pointer shrink-0 ${
                  showRigOverlay
                    ? 'bg-[var(--vd-accent)] border-[var(--vd-accent)] text-white'
                    : isDarkStage
                    ? 'bg-black/45 border-white/10 text-white/75 hover:text-white'
                    : 'bg-[var(--vd-surface)]/80 border-[var(--vd-border)] text-[var(--vd-ink-muted)] hover:text-[var(--vd-ink)] shadow-[var(--vd-shadow-sm)]'
                }`}
              >
                <Bone className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {rig.layered_svg_url && activeFrame ? (
          <LayeredSvgCanvas
            svgUrl={rig.layered_svg_url}
            frame={activeFrame}
            spring={spring}
            isDarkStage={isDarkStage}
            showRigOverlay={showRigOverlay}
            characterName={rig.name}
            expressionOverride={expressionOverride}
            enableVolume3D={enableVolume3D}
          />
        ) : pose && activeFrame && torsoLayers && headPrimitives ? (
          <svg
            ref={svgRef}
            viewBox="0 0 400 440"
            className="w-full h-full"
            xmlns="http://www.w3.org/2000/svg"
            aria-label={`${rig.name} 矢量角色动画视口`}
          >
            {/* Ground shadow scaled dynamically to character hip proportion */}
            <ellipse
              cx={pose.hipCenter.x}
              cy={Math.min(416, Math.max(360, shadowY))}
              rx={Math.max(28, p.hipWidth * 1.28)}
              ry={6.5}
              fill={stageBg === 'obsidian' ? 'rgba(0,0,0,0.45)' : 'rgba(20,20,19,0.10)'}
            />

            {/* Secondary spring scarf / ribbon behind back */}
            {rig.spring.enabled && springFollow && rig.spring.feature === 'scarf' && (
              <path
                d={`M ${pose.shoulderCenter.x} ${pose.shoulderCenter.y + 4} Q ${pose.shoulderCenter.x - 28 + spring.offsetX} ${pose.shoulderCenter.y + 38 + spring.offsetY} ${pose.shoulderCenter.x - 42 + spring.offsetX * 1.4} ${pose.shoulderCenter.y + 78 + spring.offsetY}`}
                fill="none"
                stroke={pal.secondary}
                strokeWidth="8"
                strokeLinecap="round"
                opacity="0.9"
              />
            )}

            {/* Back hair layer behind shoulders/torso (negated angle aligns with polarDown FK convention) */}
            <g
              transform={`translate(${pose.headCenter.x.toFixed(1)}, ${pose.headCenter.y.toFixed(1)}) rotate(${(-pose.headDeg).toFixed(1)})`}
            >
              {renderSlotPrimitives(headPrimitives.backHair, 'backhair')}
            </g>

            {/* Back limbs sorted by Z depth */}
            <g>{backLimbs.map(renderLimb)}</g>

            {/* Neck & under-layers */}
            <g>{renderSlotPrimitives(torsoLayers.underLayers, 'torso-under')}</g>

            {/* Torso Garment (Custom SVG slot OR built-in tailored garment) */}
            {rig.custom_slots?.torso ? (
              <g
                transform={`translate(${pose.shoulderCenter.x.toFixed(1)}, ${pose.shoulderCenter.y.toFixed(1)}) rotate(${(-pose.spineDeg).toFixed(1)}) scale(${((p.shoulderWidth * pose.torsoScale) / Math.max(1, rig.custom_slots.torso.viewBox[0])).toFixed(3)}, ${(p.torsoHeight / Math.max(1, rig.custom_slots.torso.viewBox[1])).toFixed(3)}) translate(${-rig.custom_slots.torso.pivot[0]}, ${-rig.custom_slots.torso.pivot[1]})`}
              >
                {renderSlotPrimitives(rig.custom_slots.torso.paths, 'custom-torso')}
              </g>
            ) : (
              <g>{renderSlotPrimitives(torsoLayers.upperLayers, 'torso-garment')}</g>
            )}

            {/* Optional Custom Accessory Slot (collar ornament / draped sash / brooch) */}
            {rig.custom_slots?.accessory && (() => {
              const aSlot = rig.custom_slots.accessory;
              const as =
                (p.shoulderWidth * Math.sign(pose.torsoScale || 1) * (aSlot.scale ?? 1)) /
                Math.max(1, aSlot.viewBox[0]);
              return (
                <g
                  transform={`translate(${pose.shoulderCenter.x.toFixed(1)}, ${pose.shoulderCenter.y.toFixed(1)}) rotate(${(-pose.spineDeg).toFixed(1)}) scale(${as.toFixed(3)}, ${Math.abs(as).toFixed(3)}) translate(${-aSlot.pivot[0]}, ${-aSlot.pivot[1]})`}
                >
                  {renderSlotPrimitives(aSlot.paths, 'custom-accessory')}
                </g>
              );
            })()}

            {/* Chest-drape front hair (e.g. twin braids draped naturally over shoulders/bodice) */}
            {headPrimitives.frontHair.length > 0 && (
              <g
                transform={`translate(${pose.headCenter.x.toFixed(1)}, ${pose.headCenter.y.toFixed(1)}) rotate(${(-pose.headDeg).toFixed(1)})`}
              >
                {renderSlotPrimitives(headPrimitives.frontHair, 'fronthair')}
              </g>
            )}

            {/* Front limbs sorted by Z depth */}
            <g>{frontLimbs.map(renderLimb)}</g>

            {/* Head & Hair (Custom SVG slot OR sculpted directional head) */}
            {rig.custom_slots?.head ? (
              <g
                transform={`translate(${pose.headCenter.x.toFixed(1)}, ${pose.headCenter.y.toFixed(1)}) rotate(${(-pose.headDeg).toFixed(1)}) scale(${(Math.min(
                  (p.headRadius * 2.45) / Math.max(1, rig.custom_slots.head.viewBox[0]),
                  (p.headRadius * 2.45) / Math.max(1, rig.custom_slots.head.viewBox[1])
                ) * (rig.custom_slots.head.scale ?? 1)).toFixed(3)}) translate(${-rig.custom_slots.head.pivot[0]}, ${-rig.custom_slots.head.pivot[1]})`}
              >
                {renderSlotPrimitives(rig.custom_slots.head.paths, 'custom-head')}
              </g>
            ) : (
              <g
                transform={`translate(${pose.headCenter.x.toFixed(1)}, ${pose.headCenter.y.toFixed(1)}) rotate(${(-pose.headDeg).toFixed(1)})`}
              >
                {renderSlotPrimitives(headPrimitives.faceAndHair, 'head')}
              </g>
            )}

            {/* Rig bone debug overlay */}
            {showRigOverlay && (
              <g>
                {[
                  [pose.hipCenter, pose.shoulderCenter],
                  [pose.shoulderCenter, pose.headCenter],
                  [pose.leftShoulder, pose.leftElbow],
                  [pose.leftElbow, pose.leftWrist],
                  [pose.rightShoulder, pose.rightElbow],
                  [pose.rightElbow, pose.rightWrist],
                  [pose.leftHip, pose.leftKnee],
                  [pose.leftKnee, pose.leftAnkle],
                  [pose.leftAnkle, pose.leftFootTip],
                  [pose.rightHip, pose.rightKnee],
                  [pose.rightKnee, pose.rightAnkle],
                  [pose.rightAnkle, pose.rightFootTip],
                ].map(([a, b], i) => (
                  <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#2457F5" strokeWidth="1.5" strokeDasharray="3 3" />
                ))}
                {[
                  pose.hipCenter,
                  pose.shoulderCenter,
                  pose.leftShoulder,
                  pose.leftElbow,
                  pose.rightShoulder,
                  pose.rightElbow,
                  pose.leftHip,
                  pose.leftKnee,
                  pose.leftAnkle,
                  pose.rightHip,
                  pose.rightKnee,
                  pose.rightAnkle,
                ].map((pt, i) => (
                  <circle key={i} cx={pt.x} cy={pt.y} r="3.5" fill="#FFFFFF" stroke="#2457F5" strokeWidth="1.75" />
                ))}
              </g>
            )}
          </svg>
        ) : (
          <div className="px-6 text-center space-y-1.5">
            <p className="text-xs font-medium text-[var(--vd-ink)]">等待环节 04 标准动作数据输入</p>
            <p className="text-[11px] text-[var(--vd-ink-muted)]">
              上传视频提取姿态，或直接导入 Motion JSON / 载入历史记录即可立即驱动角色
            </p>
          </div>
        )}

        {showRigOverlay && activeFrame && (
          <div className="absolute bottom-3 left-3 right-3 px-3 py-1.5 rounded-xl bg-[var(--vd-surface)]/88 backdrop-blur-md border border-[var(--vd-border)] flex items-center justify-between gap-3 text-[11px] font-mono-tabular text-[var(--vd-ink-muted)]">
            <span>朝向 {pose?.facing}</span>
            <span>左踝 {formatAngle(activeFrame.joints.left_ankle ?? 0)}</span>
            <span>右踝 {formatAngle(activeFrame.joints.right_ankle ?? 0)}</span>
            <span>手型 {pose?.leftHandGesture}/{pose?.rightHandGesture}</span>
          </div>
        )}
      </div>
    </section>
  );
}
