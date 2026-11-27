import { Moon, Sun } from "lucide-react";
import { useTheme } from "../lib/theme";
import { cn } from "../lib/utils";

/**
 * Day ↔ night switch. The click origin becomes the centre of the circular
 * reveal, so the light appears to spill out of the button itself.
 */
export function ThemeToggle({ className }: { className?: string }) {
  const { resolved, setMode } = useTheme();
  const next = resolved === "dark" ? "light" : "dark";

  return (
    <button
      type="button"
      onClick={(event) => setMode(next, event.currentTarget)}
      aria-label={`Switch to ${next} theme`}
      title={`Switch to ${next} theme`}
      className={cn("icon-btn relative overflow-hidden", className)}
    >
      <Sun
        className={cn(
          "h-4 w-4 transition-all duration-500 ease-smooth",
          resolved === "light" ? "rotate-0 scale-100 opacity-100" : "-rotate-90 scale-50 opacity-0",
        )}
        strokeWidth={1.8}
      />
      <Moon
        className={cn(
          "absolute h-4 w-4 transition-all duration-500 ease-smooth",
          resolved === "dark" ? "rotate-0 scale-100 opacity-100" : "rotate-90 scale-50 opacity-0",
        )}
        strokeWidth={1.8}
      />
    </button>
  );
}
