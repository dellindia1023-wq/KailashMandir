/**
 * Universal zero-cost sharing utility:
 * Uses Web Share API (including image Files on mobile) with automatic WhatsApp web fallback on desktop.
 */
export async function shareContentOrCard(options: {
  title: string;
  text: string;
  url?: string;
  blob?: Blob | null;
  fileName?: string;
  autoDownloadDesktop?: boolean;
}): Promise<"native" | "whatsapp" | "copied"> {
  const fullText = options.url && !options.text.includes(options.url)
    ? `${options.text} ${options.url}`
    : options.text;

  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      if (options.blob) {
        const file = new File(
          [options.blob],
          options.fileName || "kailash-mahadev-darshan.png",
          { type: options.blob.type || "image/png" }
        );
        if ((navigator as any).canShare?.({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: options.title,
            text: fullText,
          });
          return "native";
        }
      }

      await navigator.share({
        title: options.title,
        text: fullText,
        url: options.url,
      });
      return "native";
    } catch (err: any) {
      // If user explicitly cancelled the native sheet, do not force popup
      if (err?.name === "AbortError") {
        return "native";
      }
    }
  }

  if (options.blob && options.autoDownloadDesktop !== false && typeof document !== "undefined") {
    const objectUrl = URL.createObjectURL(options.blob);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = options.fileName || "kailash-mahadev-darshan.png";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 4000);
  }

  if (typeof window !== "undefined") {
    window.open(
      `https://wa.me/?text=${encodeURIComponent(fullText)}`,
      "_blank",
      "noopener,noreferrer"
    );
  }
  return "whatsapp";
}

export function getTempleWhatsAppChannelUrl(): string {
  const env = (import.meta as any).env || {};
  return (
    env.VITE_WHATSAPP_CHANNEL_URL ||
    env.NEXT_PUBLIC_WHATSAPP_CHANNEL_URL ||
    "https://whatsapp.com/channel/0029VaKailashMahadevAgra"
  );
}
