import { useEffect, useMemo, useRef, useState } from "react";
import {
  Droplets,
  Milk,
  Leaf,
  Flower2,
  Flame,
  Sparkles,
  Radio,
  MessageCircle,
  Play,
  Pause,
  Volume2,
  VolumeX,
  Bell,
  Music,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import HLSVideoPlayer from "@/components/HLSVideoPlayer";
import SanctumRitualCanvas, {
  type ActiveRitualEffect,
} from "@/components/darshan/SanctumRitualCanvas";
import TwinShivlingAbhishekModal from "@/components/darshan/TwinShivlingAbhishekModal";
import {
  fetchLiveStreamSettings,
  normalizeLiveStreamSettings,
  resolveLiveStreamState,
} from "@/lib/liveStreamSettings";
import { getAgraDailyPanchang, fetchPanchangOverride } from "@/lib/panchang";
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

function playTempleBellChime() {
  if (typeof window === "undefined") return;
  const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
  if (!AudioCtx) return;
  try {
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    [528, 1056, 1584].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? "sine" : "triangle";
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.14 / (idx + 1), now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.85);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 1.9);
    });
    window.setTimeout(() => void ctx.close().catch(() => {}), 2200);
  } catch {
    // Silent fallback
  }
}

/**
 * Synthesizes authentic rhythmic Shiv Damru percussion ("dug-dug-dug-dug")
 */
function playShivDamruSound() {
  if (typeof window === "undefined") return;
  const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
  if (!AudioCtx) return;
  try {
    const ctx = new AudioCtx();
    const base = ctx.currentTime;
    const beats = [0, 0.14, 0.28, 0.42, 0.56, 0.72, 0.88];
    beats.forEach((offset, idx) => {
      const t = base + offset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      const pitch = idx % 2 === 0 ? 195 : 235;
      osc.frequency.setValueAtTime(pitch, t);
      osc.frequency.exponentialRampToValueAtTime(88, t + 0.11);
      gain.gain.setValueAtTime(0.2, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.13);
    });
    window.setTimeout(() => void ctx.close().catch(() => {}), 1400);
  } catch {
    // Silent fallback
  }
}

interface VirtualSanctumDarshanProps {
  onSevaRecorded?: () => void;
  defaultOpenAbhishek?: boolean;
}

export const VirtualSanctumDarshan = ({
  onSevaRecorded,
  defaultOpenAbhishek = false,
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

  // Stage mode: Abhishek Swaroop vs Shringar Darshan vs Live Camera
  const [stageMode, setStageMode] = useState<"abhishek_photo" | "shringar_photo" | "live">(
    "abhishek_photo"
  );
  const [stageRatio, setStageRatio] = useState<number>(1024 / 980);

  const [streamConfig, setStreamConfig] = useState({
    url: "",
    backupUrl: "",
    isLive: false,
    title: "Kailash Mahadev Live Darshan",
    streamType: "youtube" as any,
    viewerCount: 0,
  });

  const [activeEffect, setActiveEffect] = useState<ActiveRitualEffect>(null);
  const [aartiRotating, setAartiRotating] = useState(false);
  const [bellRinging, setBellRinging] = useState(false);
  const [damruShaking, setDamruShaking] = useState(false);
  const [abhishekOpen, setAbhishekOpen] = useState(defaultOpenAbhishek);
  const [statusLabel, setStatusLabel] = useState<string>(
    "Tap Jal, Doodh, Belpatra, Pushp, Aarti, Ghanti or Damru"
  );

  const [sevaCount, setSevaCount] = useState(52);
  const [tickerItems, setTickerItems] = useState<VirtualSevaRecord[]>([]);
  const [tickerIdx, setTickerIdx] = useState(0);
  const [panchang, setPanchang] = useState(() => getAgraDailyPanchang());

  // Audio player state (Admin MP3 URL or Om Tanpura drone)
  const [mantraPlaying, setMantraPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const userPausedRef = useRef(false);
  const htmlAudioRef = useRef<HTMLAudioElement | null>(null);
  const effectTimerRef = useRef<number | null>(null);
  const droneCtxRef = useRef<AudioContext | null>(null);
  const droneGainRef = useRef<GainNode | null>(null);

  const activeDeity = useMemo(
    () => deities.find((d) => d.slug === activeDeitySlug) || deities[0] || DEFAULT_TEMPLE_DEITIES[0],
    [deities, activeDeitySlug]
  );

  const resolvedAudioUrl = activeDeity?.audio_url || sanctumSettings.background_audio_url || "";
  const resolvedAudioTitle =
    activeDeity?.audio_title ||
    sanctumSettings.background_audio_title ||
    "ॐ नमः शिवाय · Shiv Panchakshara Mantra";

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
      if (effectTimerRef.current) window.clearTimeout(effectTimerRef.current);
      if (droneCtxRef.current) {
        void droneCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  // Auto-select appropriate darshan mode when switching deities
  useEffect(() => {
    if (activeDeity.shrine_mode === "darshan_puja" && !activeDeity.abhishek_image_url) {
      setStageMode("shringar_photo");
    } else if (stageMode !== "live") {
      setStageMode(activeDeity.abhishek_image_url ? "abhishek_photo" : "shringar_photo");
    }
    setActiveEffect(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeDeity.slug]);

  useEffect(() => {
    if (tickerItems.length <= 1) return;
    const id = window.setInterval(() => {
      setTickerIdx((prev) => (prev + 1) % tickerItems.length);
    }, 4000);
    return () => window.clearInterval(id);
  }, [tickerItems.length]);

  const stopSyntheticDrone = () => {
    if (droneCtxRef.current) {
      void droneCtxRef.current.close().catch(() => {});
      droneCtxRef.current = null;
      droneGainRef.current = null;
    }
  };

  const startBackgroundAudio = async () => {
    if (userPausedRef.current) return;

    // 1. If Admin uploaded/configured an MP3 song URL, play HTML5 Audio seamlessly
    if (resolvedAudioUrl && htmlAudioRef.current) {
      stopSyntheticDrone();
      try {
        htmlAudioRef.current.muted = muted;
        htmlAudioRef.current.volume = 0.45;
        await htmlAudioRef.current.play();
        setMantraPlaying(true);
        return;
      } catch {
        // Autoplay policy will unlock on first tap
        return;
      }
    }

    // 2. Fallback to serene synthesized Om Tanpura harmonic drone
    if (droneCtxRef.current) {
      setMantraPlaying(true);
      return;
    }

    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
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
      setMantraPlaying(true);
    } catch {
      // Waiting for user gesture
    }
  };

  // Attempt smooth autoplay when Admin enables auto_play_audio
  useEffect(() => {
    if (sanctumSettings.auto_play_audio && !userPausedRef.current) {
      void startBackgroundAudio();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resolvedAudioUrl, sanctumSettings.auto_play_audio]);

  const ensureAudioPlayingOnInteraction = () => {
    if (sanctumSettings.auto_play_audio && !userPausedRef.current && !mantraPlaying) {
      void startBackgroundAudio();
    }
  };

  const handleToggleMantraAudio = () => {
    if (mantraPlaying) {
      userPausedRef.current = true;
      htmlAudioRef.current?.pause();
      stopSyntheticDrone();
      setMantraPlaying(false);
    } else {
      userPausedRef.current = false;
      void startBackgroundAudio();
    }
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    if (htmlAudioRef.current) {
      htmlAudioRef.current.muted = next;
    }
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

  const logSeva = async (sevaType: VirtualSevaType) => {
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
  };

  const triggerSanctumRitual = (
    effect: NonNullable<ActiveRitualEffect>,
    sevaType: VirtualSevaType,
    bannerText: string,
    preferAbhishekPhoto = false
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

    setActiveEffect(effect);
    setStatusLabel(bannerText);
    if (!muted) playTempleBellChime();

    if (effectTimerRef.current) window.clearTimeout(effectTimerRef.current);
    effectTimerRef.current = window.setTimeout(() => {
      setActiveEffect(null);
      setStatusLabel(`🙏 ${activeDeity.name} Seva Arpit — Har Har Mahadev`);
    }, 4200);

    void logSeva(sevaType);
    toast.success(bannerText, { duration: 2200 });
  };

  const handleToggleAarti = () => {
    ensureAudioPlayingOnInteraction();
    const next = !aartiRotating;
    setAartiRotating(next);
    if (next) {
      if (stageMode === "live") setStageMode("shringar_photo");
      if (!muted) playTempleBellChime();
      setStatusLabel(`🔥 ${activeDeity.name} Sacred Brass Panchaarti`);
      void logSeva("aarti");
      toast.success(`🔥 Sacred Aarti started for ${activeDeity.name}`, { duration: 2200 });
    } else {
      setStatusLabel("🙏 Aarti Sampann — Om Namah Shivaya");
    }
  };

  const handleRingGhanti = () => {
    ensureAudioPlayingOnInteraction();
    setBellRinging(false);
    window.setTimeout(() => setBellRinging(true), 15);
    if (!muted) playTempleBellChime();
    window.setTimeout(() => setBellRinging(false), 1200);
    setStatusLabel("🔔 Temple Ghanti Resonating inside Sanctum");
    void logSeva("ghanti");
  };

  const handlePlayDamru = () => {
    ensureAudioPlayingOnInteraction();
    setDamruShaking(false);
    window.setTimeout(() => setDamruShaking(true), 15);
    if (!muted) playShivDamruSound();
    window.setTimeout(() => setDamruShaking(false), 1000);
    setStatusLabel("🥁 Shiv Damru Ninad — Har Har Mahadev!");
    void logSeva("ghanti");
  };

  const handleWhatsAppShare = () => {
    const text = `Aaj ke ${activeDeity.name} Darshan aur Puja karein (Kailash Mahadev Mandir, Agra): https://kailashmahadev.in/live-darshan`;
    window.open(
      `https://wa.me/?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  const currentTicker = useMemo(() => {
    if (tickerItems.length === 0) return null;
    return tickerItems[tickerIdx % tickerItems.length];
  }, [tickerItems, tickerIdx]);

  const currentImageSrc =
    stageMode === "shringar_photo"
      ? activeDeity.shringar_image_url ||
        activeDeity.abhishek_image_url ||
        "/images/sanctum/twin-shivling-shringar.jpg"
      : activeDeity.abhishek_image_url ||
        activeDeity.shringar_image_url ||
        "/images/sanctum/twin-shivling-abhishek.jpg";

  const activeTargets = {
    leftX: activeDeity.left_target_x ?? 0.275,
    leftY: activeDeity.left_target_y ?? 0.305,
    rightX: activeDeity.right_target_x ?? 0.685,
    rightY: activeDeity.right_target_y ?? 0.335,
  };

  const supportsAbhishek =
    activeDeity.shrine_mode === "twin_abhishek" || activeDeity.shrine_mode === "single_abhishek";
  const singleStream = activeDeity.shrine_mode !== "twin_abhishek";

  return (
    <div className="w-full max-w-3xl mx-auto">
      {/* Hidden Admin-Configured Background Mantra/Bhajan HTML5 Audio Element */}
      {resolvedAudioUrl && (
        <audio ref={htmlAudioRef} src={resolvedAudioUrl} loop preload="auto" />
      )}

      {/* Spacious Shri Mandir Style Golden & Deep Maroon Shrine Container */}
      <div className="rounded-[2rem] overflow-hidden border-2 border-gold/55 bg-gradient-to-b from-[#230811] via-[#340c18] to-[#120408] text-white shadow-[0_24px_60px_rgba(0,0,0,0.45)] flex flex-col">
        {/* TOP SHRINE HEADER */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-3.5 border-b border-gold/25 bg-black/35">
          <div className="min-w-0">
            <p className="font-heading font-bold text-sm sm:text-base text-amber-200 truncate">
              {sanctumSettings.daily_darshan_heading || "Har Har Mahadev · Aaj Ke Darshan"}
            </p>
            <p className="text-[11px] sm:text-xs text-white/80 truncate">
              {panchang.dateLabel} · {panchang.tithi} · {activeDeity.hindi_name || activeDeity.name}
            </p>
          </div>
          <Badge className="rounded-full bg-amber-500/20 border border-gold/50 text-amber-200 px-3 py-1 text-xs font-bold shrink-0">
            🪔 {sevaCount.toLocaleString("en-IN")}+ Seva Today
          </Badge>
        </div>

        {/* MULTI-DEITY SHRINE ICON RAIL (Baba Mahadev, Maa Laxmi, Ganesh Ji, Hanuman Ji...) */}
        <div className="px-3 sm:px-5 pt-3 pb-2 border-b border-white/10 bg-black/25">
          <div className="flex items-center gap-3 overflow-x-auto scrollbar-hide pb-1">
            {deities.map((deity) => {
              const isSelected = deity.slug === activeDeity.slug;
              const thumb = deity.avatar_url || deity.shringar_image_url || deity.abhishek_image_url;
              return (
                <button
                  key={deity.id}
                  type="button"
                  onClick={() => {
                    ensureAudioPlayingOnInteraction();
                    setActiveDeitySlug(deity.slug);
                    setStatusLabel(`🙏 Darshan: ${deity.name}`);
                  }}
                  className="flex flex-col items-center gap-1 shrink-0 group min-w-[72px]"
                >
                  <div
                    className={`w-13 h-13 sm:w-14 sm:h-14 rounded-full p-0.5 transition-all flex items-center justify-center ${
                      isSelected
                        ? "bg-gradient-to-tr from-amber-300 via-gold to-orange-500 shadow-[0_0_16px_rgba(251,191,36,0.7)] scale-105"
                        : "bg-white/20 hover:bg-gold/50"
                    }`}
                  >
                    <div className="w-12 h-12 sm:w-13 sm:h-13 rounded-full overflow-hidden bg-[#2b0b15] flex items-center justify-center border border-black/40">
                      {thumb ? (
                        <img
                          src={thumb}
                          alt={deity.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-xl">{deity.icon_emoji || "🕉️"}</span>
                      )}
                    </div>
                  </div>
                  <span
                    className={`text-[10px] sm:text-[11px] font-medium leading-tight text-center max-w-[78px] truncate ${
                      isSelected ? "text-amber-300 font-bold" : "text-white/75 group-hover:text-white"
                    }`}
                  >
                    {deity.icon_emoji} {deity.name.replace(/^Baba |^Shri |^Maa /i, "")}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* STAGE SWITCH PILLS + INSTRUMENT RINGERS (Ghanti & Damru) */}
        <div className="px-3 sm:px-5 pt-2.5 pb-1.5 flex flex-wrap items-center justify-between gap-2 bg-black/20">
          <div className="flex items-center gap-1 bg-black/45 p-1 rounded-full border border-white/10">
            {activeDeity.abhishek_image_url && (
              <button
                type="button"
                onClick={() => setStageMode("abhishek_photo")}
                className={`px-3 py-1 rounded-full text-[11px] sm:text-xs font-semibold transition-colors ${
                  stageMode === "abhishek_photo"
                    ? "bg-gradient-saffron text-white shadow"
                    : "text-white/75 hover:text-white"
                }`}
              >
                Abhishek Swaroop
              </button>
            )}
            <button
              type="button"
              onClick={() => setStageMode("shringar_photo")}
              className={`px-3 py-1 rounded-full text-[11px] sm:text-xs font-semibold transition-colors ${
                stageMode === "shringar_photo"
                  ? "bg-gradient-saffron text-white shadow"
                  : "text-white/75 hover:text-white"
              }`}
            >
              Shringar Darshan
            </button>
            <button
              type="button"
              onClick={() => setStageMode("live")}
              className={`px-3 py-1 rounded-full text-[11px] sm:text-xs font-semibold inline-flex items-center gap-1 transition-colors ${
                stageMode === "live"
                  ? "bg-rose-600 text-white shadow"
                  : "text-white/75 hover:text-white"
              }`}
            >
              <Radio className="h-3 w-3" /> Live
            </button>
          </div>

          <div className="flex items-center gap-2">
            {/* Interactive Temple Ghanti */}
            <button
              type="button"
              onClick={handleRingGhanti}
              title="Ring Temple Ghanti"
              className="h-9 px-3 rounded-full bg-amber-500/20 hover:bg-amber-500/35 border border-gold/50 text-amber-200 flex items-center gap-1.5 text-xs font-semibold shadow"
            >
              <Bell className={`h-3.5 w-3.5 ${bellRinging ? "animate-seva-bell text-amber-100" : ""}`} />
              <span>Ghanti</span>
            </button>

            {/* Interactive Shiv Damru */}
            <button
              type="button"
              onClick={handlePlayDamru}
              title="Play Shiv Damru"
              className="h-9 px-3 rounded-full bg-orange-500/20 hover:bg-orange-500/35 border border-orange-400/50 text-orange-200 flex items-center gap-1.5 text-xs font-semibold shadow"
            >
              <span className={`inline-block text-sm ${damruShaking ? "animate-seva-bell" : ""}`}>
                🥁
              </span>
              <span>Damru</span>
            </button>

            <button
              type="button"
              onClick={handleWhatsAppShare}
              aria-label="Share Darshan on WhatsApp"
              className="w-9 h-9 rounded-full bg-emerald-600 hover:bg-emerald-500 border border-emerald-300/60 flex items-center justify-center shadow shrink-0"
            >
              <MessageCircle className="h-4 w-4 text-white" />
            </button>
          </div>
        </div>

        {/* SPACIOUS AUTO-FITTED SANCTUM STAGE (RESPECTS ANY DAILY CMS PHOTO'S EXACT SHAPE) */}
        <div className="px-3 sm:px-5 py-2">
          <div
            style={stageMode === "live" ? undefined : { aspectRatio: `${stageRatio}` }}
            className={`relative w-full mx-auto rounded-2xl overflow-hidden border-2 border-gold/50 shadow-[0_0_40px_rgba(245,158,11,0.25)] bg-black ${
              stageMode === "live" ? "aspect-video" : "max-h-[64dvh]"
            }`}
          >
            {stageMode === "live" && streamConfig.url ? (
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
              <img
                src={currentImageSrc}
                alt={`${activeDeity.name} Daily Sanctum Darshan`}
                className="w-full h-full object-contain bg-black"
                onLoad={(e) => {
                  const { naturalWidth, naturalHeight } = e.currentTarget;
                  if (naturalWidth > 0 && naturalHeight > 0) {
                    const raw = naturalWidth / naturalHeight;
                    setStageRatio(Math.min(1.65, Math.max(0.65, raw)));
                  }
                }}
              />
            )}

            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_60%,rgba(15,3,7,0.55)_100%)]" />

            {/* Live 60fps Fluid, Kalash, Bilvapatra, Pushpa Varsha & Brass Aarti Canvas */}
            <SanctumRitualCanvas
              activeEffect={activeEffect}
              aartiActive={aartiRotating}
              diyaLit={true}
              singleStream={singleStream}
              targets={activeTargets}
            />

            {/* Deity Name & Mantra Ribbon */}
            <div className="pointer-events-none absolute top-2.5 left-3 z-30 rounded-full bg-black/65 border border-gold/35 backdrop-blur-md px-3 py-1 text-[11px] font-medium text-amber-200">
              {activeDeity.icon_emoji} {activeDeity.name} · {activeDeity.subtitle || "Sanctum Darshan"}
            </div>

            {/* Bottom Interactive Status Pill */}
            <div className="pointer-events-none absolute bottom-2.5 left-1/2 -translate-x-1/2 z-30 rounded-full bg-black/70 border border-gold/40 backdrop-blur-md px-3.5 py-1 text-[11px] font-medium text-amber-100 whitespace-nowrap shadow-lg">
              {statusLabel}
            </div>
          </div>
        </div>

        {/* DIRECT INTERACTIVE PUJA & ABHISHEK CONTROLS */}
        <div className="px-3 sm:px-5 pt-2 pb-4 space-y-3">
          <div className={`grid gap-2 ${supportsAbhishek ? "grid-cols-5" : "grid-cols-4"}`}>
            {supportsAbhishek && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    triggerSanctumRitual(
                      "jal",
                      "jal_abhishek",
                      `💧 ${activeDeity.name} Ganga Jal Abhishek`,
                      true
                    )
                  }
                  className={`min-h-[64px] rounded-xl border p-1.5 flex flex-col items-center justify-center gap-1 transition-all active:scale-95 ${
                    activeEffect === "jal"
                      ? "border-sky-300 bg-sky-500/30 text-white shadow-lg"
                      : "border-white/15 bg-white/5 hover:bg-sky-500/15 text-sky-200"
                  }`}
                >
                  <Droplets className="h-4 w-4 sm:h-5 sm:w-5 shrink-0" />
                  <span className="text-[10px] sm:text-xs font-semibold">Jal</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    triggerSanctumRitual(
                      "doodh",
                      "doodh_abhishek",
                      `🥛 ${activeDeity.name} Panchamrit Doodh`,
                      true
                    )
                  }
                  className={`min-h-[64px] rounded-xl border p-1.5 flex flex-col items-center justify-center gap-1 transition-all active:scale-95 ${
                    activeEffect === "doodh"
                      ? "border-amber-200 bg-amber-100/25 text-white shadow-lg"
                      : "border-white/15 bg-white/5 hover:bg-white/15 text-amber-100"
                  }`}
                >
                  <Milk className="h-4 w-4 sm:h-5 sm:w-5 shrink-0" />
                  <span className="text-[10px] sm:text-xs font-semibold">Doodh</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() =>
                triggerSanctumRitual(
                  "belpatra",
                  "belpatra",
                  `🍃 ${activeDeity.name} Bilvapatra / Tulsi Arpan`,
                  false
                )
              }
              className={`min-h-[64px] rounded-xl border p-1.5 flex flex-col items-center justify-center gap-1 transition-all active:scale-95 ${
                activeEffect === "belpatra"
                  ? "border-emerald-300 bg-emerald-500/30 text-white shadow-lg"
                  : "border-white/15 bg-white/5 hover:bg-emerald-500/15 text-emerald-300"
              }`}
            >
              <Leaf className="h-4 w-4 sm:h-5 sm:w-5 shrink-0" />
              <span className="text-[10px] sm:text-xs font-semibold">
                {supportsAbhishek ? "Belpatra" : "Patra"}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                triggerSanctumRitual(
                  "pushp",
                  "pushp",
                  `🌺 Pushpa Varsha for ${activeDeity.name}`,
                  false
                )
              }
              className={`min-h-[64px] rounded-xl border p-1.5 flex flex-col items-center justify-center gap-1 transition-all active:scale-95 ${
                activeEffect === "pushp"
                  ? "border-rose-300 bg-rose-500/30 text-white shadow-lg"
                  : "border-white/15 bg-white/5 hover:bg-rose-500/15 text-rose-300"
              }`}
            >
              <Flower2 className="h-4 w-4 sm:h-5 sm:w-5 shrink-0" />
              <span className="text-[10px] sm:text-xs font-semibold">Pushp</span>
            </button>

            {!supportsAbhishek && (
              <button
                type="button"
                onClick={handlePlayDamru}
                className="min-h-[64px] rounded-xl border border-white/15 bg-white/5 hover:bg-amber-500/15 text-amber-200 p-1.5 flex flex-col items-center justify-center gap-1 transition-all active:scale-95"
              >
                <span className="text-base">🥁</span>
                <span className="text-[10px] sm:text-xs font-semibold">Damru</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleToggleAarti}
              className={`min-h-[64px] rounded-xl border p-1.5 flex flex-col items-center justify-center gap-1 transition-all active:scale-95 ${
                aartiRotating
                  ? "border-amber-300 bg-amber-500 text-slate-950 font-bold shadow-lg"
                  : "border-white/15 bg-white/5 hover:bg-amber-500/20 text-amber-300"
              }`}
            >
              <Flame className="h-4 w-4 sm:h-5 sm:w-5 shrink-0" />
              <span className="text-[10px] sm:text-xs font-semibold">
                {aartiRotating ? "Stop Aarti" : "Aarti"}
              </span>
            </button>
          </div>

          {supportsAbhishek && (
            <Button
              type="button"
              onClick={() => {
                ensureAudioPlayingOnInteraction();
                setAbhishekOpen(true);
              }}
              className="w-full min-h-[48px] rounded-xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-600 hover:opacity-95 text-white font-bold text-xs sm:text-sm shadow-lg shadow-amber-500/25 border border-amber-300/40"
            >
              <Sparkles className="h-4 w-4 mr-2" />
              Abhishek (PUJA) — Sampoorna 4-Step Mantra Vidhi
            </Button>
          )}

          {/* Admin-Managed Background Bhajan / Mantra Audio Bar */}
          <div className="rounded-xl bg-black/50 border border-white/12 px-3.5 py-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={handleToggleMantraAudio}
                aria-label={mantraPlaying ? "Pause Background Bhajan" : "Play Background Bhajan"}
                className="w-10 h-10 rounded-full bg-gradient-saffron text-white flex items-center justify-center shrink-0 shadow"
              >
                {mantraPlaying ? (
                  <Pause className="h-4 w-4" />
                ) : (
                  <Play className="h-4 w-4 ml-0.5" />
                )}
              </button>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-amber-200 truncate flex items-center gap-1.5">
                  <Music className="h-3 w-3 shrink-0" />
                  {resolvedAudioTitle}
                </p>
                <p className="text-[10px] text-white/65 truncate">
                  {mantraPlaying
                    ? resolvedAudioUrl
                      ? "Playing Admin Sanctuary Audio (Looping)"
                      : "Sacred Sanctum Om Drone Playing"
                    : "Tap Play or any Puja button for continuous Mantra audio"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={muted ? "Unmute" : "Mute"}
              className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center shrink-0 text-white"
            >
              {muted ? <VolumeX className="h-4 w-4 text-white/60" /> : <Volume2 className="h-4 w-4" />}
            </button>
          </div>

          {/* Community Ticker */}
          {currentTicker && (
            <div className="rounded-lg bg-black/45 border border-gold/25 px-3 py-1.5 text-[11px] text-amber-100/95 truncate">
              🙏 <strong className="text-white">{currentTicker.devotee_name}</strong>{" "}
              {SEVA_LABELS[currentTicker.seva_type]?.tickerVerb || "ne seva arpit ki"} · 🪔 Aaj{" "}
              {sevaCount.toLocaleString("en-IN")}+ Seva sampann
            </div>
          )}
        </div>
      </div>

      {/* Guided Full-Screen 4-Step Abhishek Modal */}
      <TwinShivlingAbhishekModal
        open={abhishekOpen}
        onOpenChange={setAbhishekOpen}
        deity={activeDeity}
        onStepComplete={async (sevaType) => {
          await logSeva(sevaType);
        }}
        onAllStepsComplete={async () => {
          await logSeva("abhishek_full");
        }}
      />
    </div>
  );
};

export default VirtualSanctumDarshan;
