/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { LivingPuzzleStage } from './components/LivingPuzzleStage';
import { SeamNavRail } from './components/SeamNavRail';
import { ShortcutsModal } from './components/ShortcutsModal';
import { SpaceTravelStage } from './components/SpaceTravelStage';
import { StudioDrawer } from './components/StudioDrawer';
import { SettingsView } from './components/views/SettingsView';
import { StatsShellView } from './components/views/StatsShellView';
import { TimerShellView } from './components/views/TimerShellView';
import { TrainerShellView } from './components/views/TrainerShellView';
import {
  advanceOrbitState,
  getRoomLightShift,
  INITIAL_ORBIT_STATE,
  OrbitState,
} from './core/orbit';
import {
  getEffectiveTheme,
  loadPreferences,
  sanitizePreferences,
  savePreferences,
} from './core/preferences';
import { resolveGlobalShortcut } from './core/shortcuts';
import {
  getActiveColors,
  getOppositeModeTheme,
  getThemeMode,
  getTimerFontFamily,
  getUiFontFamily,
} from './core/themes';
import { AppView, PuzzleEvent, StudioThemeScope, UserPreferences } from './types/app';

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('timer');
  const [orbit, setOrbit] = useState<OrbitState>(INITIAL_ORBIT_STATE);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [studioOpen, setStudioOpen] = useState(false);
  const [preferences, setPreferences] = useState<UserPreferences>(() => loadPreferences());
  const [studioThemeScope, setStudioThemeScope] = useState<StudioThemeScope>('both');
  const [padState, setPadState] = useState<'idle' | 'holding' | 'ready'>('idle');
  const holdTimerRef = useRef<number | null>(null);

  const navigateToView = useCallback(
    (nextView: AppView) => {
      if (nextView === 'trainer' && preferences.activeEvent === '3x3') return;
      setActiveView((prevView) => {
        if (prevView === nextView) return prevView;
        setOrbit((prevOrbit) =>
          advanceOrbitState(prevOrbit, nextView, preferences.activeEvent, prevView),
        );
        return nextView;
      });
    },
    [preferences.activeEvent],
  );

  // If user switches to 3x3 while on Trainer (which is FTO-only), smoothly return to Timer
  useEffect(() => {
    if (preferences.activeEvent === '3x3' && activeView === 'trainer') {
      setActiveView('timer');
      setOrbit((prevOrbit) => advanceOrbitState(prevOrbit, 'timer', '3x3', 'trainer'));
    }
  }, [preferences.activeEvent, activeView]);

  const startHold = useCallback(() => {
    if (holdTimerRef.current !== null) return;
    if (preferences.holdDelayMs === 0) {
      setPadState('ready');
      return;
    }
    setPadState('holding');
    holdTimerRef.current = window.setTimeout(() => {
      setPadState('ready');
      holdTimerRef.current = null;
    }, preferences.holdDelayMs);
  }, [preferences.holdDelayMs]);

  const endHold = useCallback(() => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    setPadState('idle');
  }, []);

  const resolvedTheme =
    activeView === 'settings' && studioThemeScope === 'both'
      ? { theme: preferences.theme, customColors: preferences.customColors }
      : activeView === 'settings' && studioThemeScope !== 'both'
        ? getEffectiveTheme(preferences, studioThemeScope)
        : getEffectiveTheme(preferences, preferences.activeEvent);

  const ftoTheme = getEffectiveTheme(preferences, 'fto');
  const cubeTheme = getEffectiveTheme(preferences, '3x3');
  const ftoColors = getActiveColors(ftoTheme.theme, ftoTheme.customColors);
  const cubeColors = getActiveColors(cubeTheme.theme, cubeTheme.customColors);

  // Sync live custom CSS variables onto <html>
  useEffect(() => {
    const root = document.documentElement;
    const colors = getActiveColors(resolvedTheme.theme, resolvedTheme.customColors);
    const mode = getThemeMode(resolvedTheme.theme, resolvedTheme.customColors);

    root.setAttribute('data-theme', resolvedTheme.theme);
    root.setAttribute('data-surface', preferences.surfaceStyle);
    root.setAttribute('data-reduced-motion', String(preferences.reducedMotion));
    root.setAttribute('data-density', preferences.density);

    if (mode === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }

    root.style.setProperty('--ot-bg', colors.bg);
    root.style.setProperty('--ot-surface', colors.surface);
    root.style.setProperty('--ot-surface-muted', colors.surfaceMuted);
    root.style.setProperty('--ot-border', colors.border);
    root.style.setProperty('--ot-text', colors.text);
    root.style.setProperty('--ot-text-muted', colors.textMuted);
    root.style.setProperty('--ot-text-subtle', colors.textMuted);
    root.style.setProperty('--ot-accent', colors.accent);
    root.style.setProperty('--ot-accent-hover', colors.accent);
    root.style.setProperty('--ot-accent-fg', colors.accentFg);
    root.style.setProperty('--ot-ready', colors.ready);
    root.style.setProperty('--ot-hold', colors.hold);
    root.style.setProperty('--ot-danger', colors.danger);

    root.style.setProperty('--ot-ui-font', getUiFontFamily(preferences.uiFont));
    root.style.setProperty('--ot-timer-font', getTimerFontFamily(preferences.timerFont));
    root.style.setProperty('--ot-radius', `${preferences.cornerRadiusPx}px`);
    root.style.setProperty(
      '--ot-glow-opacity',
      String((preferences.accentGlowStrength / 100) * 0.28),
    );
    root.style.setProperty(
      '--ot-panel-opacity',
      String(preferences.panelOpacity / 100),
    );

    savePreferences(preferences);
  }, [preferences, resolvedTheme.theme, resolvedTheme.customColors]);

  const updatePreferences = useCallback((patch: Partial<UserPreferences>) => {
    setPreferences((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetPuzzleTheme = useCallback((event: PuzzleEvent) => {
    setPreferences((prev) => {
      if (!prev.puzzleThemes) return prev;
      const next = { ...prev.puzzleThemes };
      delete next[event];
      return {
        ...prev,
        puzzleThemes: Object.keys(next).length > 0 ? next : undefined,
      };
    });
  }, []);

  const resetPreferences = useCallback(() => {
    setStudioThemeScope('both');
    setPreferences(sanitizePreferences(null));
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isTyping =
        target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName.toUpperCase());

      // Tactile Stackmat Space hold preview on Timer view
      if (event.code === 'Space' && activeView === 'timer' && !isTyping && !shortcutsOpen && !studioOpen) {
        event.preventDefault();
        if (!event.repeat) startHold();
        return;
      }

      const action = resolveGlobalShortcut({
        key: event.key,
        altKey: event.altKey,
        ctrlKey: event.ctrlKey,
        metaKey: event.metaKey,
        shiftKey: event.shiftKey,
        targetTag: target?.tagName,
        activeEvent: preferences.activeEvent,
      });

      if (!action) return;

      switch (action.type) {
        case 'navigate':
          event.preventDefault();
          setShortcutsOpen(false);
          setStudioOpen(false);
          navigateToView(action.view);
          break;
        case 'toggle-event':
          event.preventDefault();
          setPreferences((prev) => {
            const nextEvent = prev.activeEvent === '3x3' ? 'fto' : '3x3';
            return {
              ...prev,
              activeEvent: nextEvent,
              activeSessionId: `default-${nextEvent}`,
            };
          });
          break;
        case 'toggle-theme':
          event.preventDefault();
          setPreferences((prev) => ({
            ...prev,
            theme: getOppositeModeTheme(prev.theme, prev.customColors),
          }));
          break;
        case 'toggle-focus':
          event.preventDefault();
          setPreferences((prev) => ({
            ...prev,
            layoutMode: prev.layoutMode === 'focus' ? 'standard' : 'focus',
          }));
          break;
        case 'toggle-shortcuts':
          event.preventDefault();
          setStudioOpen(false);
          setShortcutsOpen((open) => !open);
          break;
        case 'close-modal':
          setShortcutsOpen(false);
          setStudioOpen(false);
          break;
      }
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      if (event.code === 'Space') {
        endHold();
      }
    };

    const handleBlur = () => endHold();

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [activeView, preferences.activeEvent, shortcutsOpen, studioOpen, startHold, endHold, navigateToView]);

  const colors = getActiveColors(resolvedTheme.theme, resolvedTheme.customColors);
  const mode = getThemeMode(resolvedTheme.theme, resolvedTheme.customColors);

  const roomLightShift = getRoomLightShift(orbit.step);

  const renderView = useCallback(
    (view: AppView) => {
      switch (view) {
        case 'timer':
          return (
            <TimerShellView
              preferences={preferences}
              padState={padState}
              onHoldStart={startHold}
              onHoldEnd={endHold}
              onUpdatePreferences={updatePreferences}
              onNavigate={navigateToView}
            />
          );
        case 'stats':
          return (
            <StatsShellView
              activeEvent={preferences.activeEvent}
              onNavigate={navigateToView}
            />
          );
        case 'trainer':
          return <TrainerShellView />;
        case 'settings':
          return (
            <SettingsView
              preferences={preferences}
              studioThemeScope={studioThemeScope}
              onChangeStudioThemeScope={setStudioThemeScope}
              onResetPuzzleTheme={resetPuzzleTheme}
              onUpdatePreferences={updatePreferences}
              onResetPreferences={resetPreferences}
              onOpenShortcuts={() => setShortcutsOpen(true)}
            />
          );
      }
    },
    [
      preferences,
      studioThemeScope,
      padState,
      startHold,
      endHold,
      updatePreferences,
      resetPuzzleTheme,
      resetPreferences,
      navigateToView,
    ],
  );

  return (
    <MotionConfig reducedMotion={preferences.reducedMotion ? 'always' : 'user'}>
      <div
        className="ot-canvas-backdrop relative flex h-[100dvh] w-full flex-col overflow-hidden text-[var(--ot-text)]"
        data-motif={preferences.backgroundMotif}
        data-view={activeView}
        data-event={preferences.activeEvent}
      >
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>

        {/* PlayStation 5–inspired volumetric corner ambient glow shifting gently as the world orbits */}
        <div
          aria-hidden="true"
          className="ot-ps5-light"
          style={{
            transform: preferences.reducedMotion
              ? 'none'
              : `translate3d(${roomLightShift.x}px, ${roomLightShift.y}px, 0) scale(1.06)`,
          }}
        />
        {preferences.backgroundMotif !== 'clean' && (
          <div
            aria-hidden="true"
            className="ot-ps5-ray"
            style={{
              opacity: 0.85,
            }}
          />
        )}

        {/* Delicate PS5 dust motes drifting softly in the upper-left corner beam */}
        {preferences.backgroundMotif !== 'clean' && (
          <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
            {[
              { x: '9%', y: '14%', s: 2.5, dur: '13s', delay: '0s' },
              { x: '18%', y: '24%', s: 1.8, dur: '17s', delay: '-4s' },
              { x: '27%', y: '11%', s: 2, dur: '15s', delay: '-7s' },
              { x: '14%', y: '38%', s: 1.5, dur: '19s', delay: '-2s' },
              { x: '34%', y: '28%', s: 2.2, dur: '16s', delay: '-9s' },
              { x: '22%', y: '46%', s: 1.6, dur: '14s', delay: '-5s' },
            ].map((m, idx) => (
              <span
                key={idx}
                className="ot-mote absolute rounded-full"
                style={{
                  left: m.x,
                  top: m.y,
                  width: `${m.s}px`,
                  height: `${m.s}px`,
                  backgroundColor: 'var(--ot-accent)',
                  boxShadow: '0 0 8px var(--ot-accent)',
                  ['--mote-dur' as string]: m.dur,
                  ['--mote-delay' as string]: m.delay,
                }}
              />
            ))}
          </div>
        )}

        {/* Subtle atmospheric perimeter vignette framing the 3D cube depth */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[2]"
          style={{
            boxShadow: 'inset 0 0 110px color-mix(in srgb, var(--ot-bg) 56%, transparent)',
          }}
        />

        {/* Living Three.js 3D FTO / 3x3 Puzzle with deep-space starfield & orbiting camera */}
        <LivingPuzzleStage
          activeView={activeView}
          orbitStep={orbit.step}
          activeEvent={preferences.activeEvent}
          studioThemeScope={studioThemeScope}
          accentHex={colors.accent}
          ftoAccentHex={ftoColors.accent}
          cubeAccentHex={cubeColors.accent}
          bgHex={colors.bg}
          secondaryHex={colors.ready}
          mode={mode}
          glowStrength={preferences.accentGlowStrength}
          visible={preferences.widgets.showGeometryArt}
          padState={padState}
          reducedMotion={preferences.reducedMotion}
        />

        {/* Preloaded 3D space-travel stage: leave current page parked in space, orbit past cube faces, zoom into waiting page */}
        <main
          id="main-content"
          tabIndex={-1}
          className="relative z-10 flex flex-1 min-h-0 flex-col overflow-hidden"
        >
          <SpaceTravelStage
            activeView={activeView}
            activeEvent={preferences.activeEvent}
            orbitStep={orbit.step}
            reducedMotion={preferences.reducedMotion}
            renderView={renderView}
          />
        </main>

        {/* Single unified floating seam rail (no clunky navbar or footer!) */}
        <div
          className="fixed inset-x-0 bottom-3 z-30 flex justify-center pointer-events-none"
          style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
        >
          <div className="pointer-events-auto">
            <SeamNavRail
              activeView={activeView}
              activeEvent={preferences.activeEvent}
              onSelectView={navigateToView}
            />
          </div>
        </div>

        <StudioDrawer
          open={studioOpen}
          preferences={preferences}
          onUpdatePreferences={updatePreferences}
          onResetPreferences={resetPreferences}
          onClose={() => setStudioOpen(false)}
        />

        <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
      </div>
    </MotionConfig>
  );
}
