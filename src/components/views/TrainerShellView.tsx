import { useState } from 'react';

type MasteryTier = 'noob' | 'intermediate' | 'advanced' | 'pro';

const TIERS: ReadonlyArray<{
  id: MasteryTier;
  label: string;
  target: string;
  focus: string;
}> = [
  { id: 'noob', label: 'Noob', target: '1:30 – 3:00', focus: 'Notation, first center & intuitive triples' },
  { id: 'intermediate', label: 'Intermediate', target: '45s – 1:30', focus: 'Sledge/Hedge triggers & 2-look L3T' },
  { id: 'advanced', label: 'Advanced', target: '25s – 45s', focus: 'Full 18 TCP cases & lookahead centers' },
  { id: 'pro', label: 'Pro', target: 'Sub-20', focus: 'Alternate algs, cancellations & finger-trick efficiency' },
];

const BENCISCO_STEPS = [
  { id: 'c1', index: '01', name: 'First Center', detail: 'Build the white hexagonal center (3 triangles + 3 edges).' },
  { id: 'f2t', index: '02', name: 'First Two Triples', detail: 'Pair and insert two adjacent corner-edge triples.' },
  { id: 'l2c', index: '03', name: 'Middle Centers', detail: 'Solve the remaining side centers without disturbing F2T.' },
  { id: 'lbt', index: '04', name: 'Last Bottom Triple', detail: 'Complete the bottom layer before top-layer recognition.' },
  { id: 'l3t', index: '05', name: 'L3T & TCP', detail: 'Pair Formation followed by Triangle-Corner Permutation (18 algs).' },
] as const;

export function TrainerShellView() {
  const [tier, setTier] = useState<MasteryTier>('noob');
  const [activeStep, setActiveStep] = useState<string>('l3t');

  const currentTier = TIERS.find((t) => t.id === tier) ?? TIERS[0];

  return (
    <div className="relative z-10 mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--ot-border)] pb-5">
        <div>
          <h1 className="font-[var(--font-display)] text-2xl font-semibold tracking-tight text-[var(--ot-text)]">
            FTO Bencisco Trainer
          </h1>
          <p className="mt-1 text-sm text-[var(--ot-text-muted)]">
            Algorithm library, animated step-by-step finger tricks, and mastery tracking from Noob to Pro.
          </p>
        </div>

        <div
          role="group"
          aria-label="Mastery tier"
          className="inline-flex flex-wrap items-center rounded-lg border border-[var(--ot-border)] bg-[var(--ot-surface-muted)] p-0.5"
        >
          {TIERS.map((item) => {
            const active = tier === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => setTier(item.id)}
                className={`min-h-[34px] rounded-md px-3 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--ot-surface)] text-[var(--ot-text)] border border-[var(--ot-border)]'
                    : 'text-[var(--ot-text-muted)] hover:text-[var(--ot-text)] border border-transparent'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--ot-text-muted)]">
        <span className="font-semibold text-[var(--ot-text)]">{currentTier.label} track</span>
        <span aria-hidden="true">·</span>
        <span className="font-tabular">Target: {currentTier.target}</span>
        <span aria-hidden="true">·</span>
        <span>{currentTier.focus}</span>
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside aria-label="Bencisco stages" className="ot-panel p-4">
          <h2 className="px-2 text-xs font-semibold text-[var(--ot-text-muted)] mb-2">
            Bencisco stages
          </h2>
          <div className="flex flex-col gap-1">
            {BENCISCO_STEPS.map((step) => {
              const selected = activeStep === step.id;
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => setActiveStep(step.id)}
                  aria-current={selected ? 'step' : undefined}
                  className={`flex items-start gap-3 rounded-lg px-3 py-2.5 text-left transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[var(--ot-accent-soft)] text-[var(--ot-text)]'
                      : 'text-[var(--ot-text-muted)] hover:bg-[var(--ot-surface-muted)] hover:text-[var(--ot-text)]'
                  }`}
                >
                  <span className="font-mono text-xs font-semibold text-[var(--ot-accent)] pt-0.5 font-tabular">
                    {step.index}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold">{step.name}</span>
                    <span className="mt-0.5 block text-xs leading-snug text-[var(--ot-text-muted)]">
                      {step.detail}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </aside>

        <section className="ot-panel p-6">
          <h2 className="font-[var(--font-display)] text-lg font-semibold text-[var(--ot-text)]">
            {BENCISCO_STEPS.find((s) => s.id === activeStep)?.name}
          </h2>
          <p className="mt-1.5 text-sm text-[var(--ot-text-muted)]">
            Verified multi-algorithm case cards (primary + alternate speed triggers, recognition diagrams, animated step playback, and mastery checkboxes) load in Part 4.
          </p>

          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {[
              { name: 'Sledgehammer Trigger', alg: "R' L R L'", note: 'Core pair-insertion & flip builder' },
              { name: 'Hedgeslammer Trigger', alg: "R B' R' B", note: 'Inverse orientation & L3T helper' },
              { name: 'TCP Swap Two Triangles', alg: "Rw U R' U' Rs' U R U' R'", note: '2-Look L3T core case' },
              { name: 'TCP 3-Cycle Clockwise', alg: "U' R U' Rs U R' U' Rs' U'", note: 'Top-layer clockwise cycle' },
            ].map((preview) => (
              <div
                key={preview.name}
                className="rounded-lg border border-[var(--ot-border)] bg-[var(--ot-surface-muted)]/40 p-4"
              >
                <div className="text-sm font-semibold text-[var(--ot-text)]">{preview.name}</div>
                <div className="mt-1.5 font-mono text-xs font-medium text-[var(--ot-accent)]">
                  {preview.alg}
                </div>
                <div className="mt-1 text-xs text-[var(--ot-text-muted)]">{preview.note}</div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
