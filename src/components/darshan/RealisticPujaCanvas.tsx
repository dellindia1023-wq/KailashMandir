import { useEffect, useRef, useState, type RefObject } from "react";
import { motion } from "framer-motion";
import type { VedicRitualEffect } from "@/lib/vedicRitualSteps";
import { SanctumAssetImage } from "@/components/darshan/SanctumAssetImage";

export type ActiveRitualEffect = VedicRitualEffect;

export interface VigrahaTargetPoint {
  x: number; // fraction 0..1
  y: number;
  scale?: number;
}

export interface ShivlingTargetCoords {
  leftX: number; // fraction 0..1
  leftY: number;
  rightX: number;
  rightY: number;
  vigrahaCount?: number;
  vigrahaTargets?: VigrahaTargetPoint[];
}

export interface AppliedShringarState {
  itra?: boolean;
  chandan?: boolean;
  lal_chandan?: boolean;
  bilvapatra?: boolean;
  pushpa_mala?: boolean;
  prashad?: boolean;
}

export interface RealisticPujaCanvasProps {
  activeEffect: ActiveRitualEffect;
  aartiActive: boolean;
  diyaLit?: boolean;
  singleStream?: boolean;
  targets?: ShivlingTargetCoords;
  appliedShringar?: AppliedShringarState;
  layerMode?: "all" | "aligned" | "ambient";
  flowerVariant?: string | null;
  malaVariant?: string | null;
  dhoopActive?: boolean;
  dhoopAssetUrl?: string | null;
  dhoopLabel?: string | null;
  bhogVariant?: string | null;
  bhogAssetUrl?: string | null;
  suppressCanvasAartiThali?: boolean;
  dragConstraintsRef?: RefObject<HTMLDivElement>;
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
    | "smoke"
    | "bilvapatra"
    | "rose"
    | "marigold"
    | "blossom"
    | "sparkle";
  colorHex?: string;
  flowerKey?: string;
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

interface FluidStreamStyle {
  label: string;
  topRgba: string;
  midRgba: string;
  botRgba: string;
  streakRgba: string;
  glowColor: string;
  rippleRgb: string;
  particleKind: DropParticle["kind"];
  streamWidthFactor: number;
  waveSpeed: number;
  sprayWidth: number;
  domeWashRgba: string;
  poolAlpha: number;
}

const FLUID_STYLES: Record<string, FluidStreamStyle> = {
  jal: {
    label: "💧 Shuddhodaka Jal Snan",
    topRgba: "rgba(224, 247, 255, 0.44)",
    midRgba: "rgba(186, 230, 253, 0.30)",
    botRgba: "rgba(240, 249, 255, 0.16)",
    streakRgba: "rgba(255, 255, 255, 0.72)",
    glowColor: "rgba(186, 230, 253, 0.45)",
    rippleRgb: "224, 242, 254",
    particleKind: "water",
    streamWidthFactor: 0.0052,
    waveSpeed: 7.5,
    sprayWidth: 2.1,
    domeWashRgba: "rgba(224, 247, 255, 0.15)",
    poolAlpha: 0.3,
  },
  gangajal: {
    label: "🐚 Pavitra Ganga Jal Snan",
    topRgba: "rgba(236, 254, 255, 0.50)",
    midRgba: "rgba(165, 243, 252, 0.36)",
    botRgba: "rgba(224, 242, 254, 0.20)",
    streakRgba: "rgba(255, 255, 255, 0.85)",
    glowColor: "rgba(165, 243, 252, 0.65)",
    rippleRgb: "207, 250, 254",
    particleKind: "gangajal",
    streamWidthFactor: 0.0058,
    waveSpeed: 8.6,
    sprayWidth: 2.4,
    domeWashRgba: "rgba(207, 250, 254, 0.22)",
    poolAlpha: 0.4,
  },
  doodh: {
    label: "🥛 Payah (Cow Milk) Snan",
    topRgba: "rgba(255, 255, 255, 0.96)",
    midRgba: "rgba(255, 252, 245, 0.90)",
    botRgba: "rgba(248, 250, 252, 0.82)",
    streakRgba: "rgba(255, 255, 255, 0.98)",
    glowColor: "rgba(255, 255, 255, 0.72)",
    rippleRgb: "255, 255, 255",
    particleKind: "milk",
    streamWidthFactor: 0.009,
    waveSpeed: 5.0,
    sprayWidth: 2.7,
    domeWashRgba: "rgba(255, 255, 255, 0.48)",
    poolAlpha: 0.62,
  },
  dahi: {
    label: "🥣 Dahi (Curd) Abhishek",
    topRgba: "rgba(254, 249, 235, 0.97)",
    midRgba: "rgba(254, 243, 199, 0.92)",
    botRgba: "rgba(253, 230, 138, 0.84)",
    streakRgba: "rgba(255, 255, 255, 0.96)",
    glowColor: "rgba(254, 243, 199, 0.68)",
    rippleRgb: "254, 243, 199",
    particleKind: "dahi",
    streamWidthFactor: 0.0115,
    waveSpeed: 2.7,
    sprayWidth: 2.1,
    domeWashRgba: "rgba(254, 249, 231, 0.52)",
    poolAlpha: 0.7,
  },
  ghee: {
    label: "🧈 Go-Ghrit (Sacred Ghee) Snan",
    topRgba: "rgba(254, 240, 138, 0.94)",
    midRgba: "rgba(250, 204, 21, 0.86)",
    botRgba: "rgba(234, 179, 8, 0.74)",
    streakRgba: "rgba(254, 249, 195, 0.96)",
    glowColor: "rgba(250, 204, 21, 0.88)",
    rippleRgb: "250, 204, 21",
    particleKind: "ghee",
    streamWidthFactor: 0.008,
    waveSpeed: 4.1,
    sprayWidth: 2.2,
    domeWashRgba: "rgba(250, 204, 21, 0.34)",
    poolAlpha: 0.56,
  },
  shahad: {
    label: "🍯 Madhu (Golden Honey) Snan",
    topRgba: "rgba(245, 158, 11, 0.95)",
    midRgba: "rgba(217, 119, 6, 0.90)",
    botRgba: "rgba(180, 83, 9, 0.84)",
    streakRgba: "rgba(253, 224, 71, 0.82)",
    glowColor: "rgba(217, 119, 6, 0.82)",
    rippleRgb: "217, 119, 6",
    particleKind: "honey",
    streamWidthFactor: 0.0108,
    waveSpeed: 2.2,
    sprayWidth: 1.7,
    domeWashRgba: "rgba(217, 119, 6, 0.36)",
    poolAlpha: 0.64,
  },
  sharkara: {
    label: "🍬 Sharkara (Sacred Sugar) Snan",
    topRgba: "rgba(255, 255, 255, 0.78)",
    midRgba: "rgba(248, 250, 252, 0.54)",
    botRgba: "rgba(226, 232, 240, 0.30)",
    streakRgba: "rgba(255, 255, 255, 0.98)",
    glowColor: "rgba(255, 255, 255, 0.80)",
    rippleRgb: "255, 255, 255",
    particleKind: "sugar",
    streamWidthFactor: 0.0064,
    waveSpeed: 6.4,
    sprayWidth: 3.1,
    domeWashRgba: "rgba(255, 255, 255, 0.30)",
    poolAlpha: 0.45,
  },
};

const PUJA_ASSET_PATHS = {
  rosePetal: "/assets/puja/rose-petal.png",
  marigold: "/assets/puja/marigold-flower.png",
  bilvapatra: "/assets/puja/bilvapatra.png",
  pushpaMala: "/assets/puja/pushpa-mala.png",
  singleMala: "/assets/puja/single-mala.png",
};

const FLOWER_VARIANT_ASSETS: Record<string, string> = {
  flower_rose: "/assets/puja/rose-flower.png",
  flower_kamal: "/assets/puja/lotus-flower.png",
  flower_malti: "/assets/puja/malti-flower.png",
  flower_vaijayanti: "/assets/puja/vaijayanti-flower.png",
  flower_chameli: "/assets/puja/chameli-flower.png",
  flower_gudhal: "/assets/puja/hibiscus-flower.png",
  flower_white_rose: "/assets/puja/white-rose.png",
  flower_agastya: "/assets/puja/agastya-flower.png",
  flower_lajwanti: "/assets/puja/lajwanti-flower.png",
  flower_neelkamal: "/assets/puja/blue-lotus.png",
};

const MALA_VARIANT_ASSETS: Record<string, string> = {
  mala_pushpa: "/assets/puja/single-mala.png",
  mala_genda: "/assets/puja/genda-mala.png",
  mala_gulab: "/assets/puja/gulab-mala.png",
  mala_aakda: "/assets/puja/aakda-mala.png",
};

const BHOG_ASSET_FALLBACKS: Record<string, string> = {
  bhog_chhappan: "/assets/puja/chhappan-bhog.png",
  bhog_laddu: "/assets/puja/laddu-icon.png",
  bhog_nariyal: "/assets/puja/nariyal-icon.png",
  bhog_phal: "/assets/puja/fruits-icon.png",
  bhog_kheer: "/assets/puja/kheer-icon.png",
  bhog_halwa: "/assets/puja/halwa-icon.png",
  prashad: "/assets/puja/laddu-icon.png",
};

const DEFAULT_TARGETS: ShivlingTargetCoords = {
  leftX: 0.29,
  leftY: 0.34,
  rightX: 0.71,
  rightY: 0.34,
};

function drawProceduralVeinedBilvapatra(
  ctx: CanvasRenderingContext2D,
  size: number,
  angle: number,
  alpha: number
) {
  ctx.save();
  ctx.rotate(angle);
  ctx.globalAlpha = alpha;
  ctx.shadowColor = "rgba(0, 0, 0, 0.42)";
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 3;

  const drawLeaflet = (rot: number, len: number, wid: number, dy: number) => {
    ctx.save();
    ctx.rotate(rot);
    ctx.translate(0, dy);
    const grad = ctx.createLinearGradient(0, -len, 0, 0);
    grad.addColorStop(0, "#15803d");
    grad.addColorStop(0.55, "#22c55e");
    grad.addColorStop(1, "#166534");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-wid, -len * 0.36, -wid * 0.65, -len * 0.85, 0, -len);
    ctx.bezierCurveTo(wid * 0.65, -len * 0.85, wid, -len * 0.36, 0, 0);
    ctx.fill();

    // Central & lateral leaf veins
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(187, 247, 208, 0.72)";
    ctx.lineWidth = Math.max(0.8, size * 0.05);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -len * 0.9);
    ctx.moveTo(0, -len * 0.35);
    ctx.lineTo(-wid * 0.42, -len * 0.56);
    ctx.moveTo(0, -len * 0.55);
    ctx.lineTo(wid * 0.4, -len * 0.74);
    ctx.stroke();
    ctx.restore();
  };

  drawLeaflet(0, size * 1.15, size * 0.48, -size * 0.08);
  drawLeaflet(-1.02, size * 0.88, size * 0.4, -size * 0.04);
  drawLeaflet(1.02, size * 0.88, size * 0.4, -size * 0.04);

  // Petiole stem
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "#4d7c0f";
  ctx.lineWidth = Math.max(1.2, size * 0.08);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(size * 0.08, size * 0.25, 0, size * 0.42);
  ctx.stroke();
  ctx.restore();
}

function drawRoseBlossom(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, seed: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((seed * 1.7) % (Math.PI * 2));
  const outerGrad = ctx.createRadialGradient(-r * 0.2, -r * 0.2, r * 0.1, 0, 0, r);
  outerGrad.addColorStop(0, "#fb7185");
  outerGrad.addColorStop(0.45, "#be123c");
  outerGrad.addColorStop(1, "#7f1d1d");
  ctx.fillStyle = outerGrad;
  for (let p = 0; p < 5; p++) {
    const a = (p * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.ellipse(Math.cos(a) * r * 0.34, Math.sin(a) * r * 0.34, r * 0.62, r * 0.48, a, 0, Math.PI * 2);
    ctx.fill();
  }
  // Inner spiral petals
  ctx.fillStyle = "#9f1239";
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(254, 205, 211, 0.55)";
  ctx.lineWidth = Math.max(0.7, r * 0.12);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.28, 0.2, Math.PI * 1.6);
  ctx.stroke();
  ctx.restore();
}

function drawMograCluster(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.save();
  ctx.translate(x, y);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + 0.3;
    const ox = Math.cos(a) * r * 0.32;
    const oy = Math.sin(a) * r * 0.32;
    const g = ctx.createRadialGradient(ox, oy, 0.5, ox, oy, r * 0.48);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.75, "#fef3c7");
    g.addColorStop(1, "#d6d3d1");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(ox, oy, r * 0.44, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#f59e0b";
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Draws a rich, organic 3D floral Pushpa Mala that genuinely wraps around the
 * circumference of each Shivling / deity torso (back shoulder collar + thick front U-drape
 * + front jasmine/rose clasp tassel), using real marigold PNG textures layered with roses & mogra.
 */
function drawWrappedFloralMala(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  singleTarget: boolean,
  settleProgress: number,
  marigoldImg: HTMLImageElement | null,
  malaVariant?: string | null,
  malaImg?: HTMLImageElement | null
) {
  if (settleProgress <= 0.01) return;

  const eased = 1 - Math.pow(1 - settleProgress, 3);
  const dropY = (1 - eased) * -scale * 0.16;

  // Prefer the real photo-realistic braided PNG garland draped snugly over the Shivling/deity!
  if (malaImg) {
    const malaW = scale * (singleTarget ? 0.34 : 0.25);
    const malaH = malaW * ((malaImg.height || 300) / (malaImg.width || 320));
    const drawX = cx - malaW / 2;
    const drawY = cy - malaH * 0.12 + dropY;
    ctx.save();
    ctx.globalAlpha = Math.min(1, eased * 1.15);
    ctx.shadowColor = "rgba(0, 0, 0, 0.58)";
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;
    ctx.drawImage(malaImg, drawX, drawY, malaW, malaH);
    ctx.restore();
    return;
  }

  const rX = scale * (singleTarget ? 0.135 : 0.102);
  const rY = scale * (singleTarget ? 0.095 : 0.076);
  const centerY = cy + scale * (singleTarget ? 0.068 : 0.056) + dropY;
  const blossomBaseR = Math.max(4.5, scale * (singleTarget ? 0.022 : 0.0175));

  ctx.save();
  ctx.globalAlpha = Math.min(1, eased * 1.15);

  const curvePoint = (t: number) => {
    const x = cx + Math.cos(t) * rX;
    // Upper arc (back behind Shivling crown) stays higher & flatter;
    // front arc (0..PI) sweeps down naturally around the Shivling base & Jalahari
    const isFront = Math.sin(t) >= 0;
    const droop = isFront
      ? Math.sin(t) * rY * 1.28 + Math.pow(Math.sin(t), 2.2) * (scale * 0.032)
      : Math.sin(t) * rY * 0.42;
    return { x, y: centerY + droop, isFront };
  };

  // Pass 1: Back shoulder collar tucked behind the Shivling crest (t: PI -> 2*PI)
  const backCount = 15;
  for (let i = 0; i <= backCount; i++) {
    const t = Math.PI + (i / backCount) * Math.PI;
    const pt = curvePoint(t);
    const depthFade = 0.78 + 0.18 * (1 - Math.abs(Math.cos(t)));
    ctx.save();
    ctx.globalAlpha = Math.min(1, eased) * depthFade * 0.88;
    ctx.shadowColor = "rgba(0, 0, 0, 0.42)";
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 2;
    const br = blossomBaseR * 0.78;
    if (malaVariant === "mala_aakda" || i % 3 === 0) {
      drawMograCluster(ctx, pt.x, pt.y, br);
    } else if (malaVariant === "mala_genda" || (malaVariant !== "mala_gulab" && i % 3 === 1)) {
      if (marigoldImg) {
        ctx.drawImage(marigoldImg, pt.x - br, pt.y - br, br * 2, br * 2);
      } else {
        drawRoseBlossom(ctx, pt.x, pt.y, br, i);
      }
    } else {
      drawRoseBlossom(ctx, pt.x, pt.y, br, i);
    }
    ctx.restore();
  }

  // Pass 2: Cast ambient shadow hugging the silver Jalahari & Shivling front belly
  ctx.save();
  ctx.strokeStyle = "rgba(0, 0, 0, 0.42)";
  ctx.lineWidth = blossomBaseR * 2.15;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (let i = 0; i <= 24; i++) {
    const t = (i / 24) * Math.PI;
    const pt = curvePoint(t);
    if (i === 0) ctx.moveTo(pt.x, pt.y + 4);
    else ctx.lineTo(pt.x, pt.y + 4);
  }
  ctx.stroke();
  ctx.restore();

  // Pass 3: Green leaf backing sprigs along the front garland curve
  const frontCount = 22;
  for (let i = 1; i < frontCount; i += 2) {
    const t = (i / frontCount) * Math.PI;
    const pt = curvePoint(t);
    const outAngle = Math.atan2(pt.y - centerY, pt.x - cx);
    ctx.save();
    ctx.translate(pt.x, pt.y);
    ctx.rotate(outAngle);
    ctx.fillStyle = "#166534";
    ctx.beginPath();
    ctx.ellipse(blossomBaseR * 0.85, 0, blossomBaseR * 0.65, blossomBaseR * 0.28, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Pass 4: Dense lush front floral necklace hugging left flank -> belly -> right flank
  for (let i = 0; i <= frontCount; i++) {
    const t = (i / frontCount) * Math.PI;
    const pt = curvePoint(t);
    const br = blossomBaseR * (0.94 + 0.16 * Math.sin(t));

    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.5)";
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 3;

    const drawMarigold = () => {
      if (marigoldImg) {
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(t * 1.2);
        ctx.drawImage(marigoldImg, -br * 1.05, -br * 1.05, br * 2.1, br * 2.1);
        ctx.restore();
      } else {
        ctx.fillStyle = "#f97316";
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, br, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    if (malaVariant === "mala_genda") {
      if (i % 4 === 1) drawMograCluster(ctx, pt.x, pt.y, br * 0.92);
      else drawMarigold();
    } else if (malaVariant === "mala_gulab") {
      if (i % 5 === 2) drawMograCluster(ctx, pt.x, pt.y, br * 0.9);
      else drawRoseBlossom(ctx, pt.x, pt.y, br * 1.06, i + 3);
    } else if (malaVariant === "mala_aakda") {
      drawMograCluster(ctx, pt.x, pt.y, br * 1.02);
    } else {
      const mod = i % 4;
      if (mod === 0) {
        drawRoseBlossom(ctx, pt.x, pt.y, br * 1.06, i + 3);
      } else if (mod === 2) {
        drawMarigold();
      } else {
        drawMograCluster(ctx, pt.x, pt.y, br * 0.96);
      }
    }
    ctx.restore();
  }

  // Pass 5: Ornate center rose & jasmine tassel clasp resting along front Jalahari channel
  const claspTop = curvePoint(Math.PI * 0.5);
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 3;
  drawRoseBlossom(ctx, claspTop.x, claspTop.y + blossomBaseR * 0.45, blossomBaseR * 1.18, 9);
  for (let d = 1; d <= 3; d++) {
    const dy = claspTop.y + blossomBaseR * (1.1 + d * 0.72);
    const spread = d === 3 ? blossomBaseR * 0.42 : 0;
    if (d === 3) {
      drawRoseBlossom(ctx, claspTop.x - spread, dy, blossomBaseR * 0.65, d);
      drawRoseBlossom(ctx, claspTop.x + spread, dy, blossomBaseR * 0.65, d + 2);
    } else {
      drawMograCluster(ctx, claspTop.x, dy, blossomBaseR * 0.72);
    }
  }
  ctx.restore();

  ctx.restore();
}

function drawTripundraMark(ctx: CanvasRenderingContext2D, cx: number, cy: number, scale: number, isLal: boolean) {
  ctx.save();
  ctx.translate(cx, cy);
  const w = scale * 0.052;
  const gap = scale * 0.011;

  for (let i = -1; i <= 1; i++) {
    ctx.strokeStyle = isLal ? "rgba(220, 38, 38, 0.82)" : "rgba(255, 251, 235, 0.9)";
    ctx.lineWidth = Math.max(2, scale * 0.0055);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-w, i * gap);
    ctx.quadraticCurveTo(0, i * gap + scale * 0.004, w, i * gap);
    ctx.stroke();
  }

  ctx.fillStyle = isLal ? "#b91c1c" : "#ea580c";
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(2.2, scale * 0.0072), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export const RealisticPujaCanvas = ({
  activeEffect,
  aartiActive,
  diyaLit = true,
  singleStream = false,
  targets = DEFAULT_TARGETS,
  appliedShringar,
  layerMode = "all",
  flowerVariant = null,
  malaVariant = null,
  dhoopActive = false,
  dhoopAssetUrl = null,
  dhoopLabel = null,
  bhogVariant = null,
  bhogAssetUrl = null,
  suppressCanvasAartiThali = false,
  dragConstraintsRef,
}: RealisticPujaCanvasProps) => {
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
  const flowerVariantRef = useRef(flowerVariant);
  const malaVariantRef = useRef(malaVariant);
  const dhoopRef = useRef(dhoopActive);
  const suppressAartiThaliRef = useRef(suppressCanvasAartiThali);
  const malaActiveRef = useRef(false);
  const malaProgressRef = useRef(0);

  // Loaded transparent PNG images for zero-latency 60fps canvas rendering
  const assetsRef = useRef<{
    rosePetal: HTMLImageElement | null;
    marigold: HTMLImageElement | null;
    bilvapatra: HTMLImageElement | null;
    flowers: Record<string, HTMLImageElement>;
    malas: Record<string, HTMLImageElement>;
  }>({ rosePetal: null, marigold: null, bilvapatra: null, flowers: {}, malas: {} });

  const showMalaOnStage =
    (layerMode === "all" || layerMode === "aligned") &&
    (activeEffect === "pushpa_mala" ||
      Boolean(appliedShringar?.pushpa_mala) ||
      Boolean(malaVariant));

  useEffect(() => {
    effectRef.current = activeEffect;
    aartiRef.current = aartiActive || activeEffect === "maha_aarti";
    diyaRef.current = diyaLit;
    singleRef.current = singleStream;
    targetsRef.current = targets;
    shringarRef.current = appliedShringar;
    layerModeRef.current = layerMode;
    flowerVariantRef.current = flowerVariant;
    malaVariantRef.current = malaVariant;
    dhoopRef.current = dhoopActive;
    suppressAartiThaliRef.current = suppressCanvasAartiThali;
    malaActiveRef.current = showMalaOnStage;
    if (!showMalaOnStage) {
      malaProgressRef.current = 0;
    }
  }, [
    activeEffect,
    aartiActive,
    diyaLit,
    singleStream,
    targets,
    appliedShringar,
    layerMode,
    flowerVariant,
    malaVariant,
    dhoopActive,
    suppressCanvasAartiThali,
    showMalaOnStage,
  ]);

  useEffect(() => {
    if (typeof Image === "undefined") return;
    const loadImg = (src: string, key: "rosePetal" | "marigold" | "bilvapatra") => {
      const img = new Image();
      img.onload = () => {
        assetsRef.current[key] = img;
      };
      img.src = src;
    };
    loadImg(PUJA_ASSET_PATHS.rosePetal, "rosePetal");
    loadImg(PUJA_ASSET_PATHS.marigold, "marigold");
    loadImg(PUJA_ASSET_PATHS.bilvapatra, "bilvapatra");
    Object.entries(FLOWER_VARIANT_ASSETS).forEach(([key, src]) => {
      const img = new Image();
      img.onload = () => {
        assetsRef.current.flowers[key] = img;
      };
      img.src = src;
    });
    Object.entries(MALA_VARIANT_ASSETS).forEach(([key, src]) => {
      const img = new Image();
      img.onload = () => {
        assetsRef.current.malas[key] = img;
      };
      img.src = src;
    });
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;
    ro?.observe(canvas);

    const pushParticle = (p: DropParticle) => {
      if (particlesRef.current.length < 150) {
        particlesRef.current.push(p);
      }
    };

    const spawnStreamImpact = (
      x: number,
      y: number,
      w: number,
      h: number,
      style: FluidStreamStyle,
      isHeavyDrop: boolean
    ) => {
      const count = isHeavyDrop ? 2 : 3;
      for (let i = 0; i < count; i++) {
        pushParticle({
          x: x + (Math.random() - 0.5) * w * 0.022,
          y: y + Math.random() * 4,
          vx: (Math.random() - 0.5) * w * 0.0025 * style.sprayWidth,
          vy: -h * (0.001 + Math.random() * 0.002) - 0.45,
          size:
            style.particleKind === "sugar"
              ? 1.5 + Math.random() * 1.9
              : style.particleKind === "dahi" || style.particleKind === "honey"
              ? 2.2 + Math.random() * 2.5
              : 1.7 + Math.random() * 2.2,
          alpha: 0.9,
          life: 0,
          maxLife: 24 + Math.random() * 16,
          kind: style.particleKind,
          angle: Math.random() * Math.PI * 2,
          spin: (Math.random() - 0.5) * 0.08,
          swayOffset: 0,
          tilt: 0,
        });
      }

      if (Math.random() < 0.28 && ripplesRef.current.length < 18) {
        ripplesRef.current.push({
          x,
          y: y + h * 0.018,
          rx: 5,
          alpha: 0.72,
          color: style.rippleRgb,
        });
      }
    };

    const renderFrame = (now: number) => {
      const dt = Math.min(48, now - lastTime) / 16.67;
      lastTime = now;

      const w = canvas.clientWidth || 360;
      const h = canvas.clientHeight || 480;
      const t = now * 0.001;
      ctx.clearRect(0, 0, w, h);

      const mode = layerModeRef.current;
      const allowAligned = mode === "all" || mode === "aligned";
      const allowAmbient = mode === "all" || mode === "ambient";
      const effect = effectRef.current;
      const isAarti = aartiRef.current;
      const showDiya = diyaRef.current;
      const oneTarget = singleRef.current;
      const tgt = targetsRef.current || DEFAULT_TARGETS;
      const shringar = shringarRef.current;

      const rawTargets =
        Array.isArray(tgt.vigrahaTargets) && tgt.vigrahaTargets.length > 0
          ? tgt.vigrahaTargets.slice(
              0,
              Math.max(1, Math.min(4, tgt.vigrahaCount || tgt.vigrahaTargets.length))
            )
          : oneTarget
            ? [{ x: tgt.leftX, y: tgt.leftY }]
            : [
                { x: tgt.leftX, y: tgt.leftY },
                { x: tgt.rightX, y: tgt.rightY },
              ];

      const defaultScaleForCount =
        rawTargets.length <= 1
          ? 1
          : rawTargets.length === 2
            ? 0.94
            : rawTargets.length === 3
              ? 0.76
              : 0.64;

      const sortedXs = rawTargets.map((pt) => pt.x * w).sort((a, b) => a - b);
      let minHorizGap = w;
      for (let gi = 1; gi < sortedXs.length; gi++) {
        minHorizGap = Math.min(minHorizGap, sortedXs[gi] - sortedXs[gi - 1]);
      }

      const targetPoints = rawTargets.map((pt) => {
        const px = w * pt.x;
        const py = h * pt.y;
        const autoFitScale =
          rawTargets.length >= 2
            ? Math.min(
                pt.scale ?? defaultScaleForCount,
                Math.max(0.5, (minHorizGap * 1.48) / Math.max(1, deityScale))
              )
            : pt.scale ?? 1;
        return { x: px, y: py, scale: autoFitScale };
      });
      const streamSources = targetPoints.map((pt) => ({
        x: pt.x - w * 0.014,
        y: Math.max(4, pt.y - h * (0.22 * Math.max(0.7, pt.scale))),
      }));
      const deityScale = Math.min(w, h);

      // 1. PERSISTENT ALIGNED SHRINGAR LAYERS (Chandan, Lal Chandan, Itra Aura)
      if (allowAligned) {
        if (shringar?.itra || effect === "itra") {
          targetPoints.forEach((pt) => {
            const radius = deityScale * 0.16 * pt.scale;
            const aura = ctx.createRadialGradient(pt.x, pt.y, 4, pt.x, pt.y, radius);
            aura.addColorStop(0, "rgba(253, 224, 71, 0.28)");
            aura.addColorStop(0.55, "rgba(245, 158, 11, 0.12)");
            aura.addColorStop(1, "rgba(245, 158, 11, 0)");
            ctx.fillStyle = aura;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, radius, 0, Math.PI * 2);
            ctx.fill();
          });
        }
        if (shringar?.chandan || shringar?.lal_chandan) {
          targetPoints.forEach((pt) => {
            drawTripundraMark(
              ctx,
              pt.x,
              pt.y + deityScale * 0.018 * pt.scale,
              deityScale * pt.scale,
              Boolean(shringar?.lal_chandan)
            );
          });
        }
        // Real Photo-Realistic Pushpa Mala Draped Around Each Shivling / Deity in Frame
        if (malaActiveRef.current) {
          malaProgressRef.current = Math.min(1, malaProgressRef.current + 0.022 * dt);
          const mvKey = malaVariantRef.current || "mala_pushpa";
          const mvImg = assetsRef.current.malas[mvKey] || assetsRef.current.malas.mala_pushpa || null;
          const treatAsSingleMala = targetPoints.length === 1;
          targetPoints.forEach((pt) => {
            drawWrappedFloralMala(
              ctx,
              pt.x,
              pt.y,
              deityScale * pt.scale,
              treatAsSingleMala,
              malaProgressRef.current,
              assetsRef.current.marigold,
              malaVariantRef.current,
              mvImg
            );
          });
        }
        // Consecrated 3-Leaf Bilvapatra Resting Gently on Each Shivling / Vigraha Crown
        if (shringar?.bilvapatra || effect === "bilvapatra") {
          const bilvaImg = assetsRef.current.bilvapatra;
          targetPoints.forEach((pt, idx) => {
            const bSize = Math.max(16, deityScale * 0.085 * pt.scale);
            const bx = pt.x + (idx % 2 === 0 ? -bSize * 0.06 : bSize * 0.06);
            const by = pt.y - bSize * 0.05;
            if (bilvaImg) {
              ctx.save();
              ctx.translate(bx, by);
              ctx.rotate(idx % 2 === 0 ? -0.18 : 0.16);
              ctx.shadowColor = "rgba(0,0,0,0.45)";
              ctx.shadowBlur = 5;
              ctx.shadowOffsetY = 2;
              ctx.drawImage(bilvaImg, -bSize / 2, -bSize / 2, bSize, bSize);
              ctx.restore();
            } else {
              ctx.save();
              ctx.translate(bx, by);
              drawProceduralVeinedBilvapatra(ctx, bSize * 0.55, idx % 2 === 0 ? -0.18 : 0.16, 0.96);
              ctx.restore();
            }
          });
        }
      }

      // 2. SILKY ORGANIC LAMINAR FLUID ABHISHEK STREAMS (Pouring Naturally Onto Exact Shivling Crowns)
      const fluidStyle = effect ? FLUID_STYLES[effect] : undefined;
      if (allowAligned && fluidStyle) {
        const halfW = Math.max(2.2, w * fluidStyle.streamWidthFactor);

        targetPoints.forEach((pt, idx) => {
          const src = streamSources[idx] || { x: pt.x - w * 0.014, y: Math.max(4, pt.y - h * 0.24) };
          const yStart = src.y;
          const yEnd = pt.y + h * 0.008;
          const grad = ctx.createLinearGradient(0, yStart, 0, yEnd);
          grad.addColorStop(0, "rgba(255,255,255,0)");
          grad.addColorStop(0.16, fluidStyle.topRgba);
          grad.addColorStop(0.65, fluidStyle.midRgba);
          grad.addColorStop(1, fluidStyle.botRgba);

          ctx.save();
          ctx.shadowBlur = 12;
          ctx.shadowColor = fluidStyle.glowColor;
          ctx.fillStyle = grad;

          // Gentle curved laminar flow (natural taper + subtle gravity ripple)
          ctx.beginPath();
          const steps = 18;
          for (let s = 0; s <= steps; s++) {
            const frac = s / steps;
            const py = yStart + (yEnd - yStart) * frac;
            const arcX = src.x + (pt.x - src.x) * Math.pow(frac, 0.85);
            const sway = Math.sin(t * fluidStyle.waveSpeed + frac * 4.2 + idx) * (halfW * 0.16);
            const taper = halfW * (1.35 * (1 - frac * 0.42));
            const px = arcX + sway - taper;
            if (s === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          for (let s = steps; s >= 0; s--) {
            const frac = s / steps;
            const py = yStart + (yEnd - yStart) * frac;
            const arcX = src.x + (pt.x - src.x) * Math.pow(frac, 0.85);
            const sway = Math.sin(t * fluidStyle.waveSpeed + frac * 4.2 + idx) * (halfW * 0.16);
            const taper = halfW * (1.35 * (1 - frac * 0.42));
            const px = arcX + sway + taper;
            ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();

          // Soft specular silk filament highlight
          ctx.shadowBlur = 0;
          const streakGrad = ctx.createLinearGradient(0, yStart, 0, yEnd);
          streakGrad.addColorStop(0, "rgba(255,255,255,0)");
          streakGrad.addColorStop(0.25, fluidStyle.streakRgba);
          streakGrad.addColorStop(1, "rgba(255,255,255,0.18)");
          ctx.strokeStyle = streakGrad;
          ctx.lineWidth = Math.max(1.1, halfW * 0.34);
          ctx.beginPath();
          for (let s = 0; s <= 12; s++) {
            const frac = s / 12;
            const py = yStart + (yEnd - yStart) * frac;
            const arcX = src.x + (pt.x - src.x) * Math.pow(frac, 0.85);
            const px = arcX + Math.sin(t * (fluidStyle.waveSpeed * 1.15) + frac * 5.5 + idx) * (halfW * 0.14);
            if (s === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();

          // Soft Translucent Crown Wash Hugging the Shivling Crest (Zero rigid stick spikes)
          const washR = deityScale * 0.068;
          const crownGrad = ctx.createRadialGradient(
            pt.x,
            pt.y + washR * 0.25,
            2,
            pt.x,
            pt.y + washR * 0.35,
            washR * 1.05
          );
          crownGrad.addColorStop(0, fluidStyle.midRgba);
          crownGrad.addColorStop(0.45, fluidStyle.domeWashRgba);
          crownGrad.addColorStop(1, "rgba(255,255,255,0)");
          ctx.fillStyle = crownGrad;
          ctx.beginPath();
          ctx.ellipse(pt.x, pt.y + washR * 0.38, washR * 0.92, washR * 0.56, 0, 0, Math.PI * 2);
          ctx.fill();

          // Gentle Jalahari Pool Sheen
          const poolGrad = ctx.createRadialGradient(
            pt.x,
            pt.y + washR * 1.0,
            2,
            pt.x,
            pt.y + washR * 1.0,
            washR * 1.3
          );
          poolGrad.addColorStop(0, `rgba(${fluidStyle.rippleRgb}, ${fluidStyle.poolAlpha * 0.72})`);
          poolGrad.addColorStop(1, `rgba(${fluidStyle.rippleRgb}, 0)`);
          ctx.fillStyle = poolGrad;
          ctx.beginPath();
          ctx.ellipse(pt.x, pt.y + washR * 1.0, washR * 1.25, washR * 0.4, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          spawnStreamImpact(pt.x, pt.y, w, h, fluidStyle, effect === "dahi" || effect === "shahad");
        });
      }

      // 3. SHRINGAR PARTICLES (Itra Mist, Chandan, Lal Chandan, Sacred Bilvapatra & Botanical Pushp)
      if (allowAligned && (effect === "itra" || effect === "chandan" || effect === "lal_chandan")) {
        if (Math.random() < 0.48) {
          const pTarget = targetPoints[Math.floor(Math.random() * targetPoints.length)];
          pushParticle({
            x: pTarget.x + (Math.random() - 0.5) * deityScale * 0.24,
            y: pTarget.y - deityScale * 0.14 + Math.random() * 14,
            vx: (Math.random() - 0.5) * 0.45,
            vy: effect === "itra" ? -0.35 - Math.random() * 0.5 : 0.7 + Math.random() * 1.0,
            size: effect === "itra" ? 4.5 + Math.random() * 6.5 : 2 + Math.random() * 2.5,
            alpha: 0.85,
            life: 0,
            maxLife: 40 + Math.random() * 24,
            kind: effect === "itra" ? "mist" : effect === "chandan" ? "chandan" : "kumkum",
            angle: 0,
            spin: 0.03,
            swayOffset: Math.random() * Math.PI * 2,
            tilt: 0,
          });
        }
      }

      if (allowAmbient && (effect === "bilvapatra" || effect === "pushp" || effect === "maha_aarti" || Boolean(flowerVariantRef.current))) {
        const spawnProb = effect === "pushp" || effect === "maha_aarti" || flowerVariantRef.current ? 0.56 : 0.36;
        if (Math.random() < spawnProb) {
          const fv = flowerVariantRef.current;
          let kind: DropParticle["kind"] = "marigold";
          let colorHex: string | undefined;

          if (fv === "bilvapatra" || effect === "bilvapatra") {
            kind = "bilvapatra";
          } else if (fv === "flower_marigold") {
            kind = "marigold";
          } else if (fv === "flower_rose") {
            kind = "rose";
          } else if (fv && fv.startsWith("flower_")) {
            kind = "blossom";
            colorHex =
              fv === "flower_kamal"
                ? "#f472b6"
                : fv === "flower_malti"
                ? "#db2777"
                : fv === "flower_vaijayanti"
                ? "#ea580c"
                : fv === "flower_gudhal"
                ? "#dc2626"
                : fv === "flower_white_rose"
                ? "#f8fafc"
                : fv === "flower_agastya"
                ? "#be123c"
                : "#7c3aed";
          } else {
            const chooseBilva = effect === "pushp" && Math.random() < 0.24;
            kind = chooseBilva ? "bilvapatra" : Math.random() < 0.54 ? "rose" : "marigold";
          }

          pushParticle({
            x: w * (0.08 + Math.random() * 0.84),
            y: -26,
            vx: (Math.random() - 0.5) * 0.65,
            vy: 1.55 + Math.random() * 1.7,
            size: kind === "bilvapatra" ? 24 + Math.random() * 10 : kind === "marigold" ? 24 + Math.random() * 10 : kind === "blossom" ? 26 + Math.random() * 10 : 18 + Math.random() * 9,
            alpha: 0.96,
            life: 0,
            maxLife: 220,
            kind,
            colorHex,
            flowerKey: fv || undefined,
            angle: Math.random() * Math.PI * 2,
            spin: (Math.random() - 0.5) * 0.042,
            swayOffset: Math.random() * Math.PI * 2,
            tilt: Math.random() * Math.PI,
          });
        }
      }

      // Sacred Dhoop & Kapoor Rising Incense Smoke Plumes
      if (allowAmbient && dhoopRef.current && Math.random() < 0.42) {
        pushParticle({
          x: w * 0.5 + (Math.random() - 0.5) * 46,
          y: h * 0.82,
          vx: (Math.random() - 0.5) * 0.4,
          vy: -0.95 - Math.random() * 0.8,
          size: 8 + Math.random() * 12,
          alpha: 0.42,
          life: 0,
          maxLife: 85,
          kind: "smoke",
          angle: Math.random() * Math.PI * 2,
          spin: 0.015,
          swayOffset: Math.random() * Math.PI * 2,
          tilt: 0,
        });
      }

      // 4. UPDATE & RENDER ALL PARTICLES WITH DROP SHADOWS & TRANSPARENT PNGs
      const activeParticles: DropParticle[] = [];
      for (const p of particlesRef.current) {
        p.life += dt;
        if (p.life >= p.maxLife || p.y > h + 45) continue;

        if (p.kind === "rose" || p.kind === "marigold" || p.kind === "bilvapatra" || p.kind === "blossom") {
          p.vy = Math.min(3.5, p.vy + 0.015 * dt);
          p.x += p.vx * dt + Math.sin(t * 2.2 + p.swayOffset) * 0.85 * dt;
          p.y += p.vy * dt;
          p.angle += p.spin * dt;
          p.tilt += 0.03 * dt;
        } else if (p.kind === "smoke") {
          p.y += p.vy * dt;
          p.x += Math.sin(t * 2.4 + p.swayOffset) * 0.55 * dt;
          p.size += 0.22 * dt;
        } else if (p.kind === "mist") {
          p.y += p.vy * dt;
          p.x += Math.sin(t * 2 + p.swayOffset) * 0.35 * dt;
          p.size += 0.14 * dt;
        } else {
          p.vy += 0.11 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.angle += p.spin * dt;
        }

        const fadeOut = 1 - Math.pow(p.life / p.maxLife, 1.8);
        const curAlpha = Math.max(0, Math.min(1, p.alpha * fadeOut));

        if (p.kind === "rose" && assetsRef.current.rosePetal) {
          const img = assetsRef.current.rosePetal;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle);
          const flutter = 0.72 + Math.abs(Math.cos(p.tilt)) * 0.28;
          ctx.scale(1, flutter);
          ctx.globalAlpha = curAlpha;
          ctx.shadowColor = "rgba(0, 0, 0, 0.45)";
          ctx.shadowBlur = 6;
          ctx.shadowOffsetY = 3;
          const aspect = img.width && img.height ? img.width / img.height : 1.3;
          ctx.drawImage(img, -(p.size * aspect) / 2, -p.size / 2, p.size * aspect, p.size);
          ctx.restore();
        } else if (p.kind === "marigold" && assetsRef.current.marigold) {
          const img = assetsRef.current.marigold;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle);
          ctx.globalAlpha = curAlpha;
          ctx.shadowColor = "rgba(255, 224, 130, 0.55)";
          ctx.shadowBlur = 12;
          ctx.shadowOffsetY = 3;
          ctx.drawImage(img, -p.size / 2, -p.size / 2, p.size, p.size);
          ctx.restore();
        } else if (p.kind === "bilvapatra") {
          const img = assetsRef.current.bilvapatra;
          if (img) {
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.angle);
            ctx.globalAlpha = curAlpha;
            ctx.shadowColor = "rgba(187, 247, 208, 0.45)";
            ctx.shadowBlur = 10;
            ctx.shadowOffsetY = 3;
            ctx.drawImage(img, -p.size / 2, -p.size / 2, p.size, p.size);
            ctx.restore();
          } else {
            ctx.save();
            ctx.translate(p.x, p.y);
            drawProceduralVeinedBilvapatra(ctx, p.size * 0.52, p.angle, curAlpha);
            ctx.restore();
          }
        } else if (p.kind === "rose") {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle);
          ctx.globalAlpha = curAlpha;
          ctx.shadowBlur = 6;
          ctx.shadowColor = "rgba(0, 0, 0, 0.35)";
          ctx.fillStyle = "#e11d48";
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size * 0.45, p.size * 0.32, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (p.kind === "blossom") {
          const flowerPhoto =
            (p.flowerKey && assetsRef.current.flowers[p.flowerKey]) ||
            assetsRef.current.marigold ||
            assetsRef.current.rosePetal;
          if (flowerPhoto) {
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.angle);
            ctx.globalAlpha = curAlpha;
            ctx.shadowBlur = 14;
            ctx.shadowColor = "rgba(255, 224, 130, 0.62)";
            ctx.shadowOffsetY = 2;
            ctx.drawImage(flowerPhoto, -p.size / 2, -p.size / 2, p.size, p.size);
            ctx.restore();
          } else {
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.angle);
            ctx.globalAlpha = curAlpha;
            ctx.fillStyle = p.colorHex || "#f472b6";
            ctx.beginPath();
            ctx.arc(0, 0, p.size * 0.38, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        } else if (p.kind === "smoke") {
          ctx.save();
          const sg = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, p.size);
          sg.addColorStop(0, `rgba(254, 249, 235, ${curAlpha * 0.55})`);
          sg.addColorStop(1, "rgba(254, 249, 235, 0)");
          ctx.fillStyle = sg;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (p.kind === "marigold") {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle);
          ctx.globalAlpha = curAlpha;
          ctx.shadowBlur = 6;
          ctx.shadowColor = "rgba(0, 0, 0, 0.35)";
          ctx.fillStyle = "#f97316";
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.35, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (p.kind === "sugar") {
          ctx.fillStyle = `rgba(255, 255, 255, ${curAlpha})`;
          ctx.fillRect(p.x, p.y, p.size, p.size);
        } else if (p.kind === "mist") {
          ctx.fillStyle = `rgba(254, 240, 138, ${curAlpha * 0.34})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === "chandan" || p.kind === "kumkum") {
          ctx.fillStyle =
            p.kind === "chandan"
              ? `rgba(253, 224, 71, ${curAlpha})`
              : `rgba(220, 38, 38, ${curAlpha})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle =
            p.kind === "milk"
              ? `rgba(255, 255, 255, ${curAlpha})`
              : p.kind === "dahi"
              ? `rgba(254, 249, 231, ${curAlpha})`
              : p.kind === "ghee"
              ? `rgba(250, 204, 21, ${curAlpha})`
              : p.kind === "honey"
              ? `rgba(217, 119, 6, ${curAlpha})`
              : p.kind === "gangajal"
              ? `rgba(186, 230, 253, ${curAlpha * 0.92})`
              : `rgba(224, 242, 254, ${curAlpha * 0.85})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }

        activeParticles.push(p);
      }
      particlesRef.current = activeParticles;

      // 5. IMPACT RIPPLES
      if (allowAligned) {
        const nextRipples: RippleRing[] = [];
        for (const r of ripplesRef.current) {
          r.rx += 0.95 * dt;
          r.alpha -= 0.025 * dt;
          if (r.alpha <= 0) continue;
          ctx.strokeStyle = `rgba(${r.color}, ${r.alpha})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.ellipse(r.x, r.y, r.rx, r.rx * 0.34, 0, 0, Math.PI * 2);
          ctx.stroke();
          nextRipples.push(r);
        }
        ripplesRef.current = nextRipples;
      }

      // 6. AKHAND DIYA & ROTATING MAHA AARTI THALI
      if (allowAmbient && (showDiya || isAarti)) {
        const diyaX = w * 0.5;
        const diyaY = h * 0.88;
        const glow = ctx.createRadialGradient(diyaX, diyaY - 8, 2, diyaX, diyaY - 8, 36);
        glow.addColorStop(0, "rgba(251, 191, 36, 0.52)");
        glow.addColorStop(1, "rgba(251, 146, 60, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(diyaX, diyaY - 8, 36, 0, Math.PI * 2);
        ctx.fill();

        const flicker = 1 + Math.sin(t * 9) * 0.14;
        ctx.fillStyle = "#f97316";
        ctx.beginPath();
        ctx.ellipse(diyaX, diyaY - 12, 4.5, 9 * flicker, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fef08a";
        ctx.beginPath();
        ctx.ellipse(diyaX, diyaY - 10, 2.5, 5.2 * flicker, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      if (allowAmbient && isAarti && !suppressAartiThaliRef.current) {
        const centerX = w * 0.5;
        const centerY = h * 0.48;
        const orbitRx = Math.min(w, h) * 0.25;
        const orbitRy = Math.min(w, h) * 0.21;
        const aartiAngle = t * 1.45;
        const thaliX = centerX + Math.cos(aartiAngle) * orbitRx;
        const thaliY = centerY + Math.sin(aartiAngle) * orbitRy;

        ctx.save();
        ctx.translate(thaliX, thaliY);

        const thaliGlow = ctx.createRadialGradient(0, 0, 5, 0, 0, 62);
        thaliGlow.addColorStop(0, "rgba(253, 224, 71, 0.85)");
        thaliGlow.addColorStop(0.55, "rgba(249, 115, 22, 0.35)");
        thaliGlow.addColorStop(1, "rgba(249, 115, 22, 0)");
        ctx.fillStyle = thaliGlow;
        ctx.beginPath();
        ctx.arc(0, 0, 62, 0, Math.PI * 2);
        ctx.fill();

        const thaliR = Math.max(22, Math.min(34, w * 0.06));
        ctx.fillStyle = "rgba(180, 83, 9, 0.88)";
        ctx.strokeStyle = "#fde68a";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, thaliR, 0, Math.PI * 2);
        ctx.fill();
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
    Boolean(activeEffect && FLUID_STYLES[activeEffect]);
  const activeLiquidStyle = activeEffect ? FLUID_STYLES[activeEffect] : undefined;
  const activeBhog =
    bhogVariant || (activeEffect === "prashad" || appliedShringar?.prashad ? "prashad" : null);
  const showBhogThali =
    isLiquidAlignedStage === false &&
    (layerMode === "all" || layerMode === "aligned") &&
    Boolean(activeBhog);
  const resolvedBhogAsset =
    bhogAssetUrl || (activeBhog ? BHOG_ASSET_FALLBACKS[activeBhog] : null) || "/assets/puja/chhappan-bhog.png";
  const showAltarDhoop =
    (layerMode === "all" || layerMode === "ambient") &&
    Boolean(dhoopActive && dhoopAssetUrl);
  const bhogLabel =
    activeBhog === "bhog_chhappan"
      ? "छप्पन भोग समर्पित"
      : activeBhog === "bhog_laddu"
      ? "बूंदी लड्डू भोग"
      : activeBhog === "bhog_nariyal"
      ? "श्रीफल भोग"
      : activeBhog === "bhog_phal"
      ? "ऋतु फल भोग"
      : activeBhog === "bhog_kheer"
      ? "केसर खीर भोग"
      : activeBhog === "bhog_halwa"
      ? "प्रसाद हलवा भोग"
      : "नैवेद्य महाप्रसाद";

  return (
    <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
      {/* Active Abhishek Dravya Pill Indicator */}
      {isLiquidAlignedStage && activeLiquidStyle && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 rounded-full bg-black/75 border border-amber-300/55 px-3 py-0.5 text-[10.5px] font-bold text-amber-100 shadow-lg backdrop-blur-md whitespace-nowrap">
          {activeLiquidStyle.label}
        </div>
      )}

      {/* Photo-Realistic Moveable Altar Display (Deepak & Prasad angled inward toward the Deities & draggable!) */}
      {showAltarDhoop && dhoopAssetUrl && (
        <motion.div
          drag
          dragConstraints={dragConstraintsRef}
          dragMomentum={false}
          dragElastic={0.08}
          whileDrag={{ scale: 1.08 }}
          aria-label={dhoopLabel || "Moveable Sacred Diya"}
          className="pointer-events-auto touch-none cursor-grab active:cursor-grabbing absolute bottom-[13%] left-[12%] sm:left-[18%] z-30 flex flex-col items-center"
        >
          <div className="relative flex items-center justify-center">
            {/* Warm directional Jyoti aura projecting upward & inward toward the Sanctum Vigrahas */}
            <div className="pointer-events-none absolute -top-4 left-2 w-16 h-16 rounded-full bg-[radial-gradient(circle,rgba(253,224,71,0.82)_0%,rgba(249,115,22,0.36)_55%,transparent_78%)] blur-md animate-pulse" />
            <div
              style={{
                transform: dhoopAssetUrl.includes("diya-icon") && !dhoopAssetUrl.includes("ghee-diya")
                  ? "perspective(380px) rotateX(20deg) scaleX(-1) rotate(-14deg)"
                  : "perspective(380px) rotateX(22deg) rotate(12deg)",
              }}
              className="relative"
            >
              <SanctumAssetImage
                src={dhoopAssetUrl}
                fallbackKind="diya"
                alt=""
                className="relative w-14 h-14 sm:w-18 sm:h-18 object-contain drop-shadow-[0_10px_20px_rgba(249,115,22,0.78)]"
              />
            </div>
          </div>
          {dhoopLabel && (
            <span className="mt-0.5 rounded-full bg-black/75 border border-amber-300/60 px-2 py-0.5 text-[9.5px] font-semibold text-amber-100 whitespace-nowrap shadow">
              {dhoopLabel} ✥
            </span>
          )}
        </motion.div>
      )}

      {showBhogThali && (
        <motion.div
          drag
          dragConstraints={dragConstraintsRef}
          dragMomentum={false}
          dragElastic={0.08}
          whileDrag={{ scale: 1.08 }}
          aria-label={bhogLabel}
          className="pointer-events-auto touch-none cursor-grab active:cursor-grabbing absolute bottom-[13%] right-[12%] sm:right-[18%] z-30 flex flex-col items-center"
        >
          <div className="relative flex items-center justify-center">
            <div className="pointer-events-none absolute -inset-2 rounded-full bg-[radial-gradient(circle,rgba(251,191,36,0.55)_0%,transparent_72%)] blur-md" />
            <SanctumAssetImage
              src={resolvedBhogAsset}
              fallbackKind="bhog"
              alt=""
              className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-full object-cover border-2 border-amber-300/80 shadow-[0_10px_24px_rgba(0,0,0,0.68)]"
            />
          </div>
          <span className="mt-0.5 rounded-full bg-black/75 border border-amber-300/50 px-2 py-0.5 text-[9.5px] font-semibold text-amber-100 whitespace-nowrap">
            {bhogLabel} ✥
          </span>
        </motion.div>
      )}

      <canvas ref={canvasRef} className="w-full h-full block" />
    </div>
  );
};

export default RealisticPujaCanvas;
