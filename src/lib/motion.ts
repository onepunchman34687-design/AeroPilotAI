/**
 * The motion gate and the sliding indicator.
 *
 * Durations are gated rather than the tweens removed, so every element still
 * lands in its final state when motion is reduced.
 */

export function reducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/** Wrap every duration, stagger and delay in this. */
export const Y = (duration: number) => (reducedMotion() ? 0 : duration);

export const EASE_UI = "cubic-bezier(0.22, 1, 0.36, 1)";

type Edges = { l: number; r: number; t: number; b: number };

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/* Each indicator owns a generation counter so a new move cancels the previous
   tweens without keeping a global registry of animation frames. */
const generations = new WeakMap<HTMLElement, number>();

function bumpGeneration(el: HTMLElement): number {
  const next = (generations.get(el) ?? 0) + 1;
  generations.set(el, next);
  return next;
}

function animate(
  el: HTMLElement,
  duration: number,
  ease: (t: number) => number,
  onUpdate: (progress: number) => void,
) {
  const generation = generations.get(el);
  const start = performance.now();

  const step = (now: number) => {
    if (generations.get(el) !== generation) return;
    const progress = Math.min(1, (now - start) / Math.max(duration, 1));
    onUpdate(ease(progress));
    if (progress < 1) requestAnimationFrame(step);
  };

  requestAnimationFrame(step);
}

export interface IndicatorOptions {
  animate?: boolean;
  /** 99 for pills, 13 for tab/row highlights, 12 for the dock. */
  radius?: number;
  /** A rail's line mode: span the cross axis instead of tracking the target. */
  line?: boolean;
}

/**
 * Position and animate the indicator behind `target`.
 *
 * Geometry is a clip-path inset on a full-size overlay, never left/width. The
 * leading edge finishes first (0.36s), the trailing edge follows (0.55s) and the
 * cross axis settles over 0.45s, so a long jump stretches like a droplet.
 */
export function moveIndicator(
  indicator: HTMLElement | null,
  target: HTMLElement | null,
  options: IndicatorOptions = {},
) {
  if (!indicator) return;
  const { animate: shouldAnimate = true, radius = 13, line = false } = options;

  if (!target || !target.offsetWidth) {
    indicator.style.opacity = "0";
    return;
  }

  const track = indicator.parentElement;
  if (!track) return;

  const style = getComputedStyle(track);
  const scrollableX = /auto|scroll/.test(style.overflowX) && track.scrollWidth > track.clientWidth;
  const scrollableY = /auto|scroll/.test(style.overflowY) && track.scrollHeight > track.clientHeight;
  const width = scrollableX ? track.scrollWidth : track.offsetWidth;
  const height = scrollableY ? track.scrollHeight : track.offsetHeight;

  const next: Edges = line
    ? {
        l: target.offsetLeft,
        r: width - (target.offsetLeft + target.offsetWidth),
        t: 0,
        b: 0,
      }
    : {
        l: target.offsetLeft,
        r: width - (target.offsetLeft + target.offsetWidth),
        t: target.offsetTop,
        b: height - (target.offsetTop + target.offsetHeight),
      };

  // A scrolled rail needs the overlay to outgrow the track.
  if (width === track.offsetWidth) indicator.style.removeProperty("width");
  else indicator.style.width = `${width}px`;

  if (!line && height !== track.offsetHeight) indicator.style.height = `${height}px`;
  else indicator.style.removeProperty("height");

  const clip = (edges: Edges) =>
    `inset(${edges.t}px ${edges.r}px ${edges.b}px ${edges.l}px round ${radius}px)`;

  const previous = (indicator as HTMLElement & { __edges?: Edges }).__edges;
  const unchanged =
    previous &&
    Math.abs(previous.l - next.l) < 1 &&
    Math.abs(previous.r - next.r) < 1 &&
    Math.abs(previous.t - next.t) < 1 &&
    Math.abs(previous.b - next.b) < 1;

  if (!shouldAnimate && unchanged) return;

  const instant = !shouldAnimate || reducedMotion() || !previous;
  if (instant) {
    bumpGeneration(indicator);
    (indicator as HTMLElement & { __edges?: Edges }).__edges = { ...next };
    indicator.style.clipPath = clip(next);
    indicator.style.opacity = "1";
    return;
  }

  const state: Edges = { ...previous };
  (indicator as HTMLElement & { __edges?: Edges }).__edges = { ...next };
  const generation = bumpGeneration(indicator);
  const draw = () => {
    if (generations.get(indicator) !== generation) return;
    indicator.style.clipPath = clip(state);
  };

  const vertical = Math.abs(next.t - previous.t) > Math.abs(next.l - previous.l);
  const forward = vertical ? next.t > previous.t : next.l > previous.l;

  let lead: keyof Edges;
  let trail: keyof Edges;
  if (vertical) {
    lead = forward ? "b" : "t";
    trail = forward ? "t" : "b";
  } else {
    lead = forward ? "r" : "l";
    trail = forward ? "l" : "r";
  }

  const crossA: keyof Edges = vertical ? "l" : "t";
  const crossB: keyof Edges = vertical ? "r" : "b";

  const leadFrom = state[lead];
  const trailFrom = state[trail];
  const crossFromA = state[crossA];
  const crossFromB = state[crossB];
  const crossToA = next[crossA];
  const crossToB = next[crossB];

  animate(indicator, 360, easeOutCubic, (progress) => {
    state[lead] = leadFrom + (next[lead] - leadFrom) * progress;
    draw();
  });

  animate(indicator, 550, easeInOutCubic, (progress) => {
    state[trail] = trailFrom + (next[trail] - trailFrom) * progress;
    draw();
  });

  animate(indicator, 450, easeInOutCubic, (progress) => {
    state[crossA] = crossFromA + (crossToA - crossFromA) * progress;
    state[crossB] = crossFromB + (crossToB - crossFromB) * progress;
    draw();
  });
}

/**
 * Split a heading into word and character spans for the staggered rise.
 * The wrapper keeps the whole string in aria-label; every span is decorative.
 */
export function splitChars(text: string) {
  return text.split(" ").map((word, wordIndex) => ({
    word,
    wordIndex,
    chars: [...word],
  }));
}
