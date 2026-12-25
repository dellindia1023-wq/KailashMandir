import * as Astronomy from "astronomy-engine";
import { supabase } from "@/integrations/supabase/client";
import { readSwrCache, writeSwrCache } from "@/lib/sanctumDefaults";
import {
  isOptionalEndpointMissing,
  markOptionalEndpointMissingIf404,
} from "@/lib/supabaseTableAvailability";

export interface PanchangCityOption {
  key: string;
  label: string;
  hindiLabel: string;
  lat: number;
  lng: number;
  elevationMeters: number;
}

export const PANCHANG_CITIES: PanchangCityOption[] = [
  { key: "agra", label: "Agra", hindiLabel: "आगरा (सिकंदरा)", lat: 27.2152, lng: 77.9502, elevationMeters: 171 },
  { key: "mathura", label: "Mathura", hindiLabel: "मथुरा", lat: 27.4924, lng: 77.6737, elevationMeters: 174 },
  { key: "vrindavan", label: "Vrindavan", hindiLabel: "वृंदावन", lat: 27.5806, lng: 77.7006, elevationMeters: 170 },
  { key: "varanasi", label: "Varanasi", hindiLabel: "काशी (वाराणसी)", lat: 25.3176, lng: 82.9739, elevationMeters: 81 },
  { key: "delhi", label: "New Delhi", hindiLabel: "नई दिल्ली", lat: 28.6139, lng: 77.209, elevationMeters: 216 },
  { key: "jaipur", label: "Jaipur", hindiLabel: "जयपुर", lat: 26.9124, lng: 75.7873, elevationMeters: 431 },
];

export const AGRA_COORDS = {
  lat: 27.2152,
  lng: 77.9502,
  elevationMeters: 171,
  timezone: "Asia/Kolkata",
  timezoneOffsetHours: 5.5,
};

export interface PanchangOverride {
  id?: string;
  override_date: string;
  festival_note: string;
  special_muhurat?: string | null;
  is_active: boolean;
}

export interface ParvAlertInfo {
  isParv: boolean;
  isSomwar: boolean;
  isPradosh: boolean;
  isShivratri: boolean;
  isAmavasya: boolean;
  isPurnima: boolean;
  isEkadashi: boolean;
  parvTitle: string | null;
  parvSubtitle: string | null;
}

export interface DailyPanchang {
  dateIso: string;
  dateLabel: string;
  dayNumber: number;
  monthShort: string;
  yearNumber: number;
  cityLabel: string;
  vikramSamvat: number;
  shakaSamvat: number;
  samvatsaraHi: string;
  samvatsaraEn: string;
  hinduMaas: string;
  hinduMaasHi: string;
  lunarMaasHi: string;
  vaar: string;
  vaarEn: string;
  vaarHi: string;
  paksha: string;
  pakshaHi: string;
  tithi: string;
  tithiNameOnly: string;
  tithiHiOnly: string;
  tithiEndTime: string;
  tithiIndex: number;
  nakshatra: string;
  nakshatraHi: string;
  nakshatraEndTime: string;
  yoga: string;
  yogaHi: string;
  yogaEndTime: string;
  karana: string;
  karanaHi: string;
  karanaEndTime: string;
  rashiHi: string;
  rashiEn: string;
  sunSidLon: number;
  brahmaMuhurta: string;
  abhijitMuhurat: string;
  pradoshKaal: string;
  sunrise: string;
  sunset: string;
  moonrise: string;
  moonset: string;
  rahuKaal: string;
  yamagandaKaal: string;
  gulikaKaal: string;
  shivaMantra: string;
  ribbonLineHi: string;
  ribbonLineEn: string;
  parv: ParvAlertInfo;
  adminFestivalNote?: string | null;
  adminSpecialMuhurat?: string | null;
}

export interface UpcomingFestivalEntry {
  id: string;
  dateIso: string;
  dayNum: string;
  monthShortHi: string;
  monthShortEn: string;
  monthYearHeaderHi: string;
  monthYearHeaderEn: string;
  vaarShortHi: string;
  vaarShortEn: string;
  badgeColorClass: string;
  titleHi: string;
  titleEn: string;
  pakshaMaasHi: string;
  pakshaMaasEn: string;
  category: "important" | "ekadashi" | "purnima" | "amavasya" | "pradosh" | "shivratri" | "chaturthi";
  endTimeLabel?: string;
}

const VAAR_NAMES = [
  "Ravivaar (Sunday)",
  "Somvaar (Monday · Shiva Day)",
  "Mangalvaar (Tuesday)",
  "Budhvaar (Wednesday)",
  "Guruvaar (Thursday)",
  "Shukravaar (Friday)",
  "Shanivaar (Saturday)",
];

const VAAR_NAMES_HI = [
  "रविवार", "सोमवार", "मंगलवार", "बुधवार", "गुरुवार", "शुक्रवार", "शनिवार",
];

// 1-indexed 8 daytime segments between Sunrise & Sunset
const RAHU_KAAL_SEGMENT: Record<number, number> = {
  0: 8, 1: 2, 2: 7, 3: 5, 4: 6, 5: 4, 6: 3,
};
const YAMAGANDA_SEGMENT: Record<number, number> = {
  0: 5, 1: 4, 2: 3, 3: 2, 4: 1, 5: 7, 6: 6,
};
const GULIKA_SEGMENT: Record<number, number> = {
  0: 7, 1: 6, 2: 5, 3: 4, 4: 3, 5: 2, 6: 1,
};

const TITHI_NAMES = [
  "Pratipada", "Dwitiya", "Tritiya", "Chaturthi", "Panchami",
  "Shashthi", "Saptami", "Ashtami", "Navami", "Dashami",
  "Ekadashi", "Dwadashi", "Trayodashi", "Chaturdashi",
];

const TITHI_NAMES_HI = [
  "प्रतिपदा", "द्वितीया", "तृतीया", "चतुर्थी", "पञ्चमी",
  "षष्ठी", "सप्तमी", "अष्टमी", "नवमी", "दशमी",
  "एकादशी", "द्वादशी", "त्रयोदशी", "चतुर्दशी",
];

export const NAKSHATRA_OPTIONS = [
  "Ashwini", "Bharani", "Krittika", "Rohini", "Mrigashira", "Ardra",
  "Punarvasu", "Pushya", "Ashlesha", "Magha", "Purva Phalguni", "Uttara Phalguni",
  "Hasta", "Chitra", "Swati", "Vishakha", "Anuradha", "Jyeshtha",
  "Mula", "Purva Ashadha", "Uttara Ashadha", "Shravana", "Dhanishta",
  "Shatabhisha", "Purva Bhadrapada", "Uttara Bhadrapada", "Revati",
];

const NAKSHATRA_NAMES_HI = [
  "अश्विनी", "भरणी", "कृत्तिका", "रोहिणी", "मृगशिरा", "आर्द्रा",
  "पुनर्वसु", "पुष्य", "अश्लेषा", "मघा", "पूर्वा फाल्गुनी", "उत्तरा फाल्गुनी",
  "हस्त", "चित्रा", "स्वाती", "विशाखा", "अनुराधा", "ज्येष्ठा",
  "मूल", "पूर्वाषाढ़ा", "उत्तराषाढ़ा", "श्रवण", "धनिष्ठा",
  "शतभिषा", "पूर्वा भाद्रपद", "उत्तरा भाद्रपद", "रेवती",
];

const YOGA_NAMES = [
  "Vishkambha", "Priti", "Ayushman", "Saubhagya", "Shobhana", "Atiganda",
  "Sukarma", "Dhriti", "Shula", "Ganda", "Vriddhi", "Dhruva", "Vyaghata",
  "Harshana", "Vajra", "Siddhi", "Vyatipata", "Variyan", "Parigha", "Shiva",
  "Siddha", "Sadhya", "Shubha", "Shukla", "Brahma", "Indra", "Vaidhriti",
];

const YOGA_NAMES_HI = [
  "विष्कम्भ", "प्रीति", "आयुष्मान्", "सौभाग्य", "शोभन", "अतिगण्ड",
  "सुकर्मा", "धृति", "शूल", "गण्ड", "वृद्धि", "ध्रुव", "व्याघात",
  "हर्षण", "वज्र", "सिद्धि", "व्यतीपात", "वरीयान्", "परिघ", "शिव",
  "सिद्ध", "साध्य", "शुभ", "शुक्ल", "ब्रह्म", "इन्द्र", "वैधृति",
];

const CHARA_KARANA_CYCLE = [
  "Bava", "Balava", "Kaulava", "Taitila", "Gara", "Vanija", "Vishti (Bhadra)",
];

const KARANA_NAMES_HI: Record<string, string> = {
  Kimstughna: "किंस्तुघ्न",
  Bava: "बव",
  Balava: "बालव",
  Kaulava: "कौलव",
  Taitila: "तैतिल",
  Gara: "गर",
  Vanija: "वणिज",
  "Vishti (Bhadra)": "विष्टि (भद्रा)",
  Shakuni: "शकुनि",
  Chatushpada: "चतुष्पाद",
  Naga: "नाग",
};

const RASHI_NAMES_HI = [
  "मेष", "वृषभ", "मिथुन", "कर्क", "सिंह", "कन्या",
  "तुला", "वृश्चिक", "धनु", "मकर", "कुंभ", "मीन",
];

const RASHI_NAMES_EN = [
  "Mesha (Aries)", "Vrishabha (Taurus)", "Mithuna (Gemini)", "Karka (Cancer)",
  "Simha (Leo)", "Kanya (Virgo)", "Tula (Libra)", "Vrishchika (Scorpio)",
  "Dhanu (Sagittarius)", "Makara (Capricorn)", "Kumbha (Aquarius)", "Meena (Pisces)",
];

const VAAR_NAMES_EN = [
  "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday",
];

const HINDU_MAAS_BY_ZODIAC = [
  "Vaishakha", "Jyeshtha", "Ashadha", "Shravana",
  "Bhadrapada", "Ashwin", "Kartika", "Margashirsha",
  "Pausha", "Magha", "Phalguna", "Chaitra",
];

const HINDU_MAAS_HI_BY_ZODIAC = [
  "वैशाख", "ज्येष्ठ", "आषाढ़", "श्रावण",
  "भाद्रपद", "आश्विन", "कार्तिक", "मार्गशीर्ष",
  "पौष", "माघ", "फाल्गुन", "चैत्र",
];

// 60-year Jovian Samvatsara cycle (1987 CE / Shaka 1909 = index 0 "प्रभव"; 2026 CE / Shaka 1948 = index 39 "पराभव")
const SAMVATSARA_NAMES_HI = [
  "प्रभव", "विभव", "शुक्ल", "प्रमोद", "प्रजापति", "अंगिरा", "श्रीमुख", "भाव", "युव", "धाता",
  "ईश्वर", "बहुधान्य", "प्रमाथी", "विक्रम", "वृष", "चित्रभानु", "सुभानु", "तारण", "पार्थिव", "व्यय",
  "सर्वजित", "सर्वधारी", "विरोधी", "विकृति", "खर", "नन्दन", "विजय", "जय", "मन्मथ", "दुर्मुख",
  "हेमलम्बी", "विलम्बी", "विकारी", "शार्वरी", "प्लव", "शुभकृत", "शोभकृत", "क्रोधी", "विश्वावसु", "पराभव",
  "प्लवंग", "कीलक", "सौम्य", "साधारण", "विरोधकृत", "परिधावी", "प्रमादी", "आनन्द", "राक्षस", "नल",
  "पिंगल", "कालयुक्त", "सिद्धार्थी", "रौद्र", "दुर्मति", "दुन्दुभि", "रुधिरोद्गारी", "रक्ताक्षी", "क्रोधन", "अक्षय",
];

const normalizeDeg = (deg: number) => ((deg % 360) + 360) % 360;

/**
 * Ensures Paksha is never duplicated (e.g. prevents "Shukla Paksha Shukla Paksha Trayodashi").
 */
export function formatPakshaTithi(paksha: string, tithi: string): string {
  const cleanPaksha = String(paksha || "").trim();
  const cleanTithi = String(tithi || "").trim();
  if (!cleanTithi) return cleanPaksha;
  if (/paksha/i.test(cleanTithi)) {
    // Strip any accidental leading duplicate words cleanly
    return cleanTithi
      .replace(/\b(Shukla|Krishna)\s+Paksha\s+(Shukla|Krishna)\s+Paksha\b/gi, "$1 Paksha")
      .trim();
  }
  return cleanPaksha ? `${cleanPaksha} ${cleanTithi}` : cleanTithi;
}

function getLahiriAyanamsaDeg(date: Date): number {
  const yearDecimal = date.getUTCFullYear() + date.getUTCMonth() / 12 + date.getUTCDate() / 365.25;
  return 23.85 + (yearDecimal - 2000) * 0.0139689;
}

function formatDateMinutesInIST(date: Date): string {
  return date.toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: AGRA_COORDS.timezone,
  }).toUpperCase();
}

function formatMinutesIST(totalMinutes: number): string {
  const wrapped = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  const p = h >= 12 ? "PM" : "AM";
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${p}`;
}

function resolveKaranaName(halfTithiIndex: number): string {
  // 60 half-tithis (6° elongation each) per lunar month
  if (halfTithiIndex === 0) return "Kimstughna";
  if (halfTithiIndex === 57) return "Shakuni";
  if (halfTithiIndex === 58) return "Chatushpada";
  if (halfTithiIndex === 59) return "Naga";
  return CHARA_KARANA_CYCLE[(halfTithiIndex - 1) % 7];
}

function findElementEndTime(
  startUtc: Date,
  getter: (d: Date) => number,
  initialVal: number
): string {
  const stepMs = 20 * 60 * 1000;
  for (let i = 1; i <= 96; i++) {
    const checkDate = new Date(startUtc.getTime() + i * stepMs);
    if (getter(checkDate) !== initialVal) {
      // Binary refine to within ~2 minutes
      let lo = startUtc.getTime() + (i - 1) * stepMs;
      let hi = checkDate.getTime();
      for (let b = 0; b < 4; b++) {
        const mid = Math.floor((lo + hi) / 2);
        if (getter(new Date(mid)) === initialVal) lo = mid;
        else hi = mid;
      }
      return `${formatDateMinutesInIST(new Date(hi))} तक`;
    }
  }
  return "रात्रि पर्यंत";
}

const PANCHANG_DAY_CACHE = new Map<string, DailyPanchang>();

/**
 * 100% Automated Agra Hindu Panchang Engine via astronomy-engine
 * Default Coordinates: Kailash Mahadev Mandir, Sikandra, Agra (27.2152° N, 77.9502° E, Asia/Kolkata)
 */
export function getAgraDailyPanchang(
  referenceDate = new Date(),
  override?: PanchangOverride | null,
  cityKey = "agra"
): DailyPanchang {
  const city =
    PANCHANG_CITIES.find((c) => c.key === cityKey) || PANCHANG_CITIES[0];
  // Pure timezone-agnostic IST conversion using UTC getters so dayNumber & dateLabel never drift across timezones
  const istShifted = new Date(referenceDate.getTime() + AGRA_COORDS.timezoneOffsetHours * 3600000);

  const year = istShifted.getUTCFullYear();
  const month = istShifted.getUTCMonth();
  const day = istShifted.getUTCDate();
  const weekday = istShifted.getUTCDay();
  const dateIso = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

  const activeOverrideKey =
    override && override.is_active && override.override_date === dateIso
      ? `${override.festival_note || ""}|${override.special_muhurat || ""}`
      : "";
  const cacheKey = `${dateIso}:${city.key}:${activeOverrideKey}`;
  const cachedDay = PANCHANG_DAY_CACHE.get(cacheKey);
  if (cachedDay) return cachedDay;

  const observer = new Astronomy.Observer(
    city.lat,
    city.lng,
    city.elevationMeters
  );
  // Start of IST day in UTC (~00:00 IST = previous day 18:30 UTC)
  const istMidnightUtc = new Date(Date.UTC(year, month, day, 0, 0, 0) - 5.5 * 3600000);
  const riseInfo = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, +1, istMidnightUtc, 2);
  const setInfo = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, -1, istMidnightUtc, 2);
  const getIstDateIso = (d: Date) => {
    const istD = new Date(d.getTime() + 5.5 * 3600000);
    return `${istD.getUTCFullYear()}-${String(istD.getUTCMonth() + 1).padStart(2, "0")}-${String(istD.getUTCDate()).padStart(2, "0")}`;
  };

  const moonRiseCandidates = [
    Astronomy.SearchRiseSet(Astronomy.Body.Moon, observer, +1, istMidnightUtc, 2),
    Astronomy.SearchRiseSet(Astronomy.Body.Moon, observer, +1, new Date(istMidnightUtc.getTime() - 86400000), 2),
  ].filter(Boolean);
  const moonSetCandidates = [
    Astronomy.SearchRiseSet(Astronomy.Body.Moon, observer, -1, istMidnightUtc, 2),
    Astronomy.SearchRiseSet(Astronomy.Body.Moon, observer, -1, new Date(istMidnightUtc.getTime() - 86400000), 2),
  ].filter(Boolean);

  const exactMoonRise = moonRiseCandidates.find((r) => r && getIstDateIso(r.date) === dateIso) || null;
  const exactMoonSet = moonSetCandidates.find((r) => r && getIstDateIso(r.date) === dateIso) || null;

  const sunriseUtc = riseInfo?.date || new Date(Date.UTC(year, month, day, 0, 30, 0));
  const sunsetUtc = setInfo?.date || new Date(Date.UTC(year, month, day, 12, 15, 0));

  const getIstMinOfDay = (d: Date) => {
    const istMs = d.getTime() + 5.5 * 3600000;
    const istD = new Date(istMs);
    return istD.getUTCHours() * 60 + istD.getUTCMinutes();
  };

  const sunriseMin = getIstMinOfDay(sunriseUtc);
  let sunsetMin = getIstMinOfDay(sunsetUtc);
  if (sunsetMin <= sunriseMin) sunsetMin += 720;
  const solarNoonMin = Math.round((sunriseMin + sunsetMin) / 2);

  const computeAt = (d: Date) => {
    const sunEcl = Astronomy.SunPosition(d);
    const moonEcl = Astronomy.EclipticGeoMoon(d);
    const ay = getLahiriAyanamsaDeg(d);
    const sLon = normalizeDeg(sunEcl.elon - ay);
    const mLon = normalizeDeg(moonEcl.lon - ay);
    const elong = normalizeDeg(mLon - sLon);
    return {
      sunSidLon: sLon,
      moonSidLon: mLon,
      tithiIdx: Math.floor(elong / 12) % 30,
      halfTithiIdx: Math.floor(elong / 6) % 60,
      nakIdx: Math.floor(mLon / (360 / 27)) % 27,
      yogaIdx: Math.floor(normalizeDeg(sLon + mLon) / (360 / 27)) % 27,
    };
  };

  const morningAst = computeAt(sunriseUtc);
  const tithiIndex = morningAst.tithiIdx;
  const halfTithiIndex = morningAst.halfTithiIdx;
  const paksha = tithiIndex < 15 ? "Shukla Paksha" : "Krishna Paksha";
  const pakshaHi = tithiIndex < 15 ? "शुक्ल पक्ष" : "कृष्ण पक्ष";
  const pakshaTithi = tithiIndex % 15;
  const tithiNameOnly =
    pakshaTithi === 14
      ? tithiIndex === 14
        ? "Purnima"
        : "Amavasya"
      : TITHI_NAMES[pakshaTithi];
  const tithiHiOnly =
    pakshaTithi === 14
      ? tithiIndex === 14
        ? "पूर्णिमा"
        : "अमावस्या"
      : TITHI_NAMES_HI[pakshaTithi];
  const fullTithi = formatPakshaTithi(paksha, tithiNameOnly);

  const nakIndex = morningAst.nakIdx;
  const yogaIndex = morningAst.yogaIdx;
  const karana = resolveKaranaName(halfTithiIndex);
  const karanaHi = KARANA_NAMES_HI[karana] || karana;
  const moonRashiIdx = Math.floor(morningAst.moonSidLon / 30) % 12;

  const tithiEndTime = findElementEndTime(sunriseUtc, (d) => computeAt(d).tithiIdx, tithiIndex);
  const nakshatraEndTime = findElementEndTime(sunriseUtc, (d) => computeAt(d).nakIdx, nakIndex);
  const yogaEndTime = findElementEndTime(sunriseUtc, (d) => computeAt(d).yogaIdx, yogaIndex);
  const karanaEndTime = findElementEndTime(sunriseUtc, (d) => computeAt(d).halfTithiIdx, halfTithiIndex);

  // Exact Amanta Lunar Maas from preceding New Moon (Amavasya), then Purnimanta (+1 month during Krishna Paksha)
  const prevNewMoon = Astronomy.SearchMoonPhase(0, sunriseUtc, -35);
  const nextNewMoon = Astronomy.SearchMoonPhase(0, sunriseUtc, 35);
  const prevNmSunLon = prevNewMoon
    ? normalizeDeg(Astronomy.SunPosition(prevNewMoon.date).elon - getLahiriAyanamsaDeg(prevNewMoon.date))
    : morningAst.sunSidLon;
  const nextNmSunLon = nextNewMoon
    ? normalizeDeg(Astronomy.SunPosition(nextNewMoon.date).elon - getLahiriAyanamsaDeg(nextNewMoon.date))
    : morningAst.sunSidLon;
  const prevNmSign = Math.floor(prevNmSunLon / 30) % 12;
  const nextNmSign = Math.floor(nextNmSunLon / 30) % 12;
  const amantaMaasIdx = prevNmSign;
  const isAdhikMaas = prevNmSign === nextNmSign;
  const purnimantaMaasIdx = tithiIndex < 15 ? amantaMaasIdx : (amantaMaasIdx + 1) % 12;

  const hinduMaas = HINDU_MAAS_BY_ZODIAC[purnimantaMaasIdx];
  const hinduMaasHi = `${isAdhikMaas ? "अधिक " : ""}${HINDU_MAAS_HI_BY_ZODIAC[purnimantaMaasIdx]}`;
  const lunarMaasHi = `${isAdhikMaas ? "अधिक " : ""}${HINDU_MAAS_HI_BY_ZODIAC[amantaMaasIdx]}`;
  const isBeforeChaitraNewYear = month < 4 && amantaMaasIdx >= 7 && amantaMaasIdx < 11;
  const vikramSamvat = year + (isBeforeChaitraNewYear ? 56 : 57);
  const shakaSamvat = vikramSamvat - 135;
  const samvatIdx = (((shakaSamvat - 1909) % 60) + 60) % 60;
  const samvatsaraNameHi = SAMVATSARA_NAMES_HI[samvatIdx] || "पराभव";

  // Dynamic Muhurat, Rahu Kaal, Yamaganda & Gulika Kaal derived from Agra's Sunrise/Sunset
  const daylightMin = Math.max(540, sunsetMin - sunriseMin);
  const segMin = daylightMin / 8;
  const rahuStart = sunriseMin + (RAHU_KAAL_SEGMENT[weekday] - 1) * segMin;
  const yamaStart = sunriseMin + (YAMAGANDA_SEGMENT[weekday] - 1) * segMin;
  const gulikStart = sunriseMin + (GULIKA_SEGMENT[weekday] - 1) * segMin;

  const brahmaStart = sunriseMin - 96;
  const brahmaEnd = sunriseMin - 48;
  const abhijitStart = solarNoonMin - 24;
  const abhijitEnd = solarNoonMin + 24;
  const pradoshStart = sunsetMin - 24;
  const pradoshEnd = sunsetMin + 72;

  // Automatic Sacred Parv Detection (Somwar, Ekadashi, Pradosh Vrat, Shivratri, Amavasya, Purnima)
  const isSomwar = weekday === 1;
  const isEkadashi = pakshaTithi === 10;
  const isPradosh = pakshaTithi === 12;
  const isShivratri = tithiIndex === 28;
  const isAmavasya = tithiIndex === 29;
  const isPurnima = tithiIndex === 14;
  const activeParvs: string[] = [];
  if (isShivratri) activeParvs.push("Masik Shivratri Parv");
  if (isEkadashi) activeParvs.push("Ekadashi Vrat");
  if (isPradosh) activeParvs.push("Pradosh Vrat");
  if (isSomwar) activeParvs.push("Shravan/Somwar Shiva Day");
  if (isPurnima) activeParvs.push("Purnima Mahaparv");
  if (isAmavasya) activeParvs.push("Amavasya Snan-Daan");

  const parv: ParvAlertInfo = {
    isParv: activeParvs.length > 0,
    isSomwar,
    isPradosh,
    isShivratri,
    isAmavasya,
    isPurnima,
    isEkadashi,
    parvTitle: activeParvs.length > 0 ? activeParvs.join(" · ") : null,
    parvSubtitle: isShivratri
      ? "Special Nishita Kaal Rudrabhishek & Maha Mrityunjaya Parv at Kailash Mandir Agra"
      : isPradosh
        ? `Auspicious Pradosh Kaal Shiva Puja (${formatMinutesIST(pradoshStart)} – ${formatMinutesIST(pradoshEnd)})`
        : isSomwar
          ? "Baba Kailash Mahadev Somwar Jalabhishek & 108 Belpatra Samarpan"
          : isEkadashi
            ? "Pavitra Ekadashi Vrat · Shri Hari & Baba Mahadev Darshan"
            : isPurnima
              ? "Purnima Satyanarayan & Twin-Shivling Sandhya Shringar Darshan"
              : isAmavasya
                ? "Yamuna Tat Amavasya Pitru Tarpan & Shiva Abhishek"
                : null,
  };

  const activeOverride =
    override && override.is_active && override.override_date === dateIso ? override : null;

  const monthShort = MONTH_SHORT_EN[month] || "Jan";
  const vaarHi = VAAR_NAMES_HI[weekday];
  const vaarEn = VAAR_NAMES_EN[weekday];

  const result: DailyPanchang = {
    dateIso,
    dateLabel: `${day} ${monthShort} ${year}`,
    dayNumber: day,
    monthShort,
    yearNumber: year,
    cityLabel: city.label,
    vikramSamvat,
    shakaSamvat,
    samvatsaraHi: `शक संवत ${shakaSamvat} (${samvatsaraNameHi})`,
    samvatsaraEn: `Shaka Samvat ${shakaSamvat}`,
    hinduMaas,
    hinduMaasHi,
    lunarMaasHi,
    vaar: VAAR_NAMES[weekday],
    vaarEn,
    vaarHi,
    paksha,
    pakshaHi,
    tithi: fullTithi,
    tithiNameOnly,
    tithiHiOnly,
    tithiEndTime,
    tithiIndex,
    nakshatra: NAKSHATRA_OPTIONS[nakIndex],
    nakshatraHi: NAKSHATRA_NAMES_HI[nakIndex],
    nakshatraEndTime,
    yoga: YOGA_NAMES[yogaIndex],
    yogaHi: YOGA_NAMES_HI[yogaIndex],
    yogaEndTime,
    karana,
    karanaHi,
    karanaEndTime,
    rashiHi: RASHI_NAMES_HI[moonRashiIdx],
    rashiEn: RASHI_NAMES_EN[moonRashiIdx],
    sunSidLon: morningAst.sunSidLon,
    brahmaMuhurta: `${formatMinutesIST(brahmaStart)} – ${formatMinutesIST(brahmaEnd)}`,
    abhijitMuhurat: `${formatMinutesIST(abhijitStart)} – ${formatMinutesIST(abhijitEnd)}`,
    pradoshKaal: `${formatMinutesIST(pradoshStart)} – ${formatMinutesIST(pradoshEnd)}`,
    sunrise: formatDateMinutesInIST(sunriseUtc),
    sunset: formatDateMinutesInIST(sunsetUtc),
    moonrise: exactMoonRise ? formatDateMinutesInIST(exactMoonRise.date) : "— (अगले दिन)",
    moonset: exactMoonSet ? formatDateMinutesInIST(exactMoonSet.date) : "— (अगले दिन)",
    rahuKaal: `${formatMinutesIST(rahuStart)} – ${formatMinutesIST(rahuStart + segMin)}`,
    yamagandaKaal: `${formatMinutesIST(yamaStart)} – ${formatMinutesIST(yamaStart + segMin)}`,
    gulikaKaal: `${formatMinutesIST(gulikStart)} – ${formatMinutesIST(gulikStart + segMin)}`,
    shivaMantra:
      isShivratri
        ? "ॐ नमः शिवाय · शिवरात्रि निशिता मंत्र"
        : isSomwar
          ? "ॐ नमः शिवाय · सोमवार रुद्राभिषेक विशेष"
          : isPradosh
            ? "ॐ नमः शिवाय · प्रदोष व्रत पुण्य काल"
            : isPurnima
              ? "ॐ सोमेश्वराय नमः · पूर्णिमा विशेष"
              : "ॐ त्र्यम्बकं यजामहे सुगन्धिं पुष्टिवर्धनम्",
    ribbonLineHi: `॥ ${vaarHi}, ${hinduMaasHi} ${pakshaHi}, ${tithiHiOnly} ॥`,
    ribbonLineEn: `॥ ${vaarEn}, ${hinduMaas} ${fullTithi} ॥`,
    parv,
    adminFestivalNote: activeOverride?.festival_note || null,
    adminSpecialMuhurat: activeOverride?.special_muhurat || null,
  };
  if (PANCHANG_DAY_CACHE.size > 400) PANCHANG_DAY_CACHE.clear();
  PANCHANG_DAY_CACHE.set(cacheKey, result);
  return result;
}

export function getMonthlyPanchangGrid(
  year: number,
  monthIndex: number,
  cityKey = "agra",
  overridesByDate?: Record<string, PanchangOverride>
): Array<{
  day: number;
  dateIso: string;
  weekday: number;
  panchang: DailyPanchang;
}> {
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const out: Array<{ day: number; dateIso: string; weekday: number; panchang: DailyPanchang }> = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const ref = new Date(Date.UTC(year, monthIndex, d, 4, 30, 0));
    const dateIso = `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const p = getAgraDailyPanchang(ref, overridesByDate?.[dateIso] || null, cityKey);
    out.push({
      day: d,
      dateIso,
      weekday: new Date(Date.UTC(year, monthIndex, d)).getUTCDay(),
      panchang: p,
    });
  }
  return out;
}

const VAAR_SHORT_HI = ["रवि", "सोम", "मंगल", "बुध", "गुरु", "शुक्र", "शनि"];
const VAAR_SHORT_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_SHORT_HI = ["जन", "फ़र", "मार्च", "अप्रै", "मई", "जून", "जुल", "अग", "सित", "अक्टू", "नवं", "दिसं"];
const MONTH_SHORT_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH_FULL_HI = ["जनवरी", "फ़रवरी", "मार्च", "अप्रैल", "मई", "जून", "जुलाई", "अगस्त", "सितंबर", "अक्टूबर", "नवंबर", "दिसंबर"];
const MONTH_FULL_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/**
 * Generates Hindu festivals (Ekadashis, Purnimas, Shivratris, Pradosh & seasonal Parvs)
 * dynamically via astronomy-engine for a full year (default 365 days), merged with Admin DB overrides.
 */
const EKADASHI_NAME_MAP: Record<string, { hi: string; en: string }> = {
  "Pausha:Krishna": { hi: "सफला एकादशी", en: "Saphala Ekadashi" },
  "Pausha:Shukla": { hi: "पौष पुत्रदा एकादशी", en: "Pausha Putrada Ekadashi" },
  "Magha:Krishna": { hi: "षटतिला एकादशी", en: "Shattila Ekadashi" },
  "Magha:Shukla": { hi: "जया एकादशी", en: "Jaya Ekadashi" },
  "Phalguna:Krishna": { hi: "विजया एकादशी", en: "Vijaya Ekadashi" },
  "Phalguna:Shukla": { hi: "आमलकी (रंगभरी) एकादशी", en: "Amalaki (Rangbhari) Ekadashi" },
  "Chaitra:Krishna": { hi: "पापमोचिनी एकादशी", en: "Papmochani Ekadashi" },
  "Chaitra:Shukla": { hi: "कामदा एकादशी", en: "Kamada Ekadashi" },
  "Vaishakha:Krishna": { hi: "वरूथिनी एकादशी", en: "Varuthini Ekadashi" },
  "Vaishakha:Shukla": { hi: "मोहिनी एकादशी", en: "Mohini Ekadashi" },
  "Jyeshtha:Krishna": { hi: "अपरा एकादशी", en: "Apara Ekadashi" },
  "Jyeshtha:Shukla": { hi: "निर्जला एकादशी", en: "Nirjala Ekadashi" },
  "Ashadha:Krishna": { hi: "योगिनी एकादशी", en: "Yogini Ekadashi" },
  "Ashadha:Shukla": { hi: "देवशयनी एकादशी", en: "Devshayani Ekadashi" },
  "Shravana:Krishna": { hi: "कामिका एकादशी", en: "Kamika Ekadashi" },
  "Shravana:Shukla": { hi: "श्रावण पुत्रदा एकादशी", en: "Shravana Putrada Ekadashi" },
  "Bhadrapada:Krishna": { hi: "अजा एकादशी", en: "Aja Ekadashi" },
  "Bhadrapada:Shukla": { hi: "परिवर्तिनी (जलझूलनी) एकादशी", en: "Parivartini Ekadashi" },
  "Ashwin:Krishna": { hi: "इन्दिरा एकादशी", en: "Indira Ekadashi" },
  "Ashwin:Shukla": { hi: "पापांकुशा एकादशी", en: "Papankusha Ekadashi" },
  "Kartika:Krishna": { hi: "रमा एकादशी", en: "Rama Ekadashi" },
  "Kartika:Shukla": { hi: "देवउठनी (प्रबोधिनी) एकादशी", en: "Devutthana (Prabodhini) Ekadashi" },
  "Margashirsha:Krishna": { hi: "उत्पन्ना एकादशी", en: "Utpanna Ekadashi" },
  "Margashirsha:Shukla": { hi: "मोक्षदा एकादशी (गीता जयंती)", en: "Mokshada Ekadashi (Gita Jayanti)" },
};

const PURNIMA_NAME_MAP: Record<string, { hi: string; en: string }> = {
  Pausha: { hi: "पौष (शाकम्भरी) पूर्णिमा", en: "Pausha Purnima" },
  Magha: { hi: "माघ पूर्णिमा (माघ स्नान समापन)", en: "Magha Purnima" },
  Phalguna: { hi: "फाल्गुन पूर्णिमा / होलिका दहन", en: "Phalguna Purnima / Holika Dahan" },
  Chaitra: { hi: "चैत्र पूर्णिमा / हनुमान जयंती", en: "Chaitra Purnima / Hanuman Jayanti" },
  Vaishakha: { hi: "वैशाख (बुद्ध) पूर्णिमा", en: "Vaishakha / Buddha Purnima" },
  Jyeshtha: { hi: "ज्येष्ठ (वट) पूर्णिमा", en: "Jyeshtha / Vat Purnima" },
  Ashadha: { hi: "गुरु पूर्णिमा (व्यास पूर्णिमा)", en: "Guru Purnima" },
  Shravana: { hi: "श्रावण पूर्णिमा / रक्षाबन्धन", en: "Shravana Purnima / Raksha Bandhan" },
  Bhadrapada: { hi: "भाद्रपद पूर्णिमा (पितृपक्ष प्रारंभ)", en: "Bhadrapada Purnima" },
  Ashwin: { hi: "शरद पूर्णिमा (कोजागरी)", en: "Sharad Purnima" },
  Kartika: { hi: "कार्तिक पूर्णिमा / देव दीपावली", en: "Kartika Purnima / Dev Diwali" },
  Margashirsha: { hi: "मार्गशीर्ष (दत्तात्रेय) पूर्णिमा", en: "Margashirsha Purnima" },
};

export function getUpcomingFestivals(
  startDate = new Date(),
  cityKey = "agra",
  overridesByDate?: Record<string, PanchangOverride>,
  daysAhead = 365
): UpcomingFestivalEntry[] {
  const list: UpcomingFestivalEntry[] = [];
  const seenKeys = new Set<string>();
  const badgeColors = ["bg-rose-600", "bg-orange-500", "bg-amber-600", "bg-teal-600", "bg-pink-600"];

  const pushUnique = (entry: UpcomingFestivalEntry) => {
    if (seenKeys.has(entry.id)) return;
    seenKeys.add(entry.id);
    list.push(entry);
  };

  for (let offset = 0; offset <= daysAhead; offset++) {
    const d = new Date(startDate.getTime() + offset * 86400000);
    const p = getAgraDailyPanchang(d, null, cityKey);
    const ovr = overridesByDate?.[p.dateIso];
    const [yStr, mStr, dStr] = p.dateIso.split("-");
    const mIdx = Math.max(0, Number(mStr) - 1);
    const dayNum = String(Number(dStr)).padStart(2, "0");
    const jsDay = new Date(Date.UTC(Number(yStr), mIdx, Number(dStr))).getUTCDay();
    const common = {
      dateIso: p.dateIso,
      dayNum,
      monthShortHi: MONTH_SHORT_HI[mIdx],
      monthShortEn: MONTH_SHORT_EN[mIdx],
      monthYearHeaderHi: `${MONTH_FULL_HI[mIdx]} ${yStr}`,
      monthYearHeaderEn: `${MONTH_FULL_EN[mIdx]} ${yStr}`,
      vaarShortHi: VAAR_SHORT_HI[jsDay],
      vaarShortEn: VAAR_SHORT_EN[jsDay],
      pakshaMaasHi: `${p.pakshaHi}, ${p.hinduMaasHi}`,
      pakshaMaasEn: `${p.paksha}, ${p.hinduMaas}`,
      endTimeLabel: `${p.tithiEndTime}`,
    };

    if (ovr?.is_active && ovr.festival_note) {
      pushUnique({
        ...common,
        id: `ovr-${p.dateIso}`,
        badgeColorClass: "bg-rose-600",
        titleHi: ovr.festival_note,
        titleEn: ovr.festival_note,
        category: "important",
      });
    }

    if (p.parv.isEkadashi) {
      const pakshaShort = p.paksha.split(" ")[0];
      const named = EKADASHI_NAME_MAP[`${p.hinduMaas}:${pakshaShort}`];
      pushUnique({
        ...common,
        id: `ekadashi-${p.dateIso}`,
        badgeColorClass: badgeColors[list.length % badgeColors.length],
        titleHi: named?.hi || `${p.hinduMaasHi} ${p.pakshaHi.split(" ")[0]} एकादशी`,
        titleEn: named?.en || `${p.hinduMaas} ${pakshaShort} Ekadashi`,
        category: "ekadashi",
      });
    }

    if (p.parv.isPurnima) {
      const named = PURNIMA_NAME_MAP[p.hinduMaas];
      pushUnique({
        ...common,
        id: `purnima-${p.dateIso}`,
        badgeColorClass: "bg-amber-500",
        titleHi: named?.hi || `${p.hinduMaasHi} पूर्णिमा`,
        titleEn: named?.en || `${p.hinduMaas} Purnima`,
        category: "purnima",
      });
    }

    if (p.parv.isAmavasya) {
      const isSomvati = jsDay === 1;
      const isShani = jsDay === 6;
      const specialTitleHi =
        p.hinduMaas === "Kartika"
          ? "दीपावली / कार्तिक अमावस्या"
          : p.hinduMaas === "Magha"
          ? "मौनी अमावस्या"
          : p.hinduMaas === "Ashwin"
          ? "सर्वपितृ अमावस्या (पितृ विसर्जन)"
          : p.hinduMaas === "Shravana"
          ? "हरियाली अमावस्या"
          : p.hinduMaas === "Jyeshtha"
          ? "वट सावित्री / ज्येष्ठ अमावस्या"
          : isSomvati
          ? `सोमवती अमावस्या (${p.hinduMaasHi})`
          : isShani
          ? `शनिश्चरी अमावस्या (${p.hinduMaasHi})`
          : `${p.hinduMaasHi} अमावस्या`;
      const specialTitleEn =
        p.hinduMaas === "Kartika"
          ? "Diwali / Kartika Amavasya"
          : p.hinduMaas === "Magha"
          ? "Mauni Amavasya"
          : p.hinduMaas === "Ashwin"
          ? "Sarva Pitru Amavasya"
          : p.hinduMaas === "Shravana"
          ? "Hariyali Amavasya"
          : p.hinduMaas === "Jyeshtha"
          ? "Vat Savitri / Jyeshtha Amavasya"
          : isSomvati
          ? `Somvati Amavasya (${p.hinduMaas})`
          : isShani
          ? `Shani Amavasya (${p.hinduMaas})`
          : `${p.hinduMaas} Amavasya`;
      pushUnique({
        ...common,
        id: `amavasya-${p.dateIso}`,
        badgeColorClass: "bg-slate-700",
        titleHi: specialTitleHi,
        titleEn: specialTitleEn,
        category: "amavasya",
      });
    }

    if (p.parv.isShivratri) {
      const isMahaShivratri = p.hinduMaas === "Phalguna";
      const isSawanShivratri = p.hinduMaas === "Shravana";
      pushUnique({
        ...common,
        id: `shivratri-${p.dateIso}`,
        badgeColorClass: isMahaShivratri || isSawanShivratri ? "bg-rose-700" : "bg-orange-600",
        titleHi: isMahaShivratri
          ? "महाशिवरात्रि महापर्व"
          : isSawanShivratri
          ? "सावन शिवरात्रि (कांवड़ जल विशेष)"
          : `${p.hinduMaasHi} मासिक शिवरात्रि`,
        titleEn: isMahaShivratri
          ? "Mahashivratri Mahaparv"
          : isSawanShivratri
          ? "Sawan Shivratri (Kanwar Jal)"
          : `${p.hinduMaas} Masik Shivratri`,
        category: isMahaShivratri || isSawanShivratri ? "important" : "shivratri",
      });
    }

    if (p.parv.isPradosh) {
      pushUnique({
        ...common,
        id: `pradosh-${p.dateIso}`,
        badgeColorClass: "bg-teal-600",
        titleHi: `${jsDay === 1 ? "सोम " : jsDay === 6 ? "शनि " : jsDay === 2 ? "भौम " : ""}प्रदोष व्रत`,
        titleEn: `${jsDay === 1 ? "Som " : jsDay === 6 ? "Shani " : jsDay === 2 ? "Bhaum " : ""}Pradosh Vrat`,
        category: "pradosh",
      });
    }

    // Monthly Sankashti & Vinayak Chaturthi
    if (p.tithiIndex === 18) {
      const isSakat = p.hinduMaas === "Magha";
      const isKarwa = p.hinduMaas === "Kartika";
      pushUnique({
        ...common,
        id: `sankashti-${p.dateIso}`,
        badgeColorClass: "bg-amber-700",
        titleHi: isSakat
          ? "सकट चौथ (तिलकुट चतुर्थी)"
          : isKarwa
          ? "करवा चौथ / संकष्टी चतुर्थी"
          : `${p.hinduMaasHi} संकष्टी चतुर्थी`,
        titleEn: isSakat
          ? "Sakat Chauth (Tilkut Chaturthi)"
          : isKarwa
          ? "Karwa Chauth / Sankashti Chaturthi"
          : `${p.hinduMaas} Sankashti Chaturthi`,
        category: isSakat || isKarwa ? "important" : "chaturthi",
      });
    }
    if (p.tithiIndex === 3 && p.hinduMaas !== "Bhadrapada") {
      pushUnique({
        ...common,
        id: `vinayak-${p.dateIso}`,
        badgeColorClass: "bg-orange-500",
        titleHi: `${p.hinduMaasHi} विनायक चतुर्थी`,
        titleEn: `${p.hinduMaas} Vinayak Chaturthi`,
        category: "chaturthi",
      });
    }

    // Shravan Somwar (All Mondays in Shravana Month)
    if (p.hinduMaas === "Shravana" && jsDay === 1) {
      pushUnique({
        ...common,
        id: `shravan-somwar-${p.dateIso}`,
        badgeColorClass: "bg-indigo-700",
        titleHi: "श्रावण सोमवार व्रत (कैलाश महादेव विशेष)",
        titleEn: "Shravan Somwar Vrat (Kailash Mahadev Special)",
        category: "important",
      });
    }

    // 100% Astronomically Derived Major Annual Hindu Parvs across every year
    const prevP = getAgraDailyPanchang(new Date(d.getTime() - 86400000), null, cityKey);
    if (prevP.sunSidLon < 270 && p.sunSidLon >= 270) {
      pushUnique({
        ...common,
        id: `makar-${p.dateIso}`,
        badgeColorClass: "bg-orange-500",
        titleHi: "मकर संक्रान्ति (उत्तरायण / खिचड़ी)",
        titleEn: "Makar Sankranti (Uttarayan)",
        category: "important",
      });
      const prevParts = prevP.dateIso.split("-");
      const prevM = Math.max(0, Number(prevParts[1]) - 1);
      const prevDay = new Date(Date.UTC(Number(prevParts[0]), prevM, Number(prevParts[2]))).getUTCDay();
      pushUnique({
        ...common,
        dateIso: prevP.dateIso,
        dayNum: prevParts[2],
        monthShortHi: MONTH_SHORT_HI[prevM],
        monthShortEn: MONTH_SHORT_EN[prevM],
        monthYearHeaderHi: `${MONTH_FULL_HI[prevM]} ${prevParts[0]}`,
        monthYearHeaderEn: `${MONTH_FULL_EN[prevM]} ${prevParts[0]}`,
        vaarShortHi: VAAR_SHORT_HI[prevDay],
        vaarShortEn: VAAR_SHORT_EN[prevDay],
        id: `lohri-${prevP.dateIso}`,
        badgeColorClass: "bg-rose-600",
        titleHi: "लोहड़ी पर्व",
        titleEn: "Lohri Festival",
        category: "important",
      });
    }

    if (p.hinduMaas === "Magha" && p.tithiIndex === 4) {
      pushUnique({ ...common, id: `vasant-${p.dateIso}`, badgeColorClass: "bg-amber-600", titleHi: "बसन्त पञ्चमी (सरस्वती पूजा)", titleEn: "Basant Panchami", category: "important" });
    }
    if (p.hinduMaas === "Phalguna" && p.parv.isPurnima) {
      pushUnique({ ...common, id: `holi-${p.dateIso}`, badgeColorClass: "bg-pink-600", titleHi: "होलिका दहन", titleEn: "Holika Dahan", category: "important" });
    }
    if (p.hinduMaas === "Chaitra" && p.tithiIndex === 15) {
      pushUnique({ ...common, id: `dhulandi-${p.dateIso}`, badgeColorClass: "bg-fuchsia-600", titleHi: "होली / धुलेंडी (रंगोत्सव)", titleEn: "Holi (Rangotsav)", category: "important" });
    }
    if (p.hinduMaas === "Chaitra" && p.tithiIndex === 22) {
      pushUnique({ ...common, id: `sheetala-${p.dateIso}`, badgeColorClass: "bg-teal-600", titleHi: "शीतला अष्टमी (बसौड़ा)", titleEn: "Sheetala Ashtami", category: "important" });
    }
    if (p.hinduMaas === "Chaitra" && p.tithiIndex === 0) {
      pushUnique({ ...common, id: `navratri-chaitra-${p.dateIso}`, badgeColorClass: "bg-rose-600", titleHi: "चैत्र नवरात्रि / हिंदू नववर्ष (गुड़ी पड़वा)", titleEn: "Chaitra Navratri / Hindu New Year", category: "important" });
    }
    if (p.hinduMaas === "Chaitra" && p.tithiIndex === 8) {
      pushUnique({ ...common, id: `ramnavami-${p.dateIso}`, badgeColorClass: "bg-amber-600", titleHi: "श्री राम नवमी", titleEn: "Shri Ram Navami", category: "important" });
    }
    if (p.hinduMaas === "Chaitra" && p.parv.isPurnima) {
      pushUnique({ ...common, id: `hanumanjayanti-${p.dateIso}`, badgeColorClass: "bg-orange-600", titleHi: "श्री हनुमान जयंती", titleEn: "Hanuman Jayanti", category: "important" });
    }
    if (p.hinduMaas === "Vaishakha" && p.tithiIndex === 2) {
      pushUnique({ ...common, id: `akshaya-${p.dateIso}`, badgeColorClass: "bg-amber-500", titleHi: "अक्षय तृतीया / भगवान परशुराम जयंती", titleEn: "Akshaya Tritiya / Parashuram Jayanti", category: "important" });
    }
    if (p.hinduMaas === "Jyeshtha" && p.tithiIndex === 9) {
      pushUnique({ ...common, id: `gangadussehra-${p.dateIso}`, badgeColorClass: "bg-cyan-700", titleHi: "गंगा दशहरा", titleEn: "Ganga Dussehra", category: "important" });
    }
    if (p.hinduMaas === "Shravana" && p.tithiIndex === 2) {
      pushUnique({ ...common, id: `hariyaliteej-${p.dateIso}`, badgeColorClass: "bg-emerald-600", titleHi: "हरियाली तीज", titleEn: "Hariyali Teej", category: "important" });
    }
    if (p.hinduMaas === "Shravana" && p.tithiIndex === 4) {
      pushUnique({ ...common, id: `nagpanchami-${p.dateIso}`, badgeColorClass: "bg-teal-700", titleHi: "नाग पञ्चमी", titleEn: "Nag Panchami", category: "important" });
    }
    if (p.hinduMaas === "Shravana" && p.parv.isPurnima) {
      pushUnique({ ...common, id: `rakhi-${p.dateIso}`, badgeColorClass: "bg-rose-600", titleHi: "रक्षाबन्धन पर्व", titleEn: "Raksha Bandhan", category: "important" });
    }
    if (p.hinduMaas === "Bhadrapada" && p.tithiIndex === 17) {
      pushUnique({ ...common, id: `kajariteej-${p.dateIso}`, badgeColorClass: "bg-emerald-700", titleHi: "कजरी तीज", titleEn: "Kajari Teej", category: "important" });
    }
    if (p.hinduMaas === "Bhadrapada" && p.tithiIndex === 22) {
      pushUnique({ ...common, id: `janmashtami-${p.dateIso}`, badgeColorClass: "bg-indigo-600", titleHi: "श्री कृष्ण जन्माष्टमी", titleEn: "Krishna Janmashtami", category: "important" });
    }
    if (p.hinduMaas === "Bhadrapada" && p.tithiIndex === 2) {
      pushUnique({ ...common, id: `hartalikateej-${p.dateIso}`, badgeColorClass: "bg-emerald-600", titleHi: "हरतालिका तीज व्रत", titleEn: "Hartalika Teej", category: "important" });
    }
    if (p.hinduMaas === "Bhadrapada" && p.tithiIndex === 3) {
      pushUnique({ ...common, id: `ganeshchaturthi-${p.dateIso}`, badgeColorClass: "bg-orange-600", titleHi: "श्री गणेश चतुर्थी", titleEn: "Ganesh Chaturthi", category: "important" });
    }
    if (p.hinduMaas === "Bhadrapada" && p.tithiIndex === 13) {
      pushUnique({ ...common, id: `anantchaturdashi-${p.dateIso}`, badgeColorClass: "bg-amber-600", titleHi: "अनन्त चतुर्दशी (गणेश विसर्जन)", titleEn: "Anant Chaturdashi", category: "important" });
    }
    if (p.hinduMaas === "Ashwin" && p.tithiIndex === 0) {
      pushUnique({ ...common, id: `sharadiya-${p.dateIso}`, badgeColorClass: "bg-rose-600", titleHi: "शारदीय नवरात्रि प्रारंभ", titleEn: "Sharadiya Navratri", category: "important" });
    }
    if (p.hinduMaas === "Ashwin" && p.tithiIndex === 7) {
      pushUnique({ ...common, id: `durgaashtami-${p.dateIso}`, badgeColorClass: "bg-rose-700", titleHi: "दुर्गा महाष्टमी", titleEn: "Durga Maha Ashtami", category: "important" });
    }
    if (p.hinduMaas === "Ashwin" && p.tithiIndex === 8) {
      pushUnique({ ...common, id: `mahanavami-${p.dateIso}`, badgeColorClass: "bg-red-700", titleHi: "महानवमी पूजा", titleEn: "Maha Navami", category: "important" });
    }
    if (p.hinduMaas === "Ashwin" && p.tithiIndex === 9) {
      pushUnique({ ...common, id: `dussehra-${p.dateIso}`, badgeColorClass: "bg-amber-600", titleHi: "विजयादशमी (दशहरा)", titleEn: "Vijaya Dashami (Dussehra)", category: "important" });
    }
    if (p.hinduMaas === "Kartika" && p.tithiIndex === 27) {
      pushUnique({ ...common, id: `dhanteras-${p.dateIso}`, badgeColorClass: "bg-amber-600", titleHi: "धनतेरस (धनत्रयोदशी)", titleEn: "Dhanteras", category: "important" });
    }
    if (p.hinduMaas === "Kartika" && p.tithiIndex === 28) {
      pushUnique({ ...common, id: `narakchaturdashi-${p.dateIso}`, badgeColorClass: "bg-orange-600", titleHi: "नरक चतुर्दशी (छोटी दीपावली)", titleEn: "Narak Chaturdashi (Chhoti Diwali)", category: "important" });
    }
    if (p.hinduMaas === "Kartika" && p.parv.isAmavasya) {
      pushUnique({ ...common, id: `diwali-${p.dateIso}`, badgeColorClass: "bg-amber-500", titleHi: "दीपावली / महालक्ष्मी महापर्व", titleEn: "Diwali / Lakshmi Puja", category: "important" });
    }
    if (p.hinduMaas === "Kartika" && p.tithiIndex === 0) {
      pushUnique({ ...common, id: `govardhan-${p.dateIso}`, badgeColorClass: "bg-emerald-700", titleHi: "गोवर्धन पूजा (अन्नकूट)", titleEn: "Govardhan Puja", category: "important" });
    }
    if (p.hinduMaas === "Kartika" && p.tithiIndex === 1) {
      pushUnique({ ...common, id: `bhaidooj-${p.dateIso}`, badgeColorClass: "bg-rose-600", titleHi: "भाई दूज (यम द्वितीया)", titleEn: "Bhai Dooj", category: "important" });
    }
    if (p.hinduMaas === "Kartika" && p.tithiIndex === 5) {
      pushUnique({ ...common, id: `chhath-${p.dateIso}`, badgeColorClass: "bg-orange-500", titleHi: "छठ महापर्व (सूर्य षष्ठी)", titleEn: "Chhath Puja", category: "important" });
    }
    if (p.hinduMaas === "Kartika" && p.tithiIndex === 11) {
      pushUnique({ ...common, id: `tulsivivah-${p.dateIso}`, badgeColorClass: "bg-teal-600", titleHi: "तुलसी विवाह", titleEn: "Tulsi Vivah", category: "important" });
    }
    if (p.hinduMaas === "Kartika" && p.parv.isPurnima) {
      pushUnique({ ...common, id: `devdiwali-${p.dateIso}`, badgeColorClass: "bg-amber-500", titleHi: "देव दीपावली", titleEn: "Dev Diwali", category: "important" });
    }
  }

  return list.sort((a, b) => a.dateIso.localeCompare(b.dateIso));
}

const OVERRIDE_CACHE_KEY = "kailash_panchang_override_cache";
const supabaseAny = supabase as any;

export async function fetchPanchangOverride(dateIso: string): Promise<PanchangOverride | null> {
  const cached = readSwrCache<PanchangOverride>(OVERRIDE_CACHE_KEY);
  try {
    if (!isOptionalEndpointMissing("table:panchang_overrides")) {
      const { data, error } = await supabaseAny
        .from("panchang_overrides")
        .select("*")
        .eq("override_date", dateIso)
        .eq("is_active", true)
        .maybeSingle();

      if (!error) {
        if (data) writeSwrCache(OVERRIDE_CACHE_KEY, data as PanchangOverride);
        return (data as PanchangOverride | null) || null;
      } else {
        markOptionalEndpointMissingIf404("table:panchang_overrides", error);
      }
    }
  } catch {
    // Graceful fallback when migration isn't applied yet
  }
  return cached?.override_date === dateIso ? cached : null;
}

const ALL_OVERRIDES_CACHE_KEY = "kailash_panchang_all_overrides_cache";

export async function fetchAllPanchangOverrides(): Promise<Record<string, PanchangOverride>> {
  const cached = readSwrCache<Record<string, PanchangOverride>>(ALL_OVERRIDES_CACHE_KEY) || {};
  try {
    if (!isOptionalEndpointMissing("table:panchang_overrides")) {
      const { data, error } = await supabaseAny
        .from("panchang_overrides")
        .select("*")
        .eq("is_active", true);
      if (!error && Array.isArray(data)) {
        const map: Record<string, PanchangOverride> = {};
        (data as PanchangOverride[]).forEach((row) => {
          if (row.override_date) map[row.override_date] = row;
        });
        writeSwrCache(ALL_OVERRIDES_CACHE_KEY, map);
        return map;
      } else if (error) {
        markOptionalEndpointMissingIf404("table:panchang_overrides", error);
      }
    }
  } catch {
    // Graceful offline fallback
  }
  return cached;
}

export async function upsertPanchangOverride(input: {
  override_date: string;
  festival_note: string;
  special_muhurat?: string | null;
  is_active: boolean;
  updated_by?: string | null;
}): Promise<PanchangOverride> {
  const { data, error } = await supabaseAny
    .from("panchang_overrides")
    .upsert(
      {
        override_date: input.override_date,
        festival_note: input.festival_note.trim(),
        special_muhurat: input.special_muhurat?.trim() || null,
        is_active: input.is_active,
        updated_by: input.updated_by || null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "override_date" }
    )
    .select()
    .single();

  if (error) throw error;
  writeSwrCache(OVERRIDE_CACHE_KEY, data as PanchangOverride);
  return data as PanchangOverride;
}

export const AARTI_REMINDER_STORAGE_KEY = "kailash_aarti_reminders_enabled";

export function isAartiReminderEnabled(): boolean {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(AARTI_REMINDER_STORAGE_KEY) === "true";
}

export async function toggleAartiReminderPreference(enable: boolean): Promise<boolean> {
  if (typeof window === "undefined") return false;
  if (!enable) {
    window.localStorage.setItem(AARTI_REMINDER_STORAGE_KEY, "false");
    return false;
  }

  if ("Notification" in window && Notification.permission === "default") {
    const perm = await Notification.requestPermission().catch(() => "denied");
    if (perm === "denied") {
      window.localStorage.setItem(AARTI_REMINDER_STORAGE_KEY, "true");
      return true;
    }
  }
  window.localStorage.setItem(AARTI_REMINDER_STORAGE_KEY, "true");
  return true;
}
