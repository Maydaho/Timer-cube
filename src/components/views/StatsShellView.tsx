import { AppView, PuzzleEvent } from '../../types/app';

interface StatsShellViewProps {
  activeEvent: PuzzleEvent;
  onNavigate: (view: AppView) => void;
}

export function StatsShellView({ activeEvent, onNavigate }: StatsShellViewProps) {
  return (
    <div className="relative z-10 mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--ot-border)] pb-5">
        <div>
          <h1 className="font-[var(--font-display)] text-2xl font-semibold tracking-tight text-[var(--ot-text)]">
            Statistics &amp; Analytics
          </h1>
          <p className="mt-1 text-sm text-[var(--ot-text-muted)]">
            {activeEvent === '3x3' ? '3x3 Cube' : 'Face-Turning Octahedron'} · Real-time averages, trends, and distribution charts
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('timer')}
          className="h-9 rounded-lg border border-[var(--ot-border)] bg-[var(--ot-surface)] px-4 text-xs font-semibold text-[var(--ot-text)] hover:bg-[var(--ot-surface-muted)] transition-colors whitespace-nowrap cursor-pointer"
        >
          Back to Timer
        </button>
      </div>

      {/* KPI Row */}
      <section
        aria-label="Key metrics"
        className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4"
      >
        {[
          { label: 'Personal Best', value: '—', detail: 'Single solve' },
          { label: 'Best Ao5', value: '—', detail: 'Trimmed average' },
          { label: 'Best Ao12', value: '—', detail: 'Rolling consistency' },
          { label: 'Session Mean', value: '—', detail: '0 valid solves' },
        ].map((kpi) => (
          <div key={kpi.label} className="ot-panel p-5">
            <p className="text-xs font-medium text-[var(--ot-text-muted)]">{kpi.label}</p>
            <p className="mt-2 font-mono text-2xl font-semibold text-[var(--ot-text)] font-tabular">
              {kpi.value}
            </p>
            <p className="mt-1 text-xs text-[var(--ot-text-subtle)]">{kpi.detail}</p>
          </div>
        ))}
      </section>

      {/* Chart layout slots ready for Part 3 */}
      <section className="mt-6 grid gap-5 lg:grid-cols-3">
        <div className="ot-panel lg:col-span-2 p-6">
          <h2 className="font-[var(--font-display)] text-base font-semibold text-[var(--ot-text)]">
            Progression timeline
          </h2>
          <p className="mt-1 text-xs text-[var(--ot-text-muted)]">
            Interactive single, Ao5, and Ao12 line overlays arrive in Part 3.
          </p>
          <div className="mt-6 flex h-56 items-center justify-center rounded-lg border border-dashed border-[var(--ot-border)] bg-[var(--ot-surface-muted)]/40 text-center px-4">
            <p className="text-sm text-[var(--ot-text-muted)]">
              Record solves in the Timer workspace to populate live progression graphs.
            </p>
          </div>
        </div>

        <div className="ot-panel p-6">
          <h2 className="font-[var(--font-display)] text-base font-semibold text-[var(--ot-text)]">
            Time distribution
          </h2>
          <p className="mt-1 text-xs text-[var(--ot-text-muted)]">
            Bucket histogram &amp; standard deviation breakdown.
          </p>
          <div className="mt-6 flex h-56 items-center justify-center rounded-lg border border-dashed border-[var(--ot-border)] bg-[var(--ot-surface-muted)]/40 text-center px-4">
            <p className="text-sm text-[var(--ot-text-muted)]">
              No distribution data yet.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
