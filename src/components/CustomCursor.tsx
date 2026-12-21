import { useEffect, useRef, useState } from 'react';
import { useMediaQuery } from '../hooks/useMediaQuery';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export function CustomCursor() {
  const isFinePointer = useMediaQuery('(hover: hover) and (pointer: fine)');
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [cursorLabel, setCursorLabel] = useState<string>('');
  const [variant, setVariant] = useState<'default' | 'hover' | 'pressed' | 'text'>('default');

  useEffect(() => {
    if (!isFinePointer) {
      document.documentElement.classList.remove('custom-cursor-active');
      return;
    }

    document.documentElement.classList.add('custom-cursor-active');

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d') || null;
    const particles: Particle[] = [];

    const resize = () => {
      if (!canvas) return;
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    let mouseX = window.innerWidth / 2;
    let mouseY = window.innerHeight / 2;
    let ringX = mouseX;
    let ringY = mouseY;
    let lastTrailX = mouseX;
    let lastTrailY = mouseY;
    let visible = false;
    let rafId = 0;

    const palette = () => {
      const style = getComputedStyle(document.documentElement);
      return [
        style.getPropertyValue('--neon-blue').trim() || '#10E86B',
        style.getPropertyValue('--electric-pink').trim() || '#C9A44C',
        style.getPropertyValue('--purple-accent').trim() || '#0B8A42',
      ];
    };

    const onMove = (e: MouseEvent) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
      visible = true;

      const dist = Math.hypot(mouseX - lastTrailX, mouseY - lastTrailY);
      if (dist > 8 && particles.length < 48) {
        const colors = palette();
        particles.push({
          x: mouseX,
          y: mouseY,
          vx: (Math.random() - 0.5) * 0.8,
          vy: (Math.random() - 0.5) * 0.8,
          life: 1,
          maxLife: 0.45 + Math.random() * 0.35,
          size: 1.4 + Math.random() * 2.2,
          color: colors[Math.floor(Math.random() * colors.length)],
        });
        lastTrailX = mouseX;
        lastTrailY = mouseY;
      }

      const target = e.target as HTMLElement | null;
      const interactive = target?.closest(
        'a, button, [role="button"], [data-cursor], .magnetic-target'
      ) as HTMLElement | null;
      const textInput = target?.closest('input, textarea, select') as HTMLElement | null;

      if (textInput) {
        setVariant('text');
        setCursorLabel('');
      } else if (interactive) {
        setVariant('hover');
        setCursorLabel(interactive.getAttribute('data-cursor') || '');
      } else {
        setVariant('default');
        setCursorLabel('');
      }
    };

    const onDown = () => setVariant('pressed');
    const onUp = () => setVariant((v) => (v === 'pressed' ? 'hover' : v));
    const onLeave = () => {
      visible = false;
    };

    window.addEventListener('mousemove', onMove, { passive: true });
    window.addEventListener('mousedown', onDown);
    window.addEventListener('mouseup', onUp);
    document.addEventListener('mouseleave', onLeave);

    let lastTime = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      // Smooth lerp for secondary ring
      ringX += (mouseX - ringX) * 0.16;
      ringY += (mouseY - ringY) * 0.16;

      if (dotRef.current) {
        dotRef.current.style.opacity = visible ? '1' : '0';
        dotRef.current.style.transform = `translate3d(${mouseX}px, ${mouseY}px, 0) translate(-50%, -50%)`;
      }
      if (ringRef.current) {
        ringRef.current.style.opacity = visible ? '1' : '0';
        ringRef.current.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) translate(-50%, -50%)`;
      }

      if (ctx && canvas) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        for (let i = particles.length - 1; i >= 0; i--) {
          const p = particles[i];
          p.x += p.vx;
          p.y += p.vy;
          p.life -= dt / p.maxLife;
          if (p.life <= 0) {
            particles.splice(i, 1);
            continue;
          }
          ctx.globalAlpha = p.life * 0.65;
          ctx.fillStyle = p.color;
          ctx.shadowBlur = 10;
          ctx.shadowColor = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        ctx.shadowBlur = 0;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      document.documentElement.classList.remove('custom-cursor-active');
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('mouseup', onUp);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, [isFinePointer]);

  if (!isFinePointer) return null;

  const isHover = variant === 'hover';
  const isPressed = variant === 'pressed';
  const isText = variant === 'text';

  return (
    <div className="pointer-events-none fixed inset-0 z-[9999]" aria-hidden="true">
      <canvas ref={canvasRef} className="fixed inset-0 h-full w-full" />

      {/* Outer smooth-following neon ring */}
      <div
        ref={ringRef}
        className="fixed left-0 top-0 flex items-center justify-center rounded-full opacity-0 transition-[width,height,border-color,background-color,box-shadow] duration-200 ease-out"
        style={{
          width: isHover ? (cursorLabel ? 78 : 54) : isPressed ? 28 : isText ? 22 : 38,
          height: isHover ? (cursorLabel ? 78 : 54) : isPressed ? 28 : isText ? 22 : 38,
          border: isHover
            ? '1.5px solid var(--electric-pink)'
            : isText
            ? '1px dashed var(--neon-blue)'
            : '1.5px solid color-mix(in srgb, var(--neon-blue) 75%, transparent)',
          backgroundColor: isHover
            ? 'color-mix(in srgb, var(--electric-pink) 12%, transparent)'
            : 'transparent',
          boxShadow: isHover
            ? '0 0 24px color-mix(in srgb, var(--electric-pink) 55%, transparent)'
            : '0 0 18px color-mix(in srgb, var(--neon-blue) 35%, transparent)',
        }}
      >
        {cursorLabel && isHover && (
          <span className="font-mono-tech text-[9px] font-semibold uppercase tracking-[0.18em] text-white">
            {cursorLabel}
          </span>
        )}
      </div>

      {/* Main glowing dot */}
      <div
        ref={dotRef}
        className="fixed left-0 top-0 rounded-full opacity-0 transition-[width,height,background-color] duration-150"
        style={{
          width: isPressed ? 10 : isHover ? 6 : 8,
          height: isPressed ? 10 : isHover ? 6 : 8,
          background: isHover ? 'var(--electric-pink)' : 'var(--neon-blue)',
          boxShadow: isHover
            ? '0 0 14px var(--electric-pink), 0 0 26px var(--electric-pink)'
            : '0 0 12px var(--neon-blue), 0 0 24px var(--neon-blue)',
        }}
      />
    </div>
  );
}
