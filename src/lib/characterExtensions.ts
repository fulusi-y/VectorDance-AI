import type { CharacterRigSpec, CharacterSlotName } from '../types/character';
import type { MotionFrame } from '../types/motion';

export interface CharacterSlotMeta {
  slot: CharacterSlotName;
  label: string;
  requiredForSvg: boolean;
  anchorRule: string;
}

export const CHARACTER_SLOT_SPEC: CharacterSlotMeta[] = [
  { slot: 'head', label: '#vd-head 头部图层', requiredForSvg: true, anchorRule: '随 headCenter 平移并按 headDeg 旋转' },
  { slot: 'torso', label: '#vd-torso 躯干服饰', requiredForSvg: true, anchorRule: '随 shoulderCenter/hipCenter 与 torsoScale 横向透视缩放' },
  { slot: 'upper_arm', label: '#vd-upper-arm 上臂/袖型', requiredForSvg: false, anchorRule: '可选覆盖肩肘骨骼段' },
  { slot: 'forearm', label: '#vd-forearm 前臂/袖口', requiredForSvg: false, anchorRule: '可选覆盖肘腕骨骼段' },
  { slot: 'thigh', label: '#vd-thigh 大腿轮廓', requiredForSvg: false, anchorRule: '可选覆盖髋膝骨骼段' },
  { slot: 'shin', label: '#vd-shin 小腿轮廓', requiredForSvg: false, anchorRule: '可选覆盖膝踝骨骼段' },
  { slot: 'shoe', label: '#vd-shoe 鞋履样式', requiredForSvg: false, anchorRule: '绑定于 ankle -> footTip 脚尖矢量' },
  { slot: 'hand_open', label: '#vd-hand-open 张开手型', requiredForSvg: false, anchorRule: 'VLM/HandLandmarker 为 open 时替换' },
  { slot: 'hand_orchid', label: '#vd-hand-orchid 兰花指', requiredForSvg: false, anchorRule: '兰花指手势自动切图替换' },
  { slot: 'hand_point', label: '#vd-hand-point 食指点指', requiredForSvg: false, anchorRule: '点指手势自动切图替换' },
  { slot: 'hand_fist', label: '#vd-hand-fist 握拳', requiredForSvg: false, anchorRule: '握拳手势自动切图替换' },
  { slot: 'accessory', label: '#vd-accessory 胸前配饰/飘带', requiredForSvg: false, anchorRule: '跟随躯干肩部中心与 -spineDeg 旋转，位于服装上层' },
];

export type RetargetFrameHook = (frame: MotionFrame, rig: CharacterRigSpec) => MotionFrame;

const customRetargetHooks: Record<string, RetargetFrameHook> = {};

/**
 * Extension point for external/studio plugins to register custom per-frame kinematic modifiers
 * referenced by `rig.extensions.strategy_plugin`.
 */
export function registerRetargetHook(pluginId: string, hook: RetargetFrameHook): void {
  customRetargetHooks[pluginId] = hook;
}

export function applyRigFrameExtensions(frame: MotionFrame, rig: CharacterRigSpec): MotionFrame {
  let current = frame;
  const pluginId = rig.extensions?.strategy_plugin;
  if (pluginId && customRetargetHooks[pluginId]) {
    current = customRetargetHooks[pluginId](current, rig);
  }
  const fallbackMap = rig.extensions?.gesture_fallback;
  if (fallbackMap && current.hand_gestures) {
    current = {
      ...current,
      hand_gestures: {
        left: fallbackMap[current.hand_gestures.left] ?? current.hand_gestures.left,
        right: fallbackMap[current.hand_gestures.right] ?? current.hand_gestures.right,
      },
    };
  }
  return current;
}
