import type { Box } from '../hooks/useTargetRect';
import { outlineRadius } from '../hooks/useTargetRect';

/**
 * The mark layer — AI Mitr's teaching gesture.
 *
 * Recreates the mark vocabulary documented inside HeyClicky's own shipped
 * drawing engine, independently implemented as SVG:
 *
 *   ring      a loop around ONE thing (a button, a field, an icon)
 *   frame     a dashed outline + faint tint around an AREA (a group of fields)
 *   spotlight "the lights go down on the whole screen except a soft-cornered
 *             opening around one real thing"
 *   pill      a solid ink label with white rounded words, naming the target
 *   num       a numbered badge for the order of steps
 *
 * The pen follows its documented spec: a 3.5pt round-ended line with a soft
 * glow in its own colour at 65% opacity and 12pt blur. Labels are set in a
 * handwriting face, which is what gives the marks their hand-drawn feel.
 *
 * Visuals sit in a `pointer-events: none` layer. Click blocking is done by four
 * separate panels around the cut-out, so the learner physically cannot click a
 * dimmed control — wrong clicks become rare by construction.
 */
interface Props {
  box: Box | null;
  shape: 'ring' | 'frame';
  label: string;
  stepNumber: number;
  verified: boolean;
  onBlockedClick: () => void;
}

const PAD = 8;

export function HighlightOverlay({
  box,
  shape,
  label,
  stepNumber,
  verified,
  onBlockedClick,
}: Props) {
  if (!box) return null;

  const x = Math.max(0, box.x - PAD);
  const y = Math.max(0, box.y - PAD);
  const w = box.width + PAD * 2;
  const h = box.height + PAD * 2;
  const r = shape === 'frame' ? 16 : outlineRadius(box);

  const ink = verified ? 'var(--color-good, #34D399)' : 'var(--mitr-ink)';

  // Place the label above the control when there is room, else below.
  const above = y > 64;
  const labelY = above ? y - 14 : y + h + 36;
  const pillWidth = Math.max(78, label.length * 10.5 + 62);
  // Keep the pill on screen even for a control near the right edge.
  const pillX = Math.min(x, Math.max(8, window.innerWidth - pillWidth - 12));

  return (
    <>
      {/* Click blockers around the cut-out. */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-40">
        <div
          className="pointer-events-auto absolute inset-x-0 top-0"
          style={{ height: Math.max(0, y) }}
          onClick={onBlockedClick}
        />
        <div
          className="pointer-events-auto absolute inset-x-0 bottom-0"
          style={{ top: y + h }}
          onClick={onBlockedClick}
        />
        <div
          className="pointer-events-auto absolute left-0"
          style={{ top: y, height: h, width: Math.max(0, x) }}
          onClick={onBlockedClick}
        />
        <div
          className="pointer-events-auto absolute right-0"
          style={{ top: y, height: h, left: x + w }}
          onClick={onBlockedClick}
        />
      </div>

      <svg
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-50 h-full w-full"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <mask id="mitr-spotlight">
            <rect width="100%" height="100%" fill="white" />
            <rect x={x} y={y} width={w} height={h} rx={r} ry={r} fill="black" />
          </mask>
          {/* The pen's glow: soft, in its own colour, so it fades out rather
              than stopping at an edge and reading as a border. */}
          <filter id="mitr-glow" x="-80%" y="-80%" width="260%" height="260%">
            <feGaussianBlur stdDeviation="7" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Spotlight: the lights go down everywhere but here. */}
        <rect
          width="100%"
          height="100%"
          fill="#0E1014"
          opacity="0.58"
          mask="url(#mitr-spotlight)"
        />

        {/* A frame marks an AREA, so it carries a faint tint of the ink. */}
        {shape === 'frame' && (
          <rect x={x} y={y} width={w} height={h} rx={r} ry={r} fill={ink} opacity="0.09" />
        )}

        <g opacity={0.65} filter="url(#mitr-glow)">
          <rect
            x={x}
            y={y}
            width={w}
            height={h}
            rx={r}
            ry={r}
            fill="none"
            stroke={ink}
            strokeWidth={3.5}
          />
        </g>

        <rect
          className={verified ? '' : 'mitr-ring'}
          x={x}
          y={y}
          width={w}
          height={h}
          rx={r}
          ry={r}
          fill="none"
          stroke={ink}
          strokeWidth={3.5}
          strokeLinecap="round"
          strokeDasharray={shape === 'frame' ? '11 7' : undefined}
        />

        {/* Name pill: solid ink, white rounded words, numbered badge. */}
        <g transform={`translate(${pillX}, ${labelY})`}>
          <rect x={0} y={-25} width={pillWidth} height={32} rx={16} fill={ink} />
          <circle cx={20} cy={-9} r={11} fill="#ffffff" opacity={0.24} />
          <text
            x={20}
            y={-4.5}
            textAnchor="middle"
            fill="#FEFEFE"
            fontSize="13.5"
            fontWeight="800"
            fontFamily="Barlow, system-ui, sans-serif"
          >
            {verified ? '✓' : stepNumber}
          </text>
          <text
            x={38}
            y={-3.5}
            fill="#FEFEFE"
            fontSize="16"
            fontFamily="'Patrick Hand', 'Comic Sans MS', cursive"
          >
            {label}
          </text>
        </g>

        {/* A tick beside the thing, the moment it is right. */}
        {verified && (
          <g
            transform={`translate(${x + w + 10}, ${y + h / 2})`}
            filter="url(#mitr-glow)"
          >
            <path
              d="M0 2 L5 8 L14 -6"
              fill="none"
              stroke="var(--color-good, #34D399)"
              strokeWidth={3.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        )}
      </svg>
    </>
  );
}
