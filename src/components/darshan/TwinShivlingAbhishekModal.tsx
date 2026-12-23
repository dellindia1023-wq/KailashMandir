import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  Bell,
  Check,
  CheckCircle2,
  Lock,
  LogOut,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type { VirtualSevaType } from "@/lib/sevaPlatform";
import type { TempleDeity } from "@/lib/sanctumDeities";
import AspectLockedStage, {
  resolveTargetsForPhoto,
} from "@/components/darshan/AspectLockedStage";
import SanctumRitualCanvas, {
  type ActiveRitualEffect,
  type AppliedShringarState,
} from "@/components/darshan/SanctumRitualCanvas";
import {
  STRICT_STEP_DURATION_SECONDS,
  VEDIC_RITUAL_STEPS,
  type VedicRitualStep,
} from "@/lib/vedicRitualSteps";
import {
  playDamruBeatAudio,
  playGhantaBellAudio,
  VedicStepAudioEngine,
} from "@/lib/vedicRitualAudio";

interface TwinShivlingAbhishekModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  deity?: TempleDeity | null;
  customAudioUrl?: string | null;
  vedicSteps?: VedicRitualStep[];
  stepAudioUrls?: Record<string, string>;
  onStepComplete?: (sevaType: VirtualSevaType) => Promise<void>;
  onAllStepsComplete?: () => Promise<void>;
}

const RING_RADIUS = 30;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export const TwinShivlingAbhishekModal = ({
  open,
  onOpenChange,
  deity,
  customAudioUrl,
  vedicSteps = VEDIC_RITUAL_STEPS,
  stepAudioUrls,
  onStepComplete,
  onAllStepsComplete,
}: TwinShivlingAbhishekModalProps) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [unlockedIndex, setUnlockedIndex] = useState(0);
  const [completedStepNumbers, setCompletedStepNumbers] = useState<number[]>([]);
  const [isStepRunning, setIsStepRunning] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [autoAdvance, setAutoAdvance] = useState(true);
  const [muted, setMuted] = useState(false);
  const [bellRinging, setBellRinging] = useState(false);
  const [damruShaking, setDamruShaking] = useState(false);
  const [diyaLit, setDiyaLit] = useState(false);
  const [allDone, setAllDone] = useState(false);
  const [inlineHint, setInlineHint] = useState<string | null>(null);

  const audioEngineRef = useRef<VedicStepAudioEngine | null>(null);
  const stepStartTsRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);
  const stepRowRef = useRef<HTMLDivElement | null>(null);
  const hintTimerRef = useRef<number | null>(null);

  if (!audioEngineRef.current) {
    audioEngineRef.current = new VedicStepAudioEngine();
  }

  const currentStep: VedicRitualStep = vedicSteps[activeIndex] || vedicSteps[0];
  const currentStepDurationSec =
    currentStep.durationSeconds || STRICT_STEP_DURATION_SECONDS;
  const currentStepDurationMs = currentStepDurationSec * 1000;

  const appliedShringar = useMemo<AppliedShringarState>(() => {
    const doneSet = new Set(completedStepNumbers);
    return {
      itra: doneSet.has(8) || (isStepRunning && currentStep.stepNumber === 8),
      chandan: doneSet.has(9) || (isStepRunning && currentStep.stepNumber === 9),
      lal_chandan: doneSet.has(10) || (isStepRunning && currentStep.stepNumber === 10),
      bilvapatra: doneSet.has(11) || (isStepRunning && currentStep.stepNumber === 11),
      pushpa_mala: doneSet.has(12) || (isStepRunning && currentStep.stepNumber === 12),
      prashad: doneSet.has(13) || (isStepRunning && currentStep.stepNumber === 13),
    };
  }, [completedStepNumbers, isStepRunning, currentStep.stepNumber]);

  const activeEffect: ActiveRitualEffect = isStepRunning ? currentStep.effect : null;
  const isPhase1Liquid = currentStep.phaseIndex === 1;

  const photoUrl = isPhase1Liquid
    ? deity?.abhishek_image_url ||
      deity?.shringar_image_url ||
      "/images/sanctum/twin-shivling-abhishek.jpg"
    : deity?.shringar_image_url ||
      deity?.abhishek_image_url ||
      "/images/sanctum/twin-shivling-shringar.jpg";

  const targets = useMemo(() => resolveTargetsForPhoto(deity, photoUrl), [deity, photoUrl]);
  const singleStream = deity?.shrine_mode !== "twin_abhishek";

  const showSubtleHint = useCallback((msg: string) => {
    setInlineHint(msg);
    if (hintTimerRef.current) window.clearTimeout(hintTimerRef.current);
    hintTimerRef.current = window.setTimeout(() => setInlineHint(null), 2400);
  }, []);

  const stopAllAudioAndTimer = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (hintTimerRef.current !== null) {
      window.clearTimeout(hintTimerRef.current);
      hintTimerRef.current = null;
    }
    audioEngineRef.current?.stopPreviousTrack();
  }, []);

  useEffect(() => {
    if (!open) {
      stopAllAudioAndTimer();
      setIsStepRunning(false);
    }
    return () => {
      stopAllAudioAndTimer();
    };
  }, [open, stopAllAudioAndTimer]);

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    audioEngineRef.current?.setMuted(next);
  };

  const triggerBellVisual = () => {
    setBellRinging(false);
    window.setTimeout(() => setBellRinging(true), 15);
    if (!muted) playGhantaBellAudio();
    window.setTimeout(() => setBellRinging(false), 1200);
  };

  const triggerDamruVisual = () => {
    setDamruShaking(false);
    window.setTimeout(() => setDamruShaking(true), 15);
    if (!muted) playDamruBeatAudio();
    window.setTimeout(() => setDamruShaking(false), 1100);
  };

  const finishStep = useCallback(
    async (stepIdx: number) => {
      const finishedStep = vedicSteps[stepIdx];
      if (!finishedStep) return;

      const finishedDurationMs =
        (finishedStep.durationSeconds || STRICT_STEP_DURATION_SECONDS) * 1000;
      setIsStepRunning(false);
      setElapsedMs(finishedDurationMs);
      audioEngineRef.current?.stopPreviousTrack();

      if (finishedStep.stepNumber === 14) {
        setDiyaLit(true);
      }

      setCompletedStepNumbers((prev) =>
        prev.includes(finishedStep.stepNumber) ? prev : [...prev, finishedStep.stepNumber]
      );

      if (onStepComplete) {
        await onStepComplete(finishedStep.sevaType);
      }

      const nextIdx = stepIdx + 1;
      if (nextIdx < vedicSteps.length) {
        setUnlockedIndex((prev) => Math.max(prev, nextIdx));
        if (autoAdvance) {
          setActiveIndex(nextIdx);
          window.setTimeout(() => {
            startStepByIndex(nextIdx);
          }, 500);
        } else {
          setActiveIndex(nextIdx);
        }
      } else {
        setAllDone(true);
        if (onAllStepsComplete) {
          await onAllStepsComplete();
        }
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [autoAdvance, onAllStepsComplete, onStepComplete, vedicSteps]
  );

  const startStepByIndex = useCallback(
    (stepIdx: number) => {
      const step = vedicSteps[stepIdx];
      if (!step) return;

      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }

      const stepMs = (step.durationSeconds || STRICT_STEP_DURATION_SECONDS) * 1000;
      setActiveIndex(stepIdx);
      setElapsedMs(0);
      setIsStepRunning(true);
      setInlineHint(null);

      if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
        navigator.vibrate(35);
      }

      const stepTrackUrl =
        stepAudioUrls?.[String(step.stepNumber)] ||
        (step.stepNumber === 14 ? customAudioUrl : null);

      audioEngineRef.current?.playStepMantra(step, {
        customTrackUrl: stepTrackUrl,
        muted,
        onInstrumentPulse: () => {
          setBellRinging(true);
          setDamruShaking(true);
          window.setTimeout(() => {
            setBellRinging(false);
            setDamruShaking(false);
          }, 1100);
        },
      });

      stepStartTsRef.current = performance.now();

      const tickProgress = (now: number) => {
        const diff = now - stepStartTsRef.current;
        if (diff >= stepMs) {
          setElapsedMs(stepMs);
          rafRef.current = null;
          void finishStep(stepIdx);
          return;
        }
        setElapsedMs(diff);
        rafRef.current = requestAnimationFrame(tickProgress);
      };

      rafRef.current = requestAnimationFrame(tickProgress);
    },
    [customAudioUrl, finishStep, muted, stepAudioUrls, vedicSteps]
  );

  const handleExitModal = () => {
    stopAllAudioAndTimer();
    setIsStepRunning(false);
    onOpenChange(false);
  };

  const handleStepCircleClick = (idx: number) => {
    if (isStepRunning) {
      showSubtleHint(`⏱️ ${currentStep.shortLabel} (${remainingSeconds}s remaining)`);
      return;
    }
    if (idx > unlockedIndex) {
      const lockedStep = vedicSteps[unlockedIndex];
      showSubtleHint(
        `🔒 Complete "${lockedStep.shortLabel}" (${lockedStep.durationSeconds}s) first`
      );
      return;
    }
    startStepByIndex(idx);
  };

  const resetEntireRitual = () => {
    stopAllAudioAndTimer();
    setActiveIndex(0);
    setUnlockedIndex(0);
    setCompletedStepNumbers([]);
    setIsStepRunning(false);
    setElapsedMs(0);
    setDiyaLit(false);
    setAllDone(false);
    setInlineHint(null);
  };

  useEffect(() => {
    const container = stepRowRef.current;
    if (!container) return;
    const activeChild = container.children[activeIndex] as HTMLElement | undefined;
    if (activeChild && typeof activeChild.scrollIntoView === "function") {
      activeChild.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
    }
  }, [activeIndex]);

  const progressFraction = Math.min(1, Math.max(0, elapsedMs / currentStepDurationMs));
  const remainingSeconds = Math.max(0, Math.ceil((currentStepDurationMs - elapsedMs) / 1000));
  const dashOffset = RING_CIRCUMFERENCE * (1 - progressFraction);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="fixed inset-0 z-[120] left-0 top-0 translate-x-0 translate-y-0 max-w-none w-screen h-dvh max-h-dvh p-0 m-0 border-0 rounded-none bg-black text-white overflow-hidden flex flex-col [&>button]:hidden">
        <DialogTitle className="sr-only">
          14-Step Vedic Sanctum Abhishek, Shringar &amp; Aarti
        </DialogTitle>
        <DialogDescription className="sr-only">
          Full-screen interactive 15-second-per-step Vedic Panchamrit Abhishek, Shringar, Bhog &amp; Maha Aarti with synchronized mantras.
        </DialogDescription>

        {/* FULL-BLEED PIXEL-LOCKED SANCTUM STAGE */}
        <div className="relative flex-1 w-full h-full overflow-hidden bg-black">
          <AspectLockedStage
            imageSrc={photoUrl}
            imageAlt={`${deity?.name || "Baba Kailash Mahadev"} Vedic Sanctum`}
            maxImageHeightRatio={0.8}
            ambientChildren={
              <SanctumRitualCanvas
                layerMode="ambient"
                activeEffect={activeEffect}
                aartiActive={isStepRunning && currentStep.effect === "maha_aarti"}
                diyaLit={diyaLit || currentStep.phaseIndex >= 2}
                singleStream={singleStream}
                targets={targets}
                bellRinging={bellRinging}
                damruShaking={damruShaking}
              />
            }
          >
            <SanctumRitualCanvas
              layerMode="aligned"
              activeEffect={activeEffect}
              aartiActive={false}
              diyaLit={false}
              singleStream={singleStream}
              targets={targets}
              appliedShringar={appliedShringar}
            />
          </AspectLockedStage>

          {/* TOP FLOATING HEADER OVERLAY */}
          <div className="absolute top-0 inset-x-0 z-30 px-3 sm:px-6 pt-3 pb-2 flex items-center justify-between gap-2 bg-gradient-to-b from-black/75 via-black/35 to-transparent">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <Badge className="bg-amber-500/25 border border-amber-300/45 text-amber-100 text-[10px] sm:text-xs backdrop-blur-md">
                  Phase {currentStep.phaseIndex}/3 · {currentStep.phase}
                </Badge>
                <Badge className="bg-black/65 border border-white/20 text-white text-[10px] sm:text-xs backdrop-blur-md">
                  Step {currentStep.stepNumber}/14
                </Badge>
              </div>
              <p className="font-heading font-bold text-sm sm:text-lg text-white drop-shadow mt-0.5 truncate">
                {deity?.icon_emoji || "🔱"} {deity?.name || "Baba Kailash Mahadev"} ·{" "}
                <span className="text-amber-300">{currentStep.hindiTitle}</span>
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={muted ? "Unmute Mantra" : "Mute Mantra"}
                className="w-10 h-10 rounded-full bg-black/65 hover:bg-black/85 border border-amber-300/40 backdrop-blur-md flex items-center justify-center text-white shadow-lg"
              >
                {muted ? <VolumeX className="h-4 w-4 text-white/70" /> : <Volume2 className="h-4 w-4 text-amber-300" />}
              </button>
              <button
                type="button"
                onClick={handleExitModal}
                aria-label="Exit Vedic Puja"
                className="w-10 h-10 rounded-full bg-black/65 hover:bg-rose-600/80 border border-white/30 text-white shadow-lg backdrop-blur-md flex items-center justify-center"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {inlineHint && (
            <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-40 rounded-full bg-black/80 border border-amber-400/50 px-3.5 py-1 text-xs font-medium text-amber-200 backdrop-blur-md shadow-lg">
              {inlineHint}
            </div>
          )}

          {/* RIGHT FLOATING INSTRUMENT MEDALLIONS (GHANTA & DAMRU) */}
          <div className="absolute right-3 sm:right-5 top-[42%] -translate-y-1/2 z-30 flex flex-col gap-3">
            <button
              type="button"
              onClick={triggerBellVisual}
              className="flex flex-col items-center gap-1 group"
              title="Ring Temple Ghanta"
            >
              <div
                className={`w-12 h-12 rounded-full bg-black/60 border border-amber-300/55 backdrop-blur-xl flex items-center justify-center shadow-[0_6px_20px_rgba(0,0,0,0.5)] transition-transform active:scale-90 ${
                  bellRinging ? "ring-4 ring-amber-400/55 bg-amber-500/35" : ""
                }`}
              >
                <Bell className={`h-5 w-5 text-amber-300 ${bellRinging ? "animate-ghanta-swing" : ""}`} />
              </div>
              <span className="text-[10px] font-semibold text-amber-100 bg-black/65 px-2 py-0.5 rounded-full border border-white/10">
                Ghanta
              </span>
            </button>

            <button
              type="button"
              onClick={triggerDamruVisual}
              className="flex flex-col items-center gap-1 group"
              title="Play Shiv Damru"
            >
              <div
                className={`w-12 h-12 rounded-full bg-black/60 border border-orange-400/55 backdrop-blur-xl flex items-center justify-center shadow-[0_6px_20px_rgba(0,0,0,0.5)] transition-transform active:scale-90 ${
                  damruShaking ? "ring-4 ring-orange-400/55 bg-orange-500/35" : ""
                }`}
              >
                <span className={`text-xl inline-block ${damruShaking ? "animate-damru-shake" : ""}`}>
                  🥁
                </span>
              </div>
              <span className="text-[10px] font-semibold text-orange-100 bg-black/65 px-2 py-0.5 rounded-full border border-white/10">
                Damru
              </span>
            </button>
          </div>

          {/* BOTTOM FLOATING TRANSLUCENT MANTRA + 15-SEC PROGRESS & 14-STEP CAROUSEL */}
          <div className="absolute bottom-0 inset-x-0 z-30 px-3 sm:px-6 pb-4 pt-6 bg-gradient-to-t from-black/95 via-black/82 to-transparent space-y-2.5">
            {allDone && (
              <div className="max-w-2xl mx-auto rounded-2xl border border-emerald-400/55 bg-emerald-950/80 backdrop-blur-xl px-4 py-3 flex flex-wrap items-center justify-between gap-2.5 text-xs sm:text-sm shadow-xl">
                <span className="font-semibold text-emerald-100 flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-amber-300 shrink-0" />
                  सम्पूर्ण १४-चरण वैदिक पूजा एवं महाआरती पूर्ण — हर हर महादेव!
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={resetEntireRitual}
                    className="h-8 rounded-full border-emerald-300/45 bg-black/50 hover:bg-black/75 text-white text-xs"
                  >
                    <RotateCcw className="h-3.5 w-3.5 mr-1" /> Again
                  </Button>
                  <Button
                    size="sm"
                    onClick={handleExitModal}
                    className="h-8 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-bold text-xs"
                  >
                    <LogOut className="h-3.5 w-3.5 mr-1" /> Exit Darshan
                  </Button>
                </div>
              </div>
            )}

            {/* Synchronized Sanskrit Mantra & Meaning */}
            <div className="max-w-2xl mx-auto text-center space-y-0.5 px-2">
              <p className="font-heading text-sm sm:text-lg font-bold text-amber-200 leading-snug drop-shadow">
                {currentStep.sanskritMantra}
              </p>
              <p className="text-[11px] sm:text-xs text-white/85 line-clamp-2 leading-relaxed">
                {currentStep.meaning}
              </p>
            </div>

            {/* Linear 15s Timer Bar & Auto-Continue Toggle */}
            <div className="max-w-2xl mx-auto flex items-center justify-between gap-3 px-1 text-[11px] text-amber-100/90">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <span className="font-mono font-bold text-amber-300 shrink-0">
                  {isStepRunning
                    ? `⏱️ ${remainingSeconds}s`
                    : completedStepNumbers.includes(currentStep.stepNumber)
                    ? `✓ ${currentStepDurationSec}s Done`
                    : `${currentStepDurationSec}s Step`}
                </span>
                <div className="h-1.5 flex-1 rounded-full bg-white/15 overflow-hidden">
                  <div
                    className={`h-full bg-gradient-to-r ${currentStep.accentGradient} transition-[width] duration-75`}
                    style={{ width: `${Math.round(progressFraction * 100)}%` }}
                  />
                </div>
              </div>

              <label className="flex items-center gap-1.5 shrink-0 cursor-pointer">
                <span className="text-[10px] sm:text-[11px] text-white/80">Auto-Next</span>
                <Switch
                  checked={autoAdvance}
                  onCheckedChange={setAutoAdvance}
                  className="scale-75"
                />
              </label>
            </div>

            {/* Horizontal 14-Step Circular Progress Tray */}
            <div
              ref={stepRowRef}
              className="max-w-3xl mx-auto flex items-center gap-3 overflow-x-auto scrollbar-hide px-2 py-1"
            >
              {vedicSteps.map((step, idx) => {
                const isActive = idx === activeIndex;
                const isCompleted = completedStepNumbers.includes(step.stepNumber);
                const isLocked = idx > unlockedIndex && !isCompleted;

                return (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() => handleStepCircleClick(idx)}
                    disabled={isLocked}
                    className={`relative flex flex-col items-center gap-1.5 shrink-0 min-w-[74px] transition-all ${
                      isLocked ? "opacity-45 cursor-not-allowed" : "cursor-pointer active:scale-95"
                    }`}
                  >
                    <div className="relative w-16 h-16 flex items-center justify-center">
                      <svg viewBox="0 0 68 68" className="w-16 h-16 -rotate-90">
                        <circle
                          cx="34"
                          cy="34"
                          r={RING_RADIUS}
                          fill="none"
                          stroke={isActive ? "rgba(255,255,255,0.22)" : "rgba(255,255,255,0.12)"}
                          strokeWidth="4"
                        />
                        {isActive && (
                          <circle
                            cx="34"
                            cy="34"
                            r={RING_RADIUS}
                            fill="none"
                            stroke="#fbbf24"
                            strokeWidth="4.5"
                            strokeLinecap="round"
                            strokeDasharray={RING_CIRCUMFERENCE}
                            strokeDashoffset={dashOffset}
                          />
                        )}
                      </svg>

                      <div
                        className={`absolute inset-1.5 rounded-full flex items-center justify-center border shadow-md ${
                          isCompleted
                            ? "bg-emerald-500/85 border-emerald-200 text-white"
                            : isActive
                            ? `bg-gradient-to-br ${step.accentGradient} border-amber-200 text-slate-950`
                            : "bg-black/75 border-white/25 text-white"
                        }`}
                      >
                        {isLocked ? (
                          <Lock className="h-4 w-4 text-white/75" />
                        ) : isCompleted && !isActive ? (
                          <Check className="h-5 w-5 text-white" />
                        ) : (
                          <span className="text-xl leading-none">{step.emoji}</span>
                        )}
                      </div>

                      <span className="absolute -top-0.5 -right-0.5 rounded-full bg-black/85 border border-white/25 px-1.5 py-0 text-[9px] font-bold text-amber-200">
                        {step.stepNumber}
                      </span>
                    </div>

                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold leading-tight whitespace-nowrap ${
                        isActive
                          ? "bg-amber-400 text-slate-950 shadow"
                          : isCompleted
                          ? "bg-emerald-500/25 text-emerald-200 border border-emerald-400/35"
                          : "text-white/80"
                      }`}
                    >
                      {step.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Primary Action: Clear Exit on Completion OR Start/Active 15s Progress */}
            <div className="max-w-md mx-auto flex gap-2">
              {allDone && !isStepRunning ? (
                <Button
                  type="button"
                  onClick={handleExitModal}
                  className="w-full min-h-[48px] rounded-full bg-gradient-to-r from-emerald-500 via-teal-500 to-amber-500 hover:opacity-95 text-white font-bold text-xs sm:text-sm shadow-xl border border-emerald-200/50"
                >
                  <LogOut className="h-4 w-4 mr-2" />
                  🙏 Maha Aarti Sampann — Exit &amp; Return to Darshan
                </Button>
              ) : (
                <Button
                  type="button"
                  disabled={isStepRunning}
                  onClick={() => startStepByIndex(activeIndex)}
                  className="w-full min-h-[48px] rounded-full bg-gradient-to-r from-amber-400 via-orange-500 to-rose-600 hover:opacity-95 text-white font-bold text-xs sm:text-sm shadow-[0_0_24px_rgba(245,158,11,0.45)] border border-amber-200/50"
                >
                  {isStepRunning ? (
                    <>
                      <Sparkles className="h-4 w-4 mr-2 animate-spin" />
                      Offering {currentStep.shortLabel} · {remainingSeconds}s (Mantra Playing)
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4 mr-2" />
                      Begin Step {currentStep.stepNumber}: {currentStep.shortLabel} ({currentStepDurationSec}s Mantra)
                    </>
                  )}
                </Button>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default TwinShivlingAbhishekModal;
