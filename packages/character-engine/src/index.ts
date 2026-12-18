export { characterRegistry } from './registry';
export { layeredSvgRendererStrategy, solveLayeredRigPose } from './layeredRigRenderer';
export { extractLayeredSvgAssets } from './svgLayerExtractor';
export { drawEnvelopeSkirtMesh, drawSpringStrandMesh } from './clothSolver';
export { drawExpressionOverlay, resolveExpressionState } from './expressionSystem';
export {
  computeDepthParallax,
  drawBackBodiceOverlay,
  drawBackHairDome,
  drawContactShadowEllipse,
  drawShadedRigidLayer,
  drawWithDropShadow,
} from './lighting/depthPipeline';
export {
  applyRigidBone,
  clamp,
  DEG2RAD,
  dist,
  makeBoneTransform,
  normalizeDeg,
  polarDownPt,
  RAD2DEG,
  rotatePointAround,
  skinPointTwoBoneDQS,
  smoothstep,
} from './math/geometry';
export { drawEditorialGestureHand } from './mesh/editorialHands';
export {
  drawQuadGrid,
  drawRigidLayer,
  drawTexturedTriangle,
  drawTwoBoneSkinnedMesh,
} from './mesh/meshRasterizer';
export {
  drawShoulderSocketBridge,
  drawSleeveElbowBridge,
  drawWristCuffBridge,
  splitBentSleeveCanvas,
} from './mesh/sleeveBridge';

export type {
  CharacterAppearance,
  CharacterColorTokens,
  CharacterPalette,
  CharacterProportions,
  CharacterRenderContext,
  CharacterRendererStrategy,
  CharacterRigExtensions,
  CharacterRigSpec,
  CharacterSlotName,
  ExpressionLayerConfig,
  ExpressionMood,
  ExpressionState,
  GarmentStyle,
  HairStyle,
  LayerBounds,
  LayeredRigManifest,
  LayeredSolvePose,
  LoadedLayeredSvgAssets,
  MotionPoseInput,
  Point2D,
  RasterLayerRegion,
  RetargetProfile,
  RigHandGesture,
  RigJointName,
  SecondarySpringConfig,
  SkirtClothConfig,
  SpringVector,
  SvgSlotPart,
  SvgSlotPathPrimitive,
} from './types';
