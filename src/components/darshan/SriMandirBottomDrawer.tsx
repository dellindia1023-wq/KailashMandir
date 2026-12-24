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
import { SanctumAssetImage, type SanctumAssetFallbackKind } from "@/components/darshan/SanctumAssetImage";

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
  const thaliTint =
    item.tab_key === "thali"
      ? item.effect_key === "thali_silver"
        ? "grayscale brightness-115 contrast-110"
        : item.effect_key === "thali_gold"
        ? "saturate-150 brightness-105"
        : item.effect_key === "thali_kundan"
        ? "sepia-[0.2] saturate-150"
        : ""
      : "";
  const resolvedSrc =
    item.asset_url ||
    (item.tab_key === "thali" ? "/assets/puja/aarti-thali.png" : "/assets/puja/marigold-flower.png");
  const fallbackKind: SanctumAssetFallbackKind =
    item.tab_key === "thali"
      ? "thali"
      : item.tab_key === "sajawat"
      ? "garland"
      : item.tab_key === "dhoop_deep"
      ? "diya"
      : item.tab_key === "samagri_bhog"
      ? "bhog"
      : item.effect_key === "inst_shankh"
      ? "shankh"
      : item.effect_key === "inst_bell"
      ? "bell"
      : "flower";

  return (
    <SanctumAssetImage
      src={resolvedSrc}
      fallbackKind={fallbackKind}
      alt=""
      className={`w-11 h-11 rounded-full object-contain drop-shadow-sm select-none ${thaliTint}`}
    />
  );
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
