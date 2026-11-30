import type { PosterAction, PosterState } from '../types';
import { SAMPLE_SHOP } from '../content/sampleData';

/**
 * The simulated workspace state — plan §11.5.
 *
 * This object IS "what is on screen". Because AI Mitr owns its workspace, every
 * lesson step can be verified against real state, including the typing and
 * picking steps that an assistant observing a third-party application could
 * only ever take on trust (plan §7.1).
 */
export const initialPosterState: PosterState = {
  designCreated: false,
  size: 'none',
  shopName: '',
  services: '',
  phone: '',
  theme: 'default',
  font: 'default',
  exported: false,
};

export function posterReducer(state: PosterState, action: PosterAction): PosterState {
  switch (action.type) {
    case 'CREATE_DESIGN':
      return state.designCreated ? state : { ...state, designCreated: true };

    case 'SET_SIZE':
      return { ...state, size: action.size };

    case 'SET_FIELD':
      return { ...state, [action.field]: action.value };

    case 'FILL_SAMPLE':
      return {
        ...state,
        shopName: SAMPLE_SHOP.shopName,
        services: SAMPLE_SHOP.services,
        phone: SAMPLE_SHOP.phone,
      };

    case 'SET_THEME':
      return { ...state, theme: action.theme };

    case 'SET_FONT':
      return { ...state, font: action.font };

    case 'EXPORT':
      // Exporting requires a design that actually has content. Guarded here so
      // the state can never claim an export that could not have happened.
      if (!state.designCreated || state.size === 'none') return state;
      return { ...state, exported: true };

    case 'RESET':
      return initialPosterState;

    default:
      return state;
  }
}
