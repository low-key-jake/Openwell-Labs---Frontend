'use client';

/**
 * "Enter Workspace" transition.
 * The two reaching hands (sampled into stipple particles from the source
 * image, so they stay crisp at any size and take the theme colour) slide
 * in from opposite sides. When the fingertips meet, a spark fires and a
 * flash opens straight into the IDE.
 */

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';

const SRC = '/brand/hands.jpg';
// fingertip gap in the source image (600 x 215)
const SPLIT_X = 307;
const TOUCH_Y = 108;

interface Pt { x: number; y: number; side: -1 | 1; a: number; jx: number; jy: number; d: number }

let cache: { pts: Pt[]; w: number; h: number } | null = null;

async function samplePoints(): Promise<{ pts: Pt[]; w: number; h: number }> {
  if (cache) return cache;
  const img = new Image();
  img.src = SRC;
  await img.decode();
  const w = img.naturalWidth, h = img.naturalHeight;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0);
  const data = ctx.getImageData(0, 0, w, h).data;
  const pts: Pt[] = [];
  const step = 2;
  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      const i = (y * w + x) * 4;
      const b = (data[i] + data[i + 1] + data[i + 2]) / 3;
      if (b < 70) continue;
      const side: -1 | 1 = x < SPLIT_X ? -1 : 1;
      pts.push({
        x, y, side,
        a: Math.min(1, (b - 50) / 170),
        jx: (Math.random() - 0.5) * 2,
        jy: (Math.random() - 0.5) * 2,
        // distance from the fingertip: the wrist end trails a little
        d: Math.min(1, Math.abs(x - SPLIT_X) / 300),
      });
    }
  }
  cache = { pts, w, h };
  return cache;
}

const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function HandsTransition({ active, href = '/ide', onDone }: { active: boolean; href?: string; onDone?: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const flashRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    router.prefetch(href);
    samplePoints().catch(() => {});
  }, [router, href]);

  useEffect(() => {
    if (!active) return;
    let raf = 0;
    let cancelled = false;
    let navigated = false;

    (async () => {
      const { pts, w: iw, h: ih } = await samplePoints();
      if (cancelled) return;
      const canvas = canvasRef.current!;
      const ctx = canvas.getContext('2d')!;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const vw = window.innerWidth, vh = window.innerHeight;
      canvas.width = vw * dpr; canvas.height = vh * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const css = getComputedStyle(document.documentElement);
      const ink = css.getPropertyValue('--ink').trim() || '#fff';
      const accent = css.getPropertyValue('--accent').trim() || '#fff';
      const pulse = css.getPropertyValue('--pulse').trim() || '#fff';

      const scale = Math.min((vw * 0.96) / iw, (vh * 0.7) / ih);
      const ox = vw / 2 - SPLIT_X * scale;
      const oy = vh / 2 - TOUCH_Y * scale;
      const dot = Math.max(1.2, scale * 0.95);
      const touchX = vw / 2, touchY = vh / 2;

      const T_SLIDE = 1150, T_SPARK = 1550, T_FLASH = 2150;
      const start = performance.now();

      const frame = (now: number) => {
        const t = now - start;
        ctx.clearRect(0, 0, vw, vh);

        // hands
        ctx.fillStyle = ink;
        for (const p of pts) {
          const local = Math.min(1, Math.max(0, (t - p.d * 160) / T_SLIDE));
          const e = easeOut(local);
          const travel = (1 - e) * vw * 0.75 * p.side;
          const scatter = Math.pow(1 - e, 2) * 46;
          const x = ox + p.x * scale + travel + p.jx * scatter;
          const y = oy + p.y * scale + p.jy * scatter;
          ctx.globalAlpha = p.a * (0.35 + 0.65 * e);
          ctx.fillRect(x, y, dot, dot);
        }

        // spark at the touch point
        if (t > T_SLIDE - 120) {
          const s = Math.min(1, (t - (T_SLIDE - 120)) / (T_SPARK - T_SLIDE + 120));
          const glow = ctx.createRadialGradient(touchX, touchY, 0, touchX, touchY, 26 + s * 70);
          glow.addColorStop(0, pulse);
          glow.addColorStop(0.25, accent);
          glow.addColorStop(1, 'transparent');
          ctx.globalAlpha = 0.9 * Math.min(1, s * 2);
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(touchX, touchY, 26 + s * 70, 0, Math.PI * 2);
          ctx.fill();
          // ripples
          ctx.strokeStyle = accent;
          for (let r = 0; r < 3; r++) {
            const rp = (s * 1.4 - r * 0.25);
            if (rp <= 0 || rp > 1) continue;
            ctx.globalAlpha = (1 - rp) * 0.8;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(touchX, touchY, 10 + rp * 160, 0, Math.PI * 2);
            ctx.stroke();
          }
          // sparks
          ctx.fillStyle = pulse;
          for (let k = 0; k < 18; k++) {
            const ang = (k / 18) * Math.PI * 2 + k;
            const rr = s * (60 + (k % 5) * 22);
            ctx.globalAlpha = (1 - s) * 0.9;
            ctx.fillRect(touchX + Math.cos(ang) * rr, touchY + Math.sin(ang) * rr, 2.2, 2.2);
          }
        }
        ctx.globalAlpha = 1;

        // flash that opens the IDE
        if (t > T_SPARK && flashRef.current) {
          const f = easeInOut(Math.min(1, (t - T_SPARK) / (T_FLASH - T_SPARK)));
          const r = f * Math.hypot(vw, vh);
          flashRef.current.style.clipPath = `circle(${r}px at 50% 50%)`;
          if (f > 0.85 && !navigated) {
            navigated = true;
            try { sessionStorage.setItem('ow_entry', 'hands'); } catch { /* ignore */ }
            router.push(href);
            onDone?.();
          }
        }
        if (t < T_FLASH + 1500) raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
    })();

    return () => { cancelled = true; cancelAnimationFrame(raf); };
  }, [active, href, onDone, router]);

  if (!active) return null;
  return (
    <div className="fixed inset-0 z-[300] animate-[ow-fade-in_.35s_ease_both]" aria-live="polite">
      <div className="absolute inset-0 bg-canvas" />
      <div className="absolute inset-0 ow-dots-bg opacity-40" />
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
      <div className="absolute bottom-10 left-0 right-0 text-center ow-label text-muted">Connecting you to the workspace…</div>
      <div ref={flashRef} className="absolute inset-0 bg-canvas-2" style={{ clipPath: 'circle(0px at 50% 50%)' }}>
        <div className="absolute inset-0" style={{ background: 'radial-gradient(circle at 50% 50%, var(--accent-soft), transparent 60%)' }} />
      </div>
    </div>
  );
}
