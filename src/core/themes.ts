import {
  BackgroundMotif,
  CustomColors,
  LayoutMode,
  SurfaceStyle,
  ThemeDefinition,
  ThemeId,
  TimerFontId,
  UiFontId,
} from '../types/app';

export const THEMES: readonly ThemeDefinition[] = [
  {
    id: 'burgundy',
    name: 'Burgundy Atelier',
    mode: 'dark',
    tagline: 'Deep oxblood velvet mat with champagne gold & warm ivory type',
    colors: {
      bg: '#16090e',
      surface: '#210e15',
      surfaceMuted: '#2d141e',
      border: '#44202e',
      text: '#f8efe8',
      textMuted: '#c7aeb5',
      accent: '#e0a96d',
      accentFg: '#1b0b08',
      ready: '#5dd39e',
      hold: '#f2b866',
      danger: '#f27878',
    },
  },
  {
    id: 'plum',
    name: 'Merlot Velvet',
    mode: 'dark',
    tagline: 'Rich wine dusk paired with dusty rose highlight',
    colors: {
      bg: '#140b14',
      surface: '#1f121f',
      surfaceMuted: '#2c1a2c',
      border: '#412841',
      text: '#f6edf4',
      textMuted: '#c3acc0',
      accent: '#e28aa6',
      accentFg: '#1b0810',
      ready: '#63d297',
      hold: '#f0b86e',
      danger: '#f07178',
    },
  },
  {
    id: 'obsidian',
    name: 'Obsidian',
    mode: 'dark',
    tagline: 'Deep slate studio with crisp cobalt signals',
    colors: {
      bg: '#0c0f14',
      surface: '#131820',
      surfaceMuted: '#1c232f',
      border: '#283242',
      text: '#f1f5f9',
      textMuted: '#9aa7b8',
      accent: '#5b9cf6',
      accentFg: '#06101f',
      ready: '#34d399',
      hold: '#fbbf24',
      danger: '#f87171',
    },
  },
  {
    id: 'carbon',
    name: 'Carbon Brass',
    mode: 'dark',
    tagline: 'Smoked charcoal matte with warm instrument amber',
    colors: {
      bg: '#111010',
      surface: '#1a1818',
      surfaceMuted: '#252221',
      border: '#35312f',
      text: '#f5f2ee',
      textMuted: '#b0a69f',
      accent: '#f0a83c',
      accentFg: '#171004',
      ready: '#5ed394',
      hold: '#f7c95c',
      danger: '#f0726b',
    },
  },
  {
    id: 'nord',
    name: 'Nord Frost',
    mode: 'dark',
    tagline: 'Calm polar slate tuned for late-night solving',
    colors: {
      bg: '#1a2029',
      surface: '#222936',
      surfaceMuted: '#2b3443',
      border: '#394559',
      text: '#eceff4',
      textMuted: '#b0bccd',
      accent: '#7ac2e0',
      accentFg: '#0b1922',
      ready: '#7bc992',
      hold: '#e5bc73',
      danger: '#e4747d',
    },
  },
  {
    id: 'emerald',
    name: 'Botanical Matte',
    mode: 'dark',
    tagline: 'Forest green desk felt with warm sage & copper highlights',
    colors: {
      bg: '#0c1512',
      surface: '#13211c',
      surfaceMuted: '#1c2f28',
      border: '#2b443b',
      text: '#edf5f1',
      textMuted: '#a2b8ae',
      accent: '#d9a46c',
      accentFg: '#160f06',
      ready: '#5ee0a4',
      hold: '#f5c058',
      danger: '#ef7676',
    },
  },
  {
    id: 'paper',
    name: 'Rosewood Paper',
    mode: 'light',
    tagline: 'Warm archival cream with refined burgundy ink accents',
    colors: {
      bg: '#f5f0eb',
      surface: '#fdfaf7',
      surfaceMuted: '#ebe2da',
      border: '#d6c8be',
      text: '#241418',
      textMuted: '#6a4d55',
      accent: '#7f1d32',
      accentFg: '#fdf7f8',
      ready: '#166534',
      hold: '#a16207',
      danger: '#b91c1c',
    },
  },
  {
    id: 'daylight',
    name: 'Daylight',
    mode: 'light',
    tagline: 'Clean competition white with crisp slate contrast',
    colors: {
      bg: '#f6f7f9',
      surface: '#ffffff',
      surfaceMuted: '#edf0f4',
      border: '#d7dde7',
      text: '#0f172a',
      textMuted: '#475569',
      accent: '#1d4ed8',
      accentFg: '#ffffff',
      ready: '#15803d',
      hold: '#b45309',
      danger: '#b91c1c',
    },
  },
] as const;

export const THEME_MAP: Record<Exclude<ThemeId, 'custom'>, ThemeDefinition> =
  THEMES.reduce(
    (acc, theme) => {
      acc[theme.id] = theme;
      return acc;
    },
    {} as Record<Exclude<ThemeId, 'custom'>, ThemeDefinition>,
  );

export function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
}

export function isValidThemeId(value: unknown): value is ThemeId {
  return value === 'custom' || (typeof value === 'string' && value in THEME_MAP);
}

export function getRelativeLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const toLinear = (c: number) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function getContrastTextFor(bgHex: string): string {
  if (!isHexColor(bgHex)) return '#ffffff';
  return getRelativeLuminance(bgHex) > 0.45 ? '#140c0f' : '#f8f2ee';
}

export function getThemeMode(themeId: ThemeId, customColors: CustomColors): 'dark' | 'light' {
  if (themeId === 'custom') {
    return getRelativeLuminance(customColors.bg) > 0.48 ? 'light' : 'dark';
  }
  return (THEME_MAP[themeId] ?? THEME_MAP.burgundy).mode;
}

export function getActiveColors(themeId: ThemeId, customColors: CustomColors): CustomColors {
  if (themeId === 'custom') {
    return customColors;
  }
  return (THEME_MAP[themeId] ?? THEME_MAP.burgundy).colors;
}

export function getThemeName(themeId: ThemeId): string {
  if (themeId === 'custom') return 'Custom Studio';
  return (THEME_MAP[themeId] ?? THEME_MAP.burgundy).name;
}

export function getOppositeModeTheme(
  current: ThemeId,
  customColors: CustomColors,
): ThemeId {
  return getThemeMode(current, customColors) === 'dark' ? 'paper' : 'burgundy';
}

export const TIMER_FONT_OPTIONS: ReadonlyArray<{
  id: TimerFontId;
  label: string;
  cssFamily: string;
  vibe: string;
}> = [
  { id: 'oxanium', label: 'Oxanium', cssFamily: '"Oxanium", ui-sans-serif, sans-serif', vibe: 'Precision stopwatch' },
  { id: 'jetbrains', label: 'JetBrains Mono', cssFamily: '"JetBrains Mono", ui-monospace, monospace', vibe: 'Crisp tabular mono' },
  { id: 'ibm-plex', label: 'IBM Plex Mono', cssFamily: '"IBM Plex Mono", ui-monospace, monospace', vibe: 'Technical instrument' },
  { id: 'outfit', label: 'Outfit', cssFamily: '"Outfit", ui-sans-serif, sans-serif', vibe: 'Sculpted geometric' },
  { id: 'fraunces', label: 'Fraunces', cssFamily: '"Fraunces", ui-serif, Georgia, serif', vibe: 'Warm editorial serif' },
];

export const UI_FONT_OPTIONS: ReadonlyArray<{
  id: UiFontId;
  label: string;
  cssFamily: string;
}> = [
  { id: 'dm-sans', label: 'DM Sans', cssFamily: '"DM Sans", ui-sans-serif, sans-serif' },
  { id: 'outfit', label: 'Outfit', cssFamily: '"Outfit", ui-sans-serif, sans-serif' },
  { id: 'plus-jakarta', label: 'Plus Jakarta', cssFamily: '"Plus Jakarta Sans", ui-sans-serif, sans-serif' },
  { id: 'fraunces', label: 'Fraunces Serif', cssFamily: '"Fraunces", ui-serif, Georgia, serif' },
];

export function getTimerFontFamily(id: TimerFontId): string {
  return (
    TIMER_FONT_OPTIONS.find((item) => item.id === id)?.cssFamily ??
    TIMER_FONT_OPTIONS[0].cssFamily
  );
}

export function getUiFontFamily(id: UiFontId): string {
  return (
    UI_FONT_OPTIONS.find((item) => item.id === id)?.cssFamily ??
    UI_FONT_OPTIONS[0].cssFamily
  );
}

export const LAYOUT_MODE_OPTIONS: ReadonlyArray<{
  id: LayoutMode;
  label: string;
  description: string;
}> = [
  { id: 'standard', label: 'Right Rail', description: 'Classic stage with stats & solves on the right' },
  { id: 'left-rail', label: 'Left Rail', description: 'csTimer-style solve list & summary on the left' },
  { id: 'focus', label: 'Focus Stage', description: 'Full-width uncluttered mat for pure timing' },
  { id: 'split', label: 'Split Studio', description: 'Balanced 50/50 split between timer and analytics' },
  { id: 'bottom-strip', label: 'Bottom Tray', description: 'Wide timer overhead with horizontal stats & solves below' },
];

export const BACKGROUND_MOTIF_OPTIONS: ReadonlyArray<{
  id: BackgroundMotif;
  label: string;
  description: string;
}> = [
  { id: 'facets', label: 'Octa Facets', description: 'Subtle crystalline geometry anchored behind the timer' },
  { id: 'halo', label: 'Warm Halo', description: 'Soft ambient stage spotlight tinted by your accent' },
  { id: 'weave', label: 'Mat Weave', description: 'Tactile fine grid evocative of a competition desk mat' },
  { id: 'clean', label: 'Clean', description: 'Pure solid canvas with zero background texture' },
];

export const SURFACE_STYLE_OPTIONS: ReadonlyArray<{
  id: SurfaceStyle;
  label: string;
}> = [
  { id: 'hairline', label: 'Hairline' },
  { id: 'elevated', label: 'Soft Depth' },
  { id: 'borderless', label: 'Borderless Mat' },
];

export const HOLD_DELAY_OPTIONS: ReadonlyArray<{ value: number; label: string }> = [
  { value: 0, label: 'Instant (0 ms)' },
  { value: 150, label: 'Fast (150 ms)' },
  { value: 300, label: 'WCA Stackmat (300 ms)' },
  { value: 550, label: 'Strict (550 ms)' },
];

export const CUSTOM_COLOR_FIELDS: ReadonlyArray<{
  key: keyof CustomColors;
  label: string;
  hint: string;
}> = [
  { key: 'bg', label: 'Canvas background', hint: 'Main desk mat color' },
  { key: 'surface', label: 'Panel surface', hint: 'Stage and sidebar cards' },
  { key: 'surfaceMuted', label: 'Secondary surface', hint: 'Inset tracks & active rows' },
  { key: 'border', label: 'Border hairline', hint: 'Subtle divider lines' },
  { key: 'text', label: 'Primary text', hint: 'Timer digits & headings' },
  { key: 'textMuted', label: 'Muted text', hint: 'Labels & metadata' },
  { key: 'accent', label: 'Accent color', hint: 'Buttons, active tabs & glow' },
  { key: 'ready', label: 'Ready signal', hint: 'Hold-to-start green' },
  { key: 'hold', label: 'Hold warning', hint: 'Inspection / hold state' },
  { key: 'danger', label: 'Penalty / DNF', hint: 'Alert & DNF state' },
];

export function generateHarmoniousColors(seedHue: number, mode: 'dark' | 'light'): CustomColors {
  const h = ((seedHue % 360) + 360) % 360;
  const accentHue = (h + 36) % 360;

  const hslToHex = (hue: number, sat: number, light: number) => {
    const s = sat / 100;
    const l = light / 100;
    const a = s * Math.min(l, 1 - l);
    const f = (n: number) => {
      const k = (n + hue / 30) % 12;
      const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
      return Math.round(255 * color)
        .toString(16)
        .padStart(2, '0');
    };
    return `#${f(0)}${f(8)}${f(4)}`;
  };

  if (mode === 'light') {
    const accent = hslToHex(h, 62, 34);
    return {
      bg: hslToHex(h, 24, 95),
      surface: hslToHex(h, 30, 99),
      surfaceMuted: hslToHex(h, 20, 90),
      border: hslToHex(h, 16, 82),
      text: hslToHex(h, 32, 12),
      textMuted: hslToHex(h, 16, 38),
      accent,
      accentFg: getContrastTextFor(accent),
      ready: '#166534',
      hold: '#a16207',
      danger: '#b91c1c',
    };
  }

  const accent = hslToHex(accentHue, 68, 66);
  return {
    bg: hslToHex(h, 40, 7),
    surface: hslToHex(h, 38, 11),
    surfaceMuted: hslToHex(h, 34, 16),
    border: hslToHex(h, 30, 23),
    text: hslToHex(accentHue, 34, 94),
    textMuted: hslToHex(h, 18, 70),
    accent,
    accentFg: getContrastTextFor(accent),
    ready: '#5dd39e',
    hold: '#f2b866',
    danger: '#f27878',
  };
}
