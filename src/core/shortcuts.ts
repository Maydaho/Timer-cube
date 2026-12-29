import { AppView, PuzzleEvent, ShortcutDefinition } from '../types/app';

export const SHORTCUTS: readonly ShortcutDefinition[] = [
  {
    id: 'nav-timer',
    category: 'Navigation',
    keys: ['1'],
    label: 'Open Timer',
    description: 'Jump directly to the primary timing stage',
  },
  {
    id: 'nav-stats',
    category: 'Navigation',
    keys: ['2'],
    label: 'Open Stats',
    description: 'Inspect rolling averages, distributions, and charts',
  },
  {
    id: 'nav-trainer',
    category: 'Navigation',
    keys: ['3'],
    label: 'Open Trainer',
    description: 'Practice Bencisco FTO algorithms from Noob to Pro',
  },
  {
    id: 'nav-settings',
    category: 'Navigation',
    keys: ['4'],
    label: 'Open Studio',
    description: 'Customize themes, timer display, audio, and layout',
  },
  {
    id: 'timer-start',
    category: 'Timer',
    keys: ['Space'],
    label: 'Hold / Release Timer',
    description: 'Start inspection, hold to ready, release to time (Part 2)',
  },
  {
    id: 'timer-next-scramble',
    category: 'Timer',
    keys: ['Alt', 'N'],
    label: 'New Scramble',
    description: 'Generate a fresh scramble for the active event (Part 2)',
  },
  {
    id: 'timer-plus2',
    category: 'Timer',
    keys: ['Alt', '2'],
    label: 'Toggle +2 Penalty',
    description: 'Apply or remove +2 seconds on the latest solve (Part 2)',
  },
  {
    id: 'timer-dnf',
    category: 'Timer',
    keys: ['Alt', 'D'],
    label: 'Toggle DNF',
    description: 'Mark the latest solve as Did Not Finish (Part 2)',
  },
  {
    id: 'session-switch-event',
    category: 'Session',
    keys: ['E'],
    label: 'Switch 3x3 / FTO',
    description: 'Toggle quickly between 3x3 and Face-Turning Octahedron',
  },
  {
    id: 'view-theme',
    category: 'View',
    keys: ['T'],
    label: 'Toggle Dark / Light',
    description: 'Switch immediately between Obsidian dark and Daylight light',
  },
  {
    id: 'view-focus',
    category: 'View',
    keys: ['F'],
    label: 'Toggle Focus Layout',
    description: 'Switch between Focus stage and Standard workspace layout',
  },
  {
    id: 'view-shortcuts',
    category: 'View',
    keys: ['?'],
    label: 'Show Shortcuts',
    description: 'Open or close this keyboard shortcut reference',
  },
  {
    id: 'view-close',
    category: 'View',
    keys: ['Esc'],
    label: 'Close Dialog',
    description: 'Dismiss open dialogs or return focus to the workspace',
  },
] as const;

export type ShortcutAction =
  | { type: 'navigate'; view: AppView }
  | { type: 'toggle-event' }
  | { type: 'toggle-theme' }
  | { type: 'toggle-focus' }
  | { type: 'toggle-shortcuts' }
  | { type: 'close-modal' }
  | null;

export interface KeyEventInput {
  key: string;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  targetTag?: string;
  activeEvent?: PuzzleEvent;
}

export function isTypingTarget(tag?: string): boolean {
  if (!tag) return false;
  const upper = tag.toUpperCase();
  return upper === 'INPUT' || upper === 'TEXTAREA' || upper === 'SELECT';
}

export function resolveGlobalShortcut(event: KeyEventInput): ShortcutAction {
  if (event.key === 'Escape') {
    return { type: 'close-modal' };
  }

  if (isTypingTarget(event.targetTag)) return null;
  if (event.ctrlKey || event.metaKey || event.altKey) return null;

  const lower = event.key.toLowerCase();

  switch (event.key) {
    case '1':
      return { type: 'navigate', view: 'timer' };
    case '2':
      return { type: 'navigate', view: 'stats' };
    case '3':
      return event.activeEvent === '3x3' ? null : { type: 'navigate', view: 'trainer' };
    case '4':
      return { type: 'navigate', view: 'settings' };
    case '?':
      return { type: 'toggle-shortcuts' };
    default:
      break;
  }

  if (lower === 'e') return { type: 'toggle-event' };
  if (lower === 't') return { type: 'toggle-theme' };
  if (lower === 'f') return { type: 'toggle-focus' };

  return null;
}
