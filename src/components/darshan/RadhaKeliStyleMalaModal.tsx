import { useEffect, useMemo, useRef, useState } from "react";
import { RotateCcw, Share2, Sparkles, Trophy, Volume2, VolumeX, X, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  incrementJapaBead,
  resetJapaCount,
  setPreferredJapaMantra,
  type SadhanaStats,
} from "@/lib/sadhanaStreak";
import { playGhantaBellAudio } from "@/lib/vedicRitualAudio";
import SadhanaLeaderboard from "@/components/darshan/SadhanaLeaderboard";
import {
  getOrCreateSadhanaGuestId,
  getSavedLeaderboardProfile,
  syncLeaderboardScore,
} from "@/lib/sadhanaLeaderboard";
import { useAuth } from "@/contexts/AuthContext";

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

const TOTAL_BEADS = 108;
const BEAD_RING_RADIUS = 136;
const MIN_CHANTS_INTERVAL_MS = 600;

export const RadhaKeliStyleMalaModal = ({
  open,
  onClose,
  stats,
  onStatsChange,
  sanghaTotalCount,
  onMalaCompleted,
  onAshirwadCard,
}: RadhaKeliStyleMalaModalProps) => {
  const { user } = useAuth();
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [pulseKey, setPulseKey] = useState(0);
  const [justCompletedMala, setJustCompletedMala] = useState(false);
  const [activeTab, setActiveTab] = useState<"mala" | "leaderboard">("mala");
  const [promptJoinAfterMala, setPromptJoinAfterMala] = useState(false);
  const [rateLimitHint, setRateLimitHint] = useState(false);
  const lastTapMsRef = useRef<number>(0);

  const celebrationCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const activeMantra = useMemo(
    () =>
      SHIVA_JAPA_MANTRAS.find((m) => m.id === stats.selectedMantraId) ||
      SHIVA_JAPA_MANTRAS[0],
    [stats.selectedMantraId]
  );

  // Celebratory Golden Petal Shower on completing 108 chants
  useEffect(() => {
    if (!open || !justCompletedMala) return;
    const canvas = celebrationCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.max(1, rect.width * dpr);
    canvas.height = Math.max(1, rect.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const w = rect.width || 360;
    const h = rect.height || 520;
    const petals = Array.from({ length: 65 }).map(() => ({
      x: Math.random() * w,
      y: -Math.random() * h * 0.4,
      vx: (Math.random() - 0.5) * 1.4,
      vy: 1.8 + Math.random() * 2.4,
      r: 4 + Math.random() * 5,
      a: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.08,
      gold: Math.random() < 0.65,
    }));

    let rafId = 0;
    const start = performance.now();
    const tick = (now: number) => {
      if (now - start > 4500) {
        ctx.clearRect(0, 0, w, h);
        return;
      }
      ctx.clearRect(0, 0, w, h);
      for (const p of petals) {
        p.x += p.vx + Math.sin(now * 0.004 + p.r) * 0.6;
        p.y += p.vy;
        p.a += p.spin;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.a);
        ctx.fillStyle = p.gold ? "#fbbf24" : "#f97316";
        ctx.beginPath();
        ctx.ellipse(0, 0, p.r, p.r * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [justCompletedMala, open]);

  const handleBeadTap = () => {
    const now = performance.now();
    if (now - lastTapMsRef.current < MIN_CHANTS_INTERVAL_MS) {
      setRateLimitHint(true);
      window.setTimeout(() => setRateLimitHint(false), 1200);
      return;
    }
    lastTapMsRef.current = now;
    setRateLimitHint(false);

    setPulseKey((k) => k + 1);
    setJustCompletedMala(false);
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(25);
    }
    if (soundEnabled) {
      playSoftRudrakshaBeadSound();
    }
    const { stats: updated, malaCompleted } = incrementJapaBead();
    onStatsChange(updated);

    const savedProfile = getSavedLeaderboardProfile();
    if (savedProfile && (malaCompleted || updated.japaCount % 27 === 0)) {
      void syncLeaderboardScore({
        guestId: getOrCreateSadhanaGuestId(),
        userId: user?.id || null,
        name: savedProfile.name,
        city: savedProfile.city,
        state: savedProfile.state,
        country: savedProfile.country,
        malasCompleted: updated.completedJapaMalas,
        totalChants: updated.totalJapaAllTime || 0,
        streakDays: updated.streakDays,
      });
    }

    if (malaCompleted) {
      setJustCompletedMala(true);
      if (!savedProfile) {
        setPromptJoinAfterMala(true);
      }
      if (soundEnabled) playGhantaBellAudio(3200);
      if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
        navigator.vibrate([80, 40, 80]);
      }
      onMalaCompleted?.(activeMantra.hindi);
    }
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (activeTab === "mala" && (e.code === "Space" || e.code === "Enter")) {
        e.preventDefault();
        handleBeadTap();
      } else if (e.code === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, activeTab, soundEnabled, stats.selectedMantraId]);

  if (!open) return null;

  const malaRotationDeg = -(stats.japaCount * (360 / TOTAL_BEADS));
  const activeBeadIndex = stats.japaCount % TOTAL_BEADS;
  const progressFraction = stats.japaCount / TOTAL_BEADS;
  const outerCircumference = 2 * Math.PI * 149;
  const outerOffset = outerCircumference * (1 - progressFraction);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Sacred Naam & 108 Rudraksha Mala Japa Sanctuary"
      className="fixed inset-0 z-50 flex flex-col bg-gradient-to-b from-[#1e060b] via-[#350d12] to-[#130407] text-white overflow-y-auto"
    >
      <canvas
        ref={celebrationCanvasRef}
        className="pointer-events-none fixed inset-0 z-50 w-full h-full"
      />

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
            onClick={() => setActiveTab((t) => (t === "mala" ? "leaderboard" : "mala"))}
            className={`rounded-full px-3 py-1.5 text-xs font-bold border flex items-center gap-1 cursor-pointer transition-colors ${
              activeTab === "leaderboard"
                ? "bg-amber-400 text-slate-950 border-amber-200"
                : "bg-white/10 hover:bg-white/20 text-amber-100 border-white/20"
            }`}
          >
            <Trophy className="h-3.5 w-3.5" />
            {activeTab === "leaderboard" ? "Back to Mala" : "Top Sadhaks"}
          </button>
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
        {activeTab === "leaderboard" || promptJoinAfterMala ? (
          <div className="w-full space-y-3">
            {promptJoinAfterMala && activeTab === "mala" && (
              <div className="rounded-2xl border border-amber-300/50 bg-amber-950/75 px-4 py-2 text-xs text-amber-100 flex items-center justify-between">
                <span>🎉 First 108 Mala complete! Enter your Shubh Naam to join Top Sadhaks:</span>
                <button
                  type="button"
                  onClick={() => setPromptJoinAfterMala(false)}
                  className="underline text-white/80"
                >
                  Continue Japa
                </button>
              </div>
            )}
            <SadhanaLeaderboard
              stats={stats}
              externalJoinPrompt={promptJoinAfterMala}
              onDismissJoinPrompt={() => setPromptJoinAfterMala(false)}
            />
          </div>
        ) : (
          <>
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

            {/* Mathematically Accurate 108-Bead Circular Rudraksha SVG Mala + Tap Medallion */}
            <div className="relative w-[320px] h-[320px] sm:w-[344px] sm:h-[344px] flex items-center justify-center select-none my-1">
              <svg
                viewBox="0 0 320 320"
                className="absolute inset-0 w-full h-full pointer-events-none"
              >
                <defs>
                  <linearGradient id="mala-gold-grad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#fef08a" />
                    <stop offset="50%" stopColor="#f59e0b" />
                    <stop offset="100%" stopColor="#f97316" />
                  </linearGradient>
                  {/* Deep Serene Natural Himalayan Rudraksha Wood Radial Gradients */}
                  <radialGradient id="rudraksha-bead" cx="35%" cy="30%" r="72%">
                    <stop offset="0%" stopColor="#854822" />
                    <stop offset="48%" stopColor="#52260d" />
                    <stop offset="88%" stopColor="#2e1305" />
                    <stop offset="100%" stopColor="#1b0a02" />
                  </radialGradient>
                  <radialGradient id="rudraksha-sumeru" cx="35%" cy="30%" r="72%">
                    <stop offset="0%" stopColor="#fcd34d" />
                    <stop offset="45%" stopColor="#b45309" />
                    <stop offset="90%" stopColor="#5c2107" />
                    <stop offset="100%" stopColor="#2e1003" />
                  </radialGradient>
                  <radialGradient id="rudraksha-active" cx="35%" cy="30%" r="72%">
                    <stop offset="0%" stopColor="#fef3c7" />
                    <stop offset="45%" stopColor="#d97706" />
                    <stop offset="85%" stopColor="#7c2d12" />
                    <stop offset="100%" stopColor="#451a03" />
                  </radialGradient>
                </defs>

                {/* Outer Progress Ring (0..108) */}
                <g transform="rotate(-90 160 160)">
                  <circle
                    cx="160"
                    cy="160"
                    r="149"
                    fill="none"
                    stroke="rgba(251, 191, 36, 0.14)"
                    strokeWidth="3.5"
                  />
                  <circle
                    cx="160"
                    cy="160"
                    r="149"
                    fill="none"
                    stroke="url(#mala-gold-grad)"
                    strokeWidth="4.5"
                    strokeLinecap="round"
                    strokeDasharray={outerCircumference}
                    strokeDashoffset={outerOffset}
                    className="transition-[stroke-dashoffset] duration-150"
                  />
                </g>

                {/* Sacred Silk Thread Connecting All 108 Beads */}
                <circle
                  cx="160"
                  cy="160"
                  r={BEAD_RING_RADIUS}
                  fill="none"
                  stroke="rgba(217, 119, 6, 0.55)"
                  strokeWidth="1.2"
                />

                {/* Smoothly Rotating Ring of All 108 Rudraksha Beads (3.33deg per tap) */}
                <g
                  style={{
                    transform: `rotate(${malaRotationDeg}deg)`,
                    transformOrigin: "160px 160px",
                    transition: "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)",
                  }}
                >
                  {Array.from({ length: TOTAL_BEADS }).map((_, i) => {
                    const angleRad = ((i * 360) / TOTAL_BEADS - 90) * (Math.PI / 180);
                    const cx = 160 + Math.cos(angleRad) * BEAD_RING_RADIUS;
                    const cy = 160 + Math.sin(angleRad) * BEAD_RING_RADIUS;
                    const isQuarter = i > 0 && i % 27 === 0;
                    const isActive = i === activeBeadIndex;
                    const isPassed = i < stats.japaCount;

                    return (
                      <g key={`rb-${i}`}>
                        {isActive && (
                          <circle
                            cx={cx}
                            cy={cy}
                            r="6.8"
                            fill="rgba(217, 119, 6, 0.35)"
                          />
                        )}
                        <circle
                          cx={cx}
                          cy={cy}
                          r={isActive ? 4.4 : isQuarter ? 4.0 : 3.3}
                          fill={
                            isActive
                              ? "url(#rudraksha-active)"
                              : isQuarter
                              ? "url(#rudraksha-sumeru)"
                              : "url(#rudraksha-bead)"
                          }
                          stroke={
                            isActive
                              ? "#fde68a"
                              : isQuarter
                              ? "#f59e0b"
                              : isPassed
                              ? "rgba(217,119,6,0.75)"
                              : "rgba(180,83,9,0.45)"
                          }
                          strokeWidth={isActive ? 1.0 : 0.45}
                          opacity={isActive || isPassed ? 1 : 0.88}
                        />
                      </g>
                    );
                  })}
                </g>

                {/* Distinct Larger Sumeru Head Bead Fixed at Top Crown */}
                <g>
                  <circle cx="160" cy={160 - BEAD_RING_RADIUS} r="10.5" fill="rgba(251,191,36,0.3)" />
                  <circle
                    cx="160"
                    cy={160 - BEAD_RING_RADIUS}
                    r="7.5"
                    fill="url(#rudraksha-sumeru)"
                    stroke="#fef08a"
                    strokeWidth="1.6"
                  />
                  <line
                    x1="160"
                    y1={160 - BEAD_RING_RADIUS - 11}
                    x2="160"
                    y2={160 - BEAD_RING_RADIUS - 6}
                    stroke="#f59e0b"
                    strokeWidth="2"
                  />
                </g>
              </svg>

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

            {rateLimitHint && (
              <p className="text-[11px] text-amber-300 bg-black/55 px-3 py-1 rounded-full">
                🙏 Chant peacefully (minimum 0.6s per bead)
              </p>
            )}

            {/* 4 Dynamic Stats Tiles */}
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
              <div
                onClick={() => setActiveTab("leaderboard")}
                className="cursor-pointer rounded-2xl border border-amber-400/25 bg-black/40 hover:bg-amber-950/60 p-3 text-center transition-colors"
              >
                <p className="text-[10px] uppercase tracking-wider text-amber-200/80">Temple Sangha</p>
                <p className="text-xl font-heading font-bold text-emerald-300 mt-0.5">
                  🙏 {sanghaTotalCount.toLocaleString("en-IN")}+
                </p>
              </div>
            </div>

            {/* Footer Helper Controls */}
            <div className="w-full flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-amber-100/75">
              <span className="text-[11px]">Tip: 108 beads rotate smoothly per chant · Space / Enter supported.</span>
              <button
                type="button"
                onClick={() => onStatsChange(resetJapaCount())}
                className="inline-flex items-center gap-1 rounded-full bg-white/10 hover:bg-white/20 px-3 py-1 text-[11px] font-medium text-white cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" /> Reset Current Mala
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default RadhaKeliStyleMalaModal;
