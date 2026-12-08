import { useId } from "react";

/**
 * Guru Designers brand mark: the orange "GD" tile (same as the favicon), drawn as crisp SVG.
 * Use <Logo /> for mark + wordmark, <LogoMark /> for the tile alone.
 */
export function LogoMark({ className = "h-8 w-8", title = "Guru Designers" }: { className?: string; title?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 64 64" className={`shrink-0 ${className}`} role="img" aria-label={title}>
      <defs>
        <linearGradient id={`gd-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#EE7C2A" />
          <stop offset="1" stopColor="#FCB15A" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="20" fill={`url(#gd-${id})`} />
      <text x="32" y="40.5" textAnchor="middle" fontFamily="'Plus Jakarta Sans', Arial, sans-serif" fontWeight="800" fontSize="23" letterSpacing="-0.5" fill="#fff">GD</text>
    </svg>
  );
}

export function Logo({ markClassName = "h-8 w-8", textClassName = "text-lg", className = "" }: { markClassName?: string; textClassName?: string; className?: string }) {
  return (
    <span className={`inline-flex min-w-0 items-center gap-2 ${className}`}>
      <LogoMark className={markClassName} />
      <span className={`whitespace-nowrap font-display font-extrabold tracking-tight text-foreground ${textClassName}`}>Guru<span className="text-primary"> Designers</span></span>
    </span>
  );
}

/** Same mark as a string, for printable HTML pages opened in a new window. */
export const LOGO_MARK_SVG = `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="gdp" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#EE7C2A"/><stop offset="1" stop-color="#FCB15A"/></linearGradient></defs><rect x="2" y="2" width="60" height="60" rx="20" fill="url(#gdp)"/><text x="32" y="40.5" text-anchor="middle" font-family="'Plus Jakarta Sans', Arial, sans-serif" font-weight="800" font-size="23" letter-spacing="-0.5" fill="#fff">GD</text></svg>`;
