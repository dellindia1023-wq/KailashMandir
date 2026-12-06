import { Moon, Sparkles, Sunrise, Sun, Clock, Sunset } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export interface RitualEntry {
  time: string;
  name: string;
  desc: string;
  special?: boolean;
  icon?: any;
}

export interface ReligiousImportanceEntry {
  title: string;
  desc: string;
}

export interface NearbyAttractionEntry {
  name: string;
  distance?: string;
  desc?: string;
}

const ABOUT_EXTENDED_SLUG = "about-cms-extended-sections";

export const getDefaultRituals = () => [
  { time: "4:00 AM", name: "Mangla Aarti", icon: Moon, desc: "The first aarti of the day, performed in the sacred pre-dawn hours. The temple resonates with the sound of bells and conch shells.", special: true },
  { time: "4:30 AM", name: "Abhishek & Shringar", icon: Sparkles, desc: "The sacred Shivling is bathed with milk, honey, curd, ghee, and gangajal, followed by elaborate decoration.", special: false },
  { time: "5:00 AM", name: "Shringar Darshan", icon: Sunrise, desc: "First darshan of the day where devotees witness the beautifully adorned Shivling with flowers and chandan.", special: false },
  { time: "7:30 AM", name: "Bhog Aarti", icon: Sun, desc: "Morning bhog (food offering) is prepared and offered to Lord Shiva with devotional hymns.", special: false },
  { time: "12:00 PM", name: "Raj Bhog Aarti", icon: Sun, desc: "The grand midday aarti with elaborate bhog offering. Temple doors close after this for afternoon rest.", special: true },
  { time: "4:00 PM", name: "Temple Reopens", icon: Clock, desc: "Evening darshan begins. Devotees gather for the sacred evening atmosphere.", special: false },
  { time: "7:30 PM", name: "Sandhya Aarti", icon: Sunset, desc: "The most attended aarti of the day. Hundreds of diyas are lit creating a mesmerizing divine atmosphere.", special: true },
  { time: "9:00 PM", name: "Shayan Aarti", icon: Moon, desc: "The final aarti of the day. Lord Shiva is offered rest for the night with lullaby bhajans.", special: false },
];

export const normalizeRitualItems = (items: any[] | null | undefined): RitualEntry[] => {
  if (!Array.isArray(items) || items.length === 0) return getDefaultRituals();

  const normalized = items
    .filter((item) => item && typeof item === "object")
    .map((item) => ({
      time: String(item?.time || item?.schedule || ""),
      name: String(item?.name || item?.title || "Ritual"),
      desc: String(item?.desc || item?.description || "Daily worship offering."),
      special: Boolean(item?.special ?? item?.is_special ?? false),
      icon: item?.icon || Moon,
    }));

  return normalized.length ? normalized : getDefaultRituals();
};

export const getDefaultReligiousImportance = (): ReligiousImportanceEntry[] => [
  {
    title: "Installed by Lord Parashurama",
    desc: "Sacred twin Shivlings consecrated together by Lord Parashurama according to ancient tradition.",
  },
  {
    title: "Represent the divine energy of Lord Shiva",
    desc: "Embodying cosmic balance, tapasya, and timeless spiritual grace.",
  },
  {
    title: "Worshiping them removes obstacles and sins",
    desc: "Devotees perform Jalabhishek & Rudrabhishek here for peace and purification.",
  },
  {
    title: "Devotees believe prayers here bring quick blessings",
    desc: "Sacred wishes offered with pure devotion receive divine grace.",
  },
];

export const getDefaultNearbyAttractions = (): NearbyAttractionEntry[] => [
  { name: "Akbar's Tomb, Sikandra", distance: "4 km", desc: "Historic Mughal architectural complex near NH-19." },
  { name: "Taj Mahal", distance: "15 km", desc: "UNESCO World Heritage monument along the Yamuna River." },
  { name: "Agra Fort", distance: "14 km", desc: "16th-century red sandstone fort and heritage landmark." },
  { name: "Mehtab Bagh", distance: "15 km", desc: "Scenic riverfront garden across from Taj Mahal." },
];

export const normalizeReligiousImportance = (items: unknown): ReligiousImportanceEntry[] => {
  if (!Array.isArray(items)) return [];
  return items
    .filter((it): it is Record<string, any> => !!it && typeof it === "object")
    .map((it) => ({
      title: String(it.title || it.heading || "").trim(),
      desc: String(it.desc || it.description || "").trim(),
    }))
    .filter((it) => it.title || it.desc);
};

export const normalizeNearbyAttractions = (items: unknown): NearbyAttractionEntry[] => {
  if (!Array.isArray(items)) return [];
  return items
    .filter((it): it is Record<string, any> => !!it && typeof it === "object")
    .map((it) => ({
      name: String(it.name || it.title || "").trim(),
      distance: String(it.distance || "").trim(),
      desc: String(it.desc || it.description || "").trim(),
    }))
    .filter((it) => it.name);
};

export const getVisibleAboutEntries = (items: any[] | null | undefined) => {
  if (!Array.isArray(items)) return [];
  return items.filter((item) => {
    if (!item || typeof item !== "object") return false;
    const values = Object.values(item as Record<string, unknown>);
    return values.some((value) => {
      if (typeof value === "string") return value.trim().length > 0;
      return value !== null && value !== undefined && value !== false;
    });
  });
};

export async function fetchExtendedAboutSections(aboutRow?: Record<string, any> | null): Promise<{
  religious_importance: ReligiousImportanceEntry[];
  nearby_attractions: NearbyAttractionEntry[];
}> {
  const fromRowImportance = normalizeReligiousImportance(aboutRow?.religious_importance);
  const fromRowNearby = normalizeNearbyAttractions(aboutRow?.nearby_attractions);
  if (fromRowImportance.length > 0 && fromRowNearby.length > 0) {
    return {
      religious_importance: fromRowImportance,
      nearby_attractions: fromRowNearby,
    };
  }

  const { data: camp } = await supabase
    .from("campaigns")
    .select("content")
    .eq("slug", ABOUT_EXTENDED_SLUG)
    .maybeSingle();

  const c = ((camp as any)?.content || {}) as Record<string, any>;
  const fromCampImportance = normalizeReligiousImportance(c.religious_importance);
  const fromCampNearby = normalizeNearbyAttractions(c.nearby_attractions);

  return {
    religious_importance: fromRowImportance.length > 0 ? fromRowImportance : fromCampImportance,
    nearby_attractions: fromRowNearby.length > 0 ? fromRowNearby : fromCampNearby,
  };
}

export async function saveExtendedAboutSections(
  data: {
    religious_importance: ReligiousImportanceEntry[];
    nearby_attractions: NearbyAttractionEntry[];
  },
  userId?: string | null,
  requireMirror = false
): Promise<void> {
  const { data: existingCamp } = await supabase
    .from("campaigns")
    .select("id")
    .eq("slug", ABOUT_EXTENDED_SLUG)
    .maybeSingle();

  const payload = {
    name: "About Page Religious Importance & Nearby Attractions",
    slug: ABOUT_EXTENDED_SLUG,
    type: "about_cms_extended",
    status: "running",
    priority: 999,
    is_active: true,
    locations: [],
    targeting_rules: { internal_about_cms: true },
    content: data,
    ctas: [],
    updated_by: userId || null,
    updated_at: new Date().toISOString(),
  };

  let error: any = null;
  if ((existingCamp as any)?.id) {
    ({ error } = await supabase.from("campaigns").update(payload as any).eq("id", (existingCamp as any).id));
  } else {
    ({ error } = await supabase.from("campaigns").insert({ ...payload, created_by: userId || null } as any));
  }

  if (error) {
    console.warn("Extended About mirror save warning:", error);
    if (requireMirror) throw error;
  }
}
