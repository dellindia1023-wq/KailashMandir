import { useEffect, useMemo, useState } from "react";
import { RotateCcw, Share2, Sparkles, Volume2, VolumeX, X, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  incrementJapaBead,
  resetJapaCount,
  setPreferredJapaMantra,
  type SadhanaStats,
} from "@/lib/sadhanaStreak";
import { playGhantaBellAudio } from "@/lib/vedicRitualAudio";

export interface ShivaJapaMantra {
  id: string;
  hindi: string;
  translit: string;
  meaning: string;
}

export const SHIVA_JAPA_MANTRAS: ShivaJapaMantra[] = [
  {
    id: "om-namah-shivaya",
    hindi: "ॐ नमः शिवाय",
    translit: "Om Namah Shivaya",
    meaning: "Panchakshara Maha Mantra",
  },
  {
    id: "har-har-mahadev",
    hindi: "हर हर महादेव",
    translit: "Har Har Mahadev",
    meaning: "Invocation of Baba Kailash Mahadev",
  },
  {
    id: "shri-shivay-namastubhyam",
    hindi: "श्री शिवाय नमस्तुभ्यम्",
    translit: "Shri Shivaya Namastubhyam",
    meaning: "Sacred Shiva Samarpan Mantra",
  },
  {
    id: "maha-mrityunjaya",
    hindi: "ॐ त्र्यम्बकं यजामहे",
    translit: "Om Tryambakam Yajamahe",
    meaning: "Maha Mrityunjaya Beej",
  },
];

function playSoftRudrakshaBeadSound() {
  if (typeof window === "undefined") return;
  const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
  if (!AudioCtx) return;
  try {
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.065);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
    window.setTimeout(() => void ctx.close().catch(() => {}), 140);
  } catch {
    // Silent fallback
  }
}

interface RadhaKeliStyleMalaModalProps {
  open: boolean;
  onClose: () => void;
  stats: SadhanaStats;
  onStatsChange: (next: SadhanaStats) => void;
  sanghaTotalCount: number;
  onMalaCompleted?: (mantraLabel: string) => void;
  onAshirwadCard?: (mode: "download" | "whatsapp") => void;
}

const DISPLAY_BEAD_COUNT = 27;
const RING_RADIUS_PX = 122;

export const RadhaKeliStyleMalaModal = ({
  open,
  onClose,
  stats,
  onStatsChange,
  sanghaTotalCount,
  onMalaCompleted,
  onAshirwadCard,
}: RadhaKeliStyleMalaModalProps) => {
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [pulseKey, setPulseKey] = useState(0);
  const [justCompletedMala, setJustCompletedMala] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Space" || e.code === "Enter") {
        e.preventDefault();
        handleBeadTap();
      } else if (e.code === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, soundEnabled, stats.selectedMantraId]);

  const activeMantra = useMemo(
    () =>
      SHIVA_JAPA_MANTRAS.find((m) => m.id === stats.selectedMantraId) ||
      SHIVA_JAPA_MANTRAS[0],
    [stats.selectedMantraId]
  );

  if (!open) return null;

  const activeRingIndex = stats.japaCount % DISPLAY_BEAD_COUNT;
  const progressFraction = stats.japaCount / 108;
  const outerCircumference = 2 * Math.PI * 144;
  const outerOffset = outerCircumference * (1 - progressFraction);

  const handleBeadTap = () => {
    setPulseKey((k) => k + 1);
    setJustCompletedMala(false);
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(24);
    }
    if (soundEnabled) {
      playSoftRudrakshaBeadSound();
    }
    const { stats: updated, malaCompleted } = incrementJapaBead();
    onStatsChange(updated);
    if (malaCompleted) {
      setJustCompletedMala(true);
      if (soundEnabled) playGhantaBellAudio(3200);
      if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
        navigator.vibrate([80, 40, 80]);
      }
      onMalaCompleted?.(activeMantra.hindi);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Sacred Naam & Rudraksha Mala Japa Sanctuary"
      className="fixed inset-0 z-50 flex flex-col bg-gradient-to-b from-[#1e060b] via-[#350d12] to-[#130407] text-white overflow-y-auto"
    >
      {/* Top Header */}
      <header className="shrink-0 flex items-center justify-between gap-2 px-4 sm:px-6 py-3 border-b border-amber-400/25 bg-black/35 backdrop-blur-md">
        <div className="min-w-0">
          <p className="text-[10px] uppercase tracking-[0.18em] text-amber-300 font-semibold">
            श्री कैलाश महादेव · नाम-जप साधना
          </p>
          <h2 className="font-heading text-base sm:text-xl font-bold text-white truncate">
            Digital 108 Rudraksha Mala Japa
          </h2>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSoundEnabled((s) => !s)}
            aria-label={soundEnabled ? "Mute Japa chime" : "Enable Japa chime"}
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 flex items-center justify-center cursor-pointer"
          >
            {soundEnabled ? (
              <Volume2 className="h-4 w-4 text-amber-300" />
            ) : (
              <VolumeX className="h-4 w-4 text-white/60" />
            )}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Mala Japa"
            className="w-9 h-9 rounded-full bg-rose-600/80 hover:bg-rose-600 border border-rose-300/40 flex items-center justify-center cursor-pointer"
          >
            <X className="h-4 w-4 text-white" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex flex-col items-center justify-between gap-4 px-4 py-4 max-w-2xl w-full mx-auto">
        {/* Mantra Selector Row */}
        <div className="w-full flex items-center justify-center flex-wrap gap-1.5 sm:gap-2">
          {SHIVA_JAPA_MANTRAS.map((m) => {
            const selected = m.id === activeMantra.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onStatsChange(setPreferredJapaMantra(m.id))}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold border transition-all cursor-pointer ${
                  selected
                    ? "bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 border-amber-200 shadow-lg"
                    : "bg-white/10 hover:bg-white/20 text-amber-100 border-white/15"
                }`}
              >
                {m.hindi}
              </button>
            );
          })}
        </div>

        {/* Completed Mala Celebration */}
        {justCompletedMala && (
          <div className="w-full rounded-2xl border border-emerald-400/60 bg-emerald-950/85 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 shadow-xl">
            <span className="text-xs sm:text-sm font-bold text-emerald-100">
              🎉 108 Japa Mala Sampann — {activeMantra.hindi}!
            </span>
            {onAshirwadCard && (
              <div className="flex items-center gap-1.5">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => onAshirwadCard("download")}
                  className="h-7 rounded-full border-amber-300/60 bg-amber-500/20 text-amber-100 text-[11px]"
                >
                  <Download className="h-3 w-3 mr-1" /> 9:16 Card
                </Button>
                <Button
                  size="sm"
                  onClick={() => onAshirwadCard("whatsapp")}
                  className="h-7 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-[11px]"
                >
                  <Share2 className="h-3 w-3 mr-1" /> WhatsApp
                </Button>
              </div>
            )}
          </div>
        )}

        {/* Central Rotating Rudraksha Bead Ring + Tap Medallion */}
        <div className="relative w-[308px] h-[308px] sm:w-[330px] sm:h-[330px] flex items-center justify-center select-none my-1">
          {/* Outer Progress Ring (0..108) */}
          <svg
            viewBox="0 0 320 320"
            className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none"
          >
            <circle
              cx="160"
              cy="160"
              r="144"
              fill="none"
              stroke="rgba(251, 191, 36, 0.14)"
              strokeWidth="4"
            />
            <circle
              cx="160"
              cy="160"
              r="144"
              fill="none"
              stroke="url(#mala-gold-grad)"
              strokeWidth="5"
              strokeLinecap="round"
              strokeDasharray={outerCircumference}
              strokeDashoffset={outerOffset}
              className="transition-[stroke-dashoffset] duration-150"
            />
            <defs>
              <linearGradient id="mala-gold-grad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#fef08a" />
                <stop offset="50%" stopColor="#f59e0b" />
                <stop offset="100%" stopColor="#f97316" />
              </linearGradient>
            </defs>
          </svg>

          {/* 27 Carved Rudraksha Beads Around Circle + Glowing Top Sumeru Bead */}
          <div className="absolute inset-0 pointer-events-none">
            {Array.from({ length: DISPLAY_BEAD_COUNT }).map((_, i) => {
              const angle = ((i * 360) / DISPLAY_BEAD_COUNT - 90) * (Math.PI / 180);
              const cx = 50 + (Math.cos(angle) * (RING_RADIUS_PX / 154)) * 47;
              const cy = 50 + (Math.sin(angle) * (RING_RADIUS_PX / 154)) * 47;
              const isSumeru = i === 0;
              const isCurrent = i === activeRingIndex;
              const isPassed = i < activeRingIndex;

              return (
                <div
                  key={`bead-${i}`}
                  style={{ left: `${cx}%`, top: `${cy}%` }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full transition-all duration-150 ${
                    isSumeru
                      ? "w-6 h-6 bg-gradient-to-br from-amber-200 via-amber-500 to-orange-700 ring-2 ring-amber-200 shadow-[0_0_16px_rgba(251,191,36,0.95)]"
                      : isCurrent
                      ? "w-5 h-5 bg-gradient-to-br from-amber-300 to-orange-600 ring-2 ring-white scale-125 shadow-[0_0_14px_rgba(251,191,36,0.95)]"
                      : isPassed
                      ? "w-4 h-4 bg-gradient-to-br from-[#9a4d22] to-[#522209] border border-amber-300/70"
                      : "w-3.5 h-3.5 bg-gradient-to-br from-[#6e3315] to-[#361606] border border-amber-700/45 opacity-80"
                  }`}
                />
              );
            })}
          </div>

          {/* Giant Center Tap Medallion */}
          <button
            type="button"
            onClick={handleBeadTap}
            className="relative z-10 w-44 h-44 sm:w-48 sm:h-48 rounded-full bg-gradient-to-br from-[#521810] via-[#782610] to-[#360d0b] border-2 border-amber-300/75 shadow-[0_0_45px_rgba(245,158,11,0.45)] flex flex-col items-center justify-center p-4 text-center cursor-pointer active:scale-95 transition-transform"
          >
            <span
              key={pulseKey}
              className="pointer-events-none absolute inset-0 rounded-full border-2 border-amber-300/60 animate-ping opacity-20"
            />
            <Badge className="mb-1.5 bg-amber-400/20 text-amber-200 border-amber-300/40 text-[10px]">
              <Sparkles className="h-3 w-3 mr-1" /> Tap to Chant
            </Badge>
            <p className="font-heading text-xl sm:text-2xl font-bold text-amber-200 leading-tight drop-shadow">
              {activeMantra.hindi}
            </p>
            <p className="text-[10px] text-amber-100/75 mt-0.5">{activeMantra.translit}</p>
            <div className="mt-2.5 flex items-baseline gap-1">
              <span className="text-3xl sm:text-4xl font-heading font-extrabold text-white">
                {stats.japaCount}
              </span>
              <span className="text-xs font-semibold text-amber-300">/ 108</span>
            </div>
          </button>
        </div>

        {/* 4 Dynamic Stats Tiles (Radha Keli Kunj-Inspired Clear Telemetry) */}
        <div className="w-full grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="rounded-2xl border border-amber-400/25 bg-black/40 p-3 text-center">
            <p className="text-[10px] uppercase tracking-wider text-amber-200/80">Malas (108×)</p>
            <p className="text-xl font-heading font-bold text-amber-300 mt-0.5">
              📿 {stats.completedJapaMalas}
            </p>
          </div>
          <div className="rounded-2xl border border-amber-400/25 bg-black/40 p-3 text-center">
            <p className="text-[10px] uppercase tracking-wider text-amber-200/80">My Lifetime Japa</p>
            <p className="text-xl font-heading font-bold text-white mt-0.5">
              {(stats.totalJapaAllTime || 0).toLocaleString("en-IN")}
            </p>
          </div>
          <div className="rounded-2xl border border-amber-400/25 bg-black/40 p-3 text-center">
            <p className="text-[10px] uppercase tracking-wider text-amber-200/80">Sadhana Streak</p>
            <p className="text-xl font-heading font-bold text-orange-300 mt-0.5">
              🔥 {stats.streakDays}d
            </p>
          </div>
          <div className="rounded-2xl border border-amber-400/25 bg-black/40 p-3 text-center">
            <p className="text-[10px] uppercase tracking-wider text-amber-200/80">Temple Sangha</p>
            <p className="text-xl font-heading font-bold text-emerald-300 mt-0.5">
              🙏 {sanghaTotalCount.toLocaleString("en-IN")}+
            </p>
          </div>
        </div>

        {/* Footer Helper Controls */}
        <div className="w-full flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-amber-100/75">
          <span className="text-[11px]">Tip: Press Space / Enter or tap the central bead while chanting.</span>
          <button
            type="button"
            onClick={() => onStatsChange(resetJapaCount())}
            className="inline-flex items-center gap-1 rounded-full bg-white/10 hover:bg-white/20 px-3 py-1 text-[11px] font-medium text-white cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" /> Reset Current Mala
          </button>
        </div>
      </div>
    </div>
  );
};

export default RadhaKeliStyleMalaModal;
