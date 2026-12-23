/**
 * Unico clock ritmico ancorato ad AudioContext.currentTime (zero setInterval).
 * Gestisce count-in (-3..-1), pausa, jump <1 / 1>, Half-Time (½x) e calibrazione syncLagMs.
 */
export class BeatClock {
  private audioCtx: AudioContext | null = null;
  private isRunning = false;
  private isPaused = false;
  private bpm = 89;
  private countInBars = 3;
  private totalBars = 32;
  private syncLagMs = 0;

  // Stato ancorato ad AudioContext.currentTime
  private anchorAudioTime = 0;
  private anchorBeat = -12;
  private lastClickBeat = -999;

  // Metronomo opzionale
  public metronomeEnabled = false;

  public getAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.audioCtx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      this.audioCtx = new Ctx();
    }
    return this.audioCtx;
  }

  public async resumeContext(): Promise<void> {
    const ctx = this.getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        // Ignora errori autoplay finché non arriva un gesto utente
      }
    }
  }

  private nowSeconds(): number {
    const ctx = this.getAudioContext();
    return ctx ? ctx.currentTime : performance.now() / 1000;
  }

  public start(options: {
    bpm: number;
    countInBars: number;
    totalBars: number;
    syncLagMs?: number;
  }): void {
    this.bpm = Math.max(30, options.bpm);
    this.countInBars = Math.max(1, options.countInBars);
    this.totalBars = Math.max(1, options.totalBars);
    this.syncLagMs = options.syncLagMs ?? 0;

    this.anchorBeat = -(this.countInBars * 4);
    this.anchorAudioTime = this.nowSeconds();
    this.lastClickBeat = -999;
    this.isRunning = true;
    this.isPaused = false;
    void this.resumeContext();
  }

  public pause(): void {
    if (!this.isRunning || this.isPaused) return;
    this.anchorBeat = this.getCurrentBeat();
    this.anchorAudioTime = this.nowSeconds();
    this.isPaused = true;
  }

  public resume(): void {
    if (!this.isRunning || !this.isPaused) return;
    this.anchorAudioTime = this.nowSeconds();
    this.isPaused = false;
    void this.resumeContext();
  }

  public stop(): void {
    this.isRunning = false;
    this.isPaused = false;
  }

  public setBpm(nextBpm: number): void {
    const clamped = Math.max(30, nextBpm);
    if (Math.abs(clamped - this.bpm) < 0.01) return;
    const current = this.getCurrentBeat();
    this.anchorBeat = current;
    this.anchorAudioTime = this.nowSeconds();
    this.bpm = clamped;
  }

  public setSyncLagMs(ms: number): void {
    this.syncLagMs = ms;
  }

  /** Sposta la testina di `deltaBars` barre (es. -1 per <1, +1 per 1>). */
  public jumpBars(deltaBars: number): number {
    const minBeat = -(this.countInBars * 4);
    const maxBeat = Math.max(minBeat, this.totalBars * 4 - 4);
    const current = this.getCurrentBeat();
    const next = Math.max(minBeat, Math.min(maxBeat, current + deltaBars * 4));
    this.anchorBeat = next;
    this.anchorAudioTime = this.nowSeconds();
    this.lastClickBeat = Math.floor(next + this.countInBars * 4) - 1;
    return next;
  }

  /** Posizione corrente in battute (negativa durante count-in). */
  public getCurrentBeat(): number {
    if (!this.isRunning) return -(this.countInBars * 4);
    if (this.isPaused) return this.anchorBeat;
    const elapsedSec = Math.max(0, this.nowSeconds() - this.anchorAudioTime);
    const lagSec = this.syncLagMs / 1000;
    const effectiveSec = elapsedSec - lagSec;
    return this.anchorBeat + effectiveSec * (this.bpm / 60);
  }

  public getSnapshot() {
    const beatFloat = this.getCurrentBeat();
    const countInBeats = this.countInBars * 4;
    const totalBeats = this.totalBars * 4;
    const relBeat = Math.max(0, beatFloat + countInBeats);
    const activeRowIdx = Math.floor(relBeat / 4);
    const colFloat = relBeat % 4;
    const activeColIdx = Math.floor(colFloat);
    const frac = colFloat - activeColIdx;
    const barNum = beatFloat < 0 ? Math.floor(beatFloat / 4) : Math.floor(beatFloat / 4) + 1;
    const progress = Math.max(0, Math.min(1, beatFloat / totalBeats));
    const finished = this.isRunning && !this.isPaused && beatFloat >= totalBeats;

    // Trigger metronomo sintetizzato sul clock AudioContext
    if (this.isRunning && !this.isPaused && this.metronomeEnabled) {
      const floored = Math.floor(relBeat);
      if (floored !== this.lastClickBeat) {
        this.lastClickBeat = floored;
        this.triggerClick(activeColIdx === 0);
      }
    }

    return {
      beatFloat,
      relBeat,
      activeRowIdx,
      activeColIdx,
      frac,
      barNum,
      progress,
      finished,
      isPaused: this.isPaused,
    };
  }

  private triggerClick(isDownbeat: boolean): void {
    const ctx = this.getAudioContext();
    if (!ctx) return;
    try {
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = isDownbeat ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(isDownbeat ? 150 : 620, t);
      osc.frequency.exponentialRampToValueAtTime(isDownbeat ? 48 : 220, t + 0.06);
      gain.gain.setValueAtTime(isDownbeat ? 0.25 : 0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.075);
    } catch {
      // Safe fallback
    }
  }
}

export const sharedBeatClock = new BeatClock();
