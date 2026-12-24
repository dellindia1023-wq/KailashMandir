import { motion, AnimatePresence } from "framer-motion";
import type { RefObject } from "react";
import type { AartiThaliVariant } from "@/lib/sriMandirOfferings";
import { SanctumAssetImage } from "@/components/darshan/SanctumAssetImage";

interface OrbitingAartiThaliProps {
  active: boolean;
  variant?: AartiThaliVariant;
  dragConstraintsRef?: RefObject<HTMLDivElement>;
}

interface ThaliStylePreset {
  imgFilter: string;
  rimClass: string;
  jewelAccent?: boolean;
  cupGrad: string;
}

const THALI_STYLE_PRESETS: Record<AartiThaliVariant, ThaliStylePreset> = {
  classic: {
    imgFilter: "brightness-105 contrast-105 drop-shadow-[0_14px_24px_rgba(180,83,9,0.72)]",
    rimClass: "ring-2 ring-amber-300/75 shadow-[0_8px_22px_rgba(245,158,11,0.45)]",
    cupGrad: "from-amber-200 via-amber-500 to-amber-800",
  },
  silver: {
    imgFilter: "grayscale brightness-125 contrast-115 drop-shadow-[0_14px_24px_rgba(226,232,240,0.75)]",
    rimClass: "ring-2 ring-slate-100/90 shadow-[0_8px_24px_rgba(226,232,240,0.5)]",
    cupGrad: "from-slate-100 via-slate-300 to-slate-500",
  },
  gold: {
    imgFilter: "saturate-150 brightness-110 contrast-105 drop-shadow-[0_14px_26px_rgba(250,204,21,0.85)]",
    rimClass: "ring-2 ring-yellow-200 shadow-[0_8px_26px_rgba(250,204,21,0.6)]",
    cupGrad: "from-yellow-100 via-yellow-400 to-amber-600",
  },
  kundan: {
    imgFilter: "sepia-[0.14] saturate-150 brightness-105 drop-shadow-[0_14px_26px_rgba(225,29,72,0.7)]",
    rimClass: "ring-2 ring-rose-300/90 shadow-[0_8px_26px_rgba(244,63,94,0.55)]",
    jewelAccent: true,
    cupGrad: "from-rose-200 via-amber-400 to-rose-700",
  },
};

/**
 * Sri Mandir-style 3/4 Perspective Sacred Aarti Thali supporting all 4 variants
 * (Classic Brass, Silver, Gold-Plated, Royal Kundan).
 * Tilted naturally into the Sanctum with an upright flickering Jyoti flame facing inward toward the deities.
 */
export const OrbitingAartiThali = ({
  active,
  variant = "classic",
  dragConstraintsRef,
}: OrbitingAartiThaliProps) => {
  const preset = THALI_STYLE_PRESETS[variant] || THALI_STYLE_PRESETS.classic;

  return (
    <AnimatePresence>
      {active && (
        <motion.div
          drag
          dragConstraints={dragConstraintsRef}
          dragMomentum={false}
          dragElastic={0.1}
          whileDrag={{ scale: 1.06 }}
          aria-label="Drag or perform clockwise Aarti"
          className="pointer-events-auto touch-none cursor-grab active:cursor-grabbing absolute inset-x-0 bottom-[21%] sm:bottom-[19%] z-30 flex items-center justify-center"
        >
          {/* Clockwise orbital trajectory over deity chest & charan */}
          <motion.div
            initial={{ opacity: 0, scale: 0.72 }}
            animate={{ opacity: 1, scale: 1, rotate: 360 }}
            exit={{ opacity: 0, scale: 0.72 }}
            transition={{
              opacity: { duration: 0.25 },
              scale: { duration: 0.25 },
              rotate: { duration: 5.2, repeat: Infinity, ease: "linear" },
            }}
            className="relative w-[108px] h-[72px] sm:w-[144px] sm:h-[94px]"
          >
            {/* Counter-rotate inner thali so platter & upright Jyoti flame ALWAYS stay upright */}
            <motion.div
              animate={{ rotate: -360 }}
              transition={{ duration: 5.2, repeat: Infinity, ease: "linear" }}
              className="absolute -top-10 left-1/2 -translate-x-1/2 w-28 h-24 sm:w-32 sm:h-28 flex items-center justify-center"
            >
              {/* Soft radiant warmth cast upward onto the deities */}
              <div className="pointer-events-none absolute -top-5 inset-x-2 h-16 rounded-full bg-[radial-gradient(ellipse_at_bottom,rgba(254,240,138,0.82)_0%,rgba(249,115,22,0.34)_56%,transparent_80%)] blur-md" />

              {/* 3/4 Sri Mandir Tilted Carved Platter */}
              <div
                style={{ transform: "perspective(520px) rotateX(50deg)" }}
                className={`relative w-24 h-24 sm:w-28 sm:h-28 rounded-full flex items-center justify-center ${preset.rimClass}`}
              >
                <SanctumAssetImage
                  src="/assets/puja/aarti-thali.png"
                  fallbackKind="thali"
                  alt=""
                  className={`w-full h-full object-contain rounded-full ${preset.imgFilter}`}
                />
                {preset.jewelAccent && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-full border-2 border-dashed border-rose-200/80"
                  />
                )}
              </div>

              {/* Upright Lit Brass/Silver/Gold/Kundan Diya Cup + Tall Living Jyoti Flame */}
              <div className="pointer-events-none absolute top-[22%] left-1/2 -translate-x-1/2 flex flex-col items-center">
                <motion.div
                  animate={{
                    scaleY: [1, 1.24, 0.94, 1.18, 1],
                    scaleX: [1, 0.92, 1.06, 0.95, 1],
                    opacity: [0.9, 1, 0.85, 0.98, 0.9],
                  }}
                  transition={{ duration: 0.58, repeat: Infinity }}
                  style={{ transformOrigin: "bottom center" }}
                  className="flex flex-col items-center"
                >
                  <span className="w-3 h-7 sm:w-3.5 sm:h-8 rounded-full bg-gradient-to-t from-orange-600 via-amber-300 to-yellow-50 shadow-[0_0_16px_rgba(253,224,71,0.98)]" />
                </motion.div>
                <div
                  className={`-mt-1 w-6 h-3 rounded-b-full bg-gradient-to-b ${preset.cupGrad} border border-amber-100/80 shadow-md`}
                />
              </div>
            </motion.div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default OrbitingAartiThali;
