import { getLocalBeatBlob } from '../storage/db';
import type { BeatItem } from '../types';

/**
 * Player audio condiviso per riprodurre sia beat di default (URL da /beats/)
 * sia beat importati salvati come Blob in IndexedDB (via ObjectURL).
 */
class BeatAudioPlayer {
  private audio: HTMLAudioElement | null = null;
  private loadedBeatId: string | null = null;
  private currentObjectUrl: string | null = null;

  private ensureAudio(): HTMLAudioElement {
    if (!this.audio) {
      this.audio = new Audio();
      this.audio.preload = 'auto';
      this.audio.setAttribute('playsinline', 'true');
      this.audio.crossOrigin = 'anonymous';
    }
    return this.audio;
  }

  public async load(beat: BeatItem): Promise<boolean> {
    const el = this.ensureAudio();
    if (this.loadedBeatId === beat.id && el.src) {
      return true;
    }

    this.revokeObjectUrl();
    let src = beat.audioUrl || '';

    if (beat.source === 'local') {
      try {
        const blob = await getLocalBeatBlob(beat.id);
        if (blob) {
          this.currentObjectUrl = URL.createObjectURL(blob);
          src = this.currentObjectUrl;
        }
      } catch {
        return false;
      }
    }

    if (!src) {
      this.loadedBeatId = null;
      el.removeAttribute('src');
      return false;
    }

    el.src = src;
    el.load();
    this.loadedBeatId = beat.id;
    return true;
  }

  public async play(beat: BeatItem, startTimeSec?: number): Promise<boolean> {
    const loaded = await this.load(beat);
    if (!loaded || !this.audio) return false;
    try {
      if (typeof startTimeSec === 'number' && Number.isFinite(startTimeSec)) {
        this.audio.currentTime = Math.max(0, startTimeSec);
      }
      await this.audio.play();
      return true;
    } catch {
      return false;
    }
  }

  public pause(): void {
    this.audio?.pause();
  }

  public stop(): void {
    if (!this.audio) return;
    this.audio.pause();
    try {
      this.audio.currentTime = 0;
    } catch {
      // ignore if not seekable yet
    }
  }

  public seek(sec: number): void {
    if (!this.audio || !Number.isFinite(sec)) return;
    try {
      this.audio.currentTime = Math.max(0, sec);
    } catch {
      // ignore if metadata not ready
    }
  }

  public setVolume(vol: number): void {
    if (!this.audio) return;
    this.audio.volume = Math.max(0, Math.min(1, vol));
  }

  public getCurrentTime(): number {
    return this.audio?.currentTime ?? 0;
  }

  public getDuration(): number {
    const d = this.audio?.duration ?? 0;
    return Number.isFinite(d) ? d : 0;
  }

  public getElement(): HTMLAudioElement {
    return this.ensureAudio();
  }

  public isPlaying(): boolean {
    return !!this.audio && !this.audio.paused && !this.audio.ended;
  }

  public clearBeat(beatId: string): void {
    if (this.loadedBeatId === beatId) {
      this.stop();
      this.loadedBeatId = null;
      this.audio?.removeAttribute('src');
      this.revokeObjectUrl();
    }
  }

  private revokeObjectUrl(): void {
    if (this.currentObjectUrl) {
      URL.revokeObjectURL(this.currentObjectUrl);
      this.currentObjectUrl = null;
    }
  }
}

export const beatAudioPlayer = new BeatAudioPlayer();
