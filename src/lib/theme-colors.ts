export interface ThemeAppearance {
  accentColor: string;
  bgColorLight: string;
  bgColorDark: string;
}

export const DEFAULT_APPEARANCE: ThemeAppearance = {
  accentColor: '#DC143C',
  bgColorLight: '#EFEFF2',
  bgColorDark: '#0D0D0F',
};

export const APPEARANCE_STORAGE_KEY = 'layers3d_appearance_v1';

export const ACCENT_PRESETS = [
  { name: 'Crimson (Default)', hex: '#DC143C' },
  { name: 'Electric Blue', hex: '#2563EB' },
  { name: 'Emerald', hex: '#059669' },
  { name: 'Royal Violet', hex: '#7C3AED' },
  { name: 'Sunset Amber', hex: '#D97706' },
  { name: 'Hot Rose', hex: '#E11D48' },
  { name: 'Cyan Pulse', hex: '#0891B2' },
  { name: 'Indigo', hex: '#4F46E5' },
];

export const BG_LIGHT_PRESETS = [
  { name: 'Pearl (Default)', hex: '#EFEFF2' },
  { name: 'Cool Slate', hex: '#EBF0F5' },
  { name: 'Soft Sky', hex: '#EDF4FF' },
  { name: 'Mint Dew', hex: '#ECFDF5' },
  { name: 'Warm Ivory', hex: '#F6F3EC' },
  { name: 'Rose Mist', hex: '#FDF1F4' },
];

export const BG_DARK_PRESETS = [
  { name: 'Obsidian (Default)', hex: '#0D0D0F' },
  { name: 'Midnight Navy', hex: '#0B1120' },
  { name: 'Carbon Slate', hex: '#111827' },
  { name: 'Deep Pine', hex: '#081410' },
  { name: 'Plum Night', hex: '#150D1A' },
  { name: 'Espresso', hex: '#15100E' },
];

export function normalizeHex(input: string | undefined | null, fallback: string): string {
  if (!input || typeof input !== 'string') return fallback;
  const raw = input.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(raw)) return raw.toUpperCase();
  if (/^#[0-9a-fA-F]{3}$/.test(raw)) {
    const r = raw[1];
    const g = raw[2];
    const b = raw[3];
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return fallback;
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = normalizeHex(hex, '#DC143C').slice(1);
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

export function mixHex(hex1: string, hex2: string, weight: number): string {
  const c1 = hexToRgb(hex1);
  const c2 = hexToRgb(hex2);
  const w = Math.max(0, Math.min(1, weight));
  const r = Math.round(c1.r * (1 - w) + c2.r * w);
  const g = Math.round(c1.g * (1 - w) + c2.g * w);
  const b = Math.round(c1.b * (1 - w) + c2.b * w);
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

export function applyThemeColorsToRoot(
  theme: 'light' | 'dark',
  appearance: Partial<ThemeAppearance>
): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const accent = normalizeHex(appearance.accentColor, DEFAULT_APPEARANCE.accentColor);
  const bgLight = normalizeHex(appearance.bgColorLight, DEFAULT_APPEARANCE.bgColorLight);
  const bgDark = normalizeHex(appearance.bgColorDark, DEFAULT_APPEARANCE.bgColorDark);

  const { r, g, b } = hexToRgb(accent);
  const hover = theme === 'dark' ? mixHex(accent, '#FFFFFF', 0.12) : mixHex(accent, '#000000', 0.14);
  const dark = mixHex(accent, '#000000', 0.24);
  const deep = mixHex(accent, '#000000', 0.38);

  root.style.setProperty('--accent-red', accent);
  root.style.setProperty('--accent-red-hover', hover);
  root.style.setProperty('--accent-red-dark', dark);
  root.style.setProperty('--accent-red-deep', deep);
  root.style.setProperty('--accent-red-glow', `rgba(${r}, ${g}, ${b}, ${theme === 'dark' ? 0.24 : 0.18})`);
  root.style.setProperty('--accent-red-subtle', `rgba(${r}, ${g}, ${b}, ${theme === 'dark' ? 0.15 : 0.09})`);
  root.style.setProperty('--accent-red-border', `rgba(${r}, ${g}, ${b}, ${theme === 'dark' ? 0.36 : 0.28})`);
  root.style.setProperty('--accent-red-shadow', `rgba(${r}, ${g}, ${b}, ${theme === 'dark' ? 0.44 : 0.32})`);
  root.style.setProperty('--border-focus', accent);
  root.style.setProperty('--shadow-glow', `0 8px 22px rgba(${r}, ${g}, ${b}, ${theme === 'dark' ? 0.3 : 0.22})`);
  root.style.setProperty('--chart-bar-crimson-soft', `rgba(${r}, ${g}, ${b}, ${theme === 'dark' ? 0.24 : 0.16})`);

  const activeBg = theme === 'dark' ? bgDark : bgLight;
  const isDefaultBg =
    (theme === 'dark' && activeBg === DEFAULT_APPEARANCE.bgColorDark) ||
    (theme === 'light' && activeBg === DEFAULT_APPEARANCE.bgColorLight);

  if (isDefaultBg) {
    root.style.removeProperty('--bg-primary');
    root.style.removeProperty('--bg-canvas');
    root.style.removeProperty('--bg-hero');
    root.style.removeProperty('--bg-card');
    root.style.removeProperty('--bg-surface');
    root.style.removeProperty('--bg-surface-elevated');
    root.style.removeProperty('--bg-surface-hover');
    root.style.removeProperty('--bg-pill');
  } else if (theme === 'dark') {
    root.style.setProperty('--bg-primary', activeBg);
    root.style.setProperty('--bg-canvas', mixHex(activeBg, '#000000', 0.28));
    root.style.setProperty('--bg-hero', mixHex(activeBg, '#FFFFFF', 0.035));
    root.style.setProperty('--bg-card', mixHex(activeBg, '#FFFFFF', 0.055));
    root.style.setProperty('--bg-surface', mixHex(activeBg, '#FFFFFF', 0.055));
    root.style.setProperty('--bg-surface-elevated', mixHex(activeBg, '#FFFFFF', 0.09));
    root.style.setProperty('--bg-surface-hover', mixHex(activeBg, '#FFFFFF', 0.13));
    root.style.setProperty('--bg-pill', mixHex(activeBg, '#FFFFFF', 0.10));
  } else {
    root.style.setProperty('--bg-primary', activeBg);
    root.style.setProperty('--bg-canvas', mixHex(activeBg, '#000000', 0.045));
    root.style.setProperty('--bg-hero', mixHex(activeBg, '#FFFFFF', 0.55));
    root.style.setProperty('--bg-card', '#FFFFFF');
    root.style.setProperty('--bg-surface', '#FFFFFF');
    root.style.setProperty('--bg-surface-elevated', mixHex(activeBg, '#FFFFFF', 0.58));
    root.style.setProperty('--bg-surface-hover', mixHex(activeBg, '#000000', 0.02));
    root.style.setProperty('--bg-pill', mixHex(activeBg, '#FFFFFF', 0.35));
  }
}
