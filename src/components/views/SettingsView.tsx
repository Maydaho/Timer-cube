import { useRef, useState } from 'react';
import { Dices, Download, Keyboard, RotateCcw, Upload } from 'lucide-react';
import { exportThemeJson, getEffectiveTheme, sanitizePreferences } from '../../core/preferences';
import {
  BACKGROUND_MOTIF_OPTIONS,
  CUSTOM_COLOR_FIELDS,
  generateHarmoniousColors,
  getActiveColors,
  getContrastTextFor,
  getThemeMode,
  getTimerFontFamily,
  HOLD_DELAY_OPTIONS,
  LAYOUT_MODE_OPTIONS,
  SURFACE_STYLE_OPTIONS,
  THEMES,
  TIMER_FONT_OPTIONS,
  UI_FONT_OPTIONS,
} from '../../core/themes';
import {
  CustomColors,
  DecimalPrecision,
  PuzzleEvent,
  StudioThemeScope,
  ThemeId,
  UiDensity,
  UserPreferences,
  WidgetVisibility,
} from '../../types/app';

interface SettingsViewProps {
  preferences: UserPreferences;
  studioThemeScope: StudioThemeScope;
  onChangeStudioThemeScope: (scope: StudioThemeScope) => void;
  onResetPuzzleTheme: (event: PuzzleEvent) => void;
  onUpdatePreferences: (patch: Partial<UserPreferences>) => void;
  onResetPreferences: () => void;
  onOpenShortcuts: () => void;
}

const WIDGET_CONTROLS: ReadonlyArray<{ key: keyof WidgetVisibility; label: string; desc: string }> = [
  { key: 'showGreeting', label: 'Personal greeting', desc: 'Time-of-day note with your name beside the logo' },
  { key: 'showGeometryArt', label: 'Living 3D puzzle stage', desc: 'Theme-lit 3D FTO octahedron or 3x3 cube behind the timer' },
  { key: 'showScramble', label: 'Scramble banner', desc: 'Show active scramble moves above the timer digits' },
  { key: 'showScramblePreview', label: 'Scramble net preview', desc: 'Compact 2D face net widget in the right column' },
  { key: 'showStatsRail', label: 'Session pulse card', desc: 'Best, Mean, Ao5, and Ao12 summary' },
  { key: 'showSolveList', label: 'Recent solves list', desc: 'Scrollable solve history panel' },
  { key: 'showShortcutHints', label: 'Shortcut hints bar', desc: 'Subtle key tips along the bottom of the mat' },
];

export function SettingsView({
  preferences,
  studioThemeScope,
  onChangeStudioThemeScope,
  onResetPuzzleTheme,
  onUpdatePreferences,
  onResetPreferences,
  onOpenShortcuts,
}: SettingsViewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importNotice, setImportNotice] = useState<string | null>(null);

  const editingTheme =
    studioThemeScope === 'both'
      ? {
          theme: preferences.theme,
          customColors: preferences.customColors,
          isOverride: false,
        }
      : getEffectiveTheme(preferences, studioThemeScope);

  const activeColors = getActiveColors(editingTheme.theme, editingTheme.customColors);
  const currentMode = getThemeMode(editingTheme.theme, editingTheme.customColors);

  const applyThemeSelection = (theme: ThemeId, customColors: CustomColors) => {
    if (studioThemeScope === 'both') {
      onUpdatePreferences({
        theme,
        customColors,
        puzzleThemes: undefined,
      });
      return;
    }
    onUpdatePreferences({
      puzzleThemes: {
        ...(preferences.puzzleThemes ?? {}),
        [studioThemeScope]: {
          theme,
          customColors,
        },
      },
    });
  };

  const handleColorChange = (key: keyof CustomColors, value: string) => {
    const next: CustomColors = { ...activeColors, [key]: value };
    if (key === 'accent') {
      next.accentFg = getContrastTextFor(value);
    }
    applyThemeSelection('custom', next);
  };

  const handleRemix = (mode: 'dark' | 'light') => {
    const seed = Math.floor(Math.random() * 360);
    applyThemeSelection('custom', generateHarmoniousColors(seed, mode));
  };

  const handleExportTheme = () => {
    const blob = new Blob([exportThemeJson(preferences)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `octatimer-theme-${preferences.theme}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImportTheme = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<UserPreferences>;
      const safe = sanitizePreferences({ ...preferences, ...parsed });
      onUpdatePreferences({
        theme: safe.theme,
        customColors: safe.customColors,
        timerFont: safe.timerFont,
        uiFont: safe.uiFont,
        timerSizePx: safe.timerSizePx,
        timerWeight: safe.timerWeight,
        timerTracking: safe.timerTracking,
        cornerRadiusPx: safe.cornerRadiusPx,
        backgroundMotif: safe.backgroundMotif,
        surfaceStyle: safe.surfaceStyle,
        accentGlowStrength: safe.accentGlowStrength,
        panelOpacity: safe.panelOpacity,
      });
      setImportNotice('Theme imported.');
    } catch {
      setImportNotice('Could not read theme JSON file.');
    }
  };

  return (
    <div className="relative z-10 mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--ot-border)] pb-5">
        <div>
          <h1 className="font-[var(--font-display)] text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--ot-text)]">
            Atelier Theme Studio
          </h1>
          <p className="mt-1 text-sm text-[var(--ot-text-muted)]">
            Craft every color, font, size, surface finish, motif, and layout until the timer feels unmistakably yours.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenShortcuts}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--ot-border)] bg-[var(--ot-surface)] px-3 text-xs font-medium text-[var(--ot-text)] hover:bg-[var(--ot-surface-muted)] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Keyboard className="h-3.5 w-3.5 text-[var(--ot-accent)]" aria-hidden="true" />
            <span>Shortcuts</span>
          </button>
          <button
            type="button"
            onClick={handleExportTheme}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--ot-border)] bg-[var(--ot-surface)] px-3 text-xs font-medium text-[var(--ot-text)] hover:bg-[var(--ot-surface-muted)] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export theme</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--ot-border)] bg-[var(--ot-surface)] px-3 text-xs font-medium text-[var(--ot-text)] hover:bg-[var(--ot-surface-muted)] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Import theme</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              void handleImportTheme(e.target.files?.[0]);
              e.currentTarget.value = '';
            }}
          />
          <button
            type="button"
            onClick={onResetPreferences}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--ot-border)] bg-[var(--ot-surface)] px-3 text-xs font-medium text-[var(--ot-text-muted)] hover:text-[var(--ot-text)] hover:bg-[var(--ot-surface-muted)] transition-colors whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {importNotice && (
        <p className="mt-3 text-xs font-medium text-[var(--ot-accent)]" role="status">
          {importNotice}
        </p>
      )}

      {/* Live Preview Stage */}
      <section
        aria-label="Live theme preview"
        className="ot-panel mt-6 flex flex-col items-center justify-center px-6 py-8 text-center"
      >
        <div
          role="group"
          aria-label="Theme target puzzle"
          className="mb-5 inline-flex flex-wrap items-center justify-center rounded-full border border-[var(--ot-border)] bg-[var(--ot-surface-muted)] p-1"
        >
          {(
            [
              { id: 'both', label: 'Both puzzles' },
              { id: 'fto', label: 'FTO only' },
              { id: '3x3', label: '3x3 only' },
            ] as const
          ).map((opt) => {
            const active = studioThemeScope === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => onChangeStudioThemeScope(opt.id)}
                className={`min-h-[32px] rounded-full px-3.5 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--ot-accent)] text-[var(--ot-accent-fg)]'
                    : 'text-[var(--ot-text-muted)] hover:text-[var(--ot-text)]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <p className="text-xs font-medium text-[var(--ot-accent)]">
          {studioThemeScope === 'both'
            ? 'Shared theme · FTO (left) & 3x3 (right)'
            : studioThemeScope === 'fto'
              ? `Editing FTO theme${editingTheme.isOverride ? ' · Custom' : ' · Shared'}`
              : `Editing 3x3 theme${editingTheme.isOverride ? ' · Custom' : ' · Shared'}`}
        </p>
        {studioThemeScope !== 'both' && editingTheme.isOverride && (
          <button
            type="button"
            onClick={() => onResetPuzzleTheme(studioThemeScope)}
            className="mt-1.5 text-[11px] font-medium text-[var(--ot-text-muted)] underline underline-offset-4 hover:text-[var(--ot-text)] cursor-pointer"
          >
            Use shared theme
          </button>
        )}
        <p
          className="mt-3 font-medium text-[var(--ot-text)]/90"
          style={{
            fontFamily: getTimerFontFamily(preferences.timerFont),
            fontSize: `clamp(13px, 2vw, ${Math.min(preferences.scrambleSizePx, 24)}px)`,
          }}
        >
          {studioThemeScope === '3x3'
            ? "R U2 F' D L2 B' R' U' F2 D R2"
            : "R U' F BR L' D B' U R F' BL"}
        </p>
        <div
          className="mt-4 leading-none font-tabular text-[var(--ot-text)]"
          style={{
            fontFamily: getTimerFontFamily(preferences.timerFont),
            fontSize: `clamp(42px, 9vw, ${Math.min(preferences.timerSizePx, 120)}px)`,
            fontWeight: preferences.timerWeight,
            letterSpacing: `${preferences.timerTracking}em`,
          }}
        >
          {preferences.decimals === 3 ? '12.486' : '12.49'}
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-4 text-xs">
          <span style={{ color: 'var(--ot-ready)' }}>Ready signal</span>
          <span style={{ color: 'var(--ot-hold)' }}>Hold warning</span>
          <span style={{ color: 'var(--ot-danger)' }}>Penalty / DNF</span>
        </div>
      </section>

      <div className="mt-10 space-y-11">
        {/* Personal Identity */}
        <section aria-labelledby="studio-identity-heading">
          <h2 id="studio-identity-heading" className="font-[var(--font-display)] text-base font-semibold">
            Personal identity
          </h2>
          <p className="mt-1 text-xs text-[var(--ot-text-muted)]">
            Give your workspace your name and main puzzle hardware.
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="pref-name" className="block text-xs font-semibold text-[var(--ot-text-muted)] mb-1.5">
                Your name or handle
              </label>
              <input
                id="pref-name"
                type="text"
                maxLength={40}
                placeholder="e.g. Alex"
                value={preferences.cuberName}
                onChange={(e) => onUpdatePreferences({ cuberName: e.target.value })}
                className="h-10 w-full rounded-lg border border-[var(--ot-border)] bg-[var(--ot-surface)] px-3 text-sm text-[var(--ot-text)]"
              />
            </div>
            <div>
              <label htmlFor="pref-main-fto" className="block text-xs font-semibold text-[var(--ot-text-muted)] mb-1.5">
                Main FTO
              </label>
              <input
                id="pref-main-fto"
                type="text"
                maxLength={48}
                placeholder="e.g. DianSheng FTO"
                value={preferences.mainCubeFto}
                onChange={(e) => onUpdatePreferences({ mainCubeFto: e.target.value })}
                className="h-10 w-full rounded-lg border border-[var(--ot-border)] bg-[var(--ot-surface)] px-3 text-sm text-[var(--ot-text)]"
              />
            </div>
            <div>
              <label htmlFor="pref-main-3x3" className="block text-xs font-semibold text-[var(--ot-text-muted)] mb-1.5">
                Main 3x3
              </label>
              <input
                id="pref-main-3x3"
                type="text"
                maxLength={48}
                placeholder="e.g. GAN 12 MagLev"
                value={preferences.mainCube3x3}
                onChange={(e) => onUpdatePreferences({ mainCube3x3: e.target.value })}
                className="h-10 w-full rounded-lg border border-[var(--ot-border)] bg-[var(--ot-surface)] px-3 text-sm text-[var(--ot-text)]"
              />
            </div>
          </div>
        </section>

        {/* Curated Palettes */}
        <section aria-labelledby="studio-palettes-heading" className="border-t border-[var(--ot-border)] pt-9">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 id="studio-palettes-heading" className="font-[var(--font-display)] text-base font-semibold">
                Signature palettes
              </h2>
              <p className="mt-1 text-xs text-[var(--ot-text-muted)]">
                Start from Burgundy Atelier or remix a brand-new harmonious scheme.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleRemix('dark')}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--ot-accent)] px-3.5 text-xs font-semibold text-[var(--ot-accent-fg)] hover:opacity-90 active:scale-[0.98] transition-all cursor-pointer"
              >
                <Dices className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Remix dark</span>
              </button>
              <button
                type="button"
                onClick={() => handleRemix('light')}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--ot-border)] bg-[var(--ot-surface)] px-3.5 text-xs font-semibold text-[var(--ot-text)] hover:bg-[var(--ot-surface-muted)] transition-colors cursor-pointer"
              >
                <Dices className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Remix light</span>
              </button>
            </div>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {THEMES.map((theme) => {
              const selected = editingTheme.theme === theme.id;
              return (
                <button
                  key={theme.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => applyThemeSelection(theme.id, { ...theme.colors })}
                  className={`flex flex-col rounded-xl border p-4 text-left transition-all active:scale-[0.98] cursor-pointer ${
                    selected
                      ? 'border-[var(--ot-accent)] bg-[var(--ot-accent-soft)]'
                      : 'border-[var(--ot-border)] bg-[var(--ot-surface)] hover:bg-[var(--ot-surface-muted)]'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[var(--ot-text)]">
                      {theme.name}
                    </span>
                    <span className="text-[11px] text-[var(--ot-text-muted)] capitalize">
                      {theme.mode}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-snug text-[var(--ot-text-muted)]">
                    {theme.tagline}
                  </p>
                  <div className="mt-3 flex items-center gap-1.5" aria-hidden="true">
                    <span className="h-4 w-7 rounded border border-white/10" style={{ backgroundColor: theme.colors.bg }} />
                    <span className="h-4 w-7 rounded border border-white/10" style={{ backgroundColor: theme.colors.surface }} />
                    <span className="h-4 w-7 rounded border border-white/10" style={{ backgroundColor: theme.colors.accent }} />
                    <span className="h-4 w-4 rounded-full border border-white/10" style={{ backgroundColor: theme.colors.text }} />
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Full Color Workshop */}
        <section aria-labelledby="studio-colors-heading" className="border-t border-[var(--ot-border)] pt-9">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 id="studio-colors-heading" className="font-[var(--font-display)] text-base font-semibold">
                Custom color workshop
              </h2>
              <p className="mt-1 text-xs text-[var(--ot-text-muted)]">
                Current mode: {currentMode === 'dark' ? 'Dark' : 'Light'} · Every swatch updates live across all views.
              </p>
            </div>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {CUSTOM_COLOR_FIELDS.map((field) => (
              <label
                key={field.key}
                className="flex flex-col gap-2 rounded-xl border border-[var(--ot-border)] bg-[var(--ot-surface)] p-3.5 cursor-pointer hover:bg-[var(--ot-surface-muted)] transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--ot-text)]">{field.label}</span>
                  <input
                    type="color"
                    value={activeColors[field.key]}
                    onChange={(e) => handleColorChange(field.key, e.target.value)}
                    aria-label={field.label}
                    className="h-7 w-9 rounded border border-[var(--ot-border)] bg-transparent p-0.5 cursor-pointer"
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-[var(--ot-text-muted)]">
                  <span>{field.hint}</span>
                  <span className="font-mono uppercase font-tabular">{activeColors[field.key]}</span>
                </div>
              </label>
            ))}
          </div>
        </section>

        {/* Typography & Sizing */}
        <section aria-labelledby="studio-type-heading" className="border-t border-[var(--ot-border)] pt-9">
          <h2 id="studio-type-heading" className="font-[var(--font-display)] text-base font-semibold">
            Typography &amp; proportions
          </h2>

          <div className="mt-5 grid gap-8 lg:grid-cols-2">
            <div className="space-y-4">
              <div>
                <span className="block text-xs font-semibold text-[var(--ot-text-muted)] mb-2">
                  Timer digit typeface
                </span>
                <div className="grid gap-2 sm:grid-cols-2">
                  {TIMER_FONT_OPTIONS.map((font) => {
                    const active = preferences.timerFont === font.id;
                    return (
                      <button
                        key={font.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onUpdatePreferences({ timerFont: font.id })}
                        className={`flex items-center justify-between rounded-xl border px-3.5 py-3 text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-[var(--ot-accent)] bg-[var(--ot-accent-soft)]'
                            : 'border-[var(--ot-border)] bg-[var(--ot-surface)] hover:bg-[var(--ot-surface-muted)]'
                        }`}
                      >
                        <div>
                          <div className="text-xs font-semibold text-[var(--ot-text)]">{font.label}</div>
                          <div className="text-[11px] text-[var(--ot-text-muted)]">{font.vibe}</div>
                        </div>
                        <span
                          className="text-lg font-semibold font-tabular"
                          style={{ fontFamily: font.cssFamily }}
                        >
                          8.74
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="pref-ui-font" className="block text-xs font-semibold text-[var(--ot-text-muted)] mb-1.5">
                    Interface font
                  </label>
                  <select
                    id="pref-ui-font"
                    value={preferences.uiFont}
                    onChange={(e) =>
                      onUpdatePreferences({ uiFont: e.target.value as UserPreferences['uiFont'] })
                    }
                    className="h-10 w-full rounded-lg border border-[var(--ot-border)] bg-[var(--ot-surface)] px-3 text-sm text-[var(--ot-text)] cursor-pointer"
                  >
                    {UI_FONT_OPTIONS.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="pref-decimals" className="block text-xs font-semibold text-[var(--ot-text-muted)] mb-1.5">
                    Decimal precision
                  </label>
                  <select
                    id="pref-decimals"
                    value={preferences.decimals}
                    onChange={(e) =>
                      onUpdatePreferences({ decimals: Number(e.target.value) as DecimalPrecision })
                    }
                    className="h-10 w-full rounded-lg border border-[var(--ot-border)] bg-[var(--ot-surface)] px-3 text-sm text-[var(--ot-text)] cursor-pointer"
                  >
                    <option value={2}>2 decimals (0.00)</option>
                    <option value={3}>3 decimals (0.000)</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="ot-panel p-5 space-y-4">
              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <label htmlFor="pref-timer-size" className="font-semibold text-[var(--ot-text)]">
                    Timer font size
                  </label>
                  <span className="font-mono text-[var(--ot-text-muted)] font-tabular">
                    {preferences.timerSizePx} px
                  </span>
                </div>
                <input
                  id="pref-timer-size"
                  type="range"
                  min={48}
                  max={172}
                  value={preferences.timerSizePx}
                  onChange={(e) => onUpdatePreferences({ timerSizePx: Number(e.target.value) })}
                  className="ot-slider w-full"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <label htmlFor="pref-timer-weight" className="font-semibold text-[var(--ot-text)]">
                    Timer weight
                  </label>
                  <span className="font-mono text-[var(--ot-text-muted)] font-tabular">
                    {preferences.timerWeight}
                  </span>
                </div>
                <input
                  id="pref-timer-weight"
                  type="range"
                  min={400}
                  max={700}
                  step={100}
                  value={preferences.timerWeight}
                  onChange={(e) => onUpdatePreferences({ timerWeight: Number(e.target.value) })}
                  className="ot-slider w-full"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <label htmlFor="pref-tracking" className="font-semibold text-[var(--ot-text)]">
                    Digit tracking
                  </label>
                  <span className="font-mono text-[var(--ot-text-muted)] font-tabular">
                    {preferences.timerTracking.toFixed(2)} em
                  </span>
                </div>
                <input
                  id="pref-tracking"
                  type="range"
                  min={-0.06}
                  max={0.08}
                  step={0.01}
                  value={preferences.timerTracking}
                  onChange={(e) => onUpdatePreferences({ timerTracking: Number(e.target.value) })}
                  className="ot-slider w-full"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <label htmlFor="pref-scramble-size" className="font-semibold text-[var(--ot-text)]">
                    Scramble size
                  </label>
                  <span className="font-mono text-[var(--ot-text-muted)] font-tabular">
                    {preferences.scrambleSizePx} px
                  </span>
                </div>
                <input
                  id="pref-scramble-size"
                  type="range"
                  min={14}
                  max={28}
                  value={preferences.scrambleSizePx}
                  onChange={(e) => onUpdatePreferences({ scrambleSizePx: Number(e.target.value) })}
                  className="ot-slider w-full"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <label htmlFor="pref-radius" className="font-semibold text-[var(--ot-text)]">
                    Panel roundness
                  </label>
                  <span className="font-mono text-[var(--ot-text-muted)] font-tabular">
                    {preferences.cornerRadiusPx} px
                  </span>
                </div>
                <input
                  id="pref-radius"
                  type="range"
                  min={0}
                  max={24}
                  value={preferences.cornerRadiusPx}
                  onChange={(e) => onUpdatePreferences({ cornerRadiusPx: Number(e.target.value) })}
                  className="ot-slider w-full"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Atmosphere, Surface & Layout */}
        <section aria-labelledby="studio-layout-heading" className="border-t border-[var(--ot-border)] pt-9">
          <h2 id="studio-layout-heading" className="font-[var(--font-display)] text-base font-semibold">
            Atmosphere, layout &amp; widgets
          </h2>

          <div className="mt-5 grid gap-6 lg:grid-cols-2">
            <div className="space-y-5">
              <div>
                <span className="block text-xs font-semibold text-[var(--ot-text-muted)] mb-2">
                  Workspace layout
                </span>
                <div className="grid gap-2 sm:grid-cols-2">
                  {LAYOUT_MODE_OPTIONS.map((mode) => {
                    const active = preferences.layoutMode === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onUpdatePreferences({ layoutMode: mode.id })}
                        className={`rounded-xl border px-3.5 py-3 text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-[var(--ot-accent)] bg-[var(--ot-accent-soft)]'
                            : 'border-[var(--ot-border)] bg-[var(--ot-surface)] hover:bg-[var(--ot-surface-muted)]'
                        }`}
                      >
                        <div className="text-xs font-semibold">{mode.label}</div>
                        <div className="mt-0.5 text-[11px] text-[var(--ot-text-muted)]">{mode.description}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <span className="block text-xs font-semibold text-[var(--ot-text-muted)] mb-2">
                    Background motif
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {BACKGROUND_MOTIF_OPTIONS.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        aria-pressed={preferences.backgroundMotif === m.id}
                        onClick={() => onUpdatePreferences({ backgroundMotif: m.id })}
                        className={`rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                          preferences.backgroundMotif === m.id
                            ? 'border-[var(--ot-accent)] bg-[var(--ot-accent-soft)] text-[var(--ot-text)]'
                            : 'border-[var(--ot-border)] text-[var(--ot-text-muted)] hover:text-[var(--ot-text)]'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3">
                  <div>
                    <span className="block text-xs font-semibold text-[var(--ot-text-muted)] mb-2">
                      Surface finish
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {SURFACE_STYLE_OPTIONS.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          aria-pressed={preferences.surfaceStyle === s.id}
                          onClick={() => onUpdatePreferences({ surfaceStyle: s.id })}
                          className={`rounded-lg border px-2 py-2 text-[11px] font-semibold transition-colors cursor-pointer ${
                            preferences.surfaceStyle === s.id
                              ? 'border-[var(--ot-accent)] bg-[var(--ot-accent-soft)] text-[var(--ot-text)]'
                              : 'border-[var(--ot-border)] text-[var(--ot-text-muted)] hover:text-[var(--ot-text)]'
                          }`}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <label htmlFor="pref-glow" className="font-semibold text-[var(--ot-text-muted)]">
                        Ambient glow
                      </label>
                      <span className="font-mono text-[var(--ot-text-muted)] font-tabular">
                        {preferences.accentGlowStrength}%
                      </span>
                    </div>
                    <input
                      id="pref-glow"
                      type="range"
                      min={0}
                      max={100}
                      value={preferences.accentGlowStrength}
                      onChange={(e) => onUpdatePreferences({ accentGlowStrength: Number(e.target.value) })}
                      className="ot-slider w-full"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <label htmlFor="pref-panel-opacity" className="font-semibold text-[var(--ot-text-muted)]">
                        Panel opacity (see-through UI)
                      </label>
                      <span className="font-mono text-[var(--ot-text-muted)] font-tabular">
                        {preferences.panelOpacity}%
                      </span>
                    </div>
                    <input
                      id="pref-panel-opacity"
                      type="range"
                      min={35}
                      max={100}
                      value={preferences.panelOpacity}
                      onChange={(e) => onUpdatePreferences({ panelOpacity: Number(e.target.value) })}
                      className="ot-slider w-full"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="ot-panel divide-y divide-[var(--ot-border)]">
              {WIDGET_CONTROLS.map((w) => (
                <label
                  key={w.key}
                  className="flex items-center justify-between gap-4 px-5 py-3.5 cursor-pointer"
                >
                  <div>
                    <div className="text-sm font-medium text-[var(--ot-text)]">{w.label}</div>
                    <div className="text-xs text-[var(--ot-text-muted)]">{w.desc}</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={preferences.widgets[w.key]}
                    onChange={(e) =>
                      onUpdatePreferences({
                        widgets: { ...preferences.widgets, [w.key]: e.target.checked },
                      })
                    }
                    className="h-4 w-4 accent-[var(--ot-accent)] shrink-0 cursor-pointer"
                  />
                </label>
              ))}
            </div>
          </div>
        </section>

        {/* Inspection, Audio & Accessibility */}
        <section aria-labelledby="studio-timer-heading" className="border-t border-[var(--ot-border)] pt-9 pb-6">
          <h2 id="studio-timer-heading" className="font-[var(--font-display)] text-base font-semibold">
            Timing behavior, audio &amp; accessibility
          </h2>

          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label htmlFor="pref-hold-delay" className="block text-xs font-semibold text-[var(--ot-text-muted)] mb-1.5">
                Hold-to-ready delay
              </label>
              <select
                id="pref-hold-delay"
                value={preferences.holdDelayMs}
                onChange={(e) => onUpdatePreferences({ holdDelayMs: Number(e.target.value) })}
                className="h-10 w-full rounded-lg border border-[var(--ot-border)] bg-[var(--ot-surface)] px-3 text-sm text-[var(--ot-text)] cursor-pointer"
              >
                {HOLD_DELAY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="pref-density" className="block text-xs font-semibold text-[var(--ot-text-muted)] mb-1.5">
                Density
              </label>
              <select
                id="pref-density"
                value={preferences.density}
                onChange={(e) => onUpdatePreferences({ density: e.target.value as UiDensity })}
                className="h-10 w-full rounded-lg border border-[var(--ot-border)] bg-[var(--ot-surface)] px-3 text-sm text-[var(--ot-text)] cursor-pointer"
              >
                <option value="comfortable">Comfortable</option>
                <option value="compact">Compact</option>
              </select>
            </div>
            <div>
              <div className="flex justify-between text-xs mb-2">
                <label htmlFor="pref-volume" className="font-semibold text-[var(--ot-text-muted)]">
                  Audio cue volume
                </label>
                <span className="font-mono text-[var(--ot-text-muted)] font-tabular">
                  {Math.round(preferences.soundVolume * 100)}%
                </span>
              </div>
              <input
                id="pref-volume"
                type="range"
                min={0}
                max={100}
                value={Math.round(preferences.soundVolume * 100)}
                onChange={(e) => onUpdatePreferences({ soundVolume: Number(e.target.value) / 100 })}
                className="ot-slider w-full mt-2"
              />
            </div>
          </div>

          <div className="mt-4 ot-panel divide-y divide-[var(--ot-border)]">
            {[
              { key: 'inspectionEnabled' as const, title: 'WCA 15-second inspection', desc: 'Automatic +2 at 15s and DNF at 17s.' },
              { key: 'inspectionAudio' as const, title: 'Inspection interval cues (8s / 12s)', desc: 'Custom audio tones at WCA warning marks.' },
              { key: 'solveAudio' as const, title: 'Timer & PB feedback tones', desc: 'Crisp sound effects on ready, start, stop, and PB.' },
              { key: 'hideUiWhileTiming' as const, title: 'Zen mode while timing', desc: 'Fade surrounding panels during active solves.' },
              { key: 'reducedMotion' as const, title: 'Reduced motion', desc: 'Pause geometric drift and interface transitions.' },
            ].map((item) => (
              <label key={item.key} className="flex items-center justify-between gap-4 px-5 py-3.5 cursor-pointer">
                <div>
                  <div className="text-sm font-medium text-[var(--ot-text)]">{item.title}</div>
                  <div className="text-xs text-[var(--ot-text-muted)]">{item.desc}</div>
                </div>
                <input
                  type="checkbox"
                  checked={preferences[item.key]}
                  onChange={(e) => onUpdatePreferences({ [item.key]: e.target.checked })}
                  className="h-4 w-4 accent-[var(--ot-accent)] shrink-0 cursor-pointer"
                />
              </label>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
