import { supabase } from "@/integrations/supabase/client";
import { readSwrCache, writeSwrCache } from "@/lib/sanctumDefaults";
import { isMissingRelationError } from "@/lib/coupons";
import {
  isOptionalEndpointMissing,
  markOptionalEndpointMissingIf404,
} from "@/lib/supabaseTableAvailability";
import {
  normalizeStepDurationSeconds,
  STRICT_STEP_DURATION_SECONDS,
  type VedicStepCmsOverride,
} from "@/lib/vedicRitualSteps";

export type ShrineMode = "twin_abhishek" | "single_abhishek" | "darshan_puja";

export interface VigrahaTarget {
  x: number;
  y: number;
  scale?: number;
  label?: string;
}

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
  vigraha_count?: number | null;
  vigraha_targets?: VigrahaTarget[] | null;
  vigrah_title?: string | null;
  vigrah_subtitle?: string | null;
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
  show_abhishek_kalash: boolean;
  daily_darshan_heading: string;
  daily_note?: string | null;
  /** Per-step Pandit mantra audio URLs keyed by stepNumber ("1" .. "14") */
  step_audio_urls?: Record<string, string>;
  /** Global normal timer per ritual step in seconds (defaults to 15s) */
  default_step_duration_seconds?: number;
  /** Per-step dynamic mantra/title/timer overrides keyed by stepNumber ("1" .. "14") */
  step_overrides?: Record<string, VedicStepCmsOverride>;
}

export const DEFAULT_SANCTUM_SETTINGS: TempleSanctumSettings = {
  background_audio_url: null,
  background_audio_title: "ॐ नमः शिवाय · Shiv Panchakshara Mantra",
  auto_play_audio: true,
  show_abhishek_kalash: true,
  daily_darshan_heading: "Har Har Mahadev · Aaj Ke Darshan",
  daily_note: null,
  step_audio_urls: {},
  default_step_duration_seconds: STRICT_STEP_DURATION_SECONDS,
  step_overrides: {},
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
    left_target_x: 0.255,
    left_target_y: 0.29,
    right_target_x: 0.705,
    right_target_y: 0.285,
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
const SANCTUM_SETTINGS_CAMPAIGN_SLUG = "sanctum-settings-cms";
const SANCTUM_DEITIES_CAMPAIGN_SLUG = "sanctum-deities-cms";
const supabaseAny = supabase as any;

async function readSanctumCampaignStore<T>(slug: string): Promise<T | null> {
  try {
    const { data, error } = await supabase
      .from("campaigns")
      .select("content")
      .eq("slug", slug)
      .maybeSingle();
    if (!error && (data as any)?.content?.data) {
      return (data as any).content.data as T;
    }
  } catch {
    // ignore fallback store errors
  }
  return null;
}

async function writeSanctumCampaignStore<T>(
  slug: string,
  name: string,
  value: T,
  userId?: string | null
): Promise<void> {
  const nowIso = new Date().toISOString();
  const { data: existing } = await supabase
    .from("campaigns")
    .select("id")
    .eq("slug", slug)
    .maybeSingle();

  const payload = {
    name,
    slug,
    type: "sanctum_cms_config",
    status: "paused",
    priority: 1,
    is_active: false,
    locations: [],
    targeting_rules: { internal_sanctum_cms: true },
    content: { data: value },
    ctas: [],
    updated_by: userId || null,
    updated_at: nowIso,
  };

  if ((existing as any)?.id) {
    const { error } = await supabase
      .from("campaigns")
      .update(payload as any)
      .eq("id", (existing as any).id);
    if (error) throw error;
  } else {
    const { error } = await supabase
      .from("campaigns")
      .insert({ ...payload, created_by: userId || null } as any);
    if (error) throw error;
  }
}

const DEFAULT_VIGRAH_BANNER_BY_SLUG: Record<string, { title: string; subtitle: string }> = {
  "kailash-mahadev": {
    title: "॥ श्री कैलाश महादेव — दिव्य श्रृंगार दर्शन ॥",
    subtitle: "कर्पूरगौरं करुणावतारं संसारसारं भुजगेन्द्रहारम्",
  },
  "maa-laxmi": {
    title: "॥ श्री महालक्ष्मी एवं माता पार्वती दर्शन ॥",
    subtitle: "या देवी सर्वभूतेषु लक्ष्मीरूपेण संस्थिता नमस्तस्यै नमस्तस्यै नमो नमः",
  },
  "ganesh-ji": {
    title: "॥ श्री विघ्नहर्ता गणेश जी — दिव्य दर्शन ॥",
    subtitle: "वक्रतुण्ड महाकाय सूर्यकोटि समप्रभ निर्विघ्नं कुरु मे देव",
  },
  "hanuman-ji": {
    title: "॥ श्री संकट मोचन हनुमान जी दर्शन ॥",
    subtitle: "मनोजवं मारुततुल्यवेगं जितेन्द्रियं बुद्धिमतां वरिष्ठम्",
  },
  "shri-ram-darbar": {
    title: "॥ श्री राम दरबार — पावन गर्भगृह दर्शन ॥",
    subtitle: "रामाय रामभद्राय रामचन्द्राय वेधसे रघुनाथाय नाथाय सीतायाः पतये नमः",
  },
};

export function resolveVigrahTitleMeta(deity?: TempleDeity | null): {
  title: string;
  subtitle: string;
} {
  const slug = deity?.slug || "kailash-mahadev";
  const preset = DEFAULT_VIGRAH_BANNER_BY_SLUG[slug];
  const customTitle = deity?.vigrah_title?.trim();
  const customSub = deity?.vigrah_subtitle?.trim();
  const title =
    customTitle ||
    preset?.title ||
    `॥ ${deity?.hindi_name || deity?.name || "श्री कैलाश महादेव"} — दिव्य दर्शन ॥`;
  const subtitle =
    customSub ||
    preset?.subtitle ||
    deity?.mantra_title ||
    deity?.subtitle ||
    "हर हर महादेव · श्री कैलाश महादेव मंदिर, आगरा";
  return { title, subtitle };
}

const SANCTUM_DEITIES_VIGRAHA_META_SLUG = "__sanctum_deities_vigraha_meta__";

type VigrahaMetaMap = Record<
  string,
  {
    vigraha_count?: number | null;
    vigraha_targets?: VigrahaTarget[] | null;
    vigrah_title?: string | null;
    vigrah_subtitle?: string | null;
  }
>;

function sanitizeVigrahaTargets(
  rawTargets: unknown,
  count: number,
  leftX: number,
  leftY: number,
  rightX: number,
  rightY: number
): VigrahaTarget[] {
  if (Array.isArray(rawTargets) && rawTargets.length > 0) {
    const cleaned = rawTargets
      .map((item: any) => ({
        x: Math.max(0.05, Math.min(0.95, Number(item?.x) || 0.5)),
        y: Math.max(0.08, Math.min(0.92, Number(item?.y) || 0.4)),
        scale:
          item?.scale !== undefined && Number.isFinite(Number(item.scale))
            ? Math.max(0.4, Math.min(1.4, Number(item.scale)))
            : undefined,
        label: typeof item?.label === "string" ? item.label : undefined,
      }))
      .slice(0, count);
    if (cleaned.length > 0) return cleaned;
  }
  if (count >= 2) {
    return [
      { x: leftX, y: leftY },
      { x: rightX, y: rightY },
    ];
  }
  return [{ x: leftX, y: leftY }];
}

function mergeDeityVigrahaMeta(
  items: TempleDeity[],
  metaMap: VigrahaMetaMap | null
): TempleDeity[] {
  if (!metaMap) return items;
  return items.map((d) => {
    const meta = metaMap[d.slug];
    if (!meta) return d;
    return {
      ...d,
      vigraha_count:
        typeof d.vigraha_count === "number" && d.vigraha_count > 0
          ? d.vigraha_count
          : meta.vigraha_count ?? null,
      vigraha_targets:
        Array.isArray(d.vigraha_targets) && d.vigraha_targets.length > 0
          ? d.vigraha_targets
          : meta.vigraha_targets ?? null,
      vigrah_title: d.vigrah_title?.trim() || meta.vigrah_title || null,
      vigrah_subtitle: d.vigrah_subtitle?.trim() || meta.vigrah_subtitle || null,
    };
  });
}

export async function fetchTempleDeities(includeInactive = false): Promise<TempleDeity[]> {
  const cached = readSwrCache<TempleDeity[]>(DEITIES_SWR_KEY);
  const vigrahaMeta = await readSanctumCampaignStore<VigrahaMetaMap>(
    SANCTUM_DEITIES_VIGRAHA_META_SLUG
  );
  try {
    if (!isOptionalEndpointMissing("table:temple_deities")) {
      let q = supabaseAny
        .from("temple_deities")
        .select("*")
        .order("sort_order", { ascending: true });
      if (!includeInactive) q = q.eq("is_active", true);
      const { data, error } = await q;
      if (!error && Array.isArray(data) && data.length > 0) {
        const items = mergeDeityVigrahaMeta(data as TempleDeity[], vigrahaMeta);
        if (!includeInactive) writeSwrCache(DEITIES_SWR_KEY, items);
        return items;
      }
      if (error) {
        markOptionalEndpointMissingIf404("table:temple_deities", error);
        const campDeities = await readSanctumCampaignStore<TempleDeity[]>(SANCTUM_DEITIES_CAMPAIGN_SLUG);
        if (campDeities && campDeities.length > 0) {
          const sorted = mergeDeityVigrahaMeta(
            [...campDeities].sort((a, b) => a.sort_order - b.sort_order),
            vigrahaMeta
          );
          if (!includeInactive) writeSwrCache(DEITIES_SWR_KEY, sorted.filter((d) => d.is_active));
          return includeInactive ? sorted : sorted.filter((d) => d.is_active);
        }
      }
    }
  } catch {
    // Graceful fallback when migration isn't run yet
  }
  const campDeities = await readSanctumCampaignStore<TempleDeity[]>(SANCTUM_DEITIES_CAMPAIGN_SLUG);
  if (campDeities && campDeities.length > 0) {
    const sorted = mergeDeityVigrahaMeta(
      [...campDeities].sort((a, b) => a.sort_order - b.sort_order),
      vigrahaMeta
    );
    return includeInactive ? sorted : sorted.filter((d) => d.is_active);
  }
  if (cached && cached.length > 0) {
    const mergedCached = mergeDeityVigrahaMeta(cached, vigrahaMeta);
    return includeInactive ? mergedCached : mergedCached.filter((d) => d.is_active);
  }
  return mergeDeityVigrahaMeta(DEFAULT_TEMPLE_DEITIES, vigrahaMeta);
}

export async function fetchSanctumSettings(): Promise<TempleSanctumSettings> {
  const cached = readSwrCache<TempleSanctumSettings>(SANCTUM_SETTINGS_SWR_KEY);
  const campSettings = await readSanctumCampaignStore<TempleSanctumSettings>(SANCTUM_SETTINGS_CAMPAIGN_SLUG);
  try {
    if (!isOptionalEndpointMissing("table:temple_sanctum_settings")) {
      const { data, error } = await supabaseAny
        .from("temple_sanctum_settings")
        .select("*")
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!error && data) {
        const dbStepUrls =
          data.step_audio_urls && typeof data.step_audio_urls === "object"
            ? (data.step_audio_urls as Record<string, string>)
            : undefined;
        const mergedStepUrls: Record<string, string> = {
          ...(campSettings?.step_audio_urls || {}),
          ...(dbStepUrls || {}),
        };
        const dbStepOverrides =
          data.step_overrides && typeof data.step_overrides === "object"
            ? (data.step_overrides as Record<string, VedicStepCmsOverride>)
            : undefined;
        const mergedStepOverrides: Record<string, VedicStepCmsOverride> = {
          ...(campSettings?.step_overrides || {}),
          ...(dbStepOverrides || {}),
        };
        const normalized: TempleSanctumSettings = {
          id: data.id,
          background_audio_url: data.background_audio_url || null,
          background_audio_title:
            data.background_audio_title || DEFAULT_SANCTUM_SETTINGS.background_audio_title,
          auto_play_audio: data.auto_play_audio !== false,
          show_abhishek_kalash:
            typeof data.show_abhishek_kalash === "boolean"
              ? data.show_abhishek_kalash
              : campSettings?.show_abhishek_kalash !== false,
          daily_darshan_heading:
            data.daily_darshan_heading || DEFAULT_SANCTUM_SETTINGS.daily_darshan_heading,
          daily_note: data.daily_note || null,
          step_audio_urls: mergedStepUrls,
          default_step_duration_seconds: normalizeStepDurationSeconds(
            data.default_step_duration_seconds ?? campSettings?.default_step_duration_seconds,
            STRICT_STEP_DURATION_SECONDS
          ),
          step_overrides: mergedStepOverrides,
        };
        writeSwrCache(SANCTUM_SETTINGS_SWR_KEY, normalized);
        return normalized;
      } else if (error) {
        markOptionalEndpointMissingIf404("table:temple_sanctum_settings", error);
      }
    }
  } catch {
    // Fallback below
  }

  if (campSettings) {
    const merged = {
      ...DEFAULT_SANCTUM_SETTINGS,
      ...campSettings,
      step_audio_urls: campSettings.step_audio_urls || {},
      default_step_duration_seconds: normalizeStepDurationSeconds(
        campSettings.default_step_duration_seconds,
        STRICT_STEP_DURATION_SECONDS
      ),
      step_overrides: campSettings.step_overrides || {},
    };
    writeSwrCache(SANCTUM_SETTINGS_SWR_KEY, merged);
    return merged;
  }

  return cached || DEFAULT_SANCTUM_SETTINGS;
}

export async function upsertTempleDeity(
  payload: Partial<TempleDeity> & { name: string; slug: string }
): Promise<TempleDeity> {
  const cleanSlug = payload.slug.trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-");
  const fallbackCount = payload.shrine_mode === "twin_abhishek" ? 2 : 1;
  const resolvedCount = Math.max(
    1,
    Math.min(
      4,
      Math.round(
        Number(
          payload.vigraha_count ??
            (Array.isArray(payload.vigraha_targets) && payload.vigraha_targets.length > 0
              ? payload.vigraha_targets.length
              : fallbackCount)
        )
      ) || fallbackCount
    )
  );
  const leftX = Number.isFinite(Number(payload.left_target_x)) ? Number(payload.left_target_x) : 0.5;
  const leftY = Number.isFinite(Number(payload.left_target_y)) ? Number(payload.left_target_y) : 0.35;
  const rightX = Number.isFinite(Number(payload.right_target_x)) ? Number(payload.right_target_x) : 0.5;
  const rightY = Number.isFinite(Number(payload.right_target_y)) ? Number(payload.right_target_y) : 0.35;
  const cleanTargets = sanitizeVigrahaTargets(
    payload.vigraha_targets,
    resolvedCount,
    leftX,
    leftY,
    rightX,
    rightY
  );

  const baseRow = {
    slug: cleanSlug,
    name: payload.name.trim(),
    hindi_name: payload.hindi_name?.trim() || null,
    subtitle: payload.subtitle?.trim() || null,
    icon_emoji: payload.icon_emoji?.trim() || "🕉️",
    avatar_url: payload.avatar_url?.trim() || null,
    abhishek_image_url: payload.abhishek_image_url?.trim() || null,
    shringar_image_url: payload.shringar_image_url?.trim() || null,
    shrine_mode: payload.shrine_mode || "darshan_puja",
    left_target_x: cleanTargets[0]?.x ?? leftX,
    left_target_y: cleanTargets[0]?.y ?? leftY,
    right_target_x: cleanTargets[1]?.x ?? rightX,
    right_target_y: cleanTargets[1]?.y ?? rightY,
    mantra_title: payload.mantra_title?.trim() || null,
    mantra_text: payload.mantra_text?.trim() || null,
    audio_url: payload.audio_url?.trim() || null,
    audio_title: payload.audio_title?.trim() || null,
    sort_order: Number(payload.sort_order) || 1,
    is_active: payload.is_active !== false,
    updated_at: new Date().toISOString(),
  };

  const extendedRow = {
    ...baseRow,
    vigraha_count: resolvedCount,
    vigraha_targets: cleanTargets,
    vigrah_title: payload.vigrah_title?.trim() || null,
    vigrah_subtitle: payload.vigrah_subtitle?.trim() || null,
  };

  // Always mirror multi-Vigraha targets & Vigrah title in campaigns CMS store so Supabase works with/without SQL column migration
  try {
    const existingMeta =
      (await readSanctumCampaignStore<VigrahaMetaMap>(SANCTUM_DEITIES_VIGRAHA_META_SLUG)) || {};
    await writeSanctumCampaignStore(
      SANCTUM_DEITIES_VIGRAHA_META_SLUG,
      "Sanctum Multi-Vigraha Targets",
      {
        ...existingMeta,
        [cleanSlug]: {
          vigraha_count: resolvedCount,
          vigraha_targets: cleanTargets,
          vigrah_title: extendedRow.vigrah_title,
          vigrah_subtitle: extendedRow.vigrah_subtitle,
        },
      }
    );
  } catch {
    // non-fatal
  }

  const persistToTable = async (rowToSave: Record<string, unknown>) => {
    if (payload.id && !payload.id.startsWith("seed-") && !payload.id.startsWith("cms-")) {
      return supabaseAny
        .from("temple_deities")
        .update(rowToSave)
        .eq("id", payload.id)
        .select()
        .single();
    }
    return supabaseAny
      .from("temple_deities")
      .upsert(rowToSave, { onConflict: "slug" })
      .select()
      .single();
  };

  let primaryError: any = null;
  let dbSavedData: any = null;

  const firstAttempt = await persistToTable(extendedRow);
  if (!firstAttempt.error && firstAttempt.data) {
    dbSavedData = firstAttempt.data;
  } else {
    primaryError = firstAttempt.error;
    const msg = String(primaryError?.message || "").toLowerCase();
    if (msg.includes("vigraha_") || msg.includes("vigrah_") || msg.includes("column")) {
      const retryBase = await persistToTable(baseRow);
      if (!retryBase.error && retryBase.data) {
        dbSavedData = retryBase.data;
        primaryError = null;
      } else {
        primaryError = retryBase.error;
      }
    }
  }

  if (dbSavedData) {
    const savedRow: TempleDeity = {
      ...(dbSavedData as TempleDeity),
      vigraha_count: resolvedCount,
      vigraha_targets: cleanTargets,
      vigrah_title: extendedRow.vigrah_title,
      vigrah_subtitle: extendedRow.vigrah_subtitle,
    };
    const existingCached = readSwrCache<TempleDeity[]>(DEITIES_SWR_KEY) || [];
    const existsIdx = existingCached.findIndex(
      (d) => d.id === savedRow.id || d.slug === savedRow.slug
    );
    const nextCached = (
      existsIdx >= 0
        ? existingCached.map((d, i) => (i === existsIdx ? savedRow : d))
        : [...existingCached, savedRow]
    ).filter((d) => d.is_active);
    writeSwrCache(DEITIES_SWR_KEY, nextCached);
    return savedRow;
  }

  if (primaryError && !isMissingRelationError(primaryError)) {
    throw primaryError;
  }

  // Fallback persistence in campaigns CMS store when temple_deities migration is pending
  const existingList =
    (await readSanctumCampaignStore<TempleDeity[]>(SANCTUM_DEITIES_CAMPAIGN_SLUG)) ||
    [...DEFAULT_TEMPLE_DEITIES];
  const saved: TempleDeity = {
    id: payload.id || `cms-${baseRow.slug}`,
    ...baseRow,
    vigraha_count: resolvedCount,
    vigraha_targets: cleanTargets,
    vigrah_title: extendedRow.vigrah_title,
    vigrah_subtitle: extendedRow.vigrah_subtitle,
  };
  const idx = existingList.findIndex((d) => d.id === saved.id || d.slug === saved.slug);
  const nextList =
    idx >= 0
      ? existingList.map((d, i) => (i === idx ? saved : d))
      : [...existingList, saved];
  await writeSanctumCampaignStore(
    SANCTUM_DEITIES_CAMPAIGN_SLUG,
    "Sanctum Multi-Deity Registry",
    nextList
  );
  writeSwrCache(DEITIES_SWR_KEY, nextList.filter((d) => d.is_active));
  return saved;
}

export async function deleteTempleDeity(id: string): Promise<void> {
  const { error } = await supabaseAny.from("temple_deities").delete().eq("id", id);
  if (!error) return;
  if (!isMissingRelationError(error)) throw error;

  const existingList =
    (await readSanctumCampaignStore<TempleDeity[]>(SANCTUM_DEITIES_CAMPAIGN_SLUG)) ||
    [...DEFAULT_TEMPLE_DEITIES];
  const nextList = existingList.filter((d) => d.id !== id);
  await writeSanctumCampaignStore(
    SANCTUM_DEITIES_CAMPAIGN_SLUG,
    "Sanctum Multi-Deity Registry",
    nextList
  );
  writeSwrCache(DEITIES_SWR_KEY, nextList.filter((d) => d.is_active));
}

export async function seedDefaultDeitiesToDb(): Promise<TempleDeity[]> {
  const rows = DEFAULT_TEMPLE_DEITIES.map(({ id: _ignored, ...rest }) => rest);
  const { data, error } = await supabaseAny
    .from("temple_deities")
    .upsert(rows, { onConflict: "slug" })
    .select();
  if (!error && data) return (data as TempleDeity[]) || [];
  if (error && !isMissingRelationError(error)) throw error;

  await writeSanctumCampaignStore(
    SANCTUM_DEITIES_CAMPAIGN_SLUG,
    "Sanctum Multi-Deity Registry",
    DEFAULT_TEMPLE_DEITIES
  );
  writeSwrCache(DEITIES_SWR_KEY, DEFAULT_TEMPLE_DEITIES);
  return DEFAULT_TEMPLE_DEITIES;
}

export async function saveSanctumSettings(
  input: TempleSanctumSettings,
  userId?: string | null
): Promise<TempleSanctumSettings> {
  const cleanStepAudioUrls: Record<string, string> = {};
  if (input.step_audio_urls && typeof input.step_audio_urls === "object") {
    for (const [k, v] of Object.entries(input.step_audio_urls)) {
      const trimmed = typeof v === "string" ? v.trim() : "";
      if (trimmed) cleanStepAudioUrls[k] = trimmed;
    }
  }

  const normalizedDefaultDuration = normalizeStepDurationSeconds(
    input.default_step_duration_seconds,
    STRICT_STEP_DURATION_SECONDS
  );

  const cleanStepOverrides: Record<string, VedicStepCmsOverride> = {};
  if (input.step_overrides && typeof input.step_overrides === "object") {
    for (const [k, rawOv] of Object.entries(input.step_overrides)) {
      if (!rawOv || typeof rawOv !== "object") continue;
      const cleaned: VedicStepCmsOverride = {};
      if (rawOv.title?.trim()) cleaned.title = rawOv.title.trim();
      if (rawOv.hindiTitle?.trim()) cleaned.hindiTitle = rawOv.hindiTitle.trim();
      if (rawOv.sanskritMantra?.trim()) cleaned.sanskritMantra = rawOv.sanskritMantra.trim();
      if (rawOv.chantSpeechText?.trim()) cleaned.chantSpeechText = rawOv.chantSpeechText.trim();
      if (rawOv.meaning?.trim()) cleaned.meaning = rawOv.meaning.trim();
      if (
        rawOv.durationSeconds !== null &&
        rawOv.durationSeconds !== undefined &&
        Number.isFinite(Number(rawOv.durationSeconds)) &&
        Number(rawOv.durationSeconds) > 0
      ) {
        cleaned.durationSeconds = normalizeStepDurationSeconds(
          rawOv.durationSeconds,
          normalizedDefaultDuration
        );
      }
      if (Object.keys(cleaned).length > 0) {
        cleanStepOverrides[k] = cleaned;
      }
    }
  }

  const baseRow = {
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

  const rowWithExtensions = {
    ...baseRow,
    show_abhishek_kalash: input.show_abhishek_kalash !== false,
    step_audio_urls: cleanStepAudioUrls,
    default_step_duration_seconds: normalizedDefaultDuration,
    step_overrides: cleanStepOverrides,
  };

  let primaryError: any = null;
  let dbSavedData: any = null;

  const attemptSave = async (payloadRow: Record<string, unknown>) => {
    if (input.id && !input.id.startsWith("cms-")) {
      return supabaseAny
        .from("temple_sanctum_settings")
        .update(payloadRow)
        .eq("id", input.id)
        .select()
        .single();
    }
    return supabaseAny
      .from("temple_sanctum_settings")
      .insert(payloadRow)
      .select()
      .single();
  };

  const firstTry = await attemptSave(rowWithExtensions);
  if (!firstTry.error && firstTry.data) {
    dbSavedData = firstTry.data;
  } else {
    primaryError = firstTry.error;
    // Retry without newer columns in case migration has not been applied yet
    const msg = String(primaryError?.message || "").toLowerCase();
    if (
      msg.includes("step_audio_urls") ||
      msg.includes("step_overrides") ||
      msg.includes("default_step_duration_seconds") ||
      msg.includes("show_abhishek_kalash") ||
      msg.includes("column")
    ) {
      const secondTry = await attemptSave(baseRow);
      if (!secondTry.error && secondTry.data) {
        dbSavedData = secondTry.data;
        primaryError = null;
      } else {
        primaryError = secondTry.error;
      }
    }
  }

  const saved: TempleSanctumSettings = {
    id: dbSavedData?.id || input.id || "cms-sanctum-settings",
    background_audio_url: baseRow.background_audio_url,
    background_audio_title: baseRow.background_audio_title,
    auto_play_audio: baseRow.auto_play_audio,
    show_abhishek_kalash: input.show_abhishek_kalash !== false,
    daily_darshan_heading: baseRow.daily_darshan_heading,
    daily_note: baseRow.daily_note,
    step_audio_urls: cleanStepAudioUrls,
    default_step_duration_seconds: normalizedDefaultDuration,
    step_overrides: cleanStepOverrides,
  };

  // Always mirror full settings (including step_audio_urls) into campaigns CMS backup
  try {
    await writeSanctumCampaignStore(
      SANCTUM_SETTINGS_CAMPAIGN_SLUG,
      "Sanctum Audio & Header Settings",
      saved,
      userId
    );
  } catch {
    // non-fatal when DB primary succeeded
  }

  if (dbSavedData) {
    writeSwrCache(SANCTUM_SETTINGS_SWR_KEY, saved);
    return saved;
  }

  if (primaryError && !isMissingRelationError(primaryError)) {
    throw primaryError;
  }

  writeSwrCache(SANCTUM_SETTINGS_SWR_KEY, saved);
  return saved;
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

