import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronLeft, ChevronRight, Volume2, VolumeX } from "lucide-react";

interface TempleSanctumChromeProps {
  leftBellSwingKey: number;
  rightBellSwingKey: number;
  onRingLeftBell: () => void;
  onRingRightBell: () => void;
  muted: boolean;
  onToggleMute: () => void;
}

const MARIGOLD_NODES = Array.from({ length: 11 }, (_, idx) => idx);

const BrassHangingBell = ({
  swingKey,
  onClick,
  side,
}: {
  swingKey: number;
  onClick: () => void;
  side: "left" | "right";
}) => (
  <motion.button
    key={swingKey}
    type="button"
    aria-label={`Ring ${side} brass temple bell`}
    onClick={(e) => {
      e.stopPropagation();
      onClick();
    }}
    initial={{ rotate: 0 }}
    animate={
      swingKey > 0
        ? { rotate: [0, -18, 15, -10, 6, -3, 0] }
        : { rotate: [0, -1.5, 1.5, 0] }
    }
    transition={
      swingKey > 0
        ? { duration: 1.5, ease: "easeInOut" }
        : { duration: 5, repeat: Infinity, ease: "easeInOut" }
    }
    style={{ transformOrigin: "50% 0%" }}
    className="pointer-events-auto group flex flex-col items-center cursor-pointer focus:outline-none"
  >
    <img
      src="/assets/puja/brass-bell-icon.png"
      alt="Brass Temple Bell"
      className="w-12 h-14 sm:w-14 sm:h-16 object-contain drop-shadow-[0_8px_16px_rgba(0,0,0,0.65)] group-hover:scale-105 transition-transform select-none"
    />
  </motion.button>
);

const VerticalMarigoldStrand = ({ side }: { side: "left" | "right" }) => (
  <div
    aria-hidden="true"
    className={`pointer-events-none absolute top-5 sm:top-6 ${
      side === "left" ? "left-0 sm:left-1" : "right-0 sm:right-1"
    } z-20 flex flex-col items-center -space-y-2.5`}
  >
    {/* Top Sacred Leaf Cluster */}
    <div className="flex gap-0.5 mb-0.5">
      <span className="w-3.5 h-1.5 rounded-full bg-emerald-700 rotate-[-28deg] border border-emerald-300/40 shadow" />
      <span className="w-3.5 h-1.5 rounded-full bg-emerald-600 rotate-[28deg] border border-emerald-300/40 shadow" />
    </div>
    {MARIGOLD_NODES.map((idx) => (
      <img
        key={idx}
        src="/assets/puja/marigold-flower.png"
        alt=""
        className="w-6 h-6 sm:w-7 sm:h-7 object-contain drop-shadow-[0_3px_6px_rgba(0,0,0,0.5)] select-none"
        style={{
          transform: `translateX(${idx % 2 === 0 ? "1.5px" : "-1.5px"}) rotate(${(idx * 37) % 360}deg)`,
          filter: idx % 3 === 0 ? "brightness(1.08) saturate(1.15)" : undefined,
        }}
      />
    ))}
  </div>
);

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
    <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
      {/* 1. Ornate Top Carved Golden Temple Arch (मेहराब) */}
      <svg
        viewBox="0 0 400 74"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none absolute top-0 inset-x-0 w-full h-14 sm:h-16 z-30 drop-shadow-[0_6px_14px_rgba(0,0,0,0.5)]"
      >
        <defs>
          <linearGradient id="templeArchGold" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fef08a" />
            <stop offset="35%" stopColor="#d97706" />
            <stop offset="78%" stopColor="#b45309" />
            <stop offset="100%" stopColor="#78350f" />
          </linearGradient>
        </defs>
        <path
          d="M0,0 L400,0 L400,66 Q335,28 280,26 Q230,24 200,8 Q170,24 120,26 Q65,28 0,66 Z"
          fill="url(#templeArchGold)"
          fillOpacity="0.95"
        />
        <path
          d="M0,66 Q65,28 120,26 Q170,24 200,8 Q230,24 280,26 Q335,28 400,66"
          fill="none"
          stroke="#fef3c7"
          strokeWidth="2.4"
        />
        <circle cx="200" cy="14" r="4.5" fill="#fef08a" stroke="#78350f" strokeWidth="1.2" />
        <circle cx="148" cy="26" r="2.6" fill="#fef08a" />
        <circle cx="252" cy="26" r="2.6" fill="#fef08a" />
        <circle cx="90" cy="34" r="2.4" fill="#fef08a" />
        <circle cx="310" cy="34" r="2.4" fill="#fef08a" />
      </svg>

      {/* 2. Side Vertical Real Marigold Flower Garlands (गेंदे की लड़ी) */}
      <VerticalMarigoldStrand side="left" />
      <VerticalMarigoldStrand side="right" />

      {/* 3. Swinging Brass Bells on Upper Left & Right Corners */}
      <div className="pointer-events-none absolute top-5 sm:top-6 left-7 sm:left-11 z-30">
        <BrassHangingBell side="left" swingKey={leftBellSwingKey} onClick={onRingLeftBell} />
      </div>
      <div className="pointer-events-none absolute top-5 sm:top-6 right-7 sm:right-11 z-30">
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
                <img src="/assets/puja/brass-bell-icon.png" alt="Bell" className="w-6 h-6 object-contain" />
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
