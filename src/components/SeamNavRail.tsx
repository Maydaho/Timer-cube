import { motion } from 'framer-motion';
import { getOrbitViewsForEvent } from '../core/orbit';
import { AppView, PuzzleEvent } from '../types/app';

export const ORBIT_NAV_ITEMS: ReadonlyArray<{ id: AppView; label: string }> = [
  { id: 'timer', label: 'Timer' },
  { id: 'stats', label: 'Stats' },
  { id: 'trainer', label: 'Trainer' },
  { id: 'settings', label: 'Studio' },
];

export const SEAM_NAV_ITEMS: ReadonlyArray<{ id: AppView; label: string }> = [
  ...ORBIT_NAV_ITEMS,
];

interface SeamNavRailProps {
  activeView: AppView;
  activeEvent: PuzzleEvent;
  onSelectView: (view: AppView) => void;
}

/**
 * Integrated floating bottom seam rail replacing both a detached header and footer.
 * Shows 4 tabs on FTO (Timer, Stats, Trainer, Studio) and 3 tabs on 3x3 (Trainer is FTO-only).
 */
export function SeamNavRail({
  activeView,
  activeEvent,
  onSelectView,
}: SeamNavRailProps) {
  const allowedViews = getOrbitViewsForEvent(activeEvent);
  const items = ORBIT_NAV_ITEMS.filter((item) => allowedViews.includes(item.id));

  const renderTab = (item: { id: AppView; label: string }) => {
    const isActive = activeView === item.id;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => onSelectView(item.id)}
        aria-current={isActive ? 'page' : undefined}
        className={`relative min-h-[38px] rounded-full px-3 sm:px-4 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
          isActive
            ? 'text-[var(--ot-accent-fg)]'
            : 'text-[var(--ot-text-muted)] hover:text-[var(--ot-text)]'
        }`}
      >
        {isActive && (
          <motion.span
            layoutId="seam-active-indicator"
            transition={{ type: 'spring', stiffness: 460, damping: 34 }}
            aria-hidden="true"
            className="absolute inset-0 rounded-full bg-[var(--ot-accent)]"
          />
        )}
        <span className="relative z-10">{item.label}</span>
      </button>
    );
  };

  return (
    <nav
      aria-label="Primary navigation"
      className="relative z-30 mx-auto flex w-fit max-w-[96vw] items-center gap-0.5 sm:gap-1 rounded-full border border-[var(--ot-border)] px-1.5 py-1 shadow-[0_12px_32px_-16px_rgba(0,0,0,0.7)]"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--ot-surface) 92%, transparent)',
      }}
    >
      {items.map(renderTab)}
    </nav>
  );
}
