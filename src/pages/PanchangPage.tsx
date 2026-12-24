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
import {
  fetchAllPanchangOverrides,
  getAgraDailyPanchang,
  getMonthlyPanchangGrid,
  getUpcomingFestivals,
  PANCHANG_CITIES,
  type PanchangOverride,
  type UpcomingFestivalEntry,
} from "@/lib/panchang";
import { shareContentOrCard } from "@/lib/shareUtils";

type FestivalFilter = "all" | "important" | "ekadashi" | "purnima";

const MONTH_NAMES_HI = [
  "जनवरी", "फ़रवरी", "मार्च", "अप्रैल", "मई", "जून",
  "जुलाई", "अगस्त", "सितंबर", "अक्टूबर", "नवंबर", "दिसंबर",
];
const WEEKDAYS_SHORT_HI = ["रवि", "सोम", "मंगल", "बुध", "गुरु", "शुक्र", "शनि"];

const QUICK_JUMPS = [
  { key: "kaal", label: "काल", emoji: "⏳" },
  { key: "aacharan", label: "आचरण", emoji: "📜" },
  { key: "mantra", label: "मंत्र", emoji: "🕉️" },
  { key: "rashifal", label: "राशिफल", emoji: "☸️" },
  { key: "tyohar", label: "त्योहार", emoji: "🪔" },
] as const;

const FESTIVAL_FILTERS: Array<{ key: FestivalFilter; label: string; emoji: string }> = [
  { key: "all", label: "सभी त्योहार", emoji: "🛕" },
  { key: "important", label: "महत्वपूर्ण त्योहार", emoji: "🎉" },
  { key: "ekadashi", label: "एकादशी", emoji: "🙏" },
  { key: "purnima", label: "पूर्णिमा", emoji: "🌕" },
];

export const PanchangPage = () => {
  const { user } = useAuth();
  const initialToday = useMemo(() => getAgraDailyPanchang(new Date()), []);
  const [cityKey, setCityKey] = useState<string>("agra");
  const [selectedDateIso, setSelectedDateIso] = useState<string>(initialToday.dateIso);

  const [calYear, setCalYear] = useState<number>(initialToday.yearNumber);
  const [calMonth, setCalMonth] = useState<number>(
    Math.max(0, Number(initialToday.dateIso.split("-")[1]) - 1)
  );
  const [detailedView, setDetailedView] = useState<boolean>(false);
  const [festivalFilter, setFestivalFilter] = useState<FestivalFilter>("important");
  const [activeGuidanceKey, setActiveGuidanceKey] = useState<string | null>(null);
  const [dbOverrides, setDbOverrides] = useState<Record<string, PanchangOverride>>({});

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

  const monthGrid = useMemo(
    () => getMonthlyPanchangGrid(calYear, calMonth, cityKey, dbOverrides),
    [calMonth, calYear, cityKey, dbOverrides]
  );

  const firstWeekdayOffset = monthGrid[0]?.weekday ?? 0;

  const upcomingFestivals = useMemo(
    () => getUpcomingFestivals(new Date(), cityKey, dbOverrides, 100),
    [cityKey, dbOverrides]
  );

  const filteredFestivals = useMemo(() => {
    if (festivalFilter === "all") return upcomingFestivals;
    return upcomingFestivals.filter((f) => f.category === festivalFilter);
  }, [festivalFilter, upcomingFestivals]);

  const groupedFestivals = useMemo(() => {
    const map = new Map<string, UpcomingFestivalEntry[]>();
    filteredFestivals.forEach((f) => {
      const bucket = map.get(f.monthYearHeaderHi) || [];
      bucket.push(f);
      map.set(f.monthYearHeaderHi, bucket);
    });
    return Array.from(map.entries());
  }, [filteredFestivals]);

  const nextThisWeekFestival = upcomingFestivals[0] || null;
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
    } else {
      setDetailedView(true);
      setActiveGuidanceKey(key);
      window.setTimeout(() => {
        document.getElementById("panchang-guidance-list")?.scrollIntoView({ behavior: "smooth" });
      }, 120);
    }
  };

  return (
    <div className="min-h-dvh bg-[#F8F5F0] text-stone-900 pb-20 md:pb-10">
      <SEOHead
        title="Agra Daily Panchang, Ekadashi, Rahu Kaal & Tithi Calendar | Kailash Mahadev Mandir"
        description="Automated Hindu Panchang & Tithi Calendar calculated for Sikandra, Agra (27.2152° N, 77.9502° E): Sunrise, Sunset, Moonrise, Abhijit Muhurat, Rahu Kaal, Nakshatra, Yoga & Festivals."
        canonical="/panchang"
        breadcrumbLabel="Agra Panchang"
      />
      <div className="hidden md:block">
        <Header />
      </div>

      <main className="max-w-xl mx-auto md:pt-24">
        {/* TOP HEADER BAR (Sri Mandir Style) */}
        <header className="sticky top-0 z-30 bg-[#FDF8EE]/95 backdrop-blur-md border-b border-amber-200/70 px-4 py-2.5 flex items-center justify-between gap-2">
          {detailedView ? (
            <button
              type="button"
              onClick={() => setDetailedView(false)}
              className="flex items-center gap-2 text-stone-900 font-bold text-base cursor-pointer"
            >
              <ArrowLeft className="h-5 w-5" />
              <span>पंचांग विवरण</span>
            </button>
          ) : (
            <div className="flex items-center gap-2.5 min-w-0">
              <Link
                to={user ? "/dashboard" : "/auth"}
                aria-label="Profile"
                className="w-8 h-8 rounded-full bg-orange-500/15 border border-orange-500/30 text-[#B8461E] flex items-center justify-center shrink-0"
              >
                <User className="h-4 w-4" />
              </Link>
              <div className="min-w-0">
                <h1 className="text-base font-bold leading-tight">पंचांग</h1>
                <p className="text-[11px] text-stone-600 truncate">
                  हिंदू विक्रम संवत कैलेंडर प्रणाली · {panchang.vikramSamvat}
                </p>
              </div>
            </div>
          )}

          {/* City Selector Pill (Defaults to Agra) */}
          <div className="relative shrink-0">
            <label className="flex items-center gap-1 rounded-full bg-white border border-amber-300/80 px-2.5 py-1 text-xs font-semibold text-stone-800 shadow-sm cursor-pointer">
              <MapPin className="h-3.5 w-3.5 text-[#B8461E]" />
              <select
                aria-label="Select Panchang City"
                value={cityKey}
                onChange={(e) => setCityKey(e.target.value)}
                className="bg-transparent text-xs font-semibold focus:outline-none appearance-none pr-1 cursor-pointer"
              >
                {PANCHANG_CITIES.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="h-3 w-3 text-stone-500 pointer-events-none" />
            </label>
          </div>
        </header>

        {!detailedView ? (
          <div className="space-y-4 pb-6">
            {/* 1. TOP 5 QUICK-JUMP CIRCLES */}
            <section className="bg-white px-3 py-3 border-b border-stone-200/70">
              <div className="grid grid-cols-5 gap-2">
                {QUICK_JUMPS.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => handleQuickJump(item.key)}
                    className="flex flex-col items-center gap-1.5 group cursor-pointer"
                  >
                    <div className="w-14 h-14 rounded-full bg-gradient-to-br from-amber-50 to-orange-100 border-2 border-amber-300/80 group-hover:border-[#B8461E] flex items-center justify-center shadow-sm transition-transform group-active:scale-95">
                      <span className="text-2xl">{item.emoji}</span>
                    </div>
                    <span className="text-xs font-semibold text-stone-800">{item.label}</span>
                  </button>
                ))}
              </div>
            </section>

            {/* 2. TERRACOTTA TODAY HERO CARD */}
            <section className="bg-gradient-to-br from-[#B8461E] via-[#A93D18] to-[#8F2D0E] text-white px-4 py-4 shadow-md">
              <div className="flex items-start justify-between gap-3">
                <div className="text-center min-w-[76px]">
                  <p className="text-xs font-medium text-amber-100">{panchang.vaarHi}</p>
                  <p className="text-4xl font-extrabold leading-none my-1">{panchang.dayNumber}</p>
                  <p className="text-xs font-semibold text-amber-100">
                    {panchang.monthShort} {panchang.yearNumber}
                  </p>
                </div>

                <div className="w-px h-20 bg-white/25 self-center" />

                <div className="flex-1 min-w-0 space-y-1 text-xs sm:text-sm">
                  <p className="font-bold text-base leading-snug">
                    {panchang.pakshaHi} · {panchang.tithiHiOnly}
                  </p>
                  <p className="text-amber-100">{panchang.hinduMaasHi}</p>
                  <p className="text-amber-100">शक संवत {panchang.shakaSamvat}</p>
                  <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-amber-50">
                    <span>☀️ {panchang.sunrise}</span>
                    <span>🌙 {panchang.moonrise}</span>
                  </div>
                </div>
              </div>

              {/* Admin Festival Note Banner when set */}
              {(panchang.adminFestivalNote || panchang.parv.parvTitle) && (
                <div className="mt-3 rounded-xl bg-black/25 border border-amber-300/40 px-3 py-1.5 text-xs text-amber-100 flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-amber-300 shrink-0" />
                  <span className="truncate font-semibold">
                    {panchang.adminFestivalNote || panchang.parv.parvTitle}
                  </span>
                </div>
              )}

              {/* Full CTA Row + Green WhatsApp Share Button */}
              <div className="mt-3.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDetailedView(true)}
                  className="flex-1 h-10 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white text-sm font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <span>आज का पंचांग देखें</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="WhatsApp Share Panchang"
                  onClick={() => void handleSharePanchangWhatsApp()}
                  className="w-10 h-10 rounded-xl bg-[#25D366] hover:bg-[#1ebe5b] text-white flex items-center justify-center shadow cursor-pointer"
                >
                  <MessageCircle className="h-5 w-5" />
                </button>
              </div>

              {/* This Week Upcoming Festival Strip */}
              {nextThisWeekFestival && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDateIso(nextThisWeekFestival.dateIso);
                    setDetailedView(true);
                  }}
                  className="mt-3.5 w-full rounded-2xl bg-white text-stone-900 p-2.5 flex items-center justify-between gap-3 text-left shadow cursor-pointer hover:bg-amber-50 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="rounded-md bg-[#B8461E] text-white text-[10px] font-bold px-2 py-0.5 shrink-0">
                      इस सप्ताह
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-stone-900 truncate">
                        {nextThisWeekFestival.titleHi}
                      </p>
                      <p className="text-xs text-stone-500 truncate">
                        {nextThisWeekFestival.dayNum} {nextThisWeekFestival.monthShortHi} ·{" "}
                        {nextThisWeekFestival.endTimeLabel || nextThisWeekFestival.pakshaMaasHi}
                      </p>
                    </div>
                  </div>
                  <span className="w-7 h-7 rounded-full bg-orange-500 text-white flex items-center justify-center shrink-0">
                    <ChevronRight className="h-4 w-4" />
                  </span>
                </button>
              )}
            </section>

            {/* 3. INTERACTIVE 7-COLUMN HINDI TITHI CALENDAR GRID */}
            <section className="bg-white mx-0 sm:mx-3 sm:rounded-2xl border-y sm:border border-stone-200 overflow-hidden shadow-sm">
              <div className="flex items-center justify-between px-4 py-3 border-b border-stone-100">
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  aria-label="Previous Month"
                  className="w-8 h-8 rounded-lg border border-stone-200 hover:bg-stone-100 flex items-center justify-center cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <h2 className="text-base font-bold text-stone-900">
                  {MONTH_NAMES_HI[calMonth]} {calYear}
                </h2>
                <button
                  type="button"
                  onClick={() => shiftMonth(1)}
                  aria-label="Next Month"
                  className="w-8 h-8 rounded-lg border border-stone-200 hover:bg-stone-100 flex items-center justify-center cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-7 bg-[#FBF4EB] border-b border-stone-200 text-center text-xs font-bold py-2">
                {WEEKDAYS_SHORT_HI.map((dayLabel, idx) => (
                  <div
                    key={dayLabel}
                    className={idx === 0 ? "text-rose-700" : "text-stone-700"}
                  >
                    {dayLabel}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7">
                {Array.from({ length: firstWeekdayOffset }).map((_, emptyIdx) => (
                  <div
                    key={`empty-${emptyIdx}`}
                    className="h-14 border-b border-r border-stone-100 bg-stone-50/50"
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
                      className={`h-14 border-b border-r border-stone-100 p-1 flex flex-col justify-between text-left transition-colors cursor-pointer ${
                        isSelected
                          ? "bg-[#E66424] text-white"
                          : isSunday
                          ? "bg-rose-50/40 hover:bg-amber-50"
                          : "hover:bg-amber-50/70"
                      }`}
                    >
                      <div className="flex items-start justify-between w-full">
                        <span
                          className={`text-sm font-bold leading-none ${
                            isSelected
                              ? "text-white"
                              : isSunday
                              ? "text-rose-700"
                              : "text-stone-900"
                          }`}
                        >
                          {String(cell.day).padStart(2, "0")}
                        </span>
                        {badgeEmoji && (
                          <span className="text-[11px] leading-none">{badgeEmoji}</span>
                        )}
                      </div>
                      <span
                        className={`text-[9.5px] leading-tight truncate w-full ${
                          isSelected ? "text-amber-100 font-semibold" : "text-stone-500"
                        }`}
                      >
                        {cell.panchang.tithiHiOnly}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 4. FILTERABLE UPCOMING FESTIVALS (आने वाले त्योहार) */}
            <section id="panchang-upcoming-festivals" className="px-4 pt-2 space-y-3">
              {/* Filter Pills */}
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
                          ? "bg-[#D9531E] text-white border-[#D9531E] shadow-sm"
                          : "bg-white text-stone-700 border-stone-200 hover:border-amber-400"
                      }`}
                    >
                      <span>{f.emoji}</span>
                      <span>{f.label}</span>
                    </button>
                  );
                })}
              </div>

              <div>
                <h2 className="text-lg font-extrabold text-stone-900">आने वाले त्योहार</h2>
                <p className="text-xs font-semibold text-[#B8461E]">पारंपरिक विधि का पालन करें</p>
              </div>

              <div className="space-y-4">
                {groupedFestivals.map(([monthHeader, items]) => (
                  <div key={monthHeader} className="space-y-2">
                    <div className="flex items-center gap-3">
                      <div className="h-px flex-1 bg-stone-300" />
                      <span className="text-xs font-bold text-stone-500 italic">{monthHeader}</span>
                      <div className="h-px flex-1 bg-stone-300" />
                    </div>
                    <div className="space-y-2">
                      {items.map((fest) => (
                        <button
                          key={fest.id}
                          type="button"
                          onClick={() => {
                            setSelectedDateIso(fest.dateIso);
                            setDetailedView(true);
                          }}
                          className="w-full rounded-2xl bg-white border border-stone-200/80 p-3 flex items-center justify-between gap-3 text-left shadow-sm hover:border-amber-400 transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-12 rounded-xl overflow-hidden border border-stone-200 text-center shrink-0">
                              <div className={`${fest.badgeColorClass} text-white text-[10px] font-bold py-0.5`}>
                                {fest.vaarShortHi}
                              </div>
                              <div className="bg-white py-1 text-stone-900 leading-none">
                                <span className="text-sm font-extrabold">{fest.dayNum}</span>
                                <span className="text-[10px] ml-0.5 text-stone-500">{fest.monthShortHi}</span>
                              </div>
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-stone-900 truncate">{fest.titleHi}</p>
                              <p className="text-xs text-stone-500 truncate">{fest.pakshaMaasHi}</p>
                            </div>
                          </div>
                          <ChevronRight className="h-4 w-4 text-stone-400 shrink-0" />
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        ) : (
          /* DETAILED PANCHANG VIEW (Screenshots 13-15) */
          <div className="p-4 space-y-4">
            {/* Day Navigation */}
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => shiftSelectedDay(-1)}
                aria-label="Previous Day"
                className="w-9 h-9 rounded-xl bg-white border border-stone-200 flex items-center justify-center shadow-sm cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <h2 className="text-base font-extrabold text-stone-900">
                {panchang.dateLabel}, {panchang.vaarHi}
              </h2>
              <button
                type="button"
                onClick={() => shiftSelectedDay(1)}
                aria-label="Next Day"
                className="w-9 h-9 rounded-xl bg-white border border-stone-200 flex items-center justify-center shadow-sm cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            {/* Warm Summary Card with WhatsApp Button */}
            <div className="rounded-3xl bg-gradient-to-br from-[#FFF6EB] to-white border border-amber-200 p-4 shadow-sm space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="text-center min-w-[74px]">
                  <p className="text-xs font-bold text-[#B8461E]">{panchang.vaarHi}</p>
                  <p className="text-4xl font-black text-stone-900 leading-none my-1">
                    {panchang.dayNumber}
                  </p>
                  <p className="text-xs text-stone-600">
                    {panchang.monthShort} {panchang.yearNumber}
                  </p>
                </div>
                <div className="w-px h-20 bg-amber-200 self-center" />
                <div className="flex-1 text-xs sm:text-sm space-y-1 text-stone-700">
                  <p className="font-bold text-stone-900">
                    {panchang.pakshaHi} · {panchang.tithiHiOnly}
                  </p>
                  <p>{panchang.hinduMaasHi}</p>
                  <p>शक संवत {panchang.shakaSamvat}</p>
                  <div className="flex flex-wrap gap-3 text-xs pt-0.5">
                    <span>☀️ {panchang.sunrise}</span>
                    <span>🌙 {panchang.moonrise}</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void handleSharePanchangWhatsApp()}
                className="w-full h-10 rounded-xl bg-white border border-emerald-200 hover:bg-emerald-50 text-emerald-700 font-bold text-sm flex items-center justify-center gap-2 shadow-sm cursor-pointer"
              >
                <MessageCircle className="h-4 w-4 text-[#25D366]" />
                व्हाट्सएप पर शेयर करें
              </button>
            </div>

            {/* 4-Column Sun & Moon Celestial Grid */}
            <div className="rounded-2xl bg-white border border-stone-200 p-3 grid grid-cols-4 gap-2 text-center shadow-sm">
              <div>
                <p className="text-lg">☀️</p>
                <p className="text-[11px] font-bold text-stone-700">सूर्योदय</p>
                <p className="text-xs font-semibold text-stone-600">{panchang.sunrise}</p>
              </div>
              <div>
                <p className="text-lg">🌅</p>
                <p className="text-[11px] font-bold text-stone-700">सूर्यास्त</p>
                <p className="text-xs font-semibold text-stone-600">{panchang.sunset}</p>
              </div>
              <div>
                <p className="text-lg">🌙</p>
                <p className="text-[11px] font-bold text-stone-700">चंद्रोदय</p>
                <p className="text-xs font-semibold text-stone-600">{panchang.moonrise}</p>
              </div>
              <div>
                <p className="text-lg">🌒</p>
                <p className="text-[11px] font-bold text-stone-700">चंद्रास्त</p>
                <p className="text-xs font-semibold text-stone-600">{panchang.moonset}</p>
              </div>
            </div>

            {/* Spiritual Guidance Section */}
            <div id="panchang-guidance-list" className="rounded-3xl bg-[#FAF1E4] border border-amber-200/80 p-4 space-y-2.5">
              <div>
                <p className="text-xs font-bold text-[#B8461E]">{panchang.tithiHiOnly} के लिए अनुष्ठान</p>
                <h3 className="text-base font-extrabold text-stone-900">आध्यात्मिक मार्गदर्शन</h3>
              </div>

              {[
                {
                  key: "darshanam",
                  icon: "🛕",
                  title: "दर्शनम्",
                  subtitle: "आज के देवता की पूजा करें",
                  detail: `आज ${panchang.vaarHi} को बाबा कैलाश महादेव के युगल शिवलिंगों का जलाभिषेक एवं पुष्प अर्पण विशेष पुण्यदायी है।`,
                  link: "/online-puja",
                },
                {
                  key: "mantra",
                  icon: "📿",
                  title: "शुभ मंत्र",
                  subtitle: "आशीर्वाद के लिए पवित्र मंत्र",
                  detail: panchang.shivaMantra,
                },
                {
                  key: "aacharan",
                  icon: "📜",
                  title: "आचारम्",
                  subtitle: "दैनिक अनुष्ठान - क्या करें और क्या न करें",
                  detail: `शुभ अभिजीत मुहूर्त (${panchang.abhijitMuhurat}) में संकल्प एवं दान करें। राहु काल (${panchang.rahuKaal}) में नवीन शुभ कार्य टालें।`,
                },
                {
                  key: "rashifal",
                  icon: "☸️",
                  title: "राशि फलम्",
                  subtitle: `आज की चंद्र राशि: ${panchang.rashiHi}`,
                  detail: `${panchang.rashiHi} चंद्र राशि व ${panchang.nakshatraHi} नक्षत्र में भगवान शिव का ध्यान मन को शांति और सकारात्मक ऊर्जा प्रदान करता है।`,
                },
              ].map((card) => {
                const isOpen = activeGuidanceKey === card.key;
                return (
                  <div
                    key={card.key}
                    className="rounded-2xl bg-white border border-stone-200/70 p-3 shadow-sm"
                  >
                    <button
                      type="button"
                      onClick={() => setActiveGuidanceKey(isOpen ? null : card.key)}
                      className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-xl">
                          {card.icon}
                        </span>
                        <div>
                          <p className="text-sm font-bold text-stone-900">{card.title}</p>
                          <p className="text-xs text-stone-500">{card.subtitle}</p>
                        </div>
                      </div>
                      <span className="w-7 h-7 rounded-full bg-orange-500 text-white flex items-center justify-center shrink-0">
                        <ChevronRight className={`h-4 w-4 transition-transform ${isOpen ? "rotate-90" : ""}`} />
                      </span>
                    </button>
                    {isOpen && (
                      <div className="mt-2.5 pt-2.5 border-t border-stone-100 text-xs text-stone-700 space-y-2">
                        <p>{card.detail}</p>
                        {card.link && (
                          <Link
                            to={card.link}
                            className="inline-flex items-center gap-1 text-[#B8461E] font-bold hover:underline"
                          >
                            ऑनलाइन मंदिर पूजा खोलें <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* शुभ / अशुभ समय Cards */}
            <div id="panchang-muhurat-kaal" className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-[#B8461E]">पंचांग जानकारी</p>
                  <h3 className="text-lg font-extrabold text-stone-900">महत्वपूर्ण समय</h3>
                </div>
                <button
                  type="button"
                  onClick={() => void handleSharePanchangWhatsApp()}
                  className="rounded-full bg-white border border-stone-200 px-3 py-1 text-xs font-bold text-emerald-700 flex items-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <MessageCircle className="h-3.5 w-3.5 text-[#25D366]" />
                  शेयर करें
                </button>
              </div>

              {/* Green Auspicious Card */}
              <div className="rounded-2xl bg-[#EEF8F2] border border-emerald-200 p-4 space-y-2">
                <p className="text-sm font-bold text-stone-900 flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 text-emerald-700" /> शुभ समय
                </p>
                <div className="border-t border-dashed border-emerald-200 pt-2 flex flex-wrap justify-between gap-3 text-sm">
                  <div>
                    <p className="font-bold text-emerald-800">अभिजीत मुहूर्त</p>
                    <p className="font-semibold text-stone-800">{panchang.abhijitMuhurat}</p>
                  </div>
                  <div>
                    <p className="font-bold text-emerald-800">प्रदोष काल (शिव पूजा)</p>
                    <p className="font-semibold text-stone-800">{panchang.pradoshKaal}</p>
                  </div>
                </div>
              </div>

              {/* Soft Red Inauspicious Card */}
              <div className="rounded-2xl bg-[#FDF2F2] border border-rose-200 p-4 space-y-2">
                <p className="text-sm font-bold text-stone-900 flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-rose-700" /> अशुभ समय
                </p>
                <div className="border-t border-dashed border-rose-200 pt-2 grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="font-bold text-rose-800">राहु काल</p>
                    <p className="font-semibold text-stone-800">{panchang.rahuKaal}</p>
                  </div>
                  <div>
                    <p className="font-bold text-rose-800">यमगंड काल</p>
                    <p className="font-semibold text-stone-800">{panchang.yamagandaKaal}</p>
                  </div>
                  <div className="col-span-2">
                    <p className="font-bold text-rose-800">गुलिक काल</p>
                    <p className="font-semibold text-stone-800">{panchang.gulikaKaal}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* विस्तृत पंचांग Table */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-[#B8461E]">पंचांग जानकारी</p>
                  <h3 className="text-lg font-extrabold text-stone-900">विस्तृत पंचांग</h3>
                </div>
                <button
                  type="button"
                  onClick={() => void handleSharePanchangWhatsApp()}
                  className="rounded-full bg-white border border-stone-200 px-3 py-1 text-xs font-bold text-emerald-700 flex items-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <MessageCircle className="h-3.5 w-3.5 text-[#25D366]" />
                  शेयर करें
                </button>
              </div>

              <div className="rounded-2xl bg-white border border-stone-200 divide-y divide-stone-100 shadow-sm">
                {[
                  { label: "तिथि", value: `${panchang.pakshaHi} ${panchang.tithiHiOnly}`, sub: panchang.tithiEndTime },
                  { label: "पक्ष", value: panchang.pakshaHi },
                  { label: "नक्षत्र", value: panchang.nakshatraHi, sub: panchang.nakshatraEndTime },
                  { label: "योग", value: panchang.yogaHi, sub: panchang.yogaEndTime },
                  { label: "करण", value: panchang.karanaHi, sub: panchang.karanaEndTime },
                  { label: "चंद्र मास", value: panchang.lunarMaasHi },
                  { label: "राशि", value: panchang.rashiHi },
                  { label: "पूर्णिमांत मास", value: panchang.hinduMaasHi },
                  { label: "संवत्सर", value: panchang.samvatsaraHi },
                ].map((row) => (
                  <div key={row.label} className="px-4 py-3 flex items-start justify-between gap-4 text-sm">
                    <span className="text-stone-500 font-medium">{row.label}</span>
                    <div className="text-right">
                      <p className="font-bold text-stone-900">{row.value}</p>
                      {row.sub && <p className="text-xs italic text-stone-500">{row.sub}</p>}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <p className="text-center text-xs text-stone-500 pt-2">
              <Sun className="h-3.5 w-3.5 inline mr-1 text-amber-600" />
              दिखाया गया समय {activeCity.label} के अनुसार है ·{" "}
              <Compass className="h-3.5 w-3.5 inline mx-1 text-amber-600" />
              Sikandra, Agra Coordinates ({activeCity.lat}°N, {activeCity.lng}°E)
            </p>
          </div>
        )}
      </main>
    </div>
  );
};

export default PanchangPage;
