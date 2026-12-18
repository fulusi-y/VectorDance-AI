import type { CharacterRigSpec } from '../types/character';
import type { MotionFrame } from '../types/motion';
import { stepSecondarySpring, type SpringState } from '../utils/bezierSpring';
import { sampleMotionFrameAtTime } from '../utils/interpolation';
import { drawCharacterToCanvas } from './svgRigRuntime';
import {
  characterRegistry,
  type LoadedLayeredSvgAssets,
} from '@vectordance/character-engine';
import { apiClient } from './apiClient';
import { downloadBase64File } from '../utils/formatters';

export interface ExportVideoParams {
  frames: MotionFrame[];
  duration: number;
  rig: CharacterRigSpec;
  fps: number;
  format: 'mp4' | 'webm';
  transparent: boolean;
  onProgress?: (pct: number) => void;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || '');
      const base64 = result.split(',')[1] || '';
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('Failed to read rendered video buffer'));
    reader.readAsDataURL(blob);
  });
}

export async function exportCharacterDanceVideo(
  params: ExportVideoParams
): Promise<{ filename: string; usedFfmpeg: boolean }> {
  const { frames, duration, rig, fps, format, transparent, onProgress } = params;
  const width = 720;
  const height = 792;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable');

  let layeredAssets: LoadedLayeredSvgAssets | null = null;
  if (rig.layered_svg_url) {
    try {
      layeredAssets = await characterRegistry.loadAssetsByUrl(rig.layered_svg_url);
    } catch {
      layeredAssets = null;
    }
  }

  const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
    ? 'video/webm;codecs=vp9'
    : 'video/webm';

  const stream = canvas.captureStream(fps);
  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: 3_500_000,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data.size > 0) chunks.push(ev.data);
  };

  const recordingDone = new Promise<Blob>((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }));
  });

  recorder.start(100);

  const totalFrames = Math.max(1, Math.floor(duration * fps));
  const dt = 1 / fps;
  let spring: SpringState = { offsetX: 0, offsetY: 0, velocityX: 0, velocityY: 0 };
  let prevRootX = frames[0]?.root.x ?? 0.5;
  let prevRootY = frames[0]?.root.y ?? 0.54;

  for (let i = 0; i <= totalFrames; i += 1) {
    const t = Math.min(duration, i * dt);
    const frame = sampleMotionFrameAtTime(frames, t);
    if (frame) {
      const vx = ((frame.root.x - prevRootX) / dt) * 180;
      const vy = ((frame.root.y - prevRootY) / dt) * 180;
      prevRootX = frame.root.x;
      prevRootY = frame.root.y;
      spring = stepSecondarySpring(
        spring,
        vx,
        vy,
        rig.spring.stiffness,
        rig.spring.damping,
        dt
      );
      drawCharacterToCanvas(ctx, frame, rig, {
        width,
        height,
        backgroundColor: transparent ? null : '#F6F5F0',
        springOffset: spring,
        layeredAssets,
      });
    }
    onProgress?.(Math.min(85, Math.round((i / totalFrames) * 85)));
    // Yield roughly at frame interval so MediaRecorder captures crisp frames
    await new Promise((r) => setTimeout(r, Math.max(8, Math.round(dt * 1000))));
  }

  recorder.stop();
  const webmBlob = await recordingDone;
  onProgress?.(90);

  const base64Webm = await blobToBase64(webmBlob);
  let finalFormat = 'webm';
  let finalMime = 'video/webm';
  let finalBase64 = base64Webm;
  let usedFfmpeg = false;

  if (format === 'mp4' && !transparent) {
    const transcoded = await apiClient.transcodeVideoWithFfmpeg({
      videoBase64: base64Webm,
      format: 'mp4',
      fps,
      transparent,
    });
    finalFormat = transcoded.format;
    finalMime = transcoded.mime_type;
    finalBase64 = transcoded.data_base64;
    usedFfmpeg = transcoded.transcoded_with_ffmpeg;
  }

  onProgress?.(100);
  const filename = `vectordance_${rig.id}_${Date.now()}.${finalFormat}`;
  downloadBase64File(filename, finalBase64, finalMime);
  return { filename, usedFfmpeg };
}
