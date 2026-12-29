import {
  BackgroundMotif,
  CustomColors,
  DecimalPrecision,
  LayoutMode,
  PuzzleEvent,
  PuzzleThemeOverride,
  SurfaceStyle,
  ThemeId,
  TimerFontId,
  UiDensity,
  UiFontId,
  UserPreferences,
  WidgetVisibility,
} from '../types/app';
import { isHexColor, isValidThemeId, THEME_MAP } from './themes';

export const PREFERENCES_STORAGE_KEY = 'octatimer.preferences.v2';

export const DEFAULT_WIDGETS: WidgetVisibility = {
  showScramble: true,
  showScramblePreview: true,
  showStatsRail: true,
  showSolveList: true,
  showGreeting: true,
  showShortcutHints: true,
  showGeometryArt: true,
};

export const DEFAULT_PREFERENCES: UserPreferences = {
  theme: 'burgundy',
  customColors: { ...THEME_MAP.burgundy.colors },
  activeEvent: 'fto',
  activeSessionId: 'default-fto',
  cuberName: '',
  mainCube3x3: 'Primary 3x3',
  mainCubeFto: 'Primary FTO',
  layoutMode: 'standard',
  timerFont: 'oxanium',
  uiFont: 'dm-sans',
  timerSizePx: 108,
  timerWeight: 600,
  timerTracking: -0.02,
  scrambleSizePx: 18,
  cornerRadiusPx: 16,
  backgroundMotif: 'facets',
  surfaceStyle: 'hairline',
  accentGlowStrength: 55,
  panelOpacity: 74,
  decimals: 2,
  density: 'comfortable',
  widgets: { ...DEFAULT_WIDGETS },
  inspectionEnabled: true,
  inspectionAudio: true,
  solveAudio: true,
  soundVolume: 0.7,
  holdDelayMs: 300,
  hideUiWhileTiming: true,
  reducedMotion: false,
};

const VALID_EVENTS: readonly PuzzleEvent[] = ['3x3', 'fto'];
const VALID_LAYOUTS: readonly LayoutMode[] = [
  'standard',
  'left-rail',
  'focus',
  'split',
  'bottom-strip',
];
const VALID_TIMER_FONTS: readonly TimerFontId[] = [
  'oxanium',
  'jetbrains',
  'ibm-plex',
  'outfit',
  'fraunces',
];
const VALID_UI_FONTS: readonly UiFontId[] = [
  'dm-sans',
  'outfit',
  'plus-jakarta',
  'fraunces',
];
const VALID_MOTIFS: readonly BackgroundMotif[] = ['facets', 'weave', 'halo', 'clean'];
const VALID_SURFACES: readonly SurfaceStyle[] = ['hairline', 'elevated', 'borderless'];
const VALID_DECIMALS: readonly DecimalPrecision[] = [2, 3];
const VALID_DENSITIES: readonly UiDensity[] = ['comfortable', 'compact'];
const VALID_WEIGHTS = new Set([400, 500, 600, 700]);
const VALID_HOLD_DELAYS = new Set([0, 150, 300, 550]);

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function sanitizeCustomColors(raw: unknown): CustomColors {
  const fallback = THEME_MAP.burgundy.colors;
  if (!raw || typeof raw !== 'object') return { ...fallback };
  const input = raw as Partial<Record<keyof CustomColors, unknown>>;
  return {
    bg: isHexColor(input.bg) ? input.bg : fallback.bg,
    surface: isHexColor(input.surface) ? input.surface : fallback.surface,
    surfaceMuted: isHexColor(input.surfaceMuted) ? input.surfaceMuted : fallback.surfaceMuted,
    border: isHexColor(input.border) ? input.border : fallback.border,
    text: isHexColor(input.text) ? input.text : fallback.text,
    textMuted: isHexColor(input.textMuted) ? input.textMuted : fallback.textMuted,
    accent: isHexColor(input.accent) ? input.accent : fallback.accent,
    accentFg: isHexColor(input.accentFg) ? input.accentFg : fallback.accentFg,
    ready: isHexColor(input.ready) ? input.ready : fallback.ready,
    hold: isHexColor(input.hold) ? input.hold : fallback.hold,
    danger: isHexColor(input.danger) ? input.danger : fallback.danger,
  };
}

function sanitizePuzzleThemes(
  raw: unknown,
): Partial<Record<PuzzleEvent, PuzzleThemeOverride>> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const input = raw as Partial<Record<PuzzleEvent, unknown>>;
  const out: Partial<Record<PuzzleEvent, PuzzleThemeOverride>> = {};
  for (const ev of VALID_EVENTS) {
    const entry = input[ev];
    if (entry && typeof entry === 'object') {
      const obj = entry as Partial<Record<'theme' | 'customColors', unknown>>;
      const theme: ThemeId = isValidThemeId(obj.theme) ? obj.theme : DEFAULT_PREFERENCES.theme;
      out[ev] = {
        theme,
        customColors: sanitizeCustomColors(obj.customColors),
      };
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export function getEffectiveTheme(
  prefs: Pick<UserPreferences, 'theme' | 'customColors' | 'puzzleThemes'>,
  event: PuzzleEvent,
): { theme: ThemeId; customColors: CustomColors; isOverride: boolean } {
  const override = prefs.puzzleThemes?.[event];
  if (override) {
    return {
      theme: override.theme,
      customColors: override.customColors,
      isOverride: true,
    };
  }
  return {
    theme: prefs.theme,
    customColors: prefs.customColors,
    isOverride: false,
  };
}

function sanitizeWidgets(raw: unknown): WidgetVisibility {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_WIDGETS };
  const input = raw as Partial<Record<keyof WidgetVisibility, unknown>>;
  return {
    showScramble:
      typeof input.showScramble === 'boolean'
        ? input.showScramble
        : DEFAULT_WIDGETS.showScramble,
    showScramblePreview:
      typeof input.showScramblePreview === 'boolean'
        ? input.showScramblePreview
        : DEFAULT_WIDGETS.showScramblePreview,
    showStatsRail:
      typeof input.showStatsRail === 'boolean'
        ? input.showStatsRail
        : DEFAULT_WIDGETS.showStatsRail,
    showSolveList:
      typeof input.showSolveList === 'boolean'
        ? input.showSolveList
        : DEFAULT_WIDGETS.showSolveList,
    showGreeting:
      typeof input.showGreeting === 'boolean'
        ? input.showGreeting
        : DEFAULT_WIDGETS.showGreeting,
    showShortcutHints:
      typeof input.showShortcutHints === 'boolean'
        ? input.showShortcutHints
        : DEFAULT_WIDGETS.showShortcutHints,
    showGeometryArt:
      typeof input.showGeometryArt === 'boolean'
        ? input.showGeometryArt
        : DEFAULT_WIDGETS.showGeometryArt,
  };
}

export function sanitizePreferences(raw: unknown): UserPreferences {
  if (!raw || typeof raw !== 'object') {
    return {
      ...DEFAULT_PREFERENCES,
      customColors: { ...DEFAULT_PREFERENCES.customColors },
      widgets: { ...DEFAULT_WIDGETS },
    };
  }

  const input = raw as Partial<Record<keyof UserPreferences, unknown>>;
  const theme = isValidThemeId(input.theme) ? input.theme : DEFAULT_PREFERENCES.theme;

  const activeEvent =
    typeof input.activeEvent === 'string' &&
    VALID_EVENTS.includes(input.activeEvent as PuzzleEvent)
      ? (input.activeEvent as PuzzleEvent)
      : DEFAULT_PREFERENCES.activeEvent;

  const activeSessionId =
    typeof input.activeSessionId === 'string' && input.activeSessionId.trim().length > 0
      ? input.activeSessionId.slice(0, 64)
      : `default-${activeEvent}`;

  const layoutMode =
    typeof input.layoutMode === 'string' &&
    VALID_LAYOUTS.includes(input.layoutMode as LayoutMode)
      ? (input.layoutMode as LayoutMode)
      : DEFAULT_PREFERENCES.layoutMode;

  const timerFont =
    typeof input.timerFont === 'string' &&
    VALID_TIMER_FONTS.includes(input.timerFont as TimerFontId)
      ? (input.timerFont as TimerFontId)
      : DEFAULT_PREFERENCES.timerFont;

  const uiFont =
    typeof input.uiFont === 'string' &&
    VALID_UI_FONTS.includes(input.uiFont as UiFontId)
      ? (input.uiFont as UiFontId)
      : DEFAULT_PREFERENCES.uiFont;

  const backgroundMotif =
    typeof input.backgroundMotif === 'string' &&
    VALID_MOTIFS.includes(input.backgroundMotif as BackgroundMotif)
      ? (input.backgroundMotif as BackgroundMotif)
      : DEFAULT_PREFERENCES.backgroundMotif;

  const surfaceStyle =
    typeof input.surfaceStyle === 'string' &&
    VALID_SURFACES.includes(input.surfaceStyle as SurfaceStyle)
      ? (input.surfaceStyle as SurfaceStyle)
      : DEFAULT_PREFERENCES.surfaceStyle;

  const decimals =
    typeof input.decimals === 'number' &&
    VALID_DECIMALS.includes(input.decimals as DecimalPrecision)
      ? (input.decimals as DecimalPrecision)
      : DEFAULT_PREFERENCES.decimals;

  const density =
    typeof input.density === 'string' &&
    VALID_DENSITIES.includes(input.density as UiDensity)
      ? (input.density as UiDensity)
      : DEFAULT_PREFERENCES.density;

  const timerWeight =
    typeof input.timerWeight === 'number' && VALID_WEIGHTS.has(input.timerWeight)
      ? input.timerWeight
      : DEFAULT_PREFERENCES.timerWeight;

  const holdDelayMs =
    typeof input.holdDelayMs === 'number' && VALID_HOLD_DELAYS.has(input.holdDelayMs)
      ? input.holdDelayMs
      : DEFAULT_PREFERENCES.holdDelayMs;

  const puzzleThemes = sanitizePuzzleThemes(input.puzzleThemes);

  return {
    theme,
    customColors: sanitizeCustomColors(input.customColors),
    ...(puzzleThemes ? { puzzleThemes } : {}),
    activeEvent,
    activeSessionId,
    cuberName: typeof input.cuberName === 'string' ? input.cuberName.slice(0, 40) : '',
    mainCube3x3:
      typeof input.mainCube3x3 === 'string' && input.mainCube3x3.trim()
        ? input.mainCube3x3.slice(0, 48)
        : DEFAULT_PREFERENCES.mainCube3x3,
    mainCubeFto:
      typeof input.mainCubeFto === 'string' && input.mainCubeFto.trim()
        ? input.mainCubeFto.slice(0, 48)
        : DEFAULT_PREFERENCES.mainCubeFto,
    layoutMode,
    timerFont,
    uiFont,
    timerSizePx: Math.round(clampNumber(input.timerSizePx, 44, 180, DEFAULT_PREFERENCES.timerSizePx)),
    timerWeight,
    timerTracking: Number(
      clampNumber(input.timerTracking, -0.06, 0.08, DEFAULT_PREFERENCES.timerTracking).toFixed(3),
    ),
    scrambleSizePx: Math.round(
      clampNumber(input.scrambleSizePx, 14, 30, DEFAULT_PREFERENCES.scrambleSizePx),
    ),
    cornerRadiusPx: Math.round(
      clampNumber(input.cornerRadiusPx, 0, 24, DEFAULT_PREFERENCES.cornerRadiusPx),
    ),
    backgroundMotif,
    surfaceStyle,
    accentGlowStrength: Math.round(
      clampNumber(input.accentGlowStrength, 0, 100, DEFAULT_PREFERENCES.accentGlowStrength),
    ),
    panelOpacity: Math.round(
      clampNumber(input.panelOpacity, 35, 100, DEFAULT_PREFERENCES.panelOpacity),
    ),
    decimals,
    density,
    widgets: sanitizeWidgets(input.widgets),
    inspectionEnabled:
      typeof input.inspectionEnabled === 'boolean'
        ? input.inspectionEnabled
        : DEFAULT_PREFERENCES.inspectionEnabled,
    inspectionAudio:
      typeof input.inspectionAudio === 'boolean'
        ? input.inspectionAudio
        : DEFAULT_PREFERENCES.inspectionAudio,
    solveAudio:
      typeof input.solveAudio === 'boolean'
        ? input.solveAudio
        : DEFAULT_PREFERENCES.solveAudio,
    soundVolume: clampNumber(input.soundVolume, 0, 1, DEFAULT_PREFERENCES.soundVolume),
    holdDelayMs,
    hideUiWhileTiming:
      typeof input.hideUiWhileTiming === 'boolean'
        ? input.hideUiWhileTiming
        : DEFAULT_PREFERENCES.hideUiWhileTiming,
    reducedMotion:
      typeof input.reducedMotion === 'boolean'
        ? input.reducedMotion
        : DEFAULT_PREFERENCES.reducedMotion,
  };
}

export function loadPreferences(): UserPreferences {
  try {
    const raw = window.localStorage.getItem(PREFERENCES_STORAGE_KEY);
    if (!raw) return sanitizePreferences(null);
    return sanitizePreferences(JSON.parse(raw));
  } catch {
    return sanitizePreferences(null);
  }
}

export function savePreferences(prefs: UserPreferences): void {
  try {
    window.localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota or private mode failures
  }
}

export function exportThemeJson(prefs: UserPreferences): string {
  return JSON.stringify(
    {
      name: prefs.theme === 'custom' ? 'Custom OctaTimer Theme' : prefs.theme,
      theme: prefs.theme,
      customColors: prefs.customColors,
      timerFont: prefs.timerFont,
      uiFont: prefs.uiFont,
      timerSizePx: prefs.timerSizePx,
      timerWeight: prefs.timerWeight,
      timerTracking: prefs.timerTracking,
      cornerRadiusPx: prefs.cornerRadiusPx,
      backgroundMotif: prefs.backgroundMotif,
      surfaceStyle: prefs.surfaceStyle,
      accentGlowStrength: prefs.accentGlowStrength,
      panelOpacity: prefs.panelOpacity,
    },
    null,
    2,
  );
}
