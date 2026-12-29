import { useState } from 'react';
import { Dices, RotateCcw, X } from 'lucide-react';
import {
  BACKGROUND_MOTIF_OPTIONS,
  CUSTOM_COLOR_FIELDS,
  generateHarmoniousColors,
  getActiveColors,
  getContrastTextFor,
  getThemeMode,
  LAYOUT_MODE_OPTIONS,
  SURFACE_STYLE_OPTIONS,
  THEMES,
  TIMER_FONT_OPTIONS,
  UI_FONT_OPTIONS,
} from '../core/themes';
import { CustomColors, UserPreferences, WidgetVisibility } from '../types/app';

interface StudioDrawerProps {
  open: boolean;
  preferences: UserPreferences;
  onUpdatePreferences: (patch: Partial<UserPreferences>) => void;
  onResetPreferences: () => void;
  onClose: () => void;
}

type StudioTab = 'themes' | 'colors' | 'type' | 'layout';

const WIDGET_LABELS: ReadonlyArray<{ key: keyof WidgetVisibility; label: string }> = [
  { key: 'showGreeting', label: 'Personal greeting & cube label' },
  { key: 'showGeometryArt', label: 'Living 3D puzzle stage' },
  { key: 'showScramble', label: 'Scramble banner' },
  { key: 'showScramblePreview', label: 'Scramble net preview' },
  { key: 'showStatsRail', label: 'Session pulse card' },
  { key: 'showSolveList', label: 'Recent solves list' },
  { key: 'showShortcutHints', label: 'Bottom shortcut hints' },
];

export function StudioDrawer({
  open,
  preferences,
  onUpdatePreferences,
  onResetPreferences,
  onClose,
}: StudioDrawerProps) {
  const [tab, setTab] = useState<StudioTab>('themes');

  if (!open) return null;

  const activeColors = getActiveColors(preferences.theme, preferences.customColors);
  const currentMode = getThemeMode(preferences.theme, preferences.customColors);

  const handleColorChange = (key: keyof CustomColors, value: string) => {
    const next: CustomColors = {
      ...activeColors,
      [key]: value,
    };
    if (key === 'accent') {
      next.accentFg = getContrastTextFor(value);
    }
    onUpdatePreferences({
      theme: 'custom',
      customColors: next,
    });
  };

  const handleRandomize = () => {
    const hue = Math.floor(Math.random() * 360);
    onUpdatePreferences({
      theme: 'custom',
      customColors: generateHarmoniousColors(hue, currentMode),
    });
  };

  const handleToggleWidget = (key: keyof WidgetVisibility) => {
    onUpdatePreferences({
      widgets: {
        ...preferences.widgets,
        [key]: !preferences.widgets[key],
      },
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45"
      onClick={onClose}
      role="presentation"
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Live Theme Studio"
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-[390px] flex-col border-l border-[var(--ot-border)] bg-[var(--ot-surface)] text-[var(--ot-text)] ot-view-enter"
      >
        <div className="flex items-center justify-between border-b border-[var(--ot-border)] px-5 py-4">
          <div>
            <h2 className="font-[var(--font-display)] text-base font-semibold tracking-tight">
              Theme Studio
            </h2>
            <p className="text-xs text-[var(--ot-text-muted)]">
              Live changes — watch your mat update instantly
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Theme Studio"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--ot-border)] text-[var(--ot-text-muted)] hover:bg-[var(--ot-surface-muted)] hover:text-[var(--ot-text)] transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Studio tabs */}
        <div className="flex border-b border-[var(--ot-border)] px-3 pt-2 gap-1">
          {(
            [
              { id: 'themes', label: 'Presets' },
              { id: 'colors', label: 'Colors' },
              { id: 'type', label: 'Type' },
              { id: 'layout', label: 'Layout' },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`relative flex-1 pb-2.5 pt-1.5 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'text-[var(--ot-text)]'
                    : 'text-[var(--ot-text-muted)] hover:text-[var(--ot-text)]'
                }`}
              >
                {item.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-1 bottom-0 h-0.5 rounded-full bg-[var(--ot-accent)]"
                  />
                )}
              </button>
            );
          })}
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
          {tab === 'themes' && (
            <>
              <div className="grid grid-cols-2 gap-2.5">
                {THEMES.map((theme) => {
                  const active = preferences.theme === theme.id;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        onUpdatePreferences({
                          theme: theme.id,
                          customColors: { ...theme.colors },
                        })
                      }
                      className={`rounded-xl border p-3 text-left transition-all active:scale-[0.98] cursor-pointer ${
                        active
                          ? 'border-[var(--ot-accent)] bg-[var(--ot-accent-soft)]'
                          : 'border-[var(--ot-border)] bg-[var(--ot-bg)]/40 hover:bg-[var(--ot-surface-muted)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-semibold truncate">{theme.name}</span>
                      </div>
                      <div className="mt-2 flex items-center gap-1" aria-hidden="true">
                        <span
                          className="h-3.5 w-6 rounded-sm border border-white/10"
                          style={{ backgroundColor: theme.colors.bg }}
                        />
                        <span
                          className="h-3.5 w-6 rounded-sm border border-white/10"
                          style={{ backgroundColor: theme.colors.surface }}
                        />
                        <span
                          className="h-3.5 w-6 rounded-sm border border-white/10"
                          style={{ backgroundColor: theme.colors.accent }}
                        />
                        <span
                          className="h-3.5 w-3.5 rounded-full border border-white/10"
                          style={{ backgroundColor: theme.colors.text }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>

              <div>
                <span className="block text-xs font-semibold text-[var(--ot-text-muted)] mb-2">
                  Background atmosphere
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {BACKGROUND_MOTIF_OPTIONS.map((motif) => {
                    const active = preferences.backgroundMotif === motif.id;
                    return (
                      <button
                        key={motif.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onUpdatePreferences({ backgroundMotif: motif.id })}
                        className={`rounded-lg border px-3 py-2 text-xs font-medium text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-[var(--ot-accent)] bg-[var(--ot-accent-soft)] text-[var(--ot-text)]'
                            : 'border-[var(--ot-border)] text-[var(--ot-text-muted)] hover:text-[var(--ot-text)]'
                        }`}
                      >
                        {motif.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-2">
                  <label htmlFor="studio-glow" className="font-semibold text-[var(--ot-text-muted)]">
                    Ambient stage glow
                  </label>
                  <span className="font-mono text-[var(--ot-text-subtle)] font-tabular">
                    {preferences.accentGlowStrength}%
                  </span>
                </div>
                <input
                  id="studio-glow"
                  type="range"
                  min={0}
                  max={100}
                  value={preferences.accentGlowStrength}
                  onChange={(e) =>
                    onUpdatePreferences({ accentGlowStrength: Number(e.target.value) })
                  }
                  className="ot-slider w-full"
                />
              </div>
            </>
          )}

          {tab === 'colors' && (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-[var(--ot-text-muted)]">
                  Editing switches automatically to Custom Studio.
                </span>
                <button
                  type="button"
                  onClick={handleRandomize}
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-[var(--ot-accent)] px-3 text-xs font-semibold text-[var(--ot-accent-fg)] hover:opacity-90 active:scale-[0.98] transition-all cursor-pointer"
                >
                  <Dices className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Remix</span>
                </button>
              </div>

              <div className="space-y-2.5">
                {CUSTOM_COLOR_FIELDS.map((field) => (
                  <label
                    key={field.key}
                    className="flex items-center justify-between gap-3 rounded-lg border border-[var(--ot-border)] bg-[var(--ot-bg)]/35 px-3 py-2 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <span className="block text-xs font-semibold text-[var(--ot-text)]">
                        {field.label}
                      </span>
                      <span className="block text-[11px] text-[var(--ot-text-subtle)]">
                        {field.hint}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono text-[11px] text-[var(--ot-text-muted)] uppercase font-tabular">
                        {activeColors[field.key]}
                      </span>
                      <input
                        type="color"
                        value={activeColors[field.key]}
                        onChange={(e) => handleColorChange(field.key, e.target.value)}
                        aria-label={field.label}
                        className="h-7 w-9 rounded border border-[var(--ot-border)] bg-transparent p-0.5 cursor-pointer"
                      />
                    </div>
                  </label>
                ))}
              </div>
            </>
          )}

          {tab === 'type' && (
            <>
              <div>
                <span className="block text-xs font-semibold text-[var(--ot-text-muted)] mb-2">
                  Timer font
                </span>
                <div className="grid gap-1.5">
                  {TIMER_FONT_OPTIONS.map((font) => {
                    const active = preferences.timerFont === font.id;
                    return (
                      <button
                        key={font.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onUpdatePreferences({ timerFont: font.id })}
                        className={`flex items-center justify-between rounded-lg border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-[var(--ot-accent)] bg-[var(--ot-accent-soft)]'
                            : 'border-[var(--ot-border)] hover:bg-[var(--ot-surface-muted)]'
                        }`}
                      >
                        <span>
                          <span className="block text-xs font-semibold">{font.label}</span>
                          <span className="block text-[11px] text-[var(--ot-text-subtle)]">{font.vibe}</span>
                        </span>
                        <span
                          className="text-base font-semibold font-tabular"
                          style={{ fontFamily: font.cssFamily }}
                        >
                          9.42
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label htmlFor="studio-ui-font" className="block text-xs font-semibold text-[var(--ot-text-muted)] mb-2">
                  Interface font
                </label>
                <select
                  id="studio-ui-font"
                  value={preferences.uiFont}
                  onChange={(e) =>
                    onUpdatePreferences({ uiFont: e.target.value as UserPreferences['uiFont'] })
                  }
                  className="h-9 w-full rounded-lg border border-[var(--ot-border)] bg-[var(--ot-bg)] px-3 text-xs font-medium text-[var(--ot-text)] cursor-pointer"
                >
                  {UI_FONT_OPTIONS.map((font) => (
                    <option key={font.id} value={font.id}>
                      {font.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-xs mb-1.5">
                    <label htmlFor="studio-timer-size" className="font-semibold text-[var(--ot-text-muted)]">
                      Timer size
                    </label>
                    <span className="font-mono text-[var(--ot-text-subtle)] font-tabular">
                      {preferences.timerSizePx} px
                    </span>
                  </div>
                  <input
                    id="studio-timer-size"
                    type="range"
                    min={48}
                    max={172}
                    value={preferences.timerSizePx}
                    onChange={(e) =>
                      onUpdatePreferences({ timerSizePx: Number(e.target.value) })
                    }
                    className="ot-slider w-full"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1.5">
                    <label htmlFor="studio-timer-weight" className="font-semibold text-[var(--ot-text-muted)]">
                      Digit weight
                    </label>
                    <span className="font-mono text-[var(--ot-text-subtle)] font-tabular">
                      {preferences.timerWeight}
                    </span>
                  </div>
                  <input
                    id="studio-timer-weight"
                    type="range"
                    min={400}
                    max={700}
                    step={100}
                    value={preferences.timerWeight}
                    onChange={(e) =>
                      onUpdatePreferences({ timerWeight: Number(e.target.value) })
                    }
                    className="ot-slider w-full"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1.5">
                    <label htmlFor="studio-scramble-size" className="font-semibold text-[var(--ot-text-muted)]">
                      Scramble text size
                    </label>
                    <span className="font-mono text-[var(--ot-text-subtle)] font-tabular">
                      {preferences.scrambleSizePx} px
                    </span>
                  </div>
                  <input
                    id="studio-scramble-size"
                    type="range"
                    min={14}
                    max={28}
                    value={preferences.scrambleSizePx}
                    onChange={(e) =>
                      onUpdatePreferences({ scrambleSizePx: Number(e.target.value) })
                    }
                    className="ot-slider w-full"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1.5">
                    <label htmlFor="studio-tracking" className="font-semibold text-[var(--ot-text-muted)]">
                      Digit letter spacing
                    </label>
                    <span className="font-mono text-[var(--ot-text-subtle)] font-tabular">
                      {preferences.timerTracking.toFixed(2)} em
                    </span>
                  </div>
                  <input
                    id="studio-tracking"
                    type="range"
                    min={-0.06}
                    max={0.08}
                    step={0.01}
                    value={preferences.timerTracking}
                    onChange={(e) =>
                      onUpdatePreferences({ timerTracking: Number(e.target.value) })
                    }
                    className="ot-slider w-full"
                  />
                </div>
              </div>
            </>
          )}

          {tab === 'layout' && (
            <>
              <div>
                <span className="block text-xs font-semibold text-[var(--ot-text-muted)] mb-2">
                  Workspace layout
                </span>
                <div className="grid gap-1.5">
                  {LAYOUT_MODE_OPTIONS.map((mode) => {
                    const active = preferences.layoutMode === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onUpdatePreferences({ layoutMode: mode.id })}
                        className={`rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-[var(--ot-accent)] bg-[var(--ot-accent-soft)]'
                            : 'border-[var(--ot-border)] hover:bg-[var(--ot-surface-muted)]'
                        }`}
                      >
                        <span className="block text-xs font-semibold">{mode.label}</span>
                        <span className="block text-[11px] text-[var(--ot-text-subtle)]">
                          {mode.description}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <label htmlFor="studio-radius" className="font-semibold text-[var(--ot-text-muted)]">
                    Corner roundness
                  </label>
                  <span className="font-mono text-[var(--ot-text-subtle)] font-tabular">
                    {preferences.cornerRadiusPx} px
                  </span>
                </div>
                <input
                  id="studio-radius"
                  type="range"
                  min={0}
                  max={24}
                  value={preferences.cornerRadiusPx}
                  onChange={(e) =>
                    onUpdatePreferences({ cornerRadiusPx: Number(e.target.value) })
                  }
                  className="ot-slider w-full"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <label htmlFor="studio-panel-opacity" className="font-semibold text-[var(--ot-text-muted)]">
                    Panel opacity (see-through UI)
                  </label>
                  <span className="font-mono text-[var(--ot-text-subtle)] font-tabular">
                    {preferences.panelOpacity}%
                  </span>
                </div>
                <input
                  id="studio-panel-opacity"
                  type="range"
                  min={35}
                  max={100}
                  value={preferences.panelOpacity}
                  onChange={(e) =>
                    onUpdatePreferences({ panelOpacity: Number(e.target.value) })
                  }
                  className="ot-slider w-full"
                />
              </div>

              <div>
                <span className="block text-xs font-semibold text-[var(--ot-text-muted)] mb-2">
                  Surface finish
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {SURFACE_STYLE_OPTIONS.map((style) => {
                    const active = preferences.surfaceStyle === style.id;
                    return (
                      <button
                        key={style.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onUpdatePreferences({ surfaceStyle: style.id })}
                        className={`rounded-lg border px-2 py-2 text-[11px] font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'border-[var(--ot-accent)] bg-[var(--ot-accent-soft)] text-[var(--ot-text)]'
                            : 'border-[var(--ot-border)] text-[var(--ot-text-muted)] hover:text-[var(--ot-text)]'
                        }`}
                      >
                        {style.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="block text-xs font-semibold text-[var(--ot-text-muted)] mb-2">
                  Visible widgets
                </span>
                <div className="divide-y divide-[var(--ot-border)] rounded-lg border border-[var(--ot-border)]">
                  {WIDGET_LABELS.map((item) => (
                    <label
                      key={item.key}
                      className="flex items-center justify-between gap-3 px-3 py-2.5 text-xs cursor-pointer"
                    >
                      <span className="text-[var(--ot-text)]">{item.label}</span>
                      <input
                        type="checkbox"
                        checked={preferences.widgets[item.key]}
                        onChange={() => handleToggleWidget(item.key)}
                        className="h-4 w-4 accent-[var(--ot-accent)] cursor-pointer"
                      />
                    </label>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[var(--ot-border)] px-5 py-3.5">
          <button
            type="button"
            onClick={onResetPreferences}
            className="inline-flex h-8 items-center gap-1.5 text-xs font-medium text-[var(--ot-text-muted)] hover:text-[var(--ot-text)] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset all</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="h-8 rounded-lg bg-[var(--ot-accent)] px-4 text-xs font-semibold text-[var(--ot-accent-fg)] hover:opacity-90 cursor-pointer"
          >
            Done
          </button>
        </div>
      </aside>
    </div>
  );
}
