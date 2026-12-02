'use client';

import { useEffect, useRef, useState } from 'react';
import { useChristmas } from '@/components/ui/Christmas';

/**
 * Santa's sleigh, once every 2 minutes in the Christmas season.
 *
 * If the page has a visible landing spot (an element with `data-sleigh-landing`,
 * on My log it sits on the divider next to the snowman), he glides down, lands
 * there with a puff of snow, waves "Ho ho ho!" and takes off again.
 * Anywhere else he flies across the top of the screen.
 *
 * The last flight time is shared through localStorage, so reloads and extra tabs
 * do not make him fly more often. He waits while the tab is hidden and never
 * flies for people who prefer reduced motion.
 */

const SLEIGH_KEY = 'design_orbit_sleigh_last';
const SLEIGH_EVERY_MS = 2 * 60_000;
const SLEIGH_FIRST_MS = 12_000;

/** Scene size in px (the SVG is drawn 1:1) and where the runners touch the ground. */
const SCENE_W = 300;
const SCENE_H = 112;
const GROUND_Y = 108;

/** Landing flight, in ms. CSS in globals.css (.sleigh-*) is timed to TOUCH and PARK. */
const IN_MS = 3400;
const TOUCH_MS = 450;
const PARK_MS = 2800;
const PREP_MS = 320;
const OUT_MS = 2600;
const ACROSS_MS = 9000;

type Phase = 'in' | 'touch' | 'park' | 'prep' | 'out' | 'across';

function readLastFlight(): number {
  try {
    return Number(localStorage.getItem(SLEIGH_KEY)) || 0;
  } catch {
    return 0;
  }
}

export function SantaSleigh() {
  const on = useChristmas();
  const [flight, setFlight] = useState<number | null>(null);

  useEffect(() => {
    if (!on) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let timer = 0;

    const fly = () => {
      // Another tab flew him recently: wait for the next turn
      if (Date.now() - readLastFlight() < SLEIGH_EVERY_MS - 1_000) {
        schedule();
        return;
      }
      // Nobody is looking: try again shortly
      if (document.hidden) {
        timer = window.setTimeout(fly, 10_000);
        return;
      }
      try {
        localStorage.setItem(SLEIGH_KEY, String(Date.now()));
      } catch {
        // storage blocked: he still flies on this page
      }
      setFlight(Date.now());
      schedule();
    };

    function schedule() {
      const last = readLastFlight();
      const wait = last ? Math.max(SLEIGH_FIRST_MS, last + SLEIGH_EVERY_MS - Date.now()) : SLEIGH_FIRST_MS;
      timer = window.setTimeout(fly, wait);
    }

    schedule();
    return () => window.clearTimeout(timer);
  }, [on]);

  if (!flight) return null;
  return <SleighFlight key={flight} onDone={() => setFlight(null)} />;
}

/* ------------------------------------------------------------------ */
/* One flight                                                          */
/* ------------------------------------------------------------------ */

type Pt = { x: number; y: number };
const bez = (a: Pt, b: Pt, c: Pt, t: number): Pt => ({
  x: (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * b.x + t * t * c.x,
  y: (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * b.y + t * t * c.y,
});
const bezTilt = (a: Pt, b: Pt, c: Pt, t: number): number => {
  const dx = 2 * (1 - t) * (b.x - a.x) + 2 * t * (c.x - b.x);
  const dy = 2 * (1 - t) * (b.y - a.y) + 2 * t * (c.y - b.y);
  const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
  return Math.max(-16, Math.min(16, deg));
};
/** Cubic bezier point and tilt, for the landing swoop. */
const cub = (a: Pt, b: Pt, c: Pt, d: Pt, t: number): Pt => {
  const u = 1 - t;
  return {
    x: u * u * u * a.x + 3 * u * u * t * b.x + 3 * u * t * t * c.x + t * t * t * d.x,
    y: u * u * u * a.y + 3 * u * u * t * b.y + 3 * u * t * t * c.y + t * t * t * d.y,
  };
};
const cubTilt = (a: Pt, b: Pt, c: Pt, d: Pt, t: number): number => {
  const u = 1 - t;
  const dx = 3 * u * u * (b.x - a.x) + 6 * u * t * (c.x - b.x) + 3 * t * t * (d.x - c.x);
  const dy = 3 * u * u * (b.y - a.y) + 6 * u * t * (c.y - b.y) + 3 * t * t * (d.y - c.y);
  const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
  return Math.max(-16, Math.min(16, deg));
};
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const easeIn = (t: number) => t * t * t;

/** Where the sleigh's top-left corner sits when parked, or null if there is no visible landing spot. */
function findLanding(): Pt | null {
  const el = document.querySelector<HTMLElement>('[data-sleigh-landing]');
  if (!el || !el.isConnected || el.getClientRects().length === 0) return null;
  const r = el.getBoundingClientRect();
  if (r.top < SCENE_H || r.top > window.innerHeight - 10) return null;
  if (r.left + SCENE_W > window.innerWidth) return null;
  return { x: r.left, y: r.top - GROUND_Y };
}

function SleighFlight({ onDone }: { onDone: () => void }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<Phase>('in');

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const vw = window.innerWidth;
    const firstLanding = findLanding();
    const acrossY = 40 + Math.random() * 90;
    let lastLanding = firstLanding;
    let current: Phase = firstLanding ? 'in' : 'across';
    setPhase(current);
    const start = performance.now();
    let raf = 0;

    const set = (p: Pt, rot: number, ph: Phase) => {
      wrap.style.transform = `translate3d(${p.x}px, ${p.y}px, 0) rotate(${rot}deg)`;
      if (ph !== current) {
        current = ph;
        setPhase(ph);
      }
    };

    const frame = (now: number) => {
      const t = now - start;

      if (!firstLanding) {
        if (t >= ACROSS_MS) return onDone();
        const p = t / ACROSS_MS;
        const x = -SCENE_W - 40 + p * (vw + SCENE_W + 80);
        const y = acrossY + 50 - p * 100 + Math.sin(p * Math.PI * 2.5) * 16;
        const rot = -6 + Math.cos(p * Math.PI * 2.5) * 5;
        set({ x, y }, rot, 'across');
        raf = requestAnimationFrame(frame);
        return;
      }

      // Follow the spot if the page scrolls; keep the last one if it goes away
      const g = findLanding() ?? lastLanding!;
      lastLanding = g;

      if (t < IN_MS) {
        // Stay high until past the snowman, then swoop down onto the spot
        const a = { x: -SCENE_W - 60, y: g.y - 300 };
        const b = { x: g.x - 220, y: g.y - 270 };
        const c = { x: g.x + 30, y: g.y - 130 };
        const p = easeOut(t / IN_MS);
        set(cub(a, b, c, g, p), cubTilt(a, b, c, g, p) * (1 - p), 'in');
      } else if (t < IN_MS + TOUCH_MS) {
        set(g, 0, 'touch');
      } else if (t < IN_MS + TOUCH_MS + PARK_MS) {
        set(g, 0, 'park');
      } else if (t < IN_MS + TOUCH_MS + PARK_MS + PREP_MS) {
        set(g, 0, 'prep');
      } else if (t < IN_MS + TOUCH_MS + PARK_MS + PREP_MS + OUT_MS) {
        const a = g;
        const b = { x: g.x + 240, y: g.y - 6 };
        const c = { x: vw + 60, y: g.y - 360 };
        const p = easeIn((t - IN_MS - TOUCH_MS - PARK_MS - PREP_MS) / OUT_MS);
        set(bez(a, b, c, p), bezTilt(a, b, c, p), 'out');
      } else {
        return onDone();
      }
      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
    // one flight per mount; onDone only clears the parent's state
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      ref={wrapRef}
      aria-hidden="true"
      className={`sleigh sleigh-${phase} fixed left-0 top-0 z-[45] pointer-events-none`}
      style={{ width: SCENE_W, height: SCENE_H, transformOrigin: '50% 100%', transform: 'translate3d(-9999px,0,0)' }}
    >
      <div className="sleigh-bubble">Ho ho ho!</div>
      <div className="sleigh-bob">
        <SleighArt />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Art: same soft, chunky style as the snowman                         */
/* ------------------------------------------------------------------ */

const GOLD = '#f2c25a';
const FUR = '#fbfaf7';
const INK = '#2a2220';

/**
 * A two-part leg: thigh from the hip (0,0) to the knee, shin from the knee to the hoof.
 * Each part rotates around its own origin (see .rd-leg / .rd-shin in globals.css),
 * so the knee bends: front legs tuck up, back legs kick out.
 */
function Leg({ x, cls, far = false, hind = false }: { x: number; cls: string; far?: boolean; hind?: boolean }) {
  const fur = far ? '#5e3920' : '#8a5733';
  const shin = far ? '#553319' : '#7a4b2b';
  return (
    <g transform={`translate(${x} 48)`}>
      <g className={`rd-leg ${cls}`}>
        <path
          d={hind ? 'M-5 -3 Q-4.8 7 -2.4 12 L2.4 12 Q4.4 6 5 -3 Z' : 'M-3.8 -1 Q-3.6 8 -2.3 12 L2.3 12 Q3.6 8 3.8 -1 Z'}
          fill={fur}
        />
        <g transform="translate(0 12)">
          <g className="rd-shin">
            <circle cx="0" cy="0" r="2.35" fill={fur} />
            <path d="M-2.1 0 L-1.7 6.6 L1.7 6.6 L2.1 0 Z" fill={shin} />
            <path d="M-2.2 5.2 Q0 4.4 2.2 5.2 L2.2 6.6 L-2.2 6.6 Z" fill="#e2c29c" opacity={far ? 0.35 : 0.75} />
            <path d="M-2.8 6.4 L2.8 6.4 L3 9.2 Q3 10 2.2 10 L-2.2 10 Q-3 10 -3 9.2 Z" fill="#2b1b12" />
            <path d="M0 7.4 L0 10" stroke="#5a3a26" strokeWidth="0.7" />
          </g>
        </g>
      </g>
    </g>
  );
}
function Reindeer({ x, y, rudolph = false }: { x: number; y: number; rudolph?: boolean }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className={rudolph ? 'rd rd-lead' : 'rd'}>
        <Leg x={20} cls="rd-leg-b rd-leg-far" far hind />
        <Leg x={46} cls="rd-leg-f rd-leg-far" far />
        <path d="M12 40 Q3 35 5 44 Q9 47 14 44 Z" fill="#f3e6d3" />
        <ellipse cx="30" cy="46" rx="20" ry="12.5" fill="url(#sl-deer)" />
        <ellipse cx="31" cy="52.5" rx="13" ry="4.8" fill="#e2c29c" opacity="0.85" />
        <path d="M40 43 Q44 31 50 24 L60 28 Q55 39 50 49 Z" fill="url(#sl-deer)" />
        <path d="M42 40.5 Q49 45.5 55.5 39.5" stroke="#d63a35" strokeWidth="3.4" strokeLinecap="round" fill="none" />
        <circle cx="49" cy="45" r="2.7" fill={GOLD} />
        <path d="M47.6 45.6 L50.4 45.6" stroke="#9a6a1c" strokeWidth="0.8" strokeLinecap="round" />
        <g className="rd-head">
          <path d="M51 18.5 Q42 13 40 18.5 Q44 23 52 21.5 Z" fill="#7a4b2b" />
          <path d="M49 18.8 Q44 16.4 43 18.6 Q45.6 20.6 49.6 20.2 Z" fill="#e8a7a0" opacity="0.7" />
          <g stroke="#ecd3a6" strokeWidth="2.6" strokeLinecap="round" fill="none">
            <path d="M54 15 Q52 6 55 -1" />
            <path d="M53.6 8 Q49 6 47 2" />
            <path d="M58.5 15 Q61 7 66 5" />
            <path d="M62.4 9 Q65 4 64 0" />
          </g>
          <ellipse cx="57" cy="21.5" rx="9" ry="8" fill="url(#sl-deer)" />
          <ellipse cx="64.5" cy="25" rx="6.5" ry="5" fill="#c9966a" />
          <ellipse cx="58" cy="19.3" rx="1.5" ry="2" fill="#1f140e" />
          <circle cx="58.5" cy="18.6" r="0.55" fill="#fff" />
          <ellipse cx="61" cy="24.6" rx="2" ry="1.2" fill="#ff8fa3" opacity="0.45" />
          {rudolph ? (
            <>
              <circle className="rd-nose-glow" cx="70.4" cy="23.6" r="7.5" fill="url(#sl-glow)" />
              <circle cx="70.4" cy="23.6" r="3.3" fill="#ff4d45" />
              <circle cx="69.4" cy="22.6" r="0.9" fill="#fff" opacity="0.7" />
            </>
          ) : (
            <ellipse cx="70.2" cy="23.6" rx="2.6" ry="2.2" fill="#2b1b12" />
          )}
        </g>
        <Leg x={24} cls="rd-leg-b" hind />
        <Leg x={42} cls="rd-leg-f" />
      </g>
    </g>
  );
}

function SleighArt() {
  return (
    <svg width={SCENE_W} height={SCENE_H} viewBox={`0 0 ${SCENE_W} ${SCENE_H}`} className="overflow-visible">
      <defs>
        <linearGradient id="sl-red" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ee5249" />
          <stop offset="100%" stopColor="#b42a24" />
        </linearGradient>
        <linearGradient id="sl-coat" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ea4d44" />
          <stop offset="100%" stopColor="#bb302a" />
        </linearGradient>
        <radialGradient id="sl-skin" cx="40%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#ffe3cb" />
          <stop offset="100%" stopColor="#f0bb95" />
        </radialGradient>
        <radialGradient id="sl-beard" cx="38%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#e2ded6" />
        </radialGradient>
        <linearGradient id="sl-deer" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ab754c" />
          <stop offset="100%" stopColor="#7a4b2b" />
        </linearGradient>
        <radialGradient id="sl-sack" cx="40%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#b17d50" />
          <stop offset="100%" stopColor="#7a4c2c" />
        </radialGradient>
        <radialGradient id="sl-glow">
          <stop offset="0%" stopColor="#ff4d45" stopOpacity="0.75" />
          <stop offset="100%" stopColor="#ff4d45" stopOpacity="0" />
        </radialGradient>
      </defs>

      <ellipse className="sleigh-shadow" cx="146" cy={GROUND_Y + 1} rx="140" ry="3.5" fill="#000" />

      <g className="sleigh-all">
        {/* harness, behind the reindeer */}
        <path d="M128 70 Q160 80 186 82 L258 82" stroke="#6b4226" strokeWidth="2.4" fill="none" strokeLinecap="round" />
        <circle cx="158" cy="78.6" r="2.4" fill={GOLD} />
        <circle cx="222" cy="82" r="2.4" fill={GOLD} />

        <Reindeer x={140} y={38} />
        <Reindeer x={212} y={38} rudolph />

        {/* sack of presents */}
        <rect x="17" y="12" width="12" height="12" rx="1.8" fill="#3ba56c" transform="rotate(-12 23 18)" />
        <path d="M23 12 L23 24 M17 18 L29 18" stroke={GOLD} strokeWidth="1.6" transform="rotate(-12 23 18)" />
        <rect x="29" y="16" width="9.5" height="9.5" rx="1.5" fill={FUR} transform="rotate(10 33.7 20.7)" />
        <path d="M33.7 16 L33.7 25.5 M29 20.7 L38.5 20.7" stroke="#d63a35" strokeWidth="1.6" transform="rotate(10 33.7 20.7)" />
        <path d="M14 62 Q8 36 22 25 Q30 19 38 25 Q48 36 42 62 Z" fill="url(#sl-sack)" />
        <path d="M21 26.5 Q29.5 22.5 38 26.5" stroke="#5c3a22" strokeWidth="2" strokeLinecap="round" fill="none" />

        {/* Santa */}
        <g className="santa">
          <path d="M50 70 Q47 44 70 39 Q93 44 90 70 Z" fill="url(#sl-coat)" />
          <rect x="67.5" y="41" width="5" height="18" rx="2" fill={FUR} />
          <rect x="48.5" y="57.5" width="43" height="6.5" rx="2" fill={INK} />
          <rect x="65" y="56.3" width="10" height="9" rx="1.6" fill="none" stroke={GOLD} strokeWidth="2" />
          <circle cx="58" cy="29" r="3" fill="#f0bb95" />
          <circle cx="82" cy="29" r="3" fill="#f0bb95" />
          <circle cx="70" cy="28" r="12" fill="url(#sl-skin)" />
          <path d="M56 30 Q55 50 70 54.5 Q85 50 84 30 Q78 37.5 70 37.5 Q62 37.5 56 30 Z" fill="url(#sl-beard)" />
          <ellipse cx="65" cy="26" rx="1.7" ry="2.2" fill={INK} />
          <ellipse cx="75" cy="26" rx="1.7" ry="2.2" fill={INK} />
          <circle cx="65.6" cy="25.2" r="0.6" fill="#fff" />
          <circle cx="75.6" cy="25.2" r="0.6" fill="#fff" />
          <path d="M62 21.8 Q65 20.2 68 21.8 M72 21.8 Q75 20.2 78 21.8" stroke={FUR} strokeWidth="2.4" strokeLinecap="round" fill="none" />
          <ellipse cx="61.5" cy="31" rx="3" ry="1.8" fill="#ff8f8f" opacity="0.55" />
          <ellipse cx="78.5" cy="31" rx="3" ry="1.8" fill="#ff8f8f" opacity="0.55" />
          <path d="M70 33 Q63 29.5 59.5 34.5 Q64 37.6 70 35 Q76 37.6 80.5 34.5 Q77 29.5 70 33 Z" fill="#ffffff" />
          <ellipse cx="70" cy="31.4" rx="2.8" ry="2.4" fill="#f19c86" />
          {/* Santa hat: rises from the band, flops over to the back, pompom hanging by his ear */}
          <path d="M57 22 C57 12 61.5 4.6 69.5 3.4 C75.5 2.6 80.5 5 82.2 10.5 C83.2 14 83.4 18 83 22 Z" fill="url(#sl-coat)" />
          <path d="M72.5 4 C65 1 56 2.4 50.6 8.6 C48.2 11.4 47.2 14.6 47.6 17.4 L51.4 17.2 C51.8 13.8 54 10.8 57.8 9.2 C61.6 7.6 65.8 7.8 69.4 9.6 Z" fill="url(#sl-coat)" />
          <path d="M51.4 17.2 C51.8 13.8 54 10.8 57.8 9.2 C61.6 7.6 65.8 7.8 69.4 9.6 L68.2 11.4 C64.6 10.2 60.6 10.6 57.6 12.2 C54.6 13.8 52.8 15.6 52.4 17.2 Z" fill="#8f211c" opacity="0.55" />
          <path d="M77 6.5 C80 9 81.4 13 81.4 18" stroke="#fff" strokeOpacity="0.22" strokeWidth="1.6" strokeLinecap="round" fill="none" />
          <g className="santa-pom">
            <circle cx="49.4" cy="20.4" r="4.3" fill={FUR} />
            <circle cx="46.6" cy="19.6" r="1.9" fill={FUR} />
            <circle cx="51.8" cy="17.8" r="1.8" fill={FUR} />
            <circle cx="48.4" cy="23.6" r="1.8" fill="#e6e2da" />
            <circle cx="48.4" cy="19.2" r="1.3" fill="#fff" />
          </g>
          <ellipse cx="70" cy="26.8" rx="12.5" ry="1.6" fill="#c98a68" opacity="0.45" />
          <rect x="55.2" y="19.2" width="29.6" height="7.4" rx="3.7" fill={FUR} />
          {[57.6, 62, 66.4, 70.8, 75.2, 79.6, 83.2].map((cx) => (
            <circle key={cx} cx={cx} cy="26.1" r="1.5" fill="#e9e5dd" />
          ))}
          {[59, 63.6, 68.2, 72.8, 77.4, 82].map((cx) => (
            <circle key={cx} cx={cx} cy="19.6" r="1.4" fill="#ffffff" />
          ))}
          {/* near arm: holds out front while flying, waves once landed */}
          <g className="santa-arm">
            <path d="M86 46 Q94 50 99.5 55.5" stroke="#d8413a" strokeWidth="8" strokeLinecap="round" fill="none" />
            <circle cx="100.6" cy="56.8" r="4.4" fill={FUR} />
            <circle cx="103.4" cy="58.6" r="4" fill="#3ba56c" />
          </g>
        </g>

        {/* sleigh body */}
        <path
          d="M14 100 Q8 100 8 90 L8 58 Q8 44 20 42 Q32 41 32 52 L33 66 L104 66 Q112 66 116 58 Q120 50 127 53 Q134 57 129 67 L120 92 Q116 100 106 100 Z"
          fill="url(#sl-red)"
        />
        <path d="M8 88 Q8 100 14 100 L106 100 Q116 100 120 92 L122 86 Q70 95 8 88 Z" fill="#000" opacity="0.16" />
        <path d="M12 58 Q12 49 19 47" stroke="#fff" strokeOpacity="0.28" strokeWidth="2" strokeLinecap="round" fill="none" />
        <path d="M33 66 L104 66" stroke={GOLD} strokeWidth="3" strokeLinecap="round" />
        <path d="M8 58 Q8 44 20 42 Q32 41 32 52" stroke={GOLD} strokeWidth="2.4" fill="none" strokeLinecap="round" />
        <path d="M26 84 Q40 74 54 84 T82 84 T110 82" stroke={GOLD} strokeWidth="2" fill="none" strokeLinecap="round" opacity="0.9" />
        <circle cx="40" cy="80" r="1.5" fill={GOLD} />
        <circle cx="68" cy="88" r="1.5" fill={GOLD} />
        <circle cx="96" cy="80" r="1.5" fill={GOLD} />
        <circle cx="127" cy="59.5" r="3.4" fill={GOLD} />

        {/* runners */}
        <path d="M28 100 L28 106 M98 100 L98 106" stroke={GOLD} strokeWidth="3.4" strokeLinecap="round" />
        <path d="M10 106 L118 106 Q134 106 136 94 Q137 85 129 85 Q123 86 125 92" stroke={GOLD} strokeWidth="3.6" strokeLinecap="round" fill="none" />
        <path d="M10 106 Q2 106 2.5 99" stroke={GOLD} strokeWidth="3.6" strokeLinecap="round" fill="none" />
      </g>

      {/* snow kicked up on touchdown */}
      <g className="sleigh-puffs" fill="#eef3f5">
        {[
          [14, 4.5],
          [30, 3.5],
          [104, 4],
          [124, 5],
          [160, 3.5],
          [184, 4.5],
          [232, 3.5],
          [256, 4.5],
        ].map(([cx, r], i) => (
          <circle key={i} className="sleigh-puff" cx={cx} cy={GROUND_Y - 2} r={r} style={{ animationDelay: `${(i % 3) * 40}ms` }} />
        ))}
      </g>
    </svg>
  );
}

export default SantaSleigh;
