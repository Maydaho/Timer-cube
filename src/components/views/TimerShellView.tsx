import { motion } from 'framer-motion';
import { Maximize2, Minimize2 } from 'lucide-react';
import { getThemeMode, getTimerFontFamily } from '../../core/themes';
import { AppView, PuzzleEvent, UserPreferences } from '../../types/app';
import { OctaTimerLogo } from '../OctaTimerLogo';

interface TimerShellViewProps {
  preferences: UserPreferences;
  padState: 'idle' | 'holding' | 'ready';
  onHoldStart: () => void;
  onHoldEnd: () => void;
  onUpdatePreferences: (patch: Partial<UserPreferences>) => void;
  onNavigate: (view: AppView) => void;
}

function getGreeting(name: string): string {
  const hour = new Date().getHours();
  const base = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  return name.trim() ? `${base}, ${name.trim()}` : base;
}

function MiniScrambleNet({ event }: { event: PuzzleEvent }) {
  if (event === 'fto') {
    // Authentic diamond FTO 8-face schematic net matching 3D octahedron adjacency & opposites
    // (White↔Yellow, Gray↔Purple, Red↔Orange, Green↔Blue; BURP around White)
    return (
      <svg viewBox="0 0 180 78" className="w-full h-[64px]" aria-label="FTO scramble preview net">
        {/* Top row triangles: Purple [-1,1,1], White [1,1,1], Blue [1,1,-1], Orange [-1,1,-1] */}
        <polygon points="48,6 28,36 68,36" fill="#643bb5" stroke="var(--ot-bg)" strokeWidth="1.5" />
        <polygon points="48,6 68,36 88,6" fill="#dfdad0" stroke="var(--ot-bg)" strokeWidth="1.5" />
        <polygon points="88,6 68,36 108,36" fill="#1f56b0" stroke="var(--ot-bg)" strokeWidth="1.5" />
        <polygon points="88,6 108,36 128,6" fill="#d06720" stroke="var(--ot-bg)" strokeWidth="1.5" />
        {/* Bottom row triangles: Green [-1,-1,1], Red [1,-1,1], Gray [1,-1,-1], Yellow [-1,-1,-1] */}
        <polygon points="28,36 48,66 68,36" fill="#148056" stroke="var(--ot-bg)" strokeWidth="1.5" />
        <polygon points="68,36 48,66 88,66" fill="#bd3232" stroke="var(--ot-bg)" strokeWidth="1.5" />
        <polygon points="68,36 88,66 108,36" fill="#788292" stroke="var(--ot-bg)" strokeWidth="1.5" />
        <polygon points="108,36 88,66 128,66" fill="#d4ac26" stroke="var(--ot-bg)" strokeWidth="1.5" />
        {/* Subtle inner grid cuts hinting at 9 stickers per face */}
        <line x1="38" y1="21" x2="58" y2="21" stroke="var(--ot-bg)" strokeWidth="0.6" opacity="0.65" />
        <line x1="78" y1="21" x2="98" y2="21" stroke="var(--ot-bg)" strokeWidth="0.6" opacity="0.65" />
        <line x1="38" y1="51" x2="58" y2="51" stroke="var(--ot-bg)" strokeWidth="0.6" opacity="0.65" />
        <line x1="78" y1="51" x2="98" y2="51" stroke="var(--ot-bg)" strokeWidth="0.6" opacity="0.65" />
        <text x="142" y="25" fill="var(--ot-text-muted)" fontSize="8" fontFamily="var(--ot-ui-font)">U / F</text>
        <text x="142" y="55" fill="var(--ot-text-subtle)" fontSize="7.5" fontFamily="var(--ot-ui-font)">Solved</text>
      </svg>
    );
  }

  // Standard 3x3 cross net schematic
  return (
    <svg viewBox="0 0 180 78" className="w-full h-[64px]" aria-label="3x3 scramble preview net">
      {/* U */}
      <rect x="64" y="4" width="22" height="22" rx="3" fill="#dfdad0" stroke="var(--ot-bg)" strokeWidth="1.4" />
      {/* L, F, R, B */}
      <rect x="40" y="28" width="22" height="22" rx="3" fill="#cf641e" stroke="var(--ot-bg)" strokeWidth="1.4" />
      <rect x="64" y="28" width="22" height="22" rx="3" fill="#148056" stroke="var(--ot-bg)" strokeWidth="1.4" />
      <rect x="88" y="28" width="22" height="22" rx="3" fill="#bd3232" stroke="var(--ot-bg)" strokeWidth="1.4" />
      <rect x="112" y="28" width="22" height="22" rx="3" fill="#1f56b0" stroke="var(--ot-bg)" strokeWidth="1.4" />
      {/* D */}
      <rect x="64" y="52" width="22" height="22" rx="3" fill="#d4ac26" stroke="var(--ot-bg)" strokeWidth="1.4" />
      {/* Subtle 3x3 face seams */}
      <path
        d="M71.3 4v22M78.6 4v22M64 11.3h22M64 18.6h22M71.3 28v22M78.6 28v22M64 35.3h22M64 42.6h22M71.3 52v22M78.6 52v22M64 59.3h22M64 66.6h22"
        stroke="var(--ot-bg)"
        strokeWidth="0.6"
        opacity="0.55"
      />
      <text x="142" y="42" fill="var(--ot-text-subtle)" fontSize="7.5" fontFamily="var(--ot-ui-font)">Solved</text>
    </svg>
  );
}

export function TimerShellView({
  preferences,
  padState,
  onHoldStart,
  onHoldEnd,
  onUpdatePreferences,
}: TimerShellViewProps) {
  const mode = getThemeMode(preferences.theme, preferences.customColors);
  const isFocus = preferences.layoutMode === 'focus';
  const isLeftRail = preferences.layoutMode === 'left-rail';
  const zeroDisplay = preferences.decimals === 3 ? '0.000' : '0.00';
  const activeCubeName =
    preferences.activeEvent === 'fto' ? preferences.mainCubeFto : preferences.mainCube3x3;

  const digitColor =
    padState === 'ready'
      ? 'var(--ot-ready)'
      : padState === 'holding'
        ? 'var(--ot-hold)'
        : 'var(--ot-text)';

  const showSolveWidget = !isFocus && preferences.widgets.showSolveList;
  const showRightColumn =
    !isFocus && (preferences.widgets.showStatsRail || preferences.widgets.showScramblePreview);

  const panelBg = {
    backgroundColor:
      'color-mix(in srgb, var(--ot-surface) calc(var(--ot-panel-opacity) * 100%), transparent)',
    borderColor: 'color-mix(in srgb, var(--ot-border) 82%, transparent)',
    borderRadius: 'var(--ot-radius)',
  };

  return (
    <div className="relative z-10 flex h-full w-full flex-col justify-between px-4 py-3 sm:px-6 sm:py-4 select-none">
      {/* Integrated Top Mat Edge with bespoke OctaTimer SVG logo */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-left: Bespoke logo + wordmark + personal greeting */}
        <div className="flex items-center gap-2.5 min-w-0">
          <OctaTimerLogo size={32} className="shrink-0" />
          <div className="flex flex-col min-w-0">
            <span className="font-[var(--font-display)] text-[15px] font-bold tracking-tight text-[var(--ot-text)] whitespace-nowrap leading-tight">
              OctaTimer
            </span>
            {preferences.widgets.showGreeting && (
              <span className="text-[11px] text-[var(--ot-text-muted)] truncate max-w-[190px] sm:max-w-[230px] leading-tight mt-0.5">
                {getGreeting(preferences.cuberName)} · {activeCubeName}
              </span>
            )}
          </div>
        </div>

        {/* Top-center: Quiet Event switcher & Scramble floating straight on the mat */}
        <div className="relative hidden lg:flex flex-col items-center text-center max-w-2xl px-4">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-[110px] w-[min(60vw,540px)]"
            style={{
              background:
                mode === 'dark'
                  ? 'radial-gradient(ellipse closest-side at center, color-mix(in srgb, var(--ot-bg) 78%, transparent) 0%, color-mix(in srgb, var(--ot-bg) 42%, transparent) 55%, transparent 100%)'
                  : 'radial-gradient(ellipse closest-side at center, color-mix(in srgb, var(--ot-bg) 88%, transparent) 0%, color-mix(in srgb, var(--ot-bg) 52%, transparent) 58%, transparent 100%)',
            }}
          />
          <div className="relative flex items-center gap-3 text-xs">
            <div
              role="group"
              aria-label="Puzzle event"
              className="inline-flex items-center gap-1 border-b border-[var(--ot-border)] pb-0.5"
            >
              {(['fto', '3x3'] as const).map((ev) => {
                const active = preferences.activeEvent === ev;
                return (
                  <button
                    key={ev}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      onUpdatePreferences({
                        activeEvent: ev,
                        activeSessionId: `default-${ev}`,
                      })
                    }
                    className={`px-2 py-0.5 text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'text-[var(--ot-accent)]'
                        : 'text-[var(--ot-text-muted)] hover:text-[var(--ot-text)]'
                    }`}
                  >
                    {ev === 'fto' ? 'FTO' : '3x3'}
                  </button>
                );
              })}
            </div>
            <span aria-hidden="true" className="text-[var(--ot-border)]">/</span>
            <label htmlFor="desktop-session-select" className="sr-only">
              Active session
            </label>
            <select
              id="desktop-session-select"
              value={preferences.activeSessionId}
              onChange={(e) => onUpdatePreferences({ activeSessionId: e.target.value })}
              className="bg-transparent text-xs font-medium text-[var(--ot-text-muted)] hover:text-[var(--ot-text)] cursor-pointer focus:outline-none"
            >
              <option value={`default-${preferences.activeEvent}`} className="bg-[var(--ot-surface)] text-[var(--ot-text)]">
                {preferences.activeEvent === 'fto' ? 'Main FTO Session' : 'Main 3x3 Session'}
              </option>
              <option value={`practice-${preferences.activeEvent}`} className="bg-[var(--ot-surface)] text-[var(--ot-text)]">
                {preferences.activeEvent === 'fto' ? 'Bencisco Practice' : 'Warmup 3x3'}
              </option>
            </select>
          </div>

          {preferences.widgets.showScramble && (
            <p
              className="relative mt-2 font-medium leading-snug text-[var(--ot-text)]"
              style={{
                fontFamily: getTimerFontFamily(preferences.timerFont),
                fontSize: `clamp(14px, 1.45vw, ${preferences.scrambleSizePx}px)`,
                textShadow: mode === 'dark' ? '0 2px 16px rgba(0,0,0,0.85)' : 'none',
              }}
            >
              {preferences.activeEvent === 'fto'
                ? "U R' F BR L' D B' U F' BL R U'"
                : "R U2 F' D L2 B' R' U' F2 D R2"}
            </p>
          )}
        </div>

        {/* Top-right: Minimal focus mode toggle only */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() =>
              onUpdatePreferences({
                layoutMode: isFocus ? 'standard' : 'focus',
              })
            }
            aria-pressed={isFocus}
            aria-label={isFocus ? 'Exit focus layout' : 'Enter focus layout'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--ot-border)] text-[var(--ot-text-muted)] hover:text-[var(--ot-text)] hover:border-[var(--ot-accent)]/60 transition-colors cursor-pointer"
            style={{ backgroundColor: 'color-mix(in srgb, var(--ot-surface) 70%, transparent)' }}
          >
            {isFocus ? (
              <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Tablet/Mobile compact event + scramble strip */}
      <div className="mt-2 flex flex-col items-center gap-1 text-center lg:hidden">
        <div
          role="group"
          aria-label="Mobile puzzle event"
          className="inline-flex items-center gap-3 text-xs"
        >
          {(['fto', '3x3'] as const).map((ev) => {
            const active = preferences.activeEvent === ev;
            return (
              <button
                key={ev}
                type="button"
                aria-pressed={active}
                onClick={() =>
                  onUpdatePreferences({
                    activeEvent: ev,
                    activeSessionId: `default-${ev}`,
                  })
                }
                className={`font-semibold cursor-pointer ${
                  active ? 'text-[var(--ot-accent)] underline underline-offset-4' : 'text-[var(--ot-text-muted)]'
                }`}
              >
                {ev === 'fto' ? 'FTO' : '3x3 Cube'}
              </button>
            );
          })}
        </div>
        {preferences.widgets.showScramble && (
          <p
            className="text-xs font-medium text-[var(--ot-text)]/95 px-2 leading-snug"
            style={{
              fontFamily: getTimerFontFamily(preferences.timerFont),
              textShadow: mode === 'dark' ? '0 2px 12px rgba(0,0,0,0.65)' : 'none',
            }}
          >
            {preferences.activeEvent === 'fto'
              ? "U R' F BR L' D B' U F' BL"
              : "R U2 F' D L2 B' R' U' F2"}
          </p>
        )}
      </div>

      {/* Center Stage: Solves widget · Monumental Digits over PS5-lit 3D Puzzle · Stats + Scramble Preview widgets */}
      <div className="relative flex flex-1 min-h-0 items-center justify-between gap-3 lg:gap-5 py-2">
        {/* Left floating widget: Recent solves (visible on >= md!) */}
        {showSolveWidget && (
          <aside
            aria-label="Recent solves"
            data-testid="widget-recent-solves"
            className={`hidden md:flex w-[188px] lg:w-[224px] xl:w-[248px] shrink-0 flex-col border p-3.5 lg:p-4 max-h-[340px] ${
              isLeftRail ? 'order-3' : 'order-1'
            }`}
            style={panelBg}
          >
            <div className="flex items-center justify-between border-b border-[var(--ot-border)] pb-2">
              <h2 className="font-[var(--font-display)] text-xs font-semibold text-[var(--ot-text)]">
                Recent solves
              </h2>
              <span className="text-[11px] text-[var(--ot-text-muted)] font-tabular">0</span>
            </div>
            <div className="ot-thin-scroll flex flex-1 flex-col items-center justify-center overflow-y-auto py-8 text-center">
              <p className="text-xs font-medium text-[var(--ot-text)]">Ready for first solve</p>
              <p className="mt-1 text-[11px] leading-relaxed text-[var(--ot-text-muted)]">
                Hold Space or press &amp; hold the center stage. Live timing connects in Part 2.
              </p>
            </div>
          </aside>
        )}

        {/* Center interactive hold target & Monumental Digits */}
        <div
          role="button"
          tabIndex={0}
          aria-label="Hold to ready timer"
          onPointerDown={() => onHoldStart()}
          onPointerUp={() => onHoldEnd()}
          onPointerLeave={() => onHoldEnd()}
          onPointerCancel={() => onHoldEnd()}
          className="relative order-2 flex flex-1 min-w-0 h-full max-h-[420px] flex-col items-center justify-center text-center cursor-pointer focus:outline-none touch-none"
        >
          {/* Oversized closest-side radial scrim so zero rectangular edges ever appear */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-[260px] w-[min(92vw,540px)]"
            style={{
              background:
                mode === 'dark'
                  ? 'radial-gradient(ellipse closest-side at center, color-mix(in srgb, var(--ot-bg) 72%, transparent) 0%, color-mix(in srgb, var(--ot-bg) 36%, transparent) 52%, transparent 100%)'
                  : 'radial-gradient(ellipse closest-side at center, color-mix(in srgb, var(--ot-bg) 88%, transparent) 0%, color-mix(in srgb, var(--ot-bg) 52%, transparent) 55%, transparent 100%)',
            }}
          />

          <motion.div
            data-testid="timer-display"
            animate={{
              scale: padState === 'ready' ? 1.045 : padState === 'holding' ? 0.96 : 1,
            }}
            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
            className="relative leading-none font-tabular transition-colors duration-150 pointer-events-none"
            style={{
              fontFamily: getTimerFontFamily(preferences.timerFont),
              fontSize: `clamp(62px, 12vw, ${preferences.timerSizePx}px)`,
              fontWeight: preferences.timerWeight,
              letterSpacing: `${preferences.timerTracking}em`,
              color: digitColor,
              textShadow:
                mode === 'dark'
                  ? '0 10px 42px rgba(0,0,0,0.85), 0 2px 10px rgba(0,0,0,0.8)'
                  : '0 4px 26px rgba(255,250,245,0.92), 0 1px 6px rgba(255,250,245,0.95)',
            }}
          >
            {zeroDisplay}
          </motion.div>

          <p
            className="relative mt-3 text-xs font-medium text-[var(--ot-text)]/92 whitespace-nowrap pointer-events-none"
            style={{
              textShadow:
                mode === 'dark'
                  ? '0 2px 12px rgba(0,0,0,0.9)'
                  : '0 1px 10px rgba(255,250,245,0.96)',
            }}
          >
            {padState === 'ready'
              ? 'Release to launch solve'
              : padState === 'holding'
                ? 'Charging...'
                : `${preferences.inspectionEnabled ? '15s WCA inspection' : 'Direct start'} · Hold Space or tap`}
          </p>
        </div>

        {/* Right floating widget column: Session pulse + Scramble preview (visible on >= md!) */}
        {showRightColumn && (
          <div
            className={`hidden md:flex w-[188px] lg:w-[224px] xl:w-[248px] shrink-0 flex-col gap-3 ${
              isLeftRail ? 'order-1' : 'order-3'
            }`}
          >
            {preferences.widgets.showStatsRail && (
              <aside
                aria-label="Session pulse"
                data-testid="widget-session-pulse"
                className="flex flex-col border p-3.5 lg:p-4"
                style={panelBg}
              >
                <div className="flex items-center justify-between border-b border-[var(--ot-border)] pb-2">
                  <h2 className="font-[var(--font-display)] text-xs font-semibold text-[var(--ot-text)]">
                    Session pulse
                  </h2>
                  <span className="text-[11px] font-semibold text-[var(--ot-accent)]">
                    {preferences.activeEvent === 'fto' ? 'FTO' : '3x3'}
                  </span>
                </div>

                <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2.5">
                  {[
                    { label: 'Best', value: '—' },
                    { label: 'Mean', value: '—' },
                    { label: 'Ao5', value: '—' },
                    { label: 'Ao12', value: '—' },
                  ].map((m) => (
                    <div key={m.label}>
                      <dt className="text-[11px] text-[var(--ot-text-muted)]">{m.label}</dt>
                      <dd
                        className="mt-0.5 text-base font-semibold text-[var(--ot-text)] font-tabular"
                        style={{ fontFamily: getTimerFontFamily(preferences.timerFont) }}
                      >
                        {m.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </aside>
            )}

            {preferences.widgets.showScramblePreview && (
              <aside
                aria-label="Scramble preview"
                data-testid="widget-scramble-preview"
                className="flex flex-col border p-3 lg:p-3.5"
                style={panelBg}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <h2 className="font-[var(--font-display)] text-xs font-semibold text-[var(--ot-text)]">
                    Scramble net
                  </h2>
                  <span className="text-[10px] text-[var(--ot-text-muted)]">
                    {preferences.activeEvent === 'fto' ? '8-face' : '6-face'}
                  </span>
                </div>
                <MiniScrambleNet event={preferences.activeEvent} />
              </aside>
            )}
          </div>
        )}
      </div>

      {/* Clean bottom edge (NO Stackmat pads!) — Mobile KPI strip + quiet shortcut hint */}
      <div className="flex flex-col items-center gap-1.5 pb-1">
        {!isFocus && (preferences.widgets.showStatsRail || preferences.widgets.showScramblePreview) && (
          <div className="flex md:hidden items-center justify-center gap-5 text-[11px] text-[var(--ot-text-muted)] font-tabular">
            {preferences.widgets.showStatsRail && (
              <>
                <span>Best <strong className="text-[var(--ot-text)]">—</strong></span>
                <span>Ao5 <strong className="text-[var(--ot-text)]">—</strong></span>
                <span>Ao12 <strong className="text-[var(--ot-text)]">—</strong></span>
              </>
            )}
            {preferences.widgets.showScramblePreview && (
              <span className="text-[var(--ot-accent)]">
                {preferences.activeEvent === 'fto' ? 'FTO Net' : '3x3 Net'}
              </span>
            )}
          </div>
        )}

        {preferences.widgets.showShortcutHints && (
          <p
            className="hidden sm:block text-[11px] font-medium text-[var(--ot-text)]/82 tracking-wide"
            style={{
              textShadow:
                mode === 'dark'
                  ? '0 1px 10px rgba(0,0,0,0.95), 0 0 18px rgba(0,0,0,0.85)'
                  : '0 1px 10px rgba(255,250,245,0.98)',
            }}
          >
            Hold <kbd className="font-mono text-[var(--ot-text)]">Space</kbd> to ready
            <span aria-hidden="true" className="mx-2 opacity-50">·</span>
            <kbd className="font-mono text-[var(--ot-text)]">E</kbd> switch event
            <span aria-hidden="true" className="mx-2 opacity-50">·</span>
            <kbd className="font-mono text-[var(--ot-text)]">T</kbd> theme
            <span aria-hidden="true" className="mx-2 opacity-50">·</span>
            <kbd className="font-mono text-[var(--ot-text)]">F</kbd> focus
          </p>
        )}
      </div>
    </div>
  );
}
