export interface PujaCategoryRecord {
  id: string;
  name: string;
  slug: string;
}

export interface PujaDetailsRecord {
  subtitle?: string | null;
  slug?: string | null;
  short_description?: string | null;
  description?: string | null;
  long_description?: string | null;
  icon_url?: string | null;
}

export interface PujaSamagriItem {
  id?: string;
  name?: string;
  price?: number;
  label: string;
  amount: number;
  description?: string;
  included?: boolean;
  isIncluded?: boolean;
}

export interface PujaBookingSettingsRecord {
  price?: number | null;
  discount_price?: number | null;
  duration_minutes?: number | null;
  estimated_completion?: string | null;
  booking_enabled?: boolean | null;
  donation_enabled?: boolean | null;
  online_puja?: boolean | null;
  offline_puja?: boolean | null;
  home_puja?: boolean | null;
  temple_puja?: boolean | null;
  featured?: boolean | null;
  popular?: boolean | null;
  trending?: boolean | null;
  recommended?: boolean | null;
  priority?: number | null;
  sort_order?: number | null;
  additional_charges?: PujaSamagriItem[] | unknown;
}

export interface PujaSeoRecord {
  seo_title?: string | null;
  seo_description?: string | null;
  seo_keywords?: string | null;
}

export interface PujaMediaRecord {
  media_type?: string | null;
  role?: string | null;
  url?: string | null;
  alt_text?: string | null;
  is_primary?: boolean | null;
  sort_order?: number | null;
}

export interface NormalizedPujaMediaItem {
  url: string;
  role: string;
  mediaType: "image" | "video";
  altText: string;
  isPrimary: boolean;
}

export interface PujaBenefitRecord {
  benefit?: string | null;
}

export interface PujaCmsRecord {
  id: string;
  name: string;
  subtitle?: string | null;
  slug?: string | null;
  description?: string | null;
  long_description?: string | null;
  category?: string | null;
  category_id?: string | null;
  short_description?: string | null;
  price?: number | null;
  discount_price?: number | null;
  duration_minutes?: number | null;
  estimated_completion?: string | null;
  image_url?: string | null;
  thumbnail_url?: string | null;
  banner_url?: string | null;
  mobile_banner_url?: string | null;
  desktop_banner_url?: string | null;
  icon_url?: string | null;
  featured?: boolean | null;
  popular?: boolean | null;
  trending?: boolean | null;
  recommended?: boolean | null;
  active?: boolean | null;
  booking_enabled?: boolean | null;
  donation_enabled?: boolean | null;
  online_puja?: boolean | null;
  offline_puja?: boolean | null;
  home_puja?: boolean | null;
  temple_puja?: boolean | null;
  priority?: number | null;
  sort_order?: number | null;
  benefits?: string[] | null;
  puja_categories?: PujaCategoryRecord | null;
  puja_details?: PujaDetailsRecord | PujaDetailsRecord[] | null;
  puja_booking_settings?: PujaBookingSettingsRecord | PujaBookingSettingsRecord[] | null;
  puja_seo?: PujaSeoRecord | PujaSeoRecord[] | null;
  puja_media?: PujaMediaRecord[] | null;
  puja_benefits?: PujaBenefitRecord[] | null;
  [key: string]: unknown;
}

export interface NormalizedPuja {
  id: string;
  name: string;
  subtitle: string;
  slug: string;
  description: string;
  longDescription: string;
  category: string;
  categoryId: string | null;
  shortDescription: string;
  price: number;
  discountPrice: number;
  durationMinutes: number;
  estimatedCompletion: string;
  imageUrl: string;
  thumbnailUrl: string;
  bannerUrl: string;
  iconUrl: string;
  mobileBannerUrl: string;
  desktopBannerUrl: string;
  media: NormalizedPujaMediaItem[];
  featured: boolean;
  popular: boolean;
  trending: boolean;
  recommended: boolean;
  active: boolean;
  bookingEnabled: boolean;
  donationEnabled: boolean;
  onlinePuja: boolean;
  offlinePuja: boolean;
  homePuja: boolean;
  templePuja: boolean;
  priority: number;
  sortOrder: number;
  benefits: string[];
  additionalCharges: PujaSamagriItem[];
  seoTitle: string;
  seoDescription: string;
  seoKeywords: string;
}

export const normalizeSlug = (value: string) =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

const getDetailObject = <T>(value: T | T[] | null | undefined): T | null => {
  if (!value) return null;
  return Array.isArray(value) ? value[0] ?? null : value;
};

const getMediaUrl = (row: PujaCmsRecord, roles: string[], fallback = "") => {
  const media = Array.isArray(row.puja_media) ? row.puja_media : [];
  for (const role of roles) {
    const entry = media.find((item) => item.role === role && item.url);
    if (entry?.url) return entry.url;
  }
  return fallback;
};

const getMediaUrlByRole = (row: PujaCmsRecord, role: string) => {
  const media = Array.isArray(row.puja_media) ? row.puja_media : [];
  return media.find((item) => item.role === role)?.url || "";
};

export const isPujaVisible = (row: Pick<PujaCmsRecord, "is_active" | "active">) => {
  const explicitActive = row.is_active;
  const legacyActive = row.active;

  if (typeof explicitActive === "boolean" && typeof legacyActive === "boolean") {
    return explicitActive || legacyActive;
  }

  if (typeof explicitActive === "boolean") {
    return explicitActive || legacyActive !== false;
  }

  if (typeof legacyActive === "boolean") {
    return legacyActive || explicitActive !== false;
  }

  return true;
};

export const parseAdditionalCharges = (raw: unknown): PujaSamagriItem[] => {
  if (!raw) return [];
  let parsed: unknown = raw;
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(parsed)) return [];
  return parsed
    .filter((item): item is Record<string, unknown> => typeof item === "object" && item !== null)
    .map((item, index) => {
      const label = String(item.label || item.name || "").trim();
      const amount = Math.max(0, Number(item.amount ?? item.price ?? 0));
      const included = Boolean(item.included ?? item.is_included ?? item.isIncluded ?? false);
      const description = item.description ? String(item.description).trim() : undefined;
      const id = item.id ? String(item.id) : `samagri-${index}`;
      return {
        id,
        label,
        name: label,
        amount,
        price: amount,
        description,
        included,
        isIncluded: included,
      };
    })
    .filter((item) => item.label.length > 0);
};

const buildNormalizedMedia = (row: PujaCmsRecord, fallbackName: string): NormalizedPujaMediaItem[] => {
  const rawMedia = Array.isArray(row.puja_media) ? [...row.puja_media] : [];
  rawMedia.sort((a, b) => Number(a?.sort_order ?? 0) - Number(b?.sort_order ?? 0));

  const seenUrls = new Set<string>();
  const items: NormalizedPujaMediaItem[] = [];

  for (const item of rawMedia) {
    const url = item?.url?.trim();
    if (!url || seenUrls.has(url)) continue;
    seenUrls.add(url);
    items.push({
      url,
      role: item?.role || "image",
      mediaType: item?.media_type === "video" ? "video" : "image",
      altText: item?.alt_text?.trim() || `${fallbackName} - Kailash Mahadev Temple Agra`,
      isPrimary: Boolean(item?.is_primary),
    });
  }

  const extraUrls: Array<{ url?: string | null; role: string }> = [
    { url: row.banner_url, role: "banner" },
    { url: row.image_url, role: "image" },
    { url: row.thumbnail_url, role: "thumbnail" },
    { url: row.desktop_banner_url, role: "desktop_banner" },
    { url: row.mobile_banner_url, role: "mobile_banner" },
  ];

  for (const extra of extraUrls) {
    const url = extra.url?.trim();
    if (!url || seenUrls.has(url)) continue;
    seenUrls.add(url);
    items.push({
      url,
      role: extra.role,
      mediaType: "image",
      altText: `${fallbackName} - Kailash Mahadev Temple Agra`,
      isPrimary: items.length === 0,
    });
  }

  return items;
};

export const normalizePujaRecord = (row: PujaCmsRecord): NormalizedPuja => {
  const details = getDetailObject(row.puja_details);
  const settings = getDetailObject(row.puja_booking_settings);
  const seo = getDetailObject(row.puja_seo);

  const name = row.name || "Untitled Puja";
  const slug = details?.slug || row.slug || normalizeSlug(name) || row.id;
  const categoryLabel = row.puja_categories?.name || row.category || "general";

  const imageUrl =
    getMediaUrl(row, ["banner", "image", "thumbnail"]) || row.image_url || row.banner_url || row.thumbnail_url || "";
  const thumbnailUrl =
    getMediaUrlByRole(row, "thumbnail") || row.thumbnail_url || row.image_url || "";
  const bannerUrl =
    getMediaUrlByRole(row, "banner") || row.banner_url || row.image_url || row.thumbnail_url || "";
  const media = buildNormalizedMedia(row, name);

  return {
    id: row.id,
    name,
    subtitle: details?.subtitle || row.subtitle || "",
    slug,
    description: details?.description || row.description || row.short_description || "",
    longDescription: details?.long_description || row.long_description || details?.description || row.description || "",
    category: categoryLabel,
    categoryId: row.category_id || null,
    shortDescription: details?.short_description || row.short_description || row.description || "",
    price: Number(settings?.price ?? row.price ?? 0),
    discountPrice: Number(settings?.discount_price ?? row.discount_price ?? row.price ?? 0),
    durationMinutes: Number(settings?.duration_minutes ?? row.duration_minutes ?? 60),
    estimatedCompletion:
      settings?.estimated_completion || row.estimated_completion || `${Number(settings?.duration_minutes ?? row.duration_minutes ?? 60)} mins`,
    imageUrl,
    thumbnailUrl,
    bannerUrl,
    iconUrl: details?.icon_url || row.icon_url || "",
    mobileBannerUrl: getMediaUrlByRole(row, "mobile_banner") || row.mobile_banner_url || "",
    desktopBannerUrl: getMediaUrlByRole(row, "desktop_banner") || row.desktop_banner_url || "",
    media,
    featured: Boolean(settings?.featured ?? row.featured),
    popular: Boolean(settings?.popular ?? row.popular),
    trending: Boolean(settings?.trending ?? row.trending),
    recommended: Boolean(settings?.recommended ?? row.recommended),
    active: isPujaVisible(row),
    bookingEnabled: settings?.booking_enabled ?? row.booking_enabled ?? true,
    donationEnabled: settings?.donation_enabled ?? row.donation_enabled ?? true,
    onlinePuja: settings?.online_puja ?? row.online_puja ?? true,
    offlinePuja: settings?.offline_puja ?? row.offline_puja ?? true,
    homePuja: settings?.home_puja ?? row.home_puja ?? false,
    templePuja: settings?.temple_puja ?? row.temple_puja ?? true,
    priority: Number(settings?.priority ?? row.priority ?? 0),
    sortOrder: Number(settings?.sort_order ?? row.sort_order ?? 0),
    benefits: Array.isArray(row.puja_benefits)
      ? row.puja_benefits.map((item) => item?.benefit).filter(Boolean) as string[]
      : Array.isArray(row.benefits)
      ? row.benefits.filter(Boolean)
      : [],
    additionalCharges: parseAdditionalCharges(settings?.additional_charges ?? row.additional_charges),
    seoTitle: seo?.seo_title || "",
    seoDescription: seo?.seo_description || "",
    seoKeywords: seo?.seo_keywords || "",
  };
};

export const getPujaCategoryLabel = (category: string | null | undefined) => {
  const map: Record<string, string> = {
    abhishekam: "Abhishekam",
    jaap: "Jaap",
    path: "Path",
    puja: "Puja",
    special: "Special",
    sponsorship: "Sponsorship",
  };

  return map[category?.toLowerCase() || ""] || category || "General";
};

export const getPujaImage = (puja: Partial<NormalizedPuja>, fallback = "") => {
  return puja.bannerUrl || puja.imageUrl || puja.thumbnailUrl || puja.media?.[0]?.url || fallback;
};

export const cleanPujaDisplayText = (value?: string | null): string => {
  if (typeof value !== "string") return "";
  return value.replace(/^[\s•·‣◦▪▫▸▹\-–—*]+/, "").trim();
};

export const formatDurationLabel = (minutes: number): string => {
  const safeMins = Math.max(0, Math.round(Number(minutes) || 0));
  if (safeMins === 0) return "Flexible";
  const hrs = Math.floor(safeMins / 60);
  const rem = safeMins % 60;
  if (hrs === 0) return `${safeMins} mins`;
  if (rem === 0) return hrs === 1 ? "1 hour (60 mins)" : `${hrs} hours (${safeMins} mins)`;
  return `${hrs}h ${rem}m (${safeMins} mins)`;
};
