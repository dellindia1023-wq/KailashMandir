import { formatPakshaTithi, type DailyPanchang } from "@/lib/panchang";
import { shareContentOrCard } from "@/lib/shareUtils";

export interface AshirwadCardOptions {
  deityName: string;
  hindiDeityName?: string | null;
  imageSrc: string;
  panchang: DailyPanchang;
  streakDays: number;
  ritualLabel?: string;
}

function loadImageSafe(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function wrapCenteredText(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  startY: number,
  maxWidth: number,
  lineHeight: number
): number {
  const words = text.split(" ");
  let line = "";
  let y = startY;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, centerX, y);
      line = word;
      y += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) {
    ctx.fillText(line, centerX, y);
  }
  return y;
}

/**
 * Generates a high-resolution 9:16 vertical Ashirwad & Daily Shringar card (1080x1920)
 * suitable for WhatsApp Status and devotional sharing.
 */
export async function generateAshirwadCardBlob(opts: AshirwadCardOptions): Promise<Blob | null> {
  if (typeof document === "undefined") return null;

  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  // 1. Sacred Crimson-Saffron Gradient Backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, 1920);
  bg.addColorStop(0, "#1c050a");
  bg.addColorStop(0.45, "#421118");
  bg.addColorStop(0.85, "#6b2310");
  bg.addColorStop(1, "#180507");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1080, 1920);

  // Outer Golden Temple Border Frame
  ctx.strokeStyle = "#f59e0b";
  ctx.lineWidth = 10;
  ctx.strokeRect(36, 36, 1008, 1848);
  ctx.strokeStyle = "rgba(253, 224, 71, 0.4)";
  ctx.lineWidth = 3;
  ctx.strokeRect(54, 54, 972, 1812);

  // Top Sacred Mantras & Branding
  ctx.textAlign = "center";
  ctx.fillStyle = "#fde68a";
  ctx.font = "bold 40px Georgia, serif";
  ctx.fillText("॥ ॐ नमः शिवाय · हर हर महादेव ॥", 540, 130);

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 52px Georgia, serif";
  ctx.fillText("श्री कैलाश महादेव मंदिर, आगरा", 540, 205);

  ctx.fillStyle = "rgba(254, 243, 199, 0.86)";
  ctx.font = "600 28px system-ui, sans-serif";
  ctx.fillText("HISTORIC TWIN SHIVLINGS · YAMUNA BANK, SIKANDRA", 540, 255);

  // Dynamic Agra Panchang Tithi Banner (sanitized + wrapped so text never overflows)
  const sanitizedTithi = formatPakshaTithi(opts.panchang.paksha, opts.panchang.tithi);
  const tithiBannerText = `${opts.panchang.dateLabel} · ${sanitizedTithi} · संवत् ${opts.panchang.vikramSamvat}`;
  ctx.font = "bold 25px system-ui, sans-serif";
  const bannerBoxW = 900;
  const bannerBoxX = (1080 - bannerBoxW) / 2;
  const needsTwoLines = ctx.measureText(tithiBannerText).width > bannerBoxW - 60;
  const bannerBoxH = needsTwoLines ? 104 : 74;

  ctx.fillStyle = "rgba(0, 0, 0, 0.5)";
  ctx.beginPath();
  ctx.roundRect(bannerBoxX, 286, bannerBoxW, bannerBoxH, 32);
  ctx.fill();
  ctx.strokeStyle = "rgba(251, 191, 36, 0.7)";
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = "#fde68a";
  if (needsTwoLines) {
    wrapCenteredText(ctx, tithiBannerText, 540, 328, bannerBoxW - 56, 36);
  } else {
    ctx.fillText(tithiBannerText, 540, 333);
  }

  // 2. Deity Shringar Portrait Inside Golden Mandala Frame
  const img = await loadImageSafe(opts.imageSrc);
  const frameY = 415;
  const frameSize = 820;
  const frameX = (1080 - frameSize) / 2;

  ctx.save();
  ctx.shadowBlur = 45;
  ctx.shadowColor = "rgba(245, 158, 11, 0.55)";
  ctx.beginPath();
  ctx.roundRect(frameX, frameY, frameSize, frameSize, 44);
  ctx.clip();

  if (img) {
    const scale = Math.max(frameSize / img.width, frameSize / img.height);
    const drawW = img.width * scale;
    const drawH = img.height * scale;
    ctx.drawImage(
      img,
      frameX + (frameSize - drawW) / 2,
      frameY + (frameSize - drawH) / 2,
      drawW,
      drawH
    );
  } else {
    ctx.fillStyle = "#2c0b12";
    ctx.fillRect(frameX, frameY, frameSize, frameSize);
  }
  ctx.restore();

  ctx.strokeStyle = "#fbbf24";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(frameX, frameY, frameSize, frameSize, 44);
  ctx.stroke();

  // Deity & Completed Ritual Ribbon
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 44px Georgia, serif";
  ctx.fillText(opts.hindiDeityName || opts.deityName, 540, 1315);

  if (opts.ritualLabel) {
    ctx.fillStyle = "#34d399";
    ctx.font = "bold 30px system-ui, sans-serif";
    ctx.fillText(`✅ ${opts.ritualLabel}`, 540, 1372);
  }

  // Blessing Shloka Quote
  ctx.fillStyle = "rgba(255, 255, 255, 0.94)";
  ctx.font = "italic 34px Georgia, serif";
  const lastY = wrapCenteredText(
    ctx,
    '"कर्पूरगौरं करुणावतारं संसारसारं भुजगेन्द्रहारम्। सदा वसन्तं हृदयारविन्दे भवं भवानीसहितं नमामि॥"',
    540,
    1465,
    880,
    48
  );

  // Streak Badge
  if (opts.streakDays > 0) {
    const pillY = lastY + 55;
    ctx.fillStyle = "rgba(245, 158, 11, 0.25)";
    ctx.beginPath();
    ctx.roundRect(270, pillY, 540, 64, 32);
    ctx.fill();
    ctx.strokeStyle = "rgba(251, 191, 36, 0.8)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#fde68a";
    ctx.font = "bold 28px system-ui, sans-serif";
    ctx.fillText(`🔥 ${opts.streakDays}-Day Daily Sadhana Streak`, 540, pillY + 42);
  }

  // Footer CTA
  ctx.fillStyle = "#fbbf24";
  ctx.font = "bold 34px system-ui, sans-serif";
  ctx.fillText("🙏 Aaj Ke Darshan aur Online Puja Karein", 540, 1775);
  ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
  ctx.font = "600 28px system-ui, sans-serif";
  ctx.fillText("https://kailashmahadev.in/online-puja", 540, 1825);

  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), "image/png"));
}

export async function downloadOrShareAshirwadCard(
  opts: AshirwadCardOptions,
  mode: "download" | "whatsapp"
): Promise<boolean> {
  const blob = await generateAshirwadCardBlob(opts);
  const cleanTithi = formatPakshaTithi(opts.panchang.paksha, opts.panchang.tithi);
  const shareText = `🙏 ${opts.hindiDeityName || opts.deityName} (${cleanTithi}) ke Aaj ke Ashirwad Darshan — Kailash Mahadev Mandir, Agra:`;

  if (mode === "whatsapp") {
    await shareContentOrCard({
      title: "Kailash Mahadev Ashirwad Card",
      text: shareText,
      url: "https://kailashmahadev.in/online-puja",
      blob,
      fileName: `kailash-mahadev-ashirwad-${opts.panchang.dateIso}.png`,
      autoDownloadDesktop: true,
    });
    return true;
  }

  if (blob) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `kailash-mahadev-ashirwad-${opts.panchang.dateIso}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
  return Boolean(blob);
}
