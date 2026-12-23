import RealisticPujaCanvas, {
  type ActiveRitualEffect,
  type AppliedShringarState,
  type RealisticPujaCanvasProps,
  type ShivlingTargetCoords,
} from "@/components/darshan/RealisticPujaCanvas";

export type { ActiveRitualEffect, AppliedShringarState, ShivlingTargetCoords };

/**
 * Compatibility export delegating cleanly to the 60fps physics-based RealisticPujaCanvas
 * (zero 2D cartoon kalash cliparts).
 */
export const SanctumRitualCanvas = (
  props: RealisticPujaCanvasProps & { bellRinging?: boolean; damruShaking?: boolean; showKalash?: boolean }
) => {
  const { bellRinging: _b, damruShaking: _d, showKalash: _k, ...rest } = props;
  return <RealisticPujaCanvas {...rest} />;
};

export default SanctumRitualCanvas;
