/**
 * Barrel re-export for procedural SVG rig geometry builders.
 * Individual responsibilities live under `./rig/*`:
 *  - `primitives.ts`: tapered limbs, shoes, expressive hand gestures
 *  - `garments.ts` (+ `classicGarments.ts` / `modernGarments.ts`): torso garment strategies
 *  - `headAndHair.ts`: head silhouette, hair physics, facial features, jewelry
 */
export {
  buildHandPrimitives,
  buildShoePath,
  buildTaperedLimbPath,
  lerpPoint,
} from './rig/primitives';
export {
  buildTorsoGarmentLayers,
  type TorsoGeometryBundle,
} from './rig/garments';
export { buildHeadPrimitives } from './rig/headAndHair';
