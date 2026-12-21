import React, { useRef, useState } from 'react';
import { useMediaQuery } from '../hooks/useMediaQuery';

interface TiltCard3DProps {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  maxTilt?: number;
  glareColor?: string;
  onClick?: () => void;
  id?: string;
  cursorLabel?: string;
  as?: 'div' | 'article';
}

export function TiltCard3D({
  children,
  className = '',
  style,
  maxTilt = 7,
  glareColor = 'rgba(16, 232, 107, 0.16)',
  onClick,
  id,
  cursorLabel,
  as = 'div',
}: TiltCard3DProps) {
  const isFinePointer = useMediaQuery('(hover: hover) and (pointer: fine)');
  const ref = useRef<HTMLDivElement>(null);
  const [transform, setTransform] = useState(
    'perspective(1100px) rotateX(0deg) rotateY(0deg) translateZ(0px)'
  );
  const [glare, setGlare] = useState({ x: 50, y: 50, opacity: 0 });

  const handleMove = (e: React.MouseEvent<HTMLElement>) => {
    if (!isFinePointer || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rotY = (px - 0.5) * 2 * maxTilt;
    const rotX = -(py - 0.5) * 2 * maxTilt;
    setTransform(
      `perspective(1100px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) translateZ(8px)`
    );
    setGlare({ x: px * 100, y: py * 100, opacity: 1 });
  };

  const handleLeave = () => {
    setTransform('perspective(1100px) rotateX(0deg) rotateY(0deg) translateZ(0px)');
    setGlare((g) => ({ ...g, opacity: 0 }));
  };

  const Tag = as;

  return (
    <Tag
      ref={ref as any}
      id={id}
      onClick={onClick}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      data-cursor={cursorLabel}
      className={`relative transform-gpu transition-[transform,box-shadow,border-color] duration-200 ease-out will-change-transform ${className}`}
      style={{
        ...style,
        transform,
        transformStyle: 'preserve-3d',
      }}
    >
      {/* Dynamic 3D specular metal glare following cursor */}
      {isFinePointer && (
        <div
          className="pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-300"
          aria-hidden="true"
          style={{
            opacity: glare.opacity,
            background: `radial-gradient(circle 280px at ${glare.x}% ${glare.y}%, ${glareColor}, transparent 68%)`,
          }}
        />
      )}
      {children}
    </Tag>
  );
}
