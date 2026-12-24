import { useEffect, useRef, useState, type ReactNode } from "react";
import type { TempleDeity } from "@/lib/sanctumDeities";
import type { ShivlingTargetCoords } from "@/components/darshan/SanctumRitualCanvas";

interface AspectLockedStageProps {
  imageSrc: string;
  imageAlt: string;
  className?: string;
  maxImageHeightRatio?: number;
  featheredFrame?: boolean;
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
  featheredFrame = false,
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
      className={`relative w-full h-full min-h-[280px] flex items-center justify-center overflow-hidden bg-gradient-to-b from-[#3c1218] via-[#1b060a] to-[#2e0c12] transition-colors ${className}`}
    >
      {/* Full-Bleed Rich Sanctum Ambient Backdrop (Eliminates Harsh Black Bars) */}
      <img
        src={imageSrc}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full object-cover blur-xl scale-110 opacity-55 brightness-90 saturate-125"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_46%,rgba(251,191,36,0.22)_0%,rgba(74,16,24,0.45)_58%,rgba(18,4,8,0.82)_100%)]"
      />

      {/* Luminous Sacred 3D Aura Halo Behind Sanctum Vigraha / Shivlings */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute z-10 w-[85%] h-[85%] rounded-full bg-[radial-gradient(circle_at_center,rgba(251,191,36,0.34)_0%,rgba(245,158,11,0.14)_48%,transparent_75%)] blur-2xl animate-pulse"
      />

      {/* Pixel-Exact 3D-Elevated Luminous Sanctum Image + Aligned Canvas Stage */}
      <div
        style={{
          width: `${Math.round(boxW)}px`,
          height: `${Math.round(boxH)}px`,
          transform: "perspective(1100px) translateZ(10px)",
          maskImage: featheredFrame
            ? "linear-gradient(to bottom, transparent 0%, black 7%, black 93%, transparent 100%)"
            : undefined,
          WebkitMaskImage: featheredFrame
            ? "linear-gradient(to bottom, transparent 0%, black 7%, black 93%, transparent 100%)"
            : undefined,
        }}
        className={`relative z-20 shrink-0 overflow-hidden ${
          featheredFrame
            ? ""
            : "rounded-2xl ring-2 ring-amber-300/75 shadow-[0_22px_70px_rgba(245,158,11,0.35),0_12px_35px_rgba(0,0,0,0.45)]"
        }`}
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
          className="w-full h-full object-fill block select-none brightness-[1.07] contrast-[1.06] saturate-[1.14]"
        />
        {/* Crisp Sacred 3D Rim Gloss Without Shadowing the Deity */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_38%,rgba(255,251,235,0.08)_0%,transparent_65%)] ring-1 ring-inset ring-white/25"
        />
        {children}
      </div>

      {/* Full-Viewport Ambient Layer Above Sanctum Image (Pushp, Bilvapatra, Diya, Aarti Thali) */}
      {ambientChildren && (
        <div
          className="pointer-events-none absolute inset-0 z-30 overflow-hidden"
          style={{ transform: "perspective(1100px) translateZ(30px)" }}
        >
          {ambientChildren}
        </div>
      )}
    </div>
  );
};

export default AspectLockedStage;
