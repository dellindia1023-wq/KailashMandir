import type { VirtualSevaType } from "@/lib/sevaPlatform";

export type VedicRitualEffect =
  | null
  | "jal"
  | "doodh"
  | "dahi"
  | "ghee"
  | "shahad"
  | "sharkara"
  | "gangajal"
  | "itra"
  | "chandan"
  | "lal_chandan"
  | "bilvapatra"
  | "pushpa_mala"
  | "prashad"
  | "maha_aarti"
  // Legacy shortcuts kept compatible with Sanctum quick buttons
  | "belpatra"
  | "pushp"
  | "bhasma_belpatra"
  | "deep_pushp";

export type VedicPhaseName =
  | "Snan & Panchamrit Abhishek"
  | "Divya Shringar"
  | "Bhog & Maha Aarti";

export interface VedicStepAcousticProfile {
  /** Base Tanpura drone frequency (Hz) */
  droneHz: number;
  /** Harmonic raga chime intervals (Hz) played gently during the 15s step */
  chimeNotesHz: number[];
  /** Chime tempo in ms */
  chimeIntervalMs: number;
  /** Waveform warmth */
  timbre: OscillatorType;
  /** Whether temple ghanta & damru softly accompany this step (Maha Aarti = true) */
  accompanyInstruments?: boolean;
}

export interface VedicRitualStep {
  stepNumber: number;
  id: string;
  phase: VedicPhaseName;
  phaseIndex: 1 | 2 | 3;
  effect: NonNullable<VedicRitualEffect>;
  sevaType: VirtualSevaType;
  shortLabel: string;
  title: string;
  hindiTitle: string;
  emoji: string;
  sanskritMantra: string;
  chantSpeechText: string;
  meaning: string;
  durationSeconds: number;
  accentGradient: string;
  shringarLayerKey?: "itra" | "chandan" | "lal_chandan" | "bilvapatra" | "pushpa_mala" | "prashad" | "maha_aarti";
  acoustic: VedicStepAcousticProfile;
}

export interface VedicStepCmsOverride {
  title?: string | null;
  hindiTitle?: string | null;
  sanskritMantra?: string | null;
  chantSpeechText?: string | null;
  meaning?: string | null;
  durationSeconds?: number | null;
}

export interface VedicStepsCmsConfig {
  defaultStepDurationSeconds?: number | null;
  stepOverrides?: Record<string, VedicStepCmsOverride> | null;
}

export const STRICT_STEP_DURATION_SECONDS = 15;
export const MIN_STEP_DURATION_SECONDS = 5;
export const MAX_STEP_DURATION_SECONDS = 300;

export function normalizeStepDurationSeconds(
  value: unknown,
  fallback: number = STRICT_STEP_DURATION_SECONDS
): number {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num) || num <= 0) return fallback;
  return Math.max(
    MIN_STEP_DURATION_SECONDS,
    Math.min(MAX_STEP_DURATION_SECONDS, Math.round(num))
  );
}

/**
 * Merges CMS-saved Vedic mantra overrides and custom step timers on top of the
 * canonical 14-step defaults. Any blank/unconfigured field falls back automatically
 * to the built-in Sanskrit mantras and the configured default timer (15s normal).
 */
export function mergeVedicStepsWithCms(
  config?: VedicStepsCmsConfig | null
): VedicRitualStep[] {
  const globalDefaultDuration = normalizeStepDurationSeconds(
    config?.defaultStepDurationSeconds,
    STRICT_STEP_DURATION_SECONDS
  );
  const overrides = config?.stepOverrides || {};

  return VEDIC_RITUAL_STEPS.map((base) => {
    const ov = overrides[String(base.stepNumber)];
    const stepDuration = normalizeStepDurationSeconds(
      ov?.durationSeconds,
      globalDefaultDuration
    );
    return {
      ...base,
      title: ov?.title?.trim() || base.title,
      hindiTitle: ov?.hindiTitle?.trim() || base.hindiTitle,
      sanskritMantra: ov?.sanskritMantra?.trim() || base.sanskritMantra,
      chantSpeechText: ov?.chantSpeechText?.trim() || base.chantSpeechText,
      meaning: ov?.meaning?.trim() || base.meaning,
      durationSeconds: stepDuration,
    };
  });
}

export const VEDIC_RITUAL_STEPS: VedicRitualStep[] = [
  // ═══ PHASE 1: SNAN & PANCHAMRIT ABHISHEK (Steps 1-7) ═══
  {
    stepNumber: 1,
    id: "jal-snan",
    phase: "Snan & Panchamrit Abhishek",
    phaseIndex: 1,
    effect: "jal",
    sevaType: "jal_abhishek",
    shortLabel: "Jal Snan",
    title: "Shuddhodaka Jal Snan",
    hindiTitle: "शुद्धोदक जल स्नान",
    emoji: "💧",
    sanskritMantra:
      "ॐ तत्पुरुषाय विद्महे महादेवाय धीमहि। तन्नो रुद्रः प्रचोदयात्॥ शुद्धोदक स्नानं समर्पयामि॥",
    chantSpeechText:
      "Om Tatpurushaya Vidmahe Mahadevaya Dhimahi, Tanno Rudrah Prachodayat. Shuddhodaka Jal Snanam Samarpayami.",
    meaning:
      "Invoking Lord Shiva with pure consecrated water (Shuddhodaka Snan) to purify the sanctum and devotee mind.",
    durationSeconds: STRICT_STEP_DURATION_SECONDS,
    accentGradient: "from-sky-400 to-blue-600",
    acoustic: {
      droneHz: 130.81, // C3
      chimeNotesHz: [523.25, 659.25, 783.99, 1046.5],
      chimeIntervalMs: 2200,
      timbre: "sine",
    },
  },
  {
    stepNumber: 2,
    id: "doodh-snan",
    phase: "Snan & Panchamrit Abhishek",
    phaseIndex: 1,
    effect: "doodh",
    sevaType: "jal_abhishek",
    shortLabel: "Doodh",
    title: "Panchamrit · Payah (Doodh) Snan",
    hindiTitle: "दुग्ध स्नान (पञ्चामृत १)",
    emoji: "🥛",
    sanskritMantra:
      "ॐ आप्यायस्व समे तु ते विश्वतः सोम वृष्णियम्। भवा वाजस्य संगथे॥ पयः स्नानं समर्पयामि॥",
    chantSpeechText:
      "Om Apyayasva Sametu Te Vishvatah Soma Vrishniyam. Payah Snanam Samarpayami.",
    meaning:
      "Offering pure cow milk (Payah Snan) to Baba Kailash Mahadev for peace, longevity, and spiritual nourishment.",
    durationSeconds: STRICT_STEP_DURATION_SECONDS,
    accentGradient: "from-amber-100 to-yellow-300",
    acoustic: {
      droneHz: 138.59, // C#3
      chimeNotesHz: [554.37, 698.46, 830.61],
      chimeIntervalMs: 2400,
      timbre: "sine",
    },
  },
  {
    stepNumber: 3,
    id: "dahi-snan",
    phase: "Snan & Panchamrit Abhishek",
    phaseIndex: 1,
    effect: "dahi",
    sevaType: "jal_abhishek",
    shortLabel: "Dahi",
    title: "Panchamrit · Dadhi (Dahi) Snan",
    hindiTitle: "दधि स्नान (पञ्चामृत २)",
    emoji: "🥣",
    sanskritMantra:
      "ॐ दधिक्राव्णो अकारिषं जिष्णोरश्वस्य वाजिनः। सुरभि नो मुखा करत्प्र ण आयूंषि तारिषत्॥ दधि स्नानं समर्पयामि॥",
    chantSpeechText:
      "Om Dadhikravno Akarisham Jishnorashvasya Vajinah. Dadhi Snanam Samarpayami.",
    meaning:
      "Bathing the sacred Shivlings with cooling fresh curd (Dadhi Snan) symbolizing vitality and family well-being.",
    durationSeconds: STRICT_STEP_DURATION_SECONDS,
    accentGradient: "from-stone-100 to-amber-200",
    acoustic: {
      droneHz: 146.83, // D3
      chimeNotesHz: [587.33, 739.99, 880.0],
      chimeIntervalMs: 2300,
      timbre: "triangle",
    },
  },
  {
    stepNumber: 4,
    id: "ghee-snan",
    phase: "Snan & Panchamrit Abhishek",
    phaseIndex: 1,
    effect: "ghee",
    sevaType: "jal_abhishek",
    shortLabel: "Ghee",
    title: "Panchamrit · Ghrit (Ghee) Snan",
    hindiTitle: "घृत स्नान (पञ्चामृत ३)",
    emoji: "🧈",
    sanskritMantra:
      "ॐ घृतं मिमिक्षे घृतमस्य योनिः घृते श्रितो घृतमु अस्य धाम। घृत स्नानं समर्पयामि॥",
    chantSpeechText:
      "Om Ghritam Mimikshe Ghritamasya Yonih. Ghrita Snanam Samarpayami.",
    meaning:
      "Pouring luminous pure cow ghee (Ghrit Snan) representing sacred radiance, Dharma, and auspicious prosperity.",
    durationSeconds: STRICT_STEP_DURATION_SECONDS,
    accentGradient: "from-amber-300 to-yellow-500",
    acoustic: {
      droneHz: 155.56,
      chimeNotesHz: [622.25, 783.99, 932.33],
      chimeIntervalMs: 2100,
      timbre: "sine",
    },
  },
  {
    stepNumber: 5,
    id: "shahad-snan",
    phase: "Snan & Panchamrit Abhishek",
    phaseIndex: 1,
    effect: "shahad",
    sevaType: "jal_abhishek",
    shortLabel: "Shahad",
    title: "Panchamrit · Madhu (Shahad) Snan",
    hindiTitle: "मधु (शहद) स्नान (पञ्चामृत ४)",
    emoji: "🍯",
    sanskritMantra:
      "ॐ मधु वाता ऋतायते मधु क्षरन्ति सिन्धवः। माध्वीर्नः सन्त्वोषधीः॥ मधु स्नानं समर्पयामि॥",
    chantSpeechText:
      "Om Madhu Vata Ritayate Madhu Ksharanti Sindhavah. Madhu Snanam Samarpayami.",
    meaning:
      "Offering pure golden honey (Madhu Snan) invoking sweetness in speech, harmony, and heartfelt bhakti.",
    durationSeconds: STRICT_STEP_DURATION_SECONDS,
    accentGradient: "from-amber-500 to-orange-600",
    acoustic: {
      droneHz: 164.81, // E3
      chimeNotesHz: [659.25, 830.61, 987.77],
      chimeIntervalMs: 2200,
      timbre: "sine",
    },
  },
  {
    stepNumber: 6,
    id: "sharkara-snan",
    phase: "Snan & Panchamrit Abhishek",
    phaseIndex: 1,
    effect: "sharkara",
    sevaType: "jal_abhishek",
    shortLabel: "Sharkara",
    title: "Panchamrit · Sharkara Snan",
    hindiTitle: "शर्करा स्नान (पञ्चामृत ५)",
    emoji: "✨",
    sanskritMantra:
      "ॐ अपां रसमुद्वयसँ सूर्ये सन्तँ समाहितम्। अपां रसस्य यो रसस्तं वो गृह्णाम्युत्तमम्॥ शर्करा स्नानं समर्पयामि॥",
    chantSpeechText:
      "Om Apam Rasamudvayasam Surye Santam Samahitam. Sharkara Snanam Samarpayami.",
    meaning:
      "Offering crystalline Sharkara (misri nectar) to dissolve sorrows and bring joy into the devotee's household.",
    durationSeconds: STRICT_STEP_DURATION_SECONDS,
    accentGradient: "from-yellow-200 to-amber-400",
    acoustic: {
      droneHz: 174.61, // F3
      chimeNotesHz: [698.46, 880.0, 1046.5],
      chimeIntervalMs: 2000,
      timbre: "triangle",
    },
  },
  {
    stepNumber: 7,
    id: "gangajal-snan",
    phase: "Snan & Panchamrit Abhishek",
    phaseIndex: 1,
    effect: "gangajal",
    sevaType: "jal_abhishek",
    shortLabel: "Ganga Jal",
    title: "Mahasnana · Ganga Jal Abhishek",
    hindiTitle: "पवित्र गंगा जल महास्नान",
    emoji: "🌊",
    sanskritMantra:
      "ॐ गङ्गे च यमुने चैव गोदावरि सरस्वति। नर्मदे सिन्धु कावेरि जलेऽस्मिन् सन्निधिं कुरु॥ गंगाजल स्नानं समर्पयामि॥",
    chantSpeechText:
      "Om Gange Cha Yamune Chaiva Godavari Sarasvati, Narmade Sindhu Kaveri Jalesmin Sannidhim Kuru. Gangajal Snanam Samarpayami.",
    meaning:
      "Concluding Panchamrit with crystalline Ganga Jal Snan, leaving the Twin Shivlings gleaming before Shringar.",
    durationSeconds: STRICT_STEP_DURATION_SECONDS,
    accentGradient: "from-cyan-300 to-sky-500",
    acoustic: {
      droneHz: 196.0, // G3
      chimeNotesHz: [587.33, 783.99, 987.77, 1174.66],
      chimeIntervalMs: 1850,
      timbre: "sine",
    },
  },

  // ═══ PHASE 2: DIVYA SHRINGAR (Steps 8-12) ═══
  {
    stepNumber: 8,
    id: "itra-seva",
    phase: "Divya Shringar",
    phaseIndex: 2,
    effect: "itra",
    sevaType: "belpatra",
    shortLabel: "Itra",
    title: "Sugandhita Itra Arpan",
    hindiTitle: "दिव्य सुगन्धित इत्र अर्पण",
    emoji: "🫧",
    sanskritMantra:
      "ॐ गन्धद्वारां दुराधर्षां नित्यपुष्टां करीषिणीम्। ईश्वरीं सर्वभूतानां तामिहोपह्वये श्रियम्॥ सुगन्धित इत्रं समर्पयामि॥",
    chantSpeechText:
      "Om Gandhadvaram Duradharsham Nityapushtam Karishinim. Sugandhita Itram Samarpayami.",
    meaning:
      "Anointing the Sanctum with sacred Kewda and Rose Itra mist so divine fragrance fills every corner.",
    durationSeconds: STRICT_STEP_DURATION_SECONDS,
    shringarLayerKey: "itra",
    accentGradient: "from-fuchsia-400 to-amber-300",
    acoustic: {
      droneHz: 146.83,
      chimeNotesHz: [659.25, 783.99, 1046.5],
      chimeIntervalMs: 2100,
      timbre: "sine",
    },
  },
  {
    stepNumber: 9,
    id: "chandan-tripundra",
    phase: "Divya Shringar",
    phaseIndex: 2,
    effect: "chandan",
    sevaType: "belpatra",
    shortLabel: "Chandan",
    title: "Shwet Chandan Tripundra",
    hindiTitle: "श्वेत चन्दन त्रिपुण्ड्र श्रृंगार",
    emoji: "🔱",
    sanskritMantra:
      "ॐ श्रीखण्डं चन्दनं दिव्यं गन्धाढ्यं सुमनोहरम्। विलेपनं सुरश्रेष्ठ चन्दनं प्रतिगृह्यताम्॥ श्वेत चन्दनं समर्पयामि॥",
    chantSpeechText:
      "Om Shrikhandam Chandanam Divyam Gandhadhyam Sumanoharam. Shwet Chandanam Samarpayami.",
    meaning:
      "Adorning the Shivlings with cooling Shwet Chandan Tripundra (three sacred lines symbolizing Will, Wisdom & Action).",
    durationSeconds: STRICT_STEP_DURATION_SECONDS,
    shringarLayerKey: "chandan",
    accentGradient: "from-amber-100 to-orange-200",
    acoustic: {
      droneHz: 130.81,
      chimeNotesHz: [523.25, 659.25, 880.0],
      chimeIntervalMs: 2100,
      timbre: "triangle",
    },
  },
  {
    stepNumber: 10,
    id: "lal-chandan",
    phase: "Divya Shringar",
    phaseIndex: 2,
    effect: "lal_chandan",
    sevaType: "belpatra",
    shortLabel: "Lal Chandan",
    title: "Rakta (Lal) Chandan & Kumkum",
    hindiTitle: "लाल चन्दन एवं कुमकुम तिलक",
    emoji: "🔴",
    sanskritMantra:
      "ॐ रक्तचन्दनसंमिश्रं पारिजातसमुद्भवम्। मया दत्तं महादेव प्रीत्या प्रतिगृह्यताम्॥ रक्तचन्दनं समर्पयामि॥",
    chantSpeechText:
      "Om Raktachandana Sammishram Parijata Samudbhavam. Rakta Chandanam Samarpayami.",
    meaning:
      "Placing auspicious Lal Chandan Tilak at the heart of the Tripundra for Shakti, courage, and grace.",
    durationSeconds: STRICT_STEP_DURATION_SECONDS,
    shringarLayerKey: "lal_chandan",
    accentGradient: "from-rose-500 to-red-600",
    acoustic: {
      droneHz: 146.83,
      chimeNotesHz: [587.33, 739.99, 987.77],
      chimeIntervalMs: 2000,
      timbre: "sine",
    },
  },
  {
    stepNumber: 11,
    id: "bilvapatra-arpan",
    phase: "Divya Shringar",
    phaseIndex: 2,
    effect: "bilvapatra",
    sevaType: "belpatra",
    shortLabel: "Bilvapatra",
    title: "Tridala Bilvapatra Arpan",
    hindiTitle: "त्रिदल बिल्वपत्र अर्पण",
    emoji: "🍃",
    sanskritMantra:
      "त्रिदलं त्रिगुणाकारं त्रिनेत्रं च त्रियायुधम्। त्रिजन्मपापसंहारं एकबिल्वं शिवार्पणम्॥",
    chantSpeechText:
      "Tridalam Trigunakaram Trinetram Cha Triyayudham, Trijanma Papa Samharam Ekabilvam Shivarpanam.",
    meaning:
      "Offering fresh three-leafed Bilvapatra onto the Shivlings — the dearest offering to Lord Mahadev.",
    durationSeconds: STRICT_STEP_DURATION_SECONDS,
    shringarLayerKey: "bilvapatra",
    accentGradient: "from-emerald-400 to-green-600",
    acoustic: {
      droneHz: 164.81,
      chimeNotesHz: [659.25, 783.99, 987.77],
      chimeIntervalMs: 1900,
      timbre: "sine",
    },
  },
  {
    stepNumber: 12,
    id: "pushpa-mala",
    phase: "Divya Shringar",
    phaseIndex: 2,
    effect: "pushpa_mala",
    sevaType: "belpatra",
    shortLabel: "Pushpa Mala",
    title: "Divya Pushpa Mala Shringar",
    hindiTitle: "पुष्प वर्षा एवं पुष्पमाला श्रृंगार",
    emoji: "🌺",
    sanskritMantra:
      "माल्यादीनि सुगन्धीनि मालत्यादीनि वै प्रभो। मयाऽऽहृतानि पुष्पाणि पूजार्थं प्रतिगृह्यताम्॥ पुष्पमालां समर्पयामि॥",
    chantSpeechText:
      "Malyadini Sugandhini Malatyadini Vai Prabho. Pushpa Malam Samarpayami.",
    meaning:
      "Crowning the Shringar with a radiant garland of fresh Marigold and Rose blossoms.",
    durationSeconds: STRICT_STEP_DURATION_SECONDS,
    shringarLayerKey: "pushpa_mala",
    accentGradient: "from-pink-400 to-amber-500",
    acoustic: {
      droneHz: 174.61,
      chimeNotesHz: [698.46, 880.0, 1046.5],
      chimeIntervalMs: 1750,
      timbre: "sine",
    },
  },

  // ═══ PHASE 3: BHOG & MAHA AARTI (Steps 13-14) ═══
  {
    stepNumber: 13,
    id: "prashad-naivedhya",
    phase: "Bhog & Maha Aarti",
    phaseIndex: 3,
    effect: "prashad",
    sevaType: "deepdan",
    shortLabel: "Prashad",
    title: "Prashad (Naivedhya Bhog) Arpan",
    hindiTitle: "नैवेद्य एवं महाप्रसाद भोग",
    emoji: "🍛",
    sanskritMantra:
      "ॐ शर्कराखण्डखाद्यानि दधिक्षीरघृतानि च। आहारं भक्ष्यभोज्यं च नैवेद्यं प्रतिगृह्यताम्॥ नैवेद्यं समर्पयामि॥",
    chantSpeechText:
      "Om Sharkara Khanda Khadyani Dadhikshira Ghritani Cha. Naivedhyam Samarpayami.",
    meaning:
      "Offering consecrated Prashad & Panchmeva Naivedhya Thali with gratitude before the adorned deity.",
    durationSeconds: STRICT_STEP_DURATION_SECONDS,
    shringarLayerKey: "prashad",
    accentGradient: "from-orange-400 to-amber-600",
    acoustic: {
      droneHz: 196.0,
      chimeNotesHz: [587.33, 783.99, 987.77],
      chimeIntervalMs: 1850,
      timbre: "triangle",
    },
  },
  {
    stepNumber: 14,
    id: "maha-aarti",
    phase: "Bhog & Maha Aarti",
    phaseIndex: 3,
    effect: "maha_aarti",
    sevaType: "deepdan",
    shortLabel: "Maha Aarti",
    title: "Karpoor Gauram Maha Aarti",
    hindiTitle: "कर्पूरगौरं महा आरती एवं शंखनाद",
    emoji: "🪔",
    sanskritMantra:
      "कर्पूरगौरं करुणावतारं संसारसारं भुजगेन्द्रहारम्। सदा वसन्तं हृदयारविन्दे भवं भवानीसहितं नमामि॥",
    chantSpeechText:
      "Karpura Gauram Karunavataram Sansara Saram Bhujagendra Harama, Sada Vasantam Hridayaravinde Bhavam Bhavani Sahitam Namami.",
    meaning:
      "Performing clockwise Panchaarti with glowing brass diyas, swinging Ghanta, and Shiv Damru ninad.",
    durationSeconds: STRICT_STEP_DURATION_SECONDS,
    shringarLayerKey: "maha_aarti",
    accentGradient: "from-amber-400 via-orange-500 to-rose-600",
    acoustic: {
      droneHz: 196.0,
      chimeNotesHz: [523.25, 659.25, 783.99, 1046.5],
      chimeIntervalMs: 1400,
      timbre: "sine",
      accompanyInstruments: true,
    },
  },
];
