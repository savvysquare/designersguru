import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Loader2 } from "lucide-react";

export const inputClass = "w-full rounded-2xl border border-border bg-card px-4 py-3.5 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/10";

/** Shared pill style for header buttons so every control lines up at the same height. */
export const headerButton = "inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-border bg-card px-3.5 text-xs font-bold text-foreground transition-colors hover:border-primary";
export const headerButtonPrimary = "inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-primary px-4 text-xs font-bold text-primary-foreground transition-colors hover:bg-primary/90";

export function CardHeader({ eyebrow = "Guru Card", action, home = "/card" }: { eyebrow?: string; action?: ReactNode; home?: string }) {
  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/90 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-5 md:px-[60px]">
        <a href={home} className="flex min-w-0 items-center gap-2.5">
          <span className="whitespace-nowrap font-display text-[17px] font-extrabold tracking-tight text-foreground sm:text-lg">Guru<span className="text-primary"> Designers</span></span>
          <span className="hidden whitespace-nowrap rounded-full bg-secondary px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground sm:inline-flex">{eyebrow}</span>
        </a>
        {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
      </div>
    </header>
  );
}

export function StatusPill({ value }: { value: string }) {
  return <span className="inline-flex rounded-full border border-border bg-secondary px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-secondary-foreground">{value.replace(/_/g, " ")}</span>;
}

export function LoadingButton({ loading, children, className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean }) {
  return (
    <button {...props} disabled={loading || props.disabled} className={`inline-flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-bold text-primary-foreground transition-all hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50 ${className}`}>
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}

export function EmptyState({ icon, title, copy }: { icon: ReactNode; title: string; copy: string }) {
  return <div className="rounded-[24px] border border-dashed border-border bg-card px-6 py-14 text-center"><div className="mx-auto mb-4 w-fit text-primary">{icon}</div><h3 className="font-bold text-foreground">{title}</h3><p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">{copy}</p></div>;
}
