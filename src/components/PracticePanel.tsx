import type { PosterState } from '../types';
import { CHALLENGE, challengeProgress } from '../content/practiceChallenge';

/**
 * Independent practice brief.
 *
 * Deliberately sparse. No highlighting, no step-by-step instruction, no
 * automatic help. The checklist shows what is still missing so the learner can
 * self-correct — verification without guidance, which is the whole point.
 */
export function PracticePanel({ poster, onHint }: { poster: PosterState; onHint: () => void }) {
  const progress = challengeProgress(poster);
  const done = progress.filter(Boolean).length;

  return (
    <section
      aria-label="खुद अभ्यास"
      className="mitr-rise rounded-[0.9rem] border-2 border-dashed border-ink/55 bg-ink/10 p-4"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-ink px-2.5 py-1 text-[0.66rem] font-bold text-white">
          {CHALLENGE.title}
        </span>
        <span className="text-[0.76rem] font-bold text-ink">
          {done} / {progress.length} हो गया
        </span>
        <button
          type="button"
          onClick={onHint}
          className="ms-auto rounded-full border border-ink bg-panel px-3.5 py-1.5 text-[0.76rem] font-bold text-chalk transition-all hover:-translate-y-0.5"
        >
          💡 मदद चाहिए
        </button>
      </div>

      <p className="mt-2.5 text-[0.88rem] leading-relaxed text-chalk" lang="hi">
        {CHALLENGE.shortBrief}
      </p>

      <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
        {CHALLENGE.checklist.map((item, i) => {
          const complete = progress[i] === true;
          return (
            <li
              key={item}
              className={`flex items-start gap-2 rounded-[0.5rem] px-2.5 py-1.5 text-[0.8rem] ${
                complete ? 'bg-good/18 font-bold text-good' : 'bg-panel/60 text-dim'
              }`}
            >
              <span aria-hidden="true">{complete ? '✓' : '○'}</span>
              <span lang="hi">{item}</span>
              <span className="sr-only">{complete ? 'पूरा' : 'बाकी'}</span>
            </li>
          );
        })}
      </ul>

      <p className="mt-3 text-[0.68rem] text-dim">
        इस बार मित्र कुछ नहीं दिखाएँगे — पर जाँच पूरी होगी, तो पास होना असली होगा।
      </p>
    </section>
  );
}
