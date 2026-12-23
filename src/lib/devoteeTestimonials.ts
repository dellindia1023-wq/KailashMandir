import { supabase } from "@/integrations/supabase/client";
import { isMissingRelationError } from "@/lib/coupons";
import {
  isOptionalEndpointMissing,
  markOptionalEndpointMissingIf404,
} from "@/lib/supabaseTableAvailability";

export type TestimonialSourceType = "puja" | "donation" | "tour" | "general";

export interface DevoteeTestimonial {
  id: string;
  user_id?: string | null;
  booking_id?: string | null;
  donation_id?: string | null;
  source_type: TestimonialSourceType;
  devotee_name: string;
  location?: string | null;
  rating: number;
  review_text: string;
  is_approved: boolean;
  is_featured: boolean;
  admin_reply?: string | null;
  created_at?: string | null;
  storage_source?: "devotee_testimonials" | "campaigns";
}

function hydrateFromCampaign(row: any): DevoteeTestimonial {
  const c = (row.content || {}) as Record<string, any>;
  return {
    id: row.id,
    user_id: c.user_id ?? row.created_by ?? null,
    booking_id: c.booking_id ?? null,
    donation_id: c.donation_id ?? null,
    source_type: (c.source_type as TestimonialSourceType) || "general",
    devotee_name: String(c.devotee_name || row.name || "Devotee"),
    location: c.location ?? null,
    rating: Math.min(5, Math.max(1, Number(c.rating ?? 5))),
    review_text: String(c.review_text || row.description || ""),
    is_approved: Boolean(c.is_approved ?? row.is_active),
    is_featured: Boolean(c.is_featured ?? false),
    admin_reply: c.admin_reply ?? null,
    created_at: row.created_at ?? null,
    storage_source: "campaigns",
  };
}

export async function fetchApprovedTestimonials(): Promise<DevoteeTestimonial[]> {
  if (!isOptionalEndpointMissing("table:devotee_testimonials")) {
    const { data, error } = await (supabase.from("devotee_testimonials" as any) as any)
      .select("*")
      .eq("is_approved", true)
      .order("is_featured", { ascending: false })
      .order("created_at", { ascending: false });

    if (!error) {
      return ((data || []) as any[]).map((r) => ({ ...r, storage_source: "devotee_testimonials" as const }));
    }

    if (!isMissingRelationError(error)) {
      console.warn("Failed fetching devotee_testimonials:", error);
      return [];
    }
    markOptionalEndpointMissingIf404("table:devotee_testimonials", error);
  }

  const { data: campData } = await supabase
    .from("campaigns")
    .select("*")
    .eq("type", "devotee_testimonial")
    .eq("is_active", true)
    .order("created_at", { ascending: false });

  return ((campData || []) as any[])
    .map(hydrateFromCampaign)
    .filter((t) => t.is_approved)
    .sort((a, b) => Number(b.is_featured) - Number(a.is_featured));
}

export async function fetchAllTestimonialsAdmin(): Promise<DevoteeTestimonial[]> {
  const { data, error } = await (supabase.from("devotee_testimonials" as any) as any)
    .select("*")
    .order("created_at", { ascending: false });

  if (!error) {
    return ((data || []) as any[]).map((r) => ({ ...r, storage_source: "devotee_testimonials" as const }));
  }

  if (!isMissingRelationError(error)) throw error;

  const { data: campData, error: campErr } = await supabase
    .from("campaigns")
    .select("*")
    .eq("type", "devotee_testimonial")
    .order("created_at", { ascending: false });

  if (campErr) throw campErr;
  return ((campData || []) as any[]).map(hydrateFromCampaign);
}

export async function fetchUserTestimonials(userId: string): Promise<DevoteeTestimonial[]> {
  const { data, error } = await (supabase.from("devotee_testimonials" as any) as any)
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (!error) {
    return ((data || []) as any[]).map((r) => ({ ...r, storage_source: "devotee_testimonials" as const }));
  }

  if (!isMissingRelationError(error)) return [];

  const { data: campData } = await supabase
    .from("campaigns")
    .select("*")
    .eq("type", "devotee_testimonial")
    .order("created_at", { ascending: false });

  return ((campData || []) as any[])
    .map(hydrateFromCampaign)
    .filter((t) => t.user_id === userId);
}

export async function submitDevoteeTestimonial(input: {
  user_id: string;
  booking_id?: string | null;
  donation_id?: string | null;
  source_type: TestimonialSourceType;
  devotee_name: string;
  location?: string | null;
  rating: number;
  review_text: string;
}): Promise<DevoteeTestimonial> {
  if (!input.user_id) {
    throw new Error("Please sign in to submit your devotee experience.");
  }

  const cleanPayload = {
    user_id: input.user_id,
    booking_id: input.booking_id || null,
    donation_id: input.donation_id || null,
    source_type: input.source_type,
    devotee_name: input.devotee_name.trim(),
    location: input.location?.trim() || "Agra",
    rating: Math.min(5, Math.max(1, Math.round(input.rating))),
    review_text: input.review_text.trim(),
    is_approved: false,
    is_featured: false,
  };

  const { data, error } = await (supabase.from("devotee_testimonials" as any) as any)
    .insert(cleanPayload)
    .select("*")
    .single();

  if (!error && data) {
    return { ...data, storage_source: "devotee_testimonials" };
  }

  if (error && !isMissingRelationError(error)) throw error;

  // Fallback for authenticated admins or via API if table hasn't migrated yet
  if (typeof fetch !== "undefined" && typeof window !== "undefined" && !window.location.hostname.includes("vitest")) {
    try {
      const resp = await fetch("/api/testimonials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cleanPayload),
      });
      if (resp.ok) {
        const ct = resp.headers.get("content-type") || "";
        if (ct.includes("application/json")) {
          const json = await resp.json();
          if (json?.testimonial) return json.testimonial;
        }
      }
    } catch {
      // Fall through cleanly
    }
  }

  const slug = `testimonial-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const { data: campRow, error: campErr } = await supabase
    .from("campaigns")
    .insert({
      name: cleanPayload.devotee_name,
      slug,
      description: cleanPayload.review_text,
      type: "devotee_testimonial",
      status: "running",
      priority: 999,
      is_active: false,
      locations: [],
      targeting_rules: { internal_testimonial_store: true },
      content: cleanPayload,
      ctas: [],
      created_by: input.user_id,
    } as any)
    .select("*")
    .single();

  if (campErr) throw campErr;
  return hydrateFromCampaign(campRow);
}

export async function createTestimonialAdmin(input: {
  devotee_name: string;
  location?: string | null;
  source_type?: TestimonialSourceType;
  rating: number;
  review_text: string;
  is_approved?: boolean;
  is_featured?: boolean;
  admin_reply?: string | null;
}): Promise<DevoteeTestimonial> {
  const { data: authData } = await supabase.auth.getUser();
  const payload = {
    user_id: authData?.user?.id || null,
    booking_id: null,
    donation_id: null,
    source_type: input.source_type || "general",
    devotee_name: input.devotee_name.trim(),
    location: input.location?.trim() || "Agra",
    rating: Math.min(5, Math.max(1, Math.round(input.rating || 5))),
    review_text: input.review_text.trim(),
    is_approved: input.is_approved ?? true,
    is_featured: input.is_featured ?? true,
    admin_reply: input.admin_reply?.trim() || null,
  };

  if (!payload.devotee_name || !payload.review_text) {
    throw new Error("Devotee name and review text are required.");
  }

  const { data, error } = await (supabase.from("devotee_testimonials" as any) as any)
    .insert(payload)
    .select("*")
    .single();

  if (!error && data) {
    return { ...data, storage_source: "devotee_testimonials" };
  }

  if (error && !isMissingRelationError(error)) throw error;

  const slug = `testimonial-admin-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const { data: campRow, error: campErr } = await supabase
    .from("campaigns")
    .insert({
      name: payload.devotee_name,
      slug,
      description: payload.review_text,
      type: "devotee_testimonial",
      status: "running",
      priority: 999,
      is_active: payload.is_approved,
      locations: [],
      targeting_rules: { internal_testimonial_store: true },
      content: payload,
      ctas: [],
      created_by: authData?.user?.id || null,
    } as any)
    .select("*")
    .single();

  if (campErr) throw campErr;
  return hydrateFromCampaign(campRow);
}

export async function updateTestimonialAdmin(
  item: DevoteeTestimonial,
  updates: {
    is_approved?: boolean;
    is_featured?: boolean;
    admin_reply?: string | null;
    devotee_name?: string;
    location?: string | null;
    source_type?: TestimonialSourceType;
    rating?: number;
    review_text?: string;
  }
): Promise<void> {
  if (item.storage_source === "campaigns") {
    const { data: row } = await supabase.from("campaigns").select("content").eq("id", item.id).single();
    const prevContent = ((row as any)?.content || {}) as Record<string, any>;
    const nextApproved = updates.is_approved ?? item.is_approved;
    const nextName = updates.devotee_name !== undefined ? updates.devotee_name.trim() : item.devotee_name;
    const nextReview = updates.review_text !== undefined ? updates.review_text.trim() : item.review_text;
    const { error } = await supabase
      .from("campaigns")
      .update({
        name: nextName,
        description: nextReview,
        is_active: nextApproved,
        content: {
          ...prevContent,
          devotee_name: nextName,
          location: updates.location !== undefined ? updates.location : item.location ?? null,
          source_type: updates.source_type ?? item.source_type,
          rating: updates.rating !== undefined ? Math.min(5, Math.max(1, Math.round(updates.rating))) : item.rating,
          review_text: nextReview,
          is_approved: nextApproved,
          is_featured: updates.is_featured ?? item.is_featured,
          admin_reply: updates.admin_reply !== undefined ? updates.admin_reply : item.admin_reply ?? null,
        },
        updated_at: new Date().toISOString(),
      } as any)
      .eq("id", item.id);
    if (error) throw error;
    return;
  }

  const { error } = await (supabase.from("devotee_testimonials" as any) as any)
    .update({
      ...updates,
      updated_at: new Date().toISOString(),
    })
    .eq("id", item.id);
  if (error) throw error;
}

export async function deleteTestimonial(item: DevoteeTestimonial): Promise<void> {
  if (item.storage_source === "campaigns") {
    const { error } = await supabase.from("campaigns").delete().eq("id", item.id);
    if (error) throw error;
    return;
  }
  const { error } = await (supabase.from("devotee_testimonials" as any) as any)
    .delete()
    .eq("id", item.id);
  if (error) throw error;
}
