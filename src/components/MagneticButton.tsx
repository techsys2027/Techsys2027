import React, { useRef, useState } from 'react';
import { useMediaQuery } from '../hooks/useMediaQuery';

interface MagneticButtonProps {
  children: React.ReactNode;
  className?: string;
  strength?: number;
  onClick?: (e: React.MouseEvent<HTMLElement>) => void;
  href?: string;
  target?: string;
  rel?: string;
  type?: 'button' | 'submit' | 'reset';
  disabled?: boolean;
  cursorLabel?: string;
  style?: React.CSSProperties;
  ariaLabel?: string;
}

export function MagneticButton({
  children,
  className = '',
  strength = 0.28,
  onClick,
  href,
  target,
  rel,
  type = 'button',
  disabled = false,
  cursorLabel = 'OPEN',
  style,
  ariaLabel,
}: MagneticButtonProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const isFinePointer = useMediaQuery('(hover: hover) and (pointer: fine)');

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isFinePointer || disabled || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const x = (e.clientX - (rect.left + rect.width / 2)) * strength;
    const y = (e.clientY - (rect.top + rect.height / 2)) * strength;
    setOffset({ x, y });
  };

  const handleLeave = () => {
    setOffset({ x: 0, y: 0 });
  };

  const transformStyle: React.CSSProperties = {
    transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`,
    transition:
      offset.x === 0 && offset.y === 0
        ? 'transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)'
        : 'transform 0.12s ease-out',
  };

  return (
    <div
      ref={ref}
      className="inline-block"
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
    >
      <div style={transformStyle}>
        {href ? (
          <a
            href={href}
            target={target}
            rel={rel}
            onClick={onClick}
            data-cursor={cursorLabel}
            aria-label={ariaLabel}
            className={`magnetic-target inline-flex items-center justify-center ${className}`}
            style={style}
          >
            {children}
          </a>
        ) : (
          <button
            type={type}
            disabled={disabled}
            onClick={onClick}
            data-cursor={cursorLabel}
            aria-label={ariaLabel}
            className={`magnetic-target inline-flex items-center justify-center ${className}`}
            style={style}
          >
            {children}
          </button>
        )}
      </div>
    </div>
  );
}
