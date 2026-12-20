import type { AartiTiming } from "@/hooks/useAartiTimings";

export const HERITAGE_YEARS_FALLBACK = 500;

export const FALLBACK_AARTI_TIMINGS: AartiTiming[] = [
  {
    id: "fallback-mangla",
    name: "Mangla Aarti",
    start_time: "05:30",
    end_time: "06:15",
    description: "Early dawn awakening aarti and Abhishek darshan inside Garbhagriha.",
    is_special: true,
    order: 1,
    is_active: true,
  },
  {
    id: "fallback-shringar",
    name: "Shringar & Morning Darshan",
    start_time: "07:00",
    end_time: "12:00",
    description: "Sacred Chandan, Belpatra, and floral Shringar darshan of Twin Shivlings.",
    is_special: false,
    order: 2,
    is_active: true,
  },
  {
    id: "fallback-bhog",
    name: "Madhyahan Bhog Aarti",
    start_time: "12:00",
    end_time: "12:30",
    description: "Midday Naivedya and Aarti offering before afternoon Sanctum rest.",
    is_special: false,
    order: 3,
    is_active: true,
  },
  {
    id: "fallback-sandhya",
    name: "Sandhya Aarti",
    start_time: "18:30",
    end_time: "19:30",
    description: "Evening lamp-lit aarti along the serene Yamuna Bank courtyard.",
    is_special: true,
    order: 4,
    is_active: true,
  },
  {
    id: "fallback-shayan",
    name: "Shayan Aarti",
    start_time: "21:30",
    end_time: "22:00",
    description: "Night closing prayers and peaceful Vishram Aarti of Baba Kailash Mahadev.",
    is_special: false,
    order: 5,
    is_active: true,
  },
];

export const FALLBACK_DARSHAN_SLOTS = [
  { day_of_week: 0, start_time: "05:30", end_time: "12:30", is_active: true, label: "Morning Sanctum Darshan" },
  { day_of_week: 0, start_time: "16:00", end_time: "22:00", is_active: true, label: "Evening Sandhya Darshan" },
];

export interface UpcomingFestivalFallback {
  id: string;
  event_name: string;
  start_date: string;
  end_date: string | null;
  location: string | null;
  image_url: string | null;
  description: string;
}

/**
 * Generates future recurring Shiva festival dates starting from today's IST date
 * so public event feeds never fall back to expired dates.
 */
export function getUpcomingShivaFestivalsFallback(limit = 3): UpcomingFestivalFallback[] {
  const now = new Date();
  const istNow = new Date(now.getTime() + now.getTimezoneOffset() * 60000 + 5.5 * 3600000);
  const year = istNow.getFullYear();
  const todayStr = istNow.toISOString().split("T")[0];

  const getNextDayOfWeek = (targetDay: number, daysAheadMin = 1) => {
    const d = new Date(istNow);
    d.setDate(d.getDate() + daysAheadMin);
    while (d.getDay() !== targetDay) {
      d.setDate(d.getDate() + 1);
    }
    return d.toISOString().split("T")[0];
  };

  const candidates: UpcomingFestivalFallback[] = [
    {
      id: "auto-pradosh-vrata",
      event_name: "Pradosh Vrat & Sandhya Rudrabhishek",
      start_date: getNextDayOfWeek(1, 1),
      end_date: null,
      location: "Kailash Mahadev Garbhagriha, Sikandra",
      image_url: null,
      description:
        "Sacred twilight Shiva worship featuring Panchamrit Abhishek, Belpatra Arpan, and evening Pradosh Aarti.",
    },
    {
      id: "auto-mahashivratri-2027",
      event_name: "Maha Shivaratri Mahotsav",
      start_date: `${year + (todayStr > `${year}-03-06` ? 1 : 0)}-03-06`,
      end_date: null,
      location: "Shri Kailash Mahadev Mandir Premises, Agra",
      image_url: null,
      description:
        "Four-Prahar all-night Rudrabhishek, grand Twin Shivling Shringar, and continuous Om Namah Shivaya chanting.",
    },
    {
      id: "auto-shravan-somwar-2027",
      event_name: "Shravan Somwar Kanwar & Jalabhishek",
      start_date: `${year + (todayStr > `${year}-07-26` ? 1 : 0)}-07-26`,
      end_date: null,
      location: "Yamuna Bank, Kailash Mandir, Sikandra",
      image_url: null,
      description:
        "Holy Shravan Monday Jalabhishek of Twin Shivlings established by Lord Parashurama on the banks of Yamuna.",
    },
    {
      id: "auto-kailash-mela-2027",
      event_name: "Agra Kailash Mela & Twin Shivling Utsav",
      start_date: `${year + (todayStr > `${year}-08-23` ? 1 : 0)}-08-23`,
      end_date: null,
      location: "Kailash Temple & Yamuna Ghat Courtyard",
      image_url: null,
      description:
        "Historic annual Agra Kailash fair celebrated in Shravan Bhadrapada with grand cultural and devotional gatherings.",
    },
  ];

  return candidates
    .filter((ev) => ev.start_date >= todayStr)
    .sort((a, b) => a.start_date.localeCompare(b.start_date))
    .slice(0, limit);
}

export const AGRA_YATRA_GUIDE = {
  templeName: "Shri Kailash Mahadev Mandir",
  locality: "Kailash Village, Yamuna Bank, Sikandra, Agra — 282007",
  mapsUrl: "https://www.google.com/maps/search/?api=1&query=Kailash+Mahadev+Temple+Sikandra+Agra",
  directionsEmbedUrl:
    "https://maps.google.com/maps?q=Kailash%20Mahadev%20Temple%20Sikandra%20Agra&t=&z=14&ie=UTF8&iwloc=&output=embed",
  distances: [
    { label: "Sikandra Tomb (NH-19)", value: "~3.5 km (10 mins)" },
    { label: "Raja Ki Mandi Railway Stn", value: "~11 km (25 mins)" },
    { label: "Agra Cantt Railway Station", value: "~15 km (32 mins)" },
    { label: "ISBT Agra Bus Terminal", value: "~7.5 km (18 mins)" },
  ],
  facilities: [
    "Dedicated car & two-wheeler parking near temple courtyard",
    "Free Shoe / Chappal Stand (Juta Ghar) at main entry gate",
    "Pure Yamuna Bank ghat access & drinking water kiosks",
    "Wheelchair-friendly courtyard approach & Mandir Trust helpdesk",
  ],
  etiquette: [
    "Morning Darshan: 5:30 AM – 12:30 PM • Evening: 4:00 PM – 10:00 PM",
    "Photography is prohibited inside the inner Garbhagriha",
    "Modest, traditional attire is welcomed for Rudrabhishek & Sankalp",
  ],
};

export function readSwrCache<T>(key: string): T | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function writeSwrCache<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota failures
  }
}
