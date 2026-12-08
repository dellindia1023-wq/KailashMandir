import { supabase } from "@/integrations/supabase/client";
import { isMissingRelationError } from "@/lib/coupons";

export type SocialPlatform = "instagram" | "facebook" | "youtube" | "x" | "temple";

export interface SocialPostItem {
  id: string;
  platform: SocialPlatform;
  title: string;
  caption: string | null;
  media_url: string | null;
  embed_url: string | null;
  post_url: string | null;
  category: string | null;
  likes_count: number;
  shares_count: number;
  is_featured: boolean;
  is_active: boolean;
  published_at: string | null;
  storage_source?: "social_posts" | "campaigns";
}

export interface OfficialSocialFollowState {
  facebook?: boolean;
  instagram?: boolean;
  youtube?: boolean;
  x?: boolean;
}

const REQUIRED_SOCIAL_PLATFORMS: Array<keyof OfficialSocialFollowState> = [
  "facebook",
  "instagram",
  "youtube",
  "x",
];

function hydrateFromCampaign(row: any): SocialPostItem {
  const c = (row.content || {}) as Record<string, any>;
  const a = (row.analytics || {}) as Record<string, any>;
  return {
    id: row.id,
    platform: (c.platform as SocialPlatform) || "temple",
    title: String(c.title || row.name || ""),
    caption: c.caption ?? row.description ?? null,
    media_url: c.media_url ?? null,
    embed_url: c.embed_url ?? null,
    post_url: c.post_url ?? null,
    category: c.category ?? "Temple Update",
    likes_count: Number(a.impressions ?? c.likes_count ?? 0),
    shares_count: Number(a.clicks ?? c.shares_count ?? 0),
    is_featured: Boolean(c.is_featured ?? false),
    is_active: Boolean(row.is_active),
    published_at: c.published_at ?? row.created_at ?? null,
    storage_source: "campaigns",
  };
}

export function extractYouTubeEmbedUrl(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  const shortMatch = trimmed.match(/youtu\.be\/([a-zA-Z0-9_-]{6,})/);
  if (shortMatch) return `https://www.youtube.com/embed/${shortMatch[1]}`;
  const watchMatch = trimmed.match(/[?&]v=([a-zA-Z0-9_-]{6,})/);
  if (watchMatch) return `https://www.youtube.com/embed/${watchMatch[1]}`;
  const shortsMatch = trimmed.match(/youtube\.com\/shorts\/([a-zA-Z0-9_-]{6,})/);
  if (shortsMatch) return `https://www.youtube.com/embed/${shortsMatch[1]}`;
  if (trimmed.includes("youtube.com/embed/")) return trimmed;
  return null;
}

export function extractInstagramEmbedUrl(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  const postMatch = trimmed.match(/instagram\.com\/(p|reel|tv)\/([a-zA-Z0-9_-]+)/i);
  if (postMatch) {
    return `https://www.instagram.com/${postMatch[1]}/${postMatch[2]}/embed`;
  }
  const profileMatch = trimmed.match(/instagram\.com\/([a-zA-Z0-9._]+)\/?$/i);
  if (profileMatch && !["p", "reel", "tv", "stories", "explore"].includes(profileMatch[1].toLowerCase())) {
    return `https://www.instagram.com/${profileMatch[1]}/embed`;
  }
  return null;
}

export function extractFacebookEmbedUrl(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!/facebook\.com|fb\.watch/i.test(trimmed)) return null;
  if (trimmed.includes("facebook.com/plugins/")) return trimmed;
  const encoded = encodeURIComponent(trimmed);
  if (trimmed.includes("/people/") || /facebook\.com\/[a-zA-Z0-9._-]+\/?$/.test(trimmed)) {
    return `https://www.facebook.com/plugins/page.php?href=${encoded}&tabs=timeline&width=500&height=520&small_header=false&adapt_container_width=true&hide_cover=false&show_facepile=true`;
  }
  return `https://www.facebook.com/plugins/post.php?href=${encoded}&show_text=true&width=500`;
}

export function resolveSocialEmbedUrl(post: Pick<SocialPostItem, "embed_url" | "post_url">): string | null {
  if (post.embed_url?.trim()) return post.embed_url.trim();
  return (
    extractYouTubeEmbedUrl(post.post_url) ||
    extractInstagramEmbedUrl(post.post_url) ||
    extractFacebookEmbedUrl(post.post_url)
  );
}

export async function fetchSocialPosts(includeInactive = false): Promise<SocialPostItem[]> {
  let query = (supabase.from("social_posts" as any) as any)
    .select("*")
    .order("is_featured", { ascending: false })
    .order("published_at", { ascending: false });

  if (!includeInactive) query = query.eq("is_active", true);

  const { data, error } = await query;
  if (!error) {
    return ((data || []) as any[]).map((r) => ({ ...r, storage_source: "social_posts" as const }));
  }

  if (!isMissingRelationError(error)) throw error;

  const { data: campData, error: campErr } = await supabase
    .from("campaigns")
    .select("*")
    .eq("type", "social_post")
    .order("created_at", { ascending: false });

  if (campErr) throw campErr;

  return ((campData || []) as any[])
    .map(hydrateFromCampaign)
    .filter((p) => includeInactive || p.is_active);
}

export async function saveSocialPost(
  post: Omit<SocialPostItem, "id" | "likes_count" | "shares_count" | "published_at" | "storage_source"> & {
    id?: string;
    storage_source?: "social_posts" | "campaigns";
  },
  userId?: string | null
): Promise<void> {
  const autoEmbed = post.embed_url?.trim() || extractYouTubeEmbedUrl(post.post_url) || null;

  const { error: probeError } = await (supabase.from("social_posts" as any) as any).select("id").limit(1);
  if (!probeError && post.storage_source !== "campaigns") {
    const payload = {
      platform: post.platform,
      title: post.title.trim(),
      caption: post.caption?.trim() || null,
      media_url: post.media_url?.trim() || null,
      embed_url: autoEmbed,
      post_url: post.post_url?.trim() || null,
      category: post.category?.trim() || "Temple Update",
      is_featured: Boolean(post.is_featured),
      is_active: Boolean(post.is_active),
      updated_at: new Date().toISOString(),
    };
    if (post.id) {
      const { error } = await (supabase.from("social_posts" as any) as any).update(payload).eq("id", post.id);
      if (error) throw error;
    } else {
      const { error } = await (supabase.from("social_posts" as any) as any).insert({
        ...payload,
        created_by: userId || null,
      });
      if (error) throw error;
    }
    return;
  }

  if (probeError && !isMissingRelationError(probeError)) throw probeError;

  const slug = `social-post-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const campPayload = {
    name: post.title.trim(),
    slug,
    description: post.caption?.trim() || null,
    type: "social_post",
    status: "running",
    priority: post.is_featured ? 1 : 50,
    is_active: Boolean(post.is_active),
    locations: [],
    targeting_rules: { internal_social_store: true },
    content: {
      platform: post.platform,
      title: post.title.trim(),
      caption: post.caption?.trim() || null,
      media_url: post.media_url?.trim() || null,
      embed_url: autoEmbed,
      post_url: post.post_url?.trim() || null,
      category: post.category?.trim() || "Temple Update",
      is_featured: Boolean(post.is_featured),
      published_at: new Date().toISOString(),
    },
    ctas: [],
    updated_by: userId || null,
    updated_at: new Date().toISOString(),
  };

  if (post.id) {
    const { slug: _ignoreSlug, ...updateFields } = campPayload;
    const { error } = await supabase.from("campaigns").update(updateFields as any).eq("id", post.id);
    if (error) throw error;
  } else {
    const { error } = await supabase
      .from("campaigns")
      .insert({ ...campPayload, created_by: userId || null } as any);
    if (error) throw error;
  }
}

export async function deleteSocialPost(post: SocialPostItem): Promise<void> {
  if (post.storage_source === "campaigns") {
    const { error } = await supabase.from("campaigns").delete().eq("id", post.id);
    if (error) throw error;
    return;
  }
  const { error } = await (supabase.from("social_posts" as any) as any).delete().eq("id", post.id);
  if (error) throw error;
}

export async function recordSocialPostEngagement(
  post: SocialPostItem,
  action: "like" | "share"
): Promise<{ likes_count: number; shares_count: number }> {
  if (post.storage_source === "social_posts" && typeof (supabase as any).rpc === "function") {
    const { data, error } = await (supabase.rpc as any)("increment_social_post_engagement", {
      p_post_id: post.id,
      p_action: action,
    });
    if (!error && data) {
      const row = Array.isArray(data) ? data[0] : data;
      if (row) {
        return {
          likes_count: Number(row.likes_count ?? post.likes_count),
          shares_count: Number(row.shares_count ?? post.shares_count),
        };
      }
    }
  }

  return {
    likes_count: action === "like" ? post.likes_count + 1 : post.likes_count,
    shares_count: action === "share" ? post.shares_count + 1 : post.shares_count,
  };
}

export function getSocialFollowCount(followed?: OfficialSocialFollowState | null): number {
  if (!followed) return 0;
  return REQUIRED_SOCIAL_PLATFORMS.filter((k) => Boolean(followed[k])).length;
}

export async function saveUserFollowedSocials(
  userId: string,
  followed: OfficialSocialFollowState
): Promise<void> {
  const cleanFollowed: OfficialSocialFollowState = {
    ...(followed.facebook ? { facebook: true } : {}),
    ...(followed.instagram ? { instagram: true } : {}),
    ...(followed.youtube ? { youtube: true } : {}),
    ...(followed.x ? { x: true } : {}),
  };

  // Always persist in user auth metadata so it survives before and after SQL migrations
  if (typeof supabase?.auth?.updateUser === "function") {
    const { error: authErr } = await supabase.auth.updateUser({
      data: { official_socials_followed: cleanFollowed },
    });
    if (authErr) throw authErr;
  }

  // Preserve any extended _details stored in profiles.official_socials_followed and upsert cleanly
  let existingDetails: Record<string, unknown> | undefined;
  let hasOfficialSocialsColumn = true;
  try {
    const { data: existingRow } = await supabase
      .from("profiles")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();
    if (existingRow && !("official_socials_followed" in existingRow)) {
      hasOfficialSocialsColumn = false;
    }
    const raw = (existingRow as any)?.official_socials_followed;
    if (raw && typeof raw === "object" && raw._details) {
      existingDetails = raw._details;
    }
  } catch {
    // ignore
  }

  if (!hasOfficialSocialsColumn) {
    return;
  }

  const nextJson: Record<string, unknown> = {
    ...cleanFollowed,
    ...(existingDetails ? { _details: existingDetails } : {}),
  };

  const { error: profErr } = await supabase
    .from("profiles")
    .upsert(
      {
        user_id: userId,
        official_socials_followed: nextJson,
        updated_at: new Date().toISOString(),
      } as any,
      { onConflict: "user_id" }
    );

  const errMsg = String(profErr?.message || "").toLowerCase();
  if (
    profErr &&
    profErr.code !== "42703" &&
    profErr.code !== "PGRST204" &&
    !errMsg.includes("column") &&
    !errMsg.includes("schema cache")
  ) {
    throw profErr;
  }
}
