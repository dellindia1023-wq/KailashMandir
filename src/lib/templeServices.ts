import { supabase } from "@/integrations/supabase/client";
import { isMissingRelationError } from "@/lib/coupons";
import {
  isOptionalEndpointMissing,
  markOptionalEndpointMissingIf404,
} from "@/lib/supabaseTableAvailability";

export type TempleServiceType = "prasad_delivery" | "temple_tour" | "volunteer";
export type ServiceRequestStatus = "pending" | "confirmed" | "approved" | "completed" | "cancelled";

export interface TempleServiceOffering {
  id: string;
  service_type: TempleServiceType;
  title: string;
  description: string | null;
  price: number;
  duration_or_schedule: string | null;
  badge: string | null;
  tour_itinerary?: string | null;
  guide_included?: boolean;
  guide_name?: string | null;
  pickup_point?: string | null;
  is_active: boolean;
  sort_order: number;
  storage_source?: "temple_service_offerings" | "campaigns";
}

export interface TempleServiceRequest {
  id: string;
  service_type: TempleServiceType;
  offering_id?: string | null;
  offering_title?: string | null;
  user_id?: string | null;
  full_name: string;
  phone: string;
  email?: string | null;
  preferred_date?: string | null;
  preferred_time?: string | null;
  status: ServiceRequestStatus;
  details: Record<string, any>;
  admin_notes?: string | null;
  card_number?: string | null;
  card_enabled?: boolean;
  assigned_seva_role?: string | null;
  photo_url?: string | null;
  valid_from?: string | null;
  valid_until?: string | null;
  created_at?: string | null;
  storage_source?: "temple_service_requests" | "campaigns" | "notifications";
}

export type VolunteerCardAccent = "maroon_gold" | "saffron_sacred" | "emerald_seva";

export interface VolunteerCardSettings {
  temple_name: string;
  temple_subtitle: string;
  issuing_authority: string;
  signatory_name: string;
  signatory_title: string;
  card_prefix: string;
  default_validity_days: number;
  card_accent: VolunteerCardAccent;
  helpline_phone: string;
  terms_note: string;
  storage_source?: "volunteer_card_settings" | "campaigns" | "default";
}

export interface VolunteerVerificationResult {
  found: boolean;
  valid: boolean;
  verification_status: "active" | "pending_approval" | "disabled" | "expired" | "revoked" | "not_found" | "invalid_code";
  card_number?: string | null;
  full_name?: string | null;
  seva_role?: string | null;
  offering_title?: string | null;
  photo_url?: string | null;
  status?: string | null;
  card_enabled?: boolean;
  valid_from?: string | null;
  valid_until?: string | null;
  issued_at?: string | null;
  temple_name: string;
  temple_subtitle: string;
  issuing_authority: string;
  signatory_name: string;
  signatory_title: string;
}

export const DEFAULT_VOLUNTEER_CARD_SETTINGS: VolunteerCardSettings = {
  temple_name: "Kailash Mahadev Mandir",
  temple_subtitle: "Ancient Twin Shivling Dham · Sikandra, Agra",
  issuing_authority: "Shri Kailash Mahadev Temple Trust",
  signatory_name: "Temple Administration",
  signatory_title: "Authorized Signatory",
  card_prefix: "KMT-SEVA",
  default_validity_days: 365,
  card_accent: "maroon_gold",
  helpline_phone: "+91 88596-92841",
  terms_note: "This Seva ID Card remains the property of Kailash Mahadev Mandir Trust and is valid subject to active verification.",
  storage_source: "default",
};

const CARD_SETTINGS_CAMPAIGN_SLUG = "volunteer-card-settings-global";

export function generateVolunteerCardNumber(prefix = "KMT-SEVA"): string {
  const cleanPrefix = (prefix || "KMT-SEVA").toUpperCase().replace(/[^A-Z0-9-]/g, "");
  const year = new Date().getFullYear();
  const suffix = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `${cleanPrefix}-${year}-${suffix}`;
}

function hydrateOfferingFromCampaign(row: any): TempleServiceOffering {
  const c = (row.content || {}) as Record<string, any>;
  return {
    id: row.id,
    service_type: (c.service_type as TempleServiceType) || "prasad_delivery",
    title: String(c.title || row.name || ""),
    description: c.description ?? row.description ?? null,
    price: Number(c.price ?? 0),
    duration_or_schedule: c.duration_or_schedule ?? null,
    badge: c.badge ?? null,
    tour_itinerary: c.tour_itinerary ?? null,
    guide_included: c.guide_included ?? true,
    guide_name: c.guide_name ?? null,
    pickup_point: c.pickup_point ?? null,
    is_active: Boolean(row.is_active),
    sort_order: Number(c.sort_order ?? row.priority ?? 100),
    storage_source: "campaigns",
  };
}

function hydrateRequestRow(row: any, source: "temple_service_requests" | "campaigns"): TempleServiceRequest {
  if (source === "campaigns") {
    const c = (row.content || {}) as Record<string, any>;
    const d = (c.details as Record<string, any>) || {};
    return {
      id: row.id,
      service_type: (c.service_type as TempleServiceType) || "prasad_delivery",
      offering_id: c.offering_id ?? null,
      offering_title: c.offering_title ?? row.description ?? null,
      user_id: c.user_id ?? null,
      full_name: String(c.full_name || row.name || ""),
      phone: String(c.phone || ""),
      email: c.email ?? null,
      preferred_date: c.preferred_date ?? null,
      preferred_time: c.preferred_time ?? null,
      status: (c.request_status as ServiceRequestStatus) || "pending",
      details: d,
      admin_notes: c.admin_notes ?? null,
      card_number: c.card_number ?? d.card_number ?? null,
      card_enabled: Boolean(c.card_enabled ?? d.card_enabled ?? false),
      assigned_seva_role: c.assigned_seva_role ?? d.assigned_seva_role ?? null,
      photo_url: c.photo_url ?? d.photo_url ?? null,
      valid_from: c.valid_from ?? d.valid_from ?? null,
      valid_until: c.valid_until ?? d.valid_until ?? null,
      created_at: row.created_at ?? null,
      storage_source: "campaigns",
    };
  }

  const d = (row.details as Record<string, any>) || {};
  return {
    ...row,
    details: d,
    card_number: row.card_number ?? d.card_number ?? null,
    card_enabled: Boolean(row.card_enabled ?? d.card_enabled ?? false),
    assigned_seva_role: row.assigned_seva_role ?? d.assigned_seva_role ?? null,
    photo_url: row.photo_url ?? d.photo_url ?? null,
    valid_from: row.valid_from ?? d.valid_from ?? null,
    valid_until: row.valid_until ?? d.valid_until ?? null,
    storage_source: "temple_service_requests",
  };
}

function hydrateRequestFromCampaign(row: any): TempleServiceRequest {
  return hydrateRequestRow(row, "campaigns");
}

export async function fetchServiceOfferings(
  serviceType?: TempleServiceType,
  includeInactive = false
): Promise<TempleServiceOffering[]> {
  if (!isOptionalEndpointMissing("table:temple_service_offerings")) {
    let query = (supabase.from("temple_service_offerings" as any) as any)
      .select("*")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: false });

    if (serviceType) query = query.eq("service_type", serviceType);
    if (!includeInactive) query = query.eq("is_active", true);

    const { data, error } = await query;
    if (!error) {
      return ((data || []) as any[]).map((r) => ({
        ...r,
        price: Number(r.price ?? 0),
        storage_source: "temple_service_offerings" as const,
      }));
    }

    if (!isMissingRelationError(error)) throw error;
    markOptionalEndpointMissingIf404("table:temple_service_offerings", error);
  }

  const { data: campData, error: campErr } = await supabase
    .from("campaigns")
    .select("*")
    .eq("type", "temple_service_offering")
    .order("priority", { ascending: true });

  if (campErr) throw campErr;

  return ((campData || []) as any[])
    .map(hydrateOfferingFromCampaign)
    .filter((o) => (!serviceType || o.service_type === serviceType) && (includeInactive || o.is_active));
}

export async function saveServiceOffering(
  offering: Omit<TempleServiceOffering, "id" | "storage_source"> & { id?: string; storage_source?: "temple_service_offerings" | "campaigns" },
  userId?: string | null
): Promise<void> {
  const { error: probeError } = await (supabase.from("temple_service_offerings" as any) as any)
    .select("id")
    .limit(1);

  if (!probeError && offering.storage_source !== "campaigns") {
    const basePayload = {
      service_type: offering.service_type,
      title: offering.title.trim(),
      description: offering.description?.trim() || null,
      price: Math.max(0, Number(offering.price || 0)),
      duration_or_schedule: offering.duration_or_schedule?.trim() || null,
      badge: offering.badge?.trim() || null,
      is_active: offering.is_active ?? true,
      sort_order: Number(offering.sort_order ?? 100),
      updated_by: userId || null,
      updated_at: new Date().toISOString(),
    };
    const extendedPayload = {
      ...basePayload,
      tour_itinerary: offering.tour_itinerary?.trim() || null,
      guide_included: offering.guide_included ?? true,
      guide_name: offering.guide_name?.trim() || null,
      pickup_point: offering.pickup_point?.trim() || null,
    };

    const runSave = async (payloadToSave: Record<string, any>) => {
      if (offering.id) {
        return (supabase.from("temple_service_offerings" as any) as any).update(payloadToSave).eq("id", offering.id);
      }
      return (supabase.from("temple_service_offerings" as any) as any).insert({ ...payloadToSave, created_by: userId || null });
    };

    let { error } = await runSave(extendedPayload);
    if (error && (error.code === "42703" || String(error.message || "").includes("column"))) {
      ({ error } = await runSave(basePayload));
    }
    if (error) throw error;
    return;
  }

  if (probeError && !isMissingRelationError(probeError)) throw probeError;

  const slug = `service-offering-${offering.service_type}-${Date.now()}`;
  const campaignPayload = {
    name: offering.title.trim(),
    slug,
    description: offering.description?.trim() || null,
    type: "temple_service_offering",
    status: "running",
    priority: Number(offering.sort_order ?? 100),
    is_active: offering.is_active ?? true,
    locations: [],
    targeting_rules: { internal_service_store: true },
    content: {
      service_type: offering.service_type,
      title: offering.title.trim(),
      description: offering.description?.trim() || null,
      price: Math.max(0, Number(offering.price || 0)),
      duration_or_schedule: offering.duration_or_schedule?.trim() || null,
      badge: offering.badge?.trim() || null,
      tour_itinerary: offering.tour_itinerary?.trim() || null,
      guide_included: offering.guide_included ?? true,
      guide_name: offering.guide_name?.trim() || null,
      pickup_point: offering.pickup_point?.trim() || null,
      sort_order: Number(offering.sort_order ?? 100),
    },
    ctas: [],
    updated_by: userId || null,
    updated_at: new Date().toISOString(),
  };

  if (offering.id) {
    const { slug: _ignoreSlug, ...updateFields } = campaignPayload;
    const { error } = await supabase.from("campaigns").update(updateFields as any).eq("id", offering.id);
    if (error) throw error;
  } else {
    const { error } = await supabase
      .from("campaigns")
      .insert({ ...campaignPayload, created_by: userId || null } as any);
    if (error) throw error;
  }
}

export async function deleteServiceOffering(offering: TempleServiceOffering): Promise<void> {
  if (offering.storage_source === "campaigns") {
    const { error } = await supabase.from("campaigns").delete().eq("id", offering.id);
    if (error) throw error;
    return;
  }
  const { error } = await (supabase.from("temple_service_offerings" as any) as any)
    .delete()
    .eq("id", offering.id);
  if (error) throw error;
}

export async function submitServiceRequest(
  input: Omit<TempleServiceRequest, "id" | "status" | "created_at" | "storage_source">
): Promise<{ id: string; source: string }> {
  if (input.service_type === "volunteer" && !input.user_id) {
    throw new Error("Sign in is required before submitting a Volunteer Registration.");
  }

  const normalizedDetails = {
    ...(input.details || {}),
    ...(input.photo_url ? { photo_url: input.photo_url } : {}),
  };

  // 1. Primary: Dedicated `temple_service_requests` table (open INSERT RLS for all devotees)
  const { data, error } = await (supabase.from("temple_service_requests" as any) as any)
    .insert({
      service_type: input.service_type,
      offering_id: input.offering_id || null,
      offering_title: input.offering_title || null,
      user_id: input.user_id || null,
      full_name: input.full_name.trim(),
      phone: input.phone.trim(),
      email: input.email?.trim() || null,
      preferred_date: input.preferred_date || null,
      preferred_time: input.preferred_time || null,
      status: "pending",
      details: normalizedDetails,
    })
    .select("id")
    .single();

  if (!error && data?.id) {
    return { id: data.id, source: "temple_service_requests" };
  }

  if (error && !isMissingRelationError(error)) {
    throw error;
  }

  // 2. Fallback: Serverless /api/service-requests endpoint when deployed on Vercel
  if (typeof fetch !== "undefined" && typeof window !== "undefined" && !window.location.hostname.includes("vitest")) {
    try {
      const resp = await fetch("/api/service-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      if (resp.ok) {
        const ct = resp.headers.get("content-type") || "";
        if (ct.includes("application/json")) {
          const json = await resp.json();
          if (json?.request?.id) {
            return { id: json.request.id, source: json.source || "api" };
          }
        }
      }
    } catch {
      // Fall through to Supabase fallback for authenticated admins/users
    }
  }

  // 3. Fallback: Admin direct write to campaigns store if migration hasn't run yet
  const slug = `service-req-${input.service_type}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const { data: campRow, error: campErr } = await supabase
    .from("campaigns")
    .insert({
      name: `${input.service_type}: ${input.full_name.trim()}`,
      slug,
      description: input.offering_title || input.service_type,
      type: "temple_service_request",
      status: "running",
      priority: 999,
      is_active: true,
      locations: [],
      targeting_rules: { internal_service_store: true },
      content: {
        service_type: input.service_type,
        offering_id: input.offering_id || null,
        offering_title: input.offering_title || null,
        user_id: input.user_id || null,
        full_name: input.full_name.trim(),
        phone: input.phone.trim(),
        email: input.email?.trim() || null,
        preferred_date: input.preferred_date || null,
        preferred_time: input.preferred_time || null,
        request_status: "pending",
        details: input.details || {},
      },
      ctas: [],
      created_by: input.user_id || null,
    } as any)
    .select("id")
    .single();

  if (!campErr && campRow?.id) {
    return { id: campRow.id, source: "campaigns" };
  }

  // 4. Fallback for signed-in regular users via authenticated notifications table (WITH CHECK true)
  if (input.user_id) {
    const { data: notifData, error: notifErr } = await supabase
      .from("notifications")
      .insert({
        user_id: input.user_id,
        role: "admin",
        title: `New ${input.service_type.replace("_", " ")} Request — ${input.full_name.trim()}`,
        message: `${input.offering_title || input.service_type} · Phone: ${input.phone.trim()}`,
        type: "service_request",
        metadata: {
          service_type: input.service_type,
          offering_title: input.offering_title || null,
          full_name: input.full_name.trim(),
          phone: input.phone.trim(),
          email: input.email?.trim() || null,
          preferred_date: input.preferred_date || null,
          preferred_time: input.preferred_time || null,
          details: input.details || {},
        },
      })
      .select("id")
      .single();

    if (!notifErr && notifData?.id) {
      return { id: notifData.id, source: "notifications" };
    }
  }

  throw new Error(
    "Unable to submit service request: please ensure the temple_service_requests migration is applied or sign in to submit."
  );
}

export async function fetchServiceRequests(serviceType?: TempleServiceType): Promise<TempleServiceRequest[]> {
  let query = (supabase.from("temple_service_requests" as any) as any)
    .select("*")
    .order("created_at", { ascending: false });

  if (serviceType) query = query.eq("service_type", serviceType);

  const { data, error } = await query;
  if (!error) {
    return ((data || []) as any[]).map((r) => hydrateRequestRow(r, "temple_service_requests"));
  }

  if (!isMissingRelationError(error)) throw error;

  const { data: campData, error: campErr } = await supabase
    .from("campaigns")
    .select("*")
    .eq("type", "temple_service_request")
    .order("created_at", { ascending: false });

  if (campErr) throw campErr;

  return ((campData || []) as any[])
    .map(hydrateRequestFromCampaign)
    .filter((r) => !serviceType || r.service_type === serviceType);
}

export async function updateServiceRequestStatus(
  request: TempleServiceRequest,
  status: ServiceRequestStatus,
  adminNotes?: string
): Promise<void> {
  if (request.storage_source === "campaigns") {
    const { data: row } = await supabase
      .from("campaigns")
      .select("content")
      .eq("id", request.id)
      .single();
    const prevContent = ((row as any)?.content || {}) as Record<string, any>;
    const { error } = await supabase
      .from("campaigns")
      .update({
        content: {
          ...prevContent,
          request_status: status,
          admin_notes: adminNotes ?? request.admin_notes ?? null,
        },
        updated_at: new Date().toISOString(),
      } as any)
      .eq("id", request.id);
    if (error) throw error;
    return;
  }

  const { error } = await (supabase.from("temple_service_requests" as any) as any)
    .update({
      status,
      admin_notes: adminNotes ?? request.admin_notes ?? null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", request.id);
  if (error) throw error;
}

export async function deleteServiceRequest(request: TempleServiceRequest): Promise<void> {
  if (request.storage_source === "campaigns") {
    const { error } = await supabase.from("campaigns").delete().eq("id", request.id);
    if (error) throw error;
    return;
  }
  const { error } = await (supabase.from("temple_service_requests" as any) as any)
    .delete()
    .eq("id", request.id);
  if (error) throw error;
}

export async function fetchVolunteerCardSettings(): Promise<VolunteerCardSettings> {
  const { data, error } = await (supabase.from("volunteer_card_settings" as any) as any)
    .select("*")
    .eq("id", "global")
    .maybeSingle();

  if (!error && data) {
    return {
      ...DEFAULT_VOLUNTEER_CARD_SETTINGS,
      ...data,
      default_validity_days: Math.max(1, Number(data.default_validity_days ?? 365)),
      storage_source: "volunteer_card_settings",
    };
  }

  if (error && !isMissingRelationError(error)) {
    console.warn("Error reading volunteer_card_settings:", error);
  }

  const { data: campRow } = await supabase
    .from("campaigns")
    .select("content")
    .eq("slug", CARD_SETTINGS_CAMPAIGN_SLUG)
    .maybeSingle();

  if ((campRow as any)?.content) {
    return {
      ...DEFAULT_VOLUNTEER_CARD_SETTINGS,
      ...((campRow as any).content as Record<string, any>),
      default_validity_days: Math.max(1, Number((campRow as any).content.default_validity_days ?? 365)),
      storage_source: "campaigns",
    };
  }

  return DEFAULT_VOLUNTEER_CARD_SETTINGS;
}

export async function saveVolunteerCardSettings(
  settings: VolunteerCardSettings,
  adminUserId?: string | null
): Promise<void> {
  const { storage_source: _ignoreSource, ...cleanFields } = settings;
  const payload = {
    ...cleanFields,
    default_validity_days: Math.max(1, Number(cleanFields.default_validity_days || 365)),
    updated_by: adminUserId || null,
    updated_at: new Date().toISOString(),
  };

  const { error: probeError } = await (supabase.from("volunteer_card_settings" as any) as any)
    .select("id")
    .limit(1);

  if (!probeError) {
    const { error } = await (supabase.from("volunteer_card_settings" as any) as any)
      .upsert({ id: "global", ...payload }, { onConflict: "id" });
    if (error) throw error;
    return;
  }

  if (!isMissingRelationError(probeError)) throw probeError;

  const { data: existingCamp } = await supabase
    .from("campaigns")
    .select("id")
    .eq("slug", CARD_SETTINGS_CAMPAIGN_SLUG)
    .maybeSingle();

  const campPayload = {
    name: "Volunteer ID Card Settings",
    slug: CARD_SETTINGS_CAMPAIGN_SLUG,
    type: "volunteer_card_config",
    status: "running",
    priority: 999,
    is_active: true,
    locations: [],
    targeting_rules: { internal_service_store: true },
    content: cleanFields,
    ctas: [],
    updated_by: adminUserId || null,
    updated_at: new Date().toISOString(),
  };

  if ((existingCamp as any)?.id) {
    const { error } = await supabase
      .from("campaigns")
      .update(campPayload as any)
      .eq("id", (existingCamp as any).id);
    if (error) throw error;
  } else {
    const { error } = await supabase
      .from("campaigns")
      .insert({ ...campPayload, created_by: adminUserId || null } as any);
    if (error) throw error;
  }
}

export async function fetchUserVolunteerApplications(userId: string): Promise<TempleServiceRequest[]> {
  const { data, error } = await (supabase.from("temple_service_requests" as any) as any)
    .select("*")
    .eq("service_type", "volunteer")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (!error) {
    return ((data || []) as any[]).map((r) => hydrateRequestRow(r, "temple_service_requests"));
  }

  if (!isMissingRelationError(error)) throw error;

  const [campRes, notifRes] = await Promise.all([
    supabase
      .from("campaigns")
      .select("*")
      .eq("type", "temple_service_request")
      .order("created_at", { ascending: false }),
    supabase
      .from("notifications")
      .select("*")
      .eq("user_id", userId)
      .eq("type", "service_request")
      .order("created_at", { ascending: false }),
  ]);

  const campMatches = ((campRes.data || []) as any[])
    .map(hydrateRequestFromCampaign)
    .filter((r) => r.service_type === "volunteer" && r.user_id === userId);

  const notifMatches: TempleServiceRequest[] = ((notifRes.data || []) as any[])
    .map((n) => {
      const m = (n.metadata || {}) as Record<string, any>;
      if (m.service_type !== "volunteer") return null;
      return {
        id: n.id,
        service_type: "volunteer" as const,
        offering_title: m.offering_title || "Temple Seva Volunteer",
        user_id: n.user_id,
        full_name: m.full_name || "Devotee Volunteer",
        phone: m.phone || "",
        email: m.email || null,
        preferred_date: m.preferred_date || null,
        status: (m.request_status as ServiceRequestStatus) || "pending",
        details: (m.details as Record<string, any>) || {},
        card_number: m.details?.card_number || null,
        card_enabled: Boolean(m.details?.card_enabled ?? false),
        assigned_seva_role: m.details?.assigned_seva_role || m.offering_title || null,
        photo_url: m.details?.photo_url || null,
        valid_from: m.details?.valid_from || null,
        valid_until: m.details?.valid_until || null,
        created_at: n.created_at,
        storage_source: "notifications" as const,
      } satisfies TempleServiceRequest;
    })
    .filter(Boolean) as TempleServiceRequest[];

  // Deduplicate by card_number if migrated or stored cleanly
  const seen = new Set<string>();
  const combined: TempleServiceRequest[] = [];
  for (const item of [...campMatches, ...notifMatches]) {
    const key = item.card_number || item.id;
    if (!seen.has(key)) {
      seen.add(key);
      combined.push(item);
    }
  }
  return combined;
}

export async function updateVolunteerCardAdmin(
  request: TempleServiceRequest,
  updates: {
    status: ServiceRequestStatus;
    card_enabled: boolean;
    card_number: string;
    assigned_seva_role?: string | null;
    valid_from?: string | null;
    valid_until?: string | null;
    photo_url?: string | null;
    admin_notes?: string | null;
  }
): Promise<void> {
  const nextDetails = {
    ...(request.details || {}),
    card_number: updates.card_number.trim().toUpperCase(),
    card_enabled: updates.card_enabled,
    assigned_seva_role: updates.assigned_seva_role?.trim() || request.offering_title || "Temple Volunteer",
    valid_from: updates.valid_from || null,
    valid_until: updates.valid_until || null,
    photo_url: updates.photo_url?.trim() || request.photo_url || null,
  };

  if (request.storage_source === "campaigns") {
    const { data: row } = await supabase.from("campaigns").select("content").eq("id", request.id).single();
    const prevContent = ((row as any)?.content || {}) as Record<string, any>;
    const { error } = await supabase
      .from("campaigns")
      .update({
        content: {
          ...prevContent,
          request_status: updates.status,
          admin_notes: updates.admin_notes ?? request.admin_notes ?? null,
          card_number: nextDetails.card_number,
          card_enabled: nextDetails.card_enabled,
          assigned_seva_role: nextDetails.assigned_seva_role,
          valid_from: nextDetails.valid_from,
          valid_until: nextDetails.valid_until,
          photo_url: nextDetails.photo_url,
          details: nextDetails,
        },
        updated_at: new Date().toISOString(),
      } as any)
      .eq("id", request.id);
    if (error) throw error;
    return;
  }

  const { error } = await (supabase.from("temple_service_requests" as any) as any)
    .update({
      status: updates.status,
      admin_notes: updates.admin_notes ?? request.admin_notes ?? null,
      card_number: nextDetails.card_number,
      card_enabled: nextDetails.card_enabled,
      assigned_seva_role: nextDetails.assigned_seva_role,
      valid_from: nextDetails.valid_from,
      valid_until: nextDetails.valid_until,
      photo_url: nextDetails.photo_url,
      details: nextDetails,
      updated_at: new Date().toISOString(),
    })
    .eq("id", request.id);

  // If table exists from earlier migration without new card columns yet, persist inside details JSONB
  if (error && (error.code === "42703" || String(error.message || "").includes("column"))) {
    const { error: jsonErr } = await (supabase.from("temple_service_requests" as any) as any)
      .update({
        status: updates.status,
        admin_notes: updates.admin_notes ?? request.admin_notes ?? null,
        details: nextDetails,
        updated_at: new Date().toISOString(),
      })
      .eq("id", request.id);
    if (jsonErr) throw jsonErr;
    return;
  }

  if (error) throw error;
}

export async function verifyVolunteerCardByCode(rawCode: string): Promise<VolunteerVerificationResult> {
  const code = rawCode.trim().toUpperCase();
  const settings = await fetchVolunteerCardSettings();

  if (!code) {
    return {
      found: false,
      valid: false,
      verification_status: "invalid_code",
      temple_name: settings.temple_name,
      temple_subtitle: settings.temple_subtitle,
      issuing_authority: settings.issuing_authority,
      signatory_name: settings.signatory_name,
      signatory_title: settings.signatory_title,
    };
  }

  // 1. Primary: Supabase SECURITY DEFINER RPC
  if (typeof (supabase as any).rpc === "function") {
    const { data, error } = await (supabase.rpc as any)("verify_volunteer_card", {
      p_card_code: code,
    });
    if (!error && data) {
      const row = Array.isArray(data) ? data[0] : data;
      if (row) return row as VolunteerVerificationResult;
    }
  }

  // 2. Vercel serverless verification fallback
  if (typeof fetch !== "undefined" && typeof window !== "undefined" && !window.location.hostname.includes("vitest")) {
    try {
      const resp = await fetch(`/api/verify-volunteer?code=${encodeURIComponent(code)}`);
      if (resp.ok) {
        const ct = resp.headers.get("content-type") || "";
        if (ct.includes("application/json")) {
          return (await resp.json()) as VolunteerVerificationResult;
        }
      }
    } catch {
      // Ignore network fallback failure in pure Vite dev
    }
  }

  // 3. Direct DB query fallback (`temple_service_requests` -> `campaigns`)
  const requests = await fetchServiceRequests("volunteer").catch(() => [] as TempleServiceRequest[]);
  const match = requests.find(
    (r) =>
      String(r.card_number || r.details?.card_number || "").toUpperCase() === code ||
      r.id.toUpperCase() === code
  );

  if (!match) {
    return {
      found: false,
      valid: false,
      verification_status: "not_found",
      card_number: code,
      temple_name: settings.temple_name,
      temple_subtitle: settings.temple_subtitle,
      issuing_authority: settings.issuing_authority,
      signatory_name: settings.signatory_name,
      signatory_title: settings.signatory_title,
    };
  }

  const expired = match.valid_until
    ? new Date(`${match.valid_until}T23:59:59+05:30`).getTime() < Date.now()
    : false;

  const verificationStatus: VolunteerVerificationResult["verification_status"] =
    match.status === "cancelled"
      ? "revoked"
      : match.status !== "approved"
        ? "pending_approval"
        : !match.card_enabled
          ? "disabled"
          : expired
            ? "expired"
            : "active";

  return {
    found: true,
    valid: verificationStatus === "active",
    verification_status: verificationStatus,
    card_number: match.card_number || match.id,
    full_name: match.full_name,
    seva_role: match.assigned_seva_role || match.offering_title || "Temple Volunteer",
    offering_title: match.offering_title || null,
    photo_url: match.photo_url || null,
    status: match.status,
    card_enabled: Boolean(match.card_enabled),
    valid_from: match.valid_from || null,
    valid_until: match.valid_until || null,
    issued_at: match.created_at || null,
    temple_name: settings.temple_name,
    temple_subtitle: settings.temple_subtitle,
    issuing_authority: settings.issuing_authority,
    signatory_name: settings.signatory_name,
    signatory_title: settings.signatory_title,
  };
}

export const TOUR_GATEWAY_FEE_PERCENT = 2.5;

export function calculateTourPaymentBreakdown(basePackageAmount: number): {
  basePackageAmount: number;
  gatewayChargePercent: number;
  gatewayChargeAmount: number;
  totalPayableAmount: number;
} {
  const safeBase = Math.max(0, Math.round(Number(basePackageAmount || 0) * 100) / 100);
  const gatewayChargeAmount = Math.round(safeBase * (TOUR_GATEWAY_FEE_PERCENT / 100) * 100) / 100;
  const totalPayableAmount = Math.round((safeBase + gatewayChargeAmount) * 100) / 100;
  return {
    basePackageAmount: safeBase,
    gatewayChargePercent: TOUR_GATEWAY_FEE_PERCENT,
    gatewayChargeAmount,
    totalPayableAmount,
  };
}

export async function bookTourPackageWithRazorpay(params: {
  offeringId?: string | null;
  offeringTitle: string;
  baseAmount: number;
  requestPayload: Omit<TempleServiceRequest, "id" | "status" | "created_at" | "storage_source">;
}): Promise<{ id: string; paymentId: string; totalPayable: number }> {
  const { loadRazorpayScript } = await import("@/lib/razorpay");
  const loaded = await loadRazorpayScript();
  if (!loaded || typeof window === "undefined" || !(window as any).Razorpay) {
    throw new Error("Razorpay payment gateway failed to load. Please check your connection.");
  }

  const breakdown = calculateTourPaymentBreakdown(params.baseAmount);
  let orderData: any = null;
  let orderMode: "tour_edge" | "vercel_api" | "donation_edge" = "vercel_api";

  // 1. Primary: Dedicated tour-order Supabase Edge Function (if deployed)
  try {
    const { data, error } = await supabase.functions.invoke("create-tour-order", {
      body: {
        offeringId: params.offeringId || null,
        offeringTitle: params.offeringTitle,
        baseAmount: params.baseAmount,
        serviceType: params.requestPayload.service_type,
      },
    });
    if (!error && data?.orderId && data?.keyId) {
      orderData = data;
      orderMode = "tour_edge";
    }
  } catch {
    // Fall through cleanly
  }

  // 2. Secondary: Vercel serverless API route (works in deployed/Vercel preview environments)
  if (!orderData && !window.location.hostname.includes("vitest")) {
    try {
      const resp = await fetch("/api/tour-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          offeringId: params.offeringId || null,
          offeringTitle: params.offeringTitle,
          baseAmount: params.baseAmount,
          serviceType: params.requestPayload.service_type,
        }),
      });
      const ct = resp.headers.get("content-type") || "";
      if (resp.ok && ct.includes("application/json")) {
        const json = await resp.json();
        if (json?.orderId && json?.keyId) {
          orderData = json;
          orderMode = "vercel_api";
        }
      }
    } catch {
      // Fall through cleanly to deployed donation Razorpay Edge Function
    }
  }

  // 3. Tertiary: Live deployed create-donation-order Edge Function (works immediately on localhost & production for signed-in devotees)
  if (!orderData) {
    const authObj = supabase.auth as any;
    const sessionRes = typeof authObj?.getSession === "function" ? await authObj.getSession() : { data: { session: null } };
    if (!sessionRes?.data?.session?.access_token) {
      throw new Error("Please sign in with your account to pay online via Razorpay.");
    }

    const integerTotal = Math.max(1, Math.round(breakdown.totalPayableAmount));
    const { data: donData, error: donErr } = await supabase.functions.invoke("create-donation-order", {
      body: {
        amount: integerTotal,
        tier: "custom",
      },
    });

    if (donErr || !donData?.orderId || !donData?.keyId) {
      throw new Error(
        donData?.error ||
          donErr?.message ||
          "Could not initialize Razorpay order. Please ensure Razorpay keys are configured."
      );
    }

    orderData = {
      ...donData,
      totalPayable: integerTotal,
    };
    orderMode = "donation_edge";
  }

  if (!orderData?.orderId || !orderData?.keyId) {
    throw new Error("Unable to create Razorpay order for payment.");
  }

  const RazorpayCtor = (window as any).Razorpay;
  const resolvedTotalPayable = Number(orderData.totalPayable ?? breakdown.totalPayableAmount);
  const serviceLabel =
    params.requestPayload.service_type === "prasad_delivery"
      ? `${params.offeringTitle} — Sacred Prasad`
      : `${params.offeringTitle} (incl. 2.5% gateway fee)`;

  return new Promise<{ id: string; paymentId: string; totalPayable: number }>((resolve, reject) => {
    const rzp = new RazorpayCtor({
      key: orderData.keyId,
      order_id: orderData.orderId,
      amount: orderData.amount,
      currency: orderData.currency || "INR",
      name: "Kailash Mahadev Mandir, Agra",
      description: serviceLabel,
      prefill: {
        name: params.requestPayload.full_name,
        email: params.requestPayload.email || undefined,
        contact: params.requestPayload.phone,
      },
      theme: {
        color: "#ea580c",
      },
      handler: async (response: any) => {
        try {
          const paymentDetails = {
            ...(params.requestPayload.details || {}),
            payment_status: "paid",
            razorpay_order_id: response.razorpay_order_id || orderData.orderId,
            razorpay_payment_id: response.razorpay_payment_id,
            base_package_amount: breakdown.basePackageAmount,
            gateway_charge_percent: breakdown.gatewayChargePercent,
            gateway_charge_amount: breakdown.gatewayChargeAmount,
            total_paid_amount: resolvedTotalPayable,
            ...(params.requestPayload.service_type === "temple_tour" ? { guide_city: "Agra" } : {}),
          };

          const verifyBody = {
            razorpayOrderId: response.razorpay_order_id || orderData.orderId,
            razorpayPaymentId: response.razorpay_payment_id,
            razorpaySignature: response.razorpay_signature,
            requestPayload: {
              ...params.requestPayload,
              details: paymentDetails,
            },
          };

          if (orderMode === "tour_edge") {
            const { data: vData, error: vErr } = await supabase.functions.invoke("verify-tour-payment", {
              body: verifyBody,
            });
            if (vErr || !vData?.verified) {
              throw new Error(vErr?.message || "Payment signature verification failed");
            }
            resolve({
              id: vData.requestId,
              paymentId: response.razorpay_payment_id,
              totalPayable: resolvedTotalPayable,
            });
            return;
          }

          if (orderMode === "donation_edge") {
            const { data: vDonData, error: vDonErr } = await supabase.functions.invoke(
              "verify-donation-payment",
              {
                body: {
                  donationId: orderData.donationId,
                  razorpayOrderId: response.razorpay_order_id || orderData.orderId,
                  razorpayPaymentId: response.razorpay_payment_id,
                  razorpaySignature: response.razorpay_signature,
                },
              }
            );
            if (vDonErr || !vDonData?.success) {
              throw new Error(vDonData?.error || vDonErr?.message || "Payment verification failed");
            }

            const savedRequest = await submitServiceRequest({
              ...params.requestPayload,
              details: {
                ...paymentDetails,
                donation_ref_id: orderData.donationId,
              },
            });

            resolve({
              id: savedRequest.id,
              paymentId: response.razorpay_payment_id,
              totalPayable: resolvedTotalPayable,
            });
            return;
          }

          const vResp = await fetch("/api/tour-verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(verifyBody),
          });
          const vJson = await vResp.json();
          if (!vResp.ok || !vJson?.verified) {
            throw new Error(vJson?.error || "Payment verification failed");
          }
          resolve({
            id: vJson.requestId,
            paymentId: response.razorpay_payment_id,
            totalPayable: resolvedTotalPayable,
          });
        } catch (err) {
          reject(err);
        }
      },
      modal: {
        ondismiss: () => reject(new Error("Payment was cancelled")),
      },
    });
    if (typeof rzp.on === "function") {
      rzp.on("payment.failed", (resp: any) => {
        reject(new Error(resp?.error?.description || "Payment failed. Please try again."));
      });
    }
    rzp.open();
  });
}
