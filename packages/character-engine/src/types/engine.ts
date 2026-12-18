/** Minimal 2D point contract owned by the engine (zero app coupling). */
export interface Point2D {
  x: number;
  y: number;
}

/** Minimal secondary spring displacement contract owned by the engine. */
export interface SpringVector {
  offsetX: number;
  offsetY: number;
}

/**
 * Framework-agnostic pose frame contract accepted by the engine.
 * Structurally compatible with MotionFrame without importing app-layer types.
 */
export interface MotionPoseInput {
  t: number;
  root: {
    x: number;
    y: number;
    torso_scale?: number;
  };
  joints: Partial<Record<
    | 'spine_tilt'
    | 'head_tilt'
    | 'left_shoulder'
    | 'left_elbow'
    | 'right_shoulder'
    | 'right_elbow'
    | 'left_hip'
    | 'left_knee'
    | 'left_ankle'
    | 'right_hip'
    | 'right_knee'
    | 'right_ankle',
    number
  >>;
  events?: string[];
  limb_depths?: Partial<Record<'left_arm' | 'right_arm' | 'left_leg' | 'right_leg', number>>;
  hand_gestures?: Partial<Record<'left' | 'right', string>>;
}

/** Semantic color & material tokens for a character asset. */
export interface CharacterColorTokens {
  skin: string;
  skinShadow: string;
  cheekBlush: string;
  sclera: string;
  iris: string;
  lip: string;
  hair: string;
  hairHighlight: string;
  hairRibbon: string;
  garmentPrimary: string;
  garmentSecondary: string;
  garmentTrim: string;
  inkSkin: string;
  inkGarment: string;
  footwear: string;
}

export type ExpressionMood = 'serene' | 'joy' | 'focused' | 'tender';

export interface ExpressionState {
  mood: ExpressionMood;
  blink: number;
  energy: number;
  browLift: number;
  blushAlpha: number;
}

export interface LayerBounds {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface RasterLayerRegion {
  canvas: HTMLCanvasElement;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ExpressionLayerConfig {
  leftEyeCenter: Point2D;
  rightEyeCenter: Point2D;
  eyeRx: number;
  eyeRy: number;
  leftCheek: Point2D;
  rightCheek: Point2D;
  bakedPivot: Point2D;
  bakedTranslateX: number;
  bakedDegCW: number;
  blinkPeriodSec: number;
}

export interface SkirtClothConfig {
  waistY: number;
  hemBottomY: number;
  restWaistLeftX: number;
  restWaistRightX: number;
  restHemLeftX: number;
  restHemRightX: number;
  thighPad: number;
  hemPad: number;
  swayFactor: number;
  rowsFront: number;
  colsFront: number;
  rowsBack: number;
  colsBack: number;
}

export interface LayeredRigManifest {
  id: string;
  name: string;
  svgUrl: string;
  svgW: number;
  svgH: number;
  texScale: number;
  colors: CharacterColorTokens;
  rest: {
    hipCenter: Point2D;
    shoulderCenter: Point2D;
    neckPivot: Point2D;
    bakedHeadDegCW: number;
    floorY: number;
    vLeftShoulder: Point2D;
    vLeftElbow: Point2D;
    vLeftWrist: Point2D;
    vLeftHandOrigin: Point2D;
    vRightShoulder: Point2D;
    vRightElbow: Point2D;
    vRightWrist: Point2D;
    vRightHandOrigin: Point2D;
    vLeftHip: Point2D;
    vLeftKnee: Point2D;
    vLeftAnkle: Point2D;
    vRightHip: Point2D;
    vRightKnee: Point2D;
    vRightAnkle: Point2D;
    braidLeftPre: Point2D;
    braidRightPre: Point2D;
    braidLength: number;
    shoulderSocketRadius: number;
    bentElbowCapRadius: number;
  };
  selectors: {
    hairBack: string;
    skirtBack: string;
    skirtFront: string;
    collarBack: string;
    neckShoulders: string;
    bodice: string;
    accents: string;
    wristStubLeft: string;
    sleeveLeft: string;
    handLeft: string;
    wristStubRight: string;
    sleeveRight: string;
    handRight: string;
    legLeft: string;
    legRight: string;
    pelvisContainer: string;
    braidContainer: string;
    braidLeft: string;
    braidRight: string;
    head: string;
  };
  bounds: Record<
    | 'hairBack'
    | 'pelvis'
    | 'neckCollar'
    | 'bodice'
    | 'head'
    | 'handLeft'
    | 'handRight'
    | 'shoeLeft'
    | 'shoeRight'
    | 'armLeftFull'
    | 'armRightSleeve'
    | 'legLeftSkin'
    | 'legRightSkin'
    | 'skirtBack'
    | 'skirtFront'
    | 'braidLeft'
    | 'braidRight',
    LayerBounds
  >;
  skirt: SkirtClothConfig;
  expression: ExpressionLayerConfig;
}

export interface LoadedLayeredSvgAssets {
  manifest: LayeredRigManifest;
  hairBack: RasterLayerRegion;
  pelvis: RasterLayerRegion;
  neckCollar: RasterLayerRegion;
  bodice: RasterLayerRegion;
  head: RasterLayerRegion;
  headBase: RasterLayerRegion;
  headFace: RasterLayerRegion;
  headFrontHair: RasterLayerRegion;
  handLeft: RasterLayerRegion;
  handRight: RasterLayerRegion;
  shoeLeft: RasterLayerRegion;
  shoeRight: RasterLayerRegion;
  armLeftUpper: RasterLayerRegion;
  armLeftFore: RasterLayerRegion;
  armRightSleeve: RasterLayerRegion;
  legLeftSkin: RasterLayerRegion;
  legRightSkin: RasterLayerRegion;
  skirtBack: RasterLayerRegion;
  skirtFront: RasterLayerRegion;
  braidLeft: RasterLayerRegion;
  braidRight: RasterLayerRegion;
}

export interface LayeredSolvePose {
  hipCenter: Point2D;
  shoulderCenter: Point2D;
  neckPivot: Point2D;
  spineDegCW: number;
  headDegCW: number;
  torsoScaleX: number;
  /** Signed 2.5D yaw parameter in [-1, 1] derived from torso turning angle */
  turnYaw: number;
  /** Facing magnitude in [0, 1] (1 = full front/back, 0 = profile) */
  turnFacing: number;
  /** True when the torso faces away from the viewer (raw torso_scale < 0) */
  isBackView: boolean;
  /** Smooth blend [0..1] across the 90-degree side profile transition into back view */
  backBlend: number;
  vLeftShoulder: Point2D;
  vLeftElbow: Point2D;
  vLeftWrist: Point2D;
  vRightShoulder: Point2D;
  vRightElbow: Point2D;
  vRightWrist: Point2D;
  vLeftHip: Point2D;
  vLeftKnee: Point2D;
  vLeftAnkle: Point2D;
  vLeftFootDegCW: number;
  vRightHip: Point2D;
  vRightKnee: Point2D;
  vRightAnkle: Point2D;
  vRightFootDegCW: number;
  zArmLeft: number;
  zArmRight: number;
  zLegLeft: number;
  zLegRight: number;
  stageScale: number;
  stageOffsetX: number;
  stageOffsetY: number;
  shadowCenterX: number;
  shadowY: number;
  shadowScale: number;
  vLeftHandGesture: string;
  vRightHandGesture: string;
}

export interface CharacterRenderContext {
  frame: MotionPoseInput;
  spring: SpringVector;
  stageWidth: number;
  stageHeight: number;
  isDarkStage?: boolean;
  showRigOverlay?: boolean;
  expressionOverride?: ExpressionMood;
  /** Enables 2.5D cylindrical shading, contact AO shadows, back-limb depth dimming, and parallax */
  enableVolume3D?: boolean;
}

export interface CharacterRendererStrategy {
  readonly id: string;
  render(
    ctx: CanvasRenderingContext2D,
    assets: LoadedLayeredSvgAssets,
    renderCtx: CharacterRenderContext
  ): void;
}
