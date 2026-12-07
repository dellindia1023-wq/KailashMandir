import { supabase } from "@/integrations/supabase/client";
import { isMissingRelationError } from "@/lib/coupons";

const PERMISSIONS_CAMPAIGN_SLUG = "superadmin-donation-permissions";

export interface AdminDonationPermissionUser {
  user_id: string;
  full_name: string | null;
  phone: string | null;
  role: string;
  can_view_donations: boolean;
  updated_at?: string | null;
}

type PermissionMap = Record<string, { can_view_donations: boolean; updated_at?: string | null }>;

async function fetchPermissionMapFromCampaigns(): Promise<PermissionMap> {
  const { data } = await supabase
    .from("campaigns")
    .select("content")
    .eq("slug", PERMISSIONS_CAMPAIGN_SLUG)
    .maybeSingle();

  const raw = ((data as any)?.content?.grants || {}) as PermissionMap;
  return raw && typeof raw === "object" ? raw : {};
}

export async function fetchCanUserViewDonations(userId?: string | null, role?: string | null): Promise<boolean> {
  if (!userId) return false;
  if (role === "super_admin") return true;
  if (role !== "admin") return false;

  // 1. Primary: admin_feature_permissions table
  const { data, error } = await (supabase.from("admin_feature_permissions" as any) as any)
    .select("can_view_donations")
    .eq("user_id", userId)
    .maybeSingle();

  if (!error) {
    if (data && typeof data.can_view_donations === "boolean") {
      return Boolean(data.can_view_donations);
    }
    // Check fallback mirror in case toggle was saved pre-migration
    const campMap = await fetchPermissionMapFromCampaigns().catch(() => ({} as PermissionMap));
    return Boolean(campMap[userId]?.can_view_donations);
  }

  if (!isMissingRelationError(error)) {
    return false;
  }

  // 2. Fallback: campaigns permission store
  const campMap = await fetchPermissionMapFromCampaigns().catch(() => ({} as PermissionMap));
  return Boolean(campMap[userId]?.can_view_donations);
}

export async function fetchAllAdminsWithDonationPermission(): Promise<AdminDonationPermissionUser[]> {
  const [rolesRes, profilesRes, tableRes, campMap] = await Promise.all([
    supabase.from("user_roles").select("user_id, role").eq("role", "admin"),
    supabase.from("profiles").select("user_id, full_name, phone"),
    (supabase.from("admin_feature_permissions" as any) as any).select("user_id, can_view_donations, updated_at"),
    fetchPermissionMapFromCampaigns().catch(() => ({} as PermissionMap)),
  ]);

  if (rolesRes.error) throw rolesRes.error;

  const profileMap = new Map<string, { full_name: string | null; phone: string | null }>();
  (profilesRes.data || []).forEach((p: any) => {
    profileMap.set(p.user_id, { full_name: p.full_name, phone: p.phone });
  });

  const tableMap = new Map<string, { can_view_donations: boolean; updated_at?: string | null }>();
  if (!tableRes.error && Array.isArray(tableRes.data)) {
    tableRes.data.forEach((row: any) => {
      tableMap.set(row.user_id, {
        can_view_donations: Boolean(row.can_view_donations),
        updated_at: row.updated_at || null,
      });
    });
  }

  return (rolesRes.data || []).map((r: any) => {
    const prof = profileMap.get(r.user_id);
    const tbl = tableMap.get(r.user_id);
    const camp = campMap[r.user_id];
    const resolved = tbl ? tbl.can_view_donations : Boolean(camp?.can_view_donations);
    return {
      user_id: r.user_id,
      full_name: prof?.full_name || "Admin User",
      phone: prof?.phone || null,
      role: r.role,
      can_view_donations: resolved,
      updated_at: tbl?.updated_at || camp?.updated_at || null,
    };
  });
}

export async function setAdminDonationViewPermission(
  targetUserId: string,
  canView: boolean,
  superAdminUserId?: string | null
): Promise<void> {
  const nowIso = new Date().toISOString();

  // 1. Primary: upsert into admin_feature_permissions if table exists
  const { error: probeError } = await (supabase.from("admin_feature_permissions" as any) as any)
    .select("id")
    .limit(1);

  if (!probeError) {
    const { data: existing } = await (supabase.from("admin_feature_permissions" as any) as any)
      .select("id")
      .eq("user_id", targetUserId)
      .maybeSingle();

    if (existing?.id) {
      const { error: upErr } = await (supabase.from("admin_feature_permissions" as any) as any)
        .update({
          can_view_donations: canView,
          granted_by: superAdminUserId || null,
          updated_at: nowIso,
        })
        .eq("id", existing.id);
      if (upErr) throw upErr;
    } else {
      const { error: insErr } = await (supabase.from("admin_feature_permissions" as any) as any).insert({
        user_id: targetUserId,
        can_view_donations: canView,
        granted_by: superAdminUserId || null,
        updated_at: nowIso,
      });
      if (insErr) throw insErr;
    }
  } else if (!isMissingRelationError(probeError)) {
    throw probeError;
  }

  // 2. Always mirror cleanly in campaigns (`superadmin-donation-permissions`) for pre-migration / fallback compatibility
  const { data: existingCamp } = await supabase
    .from("campaigns")
    .select("id, content")
    .eq("slug", PERMISSIONS_CAMPAIGN_SLUG)
    .maybeSingle();

  const prevGrants = (((existingCamp as any)?.content?.grants || {}) as PermissionMap);
  const nextGrants: PermissionMap = {
    ...prevGrants,
    [targetUserId]: { can_view_donations: canView, updated_at: nowIso },
  };

  const payload = {
    name: "Super Admin Donation Access Permissions",
    slug: PERMISSIONS_CAMPAIGN_SLUG,
    type: "admin_permissions_config",
    status: "running",
    priority: 999,
    is_active: true,
    locations: [],
    targeting_rules: { internal_permissions_store: true },
    content: { grants: nextGrants },
    ctas: [],
    updated_by: superAdminUserId || null,
    updated_at: nowIso,
  };

  if ((existingCamp as any)?.id) {
    await supabase.from("campaigns").update(payload as any).eq("id", (existingCamp as any).id);
  } else {
    await supabase.from("campaigns").insert({ ...payload, created_by: superAdminUserId || null } as any);
  }
}
