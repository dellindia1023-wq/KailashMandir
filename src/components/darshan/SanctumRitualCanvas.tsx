import { useEffect, useRef } from "react";

export type ActiveRitualEffect =
  | null
  | "jal"
  | "doodh"
  | "belpatra"
  | "pushp"
  | "bhasma_belpatra"
  | "deep_pushp";

export interface ShivlingTargetCoords {
  leftX: number; // fraction 0..1
  leftY: number;
  rightX: number;
  rightY: number;
}

interface SanctumRitualCanvasProps {
  activeEffect: ActiveRitualEffect;
  aartiActive: boolean;
  diyaLit?: boolean;
  singleStream?: boolean;
  targets: ShivlingTargetCoords;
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
  kind: "water" | "milk" | "bhasma" | "belpatra" | "rose" | "marigold" | "sparkle";
  angle: number;
  spin: number;
  swayOffset: number;
}

interface RippleRing {
  x: number;
  y: number;
  rx: number;
  alpha: number;
  color: string;
}

/**
 * Draws a detailed 3-leafed Bilva Patra (Belpatra) directly on canvas
 */
function drawBelpatra(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, angle: number, alpha: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalAlpha = alpha;

  const drawLeaflet = (lx: number, ly: number, rot: number, scale: number) => {
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rot);
    ctx.scale(scale, scale);

    const grad = ctx.createLinearGradient(0, -size, 0, size * 0.4);
    grad.addColorStop(0, "#4ade80");
    grad.addColorStop(0.6, "#16a34a");
    grad.addColorStop(1, "#14532d");
    ctx.fillStyle = grad;

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(size * 0.65, -size * 0.3, size * 0.55, -size * 0.95, 0, -size * 1.25);
    ctx.bezierCurveTo(-size * 0.55, -size * 0.95, -size * 0.65, -size * 0.3, 0, 0);
    ctx.fill();

    ctx.strokeStyle = "rgba(187, 247, 208, 0.55)";
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -size * 1.05);
    ctx.stroke();

    ctx.restore();
  };

  // Petiole stem
  ctx.strokeStyle = "#15803d";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, size * 0.45);
  ctx.lineTo(0, 0);
  ctx.stroke();

  // Center leaflet + Left + Right leaflets
  drawLeaflet(0, 0, 0, 1.05);
  drawLeaflet(-size * 0.14, 0, -0.92, 0.78);
  drawLeaflet(size * 0.14, 0, 0.92, 0.78);

  ctx.restore();
}

/**
 * Draws lush rose petals or marigold blossoms on canvas
 */
function drawFlowerPetal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  angle: number,
  alpha: number,
  kind: "rose" | "marigold"
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalAlpha = alpha;

  if (kind === "rose") {
    const grad = ctx.createRadialGradient(0, -size * 0.2, 1, 0, 0, size);
    grad.addColorStop(0, "#fb7185");
    grad.addColorStop(0.65, "#e11d48");
    grad.addColorStop(1, "#881337");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, size * 0.5);
    ctx.bezierCurveTo(size * 0.95, size * 0.2, size * 0.9, -size * 0.8, 0, -size * 0.6);
    ctx.bezierCurveTo(-size * 0.9, -size * 0.8, -size * 0.95, size * 0.2, 0, size * 0.5);
    ctx.fill();
  } else {
    // Multi-layered Marigold (Genda) blossom
    ctx.fillStyle = "#f59e0b";
    for (let p = 0; p < 7; p++) {
      ctx.rotate((Math.PI * 2) / 7);
      ctx.beginPath();
      ctx.ellipse(0, size * 0.42, size * 0.28, size * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#fef08a";
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.25, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export const SanctumRitualCanvas = ({
  activeEffect,
  aartiActive,
  diyaLit = true,
  singleStream = false,
  targets,
}: SanctumRitualCanvasProps) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<DropParticle[]>([]);
  const ripplesRef = useRef<RippleRing[]>([]);
  const effectRef = useRef<ActiveRitualEffect>(activeEffect);
  const aartiRef = useRef(aartiActive);
  const diyaRef = useRef(diyaLit);
  const singleRef = useRef(singleStream);
  const targetsRef = useRef(targets);

  useEffect(() => {
    effectRef.current = activeEffect;
  }, [activeEffect]);

  useEffect(() => {
    aartiRef.current = aartiActive;
  }, [aartiActive]);

  useEffect(() => {
    diyaRef.current = diyaLit;
  }, [diyaLit]);

  useEffect(() => {
    singleRef.current = singleStream;
  }, [singleStream]);

  useEffect(() => {
    targetsRef.current = targets;
  }, [targets]);

  // Burst initial shower immediately when Belpatra or Pushp triggers
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !activeEffect) return;
    const w = canvas.width || 400;
    const h = canvas.height || 380;

    if (activeEffect === "belpatra" || activeEffect === "bhasma_belpatra") {
      for (let i = 0; i < 24; i++) {
        const towardsTwin = i < 16;
        const targetX = towardsTwin
          ? (i % 2 === 0 ? targets.leftX : targets.rightX) * w + (Math.random() - 0.5) * (w * 0.16)
          : Math.random() * w;
        particlesRef.current.push({
          x: targetX,
          y: -Math.random() * h * 0.35,
          vx: (Math.random() - 0.5) * 0.7,
          vy: 1.5 + Math.random() * 1.4,
          size: 8 + Math.random() * 6,
          alpha: 0.96,
          life: 0,
          maxLife: 155 + Math.random() * 65,
          kind: "belpatra",
          angle: Math.random() * Math.PI * 2,
          spin: (Math.random() - 0.5) * 0.05,
          swayOffset: Math.random() * 10,
        });
      }
    }

    if (activeEffect === "pushp" || activeEffect === "deep_pushp") {
      for (let i = 0; i < 36; i++) {
        particlesRef.current.push({
          x: Math.random() * w,
          y: -Math.random() * h * 0.4,
          vx: (Math.random() - 0.5) * 0.9,
          vy: 1.4 + Math.random() * 1.6,
          size: 6 + Math.random() * 6,
          alpha: 0.96,
          life: 0,
          maxLife: 165 + Math.random() * 70,
          kind: i % 3 === 0 ? "marigold" : "rose",
          angle: Math.random() * Math.PI * 2,
          spin: (Math.random() - 0.5) * 0.06,
          swayOffset: Math.random() * 10,
        });
      }
    }
  }, [activeEffect, targets]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = parent.getBoundingClientRect();
      canvas.width = Math.max(300, Math.round(rect.width * dpr));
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
      const tgt = targetsRef.current;
      const leftX = tgt.leftX * w;
      const leftY = tgt.leftY * h;
      const rightX = tgt.rightX * w;
      const rightY = tgt.rightY * h;

      ctx.clearRect(0, 0, w, h);

      const eff = effectRef.current;
      const isLiquid = eff === "jal" || eff === "doodh";

      // 1. REALISTIC SINGLE OR TWIN PARALLEL LIQUID ABHISHEK STREAMS + JALAHARI RIPPLES
      if (isLiquid) {
        const isMilk = eff === "doodh";
        const pourPoints = singleRef.current
          ? [{ sx: leftX - w * 0.03, sy: h * 0.065, tx: leftX, ty: leftY }]
          : [
              { sx: leftX - w * 0.035, sy: h * 0.065, tx: leftX, ty: leftY },
              { sx: rightX - w * 0.035, sy: h * 0.075, tx: rightX, ty: rightY },
            ];

        pourPoints.forEach((p, idx) => {
          // Soft luminous sanctum wet aura on Shivling crown
          const glow = ctx.createRadialGradient(p.tx, p.ty, 2, p.tx, p.ty, w * 0.14);
          glow.addColorStop(0, isMilk ? "rgba(255, 253, 240, 0.55)" : "rgba(186, 230, 253, 0.55)");
          glow.addColorStop(0.55, isMilk ? "rgba(254, 243, 199, 0.2)" : "rgba(56, 189, 248, 0.2)");
          glow.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(p.tx, p.ty, w * 0.14, 0, Math.PI * 2);
          ctx.fill();

          // Multi-layer wavy parabolic fluid ribbon from Kalash spout -> Shivling head
          const wave = Math.sin(t * 3 + idx * 1.4) * (w * 0.005);
          ctx.save();
          ctx.shadowBlur = isMilk ? 14 : 18;
          ctx.shadowColor = isMilk ? "rgba(255,255,255,0.9)" : "rgba(125,211,252,0.95)";

          // Outer shimmering stream
          const streamGrad = ctx.createLinearGradient(p.sx, p.sy, p.tx, p.ty);
          if (isMilk) {
            streamGrad.addColorStop(0, "rgba(255, 255, 255, 0.96)");
            streamGrad.addColorStop(0.7, "rgba(255, 250, 235, 0.92)");
            streamGrad.addColorStop(1, "rgba(255, 255, 255, 0.85)");
          } else {
            streamGrad.addColorStop(0, "rgba(224, 242, 254, 0.92)");
            streamGrad.addColorStop(0.5, "rgba(186, 230, 253, 0.82)");
            streamGrad.addColorStop(1, "rgba(255, 255, 255, 0.95)");
          }

          ctx.strokeStyle = streamGrad;
          ctx.lineCap = "round";
          ctx.lineWidth = Math.max(4, w * (isMilk ? 0.015 : 0.012));
          ctx.beginPath();
          ctx.moveTo(p.sx, p.sy);
          ctx.quadraticCurveTo(p.sx + w * 0.025 + wave, (p.sy + p.ty) * 0.45, p.tx, p.ty);
          ctx.stroke();

          // Bright white specular highlight filament inside stream
          ctx.strokeStyle = "rgba(255,255,255,0.9)";
          ctx.lineWidth = Math.max(1.8, w * 0.0045);
          ctx.beginPath();
          ctx.moveTo(p.sx, p.sy);
          ctx.quadraticCurveTo(p.sx + w * 0.022 - wave * 0.5, (p.sy + p.ty) * 0.45, p.tx, p.ty);
          ctx.stroke();
          ctx.restore();

          // Spawn splash droplets on Shivling top
          for (let d = 0; d < 2; d++) {
            const burstAngle = -Math.PI + Math.random() * Math.PI * 2;
            particlesRef.current.push({
              x: p.tx + (Math.random() - 0.5) * 6,
              y: p.ty + (Math.random() - 0.5) * 4,
              vx: Math.cos(burstAngle) * (1.2 + Math.random() * 2.2),
              vy: Math.sin(burstAngle) * (1.0 + Math.random() * 1.5) - 0.6,
              size: 2.2 + Math.random() * 2.8,
              alpha: 0.92,
              life: 0,
              maxLife: 24 + Math.random() * 18,
              kind: isMilk ? "milk" : "water",
              angle: 0,
              spin: 0,
              swayOffset: 0,
            });
          }

          // Concentric silver Jalahari basin ripples every ~10 frames
          if (tick % 10 === idx * 5) {
            ripplesRef.current.push({
              x: p.tx,
              y: p.ty + h * 0.04,
              rx: w * 0.03,
              alpha: 0.8,
              color: isMilk ? "255, 252, 240" : "186, 230, 253",
            });
          }
        });
      }

      // 2. CONTINUOUS AMBIENT SHOWER EMISSION FOR ACTIVE BELPATRA / BHASMA / PUSHP
      if ((eff === "belpatra" || eff === "bhasma_belpatra") && tick % 5 === 0) {
        particlesRef.current.push({
          x: Math.random() < 0.7
            ? (Math.random() < 0.5 ? leftX : rightX) + (Math.random() - 0.5) * w * 0.2
            : Math.random() * w,
          y: -15,
          vx: (Math.random() - 0.5) * 0.6,
          vy: 1.4 + Math.random() * 1.2,
          size: 8 + Math.random() * 5,
          alpha: 0.95,
          life: 0,
          maxLife: 145,
          kind: eff === "bhasma_belpatra" && Math.random() < 0.45 ? "bhasma" : "belpatra",
          angle: Math.random() * Math.PI * 2,
          spin: (Math.random() - 0.5) * 0.05,
          swayOffset: Math.random() * 10,
        });
      }

      if ((eff === "pushp" || eff === "deep_pushp") && tick % 4 === 0) {
        particlesRef.current.push({
          x: Math.random() * w,
          y: -15,
          vx: (Math.random() - 0.5) * 0.8,
          vy: 1.5 + Math.random() * 1.3,
          size: 6 + Math.random() * 5,
          alpha: 0.95,
          life: 0,
          maxLife: 150,
          kind: Math.random() < 0.35 ? "marigold" : "rose",
          angle: Math.random() * Math.PI * 2,
          spin: (Math.random() - 0.5) * 0.05,
          swayOffset: Math.random() * 10,
        });
      }

      // Subtle divine ambient golden shimmer when Diya lit
      if (diyaRef.current && tick % 18 === 0) {
        particlesRef.current.push({
          x: (Math.random() < 0.5 ? leftX : rightX) + (Math.random() - 0.5) * w * 0.35,
          y: h * (0.25 + Math.random() * 0.55),
          vx: (Math.random() - 0.5) * 0.3,
          vy: -0.4 - Math.random() * 0.5,
          size: 1.8 + Math.random() * 2,
          alpha: 0.75,
          life: 0,
          maxLife: 55,
          kind: "sparkle",
          angle: 0,
          spin: 0,
          swayOffset: 0,
        });
      }

      // Update & Draw Ripples in Jalahari
      for (let i = ripplesRef.current.length - 1; i >= 0; i--) {
        const rp = ripplesRef.current[i];
        rp.rx += w * 0.0022;
        rp.alpha -= 0.022;
        if (rp.alpha <= 0) {
          ripplesRef.current.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.strokeStyle = `rgba(${rp.color}, ${rp.alpha.toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(rp.x, rp.y, rp.rx, rp.rx * 0.52, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Update & Draw All Particles
      for (let i = particlesRef.current.length - 1; i >= 0; i--) {
        const pt = particlesRef.current[i];
        pt.life += 1;
        if (pt.life >= pt.maxLife || pt.y > h + 30) {
          particlesRef.current.splice(i, 1);
          continue;
        }

        if (pt.kind === "water" || pt.kind === "milk") {
          pt.vy += 0.14; // gravity
        } else if (pt.kind === "belpatra" || pt.kind === "rose" || pt.kind === "marigold") {
          pt.x += Math.sin(t + pt.swayOffset) * 0.65;
        }

        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.angle += pt.spin;

        const fadeRatio = 1 - Math.max(0, (pt.life - pt.maxLife * 0.72) / (pt.maxLife * 0.28));
        const a = Math.max(0, pt.alpha * fadeRatio);

        if (pt.kind === "water") {
          ctx.fillStyle = `rgba(224, 242, 254, ${a.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
          ctx.fill();
        } else if (pt.kind === "milk") {
          ctx.fillStyle = `rgba(255, 253, 245, ${a.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size * 1.15, 0, Math.PI * 2);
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
          drawBelpatra(ctx, pt.x, pt.y, pt.size, pt.angle, a);
        } else if (pt.kind === "rose" || pt.kind === "marigold") {
          drawFlowerPetal(ctx, pt.x, pt.y, pt.size, pt.angle, a, pt.kind);
        }
      }

      // 3. REALISTIC ROTATING BRASS AARTI THALI WITH WARM RADIANCE
      if (aartiRef.current) {
        const orbitAngle = t * 0.9;
        const ax = w * 0.48 + Math.cos(orbitAngle) * (w * 0.25);
        const ay = h * 0.42 + Math.sin(orbitAngle) * (h * 0.18);
        const thaliR = Math.max(24, w * 0.068);

        // Warm golden illumination across sanctum
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const fireGlow = ctx.createRadialGradient(ax, ay, 2, ax, ay, thaliR * 3.4);
        fireGlow.addColorStop(0, "rgba(251, 191, 36, 0.55)");
        fireGlow.addColorStop(0.5, "rgba(249, 115, 22, 0.22)");
        fireGlow.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = fireGlow;
        ctx.beginPath();
        ctx.arc(ax, ay, thaliR * 3.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Ornate Brass Plate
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

        // 5 Flickering Panchaarti Diya Flames around rim
        for (let f = 0; f < 5; f++) {
          const fa = (f * Math.PI * 2) / 5 + t * 0.3;
          const fx = Math.cos(fa) * (thaliR * 0.65);
          const fy = Math.sin(fa) * (thaliR * 0.65);
          const flicker = 1 + Math.sin(t * 6 + f) * 0.16;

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

  const showDualKalash = activeEffect === "jal" || activeEffect === "doodh";
  const kalashTargets = singleStream ? [targets.leftX] : [targets.leftX, targets.rightX];

  return (
    <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
      {/* Ornate Tilted Brass Kalash SVGs Positioned Precisely Above Shivling(s) */}
      {showDualKalash && (
        <>
          {kalashTargets.map((xFrac, idx) => (
            <div
              key={`kalash-${idx}`}
              style={{
                left: `${(xFrac - 0.055) * 100}%`,
                top: idx === 0 ? "1%" : "2%",
              }}
              className="absolute -translate-x-1/2 animate-seva-kalash drop-shadow-[0_6px_16px_rgba(251,191,36,0.65)]"
            >
              <svg viewBox="0 0 80 72" className="w-12 h-11 sm:w-16 sm:h-14">
                <defs>
                  <linearGradient id={`brass-${idx}`} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#fef08a" />
                    <stop offset="45%" stopColor="#f59e0b" />
                    <stop offset="100%" stopColor="#78350f" />
                  </linearGradient>
                </defs>
                {/* Kalash Lota Body */}
                <path
                  d="M24 22 C14 30, 12 48, 26 60 C34 66, 46 66, 54 60 C68 48, 66 30, 56 22 Z"
                  fill={`url(#brass-${idx})`}
                  stroke="#fde68a"
                  strokeWidth="1.5"
                />
                {/* Kalash Rim & Spout */}
                <ellipse cx="40" cy="18" rx="16" ry="5" fill="#d97706" stroke="#fef08a" strokeWidth="1.5" />
                <ellipse cx="40" cy="18" rx="11" ry="3" fill={activeEffect === "doodh" ? "#fffbeb" : "#bae6fd"} />
                {/* Sacred Swastik Accent */}
                <circle cx="40" cy="43" r="6" fill="none" stroke="#fef3c7" strokeWidth="1.4" />
              </svg>
            </div>
          ))}
        </>
      )}

      {/* 60fps Canvas Fluid Stream, Ripples, Bilvapatra, Flower Petals & Brass Aarti Glow */}
      <canvas ref={canvasRef} className="w-full h-full block" />
    </div>
  );
};

export default SanctumRitualCanvas;
