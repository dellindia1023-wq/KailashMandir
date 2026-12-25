import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  MapPin,
  MessageCircle,
  Sparkles,
  Sun,
  User,
} from "lucide-react";
import Header from "@/components/Header";
import SEOHead from "@/components/SEOHead";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  fetchAllPanchangOverrides,
  getAgraDailyPanchang,
  getMonthlyPanchangGrid,
  getUpcomingFestivals,
  PANCHANG_CITIES,
  type PanchangOverride,
  type UpcomingFestivalEntry,
} from "@/lib/panchang";
import {
  fetchDailyRashifalForSign,
  RASHI_LIST,
  type DailyRashifalData,
} from "@/lib/rashifal";
import { shareContentOrCard } from "@/lib/shareUtils";

type FestivalFilter = "all" | "important" | "ekadashi" | "purnima" | "amavasya" | "pradosh" | "chaturthi";

const MONTH_NAMES_HI = [
  "जनवरी", "फ़रवरी", "मार्च", "अप्रैल", "मई", "जून",
  "जुलाई", "अगस्त", "सितंबर", "अक्टूबर", "नवंबर", "दिसंबर",
];
const MONTH_NAMES_EN = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const WEEKDAYS_SHORT_HI = ["रवि", "सोम", "मंगल", "बुध", "गुरु", "शुक्र", "शनि"];
const WEEKDAYS_SHORT_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const QUICK_JUMPS = [
  { key: "kaal", labelHi: "काल", labelEn: "Muhurat", emoji: "⏳" },
  { key: "aacharan", labelHi: "आचरण", labelEn: "Guide", emoji: "📜" },
  { key: "mantra", labelHi: "मंत्र", labelEn: "Mantra", emoji: "🕉️" },
  { key: "rashifal", labelHi: "राशिफल", labelEn: "Rashifal", emoji: "☸️" },
  { key: "tyohar", labelHi: "त्योहार", labelEn: "Festivals", emoji: "🪔" },
] as const;

const FESTIVAL_FILTERS: Array<{ key: FestivalFilter; labelHi: string; labelEn: string; emoji: string }> = [
  { key: "all", labelHi: "सभी त्योहार व व्रत", labelEn: "All Festivals & Vrats", emoji: "🛕" },
  { key: "important", labelHi: "प्रमुख पर्व", labelEn: "Major Parvs", emoji: "🎉" },
  { key: "ekadashi", labelHi: "एकादशी", labelEn: "Ekadashi", emoji: "🙏" },
  { key: "purnima", labelHi: "पूर्णिमा", labelEn: "Purnima", emoji: "🌕" },
  { key: "amavasya", labelHi: "अमावस्या", labelEn: "Amavasya", emoji: "🪔" },
  { key: "pradosh", labelHi: "प्रदोष व शिवरात्रि", labelEn: "Pradosh & Shivratri", emoji: "🔱" },
  { key: "chaturthi", labelHi: "संकष्टी / विनायक", labelEn: "Chaturthi", emoji: "🐘" },
];

export const PanchangPage = () => {
  const { user } = useAuth();
  const { isHindi, setLanguage } = useLanguage();
  const initialToday = useMemo(() => getAgraDailyPanchang(new Date()), []);
  const [cityKey, setCityKey] = useState<string>("agra");
  const [selectedDateIso, setSelectedDateIso] = useState<string>(initialToday.dateIso);

  const [calYear, setCalYear] = useState<number>(initialToday.yearNumber);
  const [calMonth, setCalMonth] = useState<number>(
    Math.max(0, Number(initialToday.dateIso.split("-")[1]) - 1)
  );
  // Mobile/PWA Detailed toggle; Desktop shows both Summary + Detailed panels side-by-side automatically
  const [detailedView, setDetailedView] = useState<boolean>(false);
  const [festivalFilter, setFestivalFilter] = useState<FestivalFilter>("all");
  const [festivalYearMode, setFestivalYearMode] = useState<"full_year" | "upcoming">("full_year");
  const [activeGuidanceKey, setActiveGuidanceKey] = useState<string | null>(null);
  const [dbOverrides, setDbOverrides] = useState<Record<string, PanchangOverride>>({});
  const [expandedRashiSlug, setExpandedRashiSlug] = useState<string | null>("aries");
  const [rashifalBySign, setRashifalBySign] = useState<Record<string, DailyRashifalData>>({});
  const [loadingRashiSlug, setLoadingRashiSlug] = useState<string | null>(null);

  useEffect(() => {
    void fetchAllPanchangOverrides().then(setDbOverrides);
  }, []);

  const selectedDateObj = useMemo(
    () => new Date(`${selectedDateIso}T06:00:00+05:30`),
    [selectedDateIso]
  );

  const panchang = useMemo(
    () => getAgraDailyPanchang(selectedDateObj, dbOverrides[selectedDateIso] || null, cityKey),
    [cityKey, dbOverrides, selectedDateIso, selectedDateObj]
  );

  useEffect(() => {
    if (!expandedRashiSlug) return;
    let active = true;
    setLoadingRashiSlug(expandedRashiSlug);
    void fetchDailyRashifalForSign(expandedRashiSlug, panchang).then((data) => {
      if (!active) return;
      setRashifalBySign((prev) => ({ ...prev, [data.slug]: data }));
      setLoadingRashiSlug(null);
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expandedRashiSlug, panchang.dateIso]);

  const monthGrid = useMemo(
    () => getMonthlyPanchangGrid(calYear, calMonth, cityKey, dbOverrides),
    [calMonth, calYear, cityKey, dbOverrides]
  );

  const firstWeekdayOffset = monthGrid[0]?.weekday ?? 0;

  // Complete 12-Month Full-Year Festivals & Vrats (Jan 1 -> Dec 31 of calYear) OR Next 365 Days
  const fullYearFestivals = useMemo(() => {
    const startOfYear = new Date(`${calYear}-01-01T06:00:00+05:30`);
    const isLeap = calYear % 4 === 0 && (calYear % 100 !== 0 || calYear % 400 === 0);
    const list =
      festivalYearMode === "upcoming"
        ? getUpcomingFestivals(new Date(), cityKey, dbOverrides, 365)
        : getUpcomingFestivals(startOfYear, cityKey, dbOverrides, isLeap ? 365 : 364);
    return list;
  }, [calYear, cityKey, dbOverrides, festivalYearMode]);

  const filteredFestivals = useMemo(() => {
    if (festivalFilter === "all") return fullYearFestivals;
    if (festivalFilter === "pradosh") {
      return fullYearFestivals.filter(
        (f) => f.category === "pradosh" || f.category === "shivratri"
      );
    }
    return fullYearFestivals.filter((f) => f.category === festivalFilter);
  }, [festivalFilter, fullYearFestivals]);

  const groupedFestivals = useMemo(() => {
    const map = new Map<string, UpcomingFestivalEntry[]>();
    filteredFestivals.forEach((f) => {
      const hdr = isHindi ? f.monthYearHeaderHi : f.monthYearHeaderEn;
      const bucket = map.get(hdr) || [];
      bucket.push(f);
      map.set(hdr, bucket);
    });
    return Array.from(map.entries());
  }, [filteredFestivals, isHindi]);

  const nextUpcomingHighlight = useMemo(() => {
    const fromToday = getUpcomingFestivals(selectedDateObj, cityKey, dbOverrides, 45);
    return fromToday.find((f) => f.category === "important") || fromToday[0] || fullYearFestivals[0] || null;
  }, [selectedDateObj, cityKey, dbOverrides, fullYearFestivals]);

  const activeCity = PANCHANG_CITIES.find((c) => c.key === cityKey) || PANCHANG_CITIES[0];

  const shiftSelectedDay = (delta: number) => {
    const d = new Date(selectedDateObj.getTime() + delta * 86400000);
    const nextP = getAgraDailyPanchang(d, null, cityKey);
    setSelectedDateIso(nextP.dateIso);
    setCalYear(nextP.yearNumber);
    setCalMonth(Math.max(0, Number(nextP.dateIso.split("-")[1]) - 1));
  };

  const shiftMonth = (delta: number) => {
    let m = calMonth + delta;
    let y = calYear;
    if (m < 0) {
      m = 11;
      y -= 1;
    } else if (m > 11) {
      m = 0;
      y += 1;
    }
    setCalMonth(m);
    setCalYear(y);
  };

  const handleSharePanchangWhatsApp = async () => {
    const text = `🙏 *${panchang.dateLabel}, ${panchang.vaarHi}* — पंचांग (${activeCity.hindiLabel})\n📅 ${panchang.hinduMaasHi} ${panchang.pakshaHi} ${panchang.tithiHiOnly} (${panchang.tithiEndTime})\n🌅 सूर्योदय: ${panchang.sunrise} | 🌇 सूर्यास्त: ${panchang.sunset}\n✨ अभिजीत मुहूर्त: ${panchang.abhijitMuhurat}\n⚠️ राहु काल: ${panchang.rahuKaal}\nॐ नमः शिवाय · श्री कैलाश महादेव मंदिर, आगरा`;
    await shareContentOrCard({
      title: `Agra Panchang — ${panchang.dateLabel}`,
      text,
      url: "https://kailashmahadev.in/panchang",
    });
  };

  const handleQuickJump = (key: string) => {
    if (key === "kaal") {
      setDetailedView(true);
      setActiveGuidanceKey("kaal");
      window.setTimeout(() => {
        document.getElementById("panchang-muhurat-kaal")?.scrollIntoView({ behavior: "smooth" });
      }, 120);
    } else if (key === "tyohar") {
      setDetailedView(false);
      window.setTimeout(() => {
        document.getElementById("panchang-upcoming-festivals")?.scrollIntoView({ behavior: "smooth" });
      }, 120);
    } else if (key === "rashifal") {
      setDetailedView(false);
      window.setTimeout(() => {
        document.getElementById("panchang-daily-rashifal")?.scrollIntoView({ behavior: "smooth" });
      }, 120);
    } else {
      setDetailedView(true);
      setActiveGuidanceKey(key);
      window.setTimeout(() => {
        document.getElementById("panchang-guidance-list")?.scrollIntoView({ behavior: "smooth" });
      }, 120);
    }
  };

  // Shared Hero Card JSX (used on Mobile + Desktop Left Column)
  const renderHeroCard = () => (
    <section className="sm:rounded-2xl bg-gradient-to-br from-[#6B0F23] via-[#8F1D2C] to-[#B45309] text-white px-4 py-4 sm:p-5 shadow-lg border border-amber-400/25">
      <div className="flex items-start justify-between gap-3">
        <div className="text-center min-w-[78px]">
          <p className="text-xs font-medium text-amber-100">
            {isHindi ? panchang.vaarHi : panchang.vaarEn}
          </p>
          <p className="text-4xl font-extrabold leading-none my-1">{panchang.dayNumber}</p>
          <p className="text-xs font-semibold text-amber-100">
            {panchang.monthShort} {panchang.yearNumber}
          </p>
        </div>

        <div className="w-px h-20 bg-white/25 self-center" />

        <div className="flex-1 min-w-0 space-y-1 text-xs sm:text-sm">
          <p className="font-bold text-base leading-snug">
            {isHindi
              ? `${panchang.pakshaHi} · ${panchang.tithiHiOnly}`
              : `${panchang.paksha} · ${panchang.tithiNameOnly}`}
          </p>
          <p className="text-amber-100">
            {isHindi ? panchang.hinduMaasHi : `${panchang.hinduMaas} Maas`} · Vikram {panchang.vikramSamvat}
          </p>
          <p className="text-amber-100">
            {isHindi ? `शक संवत ${panchang.shakaSamvat}` : `Shaka Samvat ${panchang.shakaSamvat}`}
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-amber-50">
            <span>☀️ {panchang.sunrise}</span>
            <span>🌇 {panchang.sunset}</span>
            <span>🌙 {panchang.moonrise}</span>
          </div>
        </div>
      </div>

      {(panchang.adminFestivalNote || panchang.parv.parvTitle) && (
        <div className="mt-3 rounded-xl bg-black/25 border border-amber-300/40 px-3 py-1.5 text-xs text-amber-100 flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-amber-300 shrink-0" />
          <span className="truncate font-semibold">
            {panchang.adminFestivalNote || panchang.parv.parvTitle}
          </span>
        </div>
      )}

      <div className="mt-3.5 flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setDetailedView(true);
            if (window.innerWidth >= 1024) {
              document.getElementById("panchang-muhurat-kaal")?.scrollIntoView({ behavior: "smooth" });
            }
          }}
          className="flex-1 h-10 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white text-sm font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <span>{isHindi ? "आज का विस्तृत पंचांग" : "View Detailed Panchang"}</span>
          <ArrowRight className="h-4 w-4" />
        </button>
        <button
          type="button"
          aria-label="WhatsApp Share Panchang"
          onClick={() => void handleSharePanchangWhatsApp()}
          className="w-10 h-10 rounded-xl bg-[#25D366] hover:bg-[#1ebe5b] text-white flex items-center justify-center shadow cursor-pointer shrink-0"
        >
          <MessageCircle className="h-5 w-5" />
        </button>
      </div>

      {nextUpcomingHighlight && (
        <button
          type="button"
          onClick={() => {
            setSelectedDateIso(nextUpcomingHighlight.dateIso);
            const [yS, mS] = nextUpcomingHighlight.dateIso.split("-");
            setCalYear(Number(yS));
            setCalMonth(Math.max(0, Number(mS) - 1));
            setDetailedView(true);
          }}
          className="mt-3.5 w-full rounded-2xl bg-white text-stone-900 p-2.5 flex items-center justify-between gap-3 text-left shadow cursor-pointer hover:bg-amber-50 transition-colors"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="rounded-md bg-[#B8461E] text-white text-[10px] font-bold px-2 py-0.5 shrink-0">
              {isHindi ? "आगामी पर्व" : "UPCOMING"}
            </span>
            <div className="min-w-0">
              <p className="text-sm font-bold text-stone-900 truncate">
                {isHindi ? nextUpcomingHighlight.titleHi : nextUpcomingHighlight.titleEn}
              </p>
              <p className="text-xs text-stone-500 truncate">
                {nextUpcomingHighlight.dayNum}{" "}
                {isHindi ? nextUpcomingHighlight.monthShortHi : nextUpcomingHighlight.monthShortEn} ·{" "}
                {nextUpcomingHighlight.endTimeLabel ||
                  (isHindi ? nextUpcomingHighlight.pakshaMaasHi : nextUpcomingHighlight.pakshaMaasEn)}
              </p>
            </div>
          </div>
          <span className="w-7 h-7 rounded-full bg-orange-500 text-white flex items-center justify-center shrink-0">
            <ChevronRight className="h-4 w-4" />
          </span>
        </button>
      )}
    </section>
  );

  // Shared Detailed Panchang Panels (Used cleanly in Mobile Detailed View AND Desktop Left Column)
  const renderDetailedPanels = () => (
    <div className="space-y-4">
      {/* 4-Column Sun & Moon Celestial Grid */}
      <div className="rounded-2xl bg-card border border-border p-3 grid grid-cols-4 gap-2 text-center shadow-sm">
        <div>
          <p className="text-lg">☀️</p>
          <p className="text-[11px] font-bold text-foreground">{isHindi ? "सूर्योदय" : "Sunrise"}</p>
          <p className="text-xs font-semibold text-muted-foreground">{panchang.sunrise}</p>
        </div>
        <div>
          <p className="text-lg">🌅</p>
          <p className="text-[11px] font-bold text-foreground">{isHindi ? "सूर्यास्त" : "Sunset"}</p>
          <p className="text-xs font-semibold text-muted-foreground">{panchang.sunset}</p>
        </div>
        <div>
          <p className="text-lg">🌙</p>
          <p className="text-[11px] font-bold text-foreground">{isHindi ? "चंद्रोदय" : "Moonrise"}</p>
          <p className="text-xs font-semibold text-muted-foreground">{panchang.moonrise}</p>
        </div>
        <div>
          <p className="text-lg">🌒</p>
          <p className="text-[11px] font-bold text-foreground">{isHindi ? "चंद्रास्त" : "Moonset"}</p>
          <p className="text-xs font-semibold text-muted-foreground">{panchang.moonset}</p>
        </div>
      </div>

      {/* शुभ / अशुभ समय Cards */}
      <div id="panchang-muhurat-kaal" className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-primary">{isHindi ? "पंचांग जानकारी" : "Muhurat & Kaal"}</p>
            <h3 className="text-lg font-extrabold text-foreground">
              {isHindi ? "महत्वपूर्ण समय" : "Auspicious & Caution Timings"}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => void handleSharePanchangWhatsApp()}
            className="rounded-full bg-card border border-border px-3 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5 shadow-sm cursor-pointer"
          >
            <MessageCircle className="h-3.5 w-3.5 text-[#25D366]" />
            {isHindi ? "शेयर करें" : "Share"}
          </button>
        </div>

        <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/30 p-4 space-y-2">
          <p className="text-sm font-bold text-foreground flex items-center gap-1.5">
            <Sparkles className="h-4 w-4 text-emerald-600 dark:text-emerald-400" /> {isHindi ? "शुभ समय" : "Shubh Muhurat"}
          </p>
          <div className="border-t border-dashed border-emerald-500/30 pt-2 grid grid-cols-2 gap-3 text-sm">
            <div>
              <p className="font-bold text-emerald-700 dark:text-emerald-300">
                {isHindi ? "अभिजीत मुहूर्त" : "Abhijit Muhurat"}
              </p>
              <p className="font-semibold text-foreground">{panchang.abhijitMuhurat}</p>
            </div>
            <div>
              <p className="font-bold text-emerald-700 dark:text-emerald-300">
                {isHindi ? "प्रदोष काल" : "Pradosh Kaal"}
              </p>
              <p className="font-semibold text-foreground">{panchang.pradoshKaal}</p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-rose-500/10 border border-rose-500/30 p-4 space-y-2">
          <p className="text-sm font-bold text-foreground flex items-center gap-1.5">
            <Clock className="h-4 w-4 text-rose-600 dark:text-rose-400" /> {isHindi ? "अशुभ समय" : "Inauspicious Kaal"}
          </p>
          <div className="border-t border-dashed border-rose-500/30 pt-2 grid grid-cols-3 gap-2 text-xs sm:text-sm">
            <div>
              <p className="font-bold text-rose-700 dark:text-rose-300">{isHindi ? "राहु काल" : "Rahu Kaal"}</p>
              <p className="font-semibold text-foreground">{panchang.rahuKaal}</p>
            </div>
            <div>
              <p className="font-bold text-rose-700 dark:text-rose-300">{isHindi ? "यमगंड" : "Yamaganda"}</p>
              <p className="font-semibold text-foreground">{panchang.yamagandaKaal}</p>
            </div>
            <div>
              <p className="font-bold text-rose-700 dark:text-rose-300">{isHindi ? "गुलिक काल" : "Gulika Kaal"}</p>
              <p className="font-semibold text-foreground">{panchang.gulikaKaal}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Spiritual Guidance */}
      <div id="panchang-guidance-list" className="rounded-3xl bg-primary/5 border border-primary/20 p-4 space-y-2.5">
        <div>
          <p className="text-xs font-bold text-primary">
            {isHindi
              ? `${panchang.tithiHiOnly} के लिए अनुष्ठान`
              : `Daily Rituals for ${panchang.tithiNameOnly}`}
          </p>
          <h3 className="text-base font-extrabold text-foreground">
            {isHindi ? "आध्यात्मिक मार्गदर्शन" : "Spiritual Guidance"}
          </h3>
        </div>

        {[
          {
            key: "darshanam",
            icon: "🛕",
            title: isHindi ? "दर्शनम्" : "Darshanam",
            subtitle: isHindi ? "आज के देवता की पूजा करें" : "Offer today's sacred temple seva",
            detail: isHindi
              ? `आज ${panchang.vaarHi} को बाबा कैलाश महादेव के युगल शिवलिंगों का जलाभिषेक एवं पुष्प अर्पण विशेष पुण्यदायी है।`
              : `Today (${panchang.vaarEn}), Jal Abhishek & Pushp Arpan on Baba Kailash Mahadev Twin Shivlings brings special spiritual merit.`,
            link: "/online-puja",
          },
          {
            key: "mantra",
            icon: "📿",
            title: isHindi ? "शुभ मंत्र" : "Shubh Mantra",
            subtitle: isHindi ? "आशीर्वाद के लिए पवित्र मंत्र" : "Sacred chant for peace & blessings",
            detail: panchang.shivaMantra,
          },
          {
            key: "aacharan",
            icon: "📜",
            title: isHindi ? "आचारम्" : "Aacharam (Dos & Don'ts)",
            subtitle: isHindi ? "दैनिक अनुष्ठान - क्या करें और क्या न करें" : "Daily auspicious & cautious timings",
            detail: isHindi
              ? `शुभ अभिजीत मुहूर्त (${panchang.abhijitMuhurat}) में संकल्प एवं दान करें। राहु काल (${panchang.rahuKaal}) में नवीन शुभ कार्य टालें।`
              : `Perform Sankalp and auspicious deeds during Abhijit Muhurat (${panchang.abhijitMuhurat}). Avoid new starts during Rahu Kaal (${panchang.rahuKaal}).`,
          },
          {
            key: "rashifal",
            icon: "☸️",
            title: isHindi ? "राशि फलम्" : "Chandra Rashi",
            subtitle: isHindi ? `आज की चंद्र राशि: ${panchang.rashiHi}` : `Today's Moon Sign: ${panchang.rashiEn}`,
            detail: isHindi
              ? `${panchang.rashiHi} चंद्र राशि व ${panchang.nakshatraHi} नक्षत्र में भगवान शिव का ध्यान मन को शांति और सकारात्मक ऊर्जा प्रदान करता है।`
              : `With Moon in ${panchang.rashiEn} and ${panchang.nakshatra} Nakshatra, Shiva meditation brings clarity and calm.`,
          },
        ].map((card) => {
          const isOpen = activeGuidanceKey === card.key;
          return (
            <div key={card.key} className="rounded-2xl bg-card border border-border p-3 shadow-sm">
              <button
                type="button"
                onClick={() => setActiveGuidanceKey(isOpen ? null : card.key)}
                className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/25 flex items-center justify-center text-xl">
                    {card.icon}
                  </span>
                  <div>
                    <p className="text-sm font-bold text-foreground">{card.title}</p>
                    <p className="text-xs text-muted-foreground">{card.subtitle}</p>
                  </div>
                </div>
                <span className="w-7 h-7 rounded-full bg-primary text-primary-foreground flex items-center justify-center shrink-0">
                  <ChevronRight className={`h-4 w-4 transition-transform ${isOpen ? "rotate-90" : ""}`} />
                </span>
              </button>
              {isOpen && (
                <div className="mt-2.5 pt-2.5 border-t border-border text-xs text-muted-foreground space-y-2">
                  <p>{card.detail}</p>
                  {card.link && (
                    <Link to={card.link} className="inline-flex items-center gap-1 text-primary font-bold hover:underline">
                      {isHindi ? "ऑनलाइन मंदिर पूजा खोलें" : "Open Online Sanctum Puja"} <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* विस्तृत पंचांग Table */}
      <div className="rounded-2xl bg-card border border-border divide-y divide-border shadow-sm overflow-hidden">
        <div className="px-4 py-3 bg-muted/40 flex items-center justify-between">
          <h3 className="text-base font-extrabold text-foreground">
            {isHindi ? "विस्तृत पंचांग विवरण" : "Complete Daily Panchang"}
          </h3>
          <span className="text-xs font-semibold text-primary">{panchang.dateLabel}</span>
        </div>
        {[
          {
            label: isHindi ? "तिथि" : "Tithi",
            value: isHindi ? `${panchang.pakshaHi} ${panchang.tithiHiOnly}` : panchang.tithi,
            sub: panchang.tithiEndTime,
          },
          { label: isHindi ? "पक्ष" : "Paksha", value: isHindi ? panchang.pakshaHi : panchang.paksha },
          {
            label: isHindi ? "नक्षत्र" : "Nakshatra",
            value: isHindi ? panchang.nakshatraHi : panchang.nakshatra,
            sub: panchang.nakshatraEndTime,
          },
          {
            label: isHindi ? "योग" : "Yoga",
            value: isHindi ? panchang.yogaHi : panchang.yoga,
            sub: panchang.yogaEndTime,
          },
          {
            label: isHindi ? "करण" : "Karana",
            value: isHindi ? panchang.karanaHi : panchang.karana,
            sub: panchang.karanaEndTime,
          },
          { label: isHindi ? "राशि" : "Moon Rashi", value: isHindi ? panchang.rashiHi : panchang.rashiEn },
          { label: isHindi ? "पूर्णिमांत मास" : "Hindu Maas", value: isHindi ? panchang.hinduMaasHi : panchang.hinduMaas },
          { label: isHindi ? "संवत्सर" : "Samvat", value: isHindi ? panchang.samvatsaraHi : `Vikram ${panchang.vikramSamvat} · ${panchang.samvatsaraEn}` },
        ].map((row) => (
          <div key={row.label} className="px-4 py-2.5 flex items-start justify-between gap-4 text-sm">
            <span className="text-muted-foreground font-medium">{row.label}</span>
            <div className="text-right">
              <p className="font-bold text-foreground">{row.value}</p>
              {row.sub && <p className="text-xs italic text-muted-foreground">{row.sub}</p>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  // Shared Calendar + Full-Year Festivals + 12-Rashi Rashifal
  const renderCalendarAndFestivals = () => (
    <div className="space-y-5">
      {/* INTERACTIVE 7-COLUMN BILINGUAL TITHI CALENDAR GRID */}
      <section className="bg-card sm:rounded-2xl border-y sm:border border-border overflow-hidden shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-border">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label="Previous Month"
              className="w-8 h-8 rounded-lg border border-border hover:bg-muted flex items-center justify-center cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <h2 className="text-base sm:text-lg font-bold text-foreground">
              {isHindi ? MONTH_NAMES_HI[calMonth] : MONTH_NAMES_EN[calMonth]} {calYear}
            </h2>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label="Next Month"
              className="w-8 h-8 rounded-lg border border-border hover:bg-muted flex items-center justify-center cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <select
              aria-label="Select Year"
              value={calYear}
              onChange={(e) => {
                const nextY = Number(e.target.value);
                setCalYear(nextY);
                const nextIso = `${nextY}-${String(calMonth + 1).padStart(2, "0")}-01`;
                setSelectedDateIso(nextIso);
              }}
              className="h-8 rounded-lg border border-border bg-background px-2 text-xs font-bold text-foreground cursor-pointer"
            >
              {[2025, 2026, 2027, 2028, 2029, 2030, 2031, 2032].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
            <input
              type="date"
              aria-label="Jump to Specific Date"
              value={selectedDateIso}
              onChange={(e) => {
                const val = e.target.value;
                if (!val) return;
                setSelectedDateIso(val);
                const [ys, ms] = val.split("-");
                if (ys && ms) {
                  setCalYear(Number(ys));
                  setCalMonth(Math.max(0, Number(ms) - 1));
                }
              }}
              className="h-8 rounded-lg border border-border bg-background px-2 text-xs font-semibold text-foreground cursor-pointer"
            />
          </div>
        </div>

        <div className="grid grid-cols-7 bg-muted/60 border-b border-border text-center text-xs font-bold py-2">
          {(isHindi ? WEEKDAYS_SHORT_HI : WEEKDAYS_SHORT_EN).map((dayLabel, idx) => (
            <div key={dayLabel} className={idx === 0 ? "text-rose-500" : "text-foreground/80"}>
              {dayLabel}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7">
          {Array.from({ length: firstWeekdayOffset }).map((_, emptyIdx) => (
            <div
              key={`empty-${emptyIdx}`}
              className="h-14 md:h-16 border-b border-r border-border/50 bg-muted/20"
            />
          ))}
          {monthGrid.map((cell) => {
            const isSelected = cell.dateIso === selectedDateIso;
            const isSunday = cell.weekday === 0;
            const badgeEmoji = cell.panchang.parv.isShivratri
              ? "🔱"
              : cell.panchang.parv.isEkadashi
              ? "🙏"
              : cell.panchang.parv.isPurnima
              ? "🌕"
              : cell.panchang.parv.isAmavasya
              ? "🪔"
              : null;

            return (
              <button
                key={cell.dateIso}
                type="button"
                onClick={() => setSelectedDateIso(cell.dateIso)}
                className={`h-14 md:h-16 border-b border-r border-border/50 p-1.5 flex flex-col justify-between text-left transition-colors cursor-pointer ${
                  isSelected
                    ? "bg-primary text-primary-foreground"
                    : isSunday
                    ? "bg-rose-500/5 hover:bg-primary/10"
                    : "hover:bg-primary/10"
                }`}
              >
                <div className="flex items-start justify-between w-full">
                  <span
                    className={`text-sm font-bold leading-none ${
                      isSelected
                        ? "text-primary-foreground"
                        : isSunday
                        ? "text-rose-500"
                        : "text-foreground"
                    }`}
                  >
                    {String(cell.day).padStart(2, "0")}
                  </span>
                  {badgeEmoji && <span className="text-[11px] leading-none">{badgeEmoji}</span>}
                </div>
                <span
                  className={`text-[9.5px] md:text-[10.5px] leading-tight truncate w-full ${
                    isSelected ? "text-amber-100 font-semibold" : "text-muted-foreground"
                  }`}
                >
                  {isHindi ? cell.panchang.tithiHiOnly : cell.panchang.tithiNameOnly}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* FULL-YEAR FESTIVALS & VRATS */}
      <section id="panchang-upcoming-festivals" className="px-2 sm:px-0 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold text-foreground">
              {isHindi
                ? `${calYear} संपूर्ण वर्ष पर्व, व्रत व त्योहार (${filteredFestivals.length})`
                : `Full-Year Festivals & Vrats ${calYear} (${filteredFestivals.length})`}
            </h2>
            <p className="text-xs font-semibold text-primary">
              {isHindi
                ? "सभी 12 महीनों के एकादशी, पूर्णिमा, अमावस्या, प्रदोष, शिवरात्रि एवं प्रमुख हिंदू पर्व"
                : "Complete 12-month Hindu Ekadashi, Purnima, Amavasya, Pradosh & Festival Calendar"}
            </p>
          </div>
          <div className="inline-flex rounded-xl border border-border bg-card p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setFestivalYearMode("full_year")}
              className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${
                festivalYearMode === "full_year" ? "bg-primary text-primary-foreground" : "text-muted-foreground"
              }`}
            >
              {isHindi ? `संपूर्ण ${calYear}` : `Full ${calYear}`}
            </button>
            <button
              type="button"
              onClick={() => setFestivalYearMode("upcoming")}
              className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${
                festivalYearMode === "upcoming" ? "bg-primary text-primary-foreground" : "text-muted-foreground"
              }`}
            >
              {isHindi ? "आगामी 365 दिन" : "Next 365 Days"}
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide pb-1">
          {FESTIVAL_FILTERS.map((f) => {
            const active = festivalFilter === f.key;
            return (
              <button
                key={f.key}
                type="button"
                onClick={() => setFestivalFilter(f.key)}
                className={`rounded-full px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 shrink-0 border transition-colors cursor-pointer ${
                  active
                    ? "bg-primary text-primary-foreground border-primary shadow-sm"
                    : "bg-card text-foreground border-border hover:border-primary/50"
                }`}
              >
                <span>{f.emoji}</span>
                <span>{isHindi ? f.labelHi : f.labelEn}</span>
              </button>
            );
          })}
        </div>

        <div className="space-y-4">
          {groupedFestivals.map(([monthHeader, items]) => (
            <div key={monthHeader} className="space-y-2">
              <div className="flex items-center gap-3">
                <div className="h-px flex-1 bg-border" />
                <span className="text-xs font-bold text-muted-foreground italic">{monthHeader}</span>
                <div className="h-px flex-1 bg-border" />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {items.map((fest) => (
                  <button
                    key={fest.id}
                    type="button"
                    onClick={() => {
                      setSelectedDateIso(fest.dateIso);
                      const [yS, mS] = fest.dateIso.split("-");
                      setCalYear(Number(yS));
                      setCalMonth(Math.max(0, Number(mS) - 1));
                      setDetailedView(true);
                    }}
                    className="w-full rounded-2xl bg-card border border-border p-3 flex items-center justify-between gap-3 text-left shadow-sm hover:border-primary/60 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-12 rounded-xl overflow-hidden border border-border text-center shrink-0">
                        <div className={`${fest.badgeColorClass} text-white text-[10px] font-bold py-0.5`}>
                          {isHindi ? fest.vaarShortHi : fest.vaarShortEn}
                        </div>
                        <div className="bg-background py-1 text-foreground leading-none">
                          <span className="text-sm font-extrabold">{fest.dayNum}</span>
                          <span className="text-[10px] ml-0.5 text-muted-foreground">
                            {isHindi ? fest.monthShortHi : fest.monthShortEn}
                          </span>
                        </div>
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-foreground truncate">
                          {isHindi ? fest.titleHi : fest.titleEn}
                        </p>
                        <p className="text-xs text-muted-foreground truncate">
                          {isHindi ? fest.pakshaMaasHi : fest.pakshaMaasEn}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* LIVE 12-RASHI DAILY RASHIFAL */}
      <section id="panchang-daily-rashifal" className="px-2 sm:px-0 pt-2 pb-4 space-y-3">
        <div>
          <h2 className="text-lg sm:text-xl font-extrabold text-foreground">
            {isHindi
              ? "आज का दैनिक राशिफल (12 राशियाँ)"
              : "Today's Daily Rashifal (12 Zodiac Signs)"}
          </h2>
          <p className="text-xs font-semibold text-primary">
            {isHindi
              ? "किसी भी राशि पर टैप कर आज का स्वास्थ्य, करियर/धन, पारिवारिक भविष्य व शुभ समय देखें"
              : "Tap any Rashi for today's health, career, family outlook, lucky color & auspicious time"}
          </p>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-2">
          {RASHI_LIST.map((r) => {
            const isOpen = expandedRashiSlug === r.slug;
            return (
              <button
                key={r.slug}
                type="button"
                onClick={() => setExpandedRashiSlug(isOpen ? null : r.slug)}
                className={`rounded-2xl border px-2 py-2.5 flex flex-col items-center gap-1 transition-all cursor-pointer ${
                  isOpen
                    ? "bg-primary text-primary-foreground border-primary shadow-md scale-[1.02]"
                    : "bg-card text-foreground border-border hover:border-primary/50"
                }`}
              >
                <span className="text-xl leading-none">{r.symbol}</span>
                <span className="text-xs font-bold leading-tight">{r.hiName}</span>
                <span className={`text-[10px] ${isOpen ? "text-amber-100" : "text-muted-foreground"}`}>
                  {r.enName}
                </span>
              </button>
            );
          })}
        </div>

        {expandedRashiSlug && (() => {
          const activeMeta = RASHI_LIST.find((r) => r.slug === expandedRashiSlug) || RASHI_LIST[0];
          const rData = rashifalBySign[expandedRashiSlug];
          const isLoading = loadingRashiSlug === expandedRashiSlug && !rData;
          return (
            <div className="rounded-2xl bg-card border-2 border-primary/30 p-4 shadow-md space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-border pb-2.5">
                <div className="flex items-center gap-2.5">
                  <span className="w-10 h-10 rounded-full bg-primary/15 border border-primary/35 flex items-center justify-center text-xl">
                    {activeMeta.symbol}
                  </span>
                  <div>
                    <h3 className="text-sm sm:text-base font-extrabold text-foreground">
                      {activeMeta.hiName} राशिफल ({activeMeta.enName})
                    </h3>
                    <p className="text-[11px] text-muted-foreground">
                      {panchang.dateLabel} · स्वामी: {activeMeta.lord} · तत्व: {activeMeta.element}
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 px-2.5 py-0.5 text-[10px] font-bold shrink-0">
                  {rData?.source === "live-api" ? "Live Daily Horoscope" : "वैदिक गोचर"}
                </span>
              </div>

              {isLoading ? (
                <p className="text-xs text-muted-foreground py-3 text-center">
                  {isHindi ? "आज का राशिफल लोड हो रहा है..." : "Loading today's Rashifal..."}
                </p>
              ) : rData ? (
                <div className="space-y-2.5 text-xs sm:text-sm">
                  <p className="text-foreground leading-relaxed font-medium">{rData.overviewHi}</p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div className="rounded-xl bg-muted/60 border border-border/70 p-2.5">
                      <p className="font-bold text-foreground mb-0.5">🌿 {isHindi ? "स्वास्थ्य" : "Health"}</p>
                      <p className="text-xs text-muted-foreground leading-snug">{rData.healthHi}</p>
                    </div>
                    <div className="rounded-xl bg-muted/60 border border-border/70 p-2.5">
                      <p className="font-bold text-foreground mb-0.5">💼 {isHindi ? "करियर व धन" : "Career & Wealth"}</p>
                      <p className="text-xs text-muted-foreground leading-snug">{rData.careerWealthHi}</p>
                    </div>
                    <div className="rounded-xl bg-muted/60 border border-border/70 p-2.5">
                      <p className="font-bold text-foreground mb-0.5">🏡 {isHindi ? "पारिवारिक जीवन" : "Family"}</p>
                      <p className="text-xs text-muted-foreground leading-snug">{rData.familyHi}</p>
                    </div>
                  </div>

                  {rData.englishForecast && (
                    <p className="text-xs text-muted-foreground italic border-l-2 border-primary/50 pl-2.5">
                      {rData.englishForecast}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                    <span className="rounded-full bg-primary/10 border border-primary/25 px-3 py-1 font-bold text-foreground">
                      🎨 {isHindi ? "शुभ रंग" : "Lucky Color"}: {rData.luckyColorHi}
                    </span>
                    <span className="rounded-full bg-primary/10 border border-primary/25 px-3 py-1 font-bold text-foreground">
                      🔢 {isHindi ? "शुभ अंक" : "Number"}: {rData.luckyNumber}
                    </span>
                    <span className="rounded-full bg-emerald-500/15 border border-emerald-500/30 px-3 py-1 font-bold text-emerald-700 dark:text-emerald-300">
                      ⏰ {isHindi ? "शुभ समय" : "Best Time"}: {rData.luckyTimeHi}
                    </span>
                  </div>
                </div>
              ) : null}
            </div>
          );
        })()}
      </section>
    </div>
  );

  return (
    <div className="min-h-dvh bg-background text-foreground pb-28 md:pb-16 overflow-x-hidden">
      <SEOHead
        title="Agra Daily Panchang, Rashifal, Ekadashi & Tithi Calendar (दैनिक पंचांग व राशिफल) | Kailash Mahadev Mandir"
        description="100% genuine astronomical Hindu Panchang & Full-Year 2025-2032 Tithi Calendar for Sikandra, Agra: Tithi, Shukla/Krishna Paksha, Purnimanta Maas, Sunrise, Sunset, Moonrise, Abhijit Muhurat, Rahu Kaal, Ekadashi & Daily Rashifal."
        keywords={[
          "Agra Panchang",
          "दैनिक आगरा पंचांग",
          "Aaj Ka Panchang Agra",
          "Aaj Ka Rashifal Hindi",
          "Ekadashi Calendar 2026 2027 Agra",
          "Kailash Mahadev Mandir Panchang",
        ]}
        canonical="/panchang"
        breadcrumbLabel="Agra Panchang & Rashifal"
        jsonLd={{
          "@context": "https://schema.org",
          "@type": "WebPage",
          name: "Agra Daily Hindu Panchang, Tithi Calendar & Daily Rashifal",
          url: "https://kailashmahadev.in/panchang",
          inLanguage: ["hi-IN", "en-IN"],
          description:
            "Genuine astronomical Panchang for Sikandra, Agra with live sunrise/sunset, Tithi, Paksha, Ekadashi, Rahu Kaal, and 12-Rashi Daily Horoscope.",
        }}
      />
      <Header />

      <main className="max-w-7xl mx-auto px-0 sm:px-6 pt-20 md:pt-24 space-y-4">
        {/* TOP STICKY PANCHANG SUB-HEADER BAR */}
        <header className="sticky top-16 md:top-20 z-30 bg-card/95 backdrop-blur-md border-y sm:border sm:rounded-2xl border-border px-4 py-2.5 flex items-center justify-between gap-2 shadow-sm">
          {detailedView ? (
            <button
              type="button"
              onClick={() => setDetailedView(false)}
              className="flex items-center gap-2 text-foreground font-bold text-base cursor-pointer lg:hidden"
            >
              <ArrowLeft className="h-5 w-5 text-primary" />
              <span>{isHindi ? "कैलेंडर पर लौटें" : "Back to Calendar"}</span>
            </button>
          ) : null}

          <div className={`flex items-center gap-2.5 min-w-0 ${detailedView ? "hidden lg:flex" : "flex"}`}>
            <Link
              to={user ? "/dashboard" : "/auth"}
              aria-label="Profile"
              className="w-8 h-8 rounded-full bg-primary/15 border border-primary/35 text-primary flex items-center justify-center shrink-0"
            >
              <User className="h-4 w-4" />
            </Link>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold leading-tight text-foreground">
                {isHindi ? "आगरा पंचांग एवं पर्व कैलेंडर" : "Agra Hindu Panchang & Festival Calendar"}
              </h1>
              <p className="text-[11px] text-muted-foreground truncate">
                {isHindi
                  ? `विक्रम संवत ${panchang.vikramSamvat} · संपूर्ण वर्ष पंचांग व राशिफल`
                  : `Vikram Samvat ${panchang.vikramSamvat} · ${panchang.hinduMaas} · Full-Year Calendar`}
              </p>
            </div>
          </div>

          <div translate="no" className="notranslate flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setLanguage(isHindi ? "en" : "hi")}
              aria-label="Toggle Panchang Language"
              className="h-7 rounded-full border border-primary/35 bg-primary/10 px-2.5 text-[11px] font-bold text-primary hover:bg-primary/20 cursor-pointer"
            >
              {isHindi ? "EN" : "हिं"}
            </button>
            <label className="flex items-center gap-1 rounded-full bg-background border border-border px-2.5 py-1 text-xs font-semibold text-foreground shadow-sm cursor-pointer">
              <MapPin className="h-3.5 w-3.5 text-primary" />
              <select
                aria-label="Select Panchang City"
                value={cityKey}
                onChange={(e) => setCityKey(e.target.value)}
                className="bg-transparent text-xs font-semibold focus:outline-none appearance-none pr-1 cursor-pointer"
              >
                {PANCHANG_CITIES.map((c) => (
                  <option key={c.key} value={c.key} className="bg-background text-foreground">
                    {isHindi ? c.hindiLabel.split(" ")[0] : c.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="h-3 w-3 text-muted-foreground pointer-events-none" />
            </label>
          </div>
        </header>

        {/* MOBILE / PWA LAYOUT (< lg): Sleek Sri Mandir Stacked Experience */}
        <div className="lg:hidden">
          {!detailedView ? (
            <div className="space-y-4 pb-6">
              <section className="bg-card px-3 py-3 border-b border-border">
                <div className="grid grid-cols-5 gap-2">
                  {QUICK_JUMPS.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => handleQuickJump(item.key)}
                      className="flex flex-col items-center gap-1.5 group cursor-pointer"
                    >
                      <div className="w-14 h-14 rounded-full bg-gradient-to-br from-amber-500/15 to-primary/15 border-2 border-primary/40 group-hover:border-primary flex items-center justify-center shadow-sm transition-transform group-active:scale-95">
                        <span className="text-2xl">{item.emoji}</span>
                      </div>
                      <span className="text-xs font-semibold text-foreground">
                        {isHindi ? item.labelHi : item.labelEn}
                      </span>
                    </button>
                  ))}
                </div>
              </section>
              {renderHeroCard()}
              {renderCalendarAndFestivals()}
            </div>
          ) : (
            <div className="p-4 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => shiftSelectedDay(-1)}
                  aria-label="Previous Day"
                  className="w-9 h-9 rounded-xl bg-card border border-border flex items-center justify-center shadow-sm cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <h2 className="text-base font-extrabold text-foreground">
                  {panchang.dateLabel}, {isHindi ? panchang.vaarHi : panchang.vaarEn}
                </h2>
                <button
                  type="button"
                  onClick={() => shiftSelectedDay(1)}
                  aria-label="Next Day"
                  className="w-9 h-9 rounded-xl bg-card border border-border flex items-center justify-center shadow-sm cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
              {renderHeroCard()}
              {renderDetailedPanels()}
            </div>
          )}
        </div>

        {/* DESKTOP RESPONSIVE 2-COLUMN DASHBOARD (lg+): Full-Width Structured Portal */}
        <div className="hidden lg:grid lg:grid-cols-12 lg:gap-6 lg:items-start">
          {/* Left Column: Selected Day Navigation, Hero Summary, Timings, Guidance & Full Table */}
          <div className="lg:col-span-5 space-y-4">
            <div className="flex items-center justify-between gap-2 bg-card border border-border rounded-2xl px-4 py-2.5 shadow-sm">
              <button
                type="button"
                onClick={() => shiftSelectedDay(-1)}
                aria-label="Previous Day"
                className="w-9 h-9 rounded-xl bg-background border border-border hover:bg-muted flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <div className="text-center">
                <p className="text-xs text-primary font-bold">
                  {isHindi ? "चयनित तिथि" : "Selected Date"}
                </p>
                <h2 className="text-base font-extrabold text-foreground">
                  {panchang.dateLabel}, {isHindi ? panchang.vaarHi : panchang.vaarEn}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => shiftSelectedDay(1)}
                aria-label="Next Day"
                className="w-9 h-9 rounded-xl bg-background border border-border hover:bg-muted flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            {renderHeroCard()}
            {renderDetailedPanels()}
          </div>

          {/* Right Column: Quick Jumps, Full-Width Calendar, Full-Year Festivals & 12-Rashi Rashifal */}
          <div className="lg:col-span-7 space-y-5">
            <section className="bg-card rounded-2xl px-4 py-3 border border-border shadow-sm">
              <div className="grid grid-cols-5 gap-3">
                {QUICK_JUMPS.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => handleQuickJump(item.key)}
                    className="flex flex-col items-center gap-1.5 group cursor-pointer"
                  >
                    <div className="w-14 h-14 rounded-full bg-gradient-to-br from-amber-500/15 to-primary/15 border-2 border-primary/40 group-hover:border-primary flex items-center justify-center shadow-sm transition-transform group-hover:scale-105">
                      <span className="text-2xl">{item.emoji}</span>
                    </div>
                    <span className="text-xs font-semibold text-foreground">
                      {isHindi ? item.labelHi : item.labelEn}
                    </span>
                  </button>
                ))}
              </div>
            </section>

            {renderCalendarAndFestivals()}
          </div>
        </div>

        <p className="text-center text-xs text-muted-foreground pt-2 pb-4 px-4">
          <Sun className="h-3.5 w-3.5 inline mr-1 text-primary" />
          {isHindi
            ? `दिखाया गया समय ${activeCity.label} के अनुसार है · `
            : `All astronomical timings computed for ${activeCity.label} · `}
          <Compass className="h-3.5 w-3.5 inline mx-1 text-primary" />
          Sikandra, Agra Coordinates ({activeCity.lat}°N, {activeCity.lng}°E)
        </p>
      </main>
    </div>
  );
};

export default PanchangPage;
