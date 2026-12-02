'use client';

import { useEffect, useState } from 'react';
import { daysToChristmas, isChristmasSeason } from '@/lib/season';

/**
 * Christmas touches: holly-red accent, fairy lights, a team tree
 * and a countdown. Each one checks the date (see lib/season.ts), so the whole
 * theme switches itself on for December and off after New Year's Day.
 */

const HOLLY = '#d9413b';
const GOLD = '#f5c451';
const PINE = '#2f8f5b';
const PINE_DARK = '#226c44';
const PINE_LIGHT = '#3ba56c';
const CREAM = '#f4f1ea';

/** False on the server and the first client render (no hydration mismatch), then the real answer. */
export function useChristmas(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setOn(isChristmasSeason()), 0);
    return () => window.clearTimeout(t);
  }, []);
  return on;
}

/** Puts the `xmas` class on <html> in season; globals.css keys the red accent and frosted cards off it. */
export function ChristmasMode() {
  const on = useChristmas();
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('xmas', on);
    return () => root.classList.remove('xmas');
  }, [on]);
  return null;
}

/* ------------------------------------------------------------------ */
/* Fairy lights                                                        */
/* ------------------------------------------------------------------ */

const BULB_COLORS = [HOLLY, GOLD, PINE_LIGHT, '#fff1d6'];
const LIGHTS_W = 256;
const LIGHTS_COUNT = 11;

/** A string of twinkling bulbs that hangs from the top edge of its parent. */
export function FairyLights({ className = '' }: { className?: string }) {
  const on = useChristmas();
  if (!on) return null;
  const step = LIGHTS_W / LIGHTS_COUNT;
  let wire = `M-20 3 Q${-step / 2} 12 0 3`;
  for (let i = 0; i < LIGHTS_COUNT; i++) {
    wire += ` Q${i * step + step / 2} 12 ${(i + 1) * step} 3`;
  }
  wire += ` Q${LIGHTS_W + step / 2} 12 ${LIGHTS_W + 20} 3`;
  return (
    <svg
      viewBox={`0 0 ${LIGHTS_W} 24`}
      preserveAspectRatio="xMidYMin meet"
      className={`pointer-events-none block w-full h-6 overflow-visible ${className}`}
      aria-hidden="true"
    >
      <defs>
        {BULB_COLORS.map((c, i) => (
          <radialGradient key={c} id={`fl-glow-${i}`}>
            <stop offset="0%" stopColor={c} stopOpacity="0.55" />
            <stop offset="100%" stopColor={c} stopOpacity="0" />
          </radialGradient>
        ))}
      </defs>
      <path d={wire} fill="none" stroke="#3d3d39" strokeWidth="1" />
      {Array.from({ length: LIGHTS_COUNT }, (_, i) => {
        const x = Math.round((i * step + step / 2) * 100) / 100;
        const ci = i % BULB_COLORS.length;
        // Uneven delays so the bulbs never blink in step
        const delay = `${((i * 7) % 11) * 0.37}s`;
        return (
          <g key={i} className="xmas-bulb" style={{ animationDelay: delay }}>
            <circle className="xmas-bulb-glow" cx={x} cy={14.5} r={9} fill={`url(#fl-glow-${ci})`} />
            <rect x={x - 1.8} y={6.4} width={3.6} height={3.2} rx={0.6} fill="#55554f" />
            <ellipse cx={x} cy={14} rx={3} ry={4.3} fill={BULB_COLORS[ci]} />
            <ellipse cx={x - 0.8} cy={12.4} rx={0.6} ry={1.1} fill="#fff" opacity={0.6} />
          </g>
        );
      })}
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Team tree                                                           */
/* ------------------------------------------------------------------ */

/** Ornament spots, in the order they fill, spread so a half-full tree still looks even. */
const ORNAMENT_SLOTS: [number, number][] = [
  [50, 90], [44, 58], [66, 62], [30, 86], [50, 30], [72, 72], [40, 82], [62, 47],
  [22, 94], [50, 66], [78, 94], [34, 62], [60, 82], [44, 40], [28, 72], [70, 86],
  [56, 57], [46, 99], [38, 47], [60, 70], [34, 98], [56, 39], [40, 70], [66, 98],
  [50, 46], [58, 98],
];
/** The team logs ~200 deliverables by midweek, so one ornament per deliverable would fill the tree on day one. */
export const DELIVERABLES_PER_ORNAMENT = 10;
/** Deliverables needed for a full tree and a lit star. */
export const TREE_CAPACITY = ORNAMENT_SLOTS.length * DELIVERABLES_PER_ORNAMENT;
const ORNAMENT_COLORS = [HOLLY, GOLD, CREAM, '#5aa9e6', HOLLY, GOLD];

/** One ornament per DELIVERABLES_PER_ORNAMENT deliverables. The star lights up when the tree is full. */
export function ChristmasTree({ count, className = '' }: { count: number; className?: string }) {
  const shown = Math.min(Math.floor(count / DELIVERABLES_PER_ORNAMENT), ORNAMENT_SLOTS.length);
  const full = count >= TREE_CAPACITY;
  return (
    <svg viewBox="0 0 100 116" className={className} aria-hidden="true">
      <rect x="44" y="100" width="12" height="13" rx="1.5" fill="#6e4529" />
      <path d="M10 102 L50 52 L90 102 Q50 108 10 102 Z" fill={PINE_DARK} />
      <path d="M18 76 L50 32 L82 76 Q50 82 18 76 Z" fill={PINE} />
      <path d="M27 50 L50 16 L73 50 Q50 55 27 50 Z" fill={PINE_LIGHT} />
      {/* a little snow on each tier */}
      <path d="M10 102 Q30 98 50 104 Q70 98 90 102 Q50 108 10 102 Z" fill={CREAM} opacity="0.85" />
      <path d="M18 76 Q34 72 50 78 Q66 72 82 76 Q50 82 18 76 Z" fill={CREAM} opacity="0.8" />
      <path d="M27 50 Q38 47 50 51.5 Q62 47 73 50 Q50 55 27 50 Z" fill={CREAM} opacity="0.75" />

      {ORNAMENT_SLOTS.slice(0, shown).map(([cx, cy], i) => (
        <g key={i} className="orn-pop" style={{ animationDelay: `${i * 45}ms` }}>
          <circle cx={cx} cy={cy} r="3.2" fill={ORNAMENT_COLORS[i % ORNAMENT_COLORS.length]} />
          <circle cx={cx - 1} cy={cy - 1.1} r="0.9" fill="#fff" opacity="0.55" />
        </g>
      ))}

      <path
        className={full ? 'tree-star-lit' : undefined}
        d="M50 4 L52.6 10.2 L59.2 10.6 L54.1 14.8 L55.8 21.2 L50 17.6 L44.2 21.2 L45.9 14.8 L40.8 10.6 L47.4 10.2 Z"
        fill={full ? GOLD : '#4a4a45'}
      />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Countdown                                                           */
/* ------------------------------------------------------------------ */

function countdownText(d: Date): string {
  if (d.getMonth() === 0) return 'Happy New Year';
  const left = daysToChristmas(d);
  if (left > 1) return `${left} days to Christmas`;
  if (left === 1) return 'Christmas Eve';
  if (left === 0) return 'Merry Christmas';
  return 'Happy holidays';
}

/** " · 23 days to Christmas" for the greeting's date line. Nothing out of season. */
export function ChristmasCountdown() {
  const on = useChristmas();
  if (!on) return null;
  return <span className="text-[#ef6b65]"> · {countdownText(new Date())}</span>;
}
