import * as Astronomy from "astronomy-engine";

export interface KundliCityPreset {
  name: string;
  state: string;
  lat: number;
  lng: number;
}

export const KUNDLI_CITY_PRESETS: KundliCityPreset[] = [
  { name: "Agra", state: "Uttar Pradesh", lat: 27.1767, lng: 78.0081 },
  { name: "Mathura", state: "Uttar Pradesh", lat: 27.4924, lng: 77.6737 },
  { name: "New Delhi", state: "Delhi", lat: 28.6139, lng: 77.209 },
  { name: "Varanasi", state: "Uttar Pradesh", lat: 25.3176, lng: 82.9739 },
  { name: "Lucknow", state: "Uttar Pradesh", lat: 26.8467, lng: 80.9462 },
  { name: "Jaipur", state: "Rajasthan", lat: 26.9124, lng: 75.7873 },
  { name: "Haridwar", state: "Uttarakhand", lat: 29.9457, lng: 78.1642 },
  { name: "Prayagraj", state: "Uttar Pradesh", lat: 25.4358, lng: 81.8463 },
  { name: "Mumbai", state: "Maharashtra", lat: 19.076, lng: 72.8777 },
];

export const RASHI_NAMES = [
  { en: "Mesha (Aries)", hi: "मेष", lord: "Mars (Mangal)" },
  { en: "Vrishabha (Taurus)", hi: "वृषभ", lord: "Venus (Shukra)" },
  { en: "Mithuna (Gemini)", hi: "मिथुन", lord: "Mercury (Budha)" },
  { en: "Karka (Cancer)", hi: "कर्क", lord: "Moon (Chandra)" },
  { en: "Simha (Leo)", hi: "सिंह", lord: "Sun (Surya)" },
  { en: "Kanya (Virgo)", hi: "कन्या", lord: "Mercury (Budha)" },
  { en: "Tula (Libra)", hi: "तुला", lord: "Venus (Shukra)" },
  { en: "Vrishchika (Scorpio)", hi: "वृश्चिक", lord: "Mars (Mangal)" },
  { en: "Dhanu (Sagittarius)", hi: "धनु", lord: "Jupiter (Guru)" },
  { en: "Makara (Capricorn)", hi: "मकर", lord: "Saturn (Shani)" },
  { en: "Kumbha (Aquarius)", hi: "कुंभ", lord: "Saturn (Shani)" },
  { en: "Meena (Pisces)", hi: "मीन", lord: "Jupiter (Guru)" },
];

const NAKSHATRA_DATA = [
  { name: "Ashwini", lord: "Ketu" },
  { name: "Bharani", lord: "Venus" },
  { name: "Krittika", lord: "Sun" },
  { name: "Rohini", lord: "Moon" },
  { name: "Mrigashira", lord: "Mars" },
  { name: "Ardra", lord: "Rahu" },
  { name: "Punarvasu", lord: "Jupiter" },
  { name: "Pushya", lord: "Saturn" },
  { name: "Ashlesha", lord: "Mercury" },
  { name: "Magha", lord: "Ketu" },
  { name: "Purva Phalguni", lord: "Venus" },
  { name: "Uttara Phalguni", lord: "Sun" },
  { name: "Hasta", lord: "Moon" },
  { name: "Chitra", lord: "Mars" },
  { name: "Swati", lord: "Rahu" },
  { name: "Vishakha", lord: "Jupiter" },
  { name: "Anuradha", lord: "Saturn" },
  { name: "Jyeshtha", lord: "Mercury" },
  { name: "Mula", lord: "Ketu" },
  { name: "Purva Ashadha", lord: "Venus" },
  { name: "Uttara Ashadha", lord: "Sun" },
  { name: "Shravana", lord: "Moon" },
  { name: "Dhanishta", lord: "Mars" },
  { name: "Shatabhisha", lord: "Rahu" },
  { name: "Purva Bhadrapada", lord: "Jupiter" },
  { name: "Uttara Bhadrapada", lord: "Saturn" },
  { name: "Revati", lord: "Mercury" },
];

const VIMSHOTTARI_ORDER = [
  { lord: "Ketu", years: 7 },
  { lord: "Venus", years: 20 },
  { lord: "Sun", years: 6 },
  { lord: "Moon", years: 10 },
  { lord: "Mars", years: 7 },
  { lord: "Rahu", years: 18 },
  { lord: "Jupiter", years: 16 },
  { lord: "Saturn", years: 19 },
  { lord: "Mercury", years: 17 },
];

export interface PlanetPosition {
  planet: string;
  abbr: string;
  hindiAbbr: string;
  longitude: number;
  rashiIndex: number; // 0..11
  rashiName: string;
  degreeInSign: string;
  house: number; // 1..12
  nakshatra: string;
  pada: number;
}

export interface DashaPeriod {
  lord: string;
  years: number;
  startYear: number;
  endYear: number;
  isCurrent: boolean;
}

export interface VedicKundliChart {
  name: string;
  birthDate: string;
  birthTime: string;
  birthPlace: string;
  lat: number;
  lng: number;
  lagnaIndex: number; // 0..11
  lagnaName: string;
  lagnaDegree: string;
  moonRashi: string;
  moonNakshatra: string;
  moonPada: number;
  sunRashi: string;
  ayanamsaDeg: string;
  planets: PlanetPosition[];
  houses: Record<number, string[]>;
  dashaTimeline: DashaPeriod[];
  remedialShivaSuggestion: string;
}

const normDeg = (d: number) => ((d % 360) + 360) % 360;
const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

function formatSignDegree(lon: number): string {
  const within = normDeg(lon) % 30;
  const deg = Math.floor(within);
  const min = Math.floor((within - deg) * 60);
  return `${deg}°${String(min).padStart(2, "0")}'`;
}

function getLahiriAyanamsa(dateUtc: Date): number {
  const decYear =
    dateUtc.getUTCFullYear() + dateUtc.getUTCMonth() / 12 + dateUtc.getUTCDate() / 365.25;
  return 23.85 + (decYear - 2000) * 0.0139689;
}

function computeAscendantSidereal(birthUtc: Date, lat: number, lng: number, ayanamsa: number): number {
  const gmstHours = Astronomy.SiderealTime(birthUtc);
  const lstDeg = normDeg(gmstHours * 15 + lng);
  const lstRad = lstDeg * DEG2RAD;
  const epsRad = 23.4392911 * DEG2RAD;
  const latRad = lat * DEG2RAD;

  // Tropical Ascendant ecliptic longitude
  const y = -Math.cos(lstRad);
  const x = Math.sin(lstRad) * Math.cos(epsRad) + Math.tan(latRad) * Math.sin(epsRad);
  const tropAsc = normDeg(Math.atan2(y, x) * RAD2DEG + 180);
  return normDeg(tropAsc - ayanamsa);
}

export function generateVedicKundli(input: {
  name: string;
  birthDate: string; // YYYY-MM-DD
  birthTime: string; // HH:mm
  birthPlace: string;
  lat: number;
  lng: number;
}): VedicKundliChart {
  const [yStr, mStr, dStr] = input.birthDate.split("-");
  const [hhStr, mmStr] = (input.birthTime || "06:00").split(":");
  const year = Number(yStr) || 1998;
  const month = (Number(mStr) || 1) - 1;
  const day = Number(dStr) || 1;
  const hh = Number(hhStr) || 6;
  const mm = Number(mmStr) || 0;

  // Interpret birth time in IST (+05:30) and convert cleanly to UTC
  const istWallUtc = Date.UTC(year, month, day, hh, mm, 0);
  const birthUtc = new Date(istWallUtc - 5.5 * 3600000);
  const ayanamsa = getLahiriAyanamsa(birthUtc);

  const lagnaLon = computeAscendantSidereal(birthUtc, input.lat, input.lng, ayanamsa);
  const lagnaIndex = Math.floor(lagnaLon / 30) % 12;

  const bodies: Array<{ body: Astronomy.Body; label: string; abbr: string; hi: string }> = [
    { body: Astronomy.Body.Sun, label: "Sun (Surya)", abbr: "Su", hi: "सू" },
    { body: Astronomy.Body.Moon, label: "Moon (Chandra)", abbr: "Mo", hi: "चं" },
    { body: Astronomy.Body.Mars, label: "Mars (Mangal)", abbr: "Ma", hi: "मं" },
    { body: Astronomy.Body.Mercury, label: "Mercury (Budha)", abbr: "Me", hi: "बु" },
    { body: Astronomy.Body.Jupiter, label: "Jupiter (Guru)", abbr: "Ju", hi: "गु" },
    { body: Astronomy.Body.Venus, label: "Venus (Shukra)", abbr: "Ve", hi: "शु" },
    { body: Astronomy.Body.Saturn, label: "Saturn (Shani)", abbr: "Sa", hi: "श" },
  ];

  const planets: PlanetPosition[] = [];

  for (const b of bodies) {
    const vec = Astronomy.GeoVector(b.body, birthUtc, true);
    const ecl = Astronomy.Ecliptic(vec);
    const sidLon = normDeg(ecl.elon - ayanamsa);
    const rashiIdx = Math.floor(sidLon / 30) % 12;
    const nakSpan = 360 / 27;
    const nakIdx = Math.floor(sidLon / nakSpan) % 27;
    const pada = (Math.floor((sidLon % nakSpan) / (nakSpan / 4)) % 4) + 1;
    const house = ((rashiIdx - lagnaIndex + 12) % 12) + 1;

    planets.push({
      planet: b.label,
      abbr: b.abbr,
      hindiAbbr: b.hi,
      longitude: sidLon,
      rashiIndex: rashiIdx,
      rashiName: RASHI_NAMES[rashiIdx].en,
      degreeInSign: formatSignDegree(sidLon),
      house,
      nakshatra: NAKSHATRA_DATA[nakIdx].name,
      pada,
    });
  }

  // Mean Lunar Nodes (Rahu & Ketu)
  const jd = birthUtc.getTime() / 86400000 + 2440587.5;
  const daysJ2000 = jd - 2451545.0;
  const rahuTrop = normDeg(125.04452 - 0.0529537648 * daysJ2000);
  const rahuSid = normDeg(rahuTrop - ayanamsa);
  const ketuSid = normDeg(rahuSid + 180);

  [
    { label: "Rahu", abbr: "Ra", hi: "रा", lon: rahuSid },
    { label: "Ketu", abbr: "Ke", hi: "के", lon: ketuSid },
  ].forEach((n) => {
    const rashiIdx = Math.floor(n.lon / 30) % 12;
    const nakSpan = 360 / 27;
    const nakIdx = Math.floor(n.lon / nakSpan) % 27;
    const pada = (Math.floor((n.lon % nakSpan) / (nakSpan / 4)) % 4) + 1;
    const house = ((rashiIdx - lagnaIndex + 12) % 12) + 1;
    planets.push({
      planet: n.label,
      abbr: n.abbr,
      hindiAbbr: n.hi,
      longitude: n.lon,
      rashiIndex: rashiIdx,
      rashiName: RASHI_NAMES[rashiIdx].en,
      degreeInSign: formatSignDegree(n.lon),
      house,
      nakshatra: NAKSHATRA_DATA[nakIdx].name,
      pada,
    });
  });

  // Group into Houses 1..12 for North Indian Diamond Chart
  const houses: Record<number, string[]> = {};
  for (let h = 1; h <= 12; h++) houses[h] = [];
  for (const p of planets) {
    houses[p.house].push(`${p.abbr} (${p.hindiAbbr})`);
  }

  const moon = planets.find((p) => p.abbr === "Mo")!;
  const sun = planets.find((p) => p.abbr === "Su")!;

  // Vimshottari Mahadasha Calculation based on Moon Nakshatra progress
  const nakSpan = 360 / 27;
  const moonNakIdx = Math.floor(moon.longitude / nakSpan) % 27;
  const startLord = NAKSHATRA_DATA[moonNakIdx].lord;
  const orderIdx = VIMSHOTTARI_ORDER.findIndex((v) => v.lord === startLord);
  const fracDone = (moon.longitude % nakSpan) / nakSpan;
  const birthYearDecimal = year + month / 12 + day / 365.25;
  const currentYearDecimal = new Date().getFullYear() + new Date().getMonth() / 12;

  const dashaTimeline: DashaPeriod[] = [];
  let cursorYear = birthYearDecimal;
  for (let step = 0; step < 9; step++) {
    const entry = VIMSHOTTARI_ORDER[(orderIdx + step) % 9];
    const span = step === 0 ? entry.years * (1 - fracDone) : entry.years;
    const endYear = cursorYear + span;
    dashaTimeline.push({
      lord: entry.lord,
      years: Math.round(span * 10) / 10,
      startYear: Math.round(cursorYear),
      endYear: Math.round(endYear),
      isCurrent: currentYearDecimal >= cursorYear && currentYearDecimal < endYear,
    });
    cursorYear = endYear;
  }

  const activeDasha = dashaTimeline.find((d) => d.isCurrent)?.lord || dashaTimeline[0].lord;

  const remedialShivaSuggestion =
    activeDasha === "Saturn" || activeDasha === "Rahu" || activeDasha === "Ketu"
      ? "Chant 108 beads of Maha Mrityunjaya Mantra & offer Jalabhishek + Bilvapatra to Twin Shivlings on Somwar / Saturday."
      : "Perform 14-Step Panchamrit Rudrabhishek on Mondays & offer fresh Belpatra with sacred Chandan Tilak.";

  return {
    name: input.name.trim() || "Devotee",
    birthDate: input.birthDate,
    birthTime: input.birthTime,
    birthPlace: input.birthPlace,
    lat: input.lat,
    lng: input.lng,
    lagnaIndex,
    lagnaName: RASHI_NAMES[lagnaIndex].en,
    lagnaDegree: formatSignDegree(lagnaLon),
    moonRashi: moon.rashiName,
    moonNakshatra: moon.nakshatra,
    moonPada: moon.pada,
    sunRashi: sun.rashiName,
    ayanamsaDeg: `${ayanamsa.toFixed(2)}°`,
    planets,
    houses,
    dashaTimeline,
    remedialShivaSuggestion,
  };
}
