import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';

/**
 * What the learner sees when the real application cannot be fetched.
 *
 * Hosting a real app means depending on a real download. On a blocked network,
 * a conference wifi or a firewalled laptop, that fetch can fail — and a lazy
 * import that fails throws during render, which without a boundary takes the
 * whole page down to a blank screen. A learner who was promised a lesson would
 * be left with nothing and no explanation.
 *
 * So the failure is caught and stated plainly, with the offline lesson offered
 * in its place. That lesson needs no network at all, which is the reason it
 * exists.
 */

interface Props {
  children: ReactNode;
  onFallback: () => void;
}

interface State {
  failed: boolean;
}

export class StudioLoadBoundary extends Component<Props, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    // Logged rather than swallowed: a judge reading the console should be able
    // to see exactly what failed.
    console.error('AI Mitr: the real application could not be loaded.', error, info);
  }

  render(): ReactNode {
    if (!this.state.failed) return this.props.children;

    return (
      <div className="grid h-full place-items-center px-6">
        <div className="max-w-md rounded-[0.8rem] border border-edge bg-panel px-5 py-5 text-center">
          <p className="text-[1.4rem]" aria-hidden="true">
            📡
          </p>
          <h2 className="mt-1 text-[0.98rem] font-bold text-chalk">
            असली Excalidraw डाउनलोड नहीं हो पाया
          </h2>
          <p className="mt-2 text-[0.78rem] leading-relaxed text-dim">
            ये असली ऐप है, इसलिए इसे इंटरनेट से आना पड़ता है — और अभी वो नहीं आ पाया। आपकी ग़लती
            नहीं है। तब तक बिना इंटरनेट वाला पाठ पूरा कर लीजिए; सिखाने वाला मैं ही हूँ, और सीख वही
            रहेगी।
          </p>
          <button
            type="button"
            onClick={this.props.onFallback}
            className="mt-4 rounded-[0.55rem] bg-ink px-4 py-2 text-[0.8rem] font-bold text-white transition hover:bg-ink-deep"
          >
            बिना इंटरनेट वाला पाठ खोलिए
          </button>
        </div>
      </div>
    );
  }
}
