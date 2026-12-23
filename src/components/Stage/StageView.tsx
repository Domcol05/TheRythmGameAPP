import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { audioMixer } from '../../core/audioMixer';
import { beatAudioPlayer } from '../../core/beatAudioPlayer';
import { sharedBeatClock } from '../../core/beatClock';
import { videoRecorder } from '../../core/videoRecorder';
import { selectActiveBeat, selectEffectiveBpm, useAppStore } from '../../state/useAppStore';
import type { SessionBar } from '../../types';

const ROW_H = 54;
const ROW_GAP = 6;
const ROW_STEP = ROW_H + ROW_GAP;

const fmtTime = (sec: number) => {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

export const StageView: React.FC = () => {
  const activeView = useAppStore((s) => s.activeView);
  const beat = useAppStore(selectActiveBeat);
  const effectiveBpm = useAppStore(selectEffectiveBpm);
  const recEnabled = useAppStore((s) => s.recEnabled);
  const recLayout = useAppStore((s) => s.recLayout);
  const countInBars = useAppStore((s) => s.countInBars);
  const metronomeOn = useAppStore((s) => s.metronomeOn);
  const sessionBars = useAppStore((s) => s.sessionBars);
  const ballLagMs = useAppStore((s) => s.ballLagMs);
  const audioProfile = useAppStore((s) => s.audioProfile);
  const micOnlyNatural = useAppStore((s) => s.micOnlyNatural);
  const beatRecVol = useAppStore((s) => s.beatRecVol);
  const voiceRecVol = useAppStore((s) => s.voiceRecVol);
  const micLagMs = useAppStore((s) => s.micLagMs);

  const toggleRecLayout = useAppStore((s) => s.toggleRecLayout);
  const toggleHalfTimeManual = useAppStore((s) => s.toggleHalfTimeManual);
  const toggleMetronome = useAppStore((s) => s.toggleMetronome);
  const startStage = useAppStore((s) => s.startStage);
  const openPostSession = useAppStore((s) => s.openPostSession);
  const exitStageToSetup = useAppStore((s) => s.exitStageToSetup);
  const setRecordedVideo = useAppStore((s) => s.setRecordedVideo);
  const showToast = useAppStore((s) => s.showToast);

  const [isPaused, setIsPaused] = useState(false);
  const [webcamActive, setWebcamActive] = useState(false);
  const [finalizing, setFinalizing] = useState(false);

  const isStageActive = activeView === 'stage';

  // Refs per animazioni GPU a 60fps senza re-render React
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const ballRef = useRef<HTMLDivElement | null>(null);
  const trailRefs = useRef<Array<HTMLDivElement | null>>([null, null, null, null]);
  const barLabelRef = useRef<HTMLSpanElement | null>(null);
  const progressFillRef = useRef<HTMLDivElement | null>(null);
  const recTimerRef = useRef<HTMLSpanElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const voiceBarRefs = useRef<Array<HTMLSpanElement | null>>([null, null, null]);
  const beatBarRefs = useRef<Array<HTMLSpanElement | null>>([null, null]);
  const lastActiveCellRef = useRef<HTMLElement | null>(null);
  const elapsedRecRef = useRef(0);
  const stoppingRef = useRef(false);

  const allRows: SessionBar[] = useMemo(() => {
    const countIn: SessionBar[] = [];
    for (let i = countInBars; i >= 1; i--) {
      countIn.push({ barNum: -i, word: '', color: null, show: false, isCountIn: true });
    }
    return [...countIn, ...sessionBars];
  }, [countInBars, sessionBars]);

  const stopCameraStream = useCallback(() => {
    if (videoRef.current?.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach((tr) => tr.stop());
      videoRef.current.srcObject = null;
    }
    setWebcamActive(false);
  }, []);

  const handleFinishSession = useCallback(async () => {
    if (stoppingRef.current) return;
    stoppingRef.current = true;
    setFinalizing(true);

    sharedBeatClock.stop();
    beatAudioPlayer.pause();

    if (videoRecorder.isRecording()) {
      const result = await videoRecorder.stop();
      setRecordedVideo(result);
    } else {
      setRecordedVideo(null);
    }

    audioMixer.teardown();
    stopCameraStream();
    setFinalizing(false);
    stoppingRef.current = false;
    openPostSession();
  }, [openPostSession, setRecordedVideo, stopCameraStream]);

  // Sincronizza parametri del clock e del mixer
  useEffect(() => {
    sharedBeatClock.setBpm(effectiveBpm);
  }, [effectiveBpm]);

  useEffect(() => {
    sharedBeatClock.metronomeEnabled = metronomeOn;
  }, [metronomeOn]);

  useEffect(() => {
    sharedBeatClock.setSyncLagMs(ballLagMs);
  }, [ballLagMs]);

  useEffect(() => {
    audioMixer.updateConfig({
      beatRecVolPct: beatRecVol,
      voiceRecVolPct: voiceRecVol,
      micLagMs,
      micOnlyNatural,
    });
  }, [beatRecVol, voiceRecVol, micLagMs, micOnlyNatural]);

  // Avvia/ferma clock, camera, audioMixer, videoRecorder e loop rAF
  useEffect(() => {
    if (!isStageActive) {
      sharedBeatClock.stop();
      void videoRecorder.stop();
      audioMixer.teardown();
      stopCameraStream();
      if (lastActiveCellRef.current) {
        lastActiveCellRef.current.classList.remove('is-active');
        lastActiveCellRef.current = null;
      }
      return;
    }

    let cancelled = false;
    stoppingRef.current = false;
    setIsPaused(false);
    setFinalizing(false);
    elapsedRecRef.current = 0;

    sharedBeatClock.start({
      bpm: effectiveBpm,
      countInBars,
      totalBars: Math.max(1, sessionBars.length),
      syncLagMs: ballLagMs,
    });

    // Wake Lock durante lo Stage (dove supportato)
    let wakeLock: { release: () => Promise<void> } | null = null;
    if ('wakeLock' in navigator) {
      (
        navigator as unknown as {
          wakeLock: { request: (t: string) => Promise<{ release: () => Promise<void> }> };
        }
      ).wakeLock
        .request('screen')
        .then((wl) => {
          if (!cancelled) wakeLock = wl;
          else void wl.release().catch(() => {});
        })
        .catch(() => {});
    }

    // Se REC è attivo, inizializza camera frontale + audioMixer (Record Bus) + videoRecorder
    const startRecordingPipeline = async () => {
      beatAudioPlayer.setVolume(0.9);
      if (!recEnabled) {
        void beatAudioPlayer.play(beat, beat.offset);
        return;
      }

      // 1) Camera frontale
      try {
        const camStream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: 'user',
            width: { ideal: 720 },
            height: { ideal: 1280 },
          },
          audio: false,
        });
        if (cancelled) {
          camStream.getTracks().forEach((tr) => tr.stop());
          return;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = camStream;
          setWebcamActive(true);
        }
      } catch {
        showToast('Permesso fotocamera negato: puoi comunque giocare in modalità solo beat');
      }

      // 2) Prepara elemento audio & AudioMixer Record Bus
      const sharedCtx = sharedBeatClock.getAudioContext();
      await beatAudioPlayer.load(beat);
      let recordAudioStream: MediaStream | null = null;

      if (sharedCtx) {
        recordAudioStream = await audioMixer.setup(
          sharedCtx,
          {
            profile: audioProfile,
            micOnlyNatural,
            beatRecVolPct: beatRecVol,
            voiceRecVolPct: voiceRecVol,
            micLagMs,
          },
          beatAudioPlayer.getElement(),
        );
      }

      if (cancelled) {
        audioMixer.teardown();
        return;
      }

      if (!audioMixer.hasMic()) {
        showToast('Permesso microfono negato: la sessione continua in modalità solo beat');
      }

      // 3) Avvia riproduzione beat & MediaRecorder sul Canvas 720x1280 @30fps
      void beatAudioPlayer.play(beat, beat.offset);
      const started = videoRecorder.start(recordAudioStream);
      if (!started) {
        showToast('Registrazione video non supportata su questo browser');
      }
    };

    void startRecordingPipeline();

    let rafId = 0;
    let lastTime = performance.now();

    const loop = (now: number) => {
      if (cancelled) return;
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;

      const snap = sharedBeatClock.getSnapshot();
      if (snap.finished) {
        void handleFinishSession();
        return;
      }

      const st = useAppStore.getState();
      if (!snap.isPaused && st.recEnabled) {
        elapsedRecRef.current += dt;
        if (recTimerRef.current) {
          recTimerRef.current.textContent = `REC ${fmtTime(elapsedRecRef.current)}`;
        }
      }

      // Disegna frame sul Canvas offscreen di registrazione (720x1280 @30fps)
      if (st.recEnabled && videoRecorder.isRecording()) {
        videoRecorder.renderFrame({
          rows: allRows,
          activeRowIdx: snap.activeRowIdx,
          activeColIdx: snap.activeColIdx,
          frac: snap.frac,
          layout: st.recLayout,
          bpm: selectEffectiveBpm(st),
          barNum: snap.barNum,
          elapsedSec: elapsedRecRef.current,
          videoEl: videoRef.current,
        });
      }

      // Aggiorna micro VU-meter reale Voce vs Beat
      if (st.recEnabled) {
        const levels = audioMixer.getLevels();
        const vScales = [0.7, 1.0, 0.8];
        voiceBarRefs.current.forEach((el, i) => {
          if (!el) return;
          const h = Math.max(3, Math.min(13, 3 + levels.voice * 11 * vScales[i]));
          el.style.height = `${h}px`;
        });
        const bScales = [0.85, 1.0];
        beatBarRefs.current.forEach((el, i) => {
          if (!el) return;
          const h = Math.max(3, Math.min(12, 3 + levels.beat * 10 * bScales[i]));
          el.style.height = `${h}px`;
        });
      }

      if (barLabelRef.current) {
        barLabelRef.current.textContent = `Barra ${snap.barNum}`;
      }
      if (progressFillRef.current) {
        progressFillRef.current.style.width = `${snap.progress * 100}%`;
      }

      const track = trackRef.current;
      const viewport = viewportRef.current;
      if (track && viewport) {
        const targetY = 120 - snap.activeRowIdx * ROW_STEP - ROW_H / 2;
        track.style.transform = `translate3d(0, ${targetY}px, 0)`;

        const curCell = track.querySelector<HTMLElement>(
          `[data-cell="${snap.activeRowIdx}-${snap.activeColIdx}"]`,
        );
        if (curCell !== lastActiveCellRef.current) {
          lastActiveCellRef.current?.classList.remove('is-active');
          curCell?.classList.add('is-active');
          lastActiveCellRef.current = curCell;
        }

        const vpRect = viewport.getBoundingClientRect();
        const nextColIdx = (snap.activeColIdx + 1) % 4;
        const cB = track.querySelector<HTMLElement>(
          `[data-cell="${snap.activeRowIdx}-${nextColIdx}"]`,
        );

        if (curCell && vpRect.width > 0) {
          const rA = curCell.getBoundingClientRect();
          const xA = rA.left - vpRect.left + rA.width / 2;
          const yBase = rA.top - vpRect.top - 8;
          let xB = xA;
          if (cB && snap.activeColIdx < 3) {
            const rB = cB.getBoundingClientRect();
            xB = rB.left - vpRect.left + rB.width / 2;
          } else {
            const cFirst = track.querySelector<HTMLElement>(`[data-cell="${snap.activeRowIdx}-0"]`);
            if (cFirst) {
              const rF = cFirst.getBoundingClientRect();
              xB = rF.left - vpRect.left + rF.width / 2;
            }
          }

          const arcH = snap.activeColIdx === 3 ? 22 : 34;
          const bx = xA + (xB - xA) * snap.frac;
          const by = yBase - 4 * arcH * snap.frac * (1 - snap.frac);

          if (ballRef.current) {
            ballRef.current.style.transform = `translate(${bx}px, ${by}px) translate(-50%, -50%)`;
          }

          for (let t = 1; t <= 4; t++) {
            const el = trailRefs.current[t - 1];
            if (!el) continue;
            const tf = Math.max(0, snap.frac - t * 0.09);
            const tx = xA + (xB - xA) * tf;
            const ty = yBase - 4 * arcH * tf * (1 - tf);
            const size = 20 - t * 3.5;
            el.style.width = `${size}px`;
            el.style.height = `${size}px`;
            el.style.opacity = `${0.52 - t * 0.11}`;
            el.style.transform = `translate(${tx}px, ${ty}px) translate(-50%, -50%)`;
          }
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);

    const handlePageHide = () => {
      sharedBeatClock.stop();
      beatAudioPlayer.pause();
      void videoRecorder.stop();
      audioMixer.teardown();
      stopCameraStream();
      if (wakeLock) void wakeLock.release().catch(() => {});
    };
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      cancelled = true;
      window.removeEventListener('pagehide', handlePageHide);
      cancelAnimationFrame(rafId);
      sharedBeatClock.stop();
      beatAudioPlayer.pause();
      void videoRecorder.stop();
      audioMixer.teardown();
      stopCameraStream();
      if (wakeLock) void wakeLock.release().catch(() => {});
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isStageActive, sessionBars]);

  const handleTogglePause = () => {
    setIsPaused((prev) => {
      const next = !prev;
      if (next) {
        sharedBeatClock.pause();
        beatAudioPlayer.pause();
        videoRecorder.pause();
      } else {
        sharedBeatClock.resume();
        videoRecorder.resume();
        void beatAudioPlayer.play(beat, beatAudioPlayer.getCurrentTime() || beat.offset);
      }
      return next;
    });
  };

  const handleEnableWebcam = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user' },
        audio: false,
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        setWebcamActive(true);
        showToast('Webcam frontale attiva');
      }
    } catch {
      showToast('Anteprima simulata (permesso webcam negato)');
    }
  };

  const isHalfActive = effectiveBpm < beat.bpm;

  return (
    <section className={`view-layer stage-layer ${!isStageActive ? 'hidden-view' : ''}`}>
      {/* Header Stage minimale */}
      <header
        className="stage-safe-header relative z-30 flex items-center justify-between gap-2 px-3 pb-2 shrink-0"
        style={{
          paddingTop: 'max(14px, calc(env(safe-area-inset-top, 0px) + 12px))',
        }}
      >
        <button
          type="button"
          onClick={() => {
            setIsPaused(true);
            sharedBeatClock.pause();
            beatAudioPlayer.pause();
            videoRecorder.pause();
          }}
          className="pressable w-9 h-9 rounded-full bg-black/28 border border-white/18 backdrop-blur-md flex items-center justify-center"
          aria-label="Pausa"
        >
          <ChevronLeft size={18} strokeWidth={2.5} />
        </button>

        <div className="flex items-center gap-1.5">
          <span className="tabular px-2.5 py-1 rounded-full text-[11px] font-black bg-black/30 border border-white/18 backdrop-blur-md">
            {Math.round(effectiveBpm)} BPM
          </span>
          <button
            type="button"
            onClick={toggleHalfTimeManual}
            className={`pressable px-2.5 py-1 rounded-full text-[11px] font-black ${
              isHalfActive
                ? 'bg-[#FACC15] text-[#1A103D]'
                : 'bg-white/15 border border-white/20 backdrop-blur-md'
            }`}
          >
            ½x
          </button>
          <button
            type="button"
            onClick={toggleMetronome}
            className="pressable w-8 h-8 rounded-full bg-white/15 border border-white/20 backdrop-blur-md flex items-center justify-center"
            title="Metronomo Web Audio"
            aria-label="Attiva o disattiva metronomo"
          >
            {metronomeOn ? <Volume2 size={15} /> : <VolumeX size={15} />}
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          {recEnabled && (
            <button
              type="button"
              onClick={toggleRecLayout}
              className="pressable px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-black/35 border border-white/20 backdrop-blur-md"
            >
              {recLayout === 'split' ? 'Split' : 'Full'}
            </button>
          )}
          <button
            type="button"
            disabled={finalizing}
            onClick={() => void handleFinishSession()}
            className="pressable px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-[#FACC15] text-[#1A103D] disabled:opacity-60"
          >
            {finalizing ? '...' : 'Fine'}
          </button>
        </div>
      </header>

      {/* Spazio principale Stage: Split-Screen (34%/66%), Full Cam o Solo Griglia */}
      <div className="relative flex-1 flex flex-col overflow-hidden">
        {recEnabled && (
          <div
            className={`overflow-hidden shrink-0 transition-all duration-300 ${
              recLayout === 'split'
                ? 'relative h-[34%] rounded-b-[24px]'
                : 'absolute inset-0 h-full rounded-none'
            }`}
          >
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={`w-full h-full object-cover scale-x-[-1] ${webcamActive ? '' : 'hidden'}`}
            />

            {!webcamActive && (
              <div
                className="w-full h-full relative flex items-center justify-center"
                style={{
                  background:
                    'radial-gradient(circle at 50% 35%, #4a2a8f 0%, #24134c 52%, #110926 100%)',
                }}
              >
                <div className="w-28 h-28 rounded-full bg-gradient-to-b from-white/16 to-white/4 border border-white/10 translate-y-4 flex flex-col items-center justify-center">
                  <div className="w-10 h-10 rounded-full bg-white/18 mb-1.5" />
                  <div className="w-20 h-9 rounded-t-full bg-white/14" />
                </div>
                <button
                  type="button"
                  onClick={() => void handleEnableWebcam()}
                  className="pressable absolute bottom-2.5 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-black/45 border border-white/20 text-[10px] font-bold backdrop-blur-md"
                >
                  Attiva webcam
                </button>
              </div>
            )}

            <div className="absolute top-2.5 left-3 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/50 border border-white/15 backdrop-blur-md">
              <span className="w-2 h-2 rounded-full bg-[#FF3B5C] rec-dot-pulse" />
              <span ref={recTimerRef} className="tabular text-[10px] font-black tracking-wide">
                REC 00:00
              </span>
            </div>
            <div className="absolute top-2.5 right-3 px-2 py-0.5 rounded-full bg-black/40 text-[9px] font-bold text-white/75 tracking-wider">
              {micOnlyNatural ? 'SOLO MIC' : 'SPECCHIATA · FRONT'}
            </div>

            {/* Micro VU Meter reale Voce vs Beat */}
            <div className="absolute bottom-2.5 right-3 flex items-center gap-2 px-2.5 py-1 rounded-full bg-black/45 border border-white/12 backdrop-blur-md">
              <div className="flex items-center gap-1">
                <span className="text-[8px] font-black text-[#4ADE80]">VOCE</span>
                <div className="flex items-end gap-[2px] h-3.5">
                  {[0, 1, 2].map((i) => (
                    <span
                      key={i}
                      ref={(el) => {
                        voiceBarRefs.current[i] = el;
                      }}
                      className="w-[2.5px] rounded-sm bg-[#4ADE80] transition-[height] duration-75"
                      style={{ height: 4 }}
                    />
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-1">
                <span className="text-[8px] font-black text-[#FACC15]">BEAT</span>
                <div className="flex items-end gap-[2px] h-3.5">
                  {[0, 1].map((i) => (
                    <span
                      key={i}
                      ref={(el) => {
                        beatBarRefs.current[i] = el;
                      }}
                      className="w-[2.5px] rounded-sm bg-[#FACC15] transition-[height] duration-75"
                      style={{ height: 4 }}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Area Griglia 5x4 + Pallina Parabolica */}
        <div
          className="relative flex-1 flex flex-col justify-center px-3 overflow-hidden"
          style={
            recEnabled && recLayout === 'full'
              ? {
                  background:
                    'linear-gradient(180deg, rgba(20,9,60,0.08) 0%, rgba(20,9,60,0.68) 45%, rgba(16,7,48,0.88) 100%)',
                }
              : undefined
          }
        >
          {!recEnabled && (
            <div className="flex justify-center mb-3 shrink-0">
              <div className="flex flex-col items-center leading-none">
                <span className="logo-pill bg-[#FFF8E6] text-[#1C1245] text-[9px] -rotate-2 z-10">
                  THE
                </span>
                <span className="logo-pill bg-[#1D1247] text-[#FFF8E6] text-[12px] -mt-1 z-20 border border-white/15">
                  RHYME
                </span>
                <span className="logo-pill bg-[#FFF8E6] text-[#1C1245] text-[9px] -mt-1 rotate-1 z-10">
                  GAME
                </span>
              </div>
            </div>
          )}

          <div ref={viewportRef} className="relative w-full h-[300px] overflow-hidden grid-mask">
            <div ref={trackRef} className="relative w-full will-change-transform">
              {allRows.map((row, idx) => (
                <div
                  key={`${row.isCountIn ? 'ci' : 'b'}-${row.barNum}-${idx}`}
                  className="flex items-center gap-1.5"
                  style={{ height: ROW_H, marginBottom: ROW_GAP }}
                >
                  <span className="tabular w-5 text-right text-[10px] font-bold text-white/45 shrink-0">
                    {row.barNum}
                  </span>
                  <div className="flex-1 grid grid-cols-4 gap-1.5 h-full">
                    <div
                      className={`stage-cell ${row.isCountIn ? 'is-countin' : ''}`}
                      data-cell={`${idx}-0`}
                    />
                    <div
                      className={`stage-cell ${row.isCountIn ? 'is-countin' : ''}`}
                      data-cell={`${idx}-1`}
                    />
                    <div
                      className={`stage-cell ${row.isCountIn ? 'is-countin' : ''}`}
                      data-cell={`${idx}-2`}
                    />
                    <div
                      className={`stage-cell overflow-hidden ${row.isCountIn ? 'is-countin' : ''}`}
                      data-cell={`${idx}-3`}
                    >
                      {row.show && row.word && row.color && (
                        <div
                          className="w-full h-full rounded-[10px] rhyme-chip text-[11px] flex items-center justify-center px-1 truncate"
                          style={{
                            background: row.color.bg,
                            borderBottomColor: row.color.border,
                          }}
                        >
                          {row.word}
                        </div>
                      )}
                    </div>
                  </div>
                  <span className="tabular w-5 text-left text-[10px] font-bold text-white/45 shrink-0">
                    {row.barNum}
                  </span>
                </div>
              ))}
            </div>

            {/* Pallina parabolica + scia di 4 sfere */}
            <div className="absolute inset-0 pointer-events-none z-20">
              {[3, 2, 1, 0].map((i) => (
                <div
                  key={i}
                  ref={(el) => {
                    trailRefs.current[i] = el;
                  }}
                  className="ball-trail"
                />
              ))}
              <div ref={ballRef} className="bouncing-ball" />
            </div>
          </div>
        </div>

        {/* Overlay Pausa */}
        {isPaused && (
          <div className="absolute inset-0 z-30 bg-[#14093b]/72 backdrop-blur-md flex flex-col items-center justify-center px-6 text-center">
            <div className="text-[12px] font-black tracking-[0.16em] text-[#FACC15] mb-1">
              GIOCO IN PAUSA
            </div>
            <p className="text-[12px] text-white/75 mb-5">
              Usa &lt;1 / 1&gt; per saltare di barra o riprendi
            </p>
            <div className="flex flex-col gap-2.5 w-full max-w-[220px]">
              <button
                type="button"
                onClick={() => {
                  setIsPaused(false);
                  sharedBeatClock.resume();
                  videoRecorder.resume();
                  void beatAudioPlayer.play(beat, beatAudioPlayer.getCurrentTime() || beat.offset);
                }}
                className="pressable btn-gold py-2.5 rounded-full text-[13px]"
              >
                Riprendi
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPaused(false);
                  startStage(true);
                }}
                className="pressable py-2.5 rounded-full bg-white/14 border border-white/20 text-[13px] font-bold"
              >
                Ricomincia
              </button>
              <button
                type="button"
                onClick={exitStageToSetup}
                className="pressable py-2 rounded-full text-[12px] font-semibold text-white/70"
              >
                Esci e torna al setup
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Mini-player Stage Liquid Glass */}
      <div
        className="relative z-30 px-3.5 pt-2 shrink-0"
        style={{
          paddingBottom: 'max(14px, calc(env(safe-area-inset-bottom, 0px) + 12px))',
        }}
      >
        <div className="glass-card !rounded-full px-3.5 py-2 flex items-center gap-2.5">
          <div
            className="w-9 h-9 rounded-full shrink-0 border border-white/20"
            style={{ background: beat.grad }}
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between">
              <div className="text-[12px] font-extrabold truncate">{beat.title}</div>
              <span ref={barLabelRef} className="tabular text-[10px] font-bold text-[#FACC15]">
                Barra -{countInBars}
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-white/15 overflow-hidden mt-1">
              <div ref={progressFillRef} className="h-full bg-[#FACC15] rounded-full w-0" />
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              const nextBeat = sharedBeatClock.jumpBars(-1);
              const sec = Math.max(
                0,
                beat.offset + (nextBeat + countInBars * 4) * (60 / effectiveBpm),
              );
              beatAudioPlayer.seek(sec);
            }}
            className="pressable w-8 h-8 rounded-full bg-white/12 text-[11px] font-black tabular flex items-center justify-center"
            aria-label="Indietro di 1 barra"
          >
            &lt;1
          </button>
          <button
            type="button"
            onClick={handleTogglePause}
            className="pressable w-9 h-9 rounded-full bg-[#FACC15] text-[#1A103D] flex items-center justify-center shadow"
            aria-label={isPaused ? 'Riprendi' : 'Pausa'}
          >
            {isPaused ? (
              <Play size={16} fill="currentColor" strokeWidth={0} className="ml-0.5" />
            ) : (
              <Pause size={16} fill="currentColor" strokeWidth={0} />
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              const nextBeat = sharedBeatClock.jumpBars(1);
              const sec = Math.max(
                0,
                beat.offset + (nextBeat + countInBars * 4) * (60 / effectiveBpm),
              );
              beatAudioPlayer.seek(sec);
            }}
            className="pressable w-8 h-8 rounded-full bg-white/12 text-[11px] font-black tabular flex items-center justify-center"
            aria-label="Avanti di 1 barra"
          >
            1&gt;
          </button>
        </div>
      </div>
    </section>
  );
};
