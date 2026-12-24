import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Volume2, VolumeX } from "lucide-react";
import SanctumAssetImage from "@/components/darshan/SanctumAssetImage";

interface TempleSanctumChromeProps {
  leftBellSwingKey: number;
  rightBellSwingKey: number;
  onRingLeftBell: () => void;
  onRingRightBell: () => void;
  muted: boolean;
  onToggleMute: () => void;
}

const ARCH_FESTOON_LEFT = [
  { xPct: 3.5, yPx: 64, scale: 1.0, leafAngle: 28 },
  { xPct: 8.5, yPx: 54, scale: 0.94, leafAngle: 20 },
  { xPct: 14, yPx: 44, scale: 0.9, leafAngle: 15 },
  { xPct: 20, yPx: 36, scale: 0.86, leafAngle: 12 },
  { xPct: 26, yPx: 30, scale: 0.82, leafAngle: 8 },
  { xPct: 32.5, yPx: 26, scale: 0.78, leafAngle: 4 },
  { xPct: 39, yPx: 24, scale: 0.75, leafAngle: 2 },
];

const ARCH_FESTOON_RIGHT = [
  { xPct: 96.5, yPx: 64, scale: 1.0, leafAngle: -28 },
  { xPct: 91.5, yPx: 54, scale: 0.94, leafAngle: -20 },
  { xPct: 86, yPx: 44, scale: 0.9, leafAngle: -15 },
  { xPct: 80, yPx: 36, scale: 0.86, leafAngle: -12 },
  { xPct: 74, yPx: 30, scale: 0.82, leafAngle: -8 },
  { xPct: 67.5, yPx: 26, scale: 0.78, leafAngle: -4 },
  { xPct: 61, yPx: 24, scale: 0.75, leafAngle: -2 },
];

const PILLAR_DROP_COUNT = 8;

const MangoLeafPair = ({ angle = 0 }: { angle?: number }) => (
  <svg
    viewBox="0 0 36 22"
    aria-hidden="true"
    style={{ transform: `rotate(${angle}deg)` }}
    className="w-7 h-4 drop-shadow-[0_2px_4px_rgba(0,0,0,0.55)] pointer-events-none"
  >
    <defs>
      <linearGradient id="kmLeafG" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#4ade80" />
        <stop offset="55%" stopColor="#15803d" />
        <stop offset="100%" stopColor="#052e16" />
      </linearGradient>
    </defs>
    <path d="M18 1 C11 6, 4 12, 2 20 C9 18, 14 12, 18 1 Z" fill="url(#kmLeafG)" />
    <path d="M18 1 C25 6, 32 12, 34 20 C27 18, 22 12, 18 1 Z" fill="url(#kmLeafG)" />
  </svg>
);

const BrassHangingBell = ({
  side,
  swingKey,
  onClick,
}: {
  side: "left" | "right";
  swingKey: number;
  onClick: () => void;
}) => {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      aria-label={side === "left" ? "Ring Left Temple Bell" : "Ring Right Temple Bell"}
      className="group pointer-events-auto relative flex flex-col items-center focus:outline-none cursor-pointer select-none"
    >
      {/* Brass Chain */}
      <div className="w-[3px] h-5 sm:h-7 bg-gradient-to-b from-amber-200 via-amber-500 to-amber-700 rounded-full shadow-sm" />
      <motion.div
        key={swingKey}
        initial={{ rotate: 0 }}
        animate={
          swingKey > 0
            ? {
                rotate: [0, -20, 18, -13, 9, -4, 0],
                transition: { duration: 1.5, ease: "easeInOut" },
              }
            : { rotate: 0 }
        }
        style={{ transformOrigin: "top center" }}
        className="-mt-1 flex flex-col items-center"
      >
        <div className="relative w-10 h-11 sm:w-12 sm:h-12 flex items-center justify-center">
          <SanctumAssetImage
            src="/assets/puja/brass-bell-icon.png"
            fallbackKind="bell"
            alt="Brass Temple Bell"
            className="w-full h-full object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.75)] group-hover:scale-110 transition-transform"
          />
          {swingKey > 0 && (
            <span className="pointer-events-none absolute -bottom-1 w-6 h-1.5 rounded-full bg-amber-300/65 blur-sm animate-ping" />
          )}
        </div>
      </motion.div>
    </button>
  );
};

const VerticalToranPillarStrand = ({ side }: { side: "left" | "right" }) => {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute top-[62px] sm:top-[82px] ${
        side === "left" ? "left-0.5 sm:left-1.5" : "right-0.5 sm:right-1.5"
      } z-20 flex flex-col items-center`}
    >
      {Array.from({ length: PILLAR_DROP_COUNT }).map((_, i) => (
        <div
          key={i}
          style={{ opacity: Math.max(0.45, 1 - i * 0.08) }}
          className="relative flex flex-col items-center -my-1.5"
        >
          {i % 2 === 0 && (
            <div className="-mb-1.5 z-0 opacity-90">
              <MangoLeafPair angle={side === "left" ? 28 : -28} />
            </div>
          )}
          <div className="relative w-5 h-5 sm:w-6 sm:h-6 rounded-full flex items-center justify-center z-10">
            <img
              src="/assets/puja/marigold-flower.png"
              alt=""
              loading="eager"
              className="w-full h-full object-contain rounded-full drop-shadow-[0_3px_5px_rgba(0,0,0,0.65)]"
            />
          </div>
        </div>
      ))}
    </div>
  );
};

/**
 * Full-Width Sri Mandir Carved Golden Chhatra / Mehrab Pavilion + Natural Marigold & Mango-Leaf Toran
 * + Swinging Brass Bells + Collapsible Side Audio Controls.
 * Spans 100% seamlessly across both mobile (360px+) and desktop (1440px+) screens.
 */
export const TempleSanctumChrome = ({
  leftBellSwingKey,
  rightBellSwingKey,
  onRingLeftBell,
  onRingRightBell,
  muted,
  onToggleMute,
}: TempleSanctumChromeProps) => {
  const [soundDrawerOpen, setSoundDrawerOpen] = useState(false);

  return (
    <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden select-none">
      {/* 1. Full-Width Top Carved Golden Chhatra / Mehrab Arch Spanning 100% Edge-to-Edge */}
      <div className="pointer-events-none absolute top-0 inset-x-0 w-full z-20">
        <svg
          viewBox="0 0 1200 124"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="w-full h-[64px] sm:h-[88px] md:h-[96px] drop-shadow-[0_10px_18px_rgba(0,0,0,0.72)]"
        >
          <defs>
            <linearGradient id="kmChhatraGoldFull" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fff7d6" />
              <stop offset="22%" stopColor="#f6c453" />
              <stop offset="50%" stopColor="#fde68a" />
              <stop offset="78%" stopColor="#d97706" />
              <stop offset="100%" stopColor="#78350f" />
            </linearGradient>
            <linearGradient id="kmChhatraRimFull" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fffbeb" />
              <stop offset="45%" stopColor="#d97706" />
              <stop offset="100%" stopColor="#451a03" />
            </linearGradient>
            <linearGradient id="kmChhatraShadowRim" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="rgba(69,26,3,0.9)" />
              <stop offset="100%" stopColor="rgba(180,83,9,0.25)" />
            </linearGradient>
          </defs>

          {/* Outer Full-Width Carved Temple Arch Crown */}
          <path
            d="M0 0 H1200 V92 C1130 68, 1040 72, 960 54 C885 37, 795 36, 710 24 C655 16, 622 28, 600 42 C578 28, 545 16, 490 24 C405 36, 315 37, 240 54 C160 72, 70 68, 0 92 Z"
            fill="url(#kmChhatraGoldFull)"
            stroke="#fffbeb"
            strokeOpacity="0.65"
            strokeWidth="1.5"
          />

          {/* Recessed Dark Temple Interior Relief Frieze */}
          <path
            d="M0 10 H1200 V76 C1130 56, 1040 60, 960 44 C885 28, 795 27, 710 17 C655 11, 624 21, 600 33 C576 21, 545 11, 490 17 C405 27, 315 28, 240 44 C160 60, 70 56, 0 76 Z"
            fill="url(#kmChhatraRimFull)"
            opacity="0.34"
          />

          {/* Scalloped Lower Filigree Border Ribbon Across Full Width */}
          <path
            d="M0 88 C75 64, 165 68, 240 50 C315 34, 405 33, 490 22 C545 14, 578 25, 600 38 C622 25, 655 14, 710 22 C795 33, 885 34, 960 50 C1035 68, 1125 64, 1200 88"
            fill="none"
            stroke="#78350f"
            strokeWidth="3.2"
            opacity="0.88"
          />
          <path
            d="M0 84 C75 60, 165 64, 240 46 C315 30, 405 29, 490 19 C545 11, 578 22, 600 34 C622 22, 655 11, 710 19 C795 29, 885 30, 960 46 C1035 64, 1125 60, 1200 84"
            fill="none"
            stroke="#fef3c7"
            strokeWidth="1.6"
            strokeDasharray="6 6"
            opacity="0.8"
          />

          {/* Top Medallion Stud Strip */}
          {Array.from({ length: 24 }).map((_, idx) => {
            const cx = 25 + idx * 50;
            return (
              <circle
                key={idx}
                cx={cx}
                cy="9"
                r="3.2"
                fill="#fffbeb"
                stroke="#92400e"
                strokeWidth="1.1"
                opacity="0.88"
              />
            );
          })}

          {/* Central Carved Lotus Emblem */}
          <g transform="translate(600, 22)">
            <ellipse cx="0" cy="4" rx="34" ry="18" fill="#92400e" opacity="0.28" />
            <ellipse cx="0" cy="2" rx="22" ry="12" fill="url(#kmChhatraGoldFull)" stroke="#fffbeb" strokeWidth="1.2" />
            <path d="M0 -11 C5 -4, 7 3, 0 9 C-7 3, -5 -4, 0 -11 Z" fill="#fffbeb" opacity="0.95" />
            <path d="M-14 -4 C-6 -4, -3 2, -2 7 C-9 6, -13 1, -14 -4 Z" fill="#fde68a" opacity="0.9" />
            <path d="M14 -4 C6 -4, 3 2, 2 7 C9 6, 13 1, 14 -4 Z" fill="#fde68a" opacity="0.9" />
          </g>
        </svg>

        {/* Natural Curved Marigold Blossom + Mango-Leaf Festoon Draped Under the Full Arch */}
        <div className="pointer-events-none absolute top-0 inset-x-0 h-[108px] z-20">
          {[...ARCH_FESTOON_LEFT, ...ARCH_FESTOON_RIGHT].map((node, idx) => (
            <div
              key={idx}
              style={{
                left: `${node.xPct}%`,
                top: `${node.yPx}px`,
                transform: `translate(-50%, -50%) scale(${node.scale})`,
              }}
              className="absolute flex flex-col items-center"
            >
              <div className="-mt-3 -mb-2 z-0">
                <MangoLeafPair angle={node.leafAngle} />
              </div>
              <img
                src="/assets/puja/marigold-flower.png"
                alt=""
                loading="eager"
                className="relative z-10 w-6 h-6 sm:w-7 sm:h-7 rounded-full object-contain drop-shadow-[0_4px_7px_rgba(0,0,0,0.7)]"
              />
            </div>
          ))}
        </div>
      </div>

      {/* 2. Hanging Vertical Side Marigold Garlands Along Sanctum Borders */}
      <VerticalToranPillarStrand side="left" />
      <VerticalToranPillarStrand side="right" />

      {/* 3. Swinging Brass Temple Bells Left & Right */}
      <div className="pointer-events-none absolute top-[54px] sm:top-[70px] left-12 sm:left-20 z-30">
        <BrassHangingBell side="left" swingKey={leftBellSwingKey} onClick={onRingLeftBell} />
      </div>
      <div className="pointer-events-none absolute top-[54px] sm:top-[70px] right-12 sm:right-20 z-30">
        <BrassHangingBell side="right" swingKey={rightBellSwingKey} onClick={onRingRightBell} />
      </div>

      {/* 4. Collapsible Dark Vertical Side-Tab (<) on Middle-Right Edge */}
      <div className="pointer-events-auto absolute right-0 top-[36%] -translate-y-1/2 z-40 flex items-center">
        <AnimatePresence>
          {soundDrawerOpen && (
            <motion.div
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 24 }}
              transition={{ duration: 0.18 }}
              className="mr-0.5 flex flex-col gap-1.5 rounded-l-2xl bg-stone-900/90 border border-amber-300/35 p-1.5 shadow-2xl backdrop-blur-md"
            >
              <button
                type="button"
                aria-label={muted ? "Unmute Mantra" : "Mute Mantra"}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleMute();
                }}
                className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 text-amber-100 flex items-center justify-center transition-colors cursor-pointer"
                title={muted ? "Unmute Mantra" : "Mute Mantra"}
              >
                {muted ? <VolumeX className="h-4 w-4 text-rose-300" /> : <Volume2 className="h-4 w-4 text-amber-300" />}
              </button>
              <button
                type="button"
                aria-label="Ring Temple Bell"
                onClick={(e) => {
                  e.stopPropagation();
                  onRingRightBell();
                }}
                className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer"
                title="Ring Temple Bell"
              >
                <SanctumAssetImage
                  src="/assets/puja/brass-bell-icon.png"
                  fallbackKind="bell"
                  alt=""
                  className="w-6 h-6 object-contain"
                />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        <button
          type="button"
          aria-label="Toggle quick sound controls"
          onClick={(e) => {
            e.stopPropagation();
            setSoundDrawerOpen((curr) => !curr);
          }}
          className="w-6 h-16 rounded-l-xl bg-stone-900/80 hover:bg-stone-900 text-amber-100 border-y border-l border-amber-300/30 backdrop-blur-md flex items-center justify-center shadow-lg cursor-pointer"
        >
          {soundDrawerOpen ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
};

export default TempleSanctumChrome;
