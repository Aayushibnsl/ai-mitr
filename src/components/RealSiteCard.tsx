import { useEffect, useState } from 'react';

/**
 * The optional real-website mode.
 *
 * Everything a judge needs to evaluate AI Mitr happens on this page: the whole
 * lesson runs here, with voice or by typing. Installing anything is a chore, so
 * this card must never read like a required step — it is collapsed by default,
 * labelled a bonus, and states plainly that the demo above is complete without
 * it.
 *
 * What it adds is narrower than it used to be. A real application that
 * publishes itself as a package — Excalidraw — is now hosted and taught in the
 * page itself, so the extension is no longer the only way to be taught
 * something real. It covers what remains genuinely out of reach: a page cannot
 * read or draw on a *third-party* site, because a cross-origin frame is opaque
 * and ChatGPT forbids framing outright. That is the browser security sandbox,
 * not a missing feature, which is why that part is an extension. The
 * Docker image builds it and serves it as a zip, so trying it needs no Node
 * toolchain; when the zip is absent (a plain `npm run dev`) the card says how
 * to build it instead of offering a dead link.
 */

const ZIP = '/ai-mitr-extension.zip';

type Availability = 'checking' | 'ready' | 'build-it';

export function RealSiteCard() {
  const [state, setState] = useState<Availability>('checking');
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let live = true;
    // A HEAD is enough, and keeps us from downloading the archive to find out.
    fetch(ZIP, { method: 'HEAD' })
      .then((response) => {
        if (!live) return;
        const type = response.headers.get('content-type') ?? '';
        // The SPA fallback would answer a missing file with index.html, so a
        // 200 alone does not prove the zip is there.
        setState(response.ok && !type.includes('text/html') ? 'ready' : 'build-it');
      })
      .catch(() => live && setState('build-it'));
    return () => {
      live = false;
    };
  }, []);

  return (
    <section
      aria-label="असली वेबसाइट पर सीखिए"
      className="mt-1 rounded-[0.7rem] border border-edge bg-panel/45 px-3.5 py-3"
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center gap-2.5 text-start"
      >
        <span aria-hidden="true" className="text-[1rem]">
          🌐
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-[0.88rem] font-bold text-chalk">
              असली वेबसाइट पर भी सिखा सकता हूँ
            </span>
            <span className="rounded-full bg-white/10 px-2 py-0.5 text-[0.6rem] font-bold text-dim">
              बोनस · ज़रूरी नहीं
            </span>
          </span>
          <span className="mt-0.5 block text-[0.72rem] text-dim">
            असली Excalidraw तो ऊपर इसी पन्ने में खुल जाता है। ये Chrome एक्सटेंशन उन वेबसाइटों के
            लिए है जो पन्ने के अंदर नहीं खुल सकतीं — विकिपीडिया, Canva, ChatGPT।
          </span>
        </span>
        <span aria-hidden="true" className="shrink-0 text-[0.8rem] text-dim">
          {open ? '▲' : '▼'}
        </span>
      </button>

      {open && (
        <div className="mt-3 border-t border-edge pt-3">
          {state === 'ready' && (
            <>
              <a
                href={ZIP}
                download
                className="inline-block rounded-[0.55rem] bg-ink px-3.5 py-1.5 text-[0.78rem] font-bold text-white transition hover:bg-ink-deep"
              >
                ↓ एक्सटेंशन डाउनलोड करें
              </a>
              <ol className="mt-2.5 grid gap-1.5 text-[0.72rem] text-dim sm:grid-cols-3">
                <li className="rounded-[0.45rem] border border-edge bg-panel/60 px-2.5 py-1.5">
                  <strong className="text-chalk">1.</strong> ज़िप खोलिए
                </li>
                <li className="rounded-[0.45rem] border border-edge bg-panel/60 px-2.5 py-1.5">
                  <strong className="text-chalk">2.</strong>{' '}
                  <code className="text-ink-soft">chrome://extensions</code> → Developer mode
                </li>
                <li className="rounded-[0.45rem] border border-edge bg-panel/60 px-2.5 py-1.5">
                  <strong className="text-chalk">3.</strong> “Load unpacked” → वही फ़ोल्डर
                </li>
              </ol>
            </>
          )}

          {state === 'build-it' && (
            <div className="rounded-[0.45rem] border border-edge bg-panel/60 px-3 py-2">
              <p className="text-[0.72rem] text-dim">
                इस सर्वर पर ज़िप तैयार नहीं है। बनाइए:{' '}
                <code className="text-ink-soft">npm run build:extension</code> — फिर{' '}
                <code>chrome://extensions</code> → Developer mode → Load unpacked →{' '}
                <code>extension-dist</code>.
              </p>
            </div>
          )}

          <p className="mt-2 text-[0.66rem] text-dim/80">
            एक्सटेंशन स्क्रीन की तस्वीर नहीं लेता — पेज के अपने accessibility नामों को पढ़ता है, और
            कभी आपकी जगह क्लिक या टाइप नहीं करता।
          </p>
        </div>
      )}
    </section>
  );
}
