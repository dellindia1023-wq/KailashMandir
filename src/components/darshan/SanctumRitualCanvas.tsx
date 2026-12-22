import { useEffect, useRef } from "react";
import type { VedicRitualEffect } from "@/lib/vedicRitualSteps";

export type ActiveRitualEffect = VedicRitualEffect;

export interface ShivlingTargetCoords {
  leftX: number; // fraction 0..1
  leftY: number;
  rightX: number;
  rightY: number;
}

export interface AppliedShringarState {
  itra?: boolean;
  chandan?: boolean;
  lal_chandan?: boolean;
  bilvapatra?: boolean;
  pushpa_mala?: boolean;
  prashad?: boolean;
}

interface SanctumRitualCanvasProps {
  activeEffect: ActiveRitualEffect;
  aartiActive: boolean;
  diyaLit?: boolean;
  singleStream?: boolean;
  targets: ShivlingTargetCoords;
  appliedShringar?: AppliedShringarState;
  bellRinging?: boolean;
  damruShaking?: boolean;
  showKalash?: boolean;
  /** "aligned" draws target-locked liquid & shringar inside AspectLockedStage; "ambient" draws petals, Aarti & instruments full-viewport; "all" renders both */
  layerMode?: "all" | "aligned" | "ambient";
}

interface DropParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  kind:
    | "water"
    | "gangajal"
    | "milk"
    | "dahi"
    | "ghee"
    | "honey"
    | "sugar"
    | "bhasma"
    | "chandan"
    | "kumkum"
    | "mist"
    | "belpatra"
    | "rose"
    | "marigold"
    | "sparkle";
  angle: number;
  spin: number;
  swayOffset: number;
  tilt: number;
}

interface RippleRing {
  x: number;
  y: number;
  rx: number;
  alpha: number;
  color: string;
}

interface LiquidStyle {
  label: string;
  topRgba: string;
  midRgba: string;
  botRgba: string;
  highlightRgba: string;
  glowColor: string;
  rippleRgb: string;
  particleKind: DropParticle["kind"];
  streamWidthFactor: number;
  waveSpeed: number;
  sprayWidth: number;
  domeWashRgba: string;
  poolAlpha: number;
}

const LIQUID_STYLES: Record<string, LiquidStyle> = {
  jal: {
    label: "💧 Shuddhodaka Jal Snan",
    topRgba: "rgba(255, 255, 255, 0.42)",
    midRgba: "rgba(241, 245, 249, 0.28)",
    botRgba: "rgba(255, 255, 255, 0.14)",
    highlightRgba: "rgba(255, 255, 255, 0.65)",
    glowColor: "rgba(255, 255, 255, 0.45)",
    rippleRgb: "248, 250, 252",
    particleKind: "water",
    streamWidthFactor: 0.0046,
    waveSpeed: 4.5,
    sprayWidth: 0.14,
    domeWashRgba: "rgba(255, 255, 255, 0.18)",
    poolAlpha: 0.25,
  },
  doodh: {
    label: "🥛 Payah (Cow Milk) Snan",
    topRgba: "rgba(255, 255, 255, 0.94)",
    midRgba: "rgba(255, 253, 248, 0.86)",
    botRgba: "rgba(255, 255, 255, 0.65)",
    highlightRgba: "rgba(255, 255, 255, 0.98)",
    glowColor: "rgba(255, 255, 255, 0.68)",
    rippleRgb: "255, 255, 255",
    particleKind: "milk",
    streamWidthFactor: 0.0088,
    waveSpeed: 2.6,
    sprayWidth: 0.18,
    domeWashRgba: "rgba(255, 255, 255, 0.56)",
    poolAlpha: 0.58,
  },
  dahi: {
    label: "🥣 Dahi (Yogurt) Abhishek",
    topRgba: "rgba(255, 251, 235, 0.95)",
    midRgba: "rgba(254, 249, 219, 0.88)",
    botRgba: "rgba(255, 253, 240, 0.72)",
    highlightRgba: "rgba(255, 255, 255, 0.94)",
    glowColor: "rgba(254, 243, 199, 0.65)",
    rippleRgb: "254, 249, 225",
    particleKind: "dahi",
    streamWidthFactor: 0.0135,
    waveSpeed: 1.05,
    sprayWidth: 0.16,
    domeWashRgba: "rgba(254, 249, 225, 0.62)",
    poolAlpha: 0.64,
  },
  ghee: {
    label: "🧈 Go-Ghrit (Liquid Gold) Snan",
    topRgba: "rgba(254, 240, 138, 0.82)",
    midRgba: "rgba(245, 158, 11, 0.72)",
    botRgba: "rgba(251, 191, 36, 0.45)",
    highlightRgba: "rgba(254, 249, 195, 0.92)",
    glowColor: "rgba(250, 204, 21, 0.72)",
    rippleRgb: "253, 224, 71",
    particleKind: "ghee",
    streamWidthFactor: 0.0074,
    waveSpeed: 1.85,
    sprayWidth: 0.16,
    domeWashRgba: "rgba(251, 191, 36, 0.42)",
    poolAlpha: 0.45,
  },
  shahad: {
    label: "🍯 Madhu (Golden Honey) Snan",
    topRgba: "rgba(217, 119, 6, 0.88)",
    midRgba: "rgba(180, 83, 9, 0.78)",
    botRgba: "rgba(146, 64, 14, 0.56)",
    highlightRgba: "rgba(253, 186, 116, 0.86)",
    glowColor: "rgba(217, 119, 6, 0.65)",
    rippleRgb: "245, 158, 11",
    particleKind: "honey",
    streamWidthFactor: 0.011,
    waveSpeed: 0.9,
    sprayWidth: 0.14,
    domeWashRgba: "rgba(217, 119, 6, 0.46)",
    poolAlpha: 0.52,
  },
  sharkara: {
    label: "🍬 Sharkara (Mishri Crystals) Snan",
    topRgba: "rgba(255, 255, 255, 0.58)",
    midRgba: "rgba(254, 249, 231, 0.42)",
    botRgba: "rgba(255, 255, 255, 0.25)",
    highlightRgba: "rgba(255, 255, 255, 0.96)",
    glowColor: "rgba(255, 255, 255, 0.68)",
    rippleRgb: "255, 255, 255",
    particleKind: "sugar",
    streamWidthFactor: 0.0044,
    waveSpeed: 3.1,
    sprayWidth: 0.17,
    domeWashRgba: "rgba(255, 255, 255, 0.34)",
    poolAlpha: 0.38,
  },
  gangajal: {
    label: "✨ Pavitra Ganga Jal Snan",
    topRgba: "rgba(248, 250, 252, 0.52)",
    midRgba: "rgba(226, 232, 240, 0.34)",
    botRgba: "rgba(255, 255, 255, 0.18)",
    highlightRgba: "rgba(255, 255, 255, 0.85)",
    glowColor: "rgba(248, 250, 252, 0.65)",
    rippleRgb: "248, 250, 252",
    particleKind: "gangajal",
    streamWidthFactor: 0.0052,
    waveSpeed: 4.8,
    sprayWidth: 0.18,
    domeWashRgba: "rgba(248, 250, 252, 0.25)",
    poolAlpha: 0.32,
  },
};

function drawRealisticBilvapatra(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  angle: number,
  alpha: number,
  tilt = 1
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(1, Math.max(0.42, Math.abs(Math.cos(tilt))));
  ctx.globalAlpha = alpha;
  ctx.shadowBlur = 7;
  ctx.shadowColor = "rgba(0, 0, 0, 0.52)";
  ctx.shadowOffsetY = 2.5;

  const drawLeaflet = (lx: number, ly: number, rot: number, scale: number) => {
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rot);
    ctx.scale(scale, scale);

    // Rich botanical gradient with glossy emerald highlights
    const grad = ctx.createRadialGradient(-size * 0.16, -size * 0.68, 0.5, 0, -size * 0.58, size * 1.25);
    grad.addColorStop(0, "#bbf7d0");
    grad.addColorStop(0.28, "#22c55e");
    grad.addColorStop(0.68, "#15803d");
    grad.addColorStop(1, "#052e16");
    ctx.fillStyle = grad;

    ctx.beginPath();
    ctx.moveTo(0, 0);
    // Pointed ovate-lanceolate Bilva tip
    ctx.bezierCurveTo(size * 0.62, -size * 0.18, size * 0.58, -size * 0.88, 0, -size * 1.42);
    ctx.bezierCurveTo(-size * 0.58, -size * 0.88, -size * 0.62, -size * 0.18, 0, 0);
    ctx.fill();

    // Subtle sunlit cuticle sheen on left lobe
    const sheen = ctx.createLinearGradient(-size * 0.35, -size * 1.1, size * 0.2, -size * 0.2);
    sheen.addColorStop(0, "rgba(255, 255, 255, 0.28)");
    sheen.addColorStop(0.45, "rgba(255, 255, 255, 0.05)");
    sheen.addColorStop(1, "rgba(0, 0, 0, 0.14)");
    ctx.fillStyle = sheen;
    ctx.fill();

    // Fine serrated leaf outline
    ctx.strokeStyle = "rgba(5, 46, 22, 0.55)";
    ctx.lineWidth = Math.max(0.6, size * 0.05);
    ctx.stroke();

    // Central midrib & delicate branching lateral veins
    ctx.strokeStyle = "rgba(220, 252, 231, 0.72)";
    ctx.lineWidth = Math.max(0.8, size * 0.075);
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.04);
    ctx.lineTo(0, -size * 1.24);
    [-0.28, -0.52, -0.76, -0.98].forEach((vy) => {
      const span = (1.06 + vy) * size * 0.42;
      ctx.moveTo(0, vy * size);
      ctx.quadraticCurveTo(span * 0.55, (vy - 0.06) * size, span, (vy - 0.16) * size);
      ctx.moveTo(0, vy * size);
      ctx.quadraticCurveTo(-span * 0.55, (vy - 0.06) * size, -span, (vy - 0.16) * size);
    });
    ctx.stroke();
    ctx.restore();
  };

  // Natural curved petiole stem
  ctx.strokeStyle = "#166534";
  ctx.lineWidth = Math.max(1.6, size * 0.14);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, size * 0.56);
  ctx.quadraticCurveTo(size * 0.08, size * 0.25, 0, -size * 0.02);
  ctx.stroke();

  // Junction node + 3 authentic leaflets (middle noticeably longer)
  drawLeaflet(-size * 0.15, 0.02, -1.04, 0.8);
  drawLeaflet(size * 0.15, 0.02, 1.04, 0.8);
  drawLeaflet(0, -size * 0.08, 0, 1.15);

  ctx.fillStyle = "#dcfce7";
  ctx.beginPath();
  ctx.arc(0, -size * 0.02, Math.max(1.2, size * 0.1), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawRealisticFlower(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  angle: number,
  alpha: number,
  kind: "rose" | "marigold",
  tilt = 1
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(1, Math.max(0.48, Math.abs(Math.cos(tilt))));
  ctx.globalAlpha = alpha;
  ctx.shadowBlur = 6;
  ctx.shadowColor = "rgba(0, 0, 0, 0.48)";
  ctx.shadowOffsetY = 2;

  if (kind === "rose") {
    // Organic velvet crimson-pink Gulab petal with dewy rim highlight & base claw
    const grad = ctx.createRadialGradient(-size * 0.12, -size * 0.3, 0.5, 0, size * 0.05, size * 1.15);
    grad.addColorStop(0, "#fecdd3");
    grad.addColorStop(0.28, "#f43f5e");
    grad.addColorStop(0.72, "#be123c");
    grad.addColorStop(1, "#4c0519");
    ctx.fillStyle = grad;

    ctx.beginPath();
    ctx.moveTo(0, size * 0.62);
    ctx.bezierCurveTo(size * 0.96, size * 0.34, size * 1.08, -size * 0.48, size * 0.24, -size * 0.74);
    ctx.quadraticCurveTo(0, -size * 0.54, -size * 0.24, -size * 0.74);
    ctx.bezierCurveTo(-size * 1.08, -size * 0.48, -size * 0.96, size * 0.34, 0, size * 0.62);
    ctx.fill();

    // Subtle cream-yellow petal base claw
    ctx.fillStyle = "rgba(254, 240, 138, 0.36)";
    ctx.beginPath();
    ctx.ellipse(0, size * 0.48, size * 0.18, size * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();

    // Velvety edge highlight
    ctx.strokeStyle = "rgba(255, 228, 230, 0.55)";
    ctx.lineWidth = 0.85;
    ctx.stroke();
  } else {
    // Rich multi-tiered ruffled Genda (Marigold) blossom with ambient occlusion
    const ringSpecs = [
      { color: "#c2410c", radius: 0.46, count: 11 },
      { color: "#ea580c", radius: 0.38, count: 9 },
      { color: "#f59e0b", radius: 0.28, count: 7 },
      { color: "#fbbf24", radius: 0.19, count: 5 },
    ];
    ringSpecs.forEach((ring, rIdx) => {
      ctx.fillStyle = ring.color;
      for (let p = 0; p < ring.count; p++) {
        ctx.save();
        ctx.rotate((p * Math.PI * 2) / ring.count + rIdx * 0.34);
        ctx.beginPath();
        ctx.ellipse(0, size * ring.radius, size * (0.23 - rIdx * 0.03), size * (0.36 - rIdx * 0.04), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    });
    ctx.fillStyle = "#fef08a";
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.14, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawTripundraMark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scaleW: number,
  hasLalBindu: boolean
) {
  ctx.save();
  ctx.translate(x, y);
  const lineW = Math.max(24, scaleW * 0.088);
  const lineH = Math.max(2.8, scaleW * 0.0072);
  const gap = lineH * 2.15;

  ctx.shadowBlur = 9;
  ctx.shadowColor = "rgba(255, 251, 235, 0.75)";
  ctx.strokeStyle = "#fefce8";
  ctx.lineCap = "round";
  ctx.lineWidth = lineH;

  [-gap, 0, gap].forEach((dy) => {
    ctx.beginPath();
    ctx.moveTo(-lineW * 0.5, dy - 1.5);
    ctx.quadraticCurveTo(0, dy + 2.8, lineW * 0.5, dy - 1.5);
    ctx.stroke();
  });

  if (hasLalBindu) {
    ctx.shadowColor = "rgba(225, 29, 72, 0.9)";
    ctx.shadowBlur = 10;
    ctx.fillStyle = "#dc2626";
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(3.8, scaleW * 0.013), 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#fecdd3";
    ctx.beginPath();
    ctx.arc(-1, -1, Math.max(1.3, scaleW * 0.0045), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Draws a lush 3D-textured Genda (Marigold), Mogra (Jasmine) & Crimson Rose garland
 * wrapped cleanly around each Shivling / Vigraha base with natural depth and shadow.
 */
function drawRealisticPushpaMala(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scaleW: number,
  t: number
) {
  ctx.save();
  ctx.translate(x, y + scaleW * 0.036);

  const rx = Math.max(30, scaleW * 0.112);
  const ry = Math.max(24, scaleW * 0.094);

  // Soft natural drop shadow onto Shivling/Vigraha beneath garland
  ctx.strokeStyle = "rgba(0, 0, 0, 0.38)";
  ctx.lineWidth = Math.max(8, scaleW * 0.024);
  ctx.lineCap = "round";
  ctx.beginPath();
  for (let s = 0; s <= 28; s++) {
    const frac = s / 28;
    const angle = Math.PI * 0.05 + frac * Math.PI * 0.9;
    const px = -Math.cos(angle) * rx;
    const py = Math.sin(angle) * ry + 3;
    if (s === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  // Underlying fresh green foliage ribbon
  ctx.strokeStyle = "rgba(21, 128, 61, 0.85)";
  ctx.lineWidth = Math.max(3.5, scaleW * 0.011);
  ctx.beginPath();
  for (let s = 0; s <= 28; s++) {
    const frac = s / 28;
    const angle = Math.PI * 0.05 + frac * Math.PI * 0.9;
    const px = -Math.cos(angle) * rx;
    const py = Math.sin(angle) * ry;
    if (s === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  const drawRoseRosette = (r: number) => {
    const base = ctx.createRadialGradient(-r * 0.2, -r * 0.2, 0.5, 0, 0, r * 1.15);
    base.addColorStop(0, "#fda4af");
    base.addColorStop(0.45, "#e11d48");
    base.addColorStop(1, "#4c0519");
    ctx.fillStyle = base;
    for (let k = 0; k < 5; k++) {
      ctx.save();
      ctx.rotate((k * Math.PI * 2) / 5);
      ctx.beginPath();
      ctx.ellipse(r * 0.28, 0, r * 0.62, r * 0.48, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = "#9f1239";
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.38, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 228, 230, 0.65)";
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.22, 0.2, Math.PI * 1.5);
    ctx.stroke();
  };

  const drawMarigoldPuff = (r: number, saffronTone = false) => {
    const layers = saffronTone
      ? ["#b45309", "#ea580c", "#f97316", "#fbbf24"]
      : ["#b45309", "#d97706", "#f59e0b", "#fef08a"];
    layers.forEach((col, li) => {
      const n = 9 - li * 2;
      const scale = 1 - li * 0.21;
      ctx.fillStyle = col;
      for (let p = 0; p < n; p++) {
        ctx.save();
        ctx.rotate((p * Math.PI * 2) / n + li * 0.4);
        ctx.beginPath();
        ctx.ellipse(0, r * 0.42 * scale, r * 0.34 * scale, r * 0.5 * scale, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    });
  };

  // Overlapping natural flowers along draped catenary
  const blossomCount = 21;
  for (let i = 0; i < blossomCount; i++) {
    const frac = i / (blossomCount - 1);
    const angle = Math.PI * 0.04 + frac * Math.PI * 0.92;
    const jitter = Math.sin(i * 2.7) * 1.4;
    const bx = -Math.cos(angle) * (rx + jitter * 0.4);
    const by = Math.sin(angle) * ry + jitter + Math.sin(t * 0.7 + i) * 0.45;
    const flowerR = Math.max(4.6, scaleW * 0.0145);

    ctx.save();
    ctx.translate(bx, by);
    ctx.shadowBlur = 7;
    ctx.shadowColor = "rgba(0, 0, 0, 0.58)";
    ctx.shadowOffsetY = 2;

    if (i === Math.floor(blossomCount / 2)) {
      // Auspicious Center Floral Padak: Bilva leaves + layered Crimson Rose + Mogra tassel
      ctx.fillStyle = "#15803d";
      ctx.beginPath();
      ctx.ellipse(-flowerR * 1.35, -flowerR * 0.2, flowerR * 0.85, flowerR * 0.42, -0.45, 0, Math.PI * 2);
      ctx.ellipse(flowerR * 1.35, -flowerR * 0.2, flowerR * 0.85, flowerR * 0.42, 0.45, 0, Math.PI * 2);
      ctx.fill();

      drawRoseRosette(flowerR * 1.32);

      // Tiny hanging Mogra & Marigold tassel below center
      ctx.fillStyle = "#f8fafc";
      ctx.beginPath();
      ctx.arc(0, flowerR * 1.55, flowerR * 0.32, 0, Math.PI * 2);
      ctx.arc(0, flowerR * 2.05, flowerR * 0.26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#e11d48";
      ctx.beginPath();
      ctx.arc(0, flowerR * 2.55, flowerR * 0.34, 0, Math.PI * 2);
      ctx.fill();
    } else if (i % 5 === 2) {
      // Fragrant white Mogra jasmine rosette cluster
      ctx.fillStyle = "#ffffff";
      [
        [0, 0],
        [-flowerR * 0.45, -flowerR * 0.3],
        [flowerR * 0.45, -flowerR * 0.3],
        [-flowerR * 0.32, flowerR * 0.38],
        [flowerR * 0.32, flowerR * 0.38],
      ].forEach(([mx, my], idx) => {
        ctx.fillStyle = idx === 0 ? "#fef9c3" : "#f8fafc";
        ctx.beginPath();
        ctx.arc(mx, my, flowerR * 0.42, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (i % 3 === 1) {
      drawRoseRosette(flowerR * 0.92);
    } else {
      drawMarigoldPuff(flowerR * 1.05, i % 2 === 0);
    }
    ctx.restore();
  }

  ctx.restore();
}

export const SanctumRitualCanvas = ({
  activeEffect,
  aartiActive,
  diyaLit = true,
  singleStream = false,
  targets,
  appliedShringar,
  bellRinging = false,
  damruShaking = false,
  showKalash = true,
  layerMode = "all",
}: SanctumRitualCanvasProps) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<DropParticle[]>([]);
  const ripplesRef = useRef<RippleRing[]>([]);
  const effectRef = useRef<ActiveRitualEffect>(activeEffect);
  const aartiRef = useRef(aartiActive || activeEffect === "maha_aarti");
  const diyaRef = useRef(diyaLit);
  const singleRef = useRef(singleStream);
  const targetsRef = useRef(targets);
  const shringarRef = useRef(appliedShringar);
  const layerModeRef = useRef(layerMode);

  useEffect(() => {
    effectRef.current = activeEffect;
    aartiRef.current = aartiActive || activeEffect === "maha_aarti";
  }, [activeEffect, aartiActive]);

  useEffect(() => {
    diyaRef.current = diyaLit;
  }, [diyaLit]);

  useEffect(() => {
    singleRef.current = singleStream;
  }, [singleStream]);

  useEffect(() => {
    targetsRef.current = targets;
  }, [targets]);

  useEffect(() => {
    shringarRef.current = appliedShringar;
  }, [appliedShringar]);

  useEffect(() => {
    layerModeRef.current = layerMode;
  }, [layerMode]);

  // Zero-delay instant shower burst immediately inside visible view
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !activeEffect) return;
    const mode = layerModeRef.current;
    if (mode === "aligned") return; // Petals/leaves shower on ambient/all layer for instant full-screen view

    const w = canvas.width || 400;
    const h = canvas.height || 520;

    if (
      activeEffect === "belpatra" ||
      activeEffect === "bilvapatra" ||
      activeEffect === "bhasma_belpatra"
    ) {
      for (let i = 0; i < 34; i++) {
        particlesRef.current.push({
          x: w * (0.12 + Math.random() * 0.76),
          // Immediate visible burst across top 35% of screen -> ZERO wait!
          y: Math.random() * h * 0.36,
          vx: (Math.random() - 0.5) * 0.9,
          vy: 1.7 + Math.random() * 1.6,
          size: 9 + Math.random() * 6,
          alpha: 0.98,
          life: 0,
          maxLife: 165 + Math.random() * 65,
          kind: "belpatra",
          angle: Math.random() * Math.PI * 2,
          spin: (Math.random() - 0.5) * 0.055,
          swayOffset: Math.random() * 10,
          tilt: Math.random() * Math.PI,
        });
      }
    }

    if (
      activeEffect === "pushp" ||
      activeEffect === "pushpa_mala" ||
      activeEffect === "deep_pushp"
    ) {
      for (let i = 0; i < 46; i++) {
        particlesRef.current.push({
          x: w * (0.08 + Math.random() * 0.84),
          y: Math.random() * h * 0.38,
          vx: (Math.random() - 0.5) * 1.1,
          vy: 1.8 + Math.random() * 1.7,
          size: 7 + Math.random() * 6,
          alpha: 0.98,
          life: 0,
          maxLife: 175 + Math.random() * 70,
          kind: i % 3 === 0 ? "marigold" : "rose",
          angle: Math.random() * Math.PI * 2,
          spin: (Math.random() - 0.5) * 0.06,
          swayOffset: Math.random() * 10,
          tilt: Math.random() * Math.PI,
        });
      }
    }

    if (activeEffect === "chandan" || activeEffect === "lal_chandan") {
      const kind = activeEffect === "lal_chandan" ? "kumkum" : "chandan";
      for (let i = 0; i < 36; i++) {
        particlesRef.current.push({
          x: w * (0.2 + Math.random() * 0.6),
          y: Math.random() * h * 0.28,
          vx: (Math.random() - 0.5) * 0.6,
          vy: 1.4 + Math.random() * 1.2,
          size: 3 + Math.random() * 3.5,
          alpha: 0.92,
          life: 0,
          maxLife: 120,
          kind,
          angle: 0,
          spin: 0,
          swayOffset: Math.random() * 6,
          tilt: 0,
        });
      }
    }
  }, [activeEffect]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = parent.getBoundingClientRect();
      canvas.width = Math.max(240, Math.round(rect.width * dpr));
      canvas.height = Math.max(240, Math.round(rect.height * dpr));
    };

    resize();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;
    if (ro && canvas.parentElement) ro.observe(canvas.parentElement);

    let rafId = 0;
    let tick = 0;

    const renderFrame = () => {
      tick += 1;
      let ctx: CanvasRenderingContext2D | null = null;
      try {
        ctx = canvas.getContext("2d");
      } catch {
        ctx = null;
      }
      if (!ctx) return;

      const w = canvas.width;
      const h = canvas.height;
      const t = tick * 0.05;
      const mode = layerModeRef.current;
      const drawAligned = mode === "all" || mode === "aligned";
      const drawAmbient = mode === "all" || mode === "ambient";

      const tgt = targetsRef.current;
      const leftX = tgt.leftX * w;
      const leftY = tgt.leftY * h;
      const rightX = tgt.rightX * w;
      const rightY = tgt.rightY * h;
      const activePoints = singleRef.current
        ? [{ x: leftX, y: leftY }]
        : [
            { x: leftX, y: leftY },
            { x: rightX, y: rightY },
          ];

      ctx.clearRect(0, 0, w, h);

      const eff = effectRef.current;
      const liquidStyle = eff ? LIQUID_STYLES[eff] : undefined;

      // ─── ALIGNED LAYER: EXACT SHIVLING CROWN LIQUID CASCADES & SEQUENTIAL SHRINGAR ───
      if (drawAligned) {
        const shringar = shringarRef.current;
        if (shringar?.itra || eff === "itra") {
          activePoints.forEach((pt) => {
            const halo = ctx.createRadialGradient(pt.x, pt.y, 4, pt.x, pt.y, w * 0.22);
            halo.addColorStop(0, "rgba(253, 224, 71, 0.22)");
            halo.addColorStop(0.5, "rgba(244, 114, 182, 0.14)");
            halo.addColorStop(1, "rgba(0,0,0,0)");
            ctx.fillStyle = halo;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, w * 0.22, 0, Math.PI * 2);
            ctx.fill();
          });
        }

        if (shringar?.chandan || shringar?.lal_chandan || eff === "chandan" || eff === "lal_chandan") {
          const showLal = Boolean(shringar?.lal_chandan || eff === "lal_chandan");
          activePoints.forEach((pt) => {
            drawTripundraMark(ctx, pt.x, pt.y, w, showLal);
          });
        }

        if (shringar?.bilvapatra || eff === "bilvapatra") {
          activePoints.forEach((pt, idx) => {
            drawRealisticBilvapatra(
              ctx,
              pt.x - w * 0.022,
              pt.y - h * 0.04,
              Math.max(10, w * 0.024),
              -0.35 + idx * 0.2,
              0.96,
              0.2
            );
            drawRealisticBilvapatra(
              ctx,
              pt.x + w * 0.026,
              pt.y - h * 0.028,
              Math.max(9, w * 0.021),
              0.42,
              0.94,
              0.1
            );
          });
        }

        if (shringar?.pushpa_mala || eff === "pushpa_mala") {
          activePoints.forEach((pt) => {
            drawRealisticPushpaMala(ctx, pt.x, pt.y, w, t);
          });
        }

        if (liquidStyle) {
          const pourPoints = singleRef.current
            ? [{ sx: leftX - w * 0.022, sy: Math.max(h * 0.09, leftY - h * 0.22), tx: leftX, ty: leftY }]
            : [
                { sx: leftX - w * 0.024, sy: Math.max(h * 0.09, leftY - h * 0.22), tx: leftX, ty: leftY },
                { sx: rightX - w * 0.024, sy: Math.max(h * 0.09, rightY - h * 0.22), tx: rightX, ty: rightY },
              ];

          pourPoints.forEach((p, idx) => {
            // Subtle natural wet sheen hugging the Shivling crown without hiding flowers/Shivling
            const domeGlow = ctx.createRadialGradient(p.tx, p.ty + h * 0.02, 2, p.tx, p.ty + h * 0.03, w * liquidStyle.sprayWidth);
            domeGlow.addColorStop(0, liquidStyle.domeWashRgba);
            domeGlow.addColorStop(0.55, liquidStyle.botRgba);
            domeGlow.addColorStop(1, "rgba(0,0,0,0)");
            ctx.fillStyle = domeGlow;
            ctx.beginPath();
            ctx.arc(p.tx, p.ty + h * 0.02, w * liquidStyle.sprayWidth, 0, Math.PI * 2);
            ctx.fill();

            ctx.save();
            const grad = ctx.createLinearGradient(p.sx, p.sy, p.tx, p.ty + h * 0.16);
            grad.addColorStop(0, liquidStyle.topRgba);
            grad.addColorStop(0.55, liquidStyle.midRgba);
            grad.addColorStop(1, liquidStyle.botRgba);

            // 11 delicate semi-transparent feathery fluid filaments (photorealistic waterfall sheet)
            const filamentOffsets = [-0.028, -0.022, -0.016, -0.01, -0.005, 0, 0.005, 0.01, 0.016, 0.022, 0.028];
            filamentOffsets.forEach((spread, rIdx) => {
              const wave = Math.sin(t * liquidStyle.waveSpeed + idx * 1.4 + rIdx * 0.75) * (w * 0.004);
              const flutter = Math.cos(t * (liquidStyle.waveSpeed * 1.3) + rIdx * 1.1) * (w * 0.0022);
              ctx.strokeStyle = rIdx % 2 === 0 ? grad : liquidStyle.highlightRgba;
              ctx.globalAlpha = rIdx === 5 ? Math.min(0.96, liquidStyle.poolAlpha + 0.35) : rIdx % 2 === 0 ? Math.min(0.88, liquidStyle.poolAlpha + 0.22) : 0.46;
              ctx.lineCap = "round";
              ctx.lineWidth = Math.max(1.4, w * liquidStyle.streamWidthFactor * (rIdx === 5 ? 1.55 : 0.85));
              ctx.beginPath();
              ctx.moveTo(p.sx + spread * w * 0.25, p.sy);
              ctx.quadraticCurveTo(
                p.sx + w * 0.012 + wave,
                (p.sy + p.ty) * 0.54,
                p.tx + spread * w * 0.48 + flutter,
                p.ty
              );
              ctx.quadraticCurveTo(
                p.tx + spread * w * 1.85 + wave,
                p.ty + h * 0.075,
                p.tx + spread * w * 2.15,
                p.ty + h * 0.155
              );
              ctx.stroke();
            });
            ctx.restore();

            // Fine natural micro-spray mist droplets (NOT giant bright confetti blobs)
            for (let d = 0; d < 2; d++) {
              const burstAngle = -Math.PI + Math.random() * Math.PI * 2;
              particlesRef.current.push({
                x: p.tx + (Math.random() - 0.5) * w * 0.05,
                y: p.ty + (Math.random() - 0.5) * h * 0.025,
                vx: Math.cos(burstAngle) * (0.9 + Math.random() * 1.9),
                vy: Math.sin(burstAngle) * (0.6 + Math.random() * 1.4) - 0.3,
                size: 1.0 + Math.random() * 1.4,
                alpha: 0.65,
                life: 0,
                maxLife: 18 + Math.random() * 14,
                kind: liquidStyle.particleKind,
                angle: 0,
                spin: 0,
                swayOffset: 0,
                tilt: 0,
              });
            }

            if (tick % 9 === idx * 4) {
              ripplesRef.current.push({
                x: p.tx,
                y: p.ty + h * 0.08,
                rx: w * 0.035,
                alpha: 0.58,
                color: liquidStyle.rippleRgb,
              });
            }
          });
        }

        // Jalahari ripples rendered inside aligned coordinate box
        for (let i = ripplesRef.current.length - 1; i >= 0; i--) {
          const rp = ripplesRef.current[i];
          rp.rx += w * 0.0024;
          rp.alpha -= 0.02;
          if (rp.alpha <= 0) {
            ripplesRef.current.splice(i, 1);
            continue;
          }
          ctx.save();
          ctx.strokeStyle = `rgba(${rp.color}, ${rp.alpha.toFixed(2)})`;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.ellipse(rp.x, rp.y, rp.rx, rp.rx * 0.52, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      // ─── AMBIENT LAYER: SHOWERING LEAVES, PETALS, ROTATING AARTI & PARTICLES ───
      if (drawAmbient) {
        if (eff === "itra" && tick % 2 === 0) {
          particlesRef.current.push({
            x: w * (0.25 + Math.random() * 0.5),
            y: h * (0.35 + Math.random() * 0.3),
            vx: (Math.random() - 0.5) * 0.6,
            vy: -0.8 - Math.random() * 0.7,
            size: 2.5 + Math.random() * 3.5,
            alpha: 0.88,
            life: 0,
            maxLife: 70,
            kind: "mist",
            angle: 0,
            spin: 0,
            swayOffset: Math.random() * 5,
            tilt: 0,
          });
        }

        if ((eff === "belpatra" || eff === "bilvapatra" || eff === "bhasma_belpatra") && tick % 4 === 0) {
          particlesRef.current.push({
            x: w * (0.1 + Math.random() * 0.8),
            y: -12,
            vx: (Math.random() - 0.5) * 0.7,
            vy: 1.7 + Math.random() * 1.4,
            size: 9 + Math.random() * 5,
            alpha: 0.96,
            life: 0,
            maxLife: 160,
            kind: eff === "bhasma_belpatra" && Math.random() < 0.35 ? "bhasma" : "belpatra",
            angle: Math.random() * Math.PI * 2,
            spin: (Math.random() - 0.5) * 0.055,
            swayOffset: Math.random() * 10,
            tilt: Math.random() * Math.PI,
          });
        }

        if ((eff === "pushp" || eff === "pushpa_mala" || eff === "deep_pushp") && tick % 3 === 0) {
          particlesRef.current.push({
            x: w * (0.06 + Math.random() * 0.88),
            y: -12,
            vx: (Math.random() - 0.5) * 0.9,
            vy: 1.8 + Math.random() * 1.5,
            size: 7 + Math.random() * 5.5,
            alpha: 0.96,
            life: 0,
            maxLife: 165,
            kind: Math.random() < 0.4 ? "marigold" : "rose",
            angle: Math.random() * Math.PI * 2,
            spin: (Math.random() - 0.5) * 0.055,
            swayOffset: Math.random() * 10,
            tilt: Math.random() * Math.PI,
          });
        }

        if (eff === "prashad" && tick % 6 === 0) {
          particlesRef.current.push({
            x: w * 0.5 + (Math.random() - 0.5) * w * 0.16,
            y: h * 0.72,
            vx: (Math.random() - 0.5) * 0.4,
            vy: -0.9 - Math.random() * 0.7,
            size: 2.2 + Math.random() * 2.5,
            alpha: 0.75,
            life: 0,
            maxLife: 65,
            kind: "sparkle",
            angle: 0,
            spin: 0,
            swayOffset: Math.random() * 5,
            tilt: 0,
          });
        }

        if (diyaRef.current && tick % 18 === 0) {
          particlesRef.current.push({
            x: w * (0.2 + Math.random() * 0.6),
            y: h * (0.25 + Math.random() * 0.55),
            vx: (Math.random() - 0.5) * 0.3,
            vy: -0.45 - Math.random() * 0.5,
            size: 1.8 + Math.random() * 2.2,
            alpha: 0.75,
            life: 0,
            maxLife: 55,
            kind: "sparkle",
            angle: 0,
            spin: 0,
            swayOffset: 0,
            tilt: 0,
          });
        }
      }

      // Draw & update particles belonging to this canvas layer
      for (let i = particlesRef.current.length - 1; i >= 0; i--) {
        const pt = particlesRef.current[i];
        pt.life += 1;
        if (pt.life >= pt.maxLife || pt.y > h + 30) {
          particlesRef.current.splice(i, 1);
          continue;
        }

        if (
          pt.kind === "water" ||
          pt.kind === "gangajal" ||
          pt.kind === "milk" ||
          pt.kind === "dahi" ||
          pt.kind === "ghee" ||
          pt.kind === "honey" ||
          pt.kind === "sugar"
        ) {
          pt.vy += 0.14;
        } else if (pt.kind === "belpatra" || pt.kind === "rose" || pt.kind === "marigold") {
          pt.x += Math.sin(t + pt.swayOffset) * 0.7;
          pt.tilt += 0.04;
        } else if (pt.kind === "mist") {
          pt.x += Math.sin(t * 0.8 + pt.swayOffset) * 0.5;
        }

        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.angle += pt.spin;

        const fadeRatio = 1 - Math.max(0, (pt.life - pt.maxLife * 0.75) / (pt.maxLife * 0.25));
        const a = Math.max(0, pt.alpha * fadeRatio);

        if (pt.kind === "water") {
          ctx.fillStyle = `rgba(255, 255, 255, ${(a * 0.68).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
          ctx.fill();
        } else if (pt.kind === "gangajal") {
          ctx.fillStyle = `rgba(248, 250, 252, ${(a * 0.78).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
          ctx.fill();
        } else if (pt.kind === "milk") {
          ctx.fillStyle = `rgba(255, 255, 255, ${(a * 0.82).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size * 1.1, 0, Math.PI * 2);
          ctx.fill();
        } else if (pt.kind === "dahi") {
          ctx.fillStyle = `rgba(255, 252, 235, ${(a * 0.85).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size * 1.2, 0, Math.PI * 2);
          ctx.fill();
        } else if (pt.kind === "ghee") {
          ctx.fillStyle = `rgba(253, 224, 71, ${(a * 0.75).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
          ctx.fill();
        } else if (pt.kind === "honey") {
          ctx.fillStyle = `rgba(217, 119, 6, ${(a * 0.75).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
          ctx.fill();
        } else if (pt.kind === "sugar") {
          ctx.fillStyle = `rgba(255, 255, 255, ${(a * 0.92).toFixed(2)})`;
          ctx.save();
          ctx.translate(pt.x, pt.y);
          ctx.rotate(pt.life * 0.15);
          ctx.fillRect(-pt.size * 0.45, -pt.size * 0.45, pt.size * 0.9, pt.size * 0.9);
          ctx.restore();
        } else if (pt.kind === "mist") {
          ctx.fillStyle = `rgba(249, 168, 212, ${(a * 0.72).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
          ctx.fill();
        } else if (pt.kind === "chandan") {
          ctx.fillStyle = `rgba(254, 249, 195, ${a.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
          ctx.fill();
        } else if (pt.kind === "kumkum") {
          ctx.fillStyle = `rgba(225, 29, 72, ${a.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
          ctx.fill();
        } else if (pt.kind === "bhasma") {
          ctx.fillStyle = `rgba(248, 250, 252, ${(a * 0.85).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 2.2, 0, Math.PI * 2);
          ctx.fill();
        } else if (pt.kind === "sparkle") {
          ctx.fillStyle = `rgba(253, 224, 71, ${a.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
          ctx.fill();
        } else if (pt.kind === "belpatra") {
          drawRealisticBilvapatra(ctx, pt.x, pt.y, pt.size, pt.angle, a, pt.tilt);
        } else if (pt.kind === "rose" || pt.kind === "marigold") {
          drawRealisticFlower(ctx, pt.x, pt.y, pt.size, pt.angle, a, pt.kind, pt.tilt);
        }
      }

      // Rotating 5-Flame Brass Panchaarti Thali
      if (drawAmbient && aartiRef.current) {
        const orbitAngle = t * 0.92;
        const ax = w * 0.5 + Math.cos(orbitAngle) * (w * 0.24);
        const ay = h * 0.44 + Math.sin(orbitAngle) * (h * 0.17);
        const thaliR = Math.max(26, Math.min(w, h) * 0.068);

        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const fireGlow = ctx.createRadialGradient(ax, ay, 2, ax, ay, thaliR * 3.6);
        fireGlow.addColorStop(0, "rgba(251, 191, 36, 0.6)");
        fireGlow.addColorStop(0.5, "rgba(249, 115, 22, 0.24)");
        fireGlow.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = fireGlow;
        ctx.beginPath();
        ctx.arc(ax, ay, thaliR * 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.save();
        ctx.translate(ax, ay);
        const plateGrad = ctx.createRadialGradient(0, 0, thaliR * 0.1, 0, 0, thaliR);
        plateGrad.addColorStop(0, "#fef08a");
        plateGrad.addColorStop(0.6, "#d97706");
        plateGrad.addColorStop(0.9, "#92400e");
        plateGrad.addColorStop(1, "#f59e0b");
        ctx.fillStyle = plateGrad;
        ctx.beginPath();
        ctx.arc(0, 0, thaliR, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#fde68a";
        ctx.lineWidth = 2;
        ctx.stroke();

        for (let f = 0; f < 5; f++) {
          const fa = (f * Math.PI * 2) / 5 + t * 0.35;
          const fx = Math.cos(fa) * (thaliR * 0.65);
          const fy = Math.sin(fa) * (thaliR * 0.65);
          const flicker = 1 + Math.sin(t * 6.5 + f) * 0.16;

          ctx.fillStyle = "#f97316";
          ctx.beginPath();
          ctx.ellipse(fx, fy - 2, 4.5, 7 * flicker, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = "#fef9c3";
          ctx.beginPath();
          ctx.ellipse(fx, fy - 1, 2.2, 4 * flicker, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => {
      cancelAnimationFrame(rafId);
      ro?.disconnect();
    };
  }, []);

  const isLiquidAlignedStage =
    (layerMode === "all" || layerMode === "aligned") &&
    Boolean(activeEffect && LIQUID_STYLES[activeEffect]);
  const showAlignedKalash = showKalash !== false && isLiquidAlignedStage;
  const showAmbientOverlays = layerMode === "all" || layerMode === "ambient";
  const kalashTargets = singleStream ? [targets.leftX] : [targets.leftX, targets.rightX];
  const activeLiquidStyle = activeEffect ? LIQUID_STYLES[activeEffect] : undefined;
  const bellVisualActive = bellRinging || aartiActive || activeEffect === "maha_aarti";
  const damruVisualActive = damruShaking || aartiActive || activeEffect === "maha_aarti";
  const showBhogThali = isLiquidAlignedStage === false && (layerMode === "all" || layerMode === "aligned") && (activeEffect === "prashad" || appliedShringar?.prashad);

  return (
    <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
      {/* Visible Ornate Brass Temple Ghanta & Shiv Damru (Ambient / Full layer) */}
      {showAmbientOverlays && (
        <>
          <div className="absolute top-2 left-3 sm:top-3 sm:left-5 flex flex-col items-center">
            {bellVisualActive && (
              <span className="absolute inset-0 -m-2 rounded-full border-2 border-amber-300/70 animate-sound-ripple" />
            )}
            <div
              className={`transition-transform ${
                bellVisualActive ? "animate-ghanta-swing drop-shadow-[0_0_16px_rgba(251,191,36,0.95)]" : "opacity-85"
              }`}
            >
              <svg viewBox="0 0 64 76" className="w-10 h-12 sm:w-12 sm:h-14">
                <defs>
                  <linearGradient id="ghanta-brass" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#fef08a" />
                    <stop offset="50%" stopColor="#f59e0b" />
                    <stop offset="100%" stopColor="#78350f" />
                  </linearGradient>
                </defs>
                <line x1="32" y1="0" x2="32" y2="12" stroke="#fde68a" strokeWidth="3" />
                <circle cx="32" cy="14" r="5" fill="#d97706" stroke="#fef08a" strokeWidth="1.5" />
                <path
                  d="M22 20 C22 16, 42 16, 42 20 L50 54 C52 58, 12 58, 14 54 Z"
                  fill="url(#ghanta-brass)"
                  stroke="#fef08a"
                  strokeWidth="1.6"
                />
                <ellipse cx="32" cy="56" rx="19" ry="4.5" fill="#92400e" stroke="#fde68a" strokeWidth="1.4" />
                <circle cx="32" cy="60" r="4.5" fill="#fef08a" />
              </svg>
            </div>
          </div>

          <div className="absolute top-3 right-3 sm:top-4 sm:right-5 flex flex-col items-center">
            {damruVisualActive && (
              <span className="absolute inset-0 -m-2 rounded-full border-2 border-orange-400/75 animate-sound-ripple" />
            )}
            <div
              className={`transition-transform ${
                damruVisualActive ? "animate-damru-shake drop-shadow-[0_0_16px_rgba(249,115,22,0.95)]" : "opacity-85"
              }`}
            >
              <svg viewBox="0 0 64 56" className="w-10 h-10 sm:w-12 sm:h-12">
                <defs>
                  <linearGradient id="damru-wood" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#fb923c" />
                    <stop offset="50%" stopColor="#b91c1c" />
                    <stop offset="100%" stopColor="#450a0a" />
                  </linearGradient>
                </defs>
                <polygon points="10,12 32,28 10,44" fill="url(#damru-wood)" stroke="#fde68a" strokeWidth="1.6" />
                <polygon points="54,12 32,28 54,44" fill="url(#damru-wood)" stroke="#fde68a" strokeWidth="1.6" />
                <ellipse cx="10" cy="28" rx="4" ry="16" fill="#fef3c7" stroke="#f59e0b" strokeWidth="1.6" />
                <ellipse cx="54" cy="28" rx="4" ry="16" fill="#fef3c7" stroke="#f59e0b" strokeWidth="1.6" />
                <rect x="29" y="23" width="6" height="10" rx="2" fill="#f59e0b" stroke="#fef08a" strokeWidth="1.2" />
                <path d="M32 23 Q22 8 18 14" fill="none" stroke="#fde68a" strokeWidth="1.4" />
                <circle cx="18" cy="14" r="3" fill="#fef08a" />
                <path d="M32 33 Q42 48 46 42" fill="none" stroke="#fde68a" strokeWidth="1.4" />
                <circle cx="46" cy="42" r="3" fill="#fef08a" />
              </svg>
            </div>
          </div>
        </>
      )}

      {/* Ornate Tamra-Suvarna Vedic Abhishek Kalash (when enabled in Admin Sanctum CMS) */}
      {showAlignedKalash && (
        <>
          {kalashTargets.map((xFrac, idx) => {
            const targetY = idx === 0 ? targets.leftY : targets.rightY;
            const streamTopPct = Math.max(6, targetY * 100 - 21);
            return (
              <div
                key={`kalash-${idx}`}
                style={{
                  left: `${(xFrac - 0.042) * 100}%`,
                  top: `${Math.max(1.5, streamTopPct - 8)}%`,
                }}
                className="absolute -translate-x-1/2 animate-seva-kalash drop-shadow-[0_10px_22px_rgba(120,53,15,0.65)]"
              >
                <svg viewBox="0 0 96 86" className="w-12 h-11 sm:w-16 sm:h-14 overflow-visible">
                  <defs>
                    <radialGradient id={`tamra-body-${idx}`} cx="36%" cy="34%" r="68%">
                      <stop offset="0%" stopColor="#fef3c7" />
                      <stop offset="24%" stopColor="#f59e0b" />
                      <stop offset="65%" stopColor="#b45309" />
                      <stop offset="100%" stopColor="#451a03" />
                    </radialGradient>
                    <linearGradient id={`rim-gold-${idx}`} x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#92400e" />
                      <stop offset="45%" stopColor="#fde68a" />
                      <stop offset="100%" stopColor="#78350f" />
                    </linearGradient>
                  </defs>
                  <g transform="rotate(28 58 46)">
                    <path d="M26 22 Q16 8 30 6 Q36 16 32 23 Z" fill="#15803d" stroke="#86efac" strokeWidth="0.9" />
                    <path d="M35 20 Q36 4 47 7 Q46 18 40 22 Z" fill="#166534" stroke="#86efac" strokeWidth="0.9" />
                    <path
                      d="M27 25 C14 34, 12 56, 28 69 C37 76, 55 76, 64 69 C80 56, 78 34, 65 25 L68 18 L58 18 L56 23 L36 23 L34 18 L24 18 Z"
                      fill={`url(#tamra-body-${idx})`}
                      stroke="#fde68a"
                      strokeWidth="1.4"
                    />
                    <path
                      d="M64 25 L82 22 C84 23, 83 28, 79 30 L67 34 Z"
                      fill={`url(#rim-gold-${idx})`}
                      stroke="#fef08a"
                      strokeWidth="1.1"
                    />
                    <path
                      d="M28 26 Q46 30 64 26"
                      fill="none"
                      stroke="#dc2626"
                      strokeWidth="3"
                      strokeLinecap="round"
                    />
                    <path
                      d="M29 28.5 Q46 32 63 28.5"
                      fill="none"
                      stroke="#facc15"
                      strokeWidth="1.1"
                      strokeLinecap="round"
                    />
                    <path
                      d="M19 46 Q46 52 73 46"
                      fill="none"
                      stroke="#fef08a"
                      strokeOpacity="0.55"
                      strokeWidth="1.3"
                    />
                    <ellipse
                      cx="35"
                      cy="45"
                      rx="5.5"
                      ry="12"
                      fill="#ffffff"
                      fillOpacity="0.22"
                      transform="rotate(-14 35 45)"
                    />
                  </g>
                </svg>
              </div>
            );
          })}
        </>
      )}
      {isLiquidAlignedStage && activeLiquidStyle && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 rounded-full bg-black/75 border border-amber-300/55 px-3 py-0.5 text-[10.5px] font-bold text-amber-100 shadow-lg backdrop-blur-md whitespace-nowrap">
          {activeLiquidStyle.label}
        </div>
      )}

      {/* Sacred Naivedhya Bhog Thali on Aligned Stage */}
      {showBhogThali && (
        <div className="absolute bottom-[14%] left-1/2 -translate-x-1/2 z-30 animate-thali-float flex flex-col items-center">
          <div className="rounded-full bg-gradient-to-b from-amber-300/35 to-amber-600/20 p-2 backdrop-blur-sm border border-amber-300/60 shadow-[0_0_28px_rgba(251,191,36,0.6)]">
            <svg viewBox="0 0 120 64" className="w-24 h-12 sm:w-28 sm:h-14">
              <ellipse cx="60" cy="40" rx="52" ry="18" fill="#d97706" stroke="#fef08a" strokeWidth="2.5" />
              <ellipse cx="60" cy="38" rx="44" ry="14" fill="#fbbf24" />
              <circle cx="40" cy="36" r="7.5" fill="#f97316" stroke="#fef08a" strokeWidth="1.2" />
              <circle cx="48" cy="31" r="6.5" fill="#fb923c" stroke="#fef08a" strokeWidth="1.2" />
              <circle cx="62" cy="36" r="8" fill="#fef3c7" stroke="#f59e0b" strokeWidth="1.2" />
              <circle cx="80" cy="35" r="7" fill="#dc2626" stroke="#fef08a" strokeWidth="1.2" />
              <ellipse cx="62" cy="27" rx="5" ry="2.5" fill="#16a34a" />
            </svg>
          </div>
          <span className="mt-1 rounded-full bg-black/75 border border-amber-300/40 px-2.5 py-0.5 text-[10px] font-semibold text-amber-200">
            🍛 Naivedhya Bhog Arpit
          </span>
        </div>
      )}

      <canvas ref={canvasRef} className="w-full h-full block" />
    </div>
  );
};

export default SanctumRitualCanvas;
