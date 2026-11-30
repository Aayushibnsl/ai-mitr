import type { PosterState } from '../types';
import { CAN_DO_ALONE, NEXT_CHALLENGE, SKILLS_LEARNED } from '../content/practiceChallenge';
import { PosterPreview } from './workspace/PosterPreview';
import { Cheer, PaperCard } from './Paper';

/**
 * Completion.
 *
 * The success metric is not task completion, it is repeatability without help.
 * So this screen leads with what the learner can now do ALONE — not a score,
 * not a badge — and ends with a challenge to practise unaided at home.
 */
interface Props {
  poster: PosterState;
  onRestart: () => void;
}

export function CompletionScreen({ poster, onRestart }: Props) {
  return (
    <section
      aria-label="पाठ पूरा"
      className="mitr-rise panel-raise rounded-[1.1rem] border border-good/35 bg-panel p-6 sm:p-8"
    >
      <div className="flex flex-col items-center gap-2.5 text-center">
        <Cheer face="＼(^o^)／">पाठ पूरा</Cheer>
        <h2 className="text-[1.5rem] font-extrabold">बधाई हो! आपने खुद कर लिया</h2>
        <p className="max-w-xl text-[0.9rem] leading-relaxed text-dim" lang="hi">
          आपने एक पोस्टर मेरी मदद से बनाया, और दूसरा बिल्कुल अकेले। यही सबसे बड़ी बात है — अब आपको
          किसी से पूछने की ज़रूरत नहीं।
        </p>
      </div>

      <div className="mt-7 grid gap-6 lg:grid-cols-[280px_1fr]">
        <div className="flex flex-col gap-3">
          <p className="text-[0.76rem] font-bold text-dim">आपने जो बनाया</p>
          <PosterPreview poster={poster} />
        </div>

        <div className="flex flex-col gap-5">
          <Block title="आपने क्या सीखा" items={SKILLS_LEARNED} tone="ink" />
          <Block title="अब आप क्या कर सकते हैं" items={CAN_DO_ALONE} tone="good" />

          <PaperCard tone="butter" title="अगली चुनौती — खुद कीजिए" icon="🏠" tilt={-0.8}>
            {NEXT_CHALLENGE}
          </PaperCard>

          <button
            type="button"
            onClick={onRestart}
            className="self-start rounded-full bg-ink px-6 py-3 text-[0.88rem] font-bold text-white shadow-lg shadow-ink/30 transition-all hover:-translate-y-0.5 hover:bg-ink-deep"
          >
            फिर से शुरू करें
          </button>
        </div>
      </div>
    </section>
  );
}

function Block({
  title,
  items,
  tone,
}: {
  title: string;
  items: readonly string[];
  tone: 'ink' | 'good';
}) {
  const mark = tone === 'good' ? 'text-good' : 'text-ink';
  return (
    <div>
      <p className="text-[0.76rem] font-bold text-dim">{title}</p>
      <ul className="mt-2 flex flex-col gap-1.5">
        {items.map((item) => (
          <li key={item} className="flex items-start gap-2 text-[0.88rem]">
            <span className={`mt-0.5 font-bold ${mark}`} aria-hidden="true">
              ✓
            </span>
            <span lang="hi">{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
