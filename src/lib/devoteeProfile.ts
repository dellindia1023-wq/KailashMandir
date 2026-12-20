import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { OfficialSocialFollowState } from "@/lib/socialFeed";

export interface DevoteeProfile {
  id?: string;
  user_id?: string;
  created_at?: string;
  full_name: string | null;
  phone: string | null;
  avatar_url: string | null;
  email?: string | null;
  gotra?: string | null;
  date_of_birth?: string | null;
  gender?: string | null;
  city?: string | null;
  state?: string | null;
  pincode?: string | null;
  address?: string | null;
  rashi?: string | null;
  nakshatra?: string | null;
  family_members?: string | null;
  sankalp_wish?: string | null;
  whatsapp_opt_in?: boolean | null;
  // Priest / Acharya fields
  specialization?: string | null;
  experience_years?: string | null;
  languages?: string | null;
  bio?: string | null;
  is_available?: boolean | null;
  official_socials_followed?: OfficialSocialFollowState | null;
}

export interface UpsertDevoteeProfileInput {
  full_name: string;
  phone?: string | null;
  avatar_url?: string | null;
  email?: string | null;
  gotra?: string | null;
  date_of_birth?: string | null;
  gender?: string | null;
  city?: string | null;
  state?: string | null;
  pincode?: string | null;
  address?: string | null;
  rashi?: string | null;
  nakshatra?: string | null;
  family_members?: string | null;
  sankalp_wish?: string | null;
  whatsapp_opt_in?: boolean;
  specialization?: string | null;
  experience_years?: string | null;
  languages?: string | null;
  bio?: string | null;
  is_available?: boolean;
}

export const GENDER_OPTIONS = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "other", label: "Other" },
  { value: "prefer_not_to_say", label: "Prefer not to say" },
] as const;

export const COMMON_GOTRAS = [
  "Kashyap",
  "Bharadwaj",
  "Vashistha",
  "Shandilya",
  "Gautam",
  "Atri",
  "Bhrigu",
  "Kaushik",
  "Parashar",
  "Agastya",
  "Jamadagni",
  "Garg",
] as const;

export const PRIEST_SPECIALIZATIONS = [
  "Rudrabhishek & Laghu Rudra",
  "Mahamrityunjaya Jaap",
  "Shringar & Aarti",
  "Vivah & Sanskar",
  "Vastu & Griha Pravesh",
  "Navagraha & Shanti Puja",
] as const;

export const RASHI_OPTIONS = [
  "Mesh (Aries)",
  "Vrishabh (Taurus)",
  "Mithun (Gemini)",
  "Kark (Cancer)",
  "Singh (Leo)",
  "Kanya (Virgo)",
  "Tula (Libra)",
  "Vrishchik (Scorpio)",
  "Dhanu (Sagittarius)",
  "Makar (Capricorn)",
  "Kumbh (Aquarius)",
  "Meen (Pisces)",
] as const;

export const INDIAN_STATES = [
  "Uttar Pradesh",
  "Delhi NCR",
  "Rajasthan",
  "Madhya Pradesh",
  "Maharashtra",
  "Gujarat",
  "Haryana",
  "Uttarakhand",
  "Bihar",
  "Punjab",
  "West Bengal",
  "Karnataka",
  "Tamil Nadu",
  "Telangana",
  "Andhra Pradesh",
  "Kerala",
  "Odisha",
  "Jharkhand",
  "Chhattisgarh",
  "Assam",
  "Himachal Pradesh",
  "Jammu & Kashmir",
  "Goa",
  "Chandigarh",
  "Other / Outside India",
] as const;

const cleanString = (val: unknown): string | null => {
  if (typeof val !== "string") return null;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : null;
};

export function formatNameFromEmail(email?: string | null): string | null {
  if (!email || !email.includes("@")) return null;
  const local = email.split("@")[0];
  const cleaned = local
    .replace(/[0-9]+$/g, "")
    .replace(/[._-]+/g, " ")
    .trim();
  if (!cleaned) return null;
  return cleaned
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
}

/**
 * Extracts extended profile details stored either directly on DB row columns
 * or inside the guaranteed JSONB mirror (`official_socials_followed._details`).
 */
export function extractProfileRowDetails(rawRow: any): Partial<DevoteeProfile> {
  if (!rawRow || typeof rawRow !== "object") return {};
  const socials = (rawRow.official_socials_followed || {}) as Record<string, any>;
  const details = (socials._details || {}) as Record<string, any>;

  return {
    id: rawRow.id,
    user_id: rawRow.user_id,
    created_at: rawRow.created_at,
    full_name: cleanString(rawRow.full_name) ?? cleanString(details.full_name),
    phone: cleanString(rawRow.phone) ?? cleanString(details.phone),
    avatar_url: cleanString(rawRow.avatar_url) ?? cleanString(details.avatar_url),
    email: cleanString(rawRow.email) ?? cleanString(details.email),
    gotra: cleanString(rawRow.gotra) ?? cleanString(details.gotra),
    date_of_birth: cleanString(rawRow.date_of_birth) ?? cleanString(details.date_of_birth),
    gender: cleanString(rawRow.gender) ?? cleanString(details.gender),
    city: cleanString(rawRow.city) ?? cleanString(details.city),
    state: cleanString(rawRow.state) ?? cleanString(details.state),
    pincode: cleanString(rawRow.pincode) ?? cleanString(details.pincode),
    address: cleanString(rawRow.address) ?? cleanString(details.address),
    rashi: cleanString(rawRow.rashi) ?? cleanString(details.rashi),
    nakshatra: cleanString(rawRow.nakshatra) ?? cleanString(details.nakshatra),
    family_members: cleanString(rawRow.family_members) ?? cleanString(details.family_members),
    sankalp_wish: cleanString(rawRow.sankalp_wish) ?? cleanString(details.sankalp_wish),
    whatsapp_opt_in:
      typeof rawRow.whatsapp_opt_in === "boolean"
        ? rawRow.whatsapp_opt_in
        : typeof details.whatsapp_opt_in === "boolean"
          ? details.whatsapp_opt_in
          : true,
    specialization: cleanString(rawRow.specialization) ?? cleanString(details.specialization),
    experience_years: cleanString(rawRow.experience_years) ?? cleanString(details.experience_years),
    languages: cleanString(rawRow.languages) ?? cleanString(details.languages),
    bio: cleanString(rawRow.bio) ?? cleanString(details.bio),
    is_available:
      typeof rawRow.is_available === "boolean"
        ? rawRow.is_available
        : typeof details.is_available === "boolean"
          ? details.is_available
          : true,
    official_socials_followed: {
      ...(typeof socials.facebook === "boolean" ? { facebook: socials.facebook } : {}),
      ...(typeof socials.instagram === "boolean" ? { instagram: socials.instagram } : {}),
      ...(typeof socials.youtube === "boolean" ? { youtube: socials.youtube } : {}),
      ...(typeof socials.x === "boolean" ? { x: socials.x } : {}),
    },
  };
}

export function extractAuthProfileDefaults(user?: User | null): DevoteeProfile {
  const meta = (user?.user_metadata || {}) as Record<string, unknown>;
  const rawName = cleanString(meta.full_name) || cleanString(meta.name);
  const fullName =
    rawName && rawName !== user?.email
      ? rawName
      : formatNameFromEmail(user?.email) || rawName || null;

  const avatarUrl = cleanString(meta.avatar_url) || cleanString(meta.picture) || null;
  const phone = cleanString(meta.phone) || cleanString(user?.phone) || null;

  return {
    full_name: fullName,
    phone,
    avatar_url: avatarUrl,
    email: cleanString(user?.email),
    gotra: cleanString(meta.gotra),
    date_of_birth: cleanString(meta.date_of_birth),
    gender: cleanString(meta.gender),
    city: cleanString(meta.city),
    state: cleanString(meta.state),
    pincode: cleanString(meta.pincode),
    address: cleanString(meta.address),
    rashi: cleanString(meta.rashi),
    whatsapp_opt_in: typeof meta.whatsapp_opt_in === "boolean" ? meta.whatsapp_opt_in : true,
    specialization: cleanString(meta.specialization),
    experience_years: cleanString(meta.experience_years),
    languages: cleanString(meta.languages),
    bio: cleanString(meta.bio),
    is_available: typeof meta.is_available === "boolean" ? meta.is_available : true,
    official_socials_followed:
      (meta.official_socials_followed as OfficialSocialFollowState | undefined) || null,
  };
}

export function mergeProfileWithAuthDefaults(
  profile: Partial<DevoteeProfile> | null | undefined,
  user?: User | null
): DevoteeProfile {
  const extracted = extractProfileRowDetails(profile);
  const authDefaults = extractAuthProfileDefaults(user);
  const profileName = cleanString(extracted.full_name);
  const effectiveName =
    profileName && profileName !== user?.email ? profileName : authDefaults.full_name;

  const extractedSocials = extracted.official_socials_followed || {};
  const authSocials = authDefaults.official_socials_followed || {};
  const combinedSocials: OfficialSocialFollowState = {
    ...(authSocials.facebook || extractedSocials.facebook ? { facebook: true } : {}),
    ...(authSocials.instagram || extractedSocials.instagram ? { instagram: true } : {}),
    ...(authSocials.youtube || extractedSocials.youtube ? { youtube: true } : {}),
    ...(authSocials.x || extractedSocials.x ? { x: true } : {}),
  };

  return {
    id: extracted.id,
    user_id: extracted.user_id || user?.id,
    created_at: extracted.created_at,
    full_name: effectiveName,
    phone: cleanString(extracted.phone) || authDefaults.phone,
    avatar_url: cleanString(extracted.avatar_url) || authDefaults.avatar_url,
    email: cleanString(extracted.email) || authDefaults.email,
    gotra: cleanString(extracted.gotra) || authDefaults.gotra,
    date_of_birth: cleanString(extracted.date_of_birth) || authDefaults.date_of_birth,
    gender: cleanString(extracted.gender) || authDefaults.gender,
    city: cleanString(extracted.city) || authDefaults.city,
    state: cleanString(extracted.state) || authDefaults.state,
    pincode: cleanString(extracted.pincode) || authDefaults.pincode,
    address: cleanString(extracted.address) || authDefaults.address,
    rashi: cleanString(extracted.rashi) || authDefaults.rashi,
    nakshatra: cleanString(extracted.nakshatra) || authDefaults.nakshatra,
    family_members: cleanString(extracted.family_members) || authDefaults.family_members,
    sankalp_wish: cleanString(extracted.sankalp_wish) || authDefaults.sankalp_wish,
    whatsapp_opt_in:
      typeof extracted.whatsapp_opt_in === "boolean"
        ? extracted.whatsapp_opt_in
        : authDefaults.whatsapp_opt_in ?? true,
    specialization: cleanString(extracted.specialization) || authDefaults.specialization,
    experience_years: cleanString(extracted.experience_years) || authDefaults.experience_years,
    languages: cleanString(extracted.languages) || authDefaults.languages,
    bio: cleanString(extracted.bio) || authDefaults.bio,
    is_available:
      typeof extracted.is_available === "boolean"
        ? extracted.is_available
        : authDefaults.is_available ?? true,
    official_socials_followed:
      Object.keys(combinedSocials).length > 0 ? combinedSocials : null,
  };
}

const isMissingColumnError = (err: any) => {
  const msg = String(err?.message || "").toLowerCase();
  const code = String(err?.code || "");
  return (
    code === "42703" ||
    code === "PGRST204" ||
    (msg.includes("column") &&
      (msg.includes("does not exist") || msg.includes("schema cache") || msg.includes("could not find")))
  );
};

const isAvatarTriggerError = (err: any) => {
  const msg = String(err?.message || "").toLowerCase();
  return msg.includes("avatar url") && msg.includes("approved storage");
};

// Track discovered profiles schema capability in memory per session so we avoid noisy repeat 400s
let profilesSchemaMode: "unknown" | "full" | "json" | "base" = "unknown";

export function __resetProfilesSchemaModeForTests() {
  profilesSchemaMode = "unknown";
}

export async function upsertDevoteeProfile(
  userId: string,
  input: UpsertDevoteeProfileInput,
  oldProfile?: Partial<DevoteeProfile> | null
): Promise<DevoteeProfile> {
  const normalizedName = input.full_name.trim();
  const normalizedPhone = cleanString(input.phone);
  const normalizedAvatar = cleanString(input.avatar_url);
  const normalizedEmail = cleanString(input.email);
  const normalizedGotra = cleanString(input.gotra);
  const normalizedDob = cleanString(input.date_of_birth);
  const normalizedGender = cleanString(input.gender);
  const normalizedCity = cleanString(input.city);
  const normalizedState = cleanString(input.state);
  const normalizedPincode = cleanString(input.pincode);
  const normalizedAddress = cleanString(input.address);
  const normalizedRashi = cleanString(input.rashi);
  const normalizedNakshatra = cleanString(input.nakshatra);
  const normalizedFamilyMembers = cleanString(input.family_members);
  const normalizedSankalpWish = cleanString(input.sankalp_wish);
  const whatsappOptIn = input.whatsapp_opt_in !== false;
  const normalizedSpec = cleanString(input.specialization);
  const normalizedExp = cleanString(input.experience_years);
  const normalizedLang = cleanString(input.languages);
  const normalizedBio = cleanString(input.bio);
  const isAvailable = input.is_available !== false;
  const nowIso = new Date().toISOString();

  const detailsSnapshot: Record<string, unknown> = {
    email: normalizedEmail,
    avatar_url: normalizedAvatar,
    gotra: normalizedGotra,
    date_of_birth: normalizedDob,
    gender: normalizedGender,
    city: normalizedCity,
    state: normalizedState,
    pincode: normalizedPincode,
    address: normalizedAddress,
    rashi: normalizedRashi,
    nakshatra: normalizedNakshatra,
    family_members: normalizedFamilyMembers,
    sankalp_wish: normalizedSankalpWish,
    whatsapp_opt_in: whatsappOptIn,
    specialization: normalizedSpec,
    experience_years: normalizedExp,
    languages: normalizedLang,
    bio: normalizedBio,
    is_available: isAvailable,
  };

  // Read existing official_socials_followed from DB using select("*") so missing column never causes a 400
  let existingSocialJson: Record<string, any> = {};
  if (profilesSchemaMode !== "base" && typeof supabase?.from === "function") {
    try {
      const existingQuery = supabase
        .from("profiles")
        .select("*")
        .eq("user_id", userId);
      if (existingQuery && typeof (existingQuery as any).maybeSingle === "function") {
        const res = await (existingQuery as any).maybeSingle();
        if (res?.data?.official_socials_followed && typeof res.data.official_socials_followed === "object") {
          existingSocialJson = { ...res.data.official_socials_followed };
        }
      }
    } catch {
      // Ignore if test mock omits select chain
    }
  }

  const oldSocials = (oldProfile?.official_socials_followed || {}) as Record<string, any>;
  const mergedSocialJson: Record<string, any> = {
    ...(oldSocials.facebook || existingSocialJson.facebook ? { facebook: true } : {}),
    ...(oldSocials.instagram || existingSocialJson.instagram ? { instagram: true } : {}),
    ...(oldSocials.youtube || existingSocialJson.youtube ? { youtube: true } : {}),
    ...(oldSocials.x || existingSocialJson.x ? { x: true } : {}),
    _details: detailsSnapshot,
  };

  if (typeof supabase?.auth?.updateUser === "function") {
    try {
      await supabase.auth.updateUser({
        data: {
          full_name: normalizedName,
          phone: normalizedPhone,
          ...detailsSnapshot,
        },
      });
    } catch (metaErr) {
      console.warn("Could not mirror profile to user_metadata:", metaErr);
    }
  }

  const fullRowPayload: Record<string, unknown> = {
    user_id: userId,
    full_name: normalizedName,
    phone: normalizedPhone,
    avatar_url: normalizedAvatar,
    email: normalizedEmail,
    gotra: normalizedGotra,
    date_of_birth: normalizedDob,
    gender: normalizedGender,
    city: normalizedCity,
    state: normalizedState,
    pincode: normalizedPincode,
    address: normalizedAddress,
    rashi: normalizedRashi,
    nakshatra: normalizedNakshatra,
    family_members: normalizedFamilyMembers,
    sankalp_wish: normalizedSankalpWish,
    whatsapp_opt_in: whatsappOptIn,
    specialization: normalizedSpec,
    experience_years: normalizedExp,
    languages: normalizedLang,
    bio: normalizedBio,
    is_available: isAvailable,
    official_socials_followed: mergedSocialJson,
    updated_at: nowIso,
  };

  const jsonBackedCorePayload = (includeAvatar: boolean): Record<string, unknown> => ({
    user_id: userId,
    full_name: normalizedName,
    phone: normalizedPhone,
    avatar_url: includeAvatar ? normalizedAvatar : null,
    official_socials_followed: mergedSocialJson,
    updated_at: nowIso,
  });

  const minimalBasePayload = (includeAvatar: boolean): Record<string, unknown> => ({
    user_id: userId,
    full_name: normalizedName,
    phone: normalizedPhone,
    avatar_url: includeAvatar ? normalizedAvatar : null,
    updated_at: nowIso,
  });

  const runUpsert = async (payload: Record<string, unknown>) => {
    const query = supabase
      .from("profiles")
      .upsert(payload as any, { onConflict: "user_id" })
      .select("*");
    if (typeof (query as any).maybeSingle === "function") {
      return await (query as any).maybeSingle();
    }
    return await (query as any).single();
  };

  let data: any = null;
  let error: any = null;

  if (profilesSchemaMode === "unknown" || profilesSchemaMode === "full") {
    ({ data, error } = await runUpsert(fullRowPayload));
    if (!error) profilesSchemaMode = "full";
  }

  if (
    profilesSchemaMode === "json" ||
    (error && isMissingColumnError(error) && !String(error?.message || "").includes("official_socials_followed"))
  ) {
    profilesSchemaMode = "json";
    ({ data, error } = await runUpsert(jsonBackedCorePayload(true)));
  }

  if (profilesSchemaMode === "base" || (error && isMissingColumnError(error))) {
    profilesSchemaMode = "base";
    ({ data, error } = await runUpsert(minimalBasePayload(true)));
  }

  if (error && isAvatarTriggerError(error)) {
    if (profilesSchemaMode === "full") {
      ({ data, error } = await runUpsert({ ...fullRowPayload, avatar_url: null }));
    } else if (profilesSchemaMode === "json") {
      ({ data, error } = await runUpsert(jsonBackedCorePayload(false)));
    } else {
      ({ data, error } = await runUpsert(minimalBasePayload(false)));
    }
  }

  if (error) {
    throw error;
  }

  if (typeof supabase?.rpc === "function") {
    try {
      await supabase.rpc("log_audit_event", {
        _action: "profile_updated",
        _module_name: "profile",
        _details: {
          user_id: userId,
          changes: {
            full_name: { old: oldProfile?.full_name ?? null, new: normalizedName },
            phone: { old: oldProfile?.phone ?? null, new: normalizedPhone },
            gotra: normalizedGotra,
            city: normalizedCity,
            avatar_changed: (oldProfile?.avatar_url ?? null) !== normalizedAvatar,
          },
        },
      });
    } catch (auditErr) {
      console.warn("Audit logging failed:", auditErr);
    }
  }

  return {
    ...(data || {}),
    full_name: normalizedName,
    phone: normalizedPhone,
    avatar_url: normalizedAvatar,
    email: normalizedEmail,
    gotra: normalizedGotra,
    date_of_birth: normalizedDob,
    gender: normalizedGender,
    city: normalizedCity,
    state: normalizedState,
    pincode: normalizedPincode,
    address: normalizedAddress,
    rashi: normalizedRashi,
    nakshatra: normalizedNakshatra,
    family_members: normalizedFamilyMembers,
    sankalp_wish: normalizedSankalpWish,
    whatsapp_opt_in: whatsappOptIn,
    specialization: normalizedSpec,
    experience_years: normalizedExp,
    languages: normalizedLang,
    bio: normalizedBio,
    is_available: isAvailable,
    official_socials_followed: {
      ...(mergedSocialJson.facebook ? { facebook: true } : {}),
      ...(mergedSocialJson.instagram ? { instagram: true } : {}),
      ...(mergedSocialJson.youtube ? { youtube: true } : {}),
      ...(mergedSocialJson.x ? { x: true } : {}),
    },
  };
}

export async function syncProfileFromAuthUser(user: User): Promise<void> {
  try {
    const defaults = extractAuthProfileDefaults(user);
    const { data: existing, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle();

    if (error) return;

    const existingName = cleanString(existing?.full_name);
    const needsCreate = !existing;
    const needsNameFill = !existingName || existingName === user.email;
    const needsAvatarFill = !cleanString(existing?.avatar_url) && Boolean(defaults.avatar_url);
    const needsPhoneFill = !cleanString(existing?.phone) && Boolean(defaults.phone);

    if (!needsCreate && !needsNameFill && !needsAvatarFill && !needsPhoneFill) {
      return;
    }

    const existingSocial =
      (existing as any)?.official_socials_followed &&
      typeof (existing as any).official_socials_followed === "object"
        ? { ...(existing as any).official_socials_followed }
        : {};
    const existingDetails = (existingSocial._details || {}) as Record<string, any>;

    const basePayload: Record<string, unknown> = {
      user_id: user.id,
      full_name: needsNameFill ? defaults.full_name : existingName,
      phone: cleanString(existing?.phone) || defaults.phone,
      avatar_url: cleanString(existing?.avatar_url) || defaults.avatar_url,
      updated_at: new Date().toISOString(),
    };

    const payload: Record<string, unknown> =
      profilesSchemaMode === "base"
        ? basePayload
        : {
            ...basePayload,
            official_socials_followed: {
              ...existingSocial,
              _details: {
                ...existingDetails,
                email: existingDetails.email || user.email || null,
                ...(defaults.avatar_url ? { avatar_url: existingDetails.avatar_url || defaults.avatar_url } : {}),
              },
            },
          };

    let res = await supabase
      .from("profiles")
      .upsert(payload as any, { onConflict: "user_id" });

    if (res.error && isMissingColumnError(res.error)) {
      profilesSchemaMode = "base";
      res = await supabase
        .from("profiles")
        .upsert(basePayload as any, { onConflict: "user_id" });
    }

    if (res.error && isAvatarTriggerError(res.error)) {
      await supabase
        .from("profiles")
        .upsert({ ...basePayload, avatar_url: null } as any, { onConflict: "user_id" });
    }
  } catch {
    // Non-blocking sync
  }
}
