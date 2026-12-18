import { splitBentSleeveCanvas } from './mesh/sleeveBridge';
import type {
  LayerBounds,
  LayeredRigManifest,
  LoadedLayeredSvgAssets,
  RasterLayerRegion,
} from './types';

function serialize(el: Element | null | undefined): string {
  if (!el) return '';
  return new XMLSerializer().serializeToString(el);
}

function rasterizeSvgFragment(
  defsMarkup: string,
  bodyMarkup: string,
  bounds: LayerBounds,
  texScale: number
): Promise<RasterLayerRegion> {
  return new Promise((resolve, reject) => {
    const cw = Math.max(2, Math.ceil(bounds.w * texScale));
    const ch = Math.max(2, Math.ceil(bounds.h * texScale));
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${bounds.x} ${bounds.y} ${bounds.w} ${bounds.h}" width="${cw}" height="${ch}" fill="none">${defsMarkup}${bodyMarkup}</svg>`;
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const blobUrl = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = cw;
      canvas.height = ch;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, cw, ch);
      }
      URL.revokeObjectURL(blobUrl);
      resolve({ canvas, x: bounds.x, y: bounds.y, w: bounds.w, h: bounds.h });
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(blobUrl);
      reject(err);
    };
    img.src = blobUrl;
  });
}

function splitLegMarkup(legEl: Element | null): { skinMarkup: string; shoeMarkup: string } {
  if (!legEl) return { skinMarkup: '', shoeMarkup: '' };
  const clone = legEl.cloneNode(true) as Element;
  let shoeMarkup = '';
  const children = Array.from(clone.children);
  for (let i = children.length - 1; i >= 0; i--) {
    const ch = children[i];
    if (ch.tagName.toLowerCase() === 'g' && ch.attributes.length === 0) {
      shoeMarkup = serialize(ch);
      ch.remove();
      break;
    }
  }
  return { skinMarkup: serialize(clone), shoeMarkup };
}

export async function extractLayeredSvgAssets(
  manifest: LayeredRigManifest
): Promise<LoadedLayeredSvgAssets> {
  const res = await fetch(manifest.svgUrl);
  if (!res.ok) {
    throw new Error(`无法加载原画 SVG (${res.status}): ${manifest.svgUrl}`);
  }
  const text = await res.text();
  const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
  const rootSvg = doc.querySelector('svg');
  if (!rootSvg) throw new Error('无效的 SVG 文件结构');

  const allDefsMarkup = Array.from(doc.querySelectorAll('defs'))
    .map((d) => serialize(d))
    .join('');

  const s = manifest.selectors;
  const b = manifest.bounds;
  const ts = manifest.texScale;

  const pelvisContainer = rootSvg.querySelector(s.pelvisContainer);
  let pelvisPathsMarkup = '';
  if (pelvisContainer) {
    for (const child of Array.from(pelvisContainer.children)) {
      if (child.tagName.toLowerCase() === 'path') {
        pelvisPathsMarkup += serialize(child);
      }
    }
  }

  const legLeft = splitLegMarkup(rootSvg.querySelector(s.legLeft));
  const legRight = splitLegMarkup(rootSvg.querySelector(s.legRight));

  const drapeParent = rootSvg.querySelector(s.braidContainer);
  const drapeTransform = drapeParent?.getAttribute('transform') ?? '';
  const braidLeftEl = drapeParent?.querySelector(s.braidLeft);
  const braidRightEl = drapeParent?.querySelector(s.braidRight);
  const braidLeftMarkup = braidLeftEl
    ? `<g transform="${drapeTransform}">${serialize(braidLeftEl)}</g>`
    : '';
  const braidRightMarkup = braidRightEl
    ? `<g transform="${drapeTransform}">${serialize(braidRightEl)}</g>`
    : '';

  const headEl = rootSvg.querySelector(s.head);
  const headTransform = headEl?.getAttribute('transform') ?? '';
  let headBaseMarkup = '';
  let headFaceMarkup = '';
  let headFrontHairMarkup = '';
  if (headEl) {
    const baseParts: string[] = [];
    const faceParts: string[] = [];
    const frontHairParts: string[] = [];
    for (const child of Array.from(headEl.children)) {
      const partAttr = child.getAttribute('data-part') ?? '';
      const hairAttr = child.getAttribute('data-hair') ?? '';
      const frag = serialize(child);
      if (partAttr === 'head-heart') {
        baseParts.push(frag);
      } else if (hairAttr) {
        frontHairParts.push(frag);
      } else {
        faceParts.push(frag);
      }
    }
    const wrapHead = (inner: string) =>
      inner ? `<g transform="${headTransform}">${inner}</g>` : '';
    headBaseMarkup = wrapHead(baseParts.join(''));
    headFaceMarkup = wrapHead(faceParts.join(''));
    headFrontHairMarkup = wrapHead(frontHairParts.join(''));
  }

  const [
    hairBack,
    pelvis,
    neckCollar,
    bodice,
    head,
    headBase,
    headFace,
    headFrontHair,
    handLeft,
    handRight,
    shoeLeft,
    shoeRight,
    armLeftFull,
    armRightSleeve,
    legLeftSkin,
    legRightSkin,
    skirtBack,
    skirtFront,
    braidLeft,
    braidRight,
  ] = await Promise.all([
    rasterizeSvgFragment(allDefsMarkup, serialize(rootSvg.querySelector(s.hairBack)), b.hairBack, ts),
    rasterizeSvgFragment(allDefsMarkup, pelvisPathsMarkup, b.pelvis, ts),
    rasterizeSvgFragment(
      allDefsMarkup,
      serialize(rootSvg.querySelector(s.collarBack)) +
        serialize(rootSvg.querySelector(s.neckShoulders)),
      b.neckCollar,
      ts
    ),
    rasterizeSvgFragment(
      allDefsMarkup,
      serialize(rootSvg.querySelector(s.bodice)) +
        serialize(rootSvg.querySelector(s.accents)),
      b.bodice,
      ts
    ),
    rasterizeSvgFragment(allDefsMarkup, serialize(headEl), b.head, ts),
    rasterizeSvgFragment(allDefsMarkup, headBaseMarkup, b.head, ts),
    rasterizeSvgFragment(allDefsMarkup, headFaceMarkup, b.head, ts),
    rasterizeSvgFragment(allDefsMarkup, headFrontHairMarkup, b.head, ts),
    rasterizeSvgFragment(allDefsMarkup, serialize(rootSvg.querySelector(s.handLeft)), b.handLeft, ts),
    rasterizeSvgFragment(allDefsMarkup, serialize(rootSvg.querySelector(s.handRight)), b.handRight, ts),
    rasterizeSvgFragment(allDefsMarkup, legLeft.shoeMarkup, b.shoeLeft, ts),
    rasterizeSvgFragment(allDefsMarkup, legRight.shoeMarkup, b.shoeRight, ts),
    rasterizeSvgFragment(
      allDefsMarkup,
      serialize(rootSvg.querySelector(s.wristStubLeft)) +
        serialize(rootSvg.querySelector(s.sleeveLeft)),
      b.armLeftFull,
      ts
    ),
    rasterizeSvgFragment(
      allDefsMarkup,
      serialize(rootSvg.querySelector(s.wristStubRight)) +
        serialize(rootSvg.querySelector(s.sleeveRight)),
      b.armRightSleeve,
      ts
    ),
    rasterizeSvgFragment(allDefsMarkup, legLeft.skinMarkup, b.legLeftSkin, ts),
    rasterizeSvgFragment(allDefsMarkup, legRight.skinMarkup, b.legRightSkin, ts),
    rasterizeSvgFragment(allDefsMarkup, serialize(rootSvg.querySelector(s.skirtBack)), b.skirtBack, ts),
    rasterizeSvgFragment(allDefsMarkup, serialize(rootSvg.querySelector(s.skirtFront)), b.skirtFront, ts),
    rasterizeSvgFragment(allDefsMarkup, braidLeftMarkup, b.braidLeft, ts),
    rasterizeSvgFragment(allDefsMarkup, braidRightMarkup, b.braidRight, ts),
  ]);

  const { upper: armLeftUpper, fore: armLeftFore } = splitBentSleeveCanvas(
    armLeftFull,
    manifest.rest.vLeftShoulder,
    manifest.rest.vLeftElbow,
    manifest.rest.vLeftWrist,
    manifest.rest.bentElbowCapRadius,
    ts
  );

  return {
    manifest,
    hairBack,
    pelvis,
    neckCollar,
    bodice,
    head,
    headBase,
    headFace,
    headFrontHair,
    handLeft,
    handRight,
    shoeLeft,
    shoeRight,
    armLeftUpper,
    armLeftFore,
    armRightSleeve,
    legLeftSkin,
    legRightSkin,
    skirtBack,
    skirtFront,
    braidLeft,
    braidRight,
  };
}
