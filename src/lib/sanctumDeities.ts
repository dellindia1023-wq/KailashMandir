import { supabase } from "@/integrations/supabase/client";
import { readSwrCache, writeSwrCache } from "@/lib/sanctumDefaults";

export type ShrineMode = "twin_abhishek" | "single_abhishek" | "darshan_puja";

export interface TempleDeity {
  id: string;
  slug: string;
  name: string;
  hindi_name?: string | null;
  subtitle?: string | null;
  icon_emoji?: string | null;
  avatar_url?: string | null;
  abhishek_image_url?: string | null;
  shringar_image_url?: string | null;
  shrine_mode: ShrineMode;
  left_target_x: number;
  left_target_y: number;
  right_target_x: number;
  right_target_y: number;
  mantra_title?: string | null;
  mantra_text?: string | null;
  audio_url?: string | null;
  audio_title?: string | null;
  sort_order: number;
  is_active: boolean;
}

export interface TempleSanctumSettings {
  id?: string;
  background_audio_url?: string | null;
  background_audio_title: string;
  auto_play_audio: boolean;
  daily_darshan_heading: string;
  daily_note?: string | null;
}

export const DEFAULT_SANCTUM_SETTINGS: TempleSanctumSettings = {
  background_audio_url: null,
  background_audio_title: "ॐ नमः शिवाय · Shiv Panchakshara Mantra",
  auto_play_audio: true,
  daily_darshan_heading: "Har Har Mahadev · Aaj Ke Darshan",
  daily_note: null,
};

export const DEFAULT_TEMPLE_DEITIES: TempleDeity[] = [
  {
    id: "seed-deity-mahadev",
    slug: "kailash-mahadev",
    name: "Baba Kailash Mahadev",
    hindi_name: "बाबा कैलाश महादेव",
    subtitle: "Twin Shivlings · Garbhagriha",
    icon_emoji: "🔱",
    avatar_url: "/images/sanctum/twin-shivling-shringar.jpg",
    abhishek_image_url: "/images/sanctum/twin-shivling-abhishek.jpg",
    shringar_image_url: "/images/sanctum/twin-shivling-shringar.jpg",
    shrine_mode: "twin_abhishek",
    left_target_x: 0.275,
    left_target_y: 0.305,
    right_target_x: 0.685,
    right_target_y: 0.335,
    mantra_title: "Shiv Panchakshara Mantra",
    mantra_text: "ॐ नमः शिवाय। गङ्गाधराय शिवशङ्कराय नमः॥",
    audio_url: null,
    audio_title: "ॐ नमः शिवाय · Shiv Panchakshara",
    sort_order: 1,
    is_active: true,
  },
  {
    id: "seed-deity-laxmi",
    slug: "maa-laxmi",
    name: "Maa Laxmi & Parvati",
    hindi_name: "माँ लक्ष्मी एवं माता पार्वती",
    subtitle: "Vaibhav & Annapurna Shrine",
    icon_emoji: "🪷",
    avatar_url: null,
    abhishek_image_url: null,
    shringar_image_url: "/images/sanctum/twin-shivling-shringar.jpg",
    shrine_mode: "darshan_puja",
    left_target_x: 0.5,
    left_target_y: 0.36,
    right_target_x: 0.5,
    right_target_y: 0.36,
    mantra_title: "Shri Mahalaxmi Mantra",
    mantra_text: "ॐ श्रीं ह्रीं श्रीं कमले कमलालये प्रसीद प्रसीद ॐ महादेव्यै नमः॥",
    audio_url: null,
    audio_title: "ॐ श्रीं महालक्ष्म्यै नमः",
    sort_order: 2,
    is_active: true,
  },
  {
    id: "seed-deity-ganesh",
    slug: "ganesh-ji",
    name: "Shri Ganesh Ji",
    hindi_name: "श्री गणेश जी",
    subtitle: "Vighnaharta Pratham Pujya",
    icon_emoji: "🐘",
    avatar_url: null,
    abhishek_image_url: null,
    shringar_image_url: "/images/sanctum/twin-shivling-shringar.jpg",
    shrine_mode: "darshan_puja",
    left_target_x: 0.5,
    left_target_y: 0.36,
    right_target_x: 0.5,
    right_target_y: 0.36,
    mantra_title: "Vakratunda Mahakaya Mantra",
    mantra_text: "ॐ गं गणपतये नमः। वक्रतुण्ड महाकाय सूर्यकोटि समप्रभ॥",
    audio_url: null,
    audio_title: "ॐ गं गणपतये नमः",
    sort_order: 3,
    is_active: true,
  },
  {
    id: "seed-deity-hanuman",
    slug: "hanuman-ji",
    name: "Shri Hanuman Ji",
    hindi_name: "श्री संकट मोचन हनुमान जी",
    subtitle: "Rudravatar Veer Hanuman",
    icon_emoji: "🚩",
    avatar_url: null,
    abhishek_image_url: null,
    shringar_image_url: "/images/sanctum/twin-shivling-shringar.jpg",
    shrine_mode: "darshan_puja",
    left_target_x: 0.5,
    left_target_y: 0.36,
    right_target_x: 0.5,
    right_target_y: 0.36,
    mantra_title: "Hanuman Gayatri Mantra",
    mantra_text: "ॐ हं हनुमते नमः। अञ्जनीसुताय विद्महे महाबलाय धीमहि॥",
    audio_url: null,
    audio_title: "ॐ हं हनुमते नमः",
    sort_order: 4,
    is_active: true,
  },
];

const DEITIES_SWR_KEY = "kailash_temple_deities_swr";
const SANCTUM_SETTINGS_SWR_KEY = "kailash_sanctum_settings_swr";
const supabaseAny = supabase as any;

export async function fetchTempleDeities(includeInactive = false): Promise<TempleDeity[]> {
  const cached = readSwrCache<TempleDeity[]>(DEITIES_SWR_KEY);
  try {
    let q = supabaseAny
      .from("temple_deities")
      .select("*")
      .order("sort_order", { ascending: true });
    if (!includeInactive) q = q.eq("is_active", true);
    const { data, error } = await q;
    if (!error && Array.isArray(data) && data.length > 0) {
      const items = data as TempleDeity[];
      if (!includeInactive) writeSwrCache(DEITIES_SWR_KEY, items);
      return items;
    }
  } catch {
    // Graceful fallback when migration isn't run yet
  }
  if (cached && cached.length > 0) {
    return includeInactive ? cached : cached.filter((d) => d.is_active);
  }
  return DEFAULT_TEMPLE_DEITIES;
}

export async function fetchSanctumSettings(): Promise<TempleSanctumSettings> {
  const cached = readSwrCache<TempleSanctumSettings>(SANCTUM_SETTINGS_SWR_KEY);
  try {
    const { data, error } = await supabaseAny
      .from("temple_sanctum_settings")
      .select("*")
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!error && data) {
      const normalized: TempleSanctumSettings = {
        id: data.id,
        background_audio_url: data.background_audio_url || null,
        background_audio_title:
          data.background_audio_title || DEFAULT_SANCTUM_SETTINGS.background_audio_title,
        auto_play_audio: data.auto_play_audio !== false,
        daily_darshan_heading:
          data.daily_darshan_heading || DEFAULT_SANCTUM_SETTINGS.daily_darshan_heading,
        daily_note: data.daily_note || null,
      };
      writeSwrCache(SANCTUM_SETTINGS_SWR_KEY, normalized);
      return normalized;
    }
  } catch {
    // Fallback
  }
  return cached || DEFAULT_SANCTUM_SETTINGS;
}

export async function upsertTempleDeity(
  payload: Partial<TempleDeity> & { name: string; slug: string }
): Promise<TempleDeity> {
  const row = {
    slug: payload.slug.trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-"),
    name: payload.name.trim(),
    hindi_name: payload.hindi_name?.trim() || null,
    subtitle: payload.subtitle?.trim() || null,
    icon_emoji: payload.icon_emoji?.trim() || "🕉️",
    avatar_url: payload.avatar_url?.trim() || null,
    abhishek_image_url: payload.abhishek_image_url?.trim() || null,
    shringar_image_url: payload.shringar_image_url?.trim() || null,
    shrine_mode: payload.shrine_mode || "darshan_puja",
    left_target_x: Number.isFinite(Number(payload.left_target_x)) ? Number(payload.left_target_x) : 0.5,
    left_target_y: Number.isFinite(Number(payload.left_target_y)) ? Number(payload.left_target_y) : 0.35,
    right_target_x: Number.isFinite(Number(payload.right_target_x)) ? Number(payload.right_target_x) : 0.5,
    right_target_y: Number.isFinite(Number(payload.right_target_y)) ? Number(payload.right_target_y) : 0.35,
    mantra_title: payload.mantra_title?.trim() || null,
    mantra_text: payload.mantra_text?.trim() || null,
    audio_url: payload.audio_url?.trim() || null,
    audio_title: payload.audio_title?.trim() || null,
    sort_order: Number(payload.sort_order) || 1,
    is_active: payload.is_active !== false,
    updated_at: new Date().toISOString(),
  };

  if (payload.id && !payload.id.startsWith("seed-")) {
    const { data, error } = await supabaseAny
      .from("temple_deities")
      .update(row)
      .eq("id", payload.id)
      .select()
      .single();
    if (error) throw error;
    return data as TempleDeity;
  }

  const { data, error } = await supabaseAny
    .from("temple_deities")
    .upsert(row, { onConflict: "slug" })
    .select()
    .single();
  if (error) throw error;
  return data as TempleDeity;
}

export async function deleteTempleDeity(id: string): Promise<void> {
  const { error } = await supabaseAny.from("temple_deities").delete().eq("id", id);
  if (error) throw error;
}

export async function seedDefaultDeitiesToDb(): Promise<TempleDeity[]> {
  const rows = DEFAULT_TEMPLE_DEITIES.map(({ id: _ignored, ...rest }) => rest);
  const { data, error } = await supabaseAny
    .from("temple_deities")
    .upsert(rows, { onConflict: "slug" })
    .select();
  if (error) throw error;
  return (data as TempleDeity[]) || [];
}

export async function saveSanctumSettings(
  input: TempleSanctumSettings,
  userId?: string | null
): Promise<TempleSanctumSettings> {
  const row = {
    background_audio_url: input.background_audio_url?.trim() || null,
    background_audio_title:
      input.background_audio_title.trim() || DEFAULT_SANCTUM_SETTINGS.background_audio_title,
    auto_play_audio: input.auto_play_audio !== false,
    daily_darshan_heading:
      input.daily_darshan_heading.trim() || DEFAULT_SANCTUM_SETTINGS.daily_darshan_heading,
    daily_note: input.daily_note?.trim() || null,
    updated_by: userId || null,
    updated_at: new Date().toISOString(),
  };

  if (input.id) {
    const { data, error } = await supabaseAny
      .from("temple_sanctum_settings")
      .update(row)
      .eq("id", input.id)
      .select()
      .single();
    if (error) throw error;
    writeSwrCache(SANCTUM_SETTINGS_SWR_KEY, data);
    return data as TempleSanctumSettings;
  }

  const { data, error } = await supabaseAny
    .from("temple_sanctum_settings")
    .insert(row)
    .select()
    .single();
  if (error) throw error;
  writeSwrCache(SANCTUM_SETTINGS_SWR_KEY, data);
  return data as TempleSanctumSettings;
}

/**
 * Upload an image or MP3/audio file into Supabase 'content' bucket for Daily Sanctum CMS
 */
export async function uploadSanctumAsset(
  file: File,
  folder: "deities" | "audio"
): Promise<string> {
  const ext = file.name.split(".").pop() || "bin";
  const path = `sanctum/${folder}/${crypto.randomUUID ? crypto.randomUUID() : Date.now()}.${ext}`;
  const { data, error } = await supabase.storage
    .from("content")
    .upload(path, file, { upsert: true, contentType: file.type });
  if (error) throw error;
  const { data: pub } = supabase.storage.from("content").getPublicUrl(data?.path || path);
  return pub.publicUrl;
}

