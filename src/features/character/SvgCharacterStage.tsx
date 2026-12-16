import { Bone, Moon, Sun } from 'lucide-react';
import { useMemo, useState } from 'react';
import { SegmentedControl } from '../../components/SegmentedControl';
import { Tooltip } from '../../components/Tooltip';
import { useTheme } from '../../hooks/useTheme';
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

interface SvgCharacterStageProps {
  rig: CharacterRigSpec;
  frames: MotionFrame[];
  currentTime: number;
  springFollow: boolean;
  stageBg: StageBackgroundMode;
  onChangeStageBg: (bg: StageBackgroundMode) => void;
  svgRef?: React.RefObject<SVGSVGElement | null>;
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
  keyPrefix: string
) {
  const handScale = rig.appearance?.handScale ?? 1.15;
  const customHandSlot = rig.custom_slots?.[`hand_${gesture}` as keyof typeof rig.custom_slots];

  if (customHandSlot) {
    const s = ((22 * handScale) / Math.max(1, customHandSlot.viewBox[0])) * (customHandSlot.scale ?? 1);
    return (
      <g
        transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)}) rotate(${(-angleDeg).toFixed(1)}) scale(${s.toFixed(3)}) translate(${-customHandSlot.pivot[0]}, ${-customHandSlot.pivot[1]})`}
      >
        {renderSlotPrimitives(customHandSlot.paths, keyPrefix)}
      </g>
    );
  }

  const prims = buildHandPrimitives(gesture, rig.palette.skin, rig.palette.ink);
  return (
    <g
      transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)}) rotate(${(-angleDeg).toFixed(1)}) scale(${handScale.toFixed(2)})`}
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
}: SvgCharacterStageProps) {
  const { theme, toggleTheme } = useTheme();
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
      ? 'bg-[#141518]'
      : 'bg-[#F8F6F0]';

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

    return (
      <g key={`${side}_arm`}>
        {rig.custom_slots?.upper_arm ? (
          renderCustomSegmentSlot(rig.custom_slots.upper_arm, shoulder, elbow, `${side}-uarm`)
        ) : (
          <path
            d={buildTaperedLimbPath(
              shoulder,
              elbow,
              garment === 'silk_hanfu' ? rSh * 1.1 : rSh,
              garment === 'silk_hanfu' ? rEl * 1.35 : rEl
            )}
            fill={upperFill}
            stroke={pal.ink}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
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

        {rig.custom_slots?.forearm ? (
          renderCustomSegmentSlot(rig.custom_slots.forearm, elbow, wrist, `${side}-farm`)
        ) : hasSleeve ? (
          <>
            <path
              d={buildTaperedLimbPath(elbow, wrist, rEl, rWr)}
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
            d={buildTaperedLimbPath(elbow, wrist, rEl, rWr)}
            fill={pal.skin}
            stroke={pal.ink}
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
        )}

        {garment === 'mecha_chassis' && (
          <circle cx={elbow.x} cy={elbow.y} r={rEl * 0.95} fill={pal.accent} stroke={pal.ink} strokeWidth="1.5" />
        )}

        {renderHand(wrist.x, wrist.y, handDeg, gesture, rig, `${side}-hand`)}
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
    const legSkinOrStocking = garment === 'chibi_tunic' ? '#FAF7F0' : pal.skin;
    const pantColor = garment === 'chibi_tunic' ? legSkinOrStocking : pal.primary;

    return (
      <g key={`${side}_leg`}>
        {rig.custom_slots?.thigh ? (
          renderCustomSegmentSlot(rig.custom_slots.thigh, hip, knee, `${side}-thigh`)
        ) : (
          <path
            d={buildTaperedLimbPath(
              hip,
              knee,
              garment === 'street_jacket' ? rHip * 1.12 : rHip,
              garment === 'street_jacket' ? rKnee * 1.18 : rKnee
            )}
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
            {/* Lower ankle exposed skin */}
            <path
              d={buildTaperedLimbPath(knee, ankle, rKnee, rAnk)}
              fill={legSkinOrStocking}
              stroke={pal.ink}
              strokeWidth="1.7"
              strokeLinejoin="round"
            />
            {/* Trousers / culottes down to trouserRatio */}
            {garment !== 'chibi_tunic' && (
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

  return (
    <section className="h-full flex flex-col rounded-xl bg-[var(--vd-surface)] border border-[var(--vd-border)] overflow-hidden">
      <div className="px-4 py-3 border-b border-[var(--vd-border)] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <h2 className="text-sm font-semibold text-[var(--vd-ink)] truncate">
            环节 05 · 角色驱动引擎
          </h2>
          <Tooltip content="独立消费标准 Motion Data 实时驱动固定角色 Rig；支持解剖级锥度肢体、服饰裁剪、脚尖足部旋转、矢量五指手型变换与自定义 SVG 槽位扩展。" />
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowRigOverlay((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showRigOverlay
                ? 'bg-[var(--vd-accent-soft)] text-[var(--vd-accent)]'
                : 'text-[var(--vd-ink-muted)] hover:text-[var(--vd-ink)] hover:bg-[var(--vd-surface-muted)]'
            }`}
          >
            <Bone className="w-3.5 h-3.5" />
            <span>骨骼约束</span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'light' ? '切换深色工作台' : '切换浅色工作台'}
            className="p-1.5 rounded-md text-[var(--vd-ink-muted)] hover:text-[var(--vd-ink)] hover:bg-[var(--vd-surface-muted)] transition-colors cursor-pointer"
          >
            {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Stage sub-toolbar */}
      <div className="px-4 py-2 border-b border-[var(--vd-border)] flex items-center justify-between gap-3 bg-[var(--vd-canvas)]/50">
        <div className="flex items-center gap-2 text-xs text-[var(--vd-ink-muted)] min-w-0">
          <span className="font-medium text-[var(--vd-ink)] truncate">{rig.name}</span>
          <span aria-hidden="true">·</span>
          <span className="truncate">{rig.styleTag}</span>
          {clampedCount > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[var(--vd-warning)] font-medium whitespace-nowrap">
                限位 {clampedCount}
              </span>
            </>
          )}
        </div>

        <SegmentedControl
          ariaLabel="视口背景模式"
          value={stageBg}
          onChange={onChangeStageBg}
          options={[
            { value: 'paper', label: '纸感' },
            { value: 'transparent', label: '透明' },
            { value: 'obsidian', label: '暗幕' },
          ]}
        />
      </div>

      {/* Main Vector Character Viewport */}
      <div className={`relative flex-1 min-h-0 flex items-center justify-center transition-colors ${stageBgClass}`}>
        {pose && activeFrame && torsoLayers && headPrimitives ? (
          <svg
            ref={svgRef}
            viewBox="0 0 400 440"
            className="w-full h-full"
            xmlns="http://www.w3.org/2000/svg"
            aria-label={`${rig.name} 矢量角色动画视口`}
          >
            {/* Ground shadow */}
            <ellipse
              cx={pose.hipCenter.x}
              cy={Math.min(416, Math.max(360, shadowY))}
              rx={42}
              ry={7}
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

            {/* Back hair layer behind shoulders/torso */}
            <g
              transform={`translate(${pose.headCenter.x.toFixed(1)}, ${pose.headCenter.y.toFixed(1)}) rotate(${pose.headDeg.toFixed(1)})`}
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
                transform={`translate(${pose.shoulderCenter.x.toFixed(1)}, ${pose.shoulderCenter.y.toFixed(1)}) rotate(${pose.spineDeg.toFixed(1)}) scale(${((p.shoulderWidth * pose.torsoScale) / Math.max(1, rig.custom_slots.torso.viewBox[0])).toFixed(3)}, ${(p.torsoHeight / Math.max(1, rig.custom_slots.torso.viewBox[1])).toFixed(3)}) translate(${-rig.custom_slots.torso.pivot[0]}, ${-rig.custom_slots.torso.pivot[1]})`}
              >
                {renderSlotPrimitives(rig.custom_slots.torso.paths, 'custom-torso')}
              </g>
            ) : (
              <g>{renderSlotPrimitives(torsoLayers.upperLayers, 'torso-garment')}</g>
            )}

            {/* Front limbs sorted by Z depth */}
            <g>{frontLimbs.map(renderLimb)}</g>

            {/* Head & Hair (Custom SVG slot OR sculpted directional head) */}
            {rig.custom_slots?.head ? (
              <g
                transform={`translate(${pose.headCenter.x.toFixed(1)}, ${pose.headCenter.y.toFixed(1)}) rotate(${pose.headDeg.toFixed(1)}) scale(${((p.headRadius * 2.4 * (rig.custom_slots.head.scale ?? 1)) / Math.max(1, rig.custom_slots.head.viewBox[0])).toFixed(3)}) translate(${-rig.custom_slots.head.pivot[0]}, ${-rig.custom_slots.head.pivot[1]})`}
              >
                {renderSlotPrimitives(rig.custom_slots.head.paths, 'custom-head')}
              </g>
            ) : (
              <g
                transform={`translate(${pose.headCenter.x.toFixed(1)}, ${pose.headCenter.y.toFixed(1)}) rotate(${pose.headDeg.toFixed(1)})`}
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
                  <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#D44824" strokeWidth="1.5" strokeDasharray="3 3" />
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
                  <circle key={i} cx={pt.x} cy={pt.y} r="3.5" fill="#FFFFFF" stroke="#D44824" strokeWidth="1.75" />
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
          <div className="absolute bottom-3 left-3 right-3 px-3 py-2 rounded-lg bg-[var(--vd-surface)]/92 border border-[var(--vd-border)] flex items-center justify-between gap-3 text-[11px] font-mono-tabular text-[var(--vd-ink-muted)]">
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
