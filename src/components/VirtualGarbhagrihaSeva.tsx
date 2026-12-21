import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Volume2, VolumeX, Bell, Droplets, Flower2, Flame, Sparkles, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import {
  fetchVirtualSevaSummary,
  recordVirtualSevaOffering,
  SEVA_LABELS,
  type VirtualSevaRecord,
  type VirtualSevaType,
} from "@/lib/sevaPlatform";

interface VirtualGarbhagrihaSevaProps {
  children: ReactNode;
  viewerCount?: number;
}

const PETAL_POSITIONS = [12, 22, 34, 46, 56, 68, 78, 88, 28, 62, 42, 74];

/**
 * Synthesizes gentle temple bell resonance or conch tone via Web Audio API
 * without requiring external audio file downloads.
 */
function playSacredSound(type: "bell" | "shankh" | "soft") {
  if (typeof window === "undefined") return;
  const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
  if (!AudioCtx) return;

  try {
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    if (type === "bell") {
      // Brass temple ghanti harmonics
      [528, 1056, 1584].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = idx === 0 ? "sine" : "triangle";
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.14 / (idx + 1), now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.8);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 1.85);
      });
    } else if (type === "shankh") {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(290, now);
      osc.frequency.linearRampToValueAtTime(340, now + 0.5);
      osc.frequency.linearRampToValueAtTime(325, now + 1.5);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.12, now + 0.25);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.7);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 1.75);
    } else {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(432, now);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.0);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 1.05);
    }

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 2200);
  } catch {
    // Audio playback blocked or unavailable; silent fallback
  }
}

export const VirtualGarbhagrihaSeva = ({ children }: VirtualGarbhagrihaSevaProps) => {
  const { user } = useAuth();
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [abhishekActive, setAbhishekActive] = useState(false);
  const [belpatraActive, setBelpatraActive] = useState(false);
  const [deepdanLit, setDeepdanLit] = useState(true);
  const [bellRinging, setBellRinging] = useState(false);
  const [todayCount, setTodayCount] = useState(108);
  const [tickerItems, setTickerItems] = useState<VirtualSevaRecord[]>([]);
  const [tickerIdx, setTickerIdx] = useState(0);
  const [lastOfferedLabel, setLastOfferedLabel] = useState<string | null>(null);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    let active = true;
    void fetchVirtualSevaSummary().then((res) => {
      if (!active) return;
      setTodayCount(res.todayCount);
      setTickerItems(res.recentOfferings);
    });
    return () => {
      active = false;
      timersRef.current.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  useEffect(() => {
    if (tickerItems.length <= 1) return;
    const id = window.setInterval(() => {
      setTickerIdx((prev) => (prev + 1) % tickerItems.length);
    }, 4200);
    return () => window.clearInterval(id);
  }, [tickerItems.length]);

  const currentTicker = useMemo(() => {
    if (tickerItems.length === 0) return null;
    return tickerItems[tickerIdx % tickerItems.length];
  }, [tickerItems, tickerIdx]);

  const devoteeDisplayName =
    (user?.user_metadata?.full_name as string | undefined) ||
    (user?.user_metadata?.name as string | undefined) ||
    user?.email?.split("@")[0] ||
    "Shiva Bhakt";

  const triggerSeva = async (sevaType: VirtualSevaType) => {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(35);
    }

    if (sevaType === "jal_abhishek") {
      setAbhishekActive(false);
      window.setTimeout(() => setAbhishekActive(true), 20);
      if (soundEnabled) playSacredSound("soft");
      const t = window.setTimeout(() => setAbhishekActive(false), 2800);
      timersRef.current.push(t);
    } else if (sevaType === "belpatra") {
      setBelpatraActive(false);
      window.setTimeout(() => setBelpatraActive(true), 20);
      if (soundEnabled) playSacredSound("soft");
      const t = window.setTimeout(() => setBelpatraActive(false), 2900);
      timersRef.current.push(t);
    } else if (sevaType === "deepdan") {
      setDeepdanLit(true);
      if (soundEnabled) playSacredSound("bell");
    } else if (sevaType === "ghanti") {
      setBellRinging(false);
      window.setTimeout(() => setBellRinging(true), 20);
      if (soundEnabled) playSacredSound("bell");
      const t = window.setTimeout(() => setBellRinging(false), 1300);
      timersRef.current.push(t);
    }

    setLastOfferedLabel(SEVA_LABELS[sevaType].title);
    setTodayCount((c) => c + 1);

    const record = await recordVirtualSevaOffering({
      sevaType,
      userId: user?.id || null,
      devoteeName: devoteeDisplayName,
      devoteeCity: "Agra",
    });

    setTickerItems((prev) => [record, ...prev.slice(0, 11)]);
    setTickerIdx(0);

    toast.success(`🙏 ${SEVA_LABELS[sevaType].title} offered to Baba Kailash Mahadev`, {
      description: user
        ? "Saved to your My Bhakti & Seva History in Devotee Dashboard."
        : "Om Namah Shivaya · Har Har Mahadev!",
      duration: 2400,
    });
  };

  return (
    <div className="space-y-4">
      {/* Player Window + Interactive Garbhagriha Seva Overlay */}
      <div className="relative rounded-[1.35rem] overflow-hidden bg-black">
        {children}

        {/* Interactive Top-Right Corner Bell & Sound Toggle */}
        <div className="absolute top-2 right-2 sm:top-3 sm:right-3 z-20 flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => void triggerSeva("ghanti")}
            aria-label="Ring Temple Bell (Ghanti)"
            title="Tap to ring Temple Ghanti"
            className="w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-black/60 hover:bg-amber-600/85 border border-gold/50 text-gold-light flex items-center justify-center backdrop-blur-md transition-colors shadow-lg"
          >
            <Bell className={`h-4 w-4 sm:h-5 sm:w-5 ${bellRinging ? "animate-seva-bell text-amber-200" : ""}`} />
          </button>
          <button
            type="button"
            onClick={() => setSoundEnabled((prev) => !prev)}
            aria-label={soundEnabled ? "Mute ritual bell audio" : "Unmute ritual bell audio"}
            title={soundEnabled ? "Mute ritual chimes" : "Unmute ritual chimes"}
            className="w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-black/60 hover:bg-black/80 border border-white/25 text-white flex items-center justify-center backdrop-blur-md transition-colors shadow-lg"
          >
            {soundEnabled ? <Volume2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> : <VolumeX className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-white/60" />}
          </button>
        </div>

        {/* Jal / Panchamrit Abhishek Pouring Kalash Animation */}
        {abhishekActive && (
          <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center pt-4">
            <div className="animate-seva-kalash flex flex-col items-center">
              <div className="w-16 h-12 rounded-b-full rounded-t-lg bg-gradient-to-br from-amber-300 via-amber-500 to-amber-700 border-2 border-amber-200 shadow-2xl flex items-center justify-center text-xs font-bold text-amber-950">
                कलश
              </div>
            </div>
            <div className="animate-seva-stream w-3 rounded-full bg-gradient-to-b from-sky-200/95 via-white/85 to-sky-300/30 blur-[1px] shadow-[0_0_16px_rgba(186,230,253,0.9)]" />
          </div>
        )}

        {/* Belpatra & Pushp Falling Petals Overlay */}
        {belpatraActive && (
          <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
            {PETAL_POSITIONS.map((leftPct, i) => (
              <span
                key={`petal-${i}`}
                style={{
                  left: `${leftPct}%`,
                  animationDelay: `${(i % 5) * 180}ms`,
                }}
                className="animate-seva-petal absolute -top-4 text-xl sm:text-2xl drop-shadow-md select-none"
              >
                {i % 2 === 0 ? "🍃" : "🌼"}
              </span>
            ))}
          </div>
        )}

        {/* Glowing Akhand Brass Deepdan Diya at Bottom Center */}
        {deepdanLit && (
          <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 rounded-full bg-black/55 border border-gold/40 px-3 py-1 backdrop-blur-md shadow-lg">
            <span className="inline-flex items-center justify-center text-lg animate-seva-flame" aria-hidden="true">
              🪔
            </span>
            <span className="text-[11px] font-medium text-amber-200">
              Akhand Diya Lit
            </span>
          </div>
        )}
      </div>

      {/* Virtual Garbhagriha Seva Action Bar (Mobile-First >=44px Tap Targets) */}
      <div className="rounded-2xl border border-gold/30 bg-card/95 backdrop-blur-sm p-3 sm:p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30 text-xs">
              <Sparkles className="h-3 w-3 mr-1" />
              Virtual Garbhagriha Seva
            </Badge>
            {lastOfferedLabel && (
              <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium inline-flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5" /> {lastOfferedLabel} Offered
              </span>
            )}
          </div>
          <span className="text-xs font-medium text-muted-foreground">
            🪔 {todayCount.toLocaleString("en-IN")}+ Bhakton ne aaj Seva ki
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5">
          <Button
            type="button"
            variant="outline"
            onClick={() => void triggerSeva("jal_abhishek")}
            className="min-w-0 w-full min-h-[48px] h-auto py-2 px-2 sm:px-3 rounded-xl border-sky-500/30 bg-sky-500/5 hover:bg-sky-500/15 text-foreground flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 whitespace-normal sm:whitespace-nowrap text-center leading-tight text-[11px] sm:text-sm font-semibold"
          >
            <Droplets className="h-4 w-4 text-sky-500 shrink-0" />
            <span>Jal Abhishek</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={() => void triggerSeva("belpatra")}
            className="min-w-0 w-full min-h-[48px] h-auto py-2 px-2 sm:px-3 rounded-xl border-emerald-500/30 bg-emerald-500/5 hover:bg-emerald-500/15 text-foreground flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 whitespace-normal sm:whitespace-nowrap text-center leading-tight text-[11px] sm:text-sm font-semibold"
          >
            <Flower2 className="h-4 w-4 text-emerald-500 shrink-0" />
            <span>Belpatra &amp; Pushp</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={() => void triggerSeva("deepdan")}
            className="min-w-0 w-full min-h-[48px] h-auto py-2 px-2 sm:px-3 rounded-xl border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 text-foreground flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 whitespace-normal sm:whitespace-nowrap text-center leading-tight text-[11px] sm:text-sm font-semibold"
          >
            <Flame className="h-4 w-4 text-amber-500 shrink-0" />
            <span>Deepdan Diya</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={() => {
              if (soundEnabled) playSacredSound("shankh");
              void triggerSeva("ghanti");
            }}
            className="min-w-0 w-full min-h-[48px] h-auto py-2 px-2 sm:px-3 rounded-xl border-primary/30 bg-primary/5 hover:bg-primary/15 text-foreground flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 whitespace-normal sm:whitespace-nowrap text-center leading-tight text-[11px] sm:text-sm font-semibold"
          >
            <Bell className="h-4 w-4 text-primary shrink-0" />
            <span>Ghanti &amp; Shankhnaad</span>
          </Button>
        </div>

        {/* Live Scrolling / Rotating Seva Ticker */}
        {currentTicker && (
          <div className="rounded-xl bg-muted/60 border border-border/60 px-3.5 py-2 flex items-center justify-between gap-2 text-xs">
            <p className="text-foreground/90 truncate">
              <span className="mr-1.5">{SEVA_LABELS[currentTicker.seva_type]?.icon || "🙏"}</span>
              <span className="font-semibold">{currentTicker.devotee_name}</span>
              {currentTicker.devotee_city ? ` (${currentTicker.devotee_city})` : ""}{" "}
              <span className="text-muted-foreground">
                {SEVA_LABELS[currentTicker.seva_type]?.tickerVerb || "offered seva"}
              </span>
            </p>
            <Badge variant="outline" className="text-[10px] shrink-0 border-gold/40 text-amber-700 dark:text-amber-300">
              Live Seva
            </Badge>
          </div>
        )}
      </div>
    </div>
  );
};

export default VirtualGarbhagrihaSeva;
