import { useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Logo } from "@/components/site/Logo";
import { Menu, X } from "lucide-react";
import { CONTACT, PRODUCTS } from "@/lib/site";
import { CurrencySwitcher } from "@/components/LocaleControls";
import { Loader2 } from "lucide-react";

export const inputClass = "w-full rounded-2xl border border-border bg-card px-4 py-3.5 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/10";

/** Shared pill style for header buttons so every control lines up at the same height. */
export const headerButton = "inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-border bg-card px-3.5 text-xs font-bold text-foreground transition-colors hover:border-primary";
export const headerButtonPrimary = "inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-primary px-4 text-xs font-bold text-primary-foreground transition-colors hover:bg-primary/90";

export function CardHeader({ eyebrow = "Guru Card", action, home = "/card", showCurrency = false }: { eyebrow?: string; action?: ReactNode; home?: string; showCurrency?: boolean }) {
  const [open, setOpen] = useState(false);
  const path = typeof window !== "undefined" ? window.location.pathname : "/";
  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/90 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-5 md:px-[60px]">
        <div className="flex min-w-0 items-center gap-2.5">
          <a href="/" aria-label="Guru Designers home" className="min-w-0"><Logo markClassName="h-7 w-7 sm:h-8 sm:w-8" textClassName="text-[16px] sm:text-lg" /></a>
          <a href={home} className="hidden whitespace-nowrap rounded-full bg-secondary px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground transition-colors hover:text-foreground sm:inline-flex">{eyebrow}</a>
        </div>
        <nav aria-label="Guru products" className="hidden items-center gap-1 lg:flex">
          {PRODUCTS.map((p) => <a key={p.key} href={p.href} className={`rounded-full px-3 py-1.5 text-xs font-bold transition-colors ${p.match(path) ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground"}`}>{p.label}</a>)}
        </nav>
        <div className="flex shrink-0 items-center gap-2">
          {showCurrency && <CurrencySwitcher className="hidden sm:inline-flex" />}
          {action}
          <button onClick={() => setOpen((v) => !v)} aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-card lg:hidden">
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>
      {open && (
        <div className="border-t border-border bg-background/95 backdrop-blur-xl lg:hidden">
          <div className="mx-auto max-w-7xl space-y-1 px-5 py-4">
            {PRODUCTS.map((p) => (
              <a key={p.key} href={p.href} onClick={() => setOpen(false)} className={`flex items-center gap-3 rounded-2xl p-3 ${p.match(path) ? "bg-secondary" : "hover:bg-secondary/60"}`}>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-pastel-orange"><p.icon className="h-4 w-4 text-primary" /></span>
                <span className="min-w-0"><span className="block text-sm font-bold">{p.name}</span><span className="block truncate text-xs text-muted-foreground">{p.blurb}</span></span>
              </a>
            ))}
            <div className="flex flex-wrap items-center gap-2 pt-3">
              <a href="/brief" className="inline-flex h-9 items-center rounded-full bg-primary px-4 text-xs font-bold text-primary-foreground">Start a project</a>
              <a href={CONTACT.whatsapp} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center rounded-full border border-border bg-card px-4 text-xs font-bold">WhatsApp us</a>
              {showCurrency && <CurrencySwitcher className="ml-auto" />}
            </div>
          </div>
        </div>
      )}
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
