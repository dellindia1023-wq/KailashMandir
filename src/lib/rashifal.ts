import type { DailyPanchang } from "@/lib/panchang";

export interface RashiMeta {
  slug: string;
  hiName: string;
  enName: string;
  symbol: string;
  lord: string;
  element: string;
  luckyColorHi: string;
  luckyNumber: number;
}

export interface DailyRashifalData {
  slug: string;
  hiName: string;
  enName: string;
  symbol: string;
  dateLabel: string;
  source: "live-api" | "vedic-transit";
  overviewHi: string;
  healthHi: string;
  careerWealthHi: string;
  familyHi: string;
  luckyColorHi: string;
  luckyNumber: number;
  luckyTimeHi: string;
  englishForecast?: string;
}

export const RASHI_LIST: RashiMeta[] = [
  { slug: "aries", hiName: "मेष", enName: "Aries", symbol: "♈", lord: "मंगल", element: "अग्नि", luckyColorHi: "सिंदूरी लाल", luckyNumber: 9 },
  { slug: "taurus", hiName: "वृषभ", enName: "Taurus", symbol: "♉", lord: "शुक्र", element: "पृथ्वी", luckyColorHi: "श्वेत क्रीम", luckyNumber: 6 },
  { slug: "gemini", hiName: "मिथुन", enName: "Gemini", symbol: "♊", lord: "बुध", element: "वायु", luckyColorHi: "हरा पन्ना", luckyNumber: 5 },
  { slug: "cancer", hiName: "कर्क", enName: "Cancer", symbol: "♋", lord: "चंद्र", element: "जल", luckyColorHi: "मोती सफेद", luckyNumber: 2 },
  { slug: "leo", hiName: "सिंह", enName: "Leo", symbol: "♌", lord: "सूर्य", element: "अग्नि", luckyColorHi: "स्वर्ण केसरिया", luckyNumber: 1 },
  { slug: "virgo", hiName: "कन्या", enName: "Virgo", symbol: "♍", lord: "बुध", element: "पृथ्वी", luckyColorHi: "हल्का हरा", luckyNumber: 5 },
  { slug: "libra", hiName: "तुला", enName: "Libra", symbol: "♎", lord: "शुक्र", element: "वायु", luckyColorHi: "गुलाबी श्वेत", luckyNumber: 6 },
  { slug: "scorpio", hiName: "वृश्चिक", enName: "Scorpio", symbol: "♏", lord: "मंगल", element: "जल", luckyColorHi: "गहरा लाल", luckyNumber: 9 },
  { slug: "sagittarius", hiName: "धनु", enName: "Sagittarius", symbol: "♐", lord: "गुरु", element: "अग्नि", luckyColorHi: "पीतांबर पीला", luckyNumber: 3 },
  { slug: "capricorn", hiName: "मकर", enName: "Capricorn", symbol: "♑", lord: "शनि", element: "पृथ्वी", luckyColorHi: "नीला आसमानी", luckyNumber: 8 },
  { slug: "aquarius", hiName: "कुंभ", enName: "Aquarius", symbol: "♒", lord: "शनि", element: "वायु", luckyColorHi: "गहरा नीला", luckyNumber: 8 },
  { slug: "pisces", hiName: "मीन", enName: "Pisces", symbol: "♓", lord: "गुरु", element: "जल", luckyColorHi: "सुनहरा पीला", luckyNumber: 3 },
];

const HEALTH_VARIATIONS = [
  "प्रातः स्नान-ध्यान व हल्का प्राणायाम दिनभर स्फूर्ति व मानसिक शांति देगा।",
  "ऊर्जा संतुलित रहेगी; मौसमी खानपान व पर्याप्त जल का सेवन उत्तम रहेगा।",
  "शारीरिक थकान से बचने हेतु विश्राम और संध्या दीप-ध्यान लाभकारी है।",
  "योग व सात्विक आहार से मन प्रसन्न रहेगा और तनाव दूर होगा।",
];

const CAREER_VARIATIONS = [
  "अटके हुए कार्यों में गति आएगी; वरिष्ठों के सहयोग से लाभ व सम्मान संभव है।",
  "आर्थिक निर्णयों में धैर्य लाभ देगा; व्यापार व सेवा कार्य में उन्नति के योग हैं।",
  "नवीन अवसर प्राप्त हो सकते हैं; परिश्रम का सार्थक फल शाम तक दिखेगा।",
  "धन प्रबंधन सुदृढ़ रहेगा; धार्मिक दान व सत्कर्म से कार्यसिद्धि मिलेगी।",
];

const FAMILY_VARIATIONS = [
  "परिवार में सौहार्द और बड़ों का आशीर्वाद बना रहेगा; शुभ समाचार मिल सकता है।",
  "माता-पिता व जीवनसाथी के साथ मधुर संवाद से घर में शांति का वातावरण रहेगा।",
  "पारिवारिक उत्सव या मंदिर दर्शन का सुखद संयोग बन सकता है।",
  "मित्रों व परिजनों के सहयोग से महत्वपूर्ण पारिवारिक दायित्व पूरे होंगे।",
];

function computeDailyVariation(rashiIdx: number, panchang: DailyPanchang): DailyRashifalData {
  const rashi = RASHI_LIST[rashiIdx] || RASHI_LIST[0];
  const seed = Math.abs(rashiIdx * 7 + panchang.dayNumber + panchang.tithiIndex + (panchang.yearNumber % 10));
  return {
    slug: rashi.slug,
    hiName: rashi.hiName,
    enName: rashi.enName,
    symbol: rashi.symbol,
    dateLabel: panchang.dateLabel,
    source: "vedic-transit",
    overviewHi: `आज ${panchang.vaarHi} (${panchang.pakshaHi} ${panchang.tithiHiOnly}) व ${panchang.nakshatraHi} नक्षत्र के प्रभाव से ${rashi.hiName} राशि के लिए दिन संतुलित व शुभ है। स्वामी ग्रह ${rashi.lord} के प्रभाव से भगवान शिव का स्मरण कार्यसिद्धि देगा।`,
    healthHi: HEALTH_VARIATIONS[seed % HEALTH_VARIATIONS.length],
    careerWealthHi: CAREER_VARIATIONS[(seed + 1) % CAREER_VARIATIONS.length],
    familyHi: FAMILY_VARIATIONS[(seed + 2) % FAMILY_VARIATIONS.length],
    luckyColorHi: rashi.luckyColorHi,
    luckyNumber: ((rashi.luckyNumber + (panchang.dayNumber % 5) - 1) % 9) + 1,
    luckyTimeHi: panchang.abhijitMuhurat,
  };
}

export async function fetchDailyRashifalForSign(
  rashiSlug: string,
  panchang: DailyPanchang
): Promise<DailyRashifalData> {
  const idx = Math.max(
    0,
    RASHI_LIST.findIndex((r) => r.slug === rashiSlug)
  );
  const base = computeDailyVariation(idx, panchang);

  if (typeof window === "undefined" || typeof fetch === "undefined") {
    return base;
  }

  try {
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = controller ? window.setTimeout(() => controller.abort(), 3800) : null;
    const resp = await fetch(`/api/rashifal?sign=${encodeURIComponent(base.slug)}&day=TODAY`, {
      signal: controller?.signal,
    });
    if (timer) window.clearTimeout(timer);

    if (resp.ok) {
      const json = await resp.json();
      const forecastEn = String(json?.horoscope_data || json?.data?.horoscope_data || "").trim();
      if (forecastEn) {
        return {
          ...base,
          source: "live-api",
          englishForecast: forecastEn,
          overviewHi: `${base.overviewHi} (दैनिक गोचर अपडेट सक्रिय)`,
        };
      }
    }
  } catch {
    // Clean fallback to deterministic Vedic lunar-transit horoscope when offline or CORS-blocked
  }

  return base;
}
