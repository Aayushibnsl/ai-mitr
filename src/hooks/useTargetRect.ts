import { useCallback, useEffect, useState } from 'react';
import type { TargetId } from '../types';

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Measure the real control a lesson step points at — plan §11.4.
 *
 * Controls are addressed by a declarative `data-mitr-target` id, never by
 * authored coordinates. The id comes from the `TargetId` union, so a lesson step
 * naming a control that does not exist fails to compile.
 *
 * Re-measures on resize AND scroll. HeyClicky shipped "drawings finally scroll
 * with the page" as a notable fix in v1.1.7; we take that lesson for free by
 * measuring in viewport coordinates and re-measuring on scroll from the start.
 */
export function useTargetRect(id: TargetId | null, deps: unknown[] = []): Box | null {
  const [box, setBox] = useState<Box | null>(null);

  const measure = useCallback(() => {
    if (id === null) {
      setBox(null);
      return;
    }
    const node = document.querySelector<HTMLElement>(`[data-mitr-target="${id}"]`);
    if (!node) {
      setBox(null);
      return;
    }
    const r = node.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) {
      setBox(null);
      return;
    }
    setBox({ x: r.x, y: r.y, width: r.width, height: r.height });
  }, [id]);

  useEffect(() => {
    measure();
    // A second measurement on the next frame catches layout that settles after
    // mount (fonts, images, the editor appearing).
    const raf = requestAnimationFrame(measure);

    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, { passive: true, capture: true });

    const observer = new ResizeObserver(measure);
    observer.observe(document.body);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, { capture: true } as EventListenerOptions);
      observer.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [measure, ...deps]);

  return box;
}

/**
 * Corner radius heuristic, adapted from the shipped HeyClicky outline logic: a
 * wide, short control (a bar, a button, a field) reads as a pill; anything else
 * gets a small rounded corner.
 */
export function outlineRadius(box: Box): number {
  if (box.width > 2.5 * box.height && box.height < 60) return box.height / 2;
  return 12;
}
