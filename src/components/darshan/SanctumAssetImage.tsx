import { useState, type ImgHTMLAttributes } from "react";

export type SanctumAssetFallbackKind =
  | "bell"
  | "flower"
  | "thali"
  | "shankh"
  | "diya"
  | "bhog"
  | "garland";

function makeSvgDataUri(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const FALLBACK_DATA_URIS: Record<SanctumAssetFallbackKind, string> = {
  bell: makeSvgDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 76"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fef08a"/><stop offset=".5" stop-color="#d97706"/><stop offset="1" stop-color="#78350f"/></linearGradient></defs><line x1="32" y1="0" x2="32" y2="14" stroke="#fbbf24" stroke-width="3"/><circle cx="32" cy="14" r="5" fill="#fbbf24"/><path d="M23 19C16 25 14 42 8 54H56C50 42 48 25 41 19Z" fill="url(#g)" stroke="#fef3c7" stroke-width="1.5"/><ellipse cx="32" cy="55" rx="25" ry="5.5" fill="#b45309"/><circle cx="32" cy="61" r="4.5" fill="#fef08a"/></svg>`
  ),
  flower: makeSvgDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="17" r="11" fill="#f97316"/><circle cx="46" cy="26" r="11" fill="#fb923c"/><circle cx="42" cy="43" r="11" fill="#ea580c"/><circle cx="22" cy="43" r="11" fill="#f97316"/><circle cx="18" cy="26" r="11" fill="#fb923c"/><circle cx="32" cy="31" r="9" fill="#fde047"/></svg>`
  ),
  thali: makeSvgDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><circle cx="40" cy="42" r="34" fill="#d97706" stroke="#fef08a" stroke-width="3"/><circle cx="40" cy="42" r="26" fill="#f59e0b"/><circle cx="26" cy="36" r="6" fill="#dc2626"/><circle cx="54" cy="36" r="6" fill="#fde047"/><circle cx="40" cy="56" r="6" fill="#fffbeb"/><ellipse cx="40" cy="42" rx="9" ry="6" fill="#78350f"/><path d="M40 24Q45 32 40 38Q35 32 40 24Z" fill="#fef08a"/></svg>`
  ),
  shankh: makeSvgDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><ellipse cx="34" cy="34" rx="20" ry="14" transform="rotate(-18 34 34)" fill="#fffbeb" stroke="#d97706" stroke-width="2"/><path d="M16 40Q26 22 48 26" fill="none" stroke="#f59e0b" stroke-width="2.5"/></svg>`
  ),
  diya: makeSvgDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M14 40C14 52 50 52 50 40Z" fill="#92400e" stroke="#fde047" stroke-width="2"/><ellipse cx="32" cy="40" rx="18" ry="6" fill="#f59e0b"/><path d="M32 14Q40 26 32 36Q24 26 32 14Z" fill="#f97316"/><path d="M32 20Q36 28 32 34Q28 28 32 20Z" fill="#fef08a"/></svg>`
  ),
  bhog: makeSvgDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><ellipse cx="40" cy="46" rx="34" ry="18" fill="#b45309" stroke="#fef08a" stroke-width="2.5"/><ellipse cx="40" cy="44" rx="28" ry="14" fill="#fbbf24"/><circle cx="28" cy="42" r="7" fill="#f97316"/><circle cx="40" cy="38" r="8" fill="#ea580c"/><circle cx="52" cy="43" r="7" fill="#facc15"/></svg>`
  ),
  garland: makeSvgDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><path d="M14 14C16 62 64 62 66 14" fill="none" stroke="#f97316" stroke-width="11" stroke-linecap="round"/><path d="M14 14C16 62 64 62 66 14" fill="none" stroke="#fde047" stroke-width="5" stroke-dasharray="6 8"/></svg>`
  ),
};

interface SanctumAssetImageProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, "onError"> {
  fallbackKind?: SanctumAssetFallbackKind;
}

/**
 * Resilient sanctum asset image that always uses a clean inline vector fallback if an external/static image fails,
 * ensuring browser broken-image icons and alt-text overlays never appear over the deity.
 */
export const SanctumAssetImage = ({
  src,
  fallbackKind = "flower",
  alt = "",
  ...rest
}: SanctumAssetImageProps) => {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const resolvedSrc =
    src && failedSrc !== src ? src : FALLBACK_DATA_URIS[fallbackKind];

  return (
    <img
      {...rest}
      src={resolvedSrc}
      alt={alt}
      loading="eager"
      decoding="async"
      draggable={false}
      onError={() => {
        if (src && failedSrc !== src) {
          setFailedSrc(src);
        }
      }}
    />
  );
};

export default SanctumAssetImage;
