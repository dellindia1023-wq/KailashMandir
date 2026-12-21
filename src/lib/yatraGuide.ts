import { supabase } from "@/integrations/supabase/client";
import { readSwrCache, writeSwrCache } from "@/lib/sanctumDefaults";
import {
  isOptionalEndpointMissing,
  markOptionalEndpointMissingIf404,
} from "@/lib/supabaseTableAvailability";

export type YatraCategory =
  | "Route & Distance"
  | "Temple Etiquette"
  | "Nearby Temples"
  | "Transport & Parking";

export interface YatraGuideItem {
  id: string;
  title: string;
  category: YatraCategory;
  description: string;
  distance_km?: string | null;
  travel_time?: string | null;
  map_url?: string | null;
  icon?: string | null;
  sort_order: number;
  is_active: boolean;
}

export const YATRA_CATEGORIES: YatraCategory[] = [
  "Route & Distance",
  "Transport & Parking",
  "Temple Etiquette",
  "Nearby Temples",
];

export const DEFAULT_SEED_YATRA_ITEMS: Array<Omit<YatraGuideItem, "id">> = [
  {
    title: "Sikandra Tomb (Akbar Tomb NH-19)",
    category: "Route & Distance",
    description: "Turn right from Sikandra Tiraha towards Kailash Village along Yamuna Bank road.",
    distance_km: "3.5 km",
    travel_time: "10 mins",
    map_url: "https://www.google.com/maps/search/?api=1&query=Kailash+Mahadev+Temple+Sikandra+Agra",
    icon: "Navigation",
    sort_order: 1,
    is_active: true,
  },
  {
    title: "Agra Cantt Railway Station",
    category: "Route & Distance",
    description: "Direct cab/auto access via MG Road & NH-19 towards Sikandra Kailash Gate.",
    distance_km: "11 km",
    travel_time: "28 mins",
    map_url: "https://www.google.com/maps/search/?api=1&query=Agra+Cantt+to+Kailash+Mahadev+Temple",
    icon: "Train",
    sort_order: 2,
    is_active: true,
  },
  {
    title: "Taj Mahal & Agra Fort",
    category: "Route & Distance",
    description: "Scenic drive along Yamuna Kinara & NH-19 bypass to Shri Kailash Mandir, Sikandra.",
    distance_km: "14 km",
    travel_time: "35 mins",
    map_url: "https://www.google.com/maps/search/?api=1&query=Taj+Mahal+to+Kailash+Mahadev+Temple+Agra",
    icon: "Landmark",
    sort_order: 3,
    is_active: true,
  },
  {
    title: "ISBT Agra Bus Terminal",
    category: "Route & Distance",
    description: "Frequent e-rickshaws & auto services directly to Kailash Mandir Link Road.",
    distance_km: "6.5 km",
    travel_time: "15 mins",
    map_url: "https://www.google.com/maps/search/?api=1&query=ISBT+Agra+to+Kailash+Mandir",
    icon: "Bus",
    sort_order: 4,
    is_active: true,
  },
  {
    title: "Courtyard Parking & Free Juta Ghar",
    category: "Transport & Parking",
    description: "Dedicated 2-wheeler & car parking near courtyard plus complimentary footwear stand at the entry gate.",
    distance_km: "0 km",
    travel_time: "At Gate",
    map_url: "https://www.google.com/maps/search/?api=1&query=Kailash+Mahadev+Temple+Sikandra+Agra",
    icon: "Car",
    sort_order: 5,
    is_active: true,
  },
  {
    title: "Garbhagriha Darshan & Attire Etiquette",
    category: "Temple Etiquette",
    description: "Morning Darshan 5:30 AM – 12:30 PM, Evening 4:00 PM – 10:00 PM. Photography is prohibited inside the inner sanctum.",
    distance_km: "0 km",
    travel_time: "Daily",
    map_url: null,
    icon: "ShieldCheck",
    sort_order: 6,
    is_active: true,
  },
  {
    title: "Agra Panchkoshi Shiva Circuit",
    category: "Nearby Temples",
    description: "Connect your yatra to Balkeshwar, Mankameshwar, Rajeshwar, and Prithvinath Mahadev temples across Agra.",
    distance_km: "Circuit",
    travel_time: "Half Day",
    map_url: "https://www.google.com/maps/search/?api=1&query=Kailash+Mahadev+Temple+Agra",
    icon: "Compass",
    sort_order: 7,
    is_active: true,
  },
];

const YATRA_SWR_KEY = "kailash_yatra_guide_swr";
const supabaseAny = supabase as any;

export async function fetchYatraGuideItems(includeInactive = false): Promise<YatraGuideItem[]> {
  const cached = readSwrCache<YatraGuideItem[]>(YATRA_SWR_KEY);

  try {
    if (!isOptionalEndpointMissing("table:yatra_guide_items")) {
      let query = supabaseAny
        .from("yatra_guide_items")
        .select("*")
        .order("sort_order", { ascending: true });

      if (!includeInactive) {
        query = query.eq("is_active", true);
      }

      const { data, error } = await query;

      if (!error && Array.isArray(data)) {
        if (data.length > 0) {
          const items = data as YatraGuideItem[];
          if (!includeInactive) writeSwrCache(YATRA_SWR_KEY, items);
          return items;
        }

        // Attempt automatic seed if DB table exists and is empty
        if (includeInactive) {
          const seeded = await seedDefaultYatraGuideItems();
          if (seeded.length > 0) return seeded;
        }
      } else if (error) {
        markOptionalEndpointMissingIf404("table:yatra_guide_items", error);
      }
    }
  } catch {
    // fallback below when migration is pending or offline
  }

  if (cached && cached.length > 0) {
    return includeInactive ? cached : cached.filter((item) => item.is_active);
  }

  return DEFAULT_SEED_YATRA_ITEMS.map((item, idx) => ({
    ...item,
    id: `seed-yatra-${idx + 1}`,
  }));
}

export async function seedDefaultYatraGuideItems(): Promise<YatraGuideItem[]> {
  try {
    const { data, error } = await supabaseAny
      .from("yatra_guide_items")
      .insert(DEFAULT_SEED_YATRA_ITEMS)
      .select();

    if (!error && Array.isArray(data)) {
      const items = (data as YatraGuideItem[]).sort((a, b) => a.sort_order - b.sort_order);
      writeSwrCache(YATRA_SWR_KEY, items.filter((i) => i.is_active));
      return items;
    }
  } catch {
    // ignore if non-admin or offline
  }
  return [];
}

export async function upsertYatraGuideItem(
  payload: Partial<YatraGuideItem> & { title: string; category: YatraCategory; description: string }
): Promise<YatraGuideItem> {
  const row = {
    title: payload.title.trim(),
    category: payload.category,
    description: payload.description.trim(),
    distance_km: payload.distance_km?.trim() || null,
    travel_time: payload.travel_time?.trim() || null,
    map_url: payload.map_url?.trim() || null,
    icon: payload.icon || "MapPin",
    sort_order: Number(payload.sort_order) || 1,
    is_active: payload.is_active !== false,
    updated_at: new Date().toISOString(),
  };

  if (payload.id && !payload.id.startsWith("seed-")) {
    const { data, error } = await supabaseAny
      .from("yatra_guide_items")
      .update(row)
      .eq("id", payload.id)
      .select()
      .single();
    if (error) throw error;
    return data as YatraGuideItem;
  }

  const { data, error } = await supabaseAny
    .from("yatra_guide_items")
    .insert(row)
    .select()
    .single();
  if (error) throw error;
  return data as YatraGuideItem;
}

export async function deleteYatraGuideItem(id: string): Promise<void> {
  const { error } = await supabaseAny.from("yatra_guide_items").delete().eq("id", id);
  if (error) throw error;
}
