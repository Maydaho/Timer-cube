import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { SHORTCUTS } from '../core/shortcuts';
import { ShortcutDefinition } from '../types/app';

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const CATEGORIES: ReadonlyArray<ShortcutDefinition['category']> = [
  'Navigation',
  'Timer',
  'Session',
  'View',
];

export function ShortcutsModal({ open, onClose }: ShortcutsModalProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (open) {
      closeButtonRef.current?.focus();
    }
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="shortcuts-dialog-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-xl border border-[var(--ot-border)] bg-[var(--ot-surface)] p-6 text-[var(--ot-text)] ot-view-enter"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[var(--ot-border)] pb-4">
          <div>
            <h2
              id="shortcuts-dialog-title"
              className="font-[var(--font-display)] text-xl font-semibold tracking-tight"
            >
              Keyboard Shortcuts
            </h2>
            <p className="mt-1 text-sm text-[var(--ot-text-muted)]">
              Fast navigation and controls across every workspace.
            </p>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close keyboard shortcuts"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--ot-border)] text-[var(--ot-text-muted)] hover:bg-[var(--ot-surface-muted)] hover:text-[var(--ot-text)] transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 grid gap-6 sm:grid-cols-2">
          {CATEGORIES.map((category) => {
            const items = SHORTCUTS.filter((item) => item.category === category);
            return (
              <section key={category} aria-label={`${category} shortcuts`}>
                <h3 className="text-xs font-semibold text-[var(--ot-text-muted)] mb-2.5">
                  {category}
                </h3>
                <ul className="divide-y divide-[var(--ot-border)] border-t border-b border-[var(--ot-border)]">
                  {items.map((shortcut) => (
                    <li
                      key={shortcut.id}
                      className="flex items-center justify-between gap-3 py-2.5 text-sm"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-[var(--ot-text)]">
                          {shortcut.label}
                        </div>
                        <div className="text-xs text-[var(--ot-text-subtle)]">
                          {shortcut.description}
                        </div>
                      </div>
                      <span className="flex items-center gap-1 shrink-0 font-mono text-xs">
                        {shortcut.keys.map((keyLabel) => (
                          <kbd
                            key={keyLabel}
                            className="rounded border border-[var(--ot-border)] bg-[var(--ot-surface-muted)] px-1.5 py-0.5 font-mono text-[11px] font-medium text-[var(--ot-text)]"
                          >
                            {keyLabel}
                          </kbd>
                        ))}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
