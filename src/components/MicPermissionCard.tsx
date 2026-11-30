import { RESPONSES } from '../content/responses';

/**
 * Microphone pre-prompt.
 *
 * The browser's own permission dialog appears only AFTER this card, never on
 * page load. A first-time computer user should know what is being asked, and
 * why, before a system dialog interrupts them.
 */
interface Props {
  onAllow: () => void;
  onSkip: () => void;
}

export function MicPermissionCard({ onAllow, onSkip }: Props) {
  return (
    <section
      aria-label="माइक की अनुमति"
      className="panel-raise rounded-[0.9rem] border border-edge bg-panel p-5 sm:p-6"
    >
      <div className="flex items-start gap-4">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ink/20 text-ink ink-glow">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3Z" />
            <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0" />
            <path d="M12 18v3" />
          </svg>
        </span>

        <div className="min-w-0">
          <h2 className="text-[1.08rem] font-bold">बोलकर सीखने के लिए माइक चाहिए</h2>
          <p className="mt-1.5 text-[0.88rem] leading-relaxed text-dim" lang="hi">
            {RESPONSES.micExplain}
          </p>

          <ul className="mt-3 flex flex-col gap-1.5 text-[0.8rem] text-dim">
            <li>✓ आपकी आवाज़ कहीं सेव नहीं होती</li>
            <li>✓ पाठ बंद करते ही सुनना बंद</li>
            <li>✓ कोई पासवर्ड या OTP कभी नहीं पूछा जाएगा</li>
          </ul>

          <div className="mt-4 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={onAllow}
              className="rounded-full bg-ink px-6 py-3 text-[0.88rem] font-bold text-white shadow-lg shadow-ink/30 transition-all hover:-translate-y-0.5 hover:bg-ink-deep"
            >
              अनुमति दें और शुरू करें
            </button>
            <button
              type="button"
              onClick={onSkip}
              className="rounded-full border border-edge bg-panel-2 px-5 py-3 text-[0.88rem] font-semibold text-chalk transition-colors hover:border-ink"
            >
              माइक के बिना चलाएँ
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
