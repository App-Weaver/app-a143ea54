"use client";

import { useEffect, useRef } from "react";

type ConfettiBurstProps = {
  trigger: number;
  colors?: string[];
};

const CHRISTMAS_COLORS = ["#FFD166", "#FDF8F0", "#DC2626", "#22C55E", "#F59E0B", "#FB7185"];

export function ConfettiBurst({ trigger, colors = CHRISTMAS_COLORS }: ConfettiBurstProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (trigger <= 0) return;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    const particles = Array.from({ length: 64 }, (_, i) => {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.75;
      const speed = 5.5 + Math.random() * 9.5;
      const shape = i % 4 === 0 ? "star" : i % 4 === 1 ? "snow" : "ribbon";
      return {
        x: width * (0.25 + Math.random() * 0.5),
        y: height * 0.4,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2.2,
        size: shape === "ribbon" ? 6 + Math.random() * 6 : 7 + Math.random() * 5,
        color: shape === "snow" ? "#FFFFFF" : colors[Math.floor(Math.random() * colors.length)],
        shape,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.24,
        life: 1,
      };
    });

    let rafId = 0;
    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      let alive = 0;
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.22;
        p.vx *= 0.985;
        p.rot += p.vrot;
        p.life -= 0.015;
        if (p.life <= 0) continue;
        alive += 1;
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;

        if (p.shape === "star") {
          ctx.beginPath();
          for (let s = 0; s < 5; s++) {
            const outerA = (s * 2 * Math.PI) / 5 - Math.PI / 2;
            const innerA = outerA + Math.PI / 5;
            const ox = Math.cos(outerA) * (p.size * 0.65);
            const oy = Math.sin(outerA) * (p.size * 0.65);
            const ix = Math.cos(innerA) * (p.size * 0.28);
            const iy = Math.sin(innerA) * (p.size * 0.28);
            if (s === 0) ctx.moveTo(ox, oy);
            else ctx.lineTo(ox, oy);
            ctx.lineTo(ix, iy);
          }
          ctx.closePath();
          ctx.fill();
        } else if (p.shape === "snow") {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 1.6;
          const r = p.size * 0.55;
          for (let k = 0; k < 3; k++) {
            const a = (k * Math.PI) / 3;
            ctx.beginPath();
            ctx.moveTo(-Math.cos(a) * r, -Math.sin(a) * r);
            ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
            ctx.stroke();
          }
        } else {
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
        }
        ctx.restore();
      }
      if (alive > 0) {
        rafId = requestAnimationFrame(draw);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [trigger, colors]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50 h-full w-full"
    />
  );
}
