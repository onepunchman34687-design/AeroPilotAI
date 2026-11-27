import {
  useEffect,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, CheckCircle2, Info, Loader2, Search, X } from "lucide-react";
import { cn, statusMeta } from "../lib/utils";

/* --------------------------------- layout -------------------------------- */

export function Panel({
  children,
  className,
  as: Tag = "div",
}: {
  children: ReactNode;
  className?: string;
  as?: "div" | "section" | "article";
}) {
  return <Tag className={cn("panel", className)}>{children}</Tag>;
}

export function PageHeader({
  title,
  subtitle,
  actions,
  eyebrow,
}: {
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
  eyebrow?: string;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow ? (
          <p className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.028] px-2.5 py-1 text-[9.5px] font-semibold uppercase tracking-[0.18em] text-slate-400">
            <span className="h-1 w-1 rounded-full bg-signal-400" />
            {eyebrow}
          </p>
        ) : null}
        <h1 className="font-display text-[22px] font-semibold leading-[1.15] text-white sm:text-[26px]">
          {title}
        </h1>
        {subtitle ? (
          <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-slate-400">{subtitle}</p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function SectionTitle({
  title,
  subtitle,
  action,
  className,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-start justify-between gap-3", className)}>
      <div>
        <h2 className="font-display text-[13px] font-semibold tracking-tight text-white">{title}</h2>
        {subtitle ? <p className="mt-1 text-[11.5px] leading-snug text-slate-500">{subtitle}</p> : null}
      </div>
      {action}
    </div>
  );
}

/* --------------------------------- badges -------------------------------- */

export function Badge({
  children,
  tone = "neutral",
  className,
}: {
  children: ReactNode;
  tone?: "neutral" | "cyan" | "amber" | "rose" | "emerald" | "indigo" | "sky";
  className?: string;
}) {
  const tones: Record<string, string> = {
    neutral: "border-white/[0.09] bg-white/[0.035] text-slate-400",
    cyan: "border-signal-500/30 bg-signal-500/[0.08] text-signal-300",
    amber: "border-ember-500/25 bg-ember-500/[0.08] text-ember-300",
    rose: "border-flame-500/25 bg-flame-500/[0.08] text-flame-300",
    emerald: "border-jade-500/25 bg-jade-500/[0.08] text-jade-300",
    indigo: "border-ai-500/25 bg-ai-500/[0.1] text-ai-300",
    sky: "border-sky-500/25 bg-sky-500/[0.08] text-sky-300",
  };
  return <span className={cn("chip", tones[tone], className)}>{children}</span>;
}

export function StatusBadge({ status, dot = true }: { status: string; dot?: boolean }) {
  const meta = statusMeta(status);
  return (
    <span className={cn("chip", meta.className)}>
      {dot ? <span className={cn("h-1.5 w-1.5 rounded-full", meta.dot)} /> : null}
      {meta.label}
    </span>
  );
}

export function RoleBadge({ role }: { role: string }) {
  return role === "ADMIN" ? (
    <Badge tone="cyan">Admin</Badge>
  ) : (
    <Badge tone="indigo">Operations</Badge>
  );
}

/* -------------------------------- buttons -------------------------------- */

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "subtle";

const buttonVariants: Record<ButtonVariant, string> = {
  primary: "btn-accent",
  secondary:
    "border border-white/[0.11] bg-white/[0.035] text-slate-200 hover:border-white/[0.22] hover:bg-white/[0.06]",
  ghost: "text-slate-400 hover:bg-white/[0.05] hover:text-slate-100",
  danger:
    "border border-flame-500/25 bg-flame-500/[0.08] text-flame-300 hover:border-flame-500/45 hover:bg-flame-500/[0.14]",
  subtle: "border border-transparent bg-white/[0.055] text-slate-200 hover:bg-white/[0.09]",
};

export function Button({
  children,
  variant = "secondary",
  size = "md",
  loading,
  icon,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: "sm" | "md";
  loading?: boolean;
  icon?: ReactNode;
}) {
  return (
    <button
      {...props}
      disabled={props.disabled || loading}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-md font-medium transition duration-200 ease-smooth active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50 disabled:active:translate-y-0",
        size === "sm" ? "px-2.5 py-1.5 text-[11.5px]" : "px-3.5 py-2 text-[13px]",
        buttonVariants[variant],
        className,
      )}
    >
      {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : icon}
      {children}
    </button>
  );
}

export function IconButton({
  children,
  label,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      {...props}
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex h-8 w-8 items-center justify-center rounded-md border border-transparent text-slate-400 transition duration-200 hover:border-white/[0.09] hover:bg-white/[0.055] hover:text-slate-100",
        className,
      )}
    >
      {children}
    </button>
  );
}

/* --------------------------------- inputs -------------------------------- */

export function Field({
  label,
  hint,
  error,
  children,
  className,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("block", className)}>
      <span className="label mb-1.5 block">{label}</span>
      {children}
      {error ? (
        <span className="mt-1 block text-[11px] text-rose-300">{error}</span>
      ) : hint ? (
        <span className="mt-1 block text-[11px] text-slate-500">{hint}</span>
      ) : null}
    </label>
  );
}

export function TextInput({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cn("input", className)} />;
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={cn("input min-h-[80px] resize-y", className)} />;
}

export function Select({
  className,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { children: ReactNode }) {
  return (
    <select
      {...props}
      className={cn(
        "input appearance-none bg-[length:16px] bg-[right_0.6rem_center] bg-no-repeat pr-9",
        className,
      )}
      style={{
        backgroundImage:
          "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' fill='none' stroke='%2394a3b8' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m4 6 4 4 4-4'/%3E%3C/svg%3E\")",
      }}
    >
      {children}
    </select>
  );
}

export function SearchInput({
  value,
  onChange,
  placeholder = "Search…",
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <div className={cn("relative", className)}>
      <Search className="input-icon" />
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="input pl-9"
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear search"
          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      ) : null}
    </div>
  );
}

/* --------------------------------- modal --------------------------------- */

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  width = "max-w-lg",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  width?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end justify-center p-0 sm:items-center sm:p-6">
      <div
        className="absolute inset-0 bg-ink-950/80 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn(
          "relative z-10 flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-2xl border border-white/10 bg-ink-900 shadow-2xl animate-fade-up sm:rounded-2xl",
          width,
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-white/[0.07] px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-white">{title}</h2>
            {description ? <p className="mt-1 text-xs text-slate-400">{description}</p> : null}
          </div>
          <IconButton label="Close" onClick={onClose}>
            <X className="h-4 w-4" />
          </IconButton>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer ? (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-white/[0.07] bg-ink-950/40 px-5 py-3">
            {footer}
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}

export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[80] flex justify-end">
      <div className="absolute inset-0 bg-ink-950/75 backdrop-blur-sm" onClick={onClose} aria-hidden />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-white/10 bg-ink-900 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-white/[0.07] px-5 py-4">
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold text-white">{title}</h2>
            {subtitle ? <div className="mt-1 text-xs text-slate-400">{subtitle}</div> : null}
          </div>
          <IconButton label="Close" onClick={onClose}>
            <X className="h-4 w-4" />
          </IconButton>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer ? (
          <div className="border-t border-white/[0.07] bg-ink-950/40 px-5 py-3">{footer}</div>
        ) : null}
      </aside>
    </div>,
    document.body,
  );
}

/* ------------------------------- feedback -------------------------------- */

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn("h-4 w-4 animate-spin text-cyanx-300", className)} />;
}

export function LoadingBlock({ label = "Loading operations data…" }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] py-16 text-sm text-slate-400">
      <Spinner />
      {label}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  icon,
  action,
}: {
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-white/10 bg-white/[0.01] px-6 py-12 text-center">
      {icon ? <div className="mb-1 text-slate-500">{icon}</div> : null}
      <p className="text-sm font-medium text-slate-200">{title}</p>
      {description ? <p className="max-w-sm text-xs text-slate-500">{description}</p> : null}
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  );
}

export function InlineAlert({
  tone = "info",
  children,
  className,
}: {
  tone?: "info" | "error" | "success" | "warning";
  children: ReactNode;
  className?: string;
}) {
  const styles = {
    info: "border-white/10 bg-white/[0.03] text-slate-300",
    error: "border-rose-400/25 bg-rose-500/[0.08] text-rose-200",
    success: "border-emerald-400/25 bg-emerald-500/[0.08] text-emerald-200",
    warning: "border-amber-400/25 bg-amber-500/[0.08] text-amber-200",
  }[tone];
  const Icon = tone === "error" ? AlertTriangle : tone === "success" ? CheckCircle2 : Info;
  return (
    <div className={cn("flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-xs", styles, className)}>
      <Icon className="mt-[1px] h-3.5 w-3.5 shrink-0" />
      <div className="leading-relaxed">{children}</div>
    </div>
  );
}

export function ProgressBar({
  value,
  tone = "cyan",
  className,
}: {
  value: number;
  tone?: "cyan" | "amber" | "emerald" | "rose";
  className?: string;
}) {
  const colors = {
    cyan: "bg-cyanx-500",
    amber: "bg-amber-400",
    emerald: "bg-emerald-400",
    rose: "bg-rose-400",
  }[tone];
  return (
    <div className={cn("h-1 w-full overflow-hidden rounded-full bg-white/[0.07]", className)}>
      <div
        className={cn("h-full rounded-full transition-all duration-500", colors)}
        style={{ width: `${Math.min(Math.max(value, 0), 100)}%` }}
      />
    </div>
  );
}

/* --------------------------------- toasts -------------------------------- */

interface ToastItem {
  id: number;
  message: string;
  tone: "success" | "error" | "info";
}

export function toast(message: string, tone: "success" | "error" | "info" = "success") {
  window.dispatchEvent(new CustomEvent("aeropilot:toast", { detail: { message, tone } }));
}

export function Toaster() {
  const [items, setItems] = useState<ToastItem[]>([]);

  useEffect(() => {
    let counter = 0;
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<{ message: string; tone: ToastItem["tone"] }>).detail;
      counter += 1;
      const id = Date.now() + counter;
      setItems((current) => [...current.slice(-2), { id, message: detail.message, tone: detail.tone }]);
      window.setTimeout(() => {
        setItems((current) => current.filter((item) => item.id !== id));
      }, 4200);
    };
    window.addEventListener("aeropilot:toast", handler);
    return () => window.removeEventListener("aeropilot:toast", handler);
  }, []);

  return (
    <div className="pointer-events-none fixed bottom-24 right-4 z-[120] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2">
      {items.map((item) => (
        <div
          key={item.id}
          className={cn(
            "pointer-events-auto flex items-start gap-2.5 rounded-xl border px-4 py-3 text-xs shadow-xl backdrop-blur animate-fade-up",
            item.tone === "success"
              ? "border-emerald-400/25 bg-emerald-950/80 text-emerald-100"
              : item.tone === "error"
                ? "border-rose-400/30 bg-rose-950/80 text-rose-100"
                : "border-white/10 bg-ink-800/90 text-slate-200",
          )}
        >
          {item.tone === "success" ? (
            <CheckCircle2 className="mt-px h-4 w-4 shrink-0" />
          ) : item.tone === "error" ? (
            <AlertTriangle className="mt-px h-4 w-4 shrink-0" />
          ) : (
            <Info className="mt-px h-4 w-4 shrink-0" />
          )}
          <span className="leading-relaxed">{item.message}</span>
        </div>
      ))}
    </div>
  );
}

/* --------------------------------- misc ---------------------------------- */

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  className,
}: {
  options: Array<{ value: T; label: string; count?: number }>;
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
          <div
        className={cn(
          "flex flex-wrap items-center gap-1 rounded-lg border border-white/[0.06] bg-night-900/70 p-1",
          className,
        )}
      >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          className={cn(
            "rounded-[7px] px-2.5 py-1.5 text-[11.5px] font-medium transition duration-200",
            value === option.value
              ? "bg-white/[0.08] text-white shadow-[0_1px_0_rgba(255,255,255,0.06)_inset]"
              : "text-slate-400 hover:bg-white/[0.04] hover:text-slate-200",
          )}
        >
          {option.label}
          {typeof option.count === "number" ? (
            <span
              className={cn(
                "ml-1.5 rounded px-1 py-px text-[10px]",
                value === option.value ? "bg-signal-500/15 text-signal-300" : "bg-white/[0.05] text-slate-500",
              )}
            >
              {option.count}
            </span>
          ) : null}
        </button>
      ))}
    </div>
  );
}

export function KeyValue({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-white/[0.05] py-2.5 last:border-0">
      <span className="text-xs text-slate-500">{label}</span>
      <span className="text-right text-xs font-medium text-slate-200">{value}</span>
    </div>
  );
}
