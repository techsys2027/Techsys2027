import type { SiteConfig } from '../types';

export function applyThemeVariables(theme?: SiteConfig['theme']) {
  if (!theme || typeof document === 'undefined') return;
  const root = document.documentElement;
  if (theme.bgPrimary) root.style.setProperty('--bg-primary', theme.bgPrimary);
  if (theme.bgSecondary) root.style.setProperty('--bg-secondary', theme.bgSecondary);
  if (theme.neonBlue) root.style.setProperty('--neon-blue', theme.neonBlue);
  if (theme.electricPink) root.style.setProperty('--electric-pink', theme.electricPink);
  if (theme.purpleAccent) root.style.setProperty('--purple-accent', theme.purpleAccent);
}
