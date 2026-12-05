"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";

/**
 * The hero photo with rain falling over it. Move the pointer over the photo and the rain parts
 * around it, the way water runs off a waterproof shoe. The rain stops when the photo is off
 * screen, when the tab is hidden, and for visitors who ask for reduced motion.
 */
export function RainHero() {
  const frame = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const box = frame.current;
    const cv = canvas.current;
    const ctx = cv?.getContext("2d");
    if (!box || !cv || !ctx) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const SHELTER = 92;
    let w = 0;
    let h = 0;
    let raf = 0;
    let visible = true;
    let pointer: { x: number; y: number } | null = null;
    const drops = Array.from({ length: 80 }, () => ({ x: Math.random(), y: Math.random(), speed: 0.5 + Math.random() * 0.6, len: 14 + Math.random() * 12 }));

    const size = () => {
      const r = box.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = r.width;
      h = r.height;
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      ctx.lineCap = "round";
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = "rgba(235, 247, 255, 0.95)";
      for (const d of drops) {
        d.y += (d.speed * 9) / h;
        d.x -= (d.speed * 1.6) / w;
        if (d.y > 1.05 || d.x < -0.05) {
          d.y = -0.05;
          d.x = Math.random() * 1.1;
        }
        const x = d.x * w;
        const y = d.y * h;
        if (pointer) {
          const dx = x - pointer.x;
          const dy = y - pointer.y;
          const dist = Math.hypot(dx, dy);
          if (dist < SHELTER) {
            // The drop has hit the sheltered circle: show a small splash on its edge and restart it.
            const ex = pointer.x + (dx / (dist || 1)) * SHELTER;
            const ey = pointer.y + (dy / (dist || 1)) * SHELTER;
            ctx.beginPath();
            ctx.arc(ex, ey, 5, Math.PI, 2 * Math.PI);
            ctx.stroke();
            d.y = -0.05;
            d.x = Math.random() * 1.1;
            continue;
          }
        }
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - d.len * 0.18, y + d.len);
        ctx.stroke();
      }
      if (pointer) {
        ctx.strokeStyle = "rgba(255, 210, 31, 0.95)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(pointer.x, pointer.y, SHELTER, Math.PI * 1.08, Math.PI * 1.92);
        ctx.stroke();
      }
      raf = visible && !document.hidden ? requestAnimationFrame(draw) : 0;
    };
    const start = () => {
      if (!raf && visible && !document.hidden) raf = requestAnimationFrame(draw);
    };

    const onMove = (e: PointerEvent) => {
      const r = box.getBoundingClientRect();
      pointer = { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const onLeave = () => (pointer = null);
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      start();
    });

    size();
    start();
    io.observe(box);
    window.addEventListener("resize", size);
    document.addEventListener("visibilitychange", start);
    box.addEventListener("pointermove", onMove);
    box.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener("resize", size);
      document.removeEventListener("visibilitychange", start);
      box.removeEventListener("pointermove", onMove);
      box.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return (
    <div ref={frame} className="relative aspect-[16/10] w-full sm:aspect-[21/9] overflow-hidden rounded-[1.75rem] border-2 border-line bg-sunk shadow-[0_6px_0_0_var(--line)]">
      <Image
        src="/images/hero.jpg"
        alt="A runner in green waterproof trail shoes splashing through a puddle on a forest trail"
        fill
        sizes="(min-width: 1280px) 1280px, 100vw"
        className="object-cover"
        draggable={false}
      />
      <canvas ref={canvas} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" />
    </div>
  );
}
