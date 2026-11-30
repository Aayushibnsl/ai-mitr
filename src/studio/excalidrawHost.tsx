import { lazy } from 'react';

/**
 * Hosting the real Excalidraw inside AI Mitr.
 *
 * This is not a drawing of Excalidraw and not a clone of it. It is the actual
 * `@excalidraw/excalidraw` application, the same code that runs excalidraw.com,
 * mounted into our own page from its own npm package.
 *
 * Why that matters more than it sounds: a cross-origin iframe is opaque. A page
 * cannot read, measure or point at anything inside one — that is the browser's
 * security sandbox, not a gap in our implementation. Mounting the app
 * same-origin is what makes the teaching real: the tutor reads Excalidraw's own
 * accessibility tree, rings the actual toolbar button, and learns from
 * Excalidraw's own scene whether the learner drew the shape. Nothing about the
 * lesson is staged, because there is nothing of ours between the learner and
 * the tool.
 *
 * The cost is bundle weight, so it is split out and only fetched when a learner
 * actually asks to be taught a drawing tool.
 */

declare global {
  interface Window {
    /** Base URL Excalidraw resolves `fonts/…` against. */
    EXCALIDRAW_ASSET_PATH?: string | string[];
  }
}

/**
 * Serve Excalidraw's fonts from our own origin.
 *
 * Set before the package is imported, because the font registry reads it as the
 * module initialises. `scripts/copy-excalidraw-assets.mjs` puts the files here;
 * Excalidraw falls back to its CDN for anything missing, so a stale copy
 * degrades to slower rather than broken.
 */
function useOwnAssets(): void {
  if (typeof window !== 'undefined' && !window.EXCALIDRAW_ASSET_PATH) {
    window.EXCALIDRAW_ASSET_PATH = '/excalidraw-assets/';
  }
}

export const RealExcalidraw = lazy(async () => {
  useOwnAssets();
  const [module] = await Promise.all([
    import('@excalidraw/excalidraw'),
    import('@excalidraw/excalidraw/index.css'),
  ]);
  return { default: module.Excalidraw };
});

/** The subset of Excalidraw's scene this lesson reads. */
export interface SceneElement {
  type: string;
  isDeleted?: boolean;
}

/**
 * Which kinds of thing exist on the canvas right now.
 *
 * Deleted elements are excluded so that drawing a rectangle and then undoing it
 * does not leave the step marked as done.
 */
export function sceneTypesOf(elements: readonly SceneElement[]): string[] {
  const types = new Set<string>();
  for (const element of elements) {
    if (!element.isDeleted) types.add(element.type);
  }
  return [...types];
}
