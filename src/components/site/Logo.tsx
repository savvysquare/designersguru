/**
 * Guru Designers logo — the "g" symbol (a pen-tool handle runs through the g: handle, anchor
 * and the orange "guru point") plus the lowercase "guru designers." wordmark with the orange dot.
 * Geometry is traced from the official brand sheet. Brand colours: ink #111111, orange #FF4A1C.
 *
 *   <Logo />                 symbol + wordmark (headers, footer)
 *   <LogoMark />             symbol alone (favicon-like places, avatars)
 *   tone="light"             white g for dark backgrounds (e.g. the Guru Card)
 */
export const BRAND_ORANGE = "#FF4A1C";
export const BRAND_INK = "#111111";

const VIEWBOX = "552 312 646 976";
const PEN = "M592 793L993 390";

function symbolBody(ink: string, paper: string) {
  return `<circle cx="908" cy="793" r="223" fill="none" stroke="${ink}" stroke-width="120"/>`
    + `<rect x="1072" y="509" width="121" height="492" fill="${ink}"/>`
    + `<path d="M1193 991A293 293 0 0 1 896 1284V1164A173 173 0 0 0 1072 991Z" fill="${ink}"/>`
    + `<rect x="754" y="1164" width="150" height="120" fill="${ink}"/>`
    + `<path d="${PEN}" stroke="${BRAND_ORANGE}" stroke-width="13" stroke-linecap="butt" fill="none"/>`
    + `<circle cx="592" cy="793" r="27" fill="${paper}" stroke="${BRAND_ORANGE}" stroke-width="13"/>`
    + `<rect x="724" y="608" width="52" height="52" fill="${paper}" stroke="${BRAND_ORANGE}" stroke-width="13"/>`
    + `<circle cx="993" cy="390" r="73" fill="${BRAND_ORANGE}"/>`;
}

/** The symbol as a standalone SVG string (printable pages, files). */
export const logoSymbolSvg = (tone: "dark" | "light" = "dark", paper = "#141414") =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${VIEWBOX}">${symbolBody(tone === "light" ? "#FFFFFF" : BRAND_INK, tone === "light" ? paper : "#FFFFFF")}</svg>`;
/** Kept for older call sites: light symbol for dark printable cards. */
export const LOGO_MARK_SVG = logoSymbolSvg("light");

/** `paper` = the background colour behind a light-tone mark (fills the handle ring and anchor square). */
export function LogoMark({ className = "h-8 w-auto", tone = "dark", title = "Guru Designers", paper = "#141414" }: { className?: string; tone?: "dark" | "light"; title?: string; paper?: string }) {
  return (
    <svg viewBox={VIEWBOX} className={`shrink-0 ${className}`} role="img" aria-label={title}
      dangerouslySetInnerHTML={{ __html: symbolBody(tone === "light" ? "#FFFFFF" : BRAND_INK, tone === "light" ? paper : "#FFFFFF") }} />
  );
}

/** "guru designers." — lowercase wordmark with the orange full stop. */
export function Wordmark({ className = "text-lg", tone = "dark" }: { className?: string; tone?: "dark" | "light" }) {
  return (
    <span className={`whitespace-nowrap font-[Inter,'Plus_Jakarta_Sans',sans-serif] font-semibold leading-none tracking-[-0.035em] ${tone === "light" ? "text-white" : "text-[#111111]"} ${className}`}>
      guru designers<span aria-hidden className="ml-[0.05em] inline-block h-[0.24em] w-[0.24em] rounded-full align-baseline" style={{ background: BRAND_ORANGE }} />
    </span>
  );
}

export function Logo({ markClassName = "h-8 w-auto", textClassName = "text-lg", className = "", tone = "dark" }: { markClassName?: string; textClassName?: string; className?: string; tone?: "dark" | "light" }) {
  return (
    <span className={`inline-flex min-w-0 items-center gap-[0.45em] ${className}`} aria-label="Guru Designers">
      <LogoMark className={markClassName} tone={tone} />
      <Wordmark className={textClassName} tone={tone} />
    </span>
  );
}
