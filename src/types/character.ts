import type { HandGesture, JointName } from './motion';

export type RetargetProfile = 'standard' | 'chibi' | 'mecha';

export type GarmentStyle =
  | 'cropped_studio'
  | 'street_jacket'
  | 'silk_hanfu'
  | 'chibi_tunic'
  | 'mecha_chassis';

export type HairStyle =
  | 'high_ponytail'
  | 'short_layered'
  | 'classic_bun'
  | 'bob_bangs'
  | 'mecha_crest';

export type CharacterSlotName =
  | 'head'
  | 'torso'
  | 'upper_arm'
  | 'forearm'
  | 'thigh'
  | 'shin'
  | 'shoe'
  | 'accessory'
  | 'hand_relaxed'
  | 'hand_open'
  | 'hand_orchid'
  | 'hand_point'
  | 'hand_fist';

export interface SvgSlotPathPrimitive {
  d: string;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  opacity?: number;
}

export interface SvgSlotPart {
  /** Authoring coordinate space [width, height] */
  viewBox: [number, number];
  /** Local attachment pivot [px, py] inside viewBox */
  pivot: [number, number];
  /** Optional uniform scale multiplier relative to bone length */
  scale?: number;
  /** Sanitized vector path primitives safe for both React SVG and Canvas Path2D */
  paths: SvgSlotPathPrimitive[];
}

export interface CharacterAppearance {
  garment: GarmentStyle;
  hairStyle: HairStyle;
  /** Scales palm & finger illustration clarity (1.0 default, 1.15 for gesture dances) */
  handScale?: number;
  /** Optional ankle/calf garment reveal ratio (0..1, 1 = full pants, 0.72 = cropped/skirt) */
  trouserLength?: number;
  /** Accent trim or collar detail */
  showFaceDetails?: boolean;
}

export interface CharacterProportions {
  headRadius: number;
  torsoHeight: number;
  shoulderWidth: number;
  hipWidth: number;
  upperArmLength: number;
  forearmLength: number;
  thighLength: number;
  shinLength: number;
  limbThickness: number;
}

export interface CharacterPalette {
  skin: string;
  primary: string;
  secondary: string;
  accent: string;
  hair: string;
  ink: string;
  footwear: string;
}

export interface SecondarySpringConfig {
  enabled: boolean;
  stiffness: number;
  damping: number;
  feature: 'ponytail' | 'skirt' | 'scarf' | 'antenna';
}

export interface CharacterRigExtensions {
  /** Per-joint gain multiplier hook applied in retargeting strategy */
  joint_gain?: Partial<Record<JointName, number>>;
  /** Custom gesture sprite mapping override */
  gesture_fallback?: Partial<Record<HandGesture, HandGesture>>;
  /** Optional plugin identifier registered via characterExtensions */
  strategy_plugin?: string;
}

export interface CharacterRigSpec {
  id: string;
  schema_version?: string;
  isCustom?: boolean;
  name: string;
  subtitle: string;
  styleTag: string;
  retarget_profile: RetargetProfile;
  root_motion_scale: number;
  proportions: CharacterProportions;
  palette: CharacterPalette;
  appearance?: CharacterAppearance;
  joint_limits: Record<JointName, [number, number]>;
  spring: SecondarySpringConfig;
  custom_slots?: Partial<Record<CharacterSlotName, SvgSlotPart>>;
  extensions?: CharacterRigExtensions;
  zOrderRules: string[];
  notes: string;
}

export interface RigValidationIssue {
  level: 'error' | 'warning';
  field: string;
  message: string;
}

export interface RigValidationResult {
  valid: boolean;
  issues: RigValidationIssue[];
  rig?: CharacterRigSpec;
  detectedSlots: CharacterSlotName[];
}
