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
  const customTargets =
    Array.isArray(deity?.vigraha_targets) && deity.vigraha_targets.length > 0
      ? deity.vigraha_targets.slice(
          0,
          Math.max(1, Math.min(4, Number(deity.vigraha_count) || deity.vigraha_targets.length))
        )
      : null;

  if (customTargets && customTargets.length > 0) {
    const first = customTargets[0];
    const second = customTargets[1] || first;
    return {
      leftX: first.x,
      leftY: first.y,
      rightX: second.x,
      rightY: second.y,
      vigrahaCount: customTargets.length,
      vigrahaTargets: customTargets.map((t) => ({ x: t.x, y: t.y, scale: t.scale })),
    };
  }

  const lower = (photoUrl || "").toLowerCase();
  if (lower.includes("twin-shivling-shringar")) {
    return {
      leftX: 0.315,
      leftY: 0.345,
      rightX: 0.645,
      rightY: 0.355,
      vigrahaCount: 2,
      vigrahaTargets: [
        { x: 0.315, y: 0.345, scale: 0.94 },
        { x: 0.645, y: 0.355, scale: 0.94 },
      ],
    };
  }
  if (lower.includes("twin-shivling-abhishek")) {
    return {
      leftX: 0.255,
      leftY: 0.29,
      rightX: 0.705,
      rightY: 0.285,
      vigrahaCount: 2,
      vigrahaTargets: [
        { x: 0.255, y: 0.29, scale: 0.94 },
        { x: 0.705, y: 0.285, scale: 0.94 },
      ],
    };
  }

  const leftX = deity?.left_target_x ?? 0.5;
  const leftY = deity?.left_target_y ?? 0.35;
  const rightX = deity?.right_target_x ?? 0.5;
  const rightY = deity?.right_target_y ?? 0.35;
  const count = deity?.vigraha_count || (deity?.shrine_mode === "twin_abhishek" ? 2 : 1);
  return {
    leftX,
    leftY,
    rightX,
    rightY,
    vigrahaCount: count,
    vigrahaTargets:
      count >= 2
        ? [
            { x: leftX, y: leftY, scale: 0.94 },
            { x: rightX, y: rightY, scale: 0.94 },
          ]
        : [{ x: leftX, y: leftY, scale: 1 }],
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
        className="pointer-events-none absolute inset-0 w-full h-full object-cover blur-2xl scale-110 opacity-75 brightness-95 saturate-125"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_46%,rgba(251,191,36,0.28)_0%,rgba(92,22,28,0.42)_56%,rgba(22,6,8,0.78)_100%)]"
      />

      {/* Decorative Carved Garbhagriha Temple Pillars on Wide Screens when Photo is Centered */}
      <div
        aria-hidden="true"
        className="pointer-events-none hidden md:flex absolute inset-y-0 left-0 w-[12%] max-w-[140px] z-10 flex-col justify-between bg-gradient-to-r from-[#2c0b09]/95 via-[#5c1e12]/55 to-transparent border-r border-amber-400/20"
      >
        <div className="h-full w-full bg-[repeating-linear-gradient(180deg,rgba(245,158,11,0.1)_0px,rgba(245,158,11,0.1)_6px,transparent_6px,transparent_28px)] opacity-60" />
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none hidden md:flex absolute inset-y-0 right-0 w-[12%] max-w-[140px] z-10 flex-col justify-between bg-gradient-to-l from-[#2c0b09]/95 via-[#5c1e12]/55 to-transparent border-l border-amber-400/20"
      >
        <div className="h-full w-full bg-[repeating-linear-gradient(180deg,rgba(245,158,11,0.1)_0px,rgba(245,158,11,0.1)_6px,transparent_6px,transparent_28px)] opacity-60" />
      </div>

      {/* Luminous Sacred 3D Aura Halo Behind Sanctum Vigraha / Shivlings */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute z-10 w-[88%] h-[88%] rounded-full bg-[radial-gradient(circle_at_center,rgba(251,191,36,0.38)_0%,rgba(245,158,11,0.15)_48%,transparent_75%)] blur-2xl animate-pulse"
      />

      {/* Pixel-Exact 3D-Elevated Luminous Sanctum Image + Aligned Canvas Stage */}
      <div
        style={{
          width: `${Math.round(boxW)}px`,
          height: `${Math.round(boxH)}px`,
          transform: "perspective(1100px) translateZ(10px)",
        }}
        className={`relative z-20 shrink-0 overflow-hidden ${
          featheredFrame
            ? "rounded-xl shadow-[0_18px_55px_rgba(0,0,0,0.55)]"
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
          className="relative z-0 w-full h-full object-fill block select-none brightness-[1.07] contrast-[1.06] saturate-[1.14]"
        />
        {/* Soft Feathered Edge Blending Overlays (Avoids Chromium canvas clipping) */}
        {featheredFrame && (
          <>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-10 z-10 bg-gradient-to-b from-[#1a0508]/65 to-transparent"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-14 z-10 bg-gradient-to-t from-[#1a0508]/80 to-transparent"
            />
          </>
        )}
        {/* Crisp Sacred 3D Rim Gloss Without Shadowing the Deity */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 bg-[radial-gradient(circle_at_50%_38%,rgba(255,251,235,0.08)_0%,transparent_65%)] ring-1 ring-inset ring-white/25"
        />
        {/* Aligned Abhishek / Mala / Chandan / Prasad Layer Explicitly Seated Above Img */}
        <div className="pointer-events-none absolute inset-0 z-20">
          {children}
        </div>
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
