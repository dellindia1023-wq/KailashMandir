import { motion, AnimatePresence } from "framer-motion";
import type { AartiThaliVariant } from "@/lib/sriMandirOfferings";

interface OrbitingAartiThaliProps {
  active: boolean;
  variant?: AartiThaliVariant;
}

const THALI_FILTER_CLASSES: Record<AartiThaliVariant, string> = {
  classic: "brightness-105 contrast-105 drop-shadow-[0_12px_24px_rgba(245,158,11,0.65)]",
  silver: "grayscale brightness-115 contrast-115 drop-shadow-[0_12px_24px_rgba(226,232,240,0.65)]",
  gold: "saturate-150 brightness-110 drop-shadow-[0_12px_26px_rgba(250,204,21,0.75)]",
  kundan: "sepia-[0.18] saturate-150 contrast-110 drop-shadow-[0_12px_26px_rgba(225,29,72,0.6)]",
};

/**
 * Circular 140px-diameter clockwise orbiting Aarti Thali using Framer Motion.
 * Uses photo-realistic brass thali asset counter-rotated so the thali & diya remain upright.
 */
export const OrbitingAartiThali = ({
  active,
  variant = "classic",
}: OrbitingAartiThaliProps) => {
  const filterClass = THALI_FILTER_CLASSES[variant] || THALI_FILTER_CLASSES.classic;

  return (
    <AnimatePresence>
      {active && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center"
        >
          {/* 140px Orbital Track Container */}
          <motion.div
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: 1, scale: 1, rotate: 360 }}
            exit={{ opacity: 0, scale: 0.7 }}
            transition={{
              opacity: { duration: 0.28 },
              scale: { duration: 0.28 },
              rotate: { duration: 4.5, repeat: Infinity, ease: "linear" },
            }}
            className="relative w-[140px] h-[140px]"
          >
            {/* Anchor thali on rim radius = 70px, counter-rotating so flame stays upright */}
            <motion.div
              animate={{ rotate: -360 }}
              transition={{ duration: 4.5, repeat: Infinity, ease: "linear" }}
              className="absolute -top-11 left-1/2 -translate-x-1/2 w-28 h-28 flex items-center justify-center"
            >
              {/* Soft warm divine radiance halo behind thali */}
              <div className="absolute inset-2 rounded-full bg-[radial-gradient(circle,rgba(254,240,138,0.68)_0%,rgba(249,115,22,0.28)_52%,transparent_76%)] blur-md" />

              <img
                src="/assets/puja/aarti-thali.png"
                alt="Sacred Aarti Thali"
                className={`relative w-24 h-24 object-contain select-none ${filterClass}`}
              />

              {/* Subtle flickering flame shimmer over the central diya */}
              <motion.div
                animate={{ scale: [1, 1.24, 0.96, 1.18, 1], opacity: [0.65, 0.95, 0.7, 0.9, 0.65] }}
                transition={{ duration: 0.65, repeat: Infinity }}
                className="absolute w-6 h-8 rounded-full bg-[radial-gradient(circle,rgba(255,251,235,0.95)_0%,rgba(251,146,60,0.65)_48%,transparent_75%)] blur-[2px] -translate-y-0.5 pointer-events-none"
              />
            </motion.div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default OrbitingAartiThali;
