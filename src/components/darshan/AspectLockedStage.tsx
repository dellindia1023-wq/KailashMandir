import { useEffect, useRef, useState, type ReactNode } from "react";
import type { TempleDeity } from "@/lib/sanctumDeities";
import type { ShivlingTargetCoords } from "@/components/darshan/SanctumRitualCanvas";

interface AspectLockedStageProps {
  imageSrc: string;
  imageAlt: string;
  className?: string;
  maxImageHeightRatio?: number;
  children?: ReactNode;
  ambientChildren?: ReactNode;
}

/**
 * Resolves exact crown coordinates tailored for the rendered photo so Kalash streams,
 * Tripundra, Lal Chandan, Bilvapatra & Pushpa Mala always land on the exact Shivlings.
 */
export function resolveTargetsForPhoto(
  deity: TempleDeity | null | undefined,
  photoUrl: string
): ShivlingTargetCoords {
  const lower = (photoUrl || "").toLowerCase();
  if (lower.includes("twin-shivling-shringar")) {
    return { leftX: 0.315, leftY: 0.345, rightX: 0.645, rightY: 0.355 };
  }
  if (lower.includes("twin-shivling-abhishek")) {
    return { leftX: 0.255, leftY: 0.29, rightX: 0.705, rightY: 0.285 };
  }
  return {
    leftX: deity?.left_target_x ?? 0.5,
    leftY: deity?.left_target_y ?? 0.35,
    rightX: deity?.right_target_x ?? 0.5,
    rightY: deity?.right_target_y ?? 0.35,
  };
}

/**
 * Measures the container and locks the deity image + aligned ritual canvas into the exact
 * natural aspect ratio box while filling outer edges with a subtle ambient blurred backdrop.
 */
export const AspectLockedStage = ({
  imageSrc,
  imageAlt,
  className = "",
  maxImageHeightRatio = 1,
  children,
  ambientChildren,
}: AspectLockedStageProps) => {
  const outerRef = useRef<HTMLDivElement | null>(null);
  const [imgRatio, setImgRatio] = useState<number>(() =>
    imageSrc.toLowerCase().includes("shringar") ? 1024 / 768 : 1024 / 980
  );
  const [stageSize, setStageSize] = useState<{ w: number; h: number }>({
    w: 440,
    h: 560,
  });

  useEffect(() => {
    const el = outerRef.current;
    if (!el) return;

    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 120) {
        setStageSize({ w: rect.width, h: rect.height });
      } else if (typeof window !== "undefined") {
        setStageSize({
          w: rect.width || window.innerWidth,
          h: Math.max(420, window.innerHeight * 0.68),
        });
      }
    };

    measure();
    const rafId = window.requestAnimationFrame(measure);
    const timerId = window.setTimeout(measure, 80);
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    window.addEventListener("resize", measure);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      ro?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  const usableH = stageSize.h * maxImageHeightRatio;
  const boxW = Math.max(240, Math.min(stageSize.w, usableH * imgRatio));
  const boxH = Math.max(220, boxW / imgRatio);

  return (
    <div
      ref={outerRef}
      className={`relative w-full h-full min-h-[280px] flex items-center justify-center overflow-hidden bg-amber-100/90 dark:bg-[#0e0306] transition-colors ${className}`}
    >
      {/* Full-Bleed Soft Ambient Backdrop (Light & Dark Theme Aware) */}
      <img
        src={imageSrc}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full object-cover blur-2xl scale-110 opacity-35 dark:opacity-45"
      />

      {/* Pixel-Exact Aspect-Locked Image + Aligned Canvas Stage */}
      <div
        style={{ width: `${Math.round(boxW)}px`, height: `${Math.round(boxH)}px` }}
        className="relative z-10 shrink-0 shadow-[0_8px_40px_rgba(0,0,0,0.35)] dark:shadow-[0_0_50px_rgba(0,0,0,0.7)] rounded-xl sm:rounded-2xl overflow-hidden"
      >
        <img
          src={imageSrc}
          alt={imageAlt}
          onLoad={(e) => {
            const { naturalWidth, naturalHeight } = e.currentTarget;
            if (naturalWidth > 0 && naturalHeight > 0) {
              setImgRatio(naturalWidth / naturalHeight);
            }
          }}
          className="w-full h-full object-fill block select-none"
        />
        {children}
      </div>

      {/* Subtle Sanctum Gradient + Full-Viewport Ambient Layer */}
      <div className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-b from-black/20 via-transparent to-black/65 dark:from-black/40 dark:to-black/80" />
      {ambientChildren}
    </div>
  );
};

export default AspectLockedStage;
