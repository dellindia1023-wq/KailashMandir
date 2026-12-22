import { supabase } from "@/integrations/supabase/client";
import { isMissingRelationError } from "@/lib/coupons";
import { readSwrCache, writeSwrCache } from "@/lib/sanctumDefaults";
import {
  isOptionalEndpointMissing,
  markOptionalEndpointMissingIf404,
} from "@/lib/supabaseTableAvailability";

export interface ContactDeskCard {
  title: string;
  desc: string;
  icon: "Flame" | "Navigation" | "Heart" | "Phone" | "Calendar";
  actionLabel: string;
  actionUrl: string;
}

export interface ContactFaqItem {
  q: string;
  a: string;
}

export interface ContactPageSettings {
  id?: string;
  hero_title: string;
  hero_highlight: string;
  hero_subtitle: string;
  hero_mantra: string;
  hero_badge: string;
  section_badge: string;
  section_title: string;
  section_highlight: string;
  section_subtitle: string;
  temple_name: string;
  address_lines: string[];
  phone_numbers: string[];
  email_addresses: string[];
  whatsapp_number: string;
  timings_lines: string[];
  maps_directions_url: string;
  maps_embed_url: string;
  sacred_quote: string;
  desk_cards: ContactDeskCard[];
  faqs: ContactFaqItem[];
  cta_mantra: string;
  cta_title: string;
  cta_subtitle: string;
  cta_button_text: string;
  cta_button_link: string;
}

export interface ContactMessageRecord {
  id: string;
  name: string;
  phone?: string | null;
  email: string;
  inquiry_type: string;
  subject?: string | null;
  message: string;
  status: "new" | "replied" | "resolved";
  admin_notes?: string | null;
  created_at: string;
  storage_source?: "contact_messages" | "campaigns";
}

export const DEFAULT_CONTACT_SETTINGS: ContactPageSettings = {
  hero_title: "Contact",
  hero_highlight: "Temple Trust",
  hero_subtitle:
    "Connect with Shri Kailash Mahadev Mandir, Sikandra, Agra for Darshan, Rudrabhishek Seva, Temple Tours & Pilgrim Assistance.",
  hero_mantra: "तीर्थ दर्शन एवं संपर्क",
  hero_badge: "यमुना तट, सिकंदरा आगरा · Sikandra Agra",
  section_badge: "Mandir Sampark Kendra",
  section_title: "Connect With",
  section_highlight: "Kailash Mahadev Mandir",
  section_subtitle:
    "Plan your sacred pilgrimage to the historic Twin Shivlings established by Maharishi Parashuram along the holy Yamuna River.",
  temple_name: "Shri Kailash Mahadev Mandir, Agra",
  address_lines: [
    "Shri Kailash Mahadev Mandir Trust",
    "Near Kailash Gate, Sikandra, Yamuna Bank",
    "Agra, Uttar Pradesh - 282007",
  ],
  phone_numbers: ["+91 88596-92841", "+91 88596-92841 (WhatsApp)"],
  email_addresses: ["kailashmahadevagra@gmail.com"],
  whatsapp_number: "918859692841",
  timings_lines: [
    "Morning Darshan: 4:00 AM – 12:30 PM",
    "Evening Darshan: 4:00 PM – 10:00 PM",
    "Mangla Aarti: 5:30 AM · Sandhya Aarti: 6:30 PM",
  ],
  maps_directions_url:
    "https://www.google.com/maps/search/?api=1&query=Kailash+Mahadev+Temple+Sikandra+Agra",
  maps_embed_url:
    "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3556.4!2d77.9356!3d27.2381!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3955eee8c3e8c3e8%3A0x0!2zMjfCsDE0JzE4LjkiTiA3N8KwNTYnMTAuMiJF!5e0!3m2!1sen!2sin!4v1713600000000!5m2!1sen!2sin",
  sacred_quote:
    "ॐ नमः शिवाय · जहाँ महादेव के युगल स्वरूप का वास है, वहाँ हर भक्त की प्रार्थना स्वीकार होती है।",
  desk_cards: [
    {
      title: "Puja & Rudrabhishek Desk",
      desc: "Get Sankalp guidance, muhurat availability & Pandit Ji coordination.",
      icon: "Flame",
      actionLabel: "Book Puja",
      actionUrl: "/pujas",
    },
    {
      title: "Yatra & Darshan Guidance",
      desc: "Sikandra NH-19 routes, Agra Cantt distance & parking / footwear care.",
      icon: "Navigation",
      actionLabel: "View Timings",
      actionUrl: "/darshan-timings",
    },
    {
      title: "Seva & Donation Office",
      desc: "Support Annadaan, Gau Seva & receive your Digital Seva Acknowledgment.",
      icon: "Heart",
      actionLabel: "Offer Seva",
      actionUrl: "/donate",
    },
  ],
  faqs: [
    {
      q: "Where is Shri Kailash Mahadev Temple located in Agra?",
      a: "The temple is located in Kailash Village near Sikandra (off NH-19) on the serene banks of the Yamuna River, approximately 3.5 km from Akbar's Tomb and 11 km from Agra Cantt.",
    },
    {
      q: "What are the daily darshan and aarti timings?",
      a: "The temple opens early for Mangla Aarti (4:00 AM–5:30 AM), remains open till 12:30 PM, and reopens 4:00 PM to 10:00 PM with grand Sandhya Aarti in the evening.",
    },
    {
      q: "How can I book Rudrabhishek or special puja online?",
      a: "Visit our Pujas page to choose a sacred ritual, Gotra & time slot, or contact the temple office via phone or WhatsApp.",
    },
    {
      q: "Is parking and footwear storage available at the temple?",
      a: "Yes, courtyard car/two-wheeler parking and complimentary Juta Ghar (footwear stand) are available right at the gate.",
    },
    {
      q: "How do I receive temple updates and notice alerts on email?",
      a: "Enter your email in the Temple Updates subscribe box in our footer or on the Notice Board to receive instant confirmation and notices.",
    },
  ],
  cta_mantra: "ॐ नमः शिवाय",
  cta_title: "Plan Your Sacred Yatra Today",
  cta_subtitle:
    "Check our live darshan timings, perform 14-step online abhishek, or reserve a Vedic puja slot with our temple priests.",
  cta_button_text: "View Darshan Timings",
  cta_button_link: "/darshan-timings",
};

const CONTACT_SWR_KEY = "kailash_contact_settings_swr";
const CONTACT_CAMPAIGN_SLUG = "contact-page-cms-settings";
const supabaseAny = supabase as any;

function normalizeStringArray(value: unknown, fallback: string[]): string[] {
  if (!Array.isArray(value)) return fallback;
  const cleaned = value.map((v) => String(v || "").trim()).filter(Boolean);
  return cleaned.length > 0 ? cleaned : fallback;
}

function normalizeContactSettings(raw: any): ContactPageSettings {
  if (!raw || typeof raw !== "object") return DEFAULT_CONTACT_SETTINGS;
  return {
    id: raw.id,
    hero_title: String(raw.hero_title || DEFAULT_CONTACT_SETTINGS.hero_title),
    hero_highlight: String(raw.hero_highlight || DEFAULT_CONTACT_SETTINGS.hero_highlight),
    hero_subtitle: String(raw.hero_subtitle || DEFAULT_CONTACT_SETTINGS.hero_subtitle),
    hero_mantra: String(raw.hero_mantra || DEFAULT_CONTACT_SETTINGS.hero_mantra),
    hero_badge: String(raw.hero_badge || DEFAULT_CONTACT_SETTINGS.hero_badge),
    section_badge: String(raw.section_badge || DEFAULT_CONTACT_SETTINGS.section_badge),
    section_title: String(raw.section_title || DEFAULT_CONTACT_SETTINGS.section_title),
    section_highlight: String(raw.section_highlight || DEFAULT_CONTACT_SETTINGS.section_highlight),
    section_subtitle: String(raw.section_subtitle || DEFAULT_CONTACT_SETTINGS.section_subtitle),
    temple_name: String(raw.temple_name || DEFAULT_CONTACT_SETTINGS.temple_name),
    address_lines: normalizeStringArray(raw.address_lines, DEFAULT_CONTACT_SETTINGS.address_lines),
    phone_numbers: normalizeStringArray(raw.phone_numbers, DEFAULT_CONTACT_SETTINGS.phone_numbers),
    email_addresses: normalizeStringArray(raw.email_addresses, DEFAULT_CONTACT_SETTINGS.email_addresses),
    whatsapp_number: String(raw.whatsapp_number || DEFAULT_CONTACT_SETTINGS.whatsapp_number),
    timings_lines: normalizeStringArray(raw.timings_lines, DEFAULT_CONTACT_SETTINGS.timings_lines),
    maps_directions_url: String(
      raw.maps_directions_url || DEFAULT_CONTACT_SETTINGS.maps_directions_url
    ),
    maps_embed_url: String(raw.maps_embed_url || DEFAULT_CONTACT_SETTINGS.maps_embed_url),
    sacred_quote: String(raw.sacred_quote || DEFAULT_CONTACT_SETTINGS.sacred_quote),
    desk_cards:
      Array.isArray(raw.desk_cards) && raw.desk_cards.length > 0
        ? raw.desk_cards
        : DEFAULT_CONTACT_SETTINGS.desk_cards,
    faqs:
      Array.isArray(raw.faqs) && raw.faqs.length > 0
        ? raw.faqs.filter((f: any) => f && (f.q || f.a))
        : DEFAULT_CONTACT_SETTINGS.faqs,
    cta_mantra: String(raw.cta_mantra || DEFAULT_CONTACT_SETTINGS.cta_mantra),
    cta_title: String(raw.cta_title || DEFAULT_CONTACT_SETTINGS.cta_title),
    cta_subtitle: String(raw.cta_subtitle || DEFAULT_CONTACT_SETTINGS.cta_subtitle),
    cta_button_text: String(raw.cta_button_text || DEFAULT_CONTACT_SETTINGS.cta_button_text),
    cta_button_link: String(raw.cta_button_link || DEFAULT_CONTACT_SETTINGS.cta_button_link),
  };
}

export async function fetchContactPageSettings(): Promise<ContactPageSettings> {
  const cached = readSwrCache<ContactPageSettings>(CONTACT_SWR_KEY);

  try {
    if (!isOptionalEndpointMissing("table:contact_page_settings")) {
      const { data, error } = await supabaseAny
        .from("contact_page_settings")
        .select("*")
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (!error && data) {
        const norm = normalizeContactSettings(data);
        writeSwrCache(CONTACT_SWR_KEY, norm);
        return norm;
      }
      if (error) markOptionalEndpointMissingIf404("table:contact_page_settings", error);
    }
  } catch {
    // Fallback below
  }

  try {
    const { data: camp } = await supabase
      .from("campaigns")
      .select("content")
      .eq("slug", CONTACT_CAMPAIGN_SLUG)
      .maybeSingle();
    if ((camp as any)?.content?.data) {
      const norm = normalizeContactSettings((camp as any).content.data);
      writeSwrCache(CONTACT_SWR_KEY, norm);
      return norm;
    }
  } catch {
    // ignore
  }

  return cached || DEFAULT_CONTACT_SETTINGS;
}

export async function saveContactPageSettings(
  input: ContactPageSettings,
  userId?: string | null
): Promise<ContactPageSettings> {
  const { id, ...fields } = normalizeContactSettings(input);
  const rowPayload = {
    ...fields,
    updated_by: userId || null,
    updated_at: new Date().toISOString(),
  };

  let savedRow: any = null;
  let primaryErr: any = null;

  if (!isOptionalEndpointMissing("table:contact_page_settings")) {
    const res =
      id && !String(id).startsWith("cms-")
        ? await supabaseAny
            .from("contact_page_settings")
            .update(rowPayload)
            .eq("id", id)
            .select()
            .single()
        : await supabaseAny
            .from("contact_page_settings")
            .insert(rowPayload)
            .select()
            .single();

    if (!res.error && res.data) {
      savedRow = res.data;
    } else {
      primaryErr = res.error;
      markOptionalEndpointMissingIf404("table:contact_page_settings", res.error);
    }
  }

  const finalSettings = normalizeContactSettings(savedRow || { ...fields, id: id || "cms-contact" });

  // Mirror into campaigns CMS backup
  try {
    const { data: existing } = await supabase
      .from("campaigns")
      .select("id")
      .eq("slug", CONTACT_CAMPAIGN_SLUG)
      .maybeSingle();

    const campPayload = {
      name: "Contact Page CMS Settings",
      slug: CONTACT_CAMPAIGN_SLUG,
      type: "contact_cms_config",
      status: "paused",
      priority: 1,
      is_active: false,
      locations: [],
      targeting_rules: { internal_contact_cms: true },
      content: { data: finalSettings },
      ctas: [],
      updated_by: userId || null,
      updated_at: new Date().toISOString(),
    };

    if ((existing as any)?.id) {
      await supabase.from("campaigns").update(campPayload as any).eq("id", (existing as any).id);
    } else {
      await supabase.from("campaigns").insert({ ...campPayload, created_by: userId || null } as any);
    }
  } catch {
    if (!savedRow && primaryErr && !isMissingRelationError(primaryErr)) {
      throw primaryErr;
    }
  }

  writeSwrCache(CONTACT_SWR_KEY, finalSettings);
  return finalSettings;
}

export async function submitContactInquiry(input: {
  name: string;
  phone?: string;
  email: string;
  inquiryType: string;
  subject?: string;
  message: string;
}): Promise<{ id?: string; emailSent: boolean }> {
  const cleanName = input.name.trim();
  const cleanEmail = input.email.trim().toLowerCase();
  const cleanMessage = input.message.trim();
  const cleanPhone = input.phone?.trim() || null;
  const cleanSubject = input.subject?.trim() || null;
  const inquiryType = input.inquiryType || "General Darshan";

  let savedId: string | undefined;

  const { data, error } = await supabaseAny
    .from("contact_messages")
    .insert({
      name: cleanName,
      phone: cleanPhone,
      email: cleanEmail,
      inquiry_type: inquiryType,
      subject: cleanSubject,
      message: cleanMessage,
      status: "new",
    })
    .select("id")
    .single();

  if (!error && data?.id) {
    savedId = data.id;
  } else if (!error || !isMissingRelationError(error)) {
    if (error) {
      // Fall through to campaigns fallback if contact_messages table missing or anon blocked
      markOptionalEndpointMissingIf404("table:contact_messages", error);
    }
  }

  if (!savedId) {
    const slug = `contact-msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const { data: campIns } = await supabase
      .from("campaigns")
      .insert({
        name: `${cleanName} (${inquiryType})`,
        slug,
        type: "contact_inquiry_msg",
        status: "running",
        priority: 999,
        is_active: true,
        locations: [],
        targeting_rules: { internal_contact_msg: true },
        content: {
          name: cleanName,
          phone: cleanPhone,
          email: cleanEmail,
          inquiry_type: inquiryType,
          subject: cleanSubject,
          message: cleanMessage,
          status: "new",
        },
        ctas: [],
      } as any)
      .select("id")
      .single();
    savedId = (campIns as any)?.id;
  }

  let emailSent = false;
  try {
    const { data: fnData, error: fnErr } = await supabase.functions.invoke("send-newsletter-email", {
      body: {
        action: "contact_confirmation",
        email: cleanEmail,
        name: cleanName,
        inquiryType,
        subject: cleanSubject,
        message: cleanMessage,
      },
    });
    if (!fnErr && (fnData?.sent || fnData?.ok)) {
      emailSent = true;
    }
  } catch {
    // non-blocking
  }

  return { id: savedId, emailSent };
}

export async function fetchContactMessagesAdmin(): Promise<ContactMessageRecord[]> {
  if (!isOptionalEndpointMissing("table:contact_messages")) {
    const { data, error } = await supabaseAny
      .from("contact_messages")
      .select("*")
      .order("created_at", { ascending: false });
    if (!error && Array.isArray(data)) {
      return data.map((r: any) => ({ ...r, storage_source: "contact_messages" as const }));
    }
    if (error && !isMissingRelationError(error)) {
      throw error;
    }
  }

  const { data: campRows } = await supabase
    .from("campaigns")
    .select("*")
    .eq("type", "contact_inquiry_msg")
    .order("created_at", { ascending: false });

  return ((campRows || []) as any[]).map((r) => ({
    id: r.id,
    name: String(r.content?.name || r.name || "Devotee"),
    phone: r.content?.phone ?? null,
    email: String(r.content?.email || ""),
    inquiry_type: String(r.content?.inquiry_type || "General Darshan"),
    subject: r.content?.subject ?? null,
    message: String(r.content?.message || ""),
    status: (r.content?.status || "new") as "new" | "replied" | "resolved",
    admin_notes: r.content?.admin_notes ?? null,
    created_at: r.created_at,
    storage_source: "campaigns" as const,
  }));
}

export async function updateContactMessageStatus(
  msg: ContactMessageRecord,
  status: "new" | "replied" | "resolved",
  adminNotes?: string
): Promise<void> {
  if (msg.storage_source === "contact_messages") {
    const { error } = await supabaseAny
      .from("contact_messages")
      .update({
        status,
        admin_notes: adminNotes ?? msg.admin_notes ?? null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", msg.id);
    if (error) throw error;
    return;
  }

  const { data: camp } = await supabase
    .from("campaigns")
    .select("content")
    .eq("id", msg.id)
    .single();
  const nextContent = {
    ...((camp as any)?.content || {}),
    status,
    admin_notes: adminNotes ?? msg.admin_notes ?? null,
  };
  const { error } = await supabase
    .from("campaigns")
    .update({ content: nextContent, updated_at: new Date().toISOString() } as any)
    .eq("id", msg.id);
  if (error) throw error;
}
