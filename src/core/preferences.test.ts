import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_PREFERENCES,
  exportThemeJson,
  getEffectiveTheme,
  sanitizePreferences,
} from './preferences';
import { resolveGlobalShortcut } from './shortcuts';
import {
  generateHarmoniousColors,
  getContrastTextFor,
  getOppositeModeTheme,
  getThemeMode,
  getTimerFontFamily,
  isHexColor,
  isValidThemeId,
  THEME_MAP,
  THEMES,
} from './themes';

test('default theme is Burgundy Atelier with valid hex colors', () => {
  assert.equal(DEFAULT_PREFERENCES.theme, 'burgundy');
  const burgundy = THEME_MAP.burgundy;
  assert.equal(burgundy.mode, 'dark');
  for (const hex of Object.values(burgundy.colors)) {
    assert.equal(isHexColor(hex), true);
  }
});

test('all preset themes have valid colors and modes', () => {
  assert.ok(THEMES.length >= 8);
  for (const theme of THEMES) {
    assert.equal(isValidThemeId(theme.id), true);
    assert.ok(theme.mode === 'dark' || theme.mode === 'light');
    for (const hex of Object.values(theme.colors)) {
      assert.equal(isHexColor(hex), true, `${theme.id} has valid hex ${hex}`);
    }
  }
});

test('generateHarmoniousColors produces valid high-contrast schemes', () => {
  const dark = generateHarmoniousColors(340, 'dark');
  const light = generateHarmoniousColors(340, 'light');
  for (const hex of Object.values(dark)) {
    assert.equal(isHexColor(hex), true);
  }
  for (const hex of Object.values(light)) {
    assert.equal(isHexColor(hex), true);
  }
  assert.equal(getThemeMode('custom', dark), 'dark');
  assert.equal(getThemeMode('custom', light), 'light');
});

test('getContrastTextFor selects dark text on light accent and light text on dark accent', () => {
  assert.equal(getContrastTextFor('#e0a96d'), '#140c0f');
  assert.equal(getContrastTextFor('#1a0a10'), '#f8f2ee');
});

test('getOppositeModeTheme flips dark and light cleanly', () => {
  assert.equal(getOppositeModeTheme('burgundy', THEME_MAP.burgundy.colors), 'paper');
  assert.equal(getOppositeModeTheme('paper', THEME_MAP.paper.colors), 'burgundy');
  assert.equal(getOppositeModeTheme('custom', generateHarmoniousColors(20, 'light')), 'burgundy');
});

test('getTimerFontFamily returns css font stack', () => {
  assert.match(getTimerFontFamily('oxanium'), /Oxanium/);
  assert.match(getTimerFontFamily('fraunces'), /Fraunces/);
});

test('sanitizePreferences clamps sizes, radius, and validates custom hex colors', () => {
  assert.deepEqual(sanitizePreferences(null), DEFAULT_PREFERENCES);

  const sanitized = sanitizePreferences({
    theme: 'custom',
    customColors: { bg: 'not-a-color', accent: '#aa2244' },
    timerSizePx: 999,
    cornerRadiusPx: -10,
    scrambleSizePx: 50,
    timerWeight: 550,
    timerTracking: 2,
    layoutMode: 'left-rail',
    backgroundMotif: 'weave',
    surfaceStyle: 'elevated',
    accentGlowStrength: 150,
    cuberName: 'Sam',
    widgets: { showGeometryArt: false },
  });

  assert.equal(sanitized.theme, 'custom');
  assert.equal(sanitized.customColors.bg, THEME_MAP.burgundy.colors.bg);
  assert.equal(sanitized.customColors.accent, '#aa2244');
  assert.equal(sanitized.timerSizePx, 180);
  assert.equal(sanitized.cornerRadiusPx, 0);
  assert.equal(sanitized.scrambleSizePx, 30);
  assert.equal(sanitized.timerWeight, DEFAULT_PREFERENCES.timerWeight);
  assert.equal(sanitized.timerTracking, 0.08);
  assert.equal(sanitized.layoutMode, 'left-rail');
  assert.equal(sanitized.backgroundMotif, 'weave');
  assert.equal(sanitized.surfaceStyle, 'elevated');
  assert.equal(sanitized.accentGlowStrength, 100);
  assert.equal(sanitized.cuberName, 'Sam');
  assert.equal(sanitized.widgets.showGeometryArt, false);
  assert.equal(sanitized.widgets.showScramble, true);
});

test('exportThemeJson outputs valid JSON containing core theme fields', () => {
  const json = exportThemeJson(DEFAULT_PREFERENCES);
  const parsed = JSON.parse(json) as Record<string, unknown>;
  assert.equal(parsed.theme, 'burgundy');
  assert.ok(parsed.customColors);
  assert.equal(parsed.timerFont, 'oxanium');
});

test('resolveGlobalShortcut handles navigation, toggles, and ignores typing inputs', () => {
  const base = { altKey: false, ctrlKey: false, metaKey: false, shiftKey: false };
  assert.deepEqual(resolveGlobalShortcut({ ...base, key: '1' }), { type: 'navigate', view: 'timer' });
  assert.deepEqual(resolveGlobalShortcut({ ...base, key: 'e' }), { type: 'toggle-event' });
  assert.deepEqual(resolveGlobalShortcut({ ...base, key: 't' }), { type: 'toggle-theme' });
  assert.equal(resolveGlobalShortcut({ ...base, key: 't', targetTag: 'INPUT' }), null);
  assert.deepEqual(resolveGlobalShortcut({ ...base, key: '3', activeEvent: 'fto' }), { type: 'navigate', view: 'trainer' });
  assert.equal(resolveGlobalShortcut({ ...base, key: '3', activeEvent: '3x3' }), null);
  assert.deepEqual(resolveGlobalShortcut({ ...base, key: 'Escape', targetTag: 'INPUT' }), { type: 'close-modal' });
});

test('getEffectiveTheme resolves per-puzzle overrides with shared fallback', () => {
  const prefs = sanitizePreferences({
    theme: 'burgundy',
    puzzleThemes: {
      fto: { theme: 'obsidian', customColors: THEME_MAP.obsidian.colors },
    },
  });
  const fto = getEffectiveTheme(prefs, 'fto');
  const cube = getEffectiveTheme(prefs, '3x3');
  assert.equal(fto.isOverride, true);
  assert.equal(fto.theme, 'obsidian');
  assert.equal(cube.isOverride, false);
  assert.equal(cube.theme, 'burgundy');
});
