import { Flame, Sparkles, Sun } from "lucide-react";
import { formatPakshaTithi, type DailyPanchang } from "@/lib/panchang";

interface PanchangParvBannerProps {
  panchang: DailyPanchang;
  compact?: boolean;
}

export const PanchangParvBanner = ({
  panchang,
  compact = false,
}: PanchangParvBannerProps) => {
  const cleanTithi = formatPakshaTithi(panchang.paksha, panchang.tithi);
  const activeParvTitle = panchang.adminFestivalNote || panchang.parv?.parvTitle;

  return (
    <div className="w-full space-y-2">
      {/* Clean Wrapped Date/Tithi Golden Pill (Never Overflows Border) */}
      <div className="w-[90%] mx-auto px-3 py-1.5 rounded-2xl border border-amber-300/55 bg-black/65 backdrop-blur-md text-center shadow-lg">
        <p className="text-[11px] font-semibold text-amber-100 leading-tight break-words">
          {panchang.dateLabel} · {cleanTithi} · {panchang.nakshatra} · {panchang.yoga}
        </p>
        {!compact && (
          <p className="text-[10px] text-amber-200/85 mt-0.5 leading-tight break-words">
            <Sun className="h-3 w-3 inline mr-1 text-amber-300" />
            Sunrise {panchang.sunrise} · Sunset {panchang.sunset} · Rahu Kaal {panchang.rahuKaal}
          </p>
        )}
      </div>

      {/* Automatic Golden Parv Alert Banner (Somwar / Pradosh / Shivratri / Amavasya / Purnima) */}
      {activeParvTitle && (
        <div className="w-[92%] mx-auto rounded-2xl border border-amber-300/75 bg-gradient-to-r from-amber-500/30 via-orange-600/30 to-rose-600/30 backdrop-blur-md px-3.5 py-2 text-center shadow-[0_0_24px_rgba(251,191,36,0.35)]">
          <p className="text-[11px] font-extrabold text-amber-200 flex items-center justify-center gap-1.5 leading-tight break-words">
            <Flame className="h-3.5 w-3.5 text-amber-300 shrink-0" />
            <span>{activeParvTitle}</span>
            <Sparkles className="h-3.5 w-3.5 text-amber-300 shrink-0" />
          </p>
          {(panchang.parv?.parvSubtitle || panchang.shivaMantra) && (
            <p className="text-[10px] text-white/90 mt-0.5 leading-tight break-words">
              {panchang.parv?.parvSubtitle || panchang.shivaMantra}
            </p>
          )}
        </div>
      )}
    </div>
  );
};

export default PanchangParvBanner;
