/**
 * Other learning paths.
 *
 * Honesty requirements, enforced in code rather than by intention:
 *  - future cards are muted, carry no ink and show an "आने वाला" badge
 *  - they are genuinely inert: `disabled` + `aria-disabled`, no hover lift
 *  - activating one explains itself and points back to the live lesson
 *
 * No dead buttons, and no lesson that looks available but is not.
 */
interface Path {
  id: string;
  title: string;
  detail: string;
  icon: string;
  available: boolean;
}

const PATHS: readonly Path[] = [
  {
    id: 'poster',
    title: 'पोस्टर और वीडियो बनाना',
    detail: 'दुकान के लिए पोस्टर — आज का पाठ',
    icon: '🎨',
    available: true,
  },
  { id: 'basics', title: 'कंप्यूटर की बुनियादी बातें', detail: 'माउस, कीबोर्ड, फ़ाइलें', icon: '🖥️', available: false },
  { id: 'internet', title: 'इंटरनेट और ब्राउज़िंग', detail: 'खोजना, खोलना, सुरक्षित रहना', icon: '🌐', available: false },
  { id: 'ai', title: 'AI और ChatGPT सीखें', detail: 'सवाल पूछना, मदद लेना', icon: '✨', available: false },
  { id: 'website', title: 'वेबसाइट बनाना', detail: 'अपने काम की पहली वेबसाइट', icon: '🧱', available: false },
  { id: 'forms', title: 'डिजिटल फ़ॉर्म और सेवाएँ', detail: 'फ़ॉर्म भरना, कागज़ अपलोड करना', icon: '📄', available: false },
  { id: 'safety', title: 'ऑनलाइन सुरक्षा', detail: 'धोखे से बचना, OTP की समझ', icon: '🛡️', available: false },
];

export function LearningPathsPreview({ onFutureClick }: { onFutureClick: () => void }) {
  return (
    <section aria-label="सीखने के रास्ते" className="mt-1">
      <h2 className="text-[1rem] font-bold">सीखने के और रास्ते</h2>
      <p className="mt-0.5 text-[0.78rem] text-dim">
        आगे ये सब सीखेंगे। अभी पोस्टर वाला पाठ तैयार है।
      </p>

      <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {PATHS.map((path) => (
          <li key={path.id}>
            {path.available ? (
              <div className="flex h-full items-start gap-2.5 rounded-[0.7rem] border border-ink/60 bg-ink/14 p-3">
                <span aria-hidden="true" className="text-[1.2rem]">
                  {path.icon}
                </span>
                <div className="min-w-0">
                  <p className="text-[0.84rem] font-bold text-chalk">{path.title}</p>
                  <p className="text-[0.68rem] text-dim">{path.detail}</p>
                  <span className="mt-1.5 inline-block rounded-full bg-good/22 px-2 py-0.5 text-[0.62rem] font-bold text-good">
                    अभी उपलब्ध
                  </span>
                </div>
              </div>
            ) : (
              <button
                type="button"
                disabled
                aria-disabled="true"
                onClick={onFutureClick}
                className="flex h-full w-full cursor-not-allowed items-start gap-2.5 rounded-[0.7rem] border border-edge bg-panel/45 p-3 text-start opacity-60"
              >
                <span aria-hidden="true" className="text-[1.2rem] grayscale">
                  {path.icon}
                </span>
                <div className="min-w-0">
                  <p className="text-[0.84rem] font-semibold text-dim">{path.title}</p>
                  <p className="text-[0.68rem] text-dim/80">{path.detail}</p>
                  <span className="mt-1.5 inline-block rounded-full bg-white/8 px-2 py-0.5 text-[0.62rem] font-bold text-dim">
                    आने वाला
                  </span>
                </div>
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
