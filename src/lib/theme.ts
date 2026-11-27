import { useEffect, useState } from "react";

export type ThemeMode = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

const STORAGE_KEY = "aeropilot-theme";
const META_COLOR: Record<ResolvedTheme, string> = { light: "#eef4f6", dark: "#070d10" };

const osQuery =
  typeof window !== "undefined" ? window.matchMedia("(prefers-color-scheme: dark)") : null;

const subscribers = new Set<() => void>();

function notify() {
  subscribers.forEach((callback) => callback());
}

export function readMode(): ThemeMode {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === "light" || stored === "dark" || stored === "system") return stored;
  } catch {
    /* storage can be blocked; fall through to the OS preference */
  }
  return "system";
}

export function resolveMode(mode: ThemeMode): ResolvedTheme {
  if (mode === "system") return osQuery?.matches ? "dark" : "light";
  return mode;
}

/** Swap the theme attribute and keep the browser chrome in step. */
export function applyTheme(theme: ResolvedTheme) {
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", META_COLOR[theme]);
}

function setThemeInstant(theme: ResolvedTheme) {
  applyTheme(theme);
}

/**
 * Change the theme through a circular reveal that grows from the clicked control
 * to the furthest viewport corner. The outgoing theme is covered, never faded.
 */
export function setMode(mode: ThemeMode, origin?: HTMLElement | null) {
  try {
    localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    /* ignore */
  }
  notify();

  const next = resolveMode(mode);
  const root = document.documentElement;
  if (root.dataset.theme === next) return;

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const startViewTransition = (
    document as Document & {
      startViewTransition?: (callback: () => void) => { ready: Promise<void> };
    }
  ).startViewTransition;

  if (!startViewTransition || reduced) {
    setThemeInstant(next);
    return;
  }

  const rect = origin?.getBoundingClientRect();
  const cx = rect ? rect.left + rect.width / 2 : 40;
  const cy = rect ? rect.top + rect.height / 2 : window.innerHeight / 2;
  const radius = Math.hypot(
    Math.max(cx, window.innerWidth - cx),
    Math.max(cy, window.innerHeight - cy),
  );

  const transition = startViewTransition.call(document, () => applyTheme(next));

  transition.ready
    .then(() => {
      root.animate(
        {
          clipPath: [
            `circle(0px at ${cx}px ${cy}px)`,
            `circle(${radius}px at ${cx}px ${cy}px)`,
          ],
        },
        {
          duration: 460,
          easing: "cubic-bezier(.65,0,.35,1)",
          pseudoElement: "::view-transition-new(root)",
        },
      );
    })
    .catch(() => {
      /* a concurrent transition aborted; the attribute swap already happened */
    });
}

/** Follow the OS while the user's preference is "system". Attach once. */
osQuery?.addEventListener?.("change", () => {
  if (readMode() === "system") {
    applyTheme(resolveMode("system"));
    notify();
  }
});

/** Keep the stored mode applied on load (the inline head script already beat us to first paint). */
export function initTheme() {
  applyTheme(resolveMode(readMode()));
}

export function useTheme() {
  const [mode, setModeState] = useState<ThemeMode>(() => readMode());
  const [resolved, setResolved] = useState<ResolvedTheme>(() => resolveMode(readMode()));

  useEffect(() => {
    const sync = () => {
      const current = readMode();
      setModeState(current);
      setResolved(resolveMode(current));
    };
    subscribers.add(sync);
    sync();
    return () => {
      subscribers.delete(sync);
    };
  }, []);

  return { mode, resolved, setMode };
}
