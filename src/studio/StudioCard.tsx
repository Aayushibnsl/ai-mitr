/**
 * The front door to being taught a real application.
 *
 * This is the headline because it is the product: the learner names a tool,
 * the real tool opens, and AI Mitr teaches it by ringing its actual buttons
 * and waiting for the learner's own hands. The built-in practice lesson is
 * offered beside it as the fallback it is — a rehearsal that needs no network
 * and no download — rather than being presented as the main event.
 */

interface Props {
  onOpen: () => void;
  onPractice: () => void;
}

export function StudioCard({ onOpen, onPractice }: Props) {
  return (
    <section
      aria-label="असली ऐप पर सीखिए"
      className="rounded-[0.8rem] border border-ink/40 bg-gradient-to-br from-ink/15 to-panel/60 px-4 py-3.5"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-ink px-2 py-0.5 text-[0.6rem] font-bold text-white">
          असली ऐप
        </span>
        <h2 className="text-[0.95rem] font-bold text-chalk">
          बोलिए “Excalidraw चलाओ” — मैं असली ऐप खोलकर सिखाऊँगा
        </h2>
      </div>

      <p className="mt-1.5 text-[0.76rem] leading-relaxed text-dim">
        नक़ल नहीं, नमूना नहीं — वही Excalidraw जो दुनिया भर में चलता है, इसी पन्ने के अंदर। मैं असली
        औज़ार पर घेरा बनाऊँगा, और जब तक <strong className="text-chalk/90">आप</strong> ख़ुद नहीं
        करेंगे, अगला क़दम नहीं आएगा। कुछ डाउनलोड करने की ज़रूरत नहीं।
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onOpen}
          data-studio-open="true"
          className="rounded-[0.55rem] bg-ink px-4 py-2 text-[0.82rem] font-bold text-white transition hover:bg-ink-deep"
        >
          असली Excalidraw खोलकर सिखाओ →
        </button>
        <button
          type="button"
          onClick={onPractice}
          data-practice-open="true"
          className="rounded-[0.55rem] border border-edge px-3 py-2 text-[0.74rem] text-dim transition hover:text-chalk"
        >
          पहले बिना इंटरनेट अभ्यास करूँगा
        </button>
      </div>
    </section>
  );
}
