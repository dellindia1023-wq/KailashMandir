import { useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Droplets,
  Milk,
  Leaf,
  Flame,
  Lock,
  CheckCircle2,
  Sparkles,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { VirtualSevaType } from "@/lib/sevaPlatform";
import type { TempleDeity } from "@/lib/sanctumDeities";
import SanctumRitualCanvas, {
  type ActiveRitualEffect,
} from "@/components/darshan/SanctumRitualCanvas";

interface TwinShivlingAbhishekModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  deity?: TempleDeity | null;
  onStepComplete?: (sevaType: VirtualSevaType) => Promise<void>;
  onAllStepsComplete?: () => Promise<void>;
}

interface AbhishekStepConfig {
  id: number;
  effect: ActiveRitualEffect;
  sevaType: VirtualSevaType;
  label: string;
  hindiTitle: string;
  sanskrit: string;
  meaning: string;
  icon: typeof Droplets;
}

const ABHISHEK_STEPS: AbhishekStepConfig[] = [
  {
    id: 1,
    effect: "jal",
    sevaType: "jal_abhishek",
    label: "1. Ganga Jal",
    hindiTitle: "गंगा जल अभिषेक",
    sanskrit: "ॐ नमः शिवाय। गङ्गाधराय शिवशङ्कराय नमः॥",
    meaning:
      "Pouring sacred Ganga Jal over the Sanctum Shivlings for purity, calm, and divine grace.",
    icon: Droplets,
  },
  {
    id: 2,
    effect: "doodh",
    sevaType: "doodh_abhishek",
    label: "2. Panchamrit",
    hindiTitle: "पञ्चामृत / दुग्ध अभिषेक",
    sanskrit:
      "पञ्चामृतं मयाऽनीतं पयो दधि घृतं मधु। शर्करा च समायुक्तं स्नानार्थं प्रतिगृह्यताम्॥",
    meaning:
      "Nourishing Panchamrit & cow milk streams symbolizing abundance, strength, and devotion.",
    icon: Milk,
  },
  {
    id: 3,
    effect: "bhasma_belpatra",
    sevaType: "bhasma",
    label: "3. Bilvapatra",
    hindiTitle: "त्रिदल बेलपत्र एवं भस्म अर्पण",
    sanskrit:
      "त्रिदलं त्रिगुणाकारं त्रिनेत्रं च त्रियायुधम्। त्रिजन्मपापसंहारं एकबिल्वं शिवार्पणम्॥",
    meaning:
      "Showering three-leafed Bilva leaves & sacred Vibhuti dust gently upon Baba Kailash Mahadev.",
    icon: Leaf,
  },
  {
    id: 4,
    effect: "deep_pushp",
    sevaType: "pushp",
    label: "4. Pushp & Deep",
    hindiTitle: "पुष्प वर्षा एवं अखण्ड दीपदान",
    sanskrit:
      "दीपं ज्योतिः परब्रह्म दीपं ज्योतिर्जनार्दनः। दीपो हरतु मे पापं सन्ध्यादीप नमोऽस्तु ते॥",
    meaning:
      "Concluding with Pushpa Varsha and lighting an Akhand Brass Diya before the sanctum.",
    icon: Flame,
  },
];

export const TwinShivlingAbhishekModal = ({
  open,
  onOpenChange,
  deity,
  onStepComplete,
  onAllStepsComplete,
}: TwinShivlingAbhishekModalProps) => {
  const [unlockedStep, setUnlockedStep] = useState(1);
  const [activeStep, setActiveStep] = useState(1);
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);
  const [activeEffect, setActiveEffect] = useState<ActiveRitualEffect>(null);
  const [diyaLit, setDiyaLit] = useState(false);
  const [allDoneBanner, setAllDoneBanner] = useState(false);
  const [stageRatio, setStageRatio] = useState(1024 / 980);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const photoUrl =
    deity?.abhishek_image_url ||
    deity?.shringar_image_url ||
    "/images/sanctum/twin-shivling-abhishek.jpg";

  const targets = {
    leftX: deity?.left_target_x ?? 0.275,
    leftY: deity?.left_target_y ?? 0.305,
    rightX: deity?.right_target_x ?? 0.685,
    rightY: deity?.right_target_y ?? 0.335,
  };
  const singleStream = deity?.shrine_mode === "single_abhishek";

  const currentConfig =
    ABHISHEK_STEPS.find((s) => s.id === activeStep) || ABHISHEK_STEPS[0];

  const handleRunStep = (step: AbhishekStepConfig) => {
    if (step.id > unlockedStep || activeEffect) return;

    setActiveStep(step.id);
    setActiveEffect(step.effect);
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(40);
    }

    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(async () => {
      setActiveEffect(null);
      if (step.effect === "deep_pushp") setDiyaLit(true);

      const nextCompleted = completedSteps.includes(step.id)
        ? completedSteps
        : [...completedSteps, step.id];
      setCompletedSteps(nextCompleted);

      if (step.id < 4 && unlockedStep <= step.id) {
        setUnlockedStep(step.id + 1);
        setActiveStep(step.id + 1);
      }

      if (onStepComplete) {
        await onStepComplete(step.sevaType);
      }

      if (step.id === 4) {
        setAllDoneBanner(true);
        if (onAllStepsComplete) {
          await onAllStepsComplete();
        }
        toast.success("🙏 संकल्प एवं अभिषेक पूर्ण हुआ — हर हर महादेव", {
          description: "Your guided Abhishek ritual has been saved to My Bhakti History.",
          duration: 3800,
        });
      }
    }, 3600);
  };

  const resetRitual = () => {
    setUnlockedStep(1);
    setActiveStep(1);
    setCompletedSteps([]);
    setActiveEffect(null);
    setDiyaLit(false);
    setAllDoneBanner(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl w-[96vw] max-h-[94dvh] p-0 overflow-hidden bg-gradient-to-b from-[#1a060d] via-[#270913] to-[#0f0307] text-white border-2 border-gold/50 rounded-3xl flex flex-col">
        <DialogTitle className="sr-only">Sanctum Virtual Abhishek Ritual</DialogTitle>
        <DialogDescription className="sr-only">
          Interactive 4-step Sacred Jal, Panchamrit, Bilvapatra, and Deep Abhishek inside Kailash Mahadev Sanctum.
        </DialogDescription>

        {/* Top Garbhagriha Arch Bar */}
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-gold/25 bg-black/35">
          <div>
            <Badge className="bg-amber-500/20 text-amber-200 border border-amber-400/40 text-xs">
              {deity?.icon_emoji || "🔱"} {deity?.name || "Baba Kailash Mahadev"} · Abhishek Vidhi
            </Badge>
            <p className="text-[11px] text-white/75 mt-0.5">
              Step {completedSteps.length}/4 Completed · Background Mantra Continues
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Close Abhishek Ritual"
            className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 flex items-center justify-center text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto flex-1 flex flex-col justify-between p-3 sm:p-5 space-y-3">
          {/* Dynamic Auto-Fitted Sanctum Photo Stage */}
          <div
            style={{ aspectRatio: `${stageRatio}` }}
            className="relative w-full max-w-[520px] max-h-[50dvh] mx-auto rounded-2xl overflow-hidden border-2 border-gold/45 shadow-[0_0_40px_rgba(245,158,11,0.22)] bg-black"
          >
            <img
              src={photoUrl}
              alt={`${deity?.name || "Twin Shivlings"} inside Sanctum`}
              className="w-full h-full object-contain bg-black"
              onLoad={(e) => {
                const { naturalWidth, naturalHeight } = e.currentTarget;
                if (naturalWidth > 0 && naturalHeight > 0) {
                  const raw = naturalWidth / naturalHeight;
                  setStageRatio(Math.min(1.65, Math.max(0.65, raw)));
                }
              }}
            />
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_60%,rgba(15,3,7,0.6)_100%)]" />

            <SanctumRitualCanvas
              activeEffect={activeEffect}
              aartiActive={false}
              diyaLit={diyaLit}
              singleStream={singleStream}
              targets={targets}
            />

            {diyaLit && (
              <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 z-30 rounded-full bg-black/70 border border-gold/50 px-3.5 py-1 backdrop-blur-md flex items-center gap-1.5 shadow-xl">
                <span className="text-lg animate-seva-flame">🪔</span>
                <span className="text-[11px] font-semibold text-amber-200 whitespace-nowrap">
                  Akhand Jyoti Lit
                </span>
              </div>
            )}
          </div>

          {allDoneBanner && (
            <div className="rounded-xl border border-emerald-400/50 bg-emerald-500/20 px-3.5 py-2 flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-emerald-100 flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-amber-300 shrink-0" />
                संकल्प एवं अभिषेक पूर्ण हुआ — हर हर महादेव
              </span>
              <Button
                size="sm"
                variant="ghost"
                onClick={resetRitual}
                className="h-7 px-2 text-xs text-white hover:bg-white/15"
              >
                Repeat
              </Button>
            </div>
          )}

          {/* Sanskrit Mantra Card */}
          <div className="rounded-2xl border border-gold/30 bg-black/50 p-3 text-center space-y-1">
            <p className="text-[11px] font-semibold text-amber-300 uppercase tracking-wider">
              {currentConfig.hindiTitle}
            </p>
            <p className="font-heading text-sm sm:text-base font-bold text-white leading-snug">
              {deity?.mantra_text && activeStep === 1 ? deity.mantra_text : currentConfig.sanskrit}
            </p>
            <p className="text-[11px] text-white/75 leading-snug">{currentConfig.meaning}</p>
          </div>

          {/* 4-Step Unlock Carousel */}
          <div className="grid grid-cols-4 gap-2">
            {ABHISHEK_STEPS.map((step) => {
              const isUnlocked = step.id <= unlockedStep;
              const isDone = completedSteps.includes(step.id);
              const isActiveNow = activeEffect !== null && activeEffect === step.effect;
              const Icon = step.icon;

              return (
                <button
                  key={step.id}
                  type="button"
                  disabled={!isUnlocked || Boolean(activeEffect)}
                  onClick={() => handleRunStep(step)}
                  className={`min-h-[60px] rounded-2xl border p-2 flex flex-col items-center justify-center gap-1 text-center transition-all ${
                    isActiveNow
                      ? "border-amber-300 bg-amber-500 text-slate-950 scale-105 shadow-lg shadow-amber-500/40"
                      : isDone
                        ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-100"
                        : isUnlocked
                          ? "border-gold/60 bg-white/15 hover:bg-white/25 text-white"
                          : "border-white/15 bg-black/40 text-white/40 cursor-not-allowed"
                  }`}
                >
                  {isDone ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-300" />
                  ) : !isUnlocked ? (
                    <Lock className="h-4 w-4" />
                  ) : (
                    <Icon className="h-4 w-4 text-amber-300" />
                  )}
                  <span className="text-[10px] font-semibold leading-tight line-clamp-2">
                    {step.label}
                  </span>
                </button>
              );
            })}
          </div>

          <Button
            type="button"
            disabled={Boolean(activeEffect)}
            onClick={() => handleRunStep(currentConfig)}
            className="w-full min-h-[48px] rounded-2xl bg-gradient-saffron hover:opacity-95 text-white font-bold text-sm shadow-lg"
          >
            {activeEffect
              ? `Pouring ${currentConfig.hindiTitle}...`
              : completedSteps.includes(currentConfig.id) && activeStep < 4
                ? `Next Step: ${ABHISHEK_STEPS[activeStep].label}`
                : `Perform ${currentConfig.hindiTitle} Now`}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default TwinShivlingAbhishekModal;
