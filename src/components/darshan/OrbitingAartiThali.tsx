import { motion, AnimatePresence } from "framer-motion";
import type { RefObject } from "react";
import type { AartiThaliVariant } from "@/lib/sriMandirOfferings";
import { SanctumAssetImage } from "@/components/darshan/SanctumAssetImage";

interface OrbitingAartiThaliProps {
  active: boolean;
  variant?: AartiThaliVariant;
  dragConstraintsRef?: RefObject<HTMLDivElement>;
}

const THALI_FILTER_CLASSES: Record<AartiThaliVariant, string> = {
  classic: "brightness-105 contrast-105 drop-shadow-[0_12px_24px_rgba(245,158,11,0.75)]",
  silver: "grayscale brightness-115 contrast-115 drop-shadow-[0_12px_24px_rgba(226,232,240,0.75)]",
  gold: "saturate-150 brightness-110 drop-shadow-[0_12px_26px_rgba(250,204,21,0.85)]",
  kundan: "sepia-[0.18] saturate-150 contrast-110 drop-shadow-[0_12px_26px_rgba(225,29,72,0.7)]",
};

/**
 * Circular clockwise orbiting Aarti Thali centered directly over the Sanctum Vigraha.
 * Interactive: devotees can also grab/drag the thali freely during Aarti.
 */
export const OrbitingAartiThali = ({
  active,
  variant = "classic",
  dragConstraintsRef,
}: OrbitingAartiThaliProps) => {
  const filterClass = THALI_FILTER_CLASSES[variant] || THALI_FILTER_CLASSES.classic;

  return (
    <AnimatePresence>
      {active && (
        <motion.div
          drag
          dragConstraints={dragConstraintsRef}
          dragMomentum={false}
          dragElastic={0.1}
          whileDrag={{ scale: 1.08 }}
          aria-label="Drag or perform clockwise Aarti"
          className="pointer-events-auto touch-none cursor-grab active:cursor-grabbing absolute inset-x-0 top-[46%] -translate-y-1/2 z-30 flex items-center justify-center"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: 1, scale: 1, rotate: 360 }}
            exit={{ opacity: 0, scale: 0.7 }}
            transition={{
              opacity: { duration: 0.28 },
              scale: { duration: 0.28 },
              rotate: { duration: 4.5, repeat: Infinity, ease: "linear" },
            }}
            className="relative w-[132px] h-[132px] sm:w-[170px] sm:h-[170px]"
          >
            <motion.div
              animate={{ rotate: -360 }}
              transition={{ duration: 4.5, repeat: Infinity, ease: "linear" }}
              className="absolute -top-9 left-1/2 -translate-x-1/2 w-24 h-24 sm:w-28 sm:h-28 flex items-center justify-center"
            >
              {/* Soft warm Aarti glow projected inward toward the Deities */}
              <div className="pointer-events-none absolute -top-5 inset-x-1 h-16 rounded-full bg-[radial-gradient(ellipse_at_bottom,rgba(254,240,138,0.78)_0%,rgba(249,115,22,0.34)_56%,transparent_80%)] blur-md" />

              {/* Tilted in 3D perspective so platter offers inward toward Bhagwan instead of flat to camera */}
              <div
                style={{ transform: "perspective(440px) rotateX(46deg) rotate(180deg)" }}
                className="relative w-20 h-20 sm:w-24 sm:h-24 flex items-center justify-center"
              >
                <SanctumAssetImage
                  src="/assets/puja/aarti-thali.png"
                  fallbackKind="thali"
                  alt=""
                  className={`relative w-full h-full object-contain ${filterClass}`}
                />
              </div>

              {/* Upright Inward-Facing Sacred Jyoti Flame Rising Toward the Deities */}
              <motion.div
                animate={{
                  scaleY: [1, 1.28, 0.94, 1.2, 1],
                  scaleX: [1, 0.92, 1.06, 0.95, 1],
                  opacity: [0.85, 1, 0.82, 0.98, 0.85],
                }}
                transition={{ duration: 0.6, repeat: Infinity }}
                style={{ transformOrigin: "bottom center" }}
                className="pointer-events-none absolute -top-1 flex flex-col items-center"
              >
                <span className="w-3.5 h-7 sm:w-4 sm:h-8 rounded-full bg-gradient-to-t from-orange-500 via-amber-300 to-yellow-50 shadow-[0_0_16px_rgba(253,224,71,0.95)] blur-[0.5px]" />
              </motion.div>
            </motion.div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default OrbitingAartiThali;
