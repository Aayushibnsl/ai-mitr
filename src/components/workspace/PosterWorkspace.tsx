import type { PosterAction, PosterState } from '../../types';
import { FONT_LABELS, SAMPLE_CHIPS, SIZE_LABELS, THEME_LABELS } from '../../content/sampleData';
import { PosterPreview } from './PosterPreview';

/**
 * The simulated poster editor.
 *
 * Deliberately rendered as a LIGHT panel floating in the dark shell: it stands
 * for "the screen" the learner is being taught, while AI Mitr itself is the
 * dark presence at the edge of it. That separation is why our tutor can never
 * be confused with the workspace — the problem HeyClicky has to solve by
 * excluding its own overlay window from every screenshot it takes.
 *
 * Every control carries `data-mitr-target`, which is how a lesson step points
 * at it. The learner operates all of these themselves: no code path in this
 * component performs a lesson step on their behalf.
 */
interface Props {
  poster: PosterState;
  dispatch: (action: PosterAction) => void;
  onExport: () => void;
}

export function PosterWorkspace({ poster, dispatch, onExport }: Props) {
  return (
    <section
      aria-label="डिज़ाइन का काम"
      className="overflow-hidden rounded-[1.1rem] border border-edge bg-screen text-screen-ink panel-raise"
    >
      {/* A window chrome bar, so the panel reads as an application. */}
      <div className="flex items-center gap-2 border-b border-screen-edge bg-screen-2 px-4 py-2.5">
        <span className="flex gap-1.5" aria-hidden="true">
          <span className="h-2.5 w-2.5 rounded-full bg-[#FF5F57]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#FEBC2E]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#28C840]" />
        </span>
        <span className="ms-1.5 text-[0.76rem] font-bold text-screen-dim">
          पोस्टर स्टूडियो
        </span>
        {poster.size !== 'none' && (
          <span className="ms-auto rounded-full bg-white px-2.5 py-0.5 text-[0.66rem] font-bold text-screen-dim ring-1 ring-screen-edge">
            {SIZE_LABELS[poster.size]?.detail}
          </span>
        )}
      </div>

      {!poster.designCreated ? (
        <div className="flex min-h-[23rem] flex-col items-center justify-center gap-5 p-8 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-ink-soft text-ink-deep">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <rect x="4" y="3" width="16" height="18" rx="2" />
              <path d="M8 8h8M8 12h8M8 16h4" strokeLinecap="round" />
            </svg>
          </div>
          <div>
            <h2 className="text-[1.25rem] font-bold">अभी कोई डिज़ाइन नहीं है</h2>
            <p className="mt-1 text-[0.88rem] text-screen-dim">
              शुरू करने के लिए नीचे का बटन दबाइए
            </p>
          </div>
          <button
            type="button"
            data-mitr-target="new-design"
            onClick={() => dispatch({ type: 'CREATE_DESIGN' })}
            className="rounded-full bg-ink px-7 py-3.5 text-[1rem] font-bold text-white shadow-lg shadow-ink/30 transition-all hover:-translate-y-0.5 hover:bg-ink-deep active:scale-[0.98]"
          >
            नया डिज़ाइन बनाएँ
          </button>
        </div>
      ) : (
        <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-[1fr_290px]">
          <div className="flex flex-col gap-6">
            {/* ---------------------------------------------------- size */}
            <fieldset>
              <Legend n={1}>पोस्टर का साइज़</Legend>
              <div className="grid grid-cols-3 gap-2.5" role="radiogroup" aria-label="पोस्टर का साइज़">
                {(['whatsapp-square', 'story', 'a4'] as const).map((size) => {
                  const meta = SIZE_LABELS[size];
                  const selected = poster.size === size;
                  return (
                    <button
                      key={size}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      data-mitr-target={
                        size === 'whatsapp-square'
                          ? 'size-whatsapp'
                          : size === 'a4'
                            ? 'size-a4'
                            : 'size-story'
                      }
                      onClick={() => dispatch({ type: 'SET_SIZE', size })}
                      className={`flex flex-col items-center gap-1.5 rounded-[0.7rem] border-2 p-3 transition-all hover:-translate-y-0.5 ${
                        selected
                          ? 'border-ink bg-ink-soft'
                          : 'border-screen-edge bg-white hover:border-ink/45'
                      }`}
                    >
                      <span
                        className={`block w-7 rounded-sm border-2 ${selected ? 'border-ink-deep' : 'border-screen-dim/50'}`}
                        style={{ aspectRatio: meta?.ratio ?? '1 / 1' }}
                        aria-hidden="true"
                      />
                      <span className="text-[0.8rem] font-bold">{meta?.name}</span>
                      <span className="text-[0.64rem] text-screen-dim">{meta?.detail}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {/* ------------------------------------------------- content */}
            <fieldset data-mitr-target="content-group">
              <Legend n={2}>पोस्टर की जानकारी</Legend>
              <div className="flex flex-col gap-3.5">
                <Field
                  targetId="field-shopname"
                  label="दुकान का नाम"
                  value={poster.shopName}
                  placeholder="जैसे: शर्मा टेलर्स"
                  chips={SAMPLE_CHIPS.shopName}
                  onChange={(value) => dispatch({ type: 'SET_FIELD', field: 'shopName', value })}
                />
                <Field
                  targetId="field-services"
                  label="आप क्या काम करते हैं"
                  value={poster.services}
                  placeholder="जैसे: सिलाई, अल्टरेशन, ब्लाउज़"
                  chips={SAMPLE_CHIPS.services}
                  onChange={(value) => dispatch({ type: 'SET_FIELD', field: 'services', value })}
                />
                <Field
                  targetId="field-phone"
                  label="फ़ोन नंबर (नमूना)"
                  value={poster.phone}
                  placeholder="जैसे: 98XXXXXX10"
                  chips={SAMPLE_CHIPS.phone}
                  onChange={(value) => dispatch({ type: 'SET_FIELD', field: 'phone', value })}
                />

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    data-mitr-target="sample-fill"
                    onClick={() => dispatch({ type: 'FILL_SAMPLE' })}
                    className="rounded-full border-2 border-ink bg-ink-soft px-4 py-2 text-[0.8rem] font-bold text-ink-deep transition-all hover:-translate-y-0.5"
                  >
                    नमूना भर दें
                  </button>
                  <p className="text-[0.68rem] text-screen-dim">
                    नमूने की जानकारी है। असली नंबर भरने की ज़रूरत नहीं।
                  </p>
                </div>
              </div>
            </fieldset>

            {/* --------------------------------------------------- style */}
            <fieldset data-mitr-target="style-group">
              <Legend n={3}>रंग और अक्षर</Legend>
              <div className="flex flex-col gap-4">
                <div>
                  <p className="mb-2 text-[0.76rem] font-bold text-screen-dim">रंग</p>
                  <div
                    data-mitr-target="theme-picker"
                    className="flex flex-wrap gap-2.5"
                    role="radiogroup"
                    aria-label="रंग"
                  >
                    {(['saffron', 'teal', 'rose'] as const).map((theme) => {
                      const meta = THEME_LABELS[theme];
                      const selected = poster.theme === theme;
                      return (
                        <button
                          key={theme}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() => dispatch({ type: 'SET_THEME', theme })}
                          className={`flex items-center gap-2 rounded-full border-2 py-2 pe-4 ps-2.5 text-[0.8rem] font-bold transition-all hover:-translate-y-0.5 ${
                            selected ? 'border-ink bg-ink-soft' : 'border-screen-edge bg-white'
                          }`}
                        >
                          <span
                            className="h-5 w-5 rounded-full ring-2 ring-white"
                            style={{ background: meta?.swatch }}
                            aria-hidden="true"
                          />
                          {meta?.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-[0.76rem] font-bold text-screen-dim">अक्षर</p>
                  <div
                    data-mitr-target="font-picker"
                    className="flex flex-wrap gap-2.5"
                    role="radiogroup"
                    aria-label="अक्षर"
                  >
                    {(['display', 'rounded'] as const).map((font) => {
                      const meta = FONT_LABELS[font];
                      const selected = poster.font === font;
                      return (
                        <button
                          key={font}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() => dispatch({ type: 'SET_FONT', font })}
                          className={`rounded-[0.6rem] border-2 px-4 py-2.5 transition-all hover:-translate-y-0.5 ${
                            selected ? 'border-ink bg-ink-soft' : 'border-screen-edge bg-white'
                          }`}
                          style={{
                            fontFamily:
                              font === 'display'
                                ? "Georgia, 'Noto Serif Devanagari', serif"
                                : "ui-rounded, 'Trebuchet MS', sans-serif",
                          }}
                        >
                          <span className="block text-[0.92rem] font-bold">{meta?.sample}</span>
                          <span className="block text-[0.64rem] text-screen-dim">{meta?.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </fieldset>
          </div>

          {/* -------------------------------------------------- preview */}
          <div className="flex flex-col gap-3.5">
            <p className="text-[0.76rem] font-bold text-screen-dim">पोस्टर की झलक</p>
            <PosterPreview poster={poster} />

            <button
              type="button"
              data-mitr-target="export-button"
              onClick={onExport}
              className="rounded-full bg-good-deep px-6 py-3.5 text-[0.92rem] font-bold text-white shadow-lg shadow-good-deep/25 transition-all hover:-translate-y-0.5 active:scale-[0.98]"
            >
              पोस्टर सेव करें
            </button>

            {poster.exported && (
              <p className="mitr-pop rounded-[0.6rem] bg-good/18 px-3 py-2.5 text-center text-[0.78rem] font-bold text-good-deep">
                ✓ पोस्टर सेव हो गया
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

function Legend({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <legend className="mb-3 flex items-center gap-2 text-[0.98rem] font-bold">
      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-ink text-[0.72rem] font-extrabold text-white">
        {n}
      </span>
      {children}
    </legend>
  );
}

interface FieldProps {
  targetId: string;
  label: string;
  value: string;
  placeholder: string;
  chips: readonly string[];
  onChange: (value: string) => void;
}

function Field({ targetId, label, value, placeholder, chips, onChange }: FieldProps) {
  const id = `mitr-${targetId}`;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[0.78rem] font-bold">
        {label}
      </label>
      <input
        id={id}
        type="text"
        data-mitr-target={targetId}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-[0.6rem] border-2 border-screen-edge bg-white px-3.5 py-2.5 text-[0.92rem] transition-colors placeholder:text-screen-dim/60 focus:border-ink focus:outline-none"
      />
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {chips.map((chip) => (
          <button
            key={chip}
            type="button"
            onClick={() => onChange(chip)}
            className="rounded-full bg-screen-2 px-2.5 py-1 text-[0.68rem] text-screen-dim transition-colors hover:bg-ink-soft hover:text-ink-deep"
          >
            {chip}
          </button>
        ))}
      </div>
    </div>
  );
}
