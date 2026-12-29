export type AppView = 'timer' | 'stats' | 'trainer' | 'settings';

export type PuzzleEvent = '3x3' | 'fto';

export type StudioThemeScope = 'both' | PuzzleEvent;

export type Penalty = 'ok' | '+2' | 'dnf';

export type ThemeId =
  | 'burgundy'
  | 'obsidian'
  | 'daylight'
  | 'carbon'
  | 'nord'
  | 'paper'
  | 'emerald'
  | 'plum'
  | 'custom';

export type TimerFontId =
  | 'oxanium'
  | 'jetbrains'
  | 'ibm-plex'
  | 'outfit'
  | 'fraunces';

export type UiFontId = 'dm-sans' | 'outfit' | 'plus-jakarta' | 'fraunces';

export type LayoutMode = 'standard' | 'left-rail' | 'focus' | 'split' | 'bottom-strip';

export type BackgroundMotif = 'facets' | 'weave' | 'halo' | 'clean';

export type SurfaceStyle = 'hairline' | 'elevated' | 'borderless';

export type DecimalPrecision = 2 | 3;

export type UiDensity = 'comfortable' | 'compact';

export interface CustomColors {
  bg: string;
  surface: string;
  surfaceMuted: string;
  border: string;
  text: string;
  textMuted: string;
  accent: string;
  accentFg: string;
  ready: string;
  hold: string;
  danger: string;
}

export interface WidgetVisibility {
  showScramble: boolean;
  showScramblePreview: boolean;
  showStatsRail: boolean;
  showSolveList: boolean;
  showGreeting: boolean;
  showShortcutHints: boolean;
  showGeometryArt: boolean;
}

export interface PuzzleThemeOverride {
  theme: ThemeId;
  customColors: CustomColors;
}

export interface UserPreferences {
  theme: ThemeId;
  customColors: CustomColors;
  puzzleThemes?: Partial<Record<PuzzleEvent, PuzzleThemeOverride>>;
  activeEvent: PuzzleEvent;
  activeSessionId: string;
  cuberName: string;
  mainCube3x3: string;
  mainCubeFto: string;
  layoutMode: LayoutMode;
  timerFont: TimerFontId;
  uiFont: UiFontId;
  timerSizePx: number; // 44..180
  timerWeight: number; // 400 | 500 | 600 | 700
  timerTracking: number; // -0.06 .. 0.08 em
  scrambleSizePx: number; // 14..30
  cornerRadiusPx: number; // 0..24
  backgroundMotif: BackgroundMotif;
  surfaceStyle: SurfaceStyle;
  accentGlowStrength: number; // 0..100
  panelOpacity: number; // 35..100
  decimals: DecimalPrecision;
  density: UiDensity;
  widgets: WidgetVisibility;
  inspectionEnabled: boolean;
  inspectionAudio: boolean;
  solveAudio: boolean;
  soundVolume: number; // 0..1
  holdDelayMs: number; // 0 | 150 | 300 | 550
  hideUiWhileTiming: boolean;
  reducedMotion: boolean;
}

export interface ThemeDefinition {
  id: Exclude<ThemeId, 'custom'>;
  name: string;
  mode: 'dark' | 'light';
  tagline: string;
  colors: CustomColors;
}

export interface ShortcutDefinition {
  id: string;
  category: 'Navigation' | 'Timer' | 'Session' | 'View';
  keys: string[];
  label: string;
  description: string;
}

export interface SolveRecord {
  id: string;
  event: PuzzleEvent;
  sessionId: string;
  rawMs: number;
  penalty: Penalty;
  scramble: string;
  timestamp: number;
  comment?: string;
}

export interface SessionMeta {
  id: string;
  name: string;
  event: PuzzleEvent;
  createdAt: number;
}
