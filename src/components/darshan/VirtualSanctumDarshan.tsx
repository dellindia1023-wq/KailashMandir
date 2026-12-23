import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useInRouterContext, useLocation } from "react-router-dom";
import {
  ArrowLeft,
  Bell,
  BookOpen,
  Check,
  CheckCircle2,
  Download,
  Droplets,
  Flame,
  Flower2,
  Leaf,
  Lock,
  LogOut,
  MessageCircle,
  Music,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Share2,
  Sparkles,
  Volume2,
  VolumeX,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/contexts/AuthContext";
import HLSVideoPlayer from "@/components/HLSVideoPlayer";
import AspectLockedStage, {
  resolveTargetsForPhoto,
} from "@/components/darshan/AspectLockedStage";
import RealisticPujaCanvas, {
  type ActiveRitualEffect,
  type AppliedShringarState,
} from "@/components/darshan/RealisticPujaCanvas";
import { shareContentOrCard } from "@/lib/shareUtils";
import {
  fetchLiveStreamSettings,
  normalizeLiveStreamSettings,
  resolveLiveStreamState,
} from "@/lib/liveStreamSettings";
import {
  formatPakshaTithi,
  getAgraDailyPanchang,
  fetchPanchangOverride,
} from "@/lib/panchang";
import {
  fetchVirtualSevaSummary,
  recordVirtualSevaOffering,
  SEVA_LABELS,
  type VirtualSevaRecord,
  type VirtualSevaType,
} from "@/lib/sevaPlatform";
import {
  DEFAULT_SANCTUM_SETTINGS,
  DEFAULT_TEMPLE_DEITIES,
  fetchSanctumSettings,
  fetchTempleDeities,
  type TempleDeity,
  type TempleSanctumSettings,
} from "@/lib/sanctumDeities";
import {
  mergeVedicStepsWithCms,
  STRICT_STEP_DURATION_SECONDS,
  type VedicRitualStep,
} from "@/lib/vedicRitualSteps";
import {
  playDamruBeatAudio,
  playGhantaBellAudio,
  playShankhAudio,
  stopSacredInstrumentLoops,
  VedicStepAudioEngine,
} from "@/lib/vedicRitualAudio";
import {
  getSadhanaStats,
  recordDailySadhanaCompletion,
  type SadhanaStats,
} from "@/lib/sadhanaStreak";
import { downloadOrShareAshirwadCard } from "@/lib/ashirwadCardGenerator";
import RadhaKeliStyleMalaModal from "@/components/darshan/RadhaKeliStyleMalaModal";

interface VirtualSanctumDarshanProps {
  onSevaRecorded?: () => void;
  defaultOpenAbhishek?: boolean;
  fullScreenMode?: boolean;
  dashboardEmbedded?: boolean;
}

const BACKGROUND_AUDIO_AUTO_STOP_MS = 15 * 60 * 1000;
const RING_RADIUS = 28;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

const MEDALLION_BUTTON_CLASS =
  "w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white/40 group-hover:bg-white/95 group-hover:scale-110 group-hover:ring-2 group-hover:ring-amber-300/80 text-amber-950 border border-amber-300/55 group-hover:border-amber-400 shadow-md group-hover:shadow-[0_0_18px_rgba(251,191,36,0.6)] dark:bg-black/40 dark:group-hover:bg-black/85 dark:text-amber-100 dark:border-amber-200/45 dark:group-hover:border-amber-300 backdrop-blur-sm group-hover:backdrop-blur-md flex items-center justify-center transition-all duration-200 active:scale-90";

const SIDE_PILL_LABEL_CLASS =
  "text-[10px] font-semibold text-white bg-black/45 group-hover:bg-black/85 group-hover:text-amber-200 border border-white/15 px-2 py-0.5 rounded-full leading-none transition-colors duration-200";

const SIDE_BUTTON_WRAPPER_CLASS =
  "group flex flex-col items-center gap-0.5 cursor-pointer opacity-75 hover:opacity-100 focus-visible:opacity-100 active:opacity-100 transition-all duration-200";

function isOnlinePujaPathname(pathname: string): boolean {
  return (
    pathname === "/online-puja" ||
    pathname.startsWith("/online-puja/") ||
    pathname === "/abhishek" ||
    pathname === "/dashboard/online-puja"
  );
}

function SanctumRouteWatcher({
  onRouteChange,
}: {
  onRouteChange: (pathname: string) => void;
}) {
  const { pathname } = useLocation();
  useEffect(() => {
    onRouteChange(pathname);
  }, [pathname, onRouteChange]);
  return null;
}

export const VirtualSanctumDarshan = ({
  onSevaRecorded,
  defaultOpenAbhishek = false,
  fullScreenMode = false,
  dashboardEmbedded = false,
}: VirtualSanctumDarshanProps) => {
  const { user } = useAuth();

  // Dynamic DB-Backed Sanctum Settings & Multi-Deity List
  const [deities, setDeities] = useState<TempleDeity[]>(DEFAULT_TEMPLE_DEITIES);
  const [activeDeitySlug, setActiveDeitySlug] = useState<string>(
    DEFAULT_TEMPLE_DEITIES[0].slug
  );
  const [sanctumSettings, setSanctumSettings] = useState<TempleSanctumSettings>(
    DEFAULT_SANCTUM_SETTINGS
  );

  // View & Mode State
  const [stageMode, setStageMode] = useState<"abhishek_photo" | "shringar_photo" | "live">(
    "shringar_photo"
  );
  const [ritualMode, setRitualMode] = useState<"darshan" | "vedic14">(
    defaultOpenAbhishek ? "vedic14" : "darshan"
  );

  const [streamConfig, setStreamConfig] = useState({
    url: "",
    backupUrl: "",
    isLive: false,
    title: "Kailash Mahadev Live Darshan",
    streamType: "youtube" as any,
    viewerCount: 0,
  });

  // Quick Offering State
  const [quickEffect, setQuickEffect] = useState<ActiveRitualEffect>(null);
  const [quickCountdown, setQuickCountdown] = useState<number>(0);
  const [aartiRotating, setAartiRotating] = useState(false);
  const [bellRinging, setBellRinging] = useState(false);
  const [damruShaking, setDamruShaking] = useState(false);
  const [shankhResonating, setShankhResonating] = useState(false);
  const [statusLabel, setStatusLabel] = useState<string>(
    "Tap VEDIC PUJA for 14-Step Vidhi · Or tap Pushp, Aarti, Ghanta, Damru, Shankh"
  );

  // Habit & Retention Mechanics (Zero Login Barrier: Sadhana Streak + Radha Keli-Inspired 108 Mala Japa)
  const [sadhanaStats, setSadhanaStats] = useState<SadhanaStats>(() => getSadhanaStats());
  const [japaModalOpen, setJapaModalOpen] = useState(false);
  const [generatingCard, setGeneratingCard] = useState(false);

  // Full 14-Step Vedic Rudrabhishek & Maha Aarti State
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [unlockedStepIndex, setUnlockedStepIndex] = useState(0);
  const [completedStepNumbers, setCompletedStepNumbers] = useState<number[]>([]);
  const [isStepRunning, setIsStepRunning] = useState(false);
  const [stepElapsedMs, setStepElapsedMs] = useState(0);
  const [autoAdvance, setAutoAdvance] = useState(true);
  const [allStepsDone, setAllStepsDone] = useState(false);
  const [inlineHint, setInlineHint] = useState<string | null>(null);

  const [sevaCount, setSevaCount] = useState(52);
  const [tickerItems, setTickerItems] = useState<VirtualSevaRecord[]>([]);
  const [tickerIdx, setTickerIdx] = useState(0);
  const [panchang, setPanchang] = useState(() => getAgraDailyPanchang());

  // Audio Controls
  const [mantraPlaying, setMantraPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const userPausedRef = useRef(false);
  const mountedRef = useRef(true);
  const otherAudioPlayingRef = useRef(false);
  const autoStopTimerRef = useRef<number | null>(null);
  const htmlAudioRef = useRef<HTMLAudioElement | null>(null);
  const quickTimerRef = useRef<number | null>(null);
  const quickIntervalRef = useRef<number | null>(null);
  const droneCtxRef = useRef<AudioContext | null>(null);
  const droneGainRef = useRef<GainNode | null>(null);
  const stepAudioEngineRef = useRef<VedicStepAudioEngine | null>(null);
  const stepStartTsRef = useRef<number>(0);
  const stepRafRef = useRef<number | null>(null);
  const filterStripRef = useRef<HTMLDivElement | null>(null);
  const reelsFeedRef = useRef<HTMLDivElement | null>(null);
  const slideRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const hintTimerRef = useRef<number | null>(null);
  const bellTimerRef = useRef<number | null>(null);
  const damruTimerRef = useRef<number | null>(null);
  const shankhTimerRef = useRef<number | null>(null);

  const inRouter = useInRouterContext();
  const [currentPath, setCurrentPath] = useState<string>(() =>
    typeof window !== "undefined" ? window.location.pathname : "/online-puja"
  );
  const isOnlinePujaRoute = inRouter ? isOnlinePujaPathname(currentPath) : true;
  const routeActiveRef = useRef<boolean>(isOnlinePujaRoute);
  routeActiveRef.current = isOnlinePujaRoute;

  const isOnlinePujaRouteRuntime = useCallback(() => {
    if (!mountedRef.current || !routeActiveRef.current) return false;
    if (typeof window !== "undefined" && inRouter) {
      return isOnlinePujaPathname(window.location.pathname);
    }
    return true;
  }, [inRouter]);

  if (!stepAudioEngineRef.current) {
    stepAudioEngineRef.current = new VedicStepAudioEngine();
  }

  const activeDeity = useMemo(
    () => deities.find((d) => d.slug === activeDeitySlug) || deities[0] || DEFAULT_TEMPLE_DEITIES[0],
    [deities, activeDeitySlug]
  );

  const vedicSteps = useMemo(
    () =>
      mergeVedicStepsWithCms({
        defaultStepDurationSeconds: sanctumSettings.default_step_duration_seconds,
        stepOverrides: sanctumSettings.step_overrides,
      }),
    [sanctumSettings.default_step_duration_seconds, sanctumSettings.step_overrides]
  );

  const currentVedicStep: VedicRitualStep =
    vedicSteps[activeStepIndex] || vedicSteps[0];
  const currentStepDurationSec =
    currentVedicStep.durationSeconds || STRICT_STEP_DURATION_SECONDS;
  const currentStepDurationMs = currentStepDurationSec * 1000;

  const resolvedAudioUrl = activeDeity?.audio_url || sanctumSettings.background_audio_url || "";
  const resolvedAudioTitle =
    activeDeity?.audio_title ||
    sanctumSettings.background_audio_title ||
    "ॐ नमः शिवाय · Shiv Panchakshara Mantra";

  const showHint = useCallback((msg: string) => {
    setInlineHint(msg);
    if (hintTimerRef.current) window.clearTimeout(hintTimerRef.current);
    hintTimerRef.current = window.setTimeout(() => setInlineHint(null), 2400);
  }, []);

  useEffect(() => {
    let active = true;

    void Promise.all([
      fetchTempleDeities(false),
      fetchSanctumSettings(),
      fetchVirtualSevaSummary(),
    ]).then(([deityList, sanctumCfg, summary]) => {
      if (!active) return;
      if (deityList.length > 0) {
        setDeities(deityList);
        setActiveDeitySlug((curr) =>
          deityList.some((d) => d.slug === curr) ? curr : deityList[0].slug
        );
      }
      setSanctumSettings(sanctumCfg);
      setSevaCount(summary.todayCount);
      setTickerItems(summary.recentOfferings);
    });

    const todayPanchang = getAgraDailyPanchang();
    void fetchPanchangOverride(todayPanchang.dateIso).then((ovr) => {
      if (active && ovr) {
        setPanchang(getAgraDailyPanchang(new Date(), ovr));
      }
    });

    void fetchLiveStreamSettings().then(({ data }) => {
      if (!active || !data) return;
      const norm = normalizeLiveStreamSettings(data as any);
      const state = resolveLiveStreamState({
        isLive: norm.isLive,
        manualOverride: norm.manualOverride,
        manualLive: norm.manualLive,
        scheduleInWindow: true,
      });
      setStreamConfig({
        url: norm.streamUrl,
        backupUrl: norm.backupStreamUrl,
        isLive: state.isLive,
        title: norm.title,
        streamType: norm.streamType,
        viewerCount: norm.viewerCount,
      });
    });

    return () => {
      active = false;
      mountedRef.current = false;
      routeActiveRef.current = false;
      if (autoStopTimerRef.current !== null) {
        window.clearTimeout(autoStopTimerRef.current);
        autoStopTimerRef.current = null;
      }
      if (quickTimerRef.current) window.clearTimeout(quickTimerRef.current);
      if (quickIntervalRef.current) window.clearInterval(quickIntervalRef.current);
      if (stepRafRef.current !== null) cancelAnimationFrame(stepRafRef.current);
      if (hintTimerRef.current) window.clearTimeout(hintTimerRef.current);
      if (bellTimerRef.current !== null) window.clearTimeout(bellTimerRef.current);
      if (damruTimerRef.current !== null) window.clearTimeout(damruTimerRef.current);
      if (shankhTimerRef.current !== null) window.clearTimeout(shankhTimerRef.current);
      if (htmlAudioRef.current) {
        try {
          htmlAudioRef.current.pause();
          htmlAudioRef.current.currentTime = 0;
          htmlAudioRef.current.removeAttribute("src");
          htmlAudioRef.current.load();
        } catch {
          // ignore
        }
      }
      stopSacredInstrumentLoops();
      stepAudioEngineRef.current?.stopPreviousTrack();
      if (droneCtxRef.current) {
        void droneCtxRef.current.close().catch(() => {});
        droneCtxRef.current = null;
        droneGainRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (activeDeity.shrine_mode === "darshan_puja" && !activeDeity.abhishek_image_url) {
      setStageMode("shringar_photo");
    } else if (stageMode !== "live") {
      setStageMode(activeDeity.shringar_image_url ? "shringar_photo" : "abhishek_photo");
    }
    setQuickEffect(null);
    setQuickCountdown(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeDeity.slug]);

  useEffect(() => {
    if (tickerItems.length <= 1) return;
    const id = window.setInterval(() => {
      setTickerIdx((prev) => (prev + 1) % tickerItems.length);
    }, 4000);
    return () => window.clearInterval(id);
  }, [tickerItems.length]);

  const stopSyntheticDrone = useCallback(() => {
    if (droneCtxRef.current) {
      void droneCtxRef.current.close().catch(() => {});
      droneCtxRef.current = null;
      droneGainRef.current = null;
    }
  }, []);

  const clearAutoStopTimer = useCallback(() => {
    if (autoStopTimerRef.current !== null) {
      window.clearTimeout(autoStopTimerRef.current);
      autoStopTimerRef.current = null;
    }
  }, []);

  const pauseBackgroundAudioOnly = useCallback(
    (clearSrc = false) => {
      clearAutoStopTimer();
      if (htmlAudioRef.current) {
        try {
          htmlAudioRef.current.pause();
          htmlAudioRef.current.currentTime = 0;
          if (clearSrc) {
            htmlAudioRef.current.removeAttribute("src");
            htmlAudioRef.current.load();
          }
        } catch {
          // ignore
        }
      }
      stopSyntheticDrone();
      setMantraPlaying(false);
    },
    [clearAutoStopTimer, stopSyntheticDrone]
  );

  const stopAllSanctumAudio = useCallback(
    (clearSrc = false) => {
      clearAutoStopTimer();
      if (quickTimerRef.current) {
        window.clearTimeout(quickTimerRef.current);
        quickTimerRef.current = null;
      }
      if (quickIntervalRef.current) {
        window.clearInterval(quickIntervalRef.current);
        quickIntervalRef.current = null;
      }
      if (stepRafRef.current !== null) {
        cancelAnimationFrame(stepRafRef.current);
        stepRafRef.current = null;
      }
      if (bellTimerRef.current !== null) {
        window.clearTimeout(bellTimerRef.current);
        bellTimerRef.current = null;
      }
      if (damruTimerRef.current !== null) {
        window.clearTimeout(damruTimerRef.current);
        damruTimerRef.current = null;
      }
      if (shankhTimerRef.current !== null) {
        window.clearTimeout(shankhTimerRef.current);
        shankhTimerRef.current = null;
      }
      pauseBackgroundAudioOnly(clearSrc);
      stopSacredInstrumentLoops();
      stepAudioEngineRef.current?.stopPreviousTrack();
      setBellRinging(false);
      setDamruShaking(false);
      setShankhResonating(false);
      setIsStepRunning(false);
      setQuickEffect(null);
      setQuickCountdown(0);
      setAartiRotating(false);
    },
    [clearAutoStopTimer, pauseBackgroundAudioOnly]
  );

  const armBackgroundAutoStopTimer = useCallback(() => {
    clearAutoStopTimer();
    autoStopTimerRef.current = window.setTimeout(() => {
      pauseBackgroundAudioOnly(false);
      userPausedRef.current = true;
      setStatusLabel("🔇 Background audio auto-stopped (tap Play to resume)");
    }, BACKGROUND_AUDIO_AUTO_STOP_MS);
  }, [clearAutoStopTimer, pauseBackgroundAudioOnly]);

  // Crucial: immediately mute, pause & clear Sanctum audio whenever leaving /online-puja,
  // hiding the browser tab/PWA, starting Live Darshan video, or when any other audio/video plays
  useEffect(() => {
    if (!isOnlinePujaRoute) {
      stopAllSanctumAudio(true);
    }
  }, [isOnlinePujaRoute, stopAllSanctumAudio]);

  useEffect(() => {
    if (stageMode === "live" || ritualMode === "vedic14") {
      pauseBackgroundAudioOnly(false);
    }
  }, [pauseBackgroundAudioOnly, ritualMode, stageMode]);

  useEffect(() => {
    if (typeof window === "undefined" || typeof document === "undefined") return;

    const onVisibilityOrHide = () => {
      if (document.hidden) {
        stopAllSanctumAudio(false);
      }
    };
    const onPageHide = () => stopAllSanctumAudio(true);
    const onPopState = () => {
      if (!isOnlinePujaPathname(window.location.pathname)) {
        stopAllSanctumAudio(true);
      }
    };
    const onDocumentMediaPlay = (e: Event) => {
      const target = e.target as HTMLMediaElement | null;
      if (!target || target === htmlAudioRef.current) return;
      otherAudioPlayingRef.current = true;
      pauseBackgroundAudioOnly(false);
    };
    const onDocumentMediaStop = (e: Event) => {
      const target = e.target as HTMLMediaElement | null;
      if (!target || target === htmlAudioRef.current) return;
      otherAudioPlayingRef.current = false;
    };
    const onExternalOtherAudio = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      if (detail?.source === "sanctum-bg") return;
      otherAudioPlayingRef.current = true;
      pauseBackgroundAudioOnly(false);
    };

    document.addEventListener("visibilitychange", onVisibilityOrHide);
    document.addEventListener("play", onDocumentMediaPlay, true);
    document.addEventListener("ended", onDocumentMediaStop, true);
    document.addEventListener("pause", onDocumentMediaStop, true);
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("beforeunload", onPageHide);
    window.addEventListener("popstate", onPopState);
    window.addEventListener("km:other-audio-play", onExternalOtherAudio);

    return () => {
      document.removeEventListener("visibilitychange", onVisibilityOrHide);
      document.removeEventListener("play", onDocumentMediaPlay, true);
      document.removeEventListener("ended", onDocumentMediaStop, true);
      document.removeEventListener("pause", onDocumentMediaStop, true);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("beforeunload", onPageHide);
      window.removeEventListener("popstate", onPopState);
      window.removeEventListener("km:other-audio-play", onExternalOtherAudio);
    };
  }, [pauseBackgroundAudioOnly, stopAllSanctumAudio]);

  const canPlayBackgroundAudio = useCallback(() => {
    if (!isOnlinePujaRouteRuntime()) return false;
    if (typeof document !== "undefined" && document.hidden) return false;
    if (userPausedRef.current) return false;
    if (ritualMode === "vedic14" || stageMode === "live") return false;
    if (otherAudioPlayingRef.current) return false;
    return true;
  }, [isOnlinePujaRouteRuntime, ritualMode, stageMode]);

  const startBackgroundAudio = async (forceAllowResetOther = false) => {
    if (forceAllowResetOther) {
      otherAudioPlayingRef.current = false;
    }
    if (!canPlayBackgroundAudio()) return;

    if (resolvedAudioUrl && htmlAudioRef.current) {
      stopSyntheticDrone();
      const audioEl = htmlAudioRef.current;
      try {
        if (audioEl.getAttribute("src") !== resolvedAudioUrl) {
          audioEl.setAttribute("src", resolvedAudioUrl);
          audioEl.load();
        }
        audioEl.muted = muted;
        audioEl.volume = 0.45;
        await audioEl.play();
        if (!canPlayBackgroundAudio()) {
          audioEl.pause();
          audioEl.currentTime = 0;
          setMantraPlaying(false);
          return;
        }
        armBackgroundAutoStopTimer();
        setMantraPlaying(true);
        return;
      } catch {
        setMantraPlaying(false);
        return;
      }
    }

    if (htmlAudioRef.current) {
      try {
        htmlAudioRef.current.pause();
        htmlAudioRef.current.currentTime = 0;
      } catch {
        // ignore
      }
    }

    if (droneCtxRef.current) {
      armBackgroundAutoStopTimer();
      setMantraPlaying(true);
      return;
    }

    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      if (!canPlayBackgroundAudio()) {
        void ctx.close().catch(() => {});
        return;
      }
      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(muted ? 0.0001 : 0.06, ctx.currentTime);
      masterGain.connect(ctx.destination);

      [130.81, 196.0, 261.63].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const oscGain = ctx.createGain();
        osc.type = i === 1 ? "triangle" : "sine";
        osc.frequency.setValueAtTime(freq, ctx.currentTime);
        oscGain.gain.setValueAtTime(i === 0 ? 0.5 : 0.25, ctx.currentTime);
        osc.connect(oscGain);
        oscGain.connect(masterGain);
        osc.start();
      });

      droneCtxRef.current = ctx;
      droneGainRef.current = masterGain;
      armBackgroundAutoStopTimer();
      setMantraPlaying(true);
    } catch {
      // Waiting for first user tap
    }
  };

  useEffect(() => {
    if (!isOnlinePujaRoute) return;
    if (
      sanctumSettings.auto_play_audio &&
      !userPausedRef.current &&
      ritualMode !== "vedic14" &&
      stageMode !== "live"
    ) {
      otherAudioPlayingRef.current = false;
      void startBackgroundAudio(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOnlinePujaRoute, activeDeity.slug, resolvedAudioUrl, sanctumSettings.auto_play_audio, ritualMode, stageMode]);

  const ensureAudioPlayingOnInteraction = () => {
    if (
      isOnlinePujaRouteRuntime() &&
      sanctumSettings.auto_play_audio &&
      !userPausedRef.current &&
      !mantraPlaying &&
      !otherAudioPlayingRef.current &&
      ritualMode !== "vedic14" &&
      stageMode !== "live"
    ) {
      void startBackgroundAudio();
    }
  };

  const handleToggleMantraAudio = () => {
    if (mantraPlaying) {
      userPausedRef.current = true;
      pauseBackgroundAudioOnly(false);
      stepAudioEngineRef.current?.stopPreviousTrack();
    } else {
      userPausedRef.current = false;
      otherAudioPlayingRef.current = false;
      stepAudioEngineRef.current?.stopPreviousTrack();
      void startBackgroundAudio(true);
    }
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    if (htmlAudioRef.current) {
      htmlAudioRef.current.muted = next;
    }
    stepAudioEngineRef.current?.setMuted(next);
    if (droneGainRef.current && droneCtxRef.current) {
      droneGainRef.current.gain.setValueAtTime(
        next ? 0.0001 : 0.06,
        droneCtxRef.current.currentTime
      );
    }
  };

  const devoteeDisplayName =
    (user?.user_metadata?.full_name as string | undefined) ||
    (user?.user_metadata?.name as string | undefined) ||
    user?.email?.split("@")[0] ||
    "Shiva Bhakt";

  const logSeva = useCallback(
    async (sevaType: VirtualSevaType) => {
      setSevaCount((c) => c + 1);
      const rec = await recordVirtualSevaOffering({
        sevaType,
        userId: user?.id || null,
        devoteeName: devoteeDisplayName,
        devoteeCity: "Agra",
        sankalpNote: activeDeity.name,
      });
      setTickerItems((prev) => [rec, ...prev.slice(0, 11)]);
      setTickerIdx(0);
      onSevaRecorded?.();
    },
    [activeDeity.name, devoteeDisplayName, onSevaRecorded, user?.id]
  );

  // ═══ STRICT 14-STEP VEDIC RUDRABHISHEK & MAHA AARTI ENGINE ═══
  const finishVedicStep = useCallback(
    async (stepIdx: number) => {
      const finishedStep = vedicSteps[stepIdx];
      if (!finishedStep) return;

      const finishedDurationMs =
        (finishedStep.durationSeconds || STRICT_STEP_DURATION_SECONDS) * 1000;
      setIsStepRunning(false);
      setStepElapsedMs(finishedDurationMs);
      stepAudioEngineRef.current?.stopPreviousTrack();

      setCompletedStepNumbers((prev) =>
        prev.includes(finishedStep.stepNumber) ? prev : [...prev, finishedStep.stepNumber]
      );

      await logSeva(finishedStep.sevaType);

      const nextIdx = stepIdx + 1;
      if (nextIdx < vedicSteps.length) {
        setUnlockedStepIndex((prev) => Math.max(prev, nextIdx));
        setActiveStepIndex(nextIdx);
        if (autoAdvance) {
          window.setTimeout(() => {
            startVedicStep(nextIdx);
          }, 480);
        }
      } else {
        setAllStepsDone(true);
        const updatedStreak = recordDailySadhanaCompletion();
        setSadhanaStats(updatedStreak);
        showHint(`🔥 ${updatedStreak.streakDays}-Day Sadhana Streak! Ashirwad Card Ready`);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [autoAdvance, logSeva, vedicSteps]
  );

  const startVedicStep = useCallback(
    (stepIdx: number) => {
      const step = vedicSteps[stepIdx];
      if (!step || !isOnlinePujaRouteRuntime()) return;

      if (stepRafRef.current !== null) {
        cancelAnimationFrame(stepRafRef.current);
        stepRafRef.current = null;
      }

      const stepMs = (step.durationSeconds || STRICT_STEP_DURATION_SECONDS) * 1000;
      setActiveStepIndex(stepIdx);
      setStepElapsedMs(0);
      setIsStepRunning(true);
      setInlineHint(null);
      pauseBackgroundAudioOnly(false);
      otherAudioPlayingRef.current = true;

      if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
        navigator.vibrate(35);
      }

      const customStepTrack =
        step.stepNumber === 14 && activeDeity.slug !== "kailash-mahadev" && activeDeity.audio_url
          ? activeDeity.audio_url
          : sanctumSettings.step_audio_urls?.[String(step.stepNumber)] ||
            (step.stepNumber === 14 ? resolvedAudioUrl || null : null);

      stepAudioEngineRef.current?.playStepMantra(step, {
        customTrackUrl: customStepTrack,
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
        if (!isOnlinePujaRouteRuntime()) {
          stepRafRef.current = null;
          return;
        }
        const diff = now - stepStartTsRef.current;
        if (diff >= stepMs) {
          setStepElapsedMs(stepMs);
          stepRafRef.current = null;
          void finishVedicStep(stepIdx);
          return;
        }
        setStepElapsedMs(diff);
        stepRafRef.current = requestAnimationFrame(tickProgress);
      };

      stepRafRef.current = requestAnimationFrame(tickProgress);
    },
    [
      activeDeity.audio_url,
      activeDeity.slug,
      finishVedicStep,
      isOnlinePujaRouteRuntime,
      muted,
      pauseBackgroundAudioOnly,
      resolvedAudioUrl,
      sanctumSettings.step_audio_urls,
      vedicSteps,
    ]
  );

  const enter14StepRitual = () => {
    pauseBackgroundAudioOnly(false);
    setQuickEffect(null);
    setQuickCountdown(0);
    setRitualMode("vedic14");
    setStatusLabel("14-Step Sacred Vedic Rudrabhishek & Maha Aarti");
  };

  const exit14StepRitual = () => {
    if (stepRafRef.current !== null) {
      cancelAnimationFrame(stepRafRef.current);
      stepRafRef.current = null;
    }
    stepAudioEngineRef.current?.stopPreviousTrack();
    otherAudioPlayingRef.current = false;
    setIsStepRunning(false);
    setRitualMode("darshan");
    setStatusLabel("🙏 Darshan Mode — Har Har Mahadev");
  };

  const resetVedicRitual = () => {
    if (stepRafRef.current !== null) {
      cancelAnimationFrame(stepRafRef.current);
      stepRafRef.current = null;
    }
    stepAudioEngineRef.current?.stopPreviousTrack();
    setActiveStepIndex(0);
    setUnlockedStepIndex(0);
    setCompletedStepNumbers([]);
    setIsStepRunning(false);
    setStepElapsedMs(0);
    setAllStepsDone(false);
    setInlineHint(null);
  };

  const handleFilterOrbClick = (idx: number) => {
    if (isStepRunning) {
      const rem = Math.max(0, Math.ceil((currentStepDurationMs - stepElapsedMs) / 1000));
      showHint(`⏱️ ${currentVedicStep.shortLabel} in progress (${rem}s)`);
      return;
    }
    if (idx > unlockedStepIndex) {
      const lockedStep = vedicSteps[unlockedStepIndex];
      showHint(
        `🔒 Complete "${lockedStep.shortLabel}" (${lockedStep.durationSeconds}s) first`
      );
      return;
    }
    startVedicStep(idx);
  };

  // Scroll active Instagram filter circle smoothly to center
  useEffect(() => {
    if (ritualMode !== "vedic14") return;
    const container = filterStripRef.current;
    if (!container) return;
    const activeChild = container.children[activeStepIndex] as HTMLElement | undefined;
    if (activeChild && typeof activeChild.scrollIntoView === "function") {
      activeChild.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
    }
  }, [activeStepIndex, ritualMode]);

  // Quick 15s single offerings in Darshan view
  const triggerQuickOffering15s = (
    effect: NonNullable<ActiveRitualEffect>,
    sevaType: VirtualSevaType,
    bannerText: string,
    preferAbhishekPhoto: boolean,
    matchingStepIdx: number
  ) => {
    ensureAudioPlayingOnInteraction();
    if (preferAbhishekPhoto && activeDeity.abhishek_image_url) {
      setStageMode("abhishek_photo");
    } else if (!preferAbhishekPhoto && stageMode === "live") {
      setStageMode("shringar_photo");
    }

    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(35);
    }

    const stepObj = vedicSteps[matchingStepIdx] || vedicSteps[0];
    const quickSec = stepObj.durationSeconds || STRICT_STEP_DURATION_SECONDS;
    const quickMs = quickSec * 1000;

    setQuickEffect(effect);
    setStatusLabel(bannerText);
    setQuickCountdown(quickSec);

    pauseBackgroundAudioOnly(false);
    otherAudioPlayingRef.current = true;
    stepAudioEngineRef.current?.playStepMantra(stepObj, {
      customTrackUrl:
        activeDeity.slug !== "kailash-mahadev" && activeDeity.audio_url
          ? activeDeity.audio_url
          : sanctumSettings.step_audio_urls?.[String(stepObj.stepNumber)] || null,
      muted,
    });
    if (!muted) playGhantaBellAudio();

    if (quickTimerRef.current) window.clearTimeout(quickTimerRef.current);
    if (quickIntervalRef.current) window.clearInterval(quickIntervalRef.current);

    let left = quickSec;
    quickIntervalRef.current = window.setInterval(() => {
      left -= 1;
      setQuickCountdown(Math.max(0, left));
      if (left <= 0 && quickIntervalRef.current) {
        window.clearInterval(quickIntervalRef.current);
        quickIntervalRef.current = null;
      }
    }, 1000);

    quickTimerRef.current = window.setTimeout(() => {
      setQuickEffect(null);
      setQuickCountdown(0);
      stepAudioEngineRef.current?.stopPreviousTrack();
      otherAudioPlayingRef.current = false;
      setStatusLabel(`🙏 ${activeDeity.name} Seva Arpit — Har Har Mahadev`);
    }, quickMs);

    void logSeva(sevaType);
  };

  const handleToggleAarti = () => {
    const next = !aartiRotating;
    setAartiRotating(next);
    if (next) {
      if (stageMode === "live") setStageMode("shringar_photo");
      pauseBackgroundAudioOnly(false);
      otherAudioPlayingRef.current = true;
      const mahaAartiStep = vedicSteps[13] || vedicSteps[vedicSteps.length - 1];
      const preferredTrack =
        activeDeity.slug !== "kailash-mahadev" && activeDeity.audio_url
          ? activeDeity.audio_url
          : sanctumSettings.step_audio_urls?.[String(mahaAartiStep.stepNumber)] ||
            resolvedAudioUrl ||
            null;
      stepAudioEngineRef.current?.playStepMantra(mahaAartiStep, {
        customTrackUrl: preferredTrack,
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
      setStatusLabel(`🔥 ${activeDeity.name} Karpoor Gauram Maha Aarti`);
      void logSeva("deepdan");
    } else {
      stepAudioEngineRef.current?.stopPreviousTrack();
      otherAudioPlayingRef.current = false;
      setStatusLabel("🙏 Aarti Sampann — Om Namah Shivaya");
    }
  };

  const handleRingGhanti = () => {
    ensureAudioPlayingOnInteraction();
    if (bellTimerRef.current !== null) {
      window.clearTimeout(bellTimerRef.current);
    }
    setBellRinging(false);
    window.setTimeout(() => setBellRinging(true), 15);
    if (!muted) playGhantaBellAudio(10500);
    bellTimerRef.current = window.setTimeout(() => {
      setBellRinging(false);
      bellTimerRef.current = null;
    }, 10500);
    setStatusLabel("🔔 Temple Ghanta Resonating for 10s inside Sanctum");
    void logSeva("ghanti");
  };

  const handlePlayDamru = () => {
    ensureAudioPlayingOnInteraction();
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate([30, 30, 30]);
    }
    if (damruTimerRef.current !== null) {
      window.clearTimeout(damruTimerRef.current);
    }
    setDamruShaking(false);
    window.setTimeout(() => setDamruShaking(true), 15);
    if (!muted) playDamruBeatAudio(10500);
    damruTimerRef.current = window.setTimeout(() => {
      setDamruShaking(false);
      damruTimerRef.current = null;
    }, 10500);
    setStatusLabel("🥁 Shiv Damru Ninad Playing for 10s — Har Har Mahadev!");
    void logSeva("ghanti");
  };

  const handlePlayShankh = () => {
    ensureAudioPlayingOnInteraction();
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate([45, 25, 45]);
    }
    if (shankhTimerRef.current !== null) {
      window.clearTimeout(shankhTimerRef.current);
    }
    setShankhResonating(true);
    if (!muted) playShankhAudio(3800);
    shankhTimerRef.current = window.setTimeout(() => {
      setShankhResonating(false);
      shankhTimerRef.current = null;
    }, 3900);
    setStatusLabel("🐚 Panchjanya Shankhnaad — ॐ नमः शिवाय");
    void logSeva("ghanti");
  };

  const handleAshirwadCard = async (mode: "download" | "whatsapp") => {
    setGeneratingCard(true);
    try {
      const label = allStepsDone
        ? "14-Step Sacred Vedic Maha Aarti Complete"
        : "Daily Sanctum Shringar Darshan";
      await downloadOrShareAshirwadCard(
        {
          deityName: activeDeity.name,
          hindiDeityName: activeDeity.hindi_name,
          imageSrc: currentImageSrc,
          panchang,
          streakDays: sadhanaStats.streakDays,
          ritualLabel: label,
        },
        mode
      );
      showHint(
        mode === "whatsapp"
          ? "✨ 9:16 Ashirwad Card Ready for WhatsApp Status"
          : "📥 9:16 Ashirwad Card Downloaded"
      );
    } finally {
      setGeneratingCard(false);
    }
  };

  const handleWhatsAppShare = async () => {
    await shareContentOrCard({
      title: `${activeDeity.name} Online Puja — Kailash Mahadev Mandir`,
      text: `🙏 Aaj ke ${activeDeity.name} Online Puja aur Abhishek karein (Kailash Mahadev Mandir, Agra):`,
      url: "https://kailashmahadev.in/online-puja",
    });
  };

  const scrollToDeitySlide = useCallback((slug: string) => {
    setActiveDeitySlug(slug);
    const el = slideRefs.current[slug];
    if (el && typeof el.scrollIntoView === "function") {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, []);

  // Sync active deity automatically as user vertically scrolls the Reels feed
  useEffect(() => {
    const root = reelsFeedRef.current;
    if (!root || typeof IntersectionObserver === "undefined" || ritualMode !== "darshan") {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.6) {
            const slug = entry.target.getAttribute("data-deity-slug");
            if (slug && slug !== activeDeitySlug) {
              setActiveDeitySlug(slug);
              const found = deities.find((d) => d.slug === slug);
              if (found) setStatusLabel(`🙏 Darshan: ${found.name}`);
            }
          }
        }
      },
      { root, threshold: [0.6] }
    );

    deities.forEach((d) => {
      const node = slideRefs.current[d.slug];
      if (node) observer.observe(node);
    });

    return () => observer.disconnect();
  }, [activeDeitySlug, deities, ritualMode]);

  const currentTicker = useMemo(() => {
    if (tickerItems.length === 0) return null;
    return tickerItems[tickerIdx % tickerItems.length];
  }, [tickerItems, tickerIdx]);

  // Decide rendered photo dynamically based on stage mode OR active 14-step phase
  const currentImageSrc = useMemo(() => {
    if (ritualMode === "vedic14") {
      return currentVedicStep.phaseIndex === 1
        ? activeDeity.abhishek_image_url ||
            activeDeity.shringar_image_url ||
            "/images/sanctum/twin-shivling-abhishek.jpg"
        : activeDeity.shringar_image_url ||
            activeDeity.abhishek_image_url ||
            "/images/sanctum/twin-shivling-shringar.jpg";
    }
    return stageMode === "abhishek_photo"
      ? activeDeity.abhishek_image_url ||
          activeDeity.shringar_image_url ||
          "/images/sanctum/twin-shivling-abhishek.jpg"
      : activeDeity.shringar_image_url ||
          activeDeity.abhishek_image_url ||
          "/images/sanctum/twin-shivling-shringar.jpg";
  }, [activeDeity, currentVedicStep.phaseIndex, ritualMode, stageMode]);

  const activeTargets = useMemo(
    () => resolveTargetsForPhoto(activeDeity, currentImageSrc),
    [activeDeity, currentImageSrc]
  );

  const appliedShringar = useMemo<AppliedShringarState>(() => {
    if (ritualMode !== "vedic14") return {};
    const doneSet = new Set(completedStepNumbers);
    return {
      itra: doneSet.has(8) || (isStepRunning && currentVedicStep.stepNumber === 8),
      chandan: doneSet.has(9) || (isStepRunning && currentVedicStep.stepNumber === 9),
      lal_chandan: doneSet.has(10) || (isStepRunning && currentVedicStep.stepNumber === 10),
      bilvapatra: doneSet.has(11) || (isStepRunning && currentVedicStep.stepNumber === 11),
      pushpa_mala: doneSet.has(12) || (isStepRunning && currentVedicStep.stepNumber === 12),
      prashad: doneSet.has(13) || (isStepRunning && currentVedicStep.stepNumber === 13),
    };
  }, [completedStepNumbers, currentVedicStep.stepNumber, isStepRunning, ritualMode]);

  const effectiveRitualEffect: ActiveRitualEffect =
    ritualMode === "vedic14" ? (isStepRunning ? currentVedicStep.effect : null) : quickEffect;

  const isEffectiveAartiActive =
    ritualMode === "vedic14"
      ? isStepRunning && currentVedicStep.effect === "maha_aarti"
      : aartiRotating;

  const supportsAbhishek =
    activeDeity.shrine_mode === "twin_abhishek" || activeDeity.shrine_mode === "single_abhishek";
  const singleStream = activeDeity.shrine_mode !== "twin_abhishek";

  const stepProgressFraction = Math.min(1, Math.max(0, stepElapsedMs / currentStepDurationMs));
  const stepRemainingSec = Math.max(0, Math.ceil((currentStepDurationMs - stepElapsedMs) / 1000));
  const dashOffset = RING_CIRCUMFERENCE * (1 - stepProgressFraction);
  const translitWords = useMemo(
    () => currentVedicStep.chantSpeechText.split(" "),
    [currentVedicStep.chantSpeechText]
  );
  const activeKaraokeWordIndex = isStepRunning
    ? Math.floor(stepProgressFraction * translitWords.length)
    : -1;

  return (
    <div
      onClick={ensureAudioPlayingOnInteraction}
      className={
        fullScreenMode
          ? `relative w-full ${
              dashboardEmbedded ? "h-[calc(100dvh-4rem)]" : "min-h-dvh h-dvh md:h-[calc(100dvh-5rem)] pb-[64px] md:pb-0"
            } bg-black text-white flex flex-col overflow-hidden`
          : "relative w-full max-w-4xl mx-auto h-[84dvh] min-h-[540px] rounded-3xl border-2 border-gold/45 bg-black text-white flex flex-col overflow-hidden shadow-2xl"
      }
    >
      {inRouter && <SanctumRouteWatcher onRouteChange={setCurrentPath} />}
      {resolvedAudioUrl && (
        <audio
          ref={htmlAudioRef}
          src={resolvedAudioUrl}
          preload="auto"
          onEnded={() => {
            if (canPlayBackgroundAudio() && sanctumSettings.auto_play_audio) {
              void startBackgroundAudio(false);
            } else {
              setMantraPlaying(false);
            }
          }}
        />
      )}

      {/* TOP BAR (THEME-AWARE LIGHT & DARK MODE) + MULTI-DEITY SWITCHER */}
      <div className="relative z-30 shrink-0 bg-gradient-to-b from-amber-100/95 via-orange-50/95 to-amber-50/90 text-amber-950 border-b border-amber-300/60 dark:from-[#3d140a]/95 dark:via-[#2c0d0c]/90 dark:to-[#1f070c]/80 dark:text-white dark:border-amber-400/20 backdrop-blur-md">
        <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-2 gap-y-1.5 px-3 sm:px-5 pt-2.5 pb-1.5">
          <div className="flex items-center gap-2 min-w-0 flex-1 basis-auto">
            {ritualMode === "vedic14" ? (
              <button
                type="button"
                onClick={exit14StepRitual}
                className="inline-flex items-center gap-1.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white px-3 py-1.5 text-xs font-bold shadow shrink-0"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Darshan
              </button>
            ) : (
              fullScreenMode && (
                <Link
                  to={dashboardEmbedded ? "/dashboard" : "/"}
                  aria-label="Back to Home"
                  className="w-9 h-9 rounded-full bg-amber-900/10 hover:bg-amber-900/20 dark:bg-white/10 dark:hover:bg-white/20 border border-amber-900/15 dark:border-white/20 flex items-center justify-center shrink-0"
                >
                  <ArrowLeft className="h-4 w-4 text-amber-900 dark:text-amber-100" />
                </Link>
              )
            )}

            <div className="hidden sm:block min-w-0">
              <p className="text-[10px] uppercase tracking-[0.16em] text-amber-700 dark:text-amber-300/90 font-semibold truncate">
                {ritualMode === "vedic14"
                  ? `Phase ${currentVedicStep.phaseIndex}/3 · ${currentVedicStep.phase}`
                  : sanctumSettings.daily_darshan_heading || "Har Har Mahadev · Aaj Ke Darshan"}
              </p>
              <p className="font-heading font-bold text-xs sm:text-sm truncate">
                {activeDeity.hindi_name || activeDeity.name} ·{" "}
                {ritualMode === "vedic14" ? currentVedicStep.hindiTitle : panchang.dateLabel}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setJapaModalOpen(true)}
              className="rounded-full bg-amber-500/20 hover:bg-amber-500/35 border border-amber-500/45 text-amber-900 dark:text-amber-100 px-2.5 py-0.5 text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
              title="Open Radha Keli-style 108 Rudraksha Mala Japa Sanctuary"
            >
              📿 {sadhanaStats.japaCount}/108
            </button>
            {sadhanaStats.streakDays > 0 && (
              <Badge className="rounded-full bg-rose-500/20 border border-rose-400/45 text-rose-900 dark:text-rose-200 px-2 py-0.5 text-[11px] font-bold">
                🔥 {sadhanaStats.streakDays}d
              </Badge>
            )}
            <Badge className="rounded-full bg-amber-500/20 border border-amber-500/45 text-amber-900 dark:text-amber-100 px-2.5 py-0.5 text-[11px] font-bold">
              🪔 {sevaCount.toLocaleString("en-IN")}+
            </Badge>
            {ritualMode === "darshan" && (
              <Link
                to={dashboardEmbedded ? "/dashboard/pujas" : "/pujas"}
                className="hidden sm:inline-flex items-center gap-1 rounded-full bg-amber-600/15 hover:bg-amber-600/25 dark:bg-amber-500/25 dark:hover:bg-amber-500/40 border border-amber-500/40 px-2.5 py-1 text-[11px] font-semibold text-amber-950 dark:text-amber-100"
              >
                <BookOpen className="h-3 w-3" /> Book Pandit Puja
              </Link>
            )}
          </div>

          {/* Mobile full-width clean deity/phase label row so it never crushes to 1 letter */}
          <div className="w-full sm:hidden min-w-0">
            <p className="text-[10px] uppercase tracking-[0.14em] text-amber-700 dark:text-amber-300/90 font-semibold truncate">
              {ritualMode === "vedic14"
                ? `Phase ${currentVedicStep.phaseIndex}/3 · ${currentVedicStep.phase}`
                : sanctumSettings.daily_darshan_heading || "Har Har Mahadev · Aaj Ke Darshan"}
            </p>
            <p className="font-heading font-bold text-xs truncate">
              {activeDeity.hindi_name || activeDeity.name} ·{" "}
              {ritualMode === "vedic14" ? currentVedicStep.hindiTitle : panchang.dateLabel}
            </p>
          </div>
        </div>

        {/* Multi-Deity Circular Switcher (Only in Darshan Mode) */}
        {ritualMode === "darshan" && (
          <div className="px-3 sm:px-5 pb-2 pt-1 flex items-center gap-3 overflow-x-auto scrollbar-hide">
            {deities.map((deity) => {
              const isSelected = deity.slug === activeDeity.slug;
              const thumb = deity.avatar_url || deity.shringar_image_url || deity.abhishek_image_url;
              return (
                <button
                  key={deity.id}
                  type="button"
                  onClick={() => {
                    ensureAudioPlayingOnInteraction();
                    scrollToDeitySlide(deity.slug);
                    setStatusLabel(`🙏 Darshan: ${deity.name}`);
                  }}
                  className="flex flex-col items-center gap-1 shrink-0 min-w-[64px]"
                >
                  <div
                    className={`w-12 h-12 rounded-full p-0.5 transition-all flex items-center justify-center ${
                      isSelected
                        ? "bg-gradient-to-tr from-amber-400 via-gold to-orange-500 shadow-[0_0_16px_rgba(245,158,11,0.65)] scale-105"
                        : "bg-amber-900/15 dark:bg-white/20 hover:bg-gold/50"
                    }`}
                  >
                    <div className="w-11 h-11 rounded-full overflow-hidden bg-amber-950 flex items-center justify-center border border-black/25">
                      {thumb ? (
                        <img src={thumb} alt={deity.name} className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-lg">{deity.icon_emoji || "🕉️"}</span>
                      )}
                    </div>
                  </div>
                  <span
                    className={`text-[10px] leading-tight text-center max-w-[68px] truncate ${
                      isSelected
                        ? "text-amber-800 dark:text-amber-300 font-bold"
                        : "text-amber-950/75 dark:text-white/80"
                    }`}
                  >
                    {deity.name.replace(/^Baba |^Shri |^Maa /i, "")}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* FULL-SCREEN VERTICAL REELS SANCTUM FEED (100dvh Scroll-Snap) */}
      <div className="relative flex-1 min-h-0 w-full overflow-hidden">
        {stageMode === "live" && streamConfig.url && ritualMode === "darshan" ? (
          <div className="w-full h-full flex items-center justify-center bg-black">
            <HLSVideoPlayer
              streamUrl={streamConfig.url}
              backupStreamUrl={streamConfig.backupUrl}
              isLive={streamConfig.isLive}
              title={streamConfig.title}
              viewerCount={streamConfig.viewerCount}
              streamType={streamConfig.streamType}
            />
          </div>
        ) : (
          <div
            ref={reelsFeedRef}
            className={`w-full h-full ${
              ritualMode === "darshan"
                ? "snap-y snap-mandatory overflow-y-scroll no-scrollbar"
                : "overflow-hidden"
            }`}
          >
            {(ritualMode === "vedic14" ? [activeDeity] : deities).map((deity) => {
              const isCurrent = deity.slug === activeDeity.slug;
              const slideImageSrc =
                ritualMode === "vedic14"
                  ? currentImageSrc
                  : stageMode === "abhishek_photo"
                  ? deity.abhishek_image_url ||
                    deity.shringar_image_url ||
                    "/images/sanctum/twin-shivling-abhishek.jpg"
                  : deity.shringar_image_url ||
                    deity.abhishek_image_url ||
                    "/images/sanctum/twin-shivling-shringar.jpg";
              const slideTargets = resolveTargetsForPhoto(deity, slideImageSrc);
              const slideSingle = deity.shrine_mode !== "twin_abhishek";

              return (
                <div
                  key={deity.id}
                  ref={(el) => {
                    slideRefs.current[deity.slug] = el;
                  }}
                  data-deity-slug={deity.slug}
                  className="relative w-full h-full min-h-full snap-start snap-always overflow-hidden bg-black flex items-center justify-center"
                >
                  <AspectLockedStage
                    imageSrc={slideImageSrc}
                    imageAlt={`${deity.name} Sanctum Darshan`}
                    maxImageHeightRatio={ritualMode === "vedic14" ? 0.88 : 0.94}
                    ambientChildren={
                      <>
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/65 via-transparent to-black/85 z-10"
                        />
                        {isCurrent && (
                          <RealisticPujaCanvas
                            layerMode="ambient"
                            activeEffect={effectiveRitualEffect}
                            aartiActive={isEffectiveAartiActive}
                            diyaLit={ritualMode === "vedic14" ? currentVedicStep.phaseIndex >= 2 : true}
                            singleStream={slideSingle}
                            targets={slideTargets}
                          />
                        )}
                      </>
                    }
                  >
                    {isCurrent && (
                      <RealisticPujaCanvas
                        layerMode="aligned"
                        activeEffect={effectiveRitualEffect}
                        aartiActive={false}
                        diyaLit={false}
                        singleStream={slideSingle}
                        targets={slideTargets}
                        appliedShringar={appliedShringar}
                      />
                    )}
                  </AspectLockedStage>
                </div>
              );
            })}
          </div>
        )}

        {/* Top Stage Pill (Wrapped Safe Width, Zero Duplicate Paksha Text + Auto Parv Highlight) */}
        <div className="pointer-events-none absolute top-2.5 inset-x-0 z-30 flex flex-col items-center gap-1 px-2">
          <div className="w-[90%] mx-auto px-3 py-1.5 rounded-2xl bg-black/65 text-amber-100 shadow-lg border border-amber-300/45 backdrop-blur-md text-center">
            <p className="text-[11px] font-bold leading-tight break-words">
              {ritualMode === "vedic14"
                ? `Step ${currentVedicStep.stepNumber}/14 · ${currentVedicStep.title}`
                : `${activeDeity.icon_emoji} ${activeDeity.name} · ${formatPakshaTithi(
                    panchang.paksha,
                    panchang.tithi
                  )}`}
            </p>
          </div>
          {ritualMode === "darshan" && (panchang.adminFestivalNote || panchang.parv?.parvTitle) && (
            <div className="w-[90%] mx-auto px-3 py-1 rounded-full bg-gradient-to-r from-amber-500/80 via-orange-600/80 to-rose-600/80 text-white border border-amber-200/70 text-center shadow-md backdrop-blur-md">
              <p className="text-[10px] font-extrabold leading-tight break-words">
                ✨ {panchang.adminFestivalNote || panchang.parv?.parvTitle}
              </p>
            </div>
          )}
        </div>

        {(inlineHint || quickCountdown > 0) && (
          <div className="pointer-events-none absolute top-12 left-1/2 -translate-x-1/2 z-30 rounded-full bg-black/80 border border-amber-400/60 px-3.5 py-1 text-[11px] font-bold text-amber-200 backdrop-blur-md shadow-lg">
            {inlineHint || `⏱️ Ritual Active · ${quickCountdown}s`}
          </div>
        )}

        {/* ═══ MODE A: DARSHAN FLOATING CONTROLS ═══ */}
        {ritualMode === "darshan" && (
          <>
            {/* Left Floating Hover-Reveal Orbs */}
            <div className="absolute left-1.5 sm:left-3.5 bottom-16 sm:bottom-20 z-40 flex flex-col gap-2">
              <button
                type="button"
                onClick={() =>
                  triggerQuickOffering15s(
                    "pushp",
                    "belpatra",
                    `🌺 Divya Pushp Varsha (${activeDeity.name})`,
                    false,
                    11
                  )
                }
                className={SIDE_BUTTON_WRAPPER_CLASS}
              >
                <div className={MEDALLION_BUTTON_CLASS}>
                  <Flower2 className="h-4 w-4 sm:h-5 sm:w-5 text-rose-500 dark:text-rose-300 drop-shadow" />
                </div>
                <span className={SIDE_PILL_LABEL_CLASS}>
                  Pushp
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  triggerQuickOffering15s(
                    "bilvapatra",
                    "belpatra",
                    `🍃 Bilvapatra Arpan (${activeDeity.name})`,
                    false,
                    10
                  )
                }
                className={SIDE_BUTTON_WRAPPER_CLASS}
              >
                <div className={MEDALLION_BUTTON_CLASS}>
                  <Leaf className="h-4 w-4 sm:h-5 sm:w-5 text-emerald-600 dark:text-emerald-300 drop-shadow" />
                </div>
                <span className={SIDE_PILL_LABEL_CLASS}>
                  Bilvapatra
                </span>
              </button>

              <button
                type="button"
                onClick={handleToggleAarti}
                className={`${SIDE_BUTTON_WRAPPER_CLASS} ${aartiRotating ? "!opacity-100" : ""}`}
              >
                <div
                  className={`${MEDALLION_BUTTON_CLASS} ${
                    aartiRotating ? "!bg-amber-500/90 !text-slate-950 border-white ring-4 ring-amber-400/50" : ""
                  }`}
                >
                  <Flame className={`h-4 w-4 sm:h-5 sm:w-5 drop-shadow ${aartiRotating ? "text-slate-950" : "text-orange-500 dark:text-amber-300"}`} />
                </div>
                <span className={SIDE_PILL_LABEL_CLASS}>
                  {aartiRotating ? "Stop Aarti" : "Aarti"}
                </span>
              </button>

              <button
                type="button"
                onClick={handleRingGhanti}
                className={`${SIDE_BUTTON_WRAPPER_CLASS} ${bellRinging ? "!opacity-100" : ""}`}
              >
                <div
                  className={`${MEDALLION_BUTTON_CLASS} ${
                    bellRinging ? "ring-4 ring-amber-400/60 !bg-amber-500/35" : ""
                  }`}
                >
                  <Bell className={`h-4 w-4 sm:h-5 sm:w-5 text-amber-600 dark:text-amber-300 drop-shadow ${bellRinging ? "animate-ghanta-swing" : ""}`} />
                </div>
                <span className={SIDE_PILL_LABEL_CLASS}>
                  {bellRinging ? "10s Bell" : "Ghanta"}
                </span>
              </button>
            </div>

            {/* Right Floating Hover-Reveal Orbs */}
            <div className="absolute right-1.5 sm:right-3.5 bottom-16 sm:bottom-20 z-40 flex flex-col gap-2">
              <button
                type="button"
                onClick={() =>
                  setStageMode((curr) =>
                    curr === "live"
                      ? "shringar_photo"
                      : streamConfig.url
                      ? "live"
                      : curr === "shringar_photo" && activeDeity.abhishek_image_url
                      ? "abhishek_photo"
                      : "shringar_photo"
                  )
                }
                className={`${SIDE_BUTTON_WRAPPER_CLASS} ${stageMode === "live" ? "!opacity-100" : ""}`}
              >
                <div
                  className={`${MEDALLION_BUTTON_CLASS} ${
                    stageMode === "live" ? "!bg-rose-600/90 !text-white border-rose-200" : ""
                  }`}
                >
                  <Radio className={`h-4 w-4 sm:h-5 sm:w-5 drop-shadow ${stageMode === "live" ? "text-white" : "text-orange-500 dark:text-orange-300"}`} />
                </div>
                <span className={SIDE_PILL_LABEL_CLASS}>
                  {stageMode === "live" ? "Photo" : streamConfig.url ? "Live" : "Swaroop"}
                </span>
              </button>

              {supportsAbhishek && (
                <button
                  type="button"
                  onClick={() =>
                    triggerQuickOffering15s(
                      "jal",
                      "jal_abhishek",
                      `💧 Jal Abhishek (${activeDeity.name})`,
                      true,
                      0
                    )
                  }
                  className={SIDE_BUTTON_WRAPPER_CLASS}
                >
                  <div className={MEDALLION_BUTTON_CLASS}>
                    <Droplets className="h-4 w-4 sm:h-5 sm:w-5 text-sky-500 dark:text-sky-300 drop-shadow" />
                  </div>
                  <span className={SIDE_PILL_LABEL_CLASS}>
                    Jal Snan
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={handlePlayDamru}
                className={`${SIDE_BUTTON_WRAPPER_CLASS} ${damruShaking ? "!opacity-100" : ""}`}
              >
                <div
                  className={`${MEDALLION_BUTTON_CLASS} ${
                    damruShaking ? "ring-4 ring-orange-400/60 !bg-orange-500/35" : ""
                  }`}
                >
                  <span className={`text-lg sm:text-xl inline-block ${damruShaking ? "animate-damru-shake" : ""}`}>
                    🥁
                  </span>
                </div>
                <span className={SIDE_PILL_LABEL_CLASS}>
                  {damruShaking ? "10s Beat" : "Damru"}
                </span>
              </button>

              <button
                type="button"
                onClick={handlePlayShankh}
                className={`${SIDE_BUTTON_WRAPPER_CLASS} ${shankhResonating ? "!opacity-100" : ""}`}
              >
                <div
                  className={`${MEDALLION_BUTTON_CLASS} ${
                    shankhResonating ? "ring-4 ring-amber-300/70 !bg-amber-400/35" : ""
                  }`}
                >
                  <span className="text-base sm:text-lg inline-block">🐚</span>
                </div>
                <span className={SIDE_PILL_LABEL_CLASS}>
                  Shankh
                </span>
              </button>

              <button
                type="button"
                onClick={handleWhatsAppShare}
                aria-label="Share Online Puja on WhatsApp"
                className={SIDE_BUTTON_WRAPPER_CLASS}
              >
                <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-emerald-600/45 group-hover:bg-emerald-600 group-hover:scale-110 group-hover:ring-2 group-hover:ring-emerald-300/80 text-white shadow-md group-hover:shadow-[0_0_18px_rgba(16,185,129,0.55)] border border-emerald-200/50 group-hover:border-emerald-200 backdrop-blur-sm flex items-center justify-center transition-all duration-200 active:scale-90">
                  <MessageCircle className="h-4 w-4 sm:h-5 sm:w-5" />
                </div>
                <span className={SIDE_PILL_LABEL_CLASS}>
                  Share
                </span>
              </button>
            </div>

            {/* Center Glowing 14-Step Vedic Puja + Mala Japa Sanctuary Controls */}
            <div className="absolute bottom-3.5 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-1.5">
              <div className="flex items-end gap-2">
                <button
                  type="button"
                  onClick={() => setJapaModalOpen(true)}
                  className="mb-1 rounded-full bg-amber-950/85 hover:bg-amber-900 border border-amber-400/65 text-amber-200 text-[10px] font-bold px-2.5 py-1 shadow-md flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <span>📿</span>
                  Mala Japa ({sadhanaStats.japaCount}/108)
                </button>

                <button
                  type="button"
                  onClick={enter14StepRitual}
                  className="group flex flex-col items-center active:scale-95 transition-transform cursor-pointer"
                >
                  <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-gradient-to-br from-amber-100 via-amber-300 to-orange-500 p-1 shadow-[0_0_28px_rgba(245,158,11,0.75)] ring-4 ring-amber-400/35 flex items-center justify-center">
                    <div className="w-full h-full rounded-full bg-[#3a120a] flex flex-col items-center justify-center text-amber-200">
                      <span className="text-2xl sm:text-3xl leading-none">🏺</span>
                    </div>
                  </div>
                  <span className="-mt-2 rounded-full bg-gradient-to-r from-red-600 via-rose-600 to-orange-600 text-white text-[11px] sm:text-xs font-extrabold tracking-wide px-4 py-1 shadow-lg border border-amber-200/70 flex items-center gap-1 whitespace-nowrap">
                    <Sparkles className="h-3 w-3 text-amber-200" />
                    VEDIC PUJA (14 Steps)
                  </span>
                </button>

                <button
                  type="button"
                  disabled={generatingCard}
                  onClick={() => void handleAshirwadCard("whatsapp")}
                  className="mb-1 rounded-full bg-black/75 hover:bg-black/90 border border-amber-300/50 text-amber-100 text-[10px] font-bold px-2.5 py-1 shadow-md flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Share2 className="h-3 w-3 text-amber-300" />
                  9:16 Card
                </button>
              </div>
              <span className="text-[10px] text-white bg-black/70 px-3 py-0.5 rounded-full backdrop-blur-md border border-white/10 max-w-[74vw] truncate">
                {statusLabel}
              </span>
            </div>
          </>
        )}

        {/* ═══ MODE B: INLINE INSTAGRAM-FILTER SCROLLABLE 14-STEP CAROUSEL ═══ */}
        {ritualMode === "vedic14" && (
          <>
            {/* Quick Instrument Medallions on Right Side During 14-Step Puja */}
            <div className="absolute right-1.5 sm:right-3.5 top-[40%] -translate-y-1/2 z-40 flex flex-col gap-2">
              <button type="button" onClick={handleRingGhanti} className={`${SIDE_BUTTON_WRAPPER_CLASS} ${bellRinging ? "!opacity-100" : ""}`}>
                <div className={`${MEDALLION_BUTTON_CLASS} ${bellRinging ? "ring-4 ring-amber-400/60 !bg-amber-500/35" : ""}`}>
                  <Bell className={`h-4 w-4 sm:h-5 sm:w-5 text-amber-600 dark:text-amber-300 drop-shadow ${bellRinging ? "animate-ghanta-swing" : ""}`} />
                </div>
                <span className={SIDE_PILL_LABEL_CLASS}>{bellRinging ? "10s Bell" : "Ghanta"}</span>
              </button>
              <button type="button" onClick={handlePlayDamru} className={`${SIDE_BUTTON_WRAPPER_CLASS} ${damruShaking ? "!opacity-100" : ""}`}>
                <div className={`${MEDALLION_BUTTON_CLASS} ${damruShaking ? "ring-4 ring-orange-400/60 !bg-orange-500/35" : ""}`}>
                  <span className={`text-lg sm:text-xl inline-block ${damruShaking ? "animate-damru-shake" : ""}`}>🥁</span>
                </div>
                <span className={SIDE_PILL_LABEL_CLASS}>{damruShaking ? "10s Beat" : "Damru"}</span>
              </button>
              <button type="button" onClick={handlePlayShankh} className={`${SIDE_BUTTON_WRAPPER_CLASS} ${shankhResonating ? "!opacity-100" : ""}`}>
                <div className={`${MEDALLION_BUTTON_CLASS} ${shankhResonating ? "ring-4 ring-amber-300/70 !bg-amber-400/35" : ""}`}>
                  <span className="text-base sm:text-lg inline-block">🐚</span>
                </div>
                <span className={SIDE_PILL_LABEL_CLASS}>Shankh</span>
              </button>
              <button type="button" onClick={handleToggleMute} className={SIDE_BUTTON_WRAPPER_CLASS}>
                <div className={MEDALLION_BUTTON_CLASS}>
                  {muted ? (
                    <VolumeX className="h-4 w-4 sm:h-5 sm:w-5 text-slate-600 dark:text-white/70" />
                  ) : (
                    <Volume2 className="h-4 w-4 sm:h-5 sm:w-5 text-amber-600 dark:text-amber-300 drop-shadow" />
                  )}
                </div>
                <span className={SIDE_PILL_LABEL_CLASS}>
                  {muted ? "Muted" : "Mantra"}
                </span>
              </button>
            </div>

            {/* Bottom Floating Instagram-Style Filter Strip Overlay */}
            <div className="absolute bottom-0 inset-x-0 z-30 px-2 sm:px-6 pb-3 pt-6 bg-gradient-to-t from-black/85 via-black/45 to-transparent text-white space-y-2">
              {allStepsDone && (
                <div className="max-w-2xl mx-auto rounded-2xl border border-emerald-400/60 bg-emerald-950/90 backdrop-blur-xl px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs shadow-xl">
                  <span className="font-semibold text-emerald-100 flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-amber-300 shrink-0" />
                    सम्पूर्ण १४-चरण पूजा एवं महाआरती पूर्ण — हर हर महादेव!
                    {sadhanaStats.streakDays > 0 && ` 🔥 ${sadhanaStats.streakDays}d`}
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={generatingCard}
                      onClick={() => void handleAshirwadCard("download")}
                      className="h-7 rounded-full border-amber-300/60 bg-amber-500/20 text-amber-100 text-[11px]"
                    >
                      <Download className="h-3 w-3 mr-1" /> 9:16 Card
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={generatingCard}
                      onClick={() => void handleAshirwadCard("whatsapp")}
                      className="h-7 rounded-full border-emerald-300/60 bg-emerald-600/35 text-white text-[11px]"
                    >
                      <Share2 className="h-3 w-3 mr-1" /> WhatsApp
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={resetVedicRitual}
                      className="h-7 rounded-full border-emerald-300/45 bg-black/50 text-white text-[11px]"
                    >
                      <RotateCcw className="h-3 w-3 mr-1" /> Restart
                    </Button>
                    <Button
                      size="sm"
                      onClick={exit14StepRitual}
                      className="h-7 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-bold text-[11px]"
                    >
                      <LogOut className="h-3 w-3 mr-1" /> Exit Darshan
                    </Button>
                  </div>
                </div>
              )}

              {/* Synchronized Dual-Script Mantra Karaoke Inside High-Contrast Translucent Backdrop */}
              <div className="max-w-2xl mx-auto rounded-2xl bg-black/70 border border-amber-400/30 backdrop-blur-md text-center space-y-1 px-3.5 py-2 shadow-xl">
                <p className="font-heading text-xs sm:text-base font-bold text-amber-200 leading-snug drop-shadow">
                  {currentVedicStep.sanskritMantra}
                </p>
                <p className="text-[10.5px] sm:text-xs leading-snug">
                  {translitWords.map((word, wIdx) => (
                    <span
                      key={`${currentVedicStep.id}-w-${wIdx}`}
                      className={`inline-block mr-1 transition-colors duration-150 ${
                        wIdx <= activeKaraokeWordIndex
                          ? "text-amber-300 font-semibold"
                          : "text-white/80"
                      }`}
                    >
                      {word}
                    </span>
                  ))}
                </p>
              </div>

              <div className="max-w-xl mx-auto flex items-center justify-between gap-2.5 px-2 text-[11px] text-amber-100">
                <span className="font-mono font-bold text-amber-300 shrink-0">
                  {isStepRunning
                    ? `⏱️ ${stepRemainingSec}s`
                    : completedStepNumbers.includes(currentVedicStep.stepNumber)
                    ? "✓ Done"
                    : `${currentStepDurationSec}s Step`}
                </span>
                <div className="h-1.5 flex-1 rounded-full bg-white/20 overflow-hidden">
                  <div
                    className={`h-full bg-gradient-to-r ${currentVedicStep.accentGradient} transition-[width] duration-75`}
                    style={{ width: `${Math.round(stepProgressFraction * 100)}%` }}
                  />
                </div>
                <label className="flex items-center gap-1 shrink-0 cursor-pointer">
                  <span className="text-[10px] text-white/85">Auto</span>
                  <Switch checked={autoAdvance} onCheckedChange={setAutoAdvance} className="scale-75" />
                </label>
              </div>

              {/* Instagram-Filter Scrollable Circular Selector */}
              <div
                ref={filterStripRef}
                className="max-w-3xl mx-auto flex items-center gap-2.5 overflow-x-auto snap-x snap-mandatory scrollbar-hide px-6 py-1"
              >
                {vedicSteps.map((step, idx) => {
                  const isActive = idx === activeStepIndex;
                  const isCompleted = completedStepNumbers.includes(step.stepNumber);
                  const isLocked = idx > unlockedStepIndex && !isCompleted;

                  return (
                    <button
                      key={step.id}
                      type="button"
                      onClick={() => handleFilterOrbClick(idx)}
                      disabled={isLocked}
                      className={`snap-center relative flex flex-col items-center gap-1 shrink-0 min-w-[68px] transition-transform ${
                        isActive ? "scale-110" : isLocked ? "opacity-45" : "opacity-90 hover:scale-105"
                      }`}
                    >
                      <div className="relative w-16 h-16 flex items-center justify-center">
                        <svg viewBox="0 0 64 64" className="w-16 h-16 -rotate-90">
                          <circle
                            cx="32"
                            cy="32"
                            r={RING_RADIUS}
                            fill="none"
                            stroke={isActive ? "rgba(255,255,255,0.28)" : "rgba(255,255,255,0.14)"}
                            strokeWidth="3.5"
                          />
                          {isActive && (
                            <circle
                              cx="32"
                              cy="32"
                              r={RING_RADIUS}
                              fill="none"
                              stroke="#fbbf24"
                              strokeWidth="4"
                              strokeLinecap="round"
                              strokeDasharray={RING_CIRCUMFERENCE}
                              strokeDashoffset={dashOffset}
                            />
                          )}
                        </svg>
                        <div
                          className={`absolute inset-1.5 rounded-full flex items-center justify-center border shadow-md ${
                            isCompleted
                              ? "bg-emerald-500/90 border-emerald-200 text-white"
                              : isActive
                              ? `bg-gradient-to-br ${step.accentGradient} border-white text-slate-950`
                              : "bg-black/75 border-white/30 text-white"
                          }`}
                        >
                          {isLocked ? (
                            <Lock className="h-3.5 w-3.5 text-white/75" />
                          ) : isCompleted && !isActive ? (
                            <Check className="h-4 w-4 text-white" />
                          ) : (
                            <span className="text-lg leading-none">{step.emoji}</span>
                          )}
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[9.5px] font-bold leading-tight whitespace-nowrap ${
                          isActive
                            ? "bg-amber-400 text-slate-950"
                            : "text-white/85 bg-black/55"
                        }`}
                      >
                        {step.stepNumber}. {step.shortLabel}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Start Active Filter Step OR Finish & Exit Action */}
              <div className="max-w-md mx-auto flex gap-2 px-2">
                {allStepsDone && !isStepRunning ? (
                  <Button
                    type="button"
                    onClick={exit14StepRitual}
                    className="w-full min-h-[42px] rounded-full bg-gradient-to-r from-emerald-500 via-teal-500 to-amber-500 text-white font-bold text-xs shadow-lg"
                  >
                    <LogOut className="h-4 w-4 mr-1.5" />
                    🙏 Maha Aarti Complete — Return to Darshan
                  </Button>
                ) : (
                  <Button
                    type="button"
                    disabled={isStepRunning}
                    onClick={() => startVedicStep(activeStepIndex)}
                    className="w-full min-h-[42px] rounded-full bg-gradient-to-r from-amber-400 via-orange-500 to-rose-600 text-white font-bold text-xs shadow-lg"
                  >
                    {isStepRunning ? (
                      <>
                        <Sparkles className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                        {currentVedicStep.shortLabel} · {stepRemainingSec}s (Mantra Playing)
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5 mr-1.5" />
                        Start {currentVedicStep.shortLabel} ({currentStepDurationSec}s Mantra)
                      </>
                    )}
                  </Button>
                )}
              </div>
            </div>
          </>
        )}
      </div>

      {/* BOTTOM FLOATING MANTRA AUDIO BAR (Theme-Aware Light & Dark Mode) */}
      {ritualMode === "darshan" && (
        <div className="relative z-30 shrink-0 bg-white/95 text-slate-900 border-t border-amber-200 dark:bg-[#1f0a06]/95 dark:text-white dark:border-amber-400/25 px-3 sm:px-5 py-2 space-y-1">
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={handleToggleMantraAudio}
                aria-label={mantraPlaying ? "Pause Background Bhajan" : "Play Background Bhajan"}
                className="w-10 h-10 rounded-full bg-gradient-to-r from-amber-500 to-orange-600 text-white flex items-center justify-center shrink-0 shadow"
              >
                {mantraPlaying ? (
                  <Pause className="h-4 w-4" />
                ) : (
                  <Play className="h-4 w-4 ml-0.5" />
                )}
              </button>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-amber-900 dark:text-amber-200 truncate flex items-center gap-1.5">
                  <Music className="h-3 w-3 shrink-0" />
                  {resolvedAudioTitle}
                </p>
                <p className="text-[10px] text-slate-600 dark:text-white/70 truncate">
                  {mantraPlaying
                    ? resolvedAudioUrl
                      ? "Playing Sanctuary Mantra Audio"
                      : "Om Tanpura Sacred Soundscape"
                    : "Tap Play or any Puja orb for Mantra"}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={muted ? "Unmute" : "Mute"}
              className="w-10 h-10 rounded-full bg-amber-900/10 hover:bg-amber-900/20 dark:bg-white/10 dark:hover:bg-white/20 flex items-center justify-center shrink-0 text-amber-900 dark:text-white"
            >
              {muted ? <VolumeX className="h-4 w-4 opacity-60" /> : <Volume2 className="h-4 w-4" />}
            </button>
          </div>

          {currentTicker && (
            <div className="text-[11px] text-amber-900/85 dark:text-amber-100/90 truncate px-1">
              🙏 <strong className="text-amber-950 dark:text-white">{currentTicker.devotee_name}</strong>{" "}
              {SEVA_LABELS[currentTicker.seva_type]?.tickerVerb || "ne seva arpit ki"} · 🪔 Aaj{" "}
              {sevaCount.toLocaleString("en-IN")}+ Seva sampann
            </div>
          )}
        </div>
      )}

      {/* Radha Keli Kunj-Inspired 108 Rudraksha Mala Japa Sanctuary */}
      <RadhaKeliStyleMalaModal
        open={japaModalOpen}
        onClose={() => setJapaModalOpen(false)}
        stats={sadhanaStats}
        onStatsChange={setSadhanaStats}
        sanghaTotalCount={sevaCount}
        onMalaCompleted={() => {
          showHint(`🙏 108 Naam Japa Mala Sampann! (${sadhanaStats.streakDays + 1 > 0 ? sadhanaStats.streakDays : 1}-Day Streak)`);
          void logSeva("deepdan");
        }}
        onAshirwadCard={(mode) => void handleAshirwadCard(mode)}
      />
    </div>
  );
};

export default VirtualSanctumDarshan;
