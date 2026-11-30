import type { VoiceStatus } from '../types';

/**
 * The notch dock — AI Mitr's primary voice surface.
 *
 * HeyClicky has no side panel: it is an accessory app (`LSUIElement: true`) that
 * lives in a floating `NSPanel` and, on supported Macs, in the notch itself. Its
 * own strings are "Listening… release to send" and "Listening… let go to send".
 *
 * This recreates that interaction for the browser: a compact dark dock floating
 * over the workspace, holding the orb, the state, the spoken line and the
 * controls. The learner's attention stays on the workspace; the tutor is a
 * presence at the edge of it, not a column competing with it.
 */
interface Props {
  status: VoiceStatus;
  subtitle: string;
  notice: string | null;
  interim: string;
  lastHeard: string;
  armed: boolean;
  rate: number;
  onOrbDown: () => void;
  onOrbUp: () => void;
  onToggleAlways: () => void;
  alwaysOn: boolean;
  onRepeat: () => void;
  onSlower: () => void;
  onHint: () => void;
  onBack: () => void;
  canBack: boolean;
  canHint: boolean;
  micUsable: boolean;
}

const STATE: Record<VoiceStatus, { line: string; tone: string }> = {
  idle: { line: 'दबाकर बोलिए', tone: 'text-dim' },
  listening: { line: 'सुन रहा हूँ… छोड़ने पर भेजूँगा', tone: 'text-ink' },
  thinking: { line: 'समझ रहा हूँ…', tone: 'text-ink' },
  speaking: { line: 'मित्र बोल रहे हैं', tone: 'text-ink' },
  error: { line: 'सुनाई नहीं दिया', tone: 'text-warn' },
  unsupported: { line: 'डेमो मोड — नीचे से वाक्य चुनिए', tone: 'text-dim' },
};

export function NotchDock({
  status,
  subtitle,
  notice,
  interim,
  lastHeard,
  armed,
  rate,
  onOrbDown,
  onOrbUp,
  onToggleAlways,
  alwaysOn,
  onRepeat,
  onSlower,
  onHint,
  onBack,
  canBack,
  canHint,
  micUsable,
}: Props) {
  const state = STATE[status];

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex justify-center px-3 pt-3">
      <div className="pointer-events-auto w-full max-w-3xl">
        <div className="panel-raise rounded-[1.6rem] border border-edge bg-panel/92 backdrop-blur-xl">
          {/* ---------------------------------------------------- top row */}
          <div className="flex items-center gap-3 px-3.5 py-3">
            <Orb
              status={status}
              armed={armed}
              onDown={onOrbDown}
              onUp={onOrbUp}
              disabled={!micUsable}
            />

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className={`text-[0.7rem] font-bold uppercase tracking-wider ${state.tone}`}>
                  {state.line}
                </span>
                {rate < 0.9 && (
                  <span className="rounded-full bg-panel-2 px-2 py-0.5 text-[0.6rem] font-bold text-dim">
                    धीमी आवाज़
                  </span>
                )}
              </div>

              {/* The spoken line. Every utterance is also text. */}
              <p
                aria-live="polite"
                aria-atomic="true"
                lang="hi"
                className="mt-0.5 truncate text-[1rem] font-semibold leading-snug text-chalk"
                title={subtitle}
              >
                {subtitle}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <DockButton onClick={onRepeat} label="दोबारा" title="दोबारा बताओ">
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                  <path d="M3 12a9 9 0 1 0 3-6.7" />
                  <path d="M3 4v5h5" />
                </svg>
              </DockButton>
              <DockButton onClick={onSlower} label="धीरे" title="धीरे बोलो">
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                  <path d="M5 12h14" />
                  <path d="M12 5v14" opacity="0" />
                  <path d="M7 8.5h10M7 15.5h10" opacity="0.55" />
                </svg>
              </DockButton>
              <DockButton onClick={onHint} label="हिंट" title="एक इशारा" disabled={!canHint}>
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                  <path d="M9 18h6M10 21h4" />
                  <path d="M12 3a6 6 0 0 0-3.3 11v1.5h6.6V14A6 6 0 0 0 12 3Z" />
                </svg>
              </DockButton>
              <DockButton onClick={onBack} label="वापस" title="पिछला चरण" disabled={!canBack}>
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                  <path d="M15 5l-7 7 7 7" />
                </svg>
              </DockButton>
            </div>
          </div>

          {/* ------------------------------------------- what we heard */}
          {(interim || lastHeard || notice) && (
            <div className="border-t border-edge px-3.5 py-2">
              {notice ? (
                <p
                  aria-live="assertive"
                  className="text-[0.82rem] font-semibold text-warn"
                  lang="hi"
                >
                  {notice}
                </p>
              ) : (
                <p className="flex items-baseline gap-2 text-[0.82rem]">
                  <span className="shrink-0 text-[0.62rem] font-bold uppercase tracking-wider text-dim">
                    आपने कहा
                  </span>
                  <span
                    lang="hi"
                    className={interim ? 'italic text-dim' : 'font-medium text-chalk'}
                  >
                    {interim ? `${interim}…` : lastHeard}
                  </span>
                </p>
              )}
            </div>
          )}

          {/* ------------------------------------------- always-on toggle */}
          {micUsable && (
            <div className="flex items-center justify-between border-t border-edge px-3.5 py-1.5">
              <span className="text-[0.62rem] text-dim">
                {alwaysOn ? 'मैं लगातार सुन रहा हूँ — बीच में भी टोक सकते हैं' : 'दबाकर बोलें, या लगातार सुनने दें'}
              </span>
              <button
                type="button"
                onClick={onToggleAlways}
                aria-pressed={alwaysOn}
                className={`rounded-full px-2.5 py-1 text-[0.65rem] font-bold transition-colors ${
                  alwaysOn
                    ? 'bg-ink text-white'
                    : 'bg-panel-2 text-dim hover:text-chalk'
                }`}
              >
                {alwaysOn ? '● हमेशा सुनो' : '○ हमेशा सुनो'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Push-to-talk orb. Hold to speak, release to send — the interaction
 * HeyClicky's own copy describes. Also works on tap for keyboard and
 * touch users.
 */
function Orb({
  status,
  armed,
  onDown,
  onUp,
  disabled,
}: {
  status: VoiceStatus;
  armed: boolean;
  onDown: () => void;
  onUp: () => void;
  disabled: boolean;
}) {
  const live = status === 'listening';
  const speaking = status === 'speaking';

  return (
    <div className="relative flex h-12 w-12 shrink-0 items-center justify-center">
      {speaking && (
        <>
          <span className="mitr-wave absolute h-10 w-10 rounded-full bg-ink/35" />
          <span
            className="mitr-wave absolute h-10 w-10 rounded-full bg-ink/25"
            style={{ animationDelay: '0.55s' }}
          />
        </>
      )}

      <button
        type="button"
        onPointerDown={(e) => {
          e.preventDefault();
          onDown();
        }}
        onPointerUp={onUp}
        onPointerLeave={() => live && onUp()}
        onKeyDown={(e) => {
          if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault();
            onDown();
          }
        }}
        onKeyUp={(e) => {
          if (e.key === ' ' || e.key === 'Enter') onUp();
        }}
        disabled={disabled}
        aria-label={live ? 'सुन रहा हूँ, छोड़ने पर भेजूँगा' : 'दबाकर बोलिए'}
        aria-pressed={live}
        className={`relative z-10 flex h-11 w-11 items-center justify-center rounded-full transition-all duration-150 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 ${
          live || speaking
            ? 'mitr-listening bg-ink text-white'
            : armed
              ? 'bg-ink/85 text-white'
              : 'bg-panel-2 text-chalk hover:bg-ink/70'
        }`}
      >
        {status === 'thinking' ? (
          <span className="flex gap-1">
            <span className="mitr-dot h-1.5 w-1.5 rounded-full bg-white" />
            <span className="mitr-dot h-1.5 w-1.5 rounded-full bg-white" style={{ animationDelay: '0.13s' }} />
            <span className="mitr-dot h-1.5 w-1.5 rounded-full bg-white" style={{ animationDelay: '0.26s' }} />
          </span>
        ) : live ? (
          // Level bars, so "it is hearing me" is unmistakable.
          <span className="flex items-end gap-[3px]" aria-hidden="true">
            {[0, 0.12, 0.24, 0.36].map((delay, i) => (
              <span
                key={i}
                className="mitr-level w-[3px] rounded-full bg-white"
                style={{ height: i === 1 || i === 2 ? '16px' : '10px', animationDelay: `${delay}s` }}
              />
            ))}
          </span>
        ) : (
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3Z" />
            <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0" />
            <path d="M12 18v3" />
          </svg>
        )}
      </button>
    </div>
  );
}

function DockButton({
  onClick,
  label,
  title,
  disabled = false,
  children,
}: {
  onClick: () => void;
  label: string;
  title: string;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-disabled={disabled}
      title={title}
      aria-label={label}
      className="flex h-9 w-9 items-center justify-center rounded-xl bg-panel-2/70 text-dim transition-colors hover:bg-ink/25 hover:text-chalk disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-panel-2/70 disabled:hover:text-dim"
    >
      {children}
    </button>
  );
}
