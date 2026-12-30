import React from 'react';
import {
  Brain,
  Code2,
  Compass,
  Cpu,
  Film,
  Flame,
  Gamepad2,
  Globe,
  Mic,
  Music,
  Palette,
  Presentation,
  Rocket,
  Sparkles,
  Terminal,
  Trophy,
  Zap,
} from 'lucide-react';

export const EVENT_ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  compass: Compass,
  zap: Zap,
  presentation: Presentation,
  gamepad: Gamepad2,
  sparkles: Sparkles,
  music: Music,
  trophy: Trophy,
  cpu: Cpu,
  film: Film,
  palette: Palette,
  brain: Brain,
  code: Code2,
  terminal: Terminal,
  rocket: Rocket,
  flame: Flame,
  mic: Mic,
  globe: Globe,
};

export const EVENT_ICON_OPTIONS = Object.keys(EVENT_ICON_MAP);

export function getEventIcon(key?: string) {
  return EVENT_ICON_MAP[key || 'cpu'] || Cpu;
}
