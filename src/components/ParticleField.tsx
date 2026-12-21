import { useEffect, useRef } from 'react';

interface ParticleFieldProps {
  enabled?: boolean;
}

export function ParticleField({ enabled = true }: ParticleFieldProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!enabled) return;
    // Skip redundant 2D canvas particle loop on mobile/touch devices for smooth 60fps
    if (window.innerWidth < 768 || window.matchMedia('(pointer: coarse)').matches) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const count = window.innerWidth < 768 ? 28 : 55;
    const dots = Array.from({ length: count }, (_, i) => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: 0.8 + Math.random() * 1.8,
      vx: (Math.random() - 0.5) * 0.22,
      vy: -0.08 - Math.random() * 0.18,
      alpha: 0.18 + Math.random() * 0.42,
      hue: i % 3,
    }));

    let rafId = 0;
    const draw = () => {
      const style = getComputedStyle(document.documentElement);
      const colors = [
        style.getPropertyValue('--neon-blue').trim() || '#10E86B',
        style.getPropertyValue('--electric-pink').trim() || '#C9A44C',
        style.getPropertyValue('--purple-accent').trim() || '#0B8A42',
      ];
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      for (const d of dots) {
        d.x += d.vx;
        d.y += d.vy;
        if (d.y < -10) {
          d.y = canvas.height + 10;
          d.x = Math.random() * canvas.width;
        }
        if (d.x < -10) d.x = canvas.width + 10;
        if (d.x > canvas.width + 10) d.x = -10;

        ctx.globalAlpha = d.alpha;
        ctx.fillStyle = colors[d.hue];
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      rafId = requestAnimationFrame(draw);
    };
    rafId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 z-[1] opacity-55"
      aria-hidden="true"
    />
  );
}
