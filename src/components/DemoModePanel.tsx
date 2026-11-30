import { DEMO_UTTERANCES } from '../engine/intentTable';

/**
 * Demo Mode — the fallback that must NOT become a text chatbot.
 *
 * Only the input transducer is substituted. Every phrase here is something a
 * real learner would say, routed through the identical intent engine as live
 * speech. Mitr still speaks, the dock still shows state, and the editor,
 * highlighting, verification, practice and completion flow are unchanged.
 */
interface Props {
  reason: string;
  onUtterance: (text: string) => void;
  onTyped: (text: string) => void;
}

export function DemoModePanel({ reason, onUtterance, onTyped }: Props) {
  return (
    <section
      aria-label="डेमो मोड"
      className="rounded-[0.9rem] border border-ink/35 bg-ink/10 p-4 sm:p-5"
    >
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-ink px-2.5 py-1 text-[0.66rem] font-bold text-white">
          डेमो मोड
        </span>
        <p className="text-[0.8rem] font-medium text-chalk" lang="hi">
          {reason}
        </p>
      </div>

      <p className="mb-2.5 text-[0.8rem] font-bold text-dim">
        नीचे से कोई वाक्य दबाइए — जैसे आपने बोला हो:
      </p>

      <ul className="flex flex-wrap gap-2">
        {DEMO_UTTERANCES.map((u) => (
          <li key={u.text}>
            <button
              type="button"
              onClick={() => onUtterance(u.text)}
              className="flex flex-col items-start rounded-[0.6rem] border border-edge bg-panel/80 px-3 py-2 text-start transition-all hover:-translate-y-0.5 hover:border-ink hover:bg-ink/20"
            >
              <span className="text-[0.84rem] font-semibold text-chalk" lang="hi">
                “{u.text}”
              </span>
              <span className="text-[0.66rem] text-dim">{u.note}</span>
            </button>
          </li>
        ))}
      </ul>

      <form
        className="mt-4 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const input = e.currentTarget.elements.namedItem('mitr-typed') as HTMLInputElement | null;
          if (input?.value.trim()) {
            onTyped(input.value);
            input.value = '';
          }
        }}
      >
        <label className="sr-only" htmlFor="mitr-typed">
          टाइप करके कहिए
        </label>
        <input
          id="mitr-typed"
          name="mitr-typed"
          type="text"
          placeholder="या यहाँ लिखकर कहिए…"
          className="min-w-0 flex-1 rounded-full border border-edge bg-panel px-4 py-2.5 text-[0.88rem] text-chalk placeholder:text-dim/70 focus:border-ink focus:outline-none"
        />
        <button
          type="submit"
          className="rounded-full bg-ink px-5 py-2.5 text-[0.82rem] font-bold text-white transition-colors hover:bg-ink-deep"
        >
          कहिए
        </button>
      </form>
    </section>
  );
}
