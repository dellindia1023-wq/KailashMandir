import { supabase } from "@/integrations/supabase/client";
import { readSwrCache, writeSwrCache } from "@/lib/sanctumDefaults";
import {
  isOptionalEndpointMissing,
  markOptionalEndpointMissingIf404,
} from "@/lib/supabaseTableAvailability";

export const AGRA_COORDS = {
  lat: 27.1767,
  lng: 78.0081,
  timezoneOffsetHours: 5.5,
};

export interface PanchangOverride {
  id?: string;
  override_date: string;
  festival_note: string;
  special_muhurat?: string | null;
  is_active: boolean;
}

export interface DailyPanchang {
  dateIso: string;
  dateLabel: string;
  vikramSamvat: number;
  hinduMaas: string;
  vaar: string;
  paksha: string;
  tithi: string;
  nakshatra: string;
  yoga: string;
  brahmaMuhurta: string;
  abhijitMuhurat: string;
  pradoshKaal: string;
  sunrise: string;
  sunset: string;
  rahuKaal: string;
  shivaMantra: string;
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

// 1-indexed 8 daytime segments (each 1/8th of daylight between Sunrise & Sunset)
const RAHU_KAAL_SEGMENT: Record<number, number> = {
  0: 8, // Sunday: 8th segment
  1: 2, // Monday: 2nd segment
  2: 7, // Tuesday: 7th segment
  3: 5, // Wednesday: 5th segment
  4: 6, // Thursday: 6th segment
  5: 4, // Friday: 4th segment
  6: 3, // Saturday: 3rd segment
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

const HINDU_MAAS_BY_ZODIAC = [
  "Vaishakha", "Jyeshtha", "Ashadha", "Shravana",
  "Bhadrapada", "Ashwin", "Kartika", "Margashirsha",
  "Pausha", "Magha", "Phalguna", "Chaitra",
];

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;
const normalizeDeg = (deg: number) => ((deg % 360) + 360) % 360;

/**
 * Julian Day calculation at UTC
 */
function toJulianDay(date: Date): number {
  return date.getTime() / 86400000 + 2440587.5;
}

/**
 * Computes solar ecliptic longitude, sidereal Lahore Ayanamsa offset,
 * and Agra sunrise/sunset minutes in IST via NOAA solar equations.
 */
function computeAgraSolarAndLunar(istMiddayUtc: Date) {
  const jd = toJulianDay(istMiddayUtc);
  const d = jd - 2451545.0; // days since J2000.0

  // Mean anomaly & mean longitude of Sun (degrees)
  const g = normalizeDeg(357.5291 + 0.98560028 * d);
  const q = normalizeDeg(280.459 + 0.98564736 * d);
  const sunTropLon = normalizeDeg(
    q + 1.915 * Math.sin(g * DEG_TO_RAD) + 0.020 * Math.sin(2 * g * DEG_TO_RAD)
  );

  // Mean longitude, elongation, and anomaly of Moon (degrees)
  const L = normalizeDeg(218.316 + 13.176396 * d);
  const Mm = normalizeDeg(134.963 + 13.064993 * d);
  const D = normalizeDeg(297.850 + 12.190749 * d);
  const moonTropLon = normalizeDeg(
    L +
      6.289 * Math.sin(Mm * DEG_TO_RAD) +
      1.274 * Math.sin((2 * D - Mm) * DEG_TO_RAD) +
      0.658 * Math.sin(2 * D * DEG_TO_RAD)
  );

  // Lahiri Ayanamsa ~ 24.22° around 2026 (+0.01396° / year)
  const yearsSince2000 = d / 365.25;
  const ayanamsa = 23.85 + 0.01396 * yearsSince2000;
  const sunSidLon = normalizeDeg(sunTropLon - ayanamsa);
  const moonSidLon = normalizeDeg(moonTropLon - ayanamsa);

  // Sun declination & Equation of Time for Sunrise / Sunset at Agra (27.1767 N, 78.0081 E)
  const obliquity = (23.4393 - 0.0000004 * d) * DEG_TO_RAD;
  const sinDec = Math.sin(obliquity) * Math.sin(sunTropLon * DEG_TO_RAD);
  const dec = Math.asin(Math.max(-1, Math.min(1, sinDec)));

  const y = Math.tan(obliquity / 2) ** 2;
  const qRad = q * DEG_TO_RAD;
  const eotMin =
    4 *
    RAD_TO_DEG *
    (y * Math.sin(2 * qRad) -
      2 * 0.016708 * Math.sin(g * DEG_TO_RAD) +
      4 * 0.016708 * y * Math.sin(g * DEG_TO_RAD) * Math.cos(2 * qRad) -
      0.5 * y * y * Math.sin(4 * qRad) -
      1.25 * 0.016708 * 0.016708 * Math.sin(2 * g * DEG_TO_RAD));

  const latRad = AGRA_COORDS.lat * DEG_TO_RAD;
  const cosHourAngle =
    (Math.cos(90.833 * DEG_TO_RAD) / (Math.cos(latRad) * Math.cos(dec))) -
    Math.tan(latRad) * Math.tan(dec);
  const clampedHa = Math.max(-1, Math.min(1, cosHourAngle));
  const hourAngleDeg = Math.acos(clampedHa) * RAD_TO_DEG;

  const solarNoonMinIST =
    720 - 4 * AGRA_COORDS.lng - eotMin + AGRA_COORDS.timezoneOffsetHours * 60;
  const sunriseMin = Math.round(solarNoonMinIST - hourAngleDeg * 4);
  const sunsetMin = Math.round(solarNoonMinIST + hourAngleDeg * 4);

  return {
    sunSidLon,
    moonSidLon,
    sunriseMin,
    sunsetMin,
    solarNoonMin: Math.round(solarNoonMinIST),
  };
}

function formatMinutesIST(totalMinutes: number): string {
  const wrapped = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  const p = h >= 12 ? "PM" : "AM";
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${p}`;
}

/**
 * 100% Dynamic Agra Hindu Panchang Engine (Latitude 27.1767° N, Longitude 78.0081° E, IST)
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

  // Calculate Panchang parameters anchored at sunrise (~06:00 IST = 00:30 UTC)
  const istSunriseRefUtc = new Date(Date.UTC(year, month, day, 0, 30, 0));
  const { sunSidLon, moonSidLon, sunriseMin, sunsetMin, solarNoonMin } =
    computeAgraSolarAndLunar(istSunriseRefUtc);

  // Tithi (0..29) from sidereal/tropical Moon-Sun elongation (12° per Tithi)
  const elongation = normalizeDeg(moonSidLon - sunSidLon);
  const tithiIndex = Math.floor(elongation / 12) % 30;
  const paksha = tithiIndex < 15 ? "Shukla Paksha" : "Krishna Paksha";
  const pakshaTithi = tithiIndex % 15;
  const tithiName =
    pakshaTithi === 14
      ? tithiIndex === 14
        ? "Purnima"
        : "Amavasya"
      : TITHI_NAMES[pakshaTithi];

  // Nakshatra (0..26, 13.3333° each)
  const nakIndex = Math.floor(moonSidLon / (360 / 27)) % 27;

  // Nitya Yoga ((Sun + Moon) / 13.3333°)
  const yogaIndex = Math.floor(normalizeDeg(sunSidLon + moonSidLon) / (360 / 27)) % 27;

  // Hindu Maas & Vikram Samvat
  const solarZodiacIndex = Math.floor(sunSidLon / 30) % 12; // 0 = Mesha (Vaishakha)
  const hinduMaas = HINDU_MAAS_BY_ZODIAC[solarZodiacIndex];
  const isBeforeChaitraNewYear = month < 2 || (month === 2 && solarZodiacIndex === 10);
  const vikramSamvat = year + (isBeforeChaitraNewYear ? 56 : 57);

  // Dynamic Muhurat & Rahu Kaal strictly derived from Agra's Sunrise/Sunset today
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
    tithi: `${paksha} ${tithiName}`,
    nakshatra: NAKSHATRA_OPTIONS[nakIndex],
    yoga: YOGA_NAMES[yogaIndex],
    brahmaMuhurta: `${formatMinutesIST(brahmaStart)} – ${formatMinutesIST(brahmaEnd)}`,
    abhijitMuhurat: `${formatMinutesIST(abhijitStart)} – ${formatMinutesIST(abhijitEnd)}`,
    pradoshKaal: `${formatMinutesIST(pradoshStart)} – ${formatMinutesIST(pradoshEnd)}`,
    sunrise: formatMinutesIST(sunriseMin),
    sunset: formatMinutesIST(sunsetMin),
    rahuKaal: `${formatMinutesIST(rahuStart)} – ${formatMinutesIST(rahuEnd)}`,
    shivaMantra:
      weekday === 1
        ? "ॐ नमः शिवाय · Somvaar Rudrabhishek Special"
        : pakshaTithi === 12
          ? "ॐ नमः शिवाय · Pradosh Vrat Punya Kaal"
          : "ॐ त्र्यम्बकं यजामहे सुगन्धिं पुष्टिवर्धनम्",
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

