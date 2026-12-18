import { layeredSvgRendererStrategy } from './layeredRigRenderer';
import { extractLayeredSvgAssets } from './svgLayerExtractor';
import type {
  CharacterRendererStrategy,
  LayeredRigManifest,
  LoadedLayeredSvgAssets,
} from './types';

/**
 * Pure Character Engine Registry (Registry + Factory Pattern).
 * Holds zero hardcoded character assets — apps register manifests explicitly via asset packages.
 */
class CharacterEngineRegistry {
  private manifests = new Map<string, LayeredRigManifest>();
  private urlIndex = new Map<string, LayeredRigManifest>();
  private assetCache = new Map<string, Promise<LoadedLayeredSvgAssets>>();
  private renderers = new Map<string, CharacterRendererStrategy>();

  constructor() {
    this.registerRenderer(layeredSvgRendererStrategy);
  }

  registerManifest(manifest: LayeredRigManifest): void {
    this.manifests.set(manifest.id, manifest);
    this.urlIndex.set(manifest.svgUrl, manifest);
  }

  getManifestById(id: string): LayeredRigManifest | undefined {
    return this.manifests.get(id);
  }

  getManifestByUrl(url: string): LayeredRigManifest | undefined {
    return this.urlIndex.get(url);
  }

  listManifests(): LayeredRigManifest[] {
    return Array.from(this.manifests.values());
  }

  registerRenderer(strategy: CharacterRendererStrategy): void {
    this.renderers.set(strategy.id, strategy);
  }

  getRenderer(id = 'layered-svg-hybrid'): CharacterRendererStrategy {
    return this.renderers.get(id) ?? layeredSvgRendererStrategy;
  }

  loadAssetsByUrl(url: string): Promise<LoadedLayeredSvgAssets> {
    const cached = this.assetCache.get(url);
    if (cached) return cached;

    const manifest = this.urlIndex.get(url);
    if (!manifest) {
      return Promise.reject(new Error(`未在角色素材库中注册该原画清单: ${url}`));
    }
    const promise = extractLayeredSvgAssets(manifest);
    this.assetCache.set(url, promise);
    return promise;
  }
}

export const characterRegistry = new CharacterEngineRegistry();
