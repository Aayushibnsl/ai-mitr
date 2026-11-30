import type { PosterFont, PosterState, PosterTheme } from '../../types';
import { SIZE_LABELS } from '../../content/sampleData';

export const THEMES: Record<PosterTheme, { bg: string; accent: string; text: string; sub: string }> =
  {
    default: { bg: '#F1F5F9', accent: '#64748B', text: '#15171C', sub: '#475569' },
    saffron: { bg: '#FFF7ED', accent: '#EA580C', text: '#7C2D12', sub: '#9A3412' },
    teal: { bg: '#F0FDFA', accent: '#0D9488', text: '#134E4A', sub: '#115E59' },
    rose: { bg: '#FFF1F5', accent: '#DB2777', text: '#831843', sub: '#9D174D' },
  };

export const FONT_STACKS: Record<PosterFont, string> = {
  default:
    "system-ui, -apple-system, 'Segoe UI', Roboto, 'Noto Sans', 'Noto Sans Devanagari', sans-serif",
  display: "Georgia, 'Noto Serif Devanagari', 'Times New Roman', serif",
  rounded: "ui-rounded, 'Trebuchet MS', 'Noto Sans Devanagari', sans-serif",
};

/**
 * Live poster preview — plan §10.3 item 7.
 *
 * Renders purely from `PosterState`. Every keystroke and every colour choice is
 * visible immediately, which is what makes the learner's own action feel
 * consequential rather than ceremonial.
 */
export function PosterPreview({ poster }: { poster: PosterState }) {
  const theme = THEMES[poster.theme];
  const ratio = poster.size === 'none' ? '1 / 1' : (SIZE_LABELS[poster.size]?.ratio ?? '1 / 1');

  return (
    <div
      className="mx-auto w-full max-w-[320px] overflow-hidden rounded-[0.75rem] border border-hairline shadow-sm transition-colors duration-300"
      style={{ aspectRatio: ratio, background: theme.bg, fontFamily: FONT_STACKS[poster.font] }}
      role="img"
      aria-label={`पोस्टर की झलक: ${poster.shopName || 'दुकान का नाम'}`}
    >
      <div className="flex h-full flex-col items-center justify-center gap-3 p-5 text-center">
        <div className="h-1.5 w-12 rounded-full" style={{ background: theme.accent }} />

        <h3
          className="text-[1.5rem] leading-tight font-extrabold break-words"
          style={{ color: theme.text }}
        >
          {poster.shopName || 'दुकान का नाम'}
        </h3>

        <p className="text-[0.82rem] leading-snug break-words" style={{ color: theme.sub }}>
          {poster.services || 'आपका काम यहाँ लिखा जाएगा'}
        </p>

        <div
          className="mt-1 rounded-full px-4 py-1.5 text-[0.82rem] font-bold text-white"
          style={{ background: theme.accent }}
        >
          {poster.phone || 'फ़ोन नंबर'}
        </div>

        <div className="h-1.5 w-12 rounded-full" style={{ background: theme.accent }} />
      </div>
    </div>
  );
}

/**
 * Render the poster to a PNG and hand it to the learner — plan §22 Q4.
 *
 * A tangible artefact is the emotional payoff of the lesson: "I made this."
 * Drawn with the Canvas API, no dependency, nothing uploaded anywhere.
 */
export function exportPosterPng(poster: PosterState): void {
  const sizes: Record<string, [number, number]> = {
    'whatsapp-square': [1080, 1080],
    story: [1080, 1920],
    a4: [1240, 1754],
    none: [1080, 1080],
  };
  const [w, h] = sizes[poster.size] ?? [1080, 1080];

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const theme = THEMES[poster.theme];
  const font = FONT_STACKS[poster.font];

  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, w, h);

  const cx = w / 2;
  ctx.textAlign = 'center';

  // Top rule
  ctx.fillStyle = theme.accent;
  ctx.fillRect(cx - 70, h * 0.26, 140, 10);

  // Shop name, wrapped
  ctx.fillStyle = theme.text;
  const nameSize = Math.round(w * 0.082);
  ctx.font = `800 ${nameSize}px ${font}`;
  const nameLines = wrap(ctx, poster.shopName || 'दुकान का नाम', w * 0.82);
  let y = h * 0.37;
  nameLines.forEach((line) => {
    ctx.fillText(line, cx, y);
    y += nameSize * 1.22;
  });

  // Services
  ctx.fillStyle = theme.sub;
  const subSize = Math.round(w * 0.04);
  ctx.font = `500 ${subSize}px ${font}`;
  y += subSize * 0.6;
  wrap(ctx, poster.services, w * 0.78).forEach((line) => {
    ctx.fillText(line, cx, y);
    y += subSize * 1.45;
  });

  // Phone pill
  const pillH = Math.round(h * 0.055);
  const pillW = Math.round(w * 0.5);
  const pillY = y + pillH * 0.6;
  ctx.fillStyle = theme.accent;
  roundRect(ctx, cx - pillW / 2, pillY, pillW, pillH, pillH / 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 ${Math.round(pillH * 0.46)}px ${font}`;
  ctx.fillText(poster.phone || 'फ़ोन नंबर', cx, pillY + pillH * 0.64);

  // Bottom rule
  ctx.fillStyle = theme.accent;
  ctx.fillRect(cx - 70, h * 0.74, 140, 10);

  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mera-poster.png';
    document.body.appendChild(a);
    a.click();
    a.remove();
    // Revoke on the next tick so the download has started.
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
  }, 'image/png');
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  if (!text.trim()) return [''];
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}
