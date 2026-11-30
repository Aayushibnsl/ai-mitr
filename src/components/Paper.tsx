/**
 * Paper cards and step badges — the explanation layer.
 *
 * HeyClicky's drawing API reserves "paper" (sticky, receipt, clipping) strictly
 * for an explanation card on calm space, and **never** to name a thing on
 * screen — naming is the job of a solid ink pill. We keep that rule: paper
 * explains, pills label.
 *
 * `clipping` is documented as "a fact in a window, its source in the title
 * bar", which is the shape used here: a tinted cream card with a small title
 * bar above the body.
 */

export type PaperTone = 'butter' | 'mint' | 'peach' | 'lilac' | 'sky' | 'cream' | 'news';

const TONE: Record<PaperTone, string> = {
  butter: 'var(--color-butter, #FFE27A)',
  mint: 'var(--color-mint, #BFEFCF)',
  peach: 'var(--color-peach, #FFD0BC)',
  lilac: 'var(--color-lilac, #D9D1FB)',
  sky: 'var(--color-sky, #CFE6FF)',
  cream: 'var(--color-cream, #FAF5EA)',
  news: 'var(--color-news, #F3EEE4)',
};

interface PaperProps {
  tone?: PaperTone;
  title: string;
  children: React.ReactNode;
  /** A small hand-placed tilt, in degrees. */
  tilt?: number;
  icon?: string;
}

export function PaperCard({ tone = 'butter', title, children, tilt = -0.7, icon }: PaperProps) {
  return (
    <div
      className="paper-raise mitr-pop relative rounded-[0.7rem] px-4 pb-3.5 pt-2.5 text-screen-ink"
      style={{ background: TONE[tone], transform: `rotate(${tilt}deg)` }}
    >
      <div className="mb-1.5 flex items-center gap-1.5 border-b border-black/12 pb-1.5">
        {icon && (
          <span aria-hidden="true" className="text-[0.9rem]">
            {icon}
          </span>
        )}
        <span className="hand text-[0.95rem] font-bold tracking-wide text-black/70">{title}</span>
      </div>
      <div className="text-[0.92rem] font-medium leading-relaxed" lang="hi">
        {children}
      </div>
    </div>
  );
}

/**
 * Numbered step badges, the `num()` mark from the drawing API: "a numbered
 * badge (1, 2, 3 …) in Clicky's ink for the order of steps".
 */
export function StepRail({
  steps,
  current,
}: {
  steps: ReadonlyArray<{ id: string; label: string }>;
  current: number | null;
}) {
  return (
    <ol className="flex flex-wrap items-center gap-1.5" aria-label="पाठ की प्रगति">
      {steps.map((step, i) => {
        const done = current !== null && i < current;
        const active = current === i;
        return (
          <li key={step.id} className="flex items-center gap-1.5">
            <div
              className={`flex items-center gap-1.5 rounded-full py-1 pe-3 ps-1 transition-all ${
                active
                  ? 'bg-ink text-white ink-glow'
                  : done
                    ? 'bg-good/18 text-good'
                    : 'bg-panel-2/70 text-dim'
              }`}
              aria-current={active ? 'step' : undefined}
            >
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-full text-[0.72rem] font-extrabold ${
                  active ? 'bg-white/22 text-white' : done ? 'bg-good/25 text-good' : 'bg-white/8'
                }`}
              >
                {done ? '✓' : i + 1}
              </span>
              <span className="text-[0.74rem] font-bold whitespace-nowrap">{step.label}</span>
            </div>
            {i < steps.length - 1 && (
              <span
                aria-hidden="true"
                className={`h-[2px] w-3 rounded-full ${done ? 'bg-good/50' : 'bg-edge-2'}`}
              />
            )}
            <span className="sr-only">
              {done ? 'पूरा' : active ? 'चल रहा है' : 'बाकी'}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * Next-step suggestion pills — the `askNext()` mark: "every answer's next
 * steps… once the answer has been [given], the app pops [them]". Dismissible,
 * exactly as `pillsOff()` / `pillsOn()` allow, and never required.
 */
export function SuggestionPills({
  items,
  onPick,
  onDismiss,
  hidden,
  onRestore,
}: {
  items: ReadonlyArray<{ text: string; note?: string }>;
  onPick: (text: string) => void;
  onDismiss: () => void;
  hidden: boolean;
  onRestore: () => void;
}) {
  if (hidden) {
    return (
      <button
        type="button"
        onClick={onRestore}
        className="rounded-full border border-edge bg-panel/70 px-3 py-1.5 text-[0.72rem] font-semibold text-dim transition-colors hover:text-chalk"
      >
        सुझाव दिखाइए
      </button>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-[0.62rem] font-bold uppercase tracking-wider text-dim">
        ये भी कह सकते हैं
      </span>
      {items.map((item) => (
        <button
          key={item.text}
          type="button"
          onClick={() => onPick(item.text)}
          className="group rounded-full border border-edge bg-panel/80 px-3 py-1.5 text-[0.78rem] font-semibold text-chalk transition-all hover:-translate-y-0.5 hover:border-ink hover:bg-ink/20"
          lang="hi"
        >
          “{item.text}”
        </button>
      ))}
      <button
        type="button"
        onClick={onDismiss}
        aria-label="सुझाव छिपाइए"
        title="सुझाव छिपाइए"
        className="rounded-full p-1.5 text-dim transition-colors hover:text-chalk"
      >
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </div>
  );
}

/**
 * A little face in a pill — the `cheer()` mark, "one little Clicky face in a
 * pill, like the morning greeting's: '(^_^)v'". Encouragement without
 * condescension: it celebrates the learner, it does not grade them.
 */
export function Cheer({ face = '(^_^)v', children }: { face?: string; children?: React.ReactNode }) {
  return (
    <span className="mitr-pop inline-flex items-center gap-2 rounded-full bg-good/18 px-3 py-1.5 text-[0.82rem] font-bold text-good">
      <span className="hand text-[0.95rem]" aria-hidden="true">
        {face}
      </span>
      {children}
    </span>
  );
}
