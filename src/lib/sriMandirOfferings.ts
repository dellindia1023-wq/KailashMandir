import { supabase } from "@/integrations/supabase/client";
import { readSwrCache, writeSwrCache } from "@/lib/sanctumDefaults";
import { isMissingRelationError } from "@/lib/coupons";
import {
  isOptionalEndpointMissing,
  markOptionalEndpointMissingIf404,
} from "@/lib/supabaseTableAvailability";

export type SriMandirTabKey =
  | "phool"
  | "vadya"
  | "sajawat"
  | "thali"
  | "dhoop_deep"
  | "samagri_bhog";

export interface SriMandirTabMeta {
  key: SriMandirTabKey;
  labelHi: string;
  labelEn: string;
  headerPromptHi: string;
}

export const SRI_MANDIR_TABS: SriMandirTabMeta[] = [
  { key: "phool", labelHi: "फूल", labelEn: "Flowers", headerPromptHi: "को फूल चढ़ाएं" },
  { key: "vadya", labelHi: "वाद्य यंत्र", labelEn: "Instruments", headerPromptHi: "की पूजा के लिए वाद्य यंत्र" },
  { key: "sajawat", labelHi: "सजावट", labelEn: "Garlands", headerPromptHi: "को फूलों की माला चढ़ाएं" },
  { key: "thali", labelHi: "थाली", labelEn: "Thali", headerPromptHi: "आरती के लिए थाली चुनें" },
  { key: "dhoop_deep", labelHi: "धूप-दीप", labelEn: "Dhoop-Deep", headerPromptHi: "को अर्पित करें धूप, दीप या अगरबत्ती" },
  { key: "samagri_bhog", labelHi: "पूजा सामग्री", labelEn: "Samagri & Bhog", headerPromptHi: "को पूजा की सामग्री एवं भोग अर्पित करें" },
];

export interface SriMandirOfferingItem {
  id: string;
  item_key: string;
  tab_key: SriMandirTabKey;
  title_hi: string;
  title_en: string;
  mudra_cost: number;
  mudra_reward: number;
  is_free_default: boolean;
  deity_scope: string; // 'all' | 'mahadev' | slug
  effect_key: string;
  color_hex?: string;
  asset_url?: string | null;
  audio_url?: string | null;
  sort_order: number;
  is_active: boolean;
}

export const DEFAULT_SRI_MANDIR_OFFERINGS: SriMandirOfferingItem[] = [
  // 1. फूल (Flowers — Bilvapatra first for Baba Mahadev, all real isolated flower cutouts!)
  { id: "def-phool-bilva", item_key: "phool_bilvapatra", tab_key: "phool", title_hi: "बिल्वपत्र", title_en: "Bilvapatra", mudra_cost: 0, mudra_reward: 2, is_free_default: true, deity_scope: "mahadev", effect_key: "bilvapatra", color_hex: "#16a34a", asset_url: "/assets/puja/bilvapatra.png", sort_order: 1, is_active: true },
  { id: "def-phool-genda", item_key: "phool_genda", tab_key: "phool", title_hi: "गेंदा", title_en: "Marigold", mudra_cost: 0, mudra_reward: 2, is_free_default: true, deity_scope: "all", effect_key: "flower_marigold", color_hex: "#f97316", asset_url: "/assets/puja/marigold-flower.png", sort_order: 2, is_active: true },
  { id: "def-phool-gulab", item_key: "phool_gulab", tab_key: "phool", title_hi: "गुलाब", title_en: "Red Rose", mudra_cost: 4, mudra_reward: 3, is_free_default: false, deity_scope: "all", effect_key: "flower_rose", color_hex: "#e11d48", asset_url: "/assets/puja/rose-flower.png", sort_order: 3, is_active: true },
  { id: "def-phool-kamal", item_key: "phool_kamal", tab_key: "phool", title_hi: "कमल", title_en: "Lotus", mudra_cost: 6, mudra_reward: 4, is_free_default: false, deity_scope: "all", effect_key: "flower_kamal", color_hex: "#f472b6", asset_url: "/assets/puja/lotus-flower.png", sort_order: 4, is_active: true },
  { id: "def-phool-malti", item_key: "phool_malti", tab_key: "phool", title_hi: "मालती", title_en: "Malti", mudra_cost: 6, mudra_reward: 4, is_free_default: false, deity_scope: "all", effect_key: "flower_malti", color_hex: "#db2777", asset_url: "/assets/puja/malti-flower.png", sort_order: 5, is_active: true },
  { id: "def-phool-vaijayanti", item_key: "phool_vaijayanti", tab_key: "phool", title_hi: "वैजयंती", title_en: "Vaijayanti", mudra_cost: 8, mudra_reward: 5, is_free_default: false, deity_scope: "all", effect_key: "flower_vaijayanti", color_hex: "#ea580c", asset_url: "/assets/puja/vaijayanti-flower.png", sort_order: 6, is_active: true },
  { id: "def-phool-chameli", item_key: "phool_chameli", tab_key: "phool", title_hi: "चमेली", title_en: "Chameli", mudra_cost: 8, mudra_reward: 5, is_free_default: false, deity_scope: "all", effect_key: "flower_chameli", color_hex: "#fefce8", asset_url: "/assets/puja/chameli-flower.png", sort_order: 7, is_active: true },
  { id: "def-phool-gudhal", item_key: "phool_gudhal", tab_key: "phool", title_hi: "गुड़हल", title_en: "Hibiscus", mudra_cost: 8, mudra_reward: 5, is_free_default: false, deity_scope: "all", effect_key: "flower_gudhal", color_hex: "#dc2626", asset_url: "/assets/puja/hibiscus-flower.png", sort_order: 8, is_active: true },
  { id: "def-phool-white-rose", item_key: "phool_safed_gulab", tab_key: "phool", title_hi: "सफेद गुलाब", title_en: "White Rose", mudra_cost: 10, mudra_reward: 5, is_free_default: false, deity_scope: "all", effect_key: "flower_white_rose", color_hex: "#f8fafc", asset_url: "/assets/puja/white-rose.png", sort_order: 9, is_active: true },
  { id: "def-phool-agastya", item_key: "phool_agastya", tab_key: "phool", title_hi: "अगस्त्य", title_en: "Agastya", mudra_cost: 12, mudra_reward: 5, is_free_default: false, deity_scope: "all", effect_key: "flower_agastya", color_hex: "#be123c", asset_url: "/assets/puja/agastya-flower.png", sort_order: 10, is_active: true },
  { id: "def-phool-lajwanti", item_key: "phool_lajwanti", tab_key: "phool", title_hi: "लाजवंती", title_en: "Lajwanti", mudra_cost: 12, mudra_reward: 5, is_free_default: false, deity_scope: "all", effect_key: "flower_lajwanti", color_hex: "#c084fc", asset_url: "/assets/puja/lajwanti-flower.png", sort_order: 11, is_active: true },
  { id: "def-phool-neelkamal", item_key: "phool_neelkamal", tab_key: "phool", title_hi: "नीलकमल", title_en: "Blue Lotus", mudra_cost: 14, mudra_reward: 5, is_free_default: false, deity_scope: "all", effect_key: "flower_neelkamal", color_hex: "#7c3aed", asset_url: "/assets/puja/blue-lotus.png", sort_order: 12, is_active: true },

  // 2. वाद्य यंत्र (Instruments — Real studio cutout PNGs)
  { id: "def-vadya-shankh", item_key: "vadya_shankh", tab_key: "vadya", title_hi: "शंख", title_en: "Shankh", mudra_cost: 0, mudra_reward: 2, is_free_default: true, deity_scope: "all", effect_key: "inst_shankh", color_hex: "#fef3c7", asset_url: "/assets/puja/shankh-icon.png", sort_order: 1, is_active: true },
  { id: "def-vadya-ghanti", item_key: "vadya_ghanti", tab_key: "vadya", title_hi: "घंटी", title_en: "Ghanti", mudra_cost: 4, mudra_reward: 2, is_free_default: false, deity_scope: "all", effect_key: "inst_bell", color_hex: "#f59e0b", asset_url: "/assets/puja/brass-bell-icon.png", sort_order: 2, is_active: true },
  { id: "def-vadya-manjira", item_key: "vadya_manjira", tab_key: "vadya", title_hi: "मंजीरा", title_en: "Manjira", mudra_cost: 8, mudra_reward: 3, is_free_default: false, deity_scope: "all", effect_key: "inst_manjira", color_hex: "#eab308", asset_url: "/assets/puja/manjira-icon.png", sort_order: 3, is_active: true },
  { id: "def-vadya-nagada", item_key: "vadya_nagada", tab_key: "vadya", title_hi: "नगाड़ा", title_en: "Nagada", mudra_cost: 12, mudra_reward: 5, is_free_default: false, deity_scope: "all", effect_key: "inst_nagada", color_hex: "#b91c1c", asset_url: "/assets/puja/nagada-icon.png", sort_order: 4, is_active: true },

  // 3. सजावट (Decor Garlands — Photo-realistic braided flower garlands)
  { id: "def-saj-pushpa", item_key: "sajawat_pushpa_mala", tab_key: "sajawat", title_hi: "पुष्प माला", title_en: "Pushpa Mala", mudra_cost: 0, mudra_reward: 2, is_free_default: true, deity_scope: "all", effect_key: "mala_pushpa", color_hex: "#f97316", asset_url: "/assets/puja/pushpa-mala.png", sort_order: 1, is_active: true },
  { id: "def-saj-genda", item_key: "sajawat_genda_mala", tab_key: "sajawat", title_hi: "गेंदा माला", title_en: "Genda Mala", mudra_cost: 6, mudra_reward: 3, is_free_default: false, deity_scope: "all", effect_key: "mala_genda", color_hex: "#fbbf24", asset_url: "/assets/puja/genda-mala.png", sort_order: 2, is_active: true },
  { id: "def-saj-gulab", item_key: "sajawat_gulab_mala", tab_key: "sajawat", title_hi: "गुलाब माला", title_en: "Gulab Mala", mudra_cost: 10, mudra_reward: 5, is_free_default: false, deity_scope: "all", effect_key: "mala_gulab", color_hex: "#e11d48", asset_url: "/assets/puja/gulab-mala.png", sort_order: 3, is_active: true },
  { id: "def-saj-aakda", item_key: "sajawat_aakda_mala", tab_key: "sajawat", title_hi: "सफेद आंकड़ा माला", title_en: "Safed Aakda Mala", mudra_cost: 12, mudra_reward: 5, is_free_default: false, deity_scope: "all", effect_key: "mala_aakda", color_hex: "#f8fafc", asset_url: "/assets/puja/aakda-mala.png", sort_order: 4, is_active: true },

  // 4. थाली (Aarti Thali Styles — Real engraved thali photography)
  { id: "def-thali-classic", item_key: "thali_classic", tab_key: "thali", title_hi: "क्लासिक पीतल", title_en: "Classic Brass", mudra_cost: 0, mudra_reward: 2, is_free_default: true, deity_scope: "all", effect_key: "thali_classic", color_hex: "#d97706", asset_url: "/assets/puja/aarti-thali.png", sort_order: 1, is_active: true },
  { id: "def-thali-silver", item_key: "thali_silver", tab_key: "thali", title_hi: "चांदी", title_en: "Silver Thali", mudra_cost: 8, mudra_reward: 3, is_free_default: false, deity_scope: "all", effect_key: "thali_silver", color_hex: "#e2e8f0", asset_url: "/assets/puja/aarti-thali.png", sort_order: 2, is_active: true },
  { id: "def-thali-gold", item_key: "thali_gold", tab_key: "thali", title_hi: "गोल्ड-प्लेटेड", title_en: "Gold-Plated", mudra_cost: 12, mudra_reward: 5, is_free_default: false, deity_scope: "all", effect_key: "thali_gold", color_hex: "#facc15", asset_url: "/assets/puja/aarti-thali.png", sort_order: 3, is_active: true },
  { id: "def-thali-kundan", item_key: "thali_kundan", tab_key: "thali", title_hi: "कुंदन", title_en: "Kundan Thali", mudra_cost: 16, mudra_reward: 5, is_free_default: false, deity_scope: "all", effect_key: "thali_kundan", color_hex: "#fb7185", asset_url: "/assets/puja/aarti-thali.png", sort_order: 4, is_active: true },

  // 5. धूप-दीप (Dhoop & Deep — Real Diya, Kapoor, Dhoop, Ghee Diya, Panchmukhi Diya photos)
  { id: "def-dd-diya", item_key: "dhoop_diya", tab_key: "dhoop_deep", title_hi: "दीपक", title_en: "Diya", mudra_cost: 0, mudra_reward: 2, is_free_default: true, deity_scope: "all", effect_key: "dhoop_diya", color_hex: "#f59e0b", asset_url: "/assets/puja/diya-icon.png", sort_order: 1, is_active: true },
  { id: "def-dd-kapoor", item_key: "dhoop_kapoor", tab_key: "dhoop_deep", title_hi: "कपूर", title_en: "Kapoor", mudra_cost: 4, mudra_reward: 3, is_free_default: false, deity_scope: "all", effect_key: "dhoop_kapoor", color_hex: "#fef9c3", asset_url: "/assets/puja/kapoor-icon.png", sort_order: 2, is_active: true },
  { id: "def-dd-dhoop", item_key: "dhoop_incense", tab_key: "dhoop_deep", title_hi: "धूप", title_en: "Dhoop", mudra_cost: 6, mudra_reward: 3, is_free_default: false, deity_scope: "all", effect_key: "dhoop_smoke", color_hex: "#78350f", asset_url: "/assets/puja/dhoop-icon.png", sort_order: 3, is_active: true },
  { id: "def-dd-ghee", item_key: "dhoop_ghee_diya", tab_key: "dhoop_deep", title_hi: "घी दीपक", title_en: "Ghee Diya", mudra_cost: 10, mudra_reward: 5, is_free_default: false, deity_scope: "all", effect_key: "dhoop_ghee_diya", color_hex: "#fbbf24", asset_url: "/assets/puja/ghee-diya-icon.png", sort_order: 4, is_active: true },
  { id: "def-dd-panch", item_key: "dhoop_panchmukhi", tab_key: "dhoop_deep", title_hi: "पंचमुखी दीपक", title_en: "Panchmukhi Diya", mudra_cost: 14, mudra_reward: 5, is_free_default: false, deity_scope: "all", effect_key: "dhoop_panchmukhi", color_hex: "#ea580c", asset_url: "/assets/puja/panchmukhi-diya.png", sort_order: 5, is_active: true },

  // 6. पूजा सामग्री व भोग (Samagri & Bhog — 100% real food/samagri PNG cutouts)
  { id: "def-sam-panchamrit", item_key: "samagri_panchamrit", tab_key: "samagri_bhog", title_hi: "पंचामृत", title_en: "Panchamrit", mudra_cost: 0, mudra_reward: 2, is_free_default: true, deity_scope: "all", effect_key: "doodh", color_hex: "#fef3c7", asset_url: "/assets/puja/panchamrit-icon.png", sort_order: 1, is_active: true },
  { id: "def-sam-haldi", item_key: "samagri_haldi", tab_key: "samagri_bhog", title_hi: "हल्दी", title_en: "Haldi", mudra_cost: 4, mudra_reward: 2, is_free_default: false, deity_scope: "all", effect_key: "chandan", color_hex: "#eab308", asset_url: "/assets/puja/haldi-icon.png", sort_order: 2, is_active: true },
  { id: "def-sam-gangajal", item_key: "samagri_gangajal", tab_key: "samagri_bhog", title_hi: "गंगा जल", title_en: "Ganga Jal", mudra_cost: 6, mudra_reward: 3, is_free_default: false, deity_scope: "all", effect_key: "gangajal", color_hex: "#38bdf8", asset_url: "/assets/puja/gangajal-icon.png", sort_order: 3, is_active: true },
  { id: "def-sam-chandan", item_key: "samagri_chandan", tab_key: "samagri_bhog", title_hi: "चन्दन", title_en: "Chandan", mudra_cost: 6, mudra_reward: 3, is_free_default: false, deity_scope: "all", effect_key: "lal_chandan", color_hex: "#dc2626", asset_url: "/assets/puja/chandan-icon.png", sort_order: 4, is_active: true },
  { id: "def-sam-laddu", item_key: "samagri_laddu", tab_key: "samagri_bhog", title_hi: "बूंदी लड्डू", title_en: "Boondi Laddu", mudra_cost: 8, mudra_reward: 4, is_free_default: false, deity_scope: "all", effect_key: "bhog_laddu", color_hex: "#f97316", asset_url: "/assets/puja/laddu-icon.png", sort_order: 5, is_active: true },
  { id: "def-sam-coconut", item_key: "samagri_nariyal", tab_key: "samagri_bhog", title_hi: "नारियल", title_en: "Coconut", mudra_cost: 10, mudra_reward: 4, is_free_default: false, deity_scope: "all", effect_key: "bhog_nariyal", color_hex: "#78350f", asset_url: "/assets/puja/nariyal-icon.png", sort_order: 6, is_active: true },
  { id: "def-sam-fruits", item_key: "samagri_phal", tab_key: "samagri_bhog", title_hi: "फल", title_en: "Fruits", mudra_cost: 10, mudra_reward: 4, is_free_default: false, deity_scope: "all", effect_key: "bhog_phal", color_hex: "#16a34a", asset_url: "/assets/puja/fruits-icon.png", sort_order: 7, is_active: true },
  { id: "def-sam-kheer", item_key: "samagri_kheer", tab_key: "samagri_bhog", title_hi: "खीर", title_en: "Kheer", mudra_cost: 12, mudra_reward: 5, is_free_default: false, deity_scope: "all", effect_key: "bhog_kheer", color_hex: "#fefce8", asset_url: "/assets/puja/kheer-icon.png", sort_order: 8, is_active: true },
  { id: "def-sam-halwa", item_key: "samagri_halwa", tab_key: "samagri_bhog", title_hi: "हलवा", title_en: "Halwa", mudra_cost: 12, mudra_reward: 5, is_free_default: false, deity_scope: "all", effect_key: "bhog_halwa", color_hex: "#d97706", asset_url: "/assets/puja/halwa-icon.png", sort_order: 9, is_active: true },
  { id: "def-sam-chhappan", item_key: "samagri_chhappan_bhog", tab_key: "samagri_bhog", title_hi: "छप्पन भोग", title_en: "Chhappan Bhog", mudra_cost: 18, mudra_reward: 5, is_free_default: false, deity_scope: "all", effect_key: "bhog_chhappan", color_hex: "#fbbf24", asset_url: "/assets/puja/chhappan-bhog.png", sort_order: 10, is_active: true },
];

export type AartiThaliVariant = "classic" | "silver" | "gold" | "kundan";
export type AltarBhogVariant = "prashad" | "laddu" | "nariyal" | "phal" | "kheer" | "halwa" | "chhappan";

export interface PunyaWalletState {
  walletKey: string;
  mudrasBalance: number;
  unlockedKeys: string[];
  selectedThaliKey: string;
  selectedMalaKey: string;
}

const OFFERINGS_SWR_KEY = "kailash_sri_mandir_offerings_swr";
const OFFERINGS_CAMPAIGN_SLUG = "sri-mandir-offerings-cms";
const WALLET_LOCAL_KEY = "kailash_punya_mudras_wallet_v1";
const GUEST_ID_KEY = "kailash_leaderboard_guest_id";
const supabaseAny = supabase as any;

function resolveWalletKey(userId?: string | null): string {
  if (userId) return `user:${userId}`;
  if (typeof window !== "undefined" && window.localStorage) {
    let gid = window.localStorage.getItem(GUEST_ID_KEY);
    if (!gid) {
      gid = `guest_${crypto.randomUUID ? crypto.randomUUID().slice(0, 12) : Date.now()}`;
      window.localStorage.setItem(GUEST_ID_KEY, gid);
    }
    return gid;
  }
  return "guest:ssr";
}

function getDefaultUnlockedKeys(): string[] {
  return DEFAULT_SRI_MANDIR_OFFERINGS.filter((i) => i.is_free_default || i.mudra_cost === 0).map(
    (i) => i.item_key
  );
}

export function getLocalPunyaWallet(userId?: string | null): PunyaWalletState {
  const walletKey = resolveWalletKey(userId);
  const fallback: PunyaWalletState = {
    walletKey,
    mudrasBalance: 25,
    unlockedKeys: getDefaultUnlockedKeys(),
    selectedThaliKey: "thali_classic",
    selectedMalaKey: "sajawat_pushpa_mala",
  };
  if (typeof window === "undefined" || !window.localStorage) return fallback;
  try {
    const raw = window.localStorage.getItem(WALLET_LOCAL_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PunyaWalletState>;
    const mergedUnlocked = Array.from(
      new Set([...getDefaultUnlockedKeys(), ...(parsed.unlockedKeys || [])])
    );
    return {
      walletKey,
      mudrasBalance: Math.max(0, Number(parsed.mudrasBalance) || 0),
      unlockedKeys: mergedUnlocked,
      selectedThaliKey: parsed.selectedThaliKey || "thali_classic",
      selectedMalaKey: parsed.selectedMalaKey || "sajawat_pushpa_mala",
    };
  } catch {
    return fallback;
  }
}

function saveLocalPunyaWallet(wallet: PunyaWalletState): PunyaWalletState {
  if (typeof window !== "undefined" && window.localStorage) {
    try {
      window.localStorage.setItem(WALLET_LOCAL_KEY, JSON.stringify(wallet));
    } catch {
      // ignore storage quota errors
    }
  }
  return wallet;
}

export async function fetchPunyaWallet(userId?: string | null): Promise<PunyaWalletState> {
  const local = getLocalPunyaWallet(userId);
  try {
    if (!isOptionalEndpointMissing("table:devotee_punya_wallets")) {
      const { data, error } = await supabaseAny
        .from("devotee_punya_wallets")
        .select("*")
        .eq("wallet_key", local.walletKey)
        .maybeSingle();

      if (!error && data) {
        const merged: PunyaWalletState = {
          walletKey: local.walletKey,
          mudrasBalance: Math.max(local.mudrasBalance, Number(data.mudras_balance) || 0),
          unlockedKeys: Array.from(
            new Set([
              ...local.unlockedKeys,
              ...(Array.isArray(data.unlocked_items) ? data.unlocked_items : []),
            ])
          ),
          selectedThaliKey: data.selected_thali_key || local.selectedThaliKey,
          selectedMalaKey: data.selected_mala_key || local.selectedMalaKey,
        };
        return saveLocalPunyaWallet(merged);
      } else if (error) {
        markOptionalEndpointMissingIf404("table:devotee_punya_wallets", error);
      }
    }
  } catch {
    // Graceful local wallet fallback
  }
  return local;
}

async function syncWalletToDb(wallet: PunyaWalletState, userId?: string | null): Promise<void> {
  try {
    if (isOptionalEndpointMissing("table:devotee_punya_wallets")) return;
    const { error } = await supabaseAny.from("devotee_punya_wallets").upsert(
      {
        wallet_key: wallet.walletKey,
        user_id: userId || null,
        mudras_balance: wallet.mudrasBalance,
        unlocked_items: wallet.unlockedKeys,
        selected_thali_key: wallet.selectedThaliKey,
        selected_mala_key: wallet.selectedMalaKey,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "wallet_key" }
    );
    if (error) {
      markOptionalEndpointMissingIf404("table:devotee_punya_wallets", error);
    }
  } catch {
    // ignore background sync error
  }
}

export async function awardPunyaMudras(
  delta: number,
  userId?: string | null
): Promise<PunyaWalletState> {
  const current = getLocalPunyaWallet(userId);
  const next = saveLocalPunyaWallet({
    ...current,
    mudrasBalance: Math.max(0, current.mudrasBalance + Math.max(0, Math.round(delta))),
  });
  void syncWalletToDb(next, userId);
  return next;
}

export async function unlockOfferingWithMudras(
  item: SriMandirOfferingItem,
  userId?: string | null
): Promise<{ ok: boolean; wallet: PunyaWalletState; needed?: number }> {
  const current = getLocalPunyaWallet(userId);
  if (
    item.is_free_default ||
    item.mudra_cost <= 0 ||
    current.unlockedKeys.includes(item.item_key)
  ) {
    return { ok: true, wallet: current };
  }
  if (current.mudrasBalance < item.mudra_cost) {
    return {
      ok: false,
      wallet: current,
      needed: item.mudra_cost - current.mudrasBalance,
    };
  }
  const next = saveLocalPunyaWallet({
    ...current,
    mudrasBalance: current.mudrasBalance - item.mudra_cost,
    unlockedKeys: Array.from(new Set([...current.unlockedKeys, item.item_key])),
  });
  void syncWalletToDb(next, userId);
  return { ok: true, wallet: next };
}

export async function updateSelectedWalletStyle(
  patch: { selectedThaliKey?: string; selectedMalaKey?: string },
  userId?: string | null
): Promise<PunyaWalletState> {
  const current = getLocalPunyaWallet(userId);
  const next = saveLocalPunyaWallet({
    ...current,
    ...(patch.selectedThaliKey ? { selectedThaliKey: patch.selectedThaliKey } : {}),
    ...(patch.selectedMalaKey ? { selectedMalaKey: patch.selectedMalaKey } : {}),
  });
  void syncWalletToDb(next, userId);
  return next;
}

/**
 * Fetches all 6-tab Sri Mandir offerings dynamically from Supabase (`temple_offering_items`),
 * falling back seamlessly to CMS campaigns JSON store or authentic seeded defaults.
 */
export async function fetchSriMandirOfferings(
  includeInactive = false
): Promise<SriMandirOfferingItem[]> {
  const cached = readSwrCache<SriMandirOfferingItem[]>(OFFERINGS_SWR_KEY);
  try {
    if (!isOptionalEndpointMissing("table:temple_offering_items")) {
      let q = supabaseAny
        .from("temple_offering_items")
        .select("*")
        .order("sort_order", { ascending: true });
      if (!includeInactive) q = q.eq("is_active", true);
      const { data, error } = await q;
      if (!error && Array.isArray(data) && data.length > 0) {
        const items = data as SriMandirOfferingItem[];
        if (!includeInactive) writeSwrCache(OFFERINGS_SWR_KEY, items);
        return items;
      }
      if (error) {
        markOptionalEndpointMissingIf404("table:temple_offering_items", error);
      }
    }
  } catch {
    // Fallback below
  }

  try {
    const { data: camp } = await supabase
      .from("campaigns")
      .select("content")
      .eq("slug", OFFERINGS_CAMPAIGN_SLUG)
      .maybeSingle();
    const list = (camp as any)?.content?.data as SriMandirOfferingItem[] | undefined;
    if (Array.isArray(list) && list.length > 0) {
      return includeInactive ? list : list.filter((i) => i.is_active);
    }
  } catch {
    // Fallback below
  }

  if (cached && cached.length > 0) {
    return includeInactive ? cached : cached.filter((i) => i.is_active);
  }
  return DEFAULT_SRI_MANDIR_OFFERINGS;
}

export async function upsertSriMandirOffering(
  item: Partial<SriMandirOfferingItem> & { item_key: string; tab_key: SriMandirTabKey; title_hi: string }
): Promise<SriMandirOfferingItem> {
  const row = {
    item_key: item.item_key.trim().toLowerCase().replace(/[^a-z0-9_]+/g, "_"),
    tab_key: item.tab_key,
    title_hi: item.title_hi.trim(),
    title_en: (item.title_en || item.title_hi).trim(),
    mudra_cost: Math.max(0, Number(item.mudra_cost) || 0),
    mudra_reward: Math.max(1, Number(item.mudra_reward) || 2),
    is_free_default: Boolean(item.is_free_default || Number(item.mudra_cost) === 0),
    deity_scope: item.deity_scope || "all",
    effect_key: item.effect_key || "flower_rose",
    color_hex: item.color_hex || "#f97316",
    asset_url: item.asset_url || null,
    audio_url: item.audio_url || null,
    sort_order: Number(item.sort_order) || 1,
    is_active: item.is_active !== false,
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await supabaseAny
    .from("temple_offering_items")
    .upsert(row, { onConflict: "item_key" })
    .select()
    .single();
  if (!error && data) {
    const saved = data as SriMandirOfferingItem;
    const prev = readSwrCache<SriMandirOfferingItem[]>(OFFERINGS_SWR_KEY) || DEFAULT_SRI_MANDIR_OFFERINGS;
    const idx = prev.findIndex((x) => x.item_key === saved.item_key);
    const next = idx >= 0 ? prev.map((x, i) => (i === idx ? saved : x)) : [...prev, saved];
    writeSwrCache(OFFERINGS_SWR_KEY, next);
    return saved;
  }

  if (error && !isMissingRelationError(error)) throw error;

  // Fallback persistence in campaigns CMS store
  const baseList = await fetchSriMandirOfferings(true);
  const saved: SriMandirOfferingItem = {
    id: item.id || `cms-${row.item_key}`,
    ...row,
  };
  const idx = baseList.findIndex((x) => x.item_key === saved.item_key);
  const nextList = idx >= 0 ? baseList.map((x, i) => (i === idx ? saved : x)) : [...baseList, saved];
  const { data: existingCamp } = await supabase
    .from("campaigns")
    .select("id")
    .eq("slug", OFFERINGS_CAMPAIGN_SLUG)
    .maybeSingle();
  const payload = {
    name: "Sri Mandir 6-Tab Offerings Catalog",
    slug: OFFERINGS_CAMPAIGN_SLUG,
    type: "sanctum_cms_config",
    status: "paused",
    priority: 1,
    is_active: false,
    locations: [],
    targeting_rules: { internal_sanctum_cms: true },
    content: { data: nextList },
    ctas: [],
    updated_at: new Date().toISOString(),
  };
  if ((existingCamp as any)?.id) {
    await supabase.from("campaigns").update(payload as any).eq("id", (existingCamp as any).id);
  } else {
    await supabase.from("campaigns").insert(payload as any);
  }
  writeSwrCache(OFFERINGS_SWR_KEY, nextList.filter((i) => i.is_active));
  return saved;
}
