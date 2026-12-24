import type { ShrineMode, VigrahaTarget } from "@/lib/sanctumDeities";

export type SanctumImageFormat = "auto" | "portrait_9_16" | "shrine_4_5" | "darbar_4_3";

export interface SanctumImageRuleInfo {
  id: SanctumImageFormat;
  label: string;
  aspectText: string;
  width: number;
  height: number;
  description: string;
}

export const SANCTUM_IMAGE_RULES: SanctumImageRuleInfo[] = [
  {
    id: "auto",
    label: "Smart Auto-Fit (Recommended)",
    aspectText: "Auto 9:16 / 4:5 / 4:3",
    width: 1080,
    height: 1350,
    description:
      "Automatically normalizes resolution & chooses 9:16 (tall), 4:5 (centered shrine), or 4:3 (wide twin/darbar) so side Vigrahas are never sliced off.",
  },
  {
    id: "portrait_9_16",
    label: "Mobile Sanctum (9:16)",
    aspectText: "900 x 1600 px",
    width: 900,
    height: 1600,
    description: "Sri Mandir vertical full-screen standard for solo idols on mobile & PWA.",
  },
  {
    id: "shrine_4_5",
    label: "Classic Mandir Frame (4:5)",
    aspectText: "1080 x 1350 px",
    width: 1080,
    height: 1350,
    description: "Balanced shrine frame for centered Vigraha with Chhatra arch.",
  },
  {
    id: "darbar_4_3",
    label: "Wide Darbar / Twin Shivlings (4:3)",
    aspectText: "1200 x 900 px",
    width: 1200,
    height: 900,
    description: "Wide temple mandap framing for Twin Shivlings, Ram Darbar (3-4 Vigrahas).",
  },
];

export const MAX_RAW_SANCTUM_UPLOAD_BYTES = 25 * 1024 * 1024;

export function buildVigrahaPresetTargets(
  count: 1 | 2 | 3 | 4,
  shrineMode?: ShrineMode
): VigrahaTarget[] {
  if (count === 1) {
    return [{ x: 0.5, y: 0.43, scale: 1 }];
  }
  if (count === 2 || (count === undefined && shrineMode === "twin_abhishek")) {
    return [
      { x: 0.295, y: 0.42, scale: 0.94 },
      { x: 0.705, y: 0.42, scale: 0.94 },
    ];
  }
  if (count === 3) {
    return [
      { x: 0.255, y: 0.44, scale: 0.76 },
      { x: 0.505, y: 0.41, scale: 0.8 },
      { x: 0.755, y: 0.44, scale: 0.76 },
    ];
  }
  return [
    { x: 0.195, y: 0.46, scale: 0.62 },
    { x: 0.4, y: 0.42, scale: 0.66 },
    { x: 0.61, y: 0.42, scale: 0.66 },
    { x: 0.82, y: 0.46, scale: 0.62 },
  ];
}

export function resolveDimensionForAspect(
  naturalWidth: number,
  naturalHeight: number,
  format: SanctumImageFormat
): { width: number; height: number; formatUsed: Exclude<SanctumImageFormat, "auto"> } {
  if (format === "portrait_9_16") {
    return { width: 900, height: 1600, formatUsed: "portrait_9_16" };
  }
  if (format === "shrine_4_5") {
    return { width: 1080, height: 1350, formatUsed: "shrine_4_5" };
  }
  if (format === "darbar_4_3") {
    return { width: 1200, height: 900, formatUsed: "darbar_4_3" };
  }

  const ratio = naturalHeight > 0 ? naturalWidth / naturalHeight : 1;
  if (ratio <= 0.72) {
    return { width: 900, height: 1600, formatUsed: "portrait_9_16" };
  }
  if (ratio < 1.08) {
    return { width: 1080, height: 1350, formatUsed: "shrine_4_5" };
  }
  return { width: 1200, height: 900, formatUsed: "darbar_4_3" };
}

/**
 * Client-side canvas image normalizer for Admin Sanctum photo uploads.
 * Standardizes uploaded photos to clean Sanctum dimensions (centered cover-crop)
 * and optimizes to JPEG/WebP so all Vigraha targets remain crisp and fast to load.
 */
export async function normalizeSanctumImageFile(
  file: File,
  format: SanctumImageFormat = "auto"
): Promise<{ file: File; width: number; height: number; aspectLabel: string }> {
  if (file.size > MAX_RAW_SANCTUM_UPLOAD_BYTES) {
    throw new Error("Image file is too large (max 25MB raw upload)");
  }

  if (
    typeof document === "undefined" ||
    typeof window === "undefined" ||
    typeof Image === "undefined"
  ) {
    return { file, width: 1080, height: 1350, aspectLabel: "original" };
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not read uploaded image"));
      el.src = objectUrl;
    });

    const natW = img.naturalWidth || 1080;
    const natH = img.naturalHeight || 1350;
    const { width: outW, height: outH, formatUsed } = resolveDimensionForAspect(
      natW,
      natH,
      format
    );

    const canvas = document.createElement("canvas");
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return { file, width: natW, height: natH, aspectLabel: "original" };
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    // Center cover-crop cleanly into the standardized Sanctum aspect frame
    const scale = Math.max(outW / natW, outH / natH);
    const drawW = natW * scale;
    const drawH = natH * scale;
    const offsetX = (outW - drawW) / 2;
    const offsetY = (outH - drawH) / 2;
    ctx.drawImage(img, offsetX, offsetY, drawW, drawH);

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((b) => resolve(b), "image/jpeg", 0.88);
    });
    if (!blob) {
      return { file, width: natW, height: natH, aspectLabel: "original" };
    }

    const baseName = file.name.replace(/\.[^.]+$/, "") || "sanctum-deity";
    const normalizedFile = new File([blob], `${baseName}-${formatUsed}.jpg`, {
      type: "image/jpeg",
    });

    return {
      file: normalizedFile,
      width: outW,
      height: outH,
      aspectLabel: `${outW}x${outH} (${formatUsed})`,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
