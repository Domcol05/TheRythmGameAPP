import { APP_CONFIG } from '../config';
import { renderGameFrame, type RenderFrameParams } from './gameRenderer';

export interface RecordedVideoResult {
  blob: Blob;
  url: string;
  mimeType: string;
  extension: 'mp4' | 'webm';
}

const MIME_CANDIDATES = [
  'video/mp4;codecs=avc1,mp4a.40.2',
  'video/mp4',
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/webm',
];

export function pickSupportedMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  for (const mime of MIME_CANDIDATES) {
    if (MediaRecorder.isTypeSupported?.(mime)) {
      return mime;
    }
  }
  return '';
}

/**
 * Registra lo Stage su Canvas 720x1280 @30fps combinando:
 * - stream video del Canvas (Split-Screen 34%/66% o Full Camera specchiata)
 * - stream audio proveniente dal Record Bus di audioMixer.ts
 * Con fallback MIME automatico MP4 (iOS Safari) -> WebM.
 */
export class VideoRecorderController {
  private ctx: CanvasRenderingContext2D | null = null;
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private mimeType = '';
  private canvasStream: MediaStream | null = null;
  private stopResolver: ((res: RecordedVideoResult | null) => void) | null = null;

  public start(audioStream?: MediaStream | null): boolean {
    if (typeof MediaRecorder === 'undefined') return false;

    this.chunks = [];
    this.mimeType = pickSupportedMimeType();

    const canvas = document.createElement('canvas');
    canvas.width = APP_CONFIG.canvasWidth;
    canvas.height = APP_CONFIG.canvasHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;

    this.ctx = ctx;

    const canvasStream = canvas.captureStream(APP_CONFIG.canvasFps);
    this.canvasStream = canvasStream;

    const tracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];
    if (audioStream) {
      tracks.push(...audioStream.getAudioTracks());
    }

    const combined = new MediaStream(tracks);

    try {
      const options: MediaRecorderOptions = this.mimeType
        ? {
            mimeType: this.mimeType,
            videoBitsPerSecond: 3_500_000,
            audioBitsPerSecond: 128_000,
          }
        : {
            videoBitsPerSecond: 3_500_000,
            audioBitsPerSecond: 128_000,
          };

      const recorder = new MediaRecorder(combined, options);
      this.recorder = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          this.chunks.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const finalMime = recorder.mimeType || this.mimeType || 'video/mp4';
        const ext: 'mp4' | 'webm' = finalMime.includes('webm') ? 'webm' : 'mp4';
        const blob = new Blob(this.chunks, { type: finalMime });
        const result: RecordedVideoResult | null =
          blob.size > 0
            ? {
                blob,
                url: URL.createObjectURL(blob),
                mimeType: finalMime,
                extension: ext,
              }
            : null;

        this.cleanupTracks();
        const resolver = this.stopResolver;
        this.stopResolver = null;
        resolver?.(result);
      };

      recorder.start(250);
      return true;
    } catch {
      this.cleanupTracks();
      return false;
    }
  }

  public renderFrame(params: RenderFrameParams): void {
    if (!this.ctx || !this.recorder || this.recorder.state === 'inactive') return;
    renderGameFrame(this.ctx, params);
  }

  public pause(): void {
    if (this.recorder && this.recorder.state === 'recording') {
      try {
        this.recorder.pause();
      } catch {
        // ignore
      }
    }
  }

  public resume(): void {
    if (this.recorder && this.recorder.state === 'paused') {
      try {
        this.recorder.resume();
      } catch {
        // ignore
      }
    }
  }

  public isRecording(): boolean {
    return !!this.recorder && this.recorder.state !== 'inactive';
  }

  public stop(): Promise<RecordedVideoResult | null> {
    if (!this.recorder || this.recorder.state === 'inactive') {
      this.cleanupTracks();
      return Promise.resolve(null);
    }

    return new Promise((resolve) => {
      this.stopResolver = resolve;
      try {
        this.recorder?.stop();
      } catch {
        this.cleanupTracks();
        resolve(null);
      }
    });
  }

  private cleanupTracks(): void {
    this.canvasStream?.getTracks().forEach((tr) => tr.stop());
    this.canvasStream = null;
    this.recorder = null;
    this.ctx = null;
  }
}

export const videoRecorder = new VideoRecorderController();

/**
 * Esporta/condivide il video registrato tramite Web Share API nativa iOS (`navigator.share({ files })`)
 * con fallback automatico al download del file.
 */
export async function shareOrDownloadVideo(
  result: RecordedVideoResult,
  title: string,
): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const safeName = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'freestyle';
  const filename = `rhyme-game-${safeName}.${result.extension}`;

  if (typeof navigator !== 'undefined' && typeof File !== 'undefined' && navigator.share) {
    try {
      const file = new File([result.blob], filename, { type: result.mimeType });
      if (!navigator.canShare || navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `The Rhyme Game — ${title}`,
          files: [file],
        });
        return 'shared';
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return 'cancelled';
      }
      // Fallback a download
    }
  }

  const a = document.createElement('a');
  a.href = result.url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  return 'downloaded';
}
