import { useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Flame, Flower2, Lock, Music, Sparkles, UtensilsCrossed, X } from "lucide-react";
import {
  SRI_MANDIR_TABS,
  type SriMandirOfferingItem,
  type SriMandirTabKey,
} from "@/lib/sriMandirOfferings";
import { useIsMobile } from "@/hooks/use-mobile";

interface SriMandirBottomDrawerProps {
  open: boolean;
  onClose: () => void;
  initialTab?: SriMandirTabKey;
  deityName: string;
  deitySlug: string;
  offerings: SriMandirOfferingItem[];
  mudrasBalance: number;
  unlockedKeys: string[];
  activeThaliKey: string;
  activeMalaKey: string;
  onSelectOffering: (item: SriMandirOfferingItem) => void;
}

const TAB_ICON_MAP: Record<SriMandirTabKey, typeof Flower2> = {
  phool: Flower2,
  vadya: Music,
  sajawat: Sparkles,
  thali: Flame,
  dhoop_deep: Flame,
  samagri_bhog: UtensilsCrossed,
};

function renderItemBadgeArt(item: SriMandirOfferingItem) {
  if (item.asset_url) {
    return (
      <img
        src={item.asset_url}
        alt={item.title_hi}
        className="w-10 h-10 object-contain drop-shadow-sm select-none"
      />
    );
  }
  const c = item.color_hex || "#f97316";
  if (item.effect_key === "inst_shankh") {
    return <img src="/assets/puja/shankh-icon.png" alt={item.title_hi} className="w-10 h-10 object-contain drop-shadow-sm select-none" />;
  }
  if (item.effect_key === "inst_bell") {
    return <img src="/assets/puja/brass-bell-icon.png" alt={item.title_hi} className="w-10 h-10 object-contain drop-shadow-sm select-none" />;
  }
  if (item.tab_key === "thali") {
    const tint =
      item.effect_key === "thali_silver"
        ? "grayscale brightness-115"
        : item.effect_key === "thali_gold"
        ? "saturate-150 brightness-105"
        : item.effect_key === "thali_kundan"
        ? "sepia-[0.2] saturate-150"
        : "";
    return <img src="/assets/puja/aarti-thali.png" alt={item.title_hi} className={`w-10 h-10 object-contain drop-shadow-sm select-none ${tint}`} />;
  }
  if (item.effect_key === "bhog_chhappan" || item.effect_key === "bhog_laddu") {
    return <img src="/assets/puja/chhappan-bhog.png" alt={item.title_hi} className="w-10 h-10 object-contain drop-shadow-sm select-none" />;
  }
  if (item.tab_key === "phool") {
    return (
      <svg viewBox="0 0 48 48" className="w-10 h-10">
        {[0, 60, 120, 180, 240, 300].map((deg) => (
          <ellipse
            key={deg}
            cx="24"
            cy="12"
            rx="6"
            ry="10"
            fill={c}
            stroke="#78350f"
            strokeOpacity="0.25"
            transform={`rotate(${deg} 24 24)`}
          />
        ))}
        <circle cx="24" cy="24" r="5" fill="#fbbf24" />
      </svg>
    );
  }
  if (item.tab_key === "vadya") {
    const emoji =
      item.effect_key === "inst_shankh"
        ? "🐚"
        : item.effect_key === "inst_bell"
        ? "🔔"
        : item.effect_key === "inst_manjira"
        ? "🪘"
        : "🥁";
    return <span className="text-2xl leading-none">{emoji}</span>;
  }
  if (item.tab_key === "sajawat") {
    return (
      <svg viewBox="0 0 48 48" className="w-10 h-10">
        <path
          d="M10,12 C12,34 36,34 38,12"
          fill="none"
          stroke={c}
          strokeWidth="6.5"
          strokeLinecap="round"
        />
        <path
          d="M10,12 C12,34 36,34 38,12"
          fill="none"
          stroke="#fef3c7"
          strokeWidth="2"
          strokeDasharray="3 4"
        />
        <circle cx="24" cy="31" r="4" fill="#dc2626" />
      </svg>
    );
  }
  if (item.tab_key === "thali") {
    return (
      <svg viewBox="0 0 48 48" className="w-10 h-10">
        <ellipse cx="24" cy="28" rx="18" ry="9" fill={c} stroke="#78350f" strokeWidth="1.5" />
        <ellipse cx="24" cy="26" rx="13" ry="6" fill="#fef3c7" fillOpacity="0.65" />
        <circle cx="18" cy="26" r="2.8" fill="#dc2626" />
        <circle cx="30" cy="26" r="2.8" fill="#f59e0b" />
        <path d="M24,12 Q28,18 24,22 Q20,18 24,12 Z" fill="#ea580c" />
      </svg>
    );
  }
  if (item.tab_key === "dhoop_deep") {
    return (
      <svg viewBox="0 0 48 48" className="w-10 h-10">
        <ellipse cx="24" cy="32" rx="13" ry="6" fill="#92400e" stroke="#fde047" strokeWidth="1.3" />
        <ellipse cx="24" cy="30" rx="9" ry="3.5" fill={c} />
        <path d="M24,14 Q29,21 24,27 Q19,21 24,14 Z" fill="#f97316" />
        <path d="M24,18 Q26.5,22 24,26 Q21.5,22 24,18 Z" fill="#fef08a" />
      </svg>
    );
  }
  const bhogIcon =
    item.effect_key === "gangajal"
      ? "🏺"
      : item.effect_key === "bhog_nariyal"
      ? "🥥"
      : item.effect_key === "bhog_phal"
      ? "🍎"
      : item.effect_key === "bhog_chhappan"
      ? "🍱"
      : item.effect_key === "bhog_laddu"
      ? "🟠"
      : "🥣";
  return <span className="text-2xl leading-none">{bhogIcon}</span>;
}

export const SriMandirBottomDrawer = ({
  open,
  onClose,
  initialTab = "phool",
  deityName,
  deitySlug,
  offerings,
  mudrasBalance,
  unlockedKeys,
  activeThaliKey,
  activeMalaKey,
  onSelectOffering,
}: SriMandirBottomDrawerProps) => {
  const [activeTab, setActiveTab] = useState<SriMandirTabKey>(initialTab);
  const location = useLocation();
  const isMobile = useIsMobile();

  const hiddenNavPaths = ["/dashboard", "/admin", "/priest", "/auth", "/reset-password"];
  const sitsAboveMobileNav =
    isMobile && !hiddenNavPaths.some((p) => location.pathname.startsWith(p));

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
    }
  }, [open, initialTab]);

  const effectiveTab = activeTab;

  const activeTabMeta =
    SRI_MANDIR_TABS.find((t) => t.key === effectiveTab) || SRI_MANDIR_TABS[0];

  const isMahadev = deitySlug === "kailash-mahadev";

  const tabItems = useMemo(() => {
    return offerings
      .filter((o) => {
        if (!o.is_active || o.tab_key !== effectiveTab) return false;
        if (o.deity_scope === "mahadev" && !isMahadev) return false;
        return true;
      })
      .sort((a, b) => a.sort_order - b.sort_order);
  }, [effectiveTab, isMahadev, offerings]);

  const shortDeity = deityName.replace(/^Baba |^Shri |^Maa /i, "");

  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Click-outside translucent backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-30 bg-black/25"
          />

          {/* Sri Mandir Cream & Gold Slide-Up Sheet (Clears MobileBottomNav height!) */}
          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 320 }}
            onClick={(e) => e.stopPropagation()}
            className={`fixed inset-x-0 z-40 ${
              sitsAboveMobileNav ? "bottom-[64px]" : "bottom-0 pb-safe"
            } max-h-[44vh] bg-[#FDF8EE] text-stone-900 rounded-t-3xl shadow-2xl border-t-2 border-amber-300/80 flex flex-col overflow-hidden`}
          >
            {/* Header Row */}
            <div className="flex items-center justify-between px-4 pt-3 pb-2 border-b border-amber-200/70">
              <div className="w-8" />
              <h3 className="text-sm sm:text-base font-bold text-stone-900 text-center truncate">
                {shortDeity} {activeTabMeta.headerPromptHi}
              </h3>
              <button
                type="button"
                aria-label="Close offerings drawer"
                onClick={onClose}
                className="w-7 h-7 rounded-full bg-amber-900/10 hover:bg-amber-900/20 text-stone-700 flex items-center justify-center cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* 6-Tab Scrollable Bar */}
            <div className="flex items-center gap-1 overflow-x-auto scrollbar-hide px-3 border-b border-amber-200/70 bg-[#FAF2E1]/80 shrink-0">
              {SRI_MANDIR_TABS.map((tab) => {
                const Icon = TAB_ICON_MAP[tab.key];
                const isSelected = effectiveTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveTab(tab.key)}
                    className={`relative flex flex-col items-center gap-0.5 px-3 py-2 shrink-0 transition-colors cursor-pointer ${
                      isSelected
                        ? "text-[#9A4E11] font-bold"
                        : "text-stone-600 hover:text-stone-900"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span className="text-[11px] whitespace-nowrap">{tab.labelHi}</span>
                    {isSelected && (
                      <motion.div
                        layoutId="sri-mandir-drawer-tab-bar"
                        className="absolute bottom-0 inset-x-2 h-[3px] rounded-full bg-[#9A4E11]"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Horizontal Circular Offering Pedestals */}
            <div className="flex-1 overflow-x-auto overflow-y-hidden px-4 py-3.5 scrollbar-hide">
              <div className="flex items-start gap-3.5 min-w-max">
                {tabItems.map((item) => {
                  const isUnlocked =
                    item.is_free_default ||
                    item.mudra_cost <= 0 ||
                    unlockedKeys.includes(item.item_key);
                  const isSelectedVariant =
                    item.item_key === activeThaliKey || item.item_key === activeMalaKey;
                  const canAfford = mudrasBalance >= item.mudra_cost;

                  return (
                    <button
                      key={item.item_key}
                      type="button"
                      onClick={() => onSelectOffering(item)}
                      className="group flex flex-col items-center gap-1.5 w-[66px] shrink-0 cursor-pointer focus:outline-none"
                    >
                      <div
                        className={`relative w-14 h-14 rounded-full flex items-center justify-center border transition-all duration-150 group-active:scale-90 ${
                          isSelectedVariant
                            ? "bg-amber-100 border-[#B8461E] ring-2 ring-[#B8461E]/35 shadow-md"
                            : "bg-white border-amber-200/90 hover:border-amber-400 shadow-sm"
                        }`}
                      >
                        {renderItemBadgeArt(item)}
                        {!isUnlocked && (
                          <span
                            className={`absolute -top-1 -right-1 rounded-full px-1.5 py-0.5 text-[9px] font-bold flex items-center gap-0.5 shadow border ${
                              canAfford
                                ? "bg-amber-400 text-stone-950 border-amber-600"
                                : "bg-stone-700 text-amber-100 border-stone-500"
                            }`}
                          >
                            <Lock className="h-2.5 w-2.5" />
                            {item.mudra_cost}
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] font-medium text-stone-800 leading-tight text-center line-clamp-2 max-w-[66px]">
                        {item.title_hi}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

export default SriMandirBottomDrawer;
