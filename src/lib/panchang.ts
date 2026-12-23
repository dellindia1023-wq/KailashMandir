import * as Astronomy from "astronomy-engine";
import { supabase } from "@/integrations/supabase/client";
import { readSwrCache, writeSwrCache } from "@/lib/sanctumDefaults";
import {
  isOptionalEndpointMissing,
  markOptionalEndpointMissingIf404,
} from "@/lib/supabaseTableAvailability";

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
  parvTitle: string | null;
  parvSubtitle: string | null;
}

export interface DailyPanchang {
  dateIso: string;
  dateLabel: string;
  vikramSamvat: number;
  hinduMaas: string;
  vaar: string;
  paksha: string;
  tithi: string;
  tithiNameOnly: string;
  nakshatra: string;
  yoga: string;
  karana: string;
  brahmaMuhurta: string;
  abhijitMuhurat: string;
  pradoshKaal: string;
  sunrise: string;
  sunset: string;
  rahuKaal: string;
  shivaMantra: string;
  parv: ParvAlertInfo;
  adminFestivalNote?: string | null;
  adminSpecialMuhurat?: string | null;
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

// 1-indexed 8 daytime segments between Sunrise & Sunset
const RAHU_KAAL_SEGMENT: Record<number, number> = {
  0: 8, // Sunday
  1: 2, // Monday
  2: 7, // Tuesday
  3: 5, // Wednesday
  4: 6, // Thursday
  5: 4, // Friday
  6: 3, // Saturday
};

const TITHI_NAMES = [
  "Pratipada", "Dwitiya", "Tritiya", "Chaturthi", "Panchami",
  "Shashthi", "Saptami", "Ashtami", "Navami", "Dashami",
  "Ekadashi", "Dwadashi", "Trayodashi", "Chaturdashi",
];

export const NAKSHATRA_OPTIONS = [
  "Ashwini", "Bharani", "Krittika", "Rohini", "Mrigashira", "Ardra",
  "Punarvasu", "Pushya", "Ashlesha", "Magha", "Purva Phalguni", "Uttara Phalguni",
  "Hasta", "Chitra", "Swati", "Vishakha", "Anuradha", "Jyeshtha",
  "Mula", "Purva Ashadha", "Uttara Ashadha", "Shravana", "Dhanishta",
  "Shatabhisha", "Purva Bhadrapada", "Uttara Bhadrapada", "Revati",
];

const YOGA_NAMES = [
  "Vishkambha", "Priti", "Ayushman", "Saubhagya", "Shobhana", "Atiganda",
  "Sukarma", "Dhriti", "Shula", "Ganda", "Vriddhi", "Dhruva", "Vyaghata",
  "Harshana", "Vajra", "Siddhi", "Vyatipata", "Variyan", "Parigha", "Shiva",
  "Siddha", "Sadhya", "Shubha", "Shukla", "Brahma", "Indra", "Vaidhriti",
];

const CHARA_KARANA_CYCLE = [
  "Bava", "Balava", "Kaulava", "Taitila", "Gara", "Vanija", "Vishti (Bhadra)",
];

const HINDU_MAAS_BY_ZODIAC = [
  "Vaishakha", "Jyeshtha", "Ashadha", "Shravana",
  "Bhadrapada", "Ashwin", "Kartika", "Margashirsha",
  "Pausha", "Magha", "Phalguna", "Chaitra",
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

/**
 * 100% Automated Agra Hindu Panchang Engine via astronomy-engine
 * Coordinates: Kailash Mahadev Mandir, Sikandra, Agra (27.2152° N, 77.9502° E, Asia/Kolkata)
 */
export function getAgraDailyPanchang(
  referenceDate = new Date(),
  override?: PanchangOverride | null
): DailyPanchang {
  const utcMs = referenceDate.getTime() + referenceDate.getTimezoneOffset() * 60000;
  const istDate = new Date(utcMs + AGRA_COORDS.timezoneOffsetHours * 3600000);

  const year = istDate.getFullYear();
  const month = istDate.getMonth();
  const day = istDate.getDate();
  const weekday = istDate.getDay();
  const dateIso = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

  const observer = new Astronomy.Observer(
    AGRA_COORDS.lat,
    AGRA_COORDS.lng,
    AGRA_COORDS.elevationMeters
  );
  // Start of IST day in UTC (~00:00 IST = previous day 18:30 UTC)
  const istMidnightUtc = new Date(Date.UTC(year, month, day, 0, 0, 0) - 5.5 * 3600000);
  const riseInfo = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, +1, istMidnightUtc, 2);
  const setInfo = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, -1, istMidnightUtc, 2);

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

  // Compute exact geocentric ecliptic longitudes for Sun & Moon at Sunrise
  const sunEcl = Astronomy.SunPosition(sunriseUtc);
  const moonEcl = Astronomy.EclipticGeoMoon(sunriseUtc);
  const ayanamsa = getLahiriAyanamsaDeg(sunriseUtc);

  const sunSidLon = normalizeDeg(sunEcl.elon - ayanamsa);
  const moonSidLon = normalizeDeg(moonEcl.lon - ayanamsa);

  const elongation = normalizeDeg(moonSidLon - sunSidLon);
  const tithiIndex = Math.floor(elongation / 12) % 30;
  const halfTithiIndex = Math.floor(elongation / 6) % 60;
  const paksha = tithiIndex < 15 ? "Shukla Paksha" : "Krishna Paksha";
  const pakshaTithi = tithiIndex % 15;
  const tithiNameOnly =
    pakshaTithi === 14
      ? tithiIndex === 14
        ? "Purnima"
        : "Amavasya"
      : TITHI_NAMES[pakshaTithi];
  const fullTithi = formatPakshaTithi(paksha, tithiNameOnly);

  const nakIndex = Math.floor(moonSidLon / (360 / 27)) % 27;
  const yogaIndex = Math.floor(normalizeDeg(sunSidLon + moonSidLon) / (360 / 27)) % 27;
  const karana = resolveKaranaName(halfTithiIndex);

  const solarZodiacIndex = Math.floor(sunSidLon / 30) % 12;
  const hinduMaas = HINDU_MAAS_BY_ZODIAC[solarZodiacIndex];
  const isBeforeChaitraNewYear = month < 2 || (month === 2 && solarZodiacIndex === 10);
  const vikramSamvat = year + (isBeforeChaitraNewYear ? 56 : 57);

  // Dynamic Muhurat & Rahu Kaal derived from Agra's exact Astronomy Sunrise/Sunset
  const daylightMin = Math.max(540, sunsetMin - sunriseMin);
  const segMin = daylightMin / 8;
  const rahuSegIndex = RAHU_KAAL_SEGMENT[weekday] - 1;
  const rahuStart = sunriseMin + rahuSegIndex * segMin;
  const rahuEnd = rahuStart + segMin;

  const brahmaStart = sunriseMin - 96;
  const brahmaEnd = sunriseMin - 48;
  const abhijitStart = solarNoonMin - 24;
  const abhijitEnd = solarNoonMin + 24;
  const pradoshStart = sunsetMin - 24;
  const pradoshEnd = sunsetMin + 72;

  // Automatic Sacred Parv Detection (Somwar, Pradosh Vrat, Shivratri, Amavasya, Purnima)
  const isSomwar = weekday === 1;
  const isPradosh = pakshaTithi === 12; // Trayodashi
  const isShivratri = tithiIndex === 28; // Krishna Chaturdashi (Masik Shivratri)
  const isAmavasya = tithiIndex === 29;
  const isPurnima = tithiIndex === 14;
  const activeParvs: string[] = [];
  if (isShivratri) activeParvs.push("Masik Shivratri Parv");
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
    parvTitle: activeParvs.length > 0 ? activeParvs.join(" · ") : null,
    parvSubtitle: isShivratri
      ? "Special Nishita Kaal Rudrabhishek & Maha Mrityunjaya Parv at Kailash Mandir Agra"
      : isPradosh
        ? `Auspicious Pradosh Kaal Shiva Puja (${formatMinutesIST(pradoshStart)} – ${formatMinutesIST(pradoshEnd)})`
        : isSomwar
          ? "Baba Kailash Mahadev Somwar Jalabhishek & 108 Belpatra Samarpan"
          : isPurnima
            ? "Purnima Satyanarayan & Twin-Shivling Sandhya Shringar Darshan"
            : isAmavasya
              ? "Yamuna Tat Amavasya Pitru Tarpan & Shiva Abhishek"
              : null,
  };

  const activeOverride =
    override && override.is_active && override.override_date === dateIso ? override : null;

  return {
    dateIso,
    dateLabel: istDate.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }),
    vikramSamvat,
    hinduMaas,
    vaar: VAAR_NAMES[weekday],
    paksha,
    tithi: fullTithi,
    tithiNameOnly,
    nakshatra: NAKSHATRA_OPTIONS[nakIndex],
    yoga: YOGA_NAMES[yogaIndex],
    karana,
    brahmaMuhurta: `${formatMinutesIST(brahmaStart)} – ${formatMinutesIST(brahmaEnd)}`,
    abhijitMuhurat: `${formatMinutesIST(abhijitStart)} – ${formatMinutesIST(abhijitEnd)}`,
    pradoshKaal: `${formatMinutesIST(pradoshStart)} – ${formatMinutesIST(pradoshEnd)}`,
    sunrise: riseInfo ? formatDateMinutesInIST(sunriseUtc) : formatMinutesIST(sunriseMin),
    sunset: setInfo ? formatDateMinutesInIST(sunsetUtc) : formatMinutesIST(sunsetMin),
    rahuKaal: `${formatMinutesIST(rahuStart)} – ${formatMinutesIST(rahuEnd)}`,
    shivaMantra:
      isShivratri
        ? "ॐ नमः शिवाय · Shivratri Nishita Mantra"
        : isSomwar
          ? "ॐ नमः शिवाय · Somvaar Rudrabhishek Special"
          : isPradosh
            ? "ॐ नमः शिवाय · Pradosh Vrat Punya Kaal"
            : isPurnima
              ? "ॐ सोमेश्वराय नमः · Purnima Special"
              : "ॐ त्र्यम्बकं यजामहे सुगन्धिं पुष्टिवर्धनम्",
    parv,
    adminFestivalNote: activeOverride?.festival_note || null,
    adminSpecialMuhurat: activeOverride?.special_muhurat || null,
  };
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
