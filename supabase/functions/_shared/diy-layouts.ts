/**
 * Guru DIY layout system — professionally built layouts the AI fills in (it never draws freehand).
 * Distilled from ~120 reference designs supplied by Guru Designers + design books (Combining Typefaces,
 * accessibility playbooks, Tubik, Designing Design Systems). Rules baked in:
 *  • max 2 type families per design, display + neutral text face, matched x-height
 *  • WCAG contrast: 4.5:1 body, 3:1 large text — text colour auto-corrects
 *  • 60/30/10 colour: background / surface / accent
 *  • one focal point, max 3 hierarchy levels, 8-pt spacing, everything on a margin grid
 *  • text is measured and fitted — it can never overflow or collide
 * Pure TS, no remote imports (measurement is injected), so it can be tested locally.
 */

export type Contact = { kind: "phone" | "whatsapp" | "web" | "email" | "handle" | "pin"; text: string };
export type Copy = {
  brand: string; kicker?: string; headline: string; subline?: string; bullets?: string[]; cta?: string;
  contacts?: Contact[]; date?: string; time?: string; venue?: string; name?: string; role?: string; number?: string; tag?: string; badge?: string;
};
export type Palette = { bg: string; surface: string; ink: string; accent: string; accent2?: string };
export type PairId = string;
export type Treatment = "full" | "graded" | "duotone" | "mono" | "framed";
export type Ctx = { W: number; H: number; P: Palette; pair: PairId; copy: Copy; art?: string | null; logo?: string | null; logoAspect?: number; photo?: string | null;
  /** Photo editing before compositing */
  treatment?: Treatment; focus?: { x: number; y: number }; artAspect?: number; cutout?: string | null;
  /** Scannable QR for the brand's web address: module count + path in module units */
  qr?: { n: number; d: string } | null;
  /** Mirror the picture (set when the subject faces/stands on the wrong side and the picture has no text) */
  mirror?: boolean;
  /** Where the layout wants the subject's focal point inside the picture box (set from the layout) */
  want?: { x: number; y: number } };

// ---------- font pairs (display + text), all embedded at render time ----------
export type PairDef = { d: { f: string; w: number }; b: { f: string; w: number; bw: number }; upper: boolean; track: number; lh: number; note: string };
export const PAIRS: Record<string, PairDef> = {
  jakarta: { d: { f: "Plus Jakarta Sans", w: 800 }, b: { f: "Plus Jakarta Sans", w: 400, bw: 600 }, upper: false, track: -0.035, lh: 1.02, note: "modern, friendly, fintech/app/business" },
  inter: { d: { f: "Inter", w: 800 }, b: { f: "Inter", w: 400, bw: 600 }, upper: false, track: -0.04, lh: 1.0, note: "clean, neutral, tech/corporate/editorial info" },
  poppins: { d: { f: "Poppins", w: 800 }, b: { f: "Poppins", w: 400, bw: 600 }, upper: false, track: -0.03, lh: 1.05, note: "round, warm, youthful, food/lifestyle" },
  anton: { d: { f: "Anton", w: 400 }, b: { f: "Montserrat", w: 400, bw: 600 }, upper: true, track: 0, lh: 0.98, note: "loud condensed, campaigns, countdowns, sports, topics" },
  bebas: { d: { f: "Bebas Neue", w: 400 }, b: { f: "Inter", w: 400, bw: 600 }, upper: true, track: 0.01, lh: 0.92, note: "tall condensed, events, posters" },
  playfair: { d: { f: "Playfair Display", w: 900 }, b: { f: "Inter", w: 400, bw: 600 }, upper: false, track: -0.02, lh: 1.02, note: "editorial luxury, magazine, beauty, real estate" },
  dmserif: { d: { f: "DM Serif Display", w: 400 }, b: { f: "Montserrat", w: 400, bw: 600 }, upper: false, track: -0.01, lh: 1.04, note: "elegant serif, weddings, invitations, premium" },
  fraunces: { d: { f: "Fraunces", w: 700 }, b: { f: "Plus Jakarta Sans", w: 400, bw: 600 }, upper: false, track: -0.025, lh: 1.04, note: "warm crafted serif, food, culture, wellness" },
  grotesk: { d: { f: "Space Grotesk", w: 700 }, b: { f: "Inter", w: 400, bw: 600 }, upper: false, track: -0.035, lh: 1.02, note: "techy grotesk, startups, education" },
};

// ---------- measurement (injected; falls back to an average-width estimate) ----------
type Measurer = (text: string, family: string, weight: number, size: number) => number;
let measurer: Measurer = (t, f, _w, s) => t.length * s * (/Anton|Bebas/.test(f) ? 0.43 : /Serif|Playfair|Fraunces/.test(f) ? 0.52 : 0.56);
export const setMeasurer = (m: Measurer) => { measurer = m; };
export const fontsUsed = (pair: PairId) => [PAIRS[pair].d.f, PAIRS[pair].b.f];

// ---------- colour + accessibility ----------
const hex = (h: string) => { const m = /^#?([0-9a-f]{6})$/i.exec(h || ""); const n = parseInt(m ? m[1] : "111111", 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const toHex = (r: number[]) => "#" + r.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
export const mix = (a: string, b: string, t: number) => { const x = hex(a), y = hex(b); return toHex(x.map((v, i) => v + (y[i] - v) * t)); };
const lum = (h: string) => { const c = hex(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
export const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
/** Preferred colour if readable on bg, else white or near-black — whichever reads best. */
/** Brand colour for HUGE display type (≥ ~70px): keeps the exact brand hue when it is legible at that size (≥1.9:1, as the brand's own work does), otherwise deepens it just enough. */
export const brandDisplay = (bg: string, c: string) => { if (contrast(bg, c) >= 1.9) return c; const to = isDark(bg) ? "#ffffff" : "#000000"; for (let t = 0.1; t <= 0.6; t += 0.1) { const x = mix(c, to, t); if (contrast(bg, x) >= 1.9) return x; } return readable(bg, c, true); };
export const readable = (bg: string, pref: string, large = false) => contrast(bg, pref) >= (large ? 3 : 4.5) ? pref : contrast(bg, "#ffffff") >= contrast(bg, "#111111") ? "#ffffff" : "#111111";
const isDark = (c: string) => lum(c) < 0.3;
const validHex = (c: unknown, fb: string) => (typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c) ? c : fb);
export function normPalette(p: Partial<Palette> | undefined): Palette {
  const bg = validHex(p?.bg, "#F4F1EA"), accent = validHex(p?.accent, "#FF4A1C");
  return { bg, surface: validHex(p?.surface, isDark(bg) ? mix(bg, "#ffffff", 0.08) : "#ffffff"), ink: validHex(p?.ink, isDark(bg) ? "#ffffff" : "#111111"), accent, accent2: validHex(p?.accent2, mix(accent, "#000000", 0.25)) };
}

// ---------- svg helpers ----------
export const esc = (s: string) => (s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const n = (v: number) => Math.round(v * 10) / 10;
const ICONS: Record<string, string> = {
  phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>',
  web: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>',
  date: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  time: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  email: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 5L2 7"/>',
  handle: '<rect x="2" y="2" width="20" height="20" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="0.6"/>',
  arrow: '<path d="M5 12h14M12 5l7 7-7 7"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
};
ICONS.whatsapp = ICONS.phone;
const icon = (k: string, x: number, y: number, s: number, c: string) => `<g transform="translate(${n(x)} ${n(y)}) scale(${n(s / 24 * 100) / 100})" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[k] || ICONS.arrow}</g>`;

type Tok = { w: string; a: boolean };
const tokens = (t: string): Tok[] => {
  const out: Tok[] = []; let acc = false;
  for (const raw of (t || "").split(/\s+/).filter(Boolean)) {
    let w = "", a = false;
    for (const ch of raw) { if (ch === "*") { acc = !acc; continue; } w += ch; if (acc && /[\p{L}\p{N}]/u.test(ch)) a = true; }
    if (w) out.push({ w, a: a || acc });
  }
  return out;
};
const width = (t: string, fam: string, wt: number, size: number, track: number) => measurer(t, fam, wt, size) + track * size * Math.max(0, t.length - 1);

type TextOpts = { x: number; y: number; w: number; size: number; min?: number; lines?: number; role?: "d" | "b" | "bb"; color: string; accent?: string; anchor?: "start" | "middle" | "end"; lh?: number; upper?: boolean; track?: number; italic?: boolean; family?: string; weight?: number };
/** Fits text into width/lines by wrapping and shrinking. Returns svg + the height it used (top-aligned at y). */
export function text(ctx: Ctx, t: string, o: TextOpts) {
  const pair = PAIRS[ctx.pair];
  const role = o.role || "b";
  const fam = o.family || (role === "d" ? pair.d.f : pair.b.f);
  const wt = o.weight || (role === "d" ? pair.d.w : role === "bb" ? pair.b.bw : pair.b.w);
  const upper = o.upper ?? (role === "d" ? pair.upper : false);
  const track = o.track ?? (role === "d" ? pair.track : 0);
  const lh = o.lh ?? (role === "d" ? pair.lh : 1.3);
  const toks = tokens(upper ? (t || "").toUpperCase() : t || "");
  if (!toks.length) return { svg: "", h: 0, size: 0 };
  const maxLines = o.lines || 3;
  let size = o.size, lines: Tok[][] = [];
  for (;;) {
    lines = []; let cur: Tok[] = [];
    for (const tk of toks) {
      const trial = [...cur, tk].map((x) => x.w).join(" ");
      if (cur.length && width(trial, fam, wt, size, track) > o.w) { lines.push(cur); cur = [tk]; } else cur.push(tk);
    }
    if (cur.length) lines.push(cur);
    const widest = Math.max(...lines.map((l) => width(l.map((x) => x.w).join(" "), fam, wt, size, track)));
    if ((lines.length <= maxLines && widest <= o.w) || size <= (o.min || o.size * 0.45)) break;
    size = Math.max(o.min || o.size * 0.45, size * 0.93);
  }
  if (lines.length > maxLines) { lines = lines.slice(0, maxLines); }
  const anchor = o.anchor || "start";
  const first = o.y + size * 0.8;
  const svg = lines.map((l, i) => {
    const spans = l.map((tk, j) => `<tspan${tk.a && o.accent ? ` fill="${o.accent}"` : ""}>${esc(tk.w)}${j < l.length - 1 ? " " : ""}</tspan>`).join("");
    return `<text x="${n(o.x)}" y="${n(first + i * size * lh)}" font-family="'${fam}', sans-serif" font-weight="${wt}" font-size="${n(size)}" letter-spacing="${n(track * size)}" fill="${o.color}" text-anchor="${anchor}"${o.italic ? ' font-style="italic"' : ""} xml:space="preserve">${spans}</text>`;
  }).join("");
  return { svg, h: size * (0.8 + (lines.length - 1) * lh) + size * 0.25, size, lines: lines.length, widest: Math.max(...lines.map((l) => width(l.map((x) => x.w).join(" "), fam, wt, size, track))) };
}

const pill = (ctx: Ctx, label: string, x: number, y: number, h: number, bg: string, fg: string, opt: { anchor?: "start" | "middle" | "end"; arrow?: boolean; stroke?: string; r?: number } = {}) => {
  const fs = h * 0.4, f = PAIRS[ctx.pair].b;
  const tw = width(label, f.f, f.bw, fs, 0), aw = opt.arrow ? fs * 1.6 : 0, w = tw + h * 0.9 + aw;
  const x0 = opt.anchor === "middle" ? x - w / 2 : opt.anchor === "end" ? x - w : x;
  return { w, svg: `<rect x="${n(x0)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${n(opt.r ?? h / 2)}" fill="${bg}"${opt.stroke ? ` stroke="${opt.stroke}" stroke-width="2"` : ""}/>`
    + `<text x="${n(x0 + h * 0.45)}" y="${n(y + h * 0.64)}" font-family="'${f.f}', sans-serif" font-weight="${f.bw}" font-size="${n(fs)}" fill="${fg}">${esc(label)}</text>`
    + (opt.arrow ? icon("arrow", x0 + h * 0.45 + tw + fs * 0.5, y + h / 2 - fs * 0.5, fs, fg) : "") };
};

function logo(ctx: Ctx, x: number, y: number, h: number, align: "start" | "middle" | "end", onBg: string) {
  const boxW = ctx.logo ? h * Math.max(0.6, Math.min(4.2, ctx.logoAspect || 3)) : h * 3.6, x0 = align === "middle" ? x - boxW / 2 : align === "end" ? x - boxW : x;
  if (ctx.logo) {
    const pa = align === "middle" ? "xMidYMid" : align === "end" ? "xMaxYMid" : "xMinYMid";
    // On dark backgrounds the logo sits on a small white plate so dark logos stay visible (contrast rule).
    const plate = isDark(onBg) ? `<rect x="${n(x0 - h * 0.25)}" y="${n(y - h * 0.25)}" width="${n(boxW + h * 0.5)}" height="${n(h * 1.5)}" rx="${n(h * 0.35)}" fill="#ffffff"/>` : "";
    return plate + `<image href="${ctx.logo}" x="${n(x0)}" y="${n(y)}" width="${n(boxW)}" height="${n(h)}" preserveAspectRatio="${pa} meet"/>`;
  }
  return text(ctx, ctx.copy.brand, { x: align === "middle" ? x : align === "end" ? x : x, y: y + h * 0.05, w: boxW * 1.4, size: h * 0.62, lines: 1, role: "d", upper: false, track: -0.02, color: readable(onBg, ctx.P.ink, true), anchor: align }).svg;
}

function contactsRow(ctx: Ctx, x: number, y: number, w: number, size: number, color: string, iconColor: string, align: "start" | "middle" = "start", max = 3) {
  const items = (ctx.copy.contacts || []).slice(0, max);
  if (!items.length) return "";
  const f = PAIRS[ctx.pair].b, gap = size * 1.6;
  const widths = items.map((c) => size * 1.5 + width(c.text, f.f, f.bw, size, 0));
  let total = widths.reduce((a, b) => a + b, 0) + gap * (items.length - 1);
  let s = size;
  if (total > w) { s = size * w / total; total = w; }
  let cx = align === "middle" ? x - total / 2 : x;
  return items.map((c, i) => {
    const out = icon(c.kind, cx, y - s * 0.85, s * 1.05, iconColor) + `<text x="${n(cx + s * 1.45)}" y="${n(y)}" font-family="'${f.f}', sans-serif" font-weight="${f.bw}" font-size="${n(s)}" fill="${color}">${esc(c.text)}</text>`;
    cx += (widths[i] * s) / size + gap;
    return out;
  }).join("");
}

/** Round sticker badge (offers, prices, "NEW") — slightly rotated, double ring, like premium Nigerian ad work. */
function sticker(ctx: Ctx, cx: number, cy: number, r: number) {
  const t = (ctx.copy.badge || "").trim();
  if (!t || t.length > 16 || t.split(/\s+/).length > 3) return "";
  const { P } = ctx, bg = P.accent, fg = readable(bg, "#ffffff", true);
  // Flat, upright and legible: bold text at a readable size, a thin solid inner ring well clear of the words.
  const body = text(ctx, t, { x: 0, y: 0, w: r * 1.3, size: r * 0.36, min: r * 0.26, lines: 2, role: "bb", upper: true, track: 0.02, color: fg, anchor: "middle", lh: 1.0 });
  return `<g transform="translate(${n(cx)} ${n(cy)}) rotate(-6)" filter="url(#soft)"><circle r="${n(r)}" fill="${bg}"/><circle r="${n(r * 0.9)}" fill="none" stroke="${fg}" stroke-width="${n(Math.max(1.5, r * 0.018))}" opacity="0.5"/><g transform="translate(0 ${n(-(body.h || 0) / 2)})">${body.svg}</g></g>`;
}
/** Seeded generative art (after Anthropic's algorithmic-art skill): free, unique-per-design pattern in the palette, never random clutter. */
function rng(seed: number) { let t = seed >>> 0; return () => { t += 0x6d2b79f5; let r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; }; }
const seedOf = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
export function genArt(ctx: Ctx, area: { x: number; y: number; w: number; h: number }, kind?: "flow" | "rings" | "dots") {
  const r = rng(seedOf(ctx.copy.headline + ctx.P.bg));
  const k = kind || (["flow", "rings", "dots"] as const)[Math.floor(r() * 3)];
  const c1 = ctx.P.accent, c2 = mix(ctx.P.bg, ctx.P.ink, 0.12);
  let out = "";
  if (k === "flow") {
    for (let i = 0; i < 22; i++) {
      let x = area.x, y = area.y + area.h * (i / 22), d = `M${n(x)} ${n(y)}`;
      const amp = area.h * (0.03 + r() * 0.05), ph = r() * 6.28, f = 1.5 + r() * 1.5;
      for (let j = 1; j <= 24; j++) { x = area.x + area.w * j / 24; d += ` L${n(x)} ${n(y + Math.sin(ph + j / 24 * f * 6.28) * amp)}`; }
      out += `<path d="${d}" fill="none" stroke="${i % 6 === 0 ? c1 : c2}" stroke-width="${i % 6 === 0 ? 3 : 1.5}" opacity="${i % 6 === 0 ? 0.9 : 0.7}"/>`;
    }
  } else if (k === "rings") {
    const cx = area.x + area.w * (0.55 + r() * 0.3), cy = area.y + area.h * (0.4 + r() * 0.3);
    for (let i = 1; i <= 14; i++) out += `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(i * Math.max(area.w, area.h) * 0.045)}" fill="none" stroke="${i === 5 ? c1 : c2}" stroke-width="${i === 5 ? 4 : 1.5}"/>`;
  } else {
    const step = Math.max(area.w, area.h) / 26;
    for (let yy = area.y + step / 2; yy < area.y + area.h; yy += step) for (let xx = area.x + step / 2; xx < area.x + area.w; xx += step) {
      const v = (Math.sin(xx * 0.004 + r() * 0.2) + Math.cos(yy * 0.005)) / 2;
      out += `<circle cx="${n(xx)}" cy="${n(yy)}" r="${n(step * (0.08 + 0.18 * (v + 1) / 2))}" fill="${c2}"/>`;
    }
    const hx = area.x + area.w * (0.6 + r() * 0.3), hy = area.y + area.h * (0.2 + r() * 0.6);
    out += `<circle cx="${n(hx)}" cy="${n(hy)}" r="${n(step * 0.9)}" fill="${c1}"/>`;
  }
  return `<g clip-path="none">${out}</g>`;
}
// ---------- picture editing: smart focal crop, colour grading, cut-outs ----------
let CUR: Ctx | null = null;
let clipN = 0;
/** Places a picture like a retoucher would: cover-crop around the subject's focal point, graded to the palette; cut-outs sit on the floor with a soft shadow. */
const art = (href: string | null | undefined, x: number, y: number, w: number, h: number, clip?: string) => {
  if (!href) return "";
  const c = CUR, id = `ck${++clipN}`;
  const filter = c?.treatment && c.treatment !== "full" && c.treatment !== "framed" ? ` filter="url(#tr-${c.treatment})"` : "";
  if (c?.cutout && href === c.cutout) {
    // Transparent cut-out: keep whole subject, anchor to the bottom, add a grounded shadow.
    return `<g${clip ? ` clip-path="url(#${clip})"` : ""}><image href="${href}" x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" preserveAspectRatio="xMidYMax meet" filter="url(#cutshadow)"/></g>`;
  }
  const main = href === c?.art || href === c?.photo;
  const a = (main && c?.artAspect) || 0;
  const fin = main && c?.treatment !== "mono" ? ` filter="url(#tr-${c?.treatment && c.treatment !== "full" && c.treatment !== "framed" ? c.treatment : "finish"})"` : filter;
  let img: string;
  if (a) {
    // Retoucher's crop: put the subject's focal point exactly where this layout needs it (never under the words).
    const f0 = c?.focus || { x: 0.5, y: 0.4 };
    const fx = Math.min(1, Math.max(0, c?.mirror ? 1 - f0.x : f0.x)), fy = Math.min(1, Math.max(0, f0.y));
    const wx = c?.want?.x ?? 0.5, wy = c?.want?.y ?? 0.45;
    let iw: number, ih: number;
    // Slight over-scale (≤12%) gives the crop room to move the subject into place without empty edges.
    const room = Math.abs(fx - wx) > 0.12 || Math.abs(fy - wy) > 0.12 ? 1.12 : 1.0;
    if (a > w / h) { ih = h * room; iw = ih * a; } else { iw = w * room; ih = iw / a; }
    const ix = Math.min(x, Math.max(x + w - iw, x + w * wx - fx * iw)), iy = Math.min(y, Math.max(y + h - ih, y + h * wy - fy * ih));
    const flip = c?.mirror ? ` transform="matrix(-1 0 0 1 ${n(2 * ix + iw)} 0)"` : "";
    img = `<clipPath id="${id}"><rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}"/></clipPath><g clip-path="url(#${id})"><g${fin}><image href="${href}" x="${n(ix)}" y="${n(iy)}" width="${n(iw)}" height="${n(ih)}" preserveAspectRatio="none"${flip}/></g>`
      + (main ? `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="url(#vignette)"/>` : "") + `</g>`;
  } else img = `<image href="${href}" x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" preserveAspectRatio="xMidYMid slice"${main ? fin : filter}/>`;
  if (c?.treatment === "framed" && !clip) {
    const r = Math.min(w, h) * 0.04, pad = Math.min(w, h) * 0.06;
    img = `<clipPath id="${id}f"><rect x="${n(x + pad)}" y="${n(y + pad)}" width="${n(w - 2 * pad)}" height="${n(h - 2 * pad)}" rx="${n(r)}"/></clipPath><g filter="url(#soft)"><g clip-path="url(#${id}f)">${img}</g></g>`;
  }
  return clip ? `<g clip-path="url(#${clip})">${img}</g>` : img;
};
/** Render a layout with picture editing applied. Always use this instead of layout.render directly. */
export function renderLayout(layout: { id?: string; render: (ctx: Ctx) => string }, ctx: Ctx) { CUR = { ...ctx, want: ctx.want || (layout.id ? WANT[layout.id] : undefined) }; ctx = CUR; try { return layout.render(ctx); } finally { CUR = null; } }
const grad = (id: string, c: string, dir: "lr" | "rl" | "tb" | "bt", stops: [number, number][]) => {
  const [x1, y1, x2, y2] = { lr: [0, 0, 1, 0], rl: [1, 0, 0, 0], tb: [0, 0, 0, 1], bt: [0, 1, 0, 0] }[dir];
  return `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops.map(([o, a]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join("")}</linearGradient>`;
};
const FILTERS = `<filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter><filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="12" stdDeviation="18" flood-color="#000" flood-opacity="0.22"/></filter>`;
function treatmentDefs(P: Palette) {
  const dk = hex(mix(P.accent2 || P.ink, "#000000", 0.45)).map((v) => n(v / 255)), lt = hex(mix(P.bg, "#ffffff", 0.35)).map((v) => n(v / 255)), ac = hex(P.accent).map((v) => n(v / 255));
  return `<filter id="tr-duotone" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0.3 0.59 0.11 0 0 0.3 0.59 0.11 0 0 0.3 0.59 0.11 0 0 0 0 0 1 0"/><feComponentTransfer><feFuncR type="table" tableValues="${dk[0]} ${ac[0]} ${lt[0]}"/><feFuncG type="table" tableValues="${dk[1]} ${ac[1]} ${lt[1]}"/><feFuncB type="table" tableValues="${dk[2]} ${ac[2]} ${lt[2]}"/></feComponentTransfer></filter>`
    // Graded: gentle filmic S-curve, lifted blacks, a whisper of the brand hue in the shadows/midtones, crisp detail.
    + `<filter id="tr-graded" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values="0.92" result="s"/><feFlood flood-color="${P.accent}" flood-opacity="0.12"/><feComposite in2="s" operator="in"/><feBlend in2="s" mode="soft-light" result="t"/><feComponentTransfer in="t" result="c"><feFuncR type="table" tableValues="0.03 0.2 0.5 0.8 0.98"/><feFuncG type="table" tableValues="0.03 0.2 0.5 0.8 0.98"/><feFuncB type="table" tableValues="0.04 0.21 0.5 0.79 0.96"/></feComponentTransfer><feConvolveMatrix in="c" order="3" kernelMatrix="0 -0.25 0 -0.25 2 -0.25 0 -0.25 0" preserveAlpha="true"/></filter>`
    // Finish (natural photos): clean S-curve + light sharpening only — never a visible "filter".
    + `<filter id="tr-finish" color-interpolation-filters="sRGB"><feComponentTransfer result="c"><feFuncR type="table" tableValues="0.02 0.21 0.5 0.79 0.98"/><feFuncG type="table" tableValues="0.02 0.21 0.5 0.79 0.98"/><feFuncB type="table" tableValues="0.02 0.21 0.5 0.79 0.98"/></feComponentTransfer><feConvolveMatrix in="c" order="3" kernelMatrix="0 -0.2 0 -0.2 1.8 -0.2 0 -0.2 0" preserveAlpha="true"/></filter>`
    + `<radialGradient id="vignette" cx="0.5" cy="0.45" r="0.75"><stop offset="0.6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.18"/></radialGradient>`
    + `<filter id="tr-mono" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncR type="linear" slope="1.15" intercept="-0.06"/><feFuncG type="linear" slope="1.15" intercept="-0.06"/><feFuncB type="linear" slope="1.15" intercept="-0.06"/></feComponentTransfer></filter>`
    + `<filter id="cutshadow" x="-20%" y="-10%" width="140%" height="130%"><feDropShadow dx="0" dy="18" stdDeviation="22" flood-color="#000" flood-opacity="0.28"/></filter>`;
}
function base(ctx: Ctx, extraDefs = "") {
  const { W, H, P } = ctx;
  const glow = mix(P.bg, "#ffffff", isDark(P.bg) ? 0.12 : 0.35);
  return {
    defs: `<defs>${FILTERS}${treatmentDefs(P)}<radialGradient id="glow" cx="0.5" cy="0.3" r="0.75"><stop offset="0" stop-color="${glow}"/><stop offset="1" stop-color="${P.bg}"/></radialGradient>${extraDefs}</defs>`,
    bg: `<rect width="${W}" height="${H}" fill="url(#glow)"/>`,
    grain: `<rect width="${W}" height="${H}" filter="url(#grain)" opacity="0.06"/>`,
  };
}
const wrap = (ctx: Ctx, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${ctx.W}" height="${ctx.H}" viewBox="0 0 ${ctx.W} ${ctx.H}">${body}</svg>`;

// ---------- layouts ----------
type Layout = { id: string; name: string; formats: string[]; uses: string; art: (bg: string) => string | null; render: (ctx: Ctx) => string; want?: { x: number; y: number } };
/** Where each layout needs the subject (focal point) to land inside its picture box — keeps faces clear of the text. */
export const WANT: Record<string, { x: number; y: number }> = {
  hero_left: { x: 0.72, y: 0.4 }, hero_center: { x: 0.5, y: 0.66 }, campaign: { x: 0.74, y: 0.36 }, countdown: { x: 0.5, y: 0.72 }, webinar: { x: 0.5, y: 0.42 },
  event_card: { x: 0.5, y: 0.56 }, magazine: { x: 0.5, y: 0.36 }, quote: { x: 0.76, y: 0.38 }, minimal_concept: { x: 0.5, y: 0.72 }, arc_bottom: { x: 0.5, y: 0.36 },
  concept_object: { x: 0.7, y: 0.6 }, concept_center: { x: 0.5, y: 0.55 }, calendar: { x: 0.5, y: 0.5 }, billboard_cutout: { x: 0.62, y: 0.36 },
};
const PORTRAIT = ["flyer", "social", "story", "invite"];

export const LAYOUTS: Layout[] = [
  {
    id: "hero_left", name: "Headline left, hero on the right", formats: [...PORTRAIT, "banner", "thumbnail"],
    uses: "headline (2–7 words, mark 1–2 accent words with *asterisks*), subline, cta, badge, contacts. Best for products, apps, services, promos.",
    art: (bg) => `Composition: the main subject stands in the RIGHT 45% of the frame, cropped by the bottom edge; the LEFT 55% is completely empty, a seamless plain studio backdrop in exactly ${bg}.`,
    render(ctx) {
      const { W, H, P, copy } = ctx; const m = W * 0.075, wide = W > H * 1.2;
      const b = base(ctx, grad("scrim", P.bg, "lr", [[0, 1], [0.42, 0.95], [0.62, 0]]));
      const ink = readable(P.bg, P.ink, true), sub = readable(P.bg, mix(P.ink, P.bg, 0.25));
      let y = wide ? H * 0.2 : H * 0.2;
      const hl = text(ctx, copy.headline, { x: m, y, w: W * (wide ? 0.5 : 0.56), size: wide ? H * 0.13 : W * 0.105, lines: 4, role: "d", color: ink, accent: brandDisplay(P.bg, P.accent) });
      y += hl.h + H * 0.025;
      const sl = copy.subline ? text(ctx, copy.subline, { x: m, y, w: W * (wide ? 0.42 : 0.46), size: wide ? H * 0.04 : W * 0.034, lines: 4, color: sub }) : { svg: "", h: 0 };
      y += sl.h + H * 0.035;
      const cta = copy.cta ? pill(ctx, copy.cta, m, y, wide ? H * 0.075 : W * 0.075, P.accent, readable(P.accent, "#ffffff"), { arrow: true }).svg : "";
      return wrap(ctx, b.defs + b.bg + art(ctx.art, 0, 0, W, H) + (ctx.art ? `<rect width="${W}" height="${H}" fill="url(#scrim)"/>` : "") + b.grain
        + logo(ctx, m, H * 0.055, wide ? H * 0.07 : W * 0.055, "start", P.bg)
        + hl.svg + sl.svg + cta + sticker(ctx, wide ? W * 0.6 : W * 0.6, wide ? H * 0.66 : H * 0.5, wide ? H * 0.11 : W * 0.1)
        + contactsRow(ctx, m, H - (wide ? H * 0.07 : W * 0.075), W * (wide ? 0.55 : 0.6), wide ? H * 0.032 : W * 0.03, sub, readable(P.bg, P.accent, true), "start", wide ? 3 : 2));
    },
  },
  {
    id: "hero_center", name: "Centred headline, hero below, footer bar", formats: PORTRAIT,
    uses: "headline (accent words in *asterisks*), subline, cta, contacts. The most dependable all-rounder (apps, food, services, referrals).",
    art: (bg) => `Composition: the subject is centred in the LOWER 60% of the frame and cropped by the bottom edge; the UPPER 40% is completely empty, seamless plain studio backdrop in exactly ${bg}.`,
    render(ctx) {
      const { W, H, P, copy } = ctx; const m = W * 0.075, barH = H * 0.11;
      const b = base(ctx, grad("scrim", P.bg, "tb", [[0, 1], [0.32, 0.9], [0.5, 0]]));
      const ink = readable(P.bg, P.ink, true);
      let y = H * 0.12;
      const k = copy.kicker ? text(ctx, copy.kicker, { x: W / 2, y, w: W * 0.8, size: W * 0.024, lines: 1, role: "bb", upper: true, track: 0.25, color: readable(P.bg, P.accent), anchor: "middle" }) : { svg: "", h: 0 };
      y += k.h + (k.h ? H * 0.012 : 0);
      const hl = text(ctx, copy.headline, { x: W / 2, y, w: W * 0.82, size: W * 0.1, lines: 3, role: "d", color: ink, accent: brandDisplay(P.bg, P.accent), anchor: "middle" });
      y += hl.h + H * 0.015;
      const sl = copy.subline ? text(ctx, copy.subline, { x: W / 2, y, w: W * 0.7, size: W * 0.032, lines: 3, color: readable(P.bg, mix(P.ink, P.bg, 0.2)), anchor: "middle" }) : { svg: "", h: 0 };
      const barC = P.accent2 && isDark(P.accent2) ? P.accent2 : "#141414", barFg = readable(barC, "#ffffff");
      const hasBar = (copy.contacts?.length || copy.cta);
      return wrap(ctx, b.defs + b.bg + art(ctx.art, 0, 0, W, hasBar ? H - barH : H) + (ctx.art ? `<rect width="${W}" height="${H}" fill="url(#scrim)"/>` : "") + b.grain
        + logo(ctx, m, H * 0.045, W * 0.05, "start", P.bg)
        + (copy.contacts?.find((c) => c.kind === "web" || c.kind === "handle") ? text(ctx, copy.contacts.find((c) => c.kind === "web" || c.kind === "handle")!.text, { x: W - m, y: H * 0.05, w: W * 0.45, size: W * 0.024, lines: 1, role: "bb", color: ink, anchor: "end" }).svg : "")
        + k.svg + hl.svg + sl.svg + sticker(ctx, W * 0.82, H * 0.5, W * 0.1)
        + (hasBar ? `<rect x="0" y="${n(H - barH)}" width="${W}" height="${n(barH)}" fill="${barC}"/>`
          + (copy.cta ? pill(ctx, copy.cta, W - m, H - barH + barH * 0.24, barH * 0.52, P.accent, readable(P.accent, "#ffffff"), { anchor: "end", arrow: true }).svg : "")
          + contactsRow(ctx, m, H - barH / 2 + W * 0.009, W * (copy.cta ? 0.5 : 0.85), W * 0.025, barFg, P.accent, "start", copy.cta ? 2 : 3) : ""));
    },
  },
  {
    id: "campaign", name: "Political / candidate campaign", formats: PORTRAIT,
    uses: "name (candidate full name, huge), tag (office e.g. 'FOR NATIONAL TREASURER'), kicker (e.g. 'VOTE' / 'RE-ELECT'), subline (slogan), contacts. Use the party colours. Uploaded portrait is used if given.",
    art: (bg) => `Composition: dignified chest-up portrait of the person on the RIGHT half, facing camera, confident; LEFT half is plain seamless studio backdrop in exactly ${bg}.`,
    render(ctx) {
      const { W, H, P, copy } = ctx; const m = W * 0.075;
      const b = base(ctx, grad("scrim", P.bg, "lr", [[0, 1], [0.45, 0.85], [0.6, 0]]));
      const ink = readable(P.bg, "#ffffff", true);
      const portrait = ctx.photo || ctx.art;
      let y = H * 0.2;
      const kk = copy.kicker ? pill(ctx, copy.kicker.toUpperCase(), m, y, W * 0.07, P.accent, readable(P.accent, "#ffffff"), { r: 6 }) : { svg: "", w: 0 };
      y += copy.kicker ? W * 0.1 : 0;
      const nm = text(ctx, copy.name || copy.headline, { x: m, y, w: W * 0.55, size: W * 0.15, lines: 3, role: "d", upper: true, color: ink, lh: 0.92 });
      y += nm.h + H * 0.01;
      const tagH = W * 0.085, tagF = PAIRS[ctx.pair].b;
      const tagText = (copy.tag || copy.role || "").toUpperCase();
      const tw = Math.min(W * 0.6, width(tagText, tagF.f, tagF.bw, tagH * 0.42, 0.02) + tagH * 0.8);
      const tag = tagText ? `<rect x="${n(m)}" y="${n(y)}" width="${n(tw)}" height="${n(tagH)}" fill="${P.accent2}" filter="url(#soft)"/>` + text(ctx, tagText, { x: m + tagH * 0.4, y: y + tagH * 0.24, w: tw - tagH * 0.8, size: tagH * 0.42, lines: 1, role: "bb", color: readable(P.accent2!, "#ffffff"), track: 0.02 }).svg : "";
      y += tagH + H * 0.03;
      const sl = copy.subline ? text(ctx, copy.subline, { x: m, y, w: W * 0.5, size: W * 0.03, lines: 3, role: "bb", color: readable(P.bg, mix(ink, P.bg, 0.15)) }) : { svg: "" };
      const strip = `<rect x="0" y="${n(H * 0.93)}" width="${W}" height="${n(H * 0.07)}" fill="${P.accent}"/>`;
      return wrap(ctx, b.defs + b.bg + art(portrait, W * (ctx.photo ? 0.42 : 0), 0, W * (ctx.photo ? 0.58 : 1), H * 0.93) + `<rect width="${W}" height="${H}" fill="url(#scrim)"/>` + b.grain
        + logo(ctx, m, H * 0.05, W * 0.07, "start", P.bg)
        + kk.svg + nm.svg + tag + sl.svg + strip
        + contactsRow(ctx, W / 2, H * 0.975, W * 0.86, W * 0.024, readable(P.accent, "#ffffff"), readable(P.accent, "#ffffff"), "middle"));
    },
  },
  {
    id: "countdown", name: "Countdown — giant number", formats: PORTRAIT,
    uses: "number (e.g. '2' or '10'), kicker (e.g. 'DAYS TO GO'), headline (event name), date, venue, contacts. For launches, events, programmes.",
    art: (bg) => `Composition: an energetic group of people in the LOWER 55% of the frame, full figures, fun poses; the UPPER 45% is plain seamless backdrop in exactly ${bg}.`,
    render(ctx) {
      const { W, H, P, copy } = ctx; const m = W * 0.075;
      const b = base(ctx, grad("scrim", P.bg, "tb", [[0, 0.95], [0.35, 0.6], [0.55, 0]]));
      const num = (copy.number || "1").slice(0, 3);
      const numSize = H * (num.length > 1 ? 0.42 : 0.55);
      const numC = readable(P.bg, P.accent, true);
      const nm = text(ctx, num, { x: W * 0.06, y: H * 0.1, w: W * 0.8, size: numSize, lines: 1, family: "Anton", weight: 400, color: numC, track: -0.02 });
      const kk = text(ctx, copy.kicker || "Days to go", { x: W - m, y: H * 0.2, w: W * 0.36, size: W * 0.075, lines: 2, role: "d", upper: true, color: readable(P.bg, P.ink, true), anchor: "end", lh: 0.95 });
      const hl = text(ctx, copy.headline, { x: W - m, y: H * 0.2 + kk.h + H * 0.015, w: W * 0.36, size: W * 0.032, lines: 3, role: "bb", color: readable(P.bg, P.ink), anchor: "end" });
      const chip = copy.date ? pill(ctx, copy.date, m, H * 0.9 - W * 0.07, W * 0.07, P.accent, readable(P.accent, "#ffffff"), { r: 8 }) : { svg: "", w: 0 };
      return wrap(ctx, b.defs + b.bg + art(ctx.art, 0, 0, W, H) + (ctx.art ? `<rect width="${W}" height="${H}" fill="url(#scrim)"/>` : "") + b.grain
        + `<g opacity="0.96">${nm.svg}</g>` + logo(ctx, m, H * 0.045, W * 0.05, "start", P.bg) + kk.svg + hl.svg + chip.svg + sticker(ctx, W * 0.8, H * 0.6, W * 0.09)
        + (copy.venue ? `<rect x="${n(m + chip.w + W * 0.02)}" y="${n(H * 0.9 - W * 0.07)}" width="${n(W * 0.5)}" height="${n(W * 0.07)}" rx="8" fill="#ffffff" opacity="0.92"/>` + text(ctx, copy.venue, { x: m + chip.w + W * 0.04, y: H * 0.9 - W * 0.07 + W * 0.02, w: W * 0.46, size: W * 0.026, lines: 1, role: "bb", color: "#111111" }).svg : "")
        + contactsRow(ctx, m, H * 0.965, W * 0.85, W * 0.022, readable(mix(P.bg, "#000", 0.3), "#ffffff"), readable(mix(P.bg, "#000", 0.3), "#ffffff")));
    },
  },
  {
    id: "webinar", name: "Webinar / training / masterclass", formats: ["flyer", "social", "story", "invite"],
    uses: "kicker (series/programme), headline, subline, bullets (3–5 'what you'll learn' points), name + role (speaker), date, time, venue (e.g. 'Live on Zoom'), cta (link). Speaker photo from upload, else artwork portrait.",
    art: (bg) => `Composition: a single professional head-and-shoulders portrait, smiling, centred, plain seamless backdrop in exactly ${bg}.`,
    render(ctx) {
      const { W, H, P, copy } = ctx; const m = W * 0.075;
      const b = base(ctx, `<clipPath id="ph"><circle cx="${n(W * 0.74)}" cy="${n(H * 0.585)}" r="${n(W * 0.2)}"/></clipPath><pattern id="grid" width="${n(W / 12)}" height="${n(W / 12)}" patternUnits="userSpaceOnUse"><path d="M ${n(W / 12)} 0 L 0 0 0 ${n(W / 12)}" fill="none" stroke="${mix(P.bg, P.ink, 0.08)}" stroke-width="1.5"/></pattern>`);
      const ink = readable(P.bg, P.ink, true);
      let y = H * 0.14;
      const hl = text(ctx, copy.headline, { x: m, y, w: W * 0.84, size: W * 0.09, lines: 2, role: "d", color: ink, accent: brandDisplay(P.bg, P.accent) });
      y += hl.h + H * 0.005;
      const sl = copy.subline ? text(ctx, copy.subline, { x: m, y, w: W * 0.8, size: W * 0.028, lines: 2, color: readable(P.bg, mix(P.ink, P.bg, 0.25)) }) : { svg: "", h: 0 };
      y = Math.max(y + sl.h + H * 0.02, H * 0.38);
      const tabH = W * 0.07, panelY = y + tabH * 0.6, panelH = H * 0.4, panelC = mix(P.bg, P.accent, isDark(P.bg) ? 0.18 : 0.12);
      const tab = pill(ctx, "WHAT YOU'LL LEARN", m, y, tabH, P.accent2!, readable(P.accent2!, "#ffffff"), { r: tabH / 2 });
      const bullets = (copy.bullets || []).slice(0, 5);
      let by = panelY + tabH * 0.9;
      const bh = (panelH - tabH * 1.4) / Math.max(3, bullets.length);
      const bsvg = bullets.map((t) => { const r = text(ctx, t, { x: m + W * 0.085, y: by, w: W * 0.42, size: W * 0.028, min: W * 0.02, lines: 2, role: "bb", color: readable(panelC, P.ink) }); const ic = icon("check", m + W * 0.035, by + W * 0.004, W * 0.032, readable(panelC, P.accent, true)); by += Math.max(bh, r.h + H * 0.012); return ic + r.svg; }).join("");
      const portrait = ctx.photo || ctx.art;
      const fy = H * 0.86, ff = PAIRS[ctx.pair].b;
      const dateBlock = (copy.date || copy.time) ? icon("date", m, fy, W * 0.05, readable(P.bg, P.accent2!, true)) + text(ctx, [copy.date, copy.time].filter(Boolean).join(" · "), { x: m + W * 0.07, y: fy - W * 0.004, w: W * 0.3, size: W * 0.03, lines: 2, role: "bb", color: ink, lh: 1.1 }).svg : "";
      const live = copy.venue ? pill(ctx, copy.venue.toUpperCase(), W * 0.43, fy, W * 0.06, P.accent, readable(P.accent, "#ffffff"), { r: 8 }).svg : "";
      const speaker = copy.name ? `<rect x="${n(W * 0.66)}" y="${n(fy)}" width="${n(W * 0.27)}" height="${n(W * 0.06)}" fill="${P.accent2}"/>` + text(ctx, copy.name, { x: W * 0.795, y: fy + W * 0.016, w: W * 0.25, size: W * 0.026, lines: 1, role: "bb", color: readable(P.accent2!, "#ffffff"), anchor: "middle" }).svg + (copy.role ? text(ctx, copy.role, { x: W * 0.795, y: fy + W * 0.07, w: W * 0.3, size: W * 0.02, lines: 1, color: readable(P.bg, mix(P.ink, P.bg, 0.2)), anchor: "middle" }).svg : "") : "";
      const link = copy.cta ? `<rect x="${n(m)}" y="${n(H * 0.935)}" width="${n(W - 2 * m)}" height="${n(W * 0.055)}" fill="${P.accent2}"/>` + `<text x="${W / 2}" y="${n(H * 0.935 + W * 0.036)}" text-anchor="middle" font-family="'${ff.f}', sans-serif" font-weight="${ff.bw}" font-size="${n(W * 0.024)}" fill="${readable(P.accent2!, "#ffffff")}">${esc(copy.cta)}</text>` : "";
      return wrap(ctx, b.defs + b.bg + `<rect width="${W}" height="${H}" fill="url(#grid)"/>` + b.grain
        + logo(ctx, m, H * 0.045, W * 0.055, "start", P.bg)
        + (copy.kicker ? text(ctx, copy.kicker, { x: W - m, y: H * 0.05, w: W * 0.4, size: W * 0.024, lines: 2, role: "bb", upper: true, color: ink, anchor: "end" }).svg : "")
        + hl.svg + sl.svg
        + `<rect x="${n(m)}" y="${n(panelY)}" width="${n(W * 0.78)}" height="${n(panelH)}" rx="${n(W * 0.04)}" fill="${panelC}"/>` + tab.svg + bsvg
        + (portrait ? `<circle cx="${n(W * 0.74)}" cy="${n(H * 0.585)}" r="${n(W * 0.205)}" fill="${P.accent}"/>` + art(portrait, W * 0.54, H * 0.585 - W * 0.2, W * 0.4, W * 0.4, "ph") : "")
        + dateBlock + live + speaker + link);
    },
  },
  {
    id: "event_card", name: "Event poster with details card", formats: PORTRAIT,
    uses: "kicker (organiser/series), headline (event title), subline (theme), date, venue, time, cta (registration link or 'Free entry'). Church, school, community, conferences.",
    art: (bg) => `Composition: atmospheric scene for the event, subject centred in the middle of the frame; top 35% calm and uncluttered in tones of ${bg}.`,
    render(ctx) {
      const { W, H, P, copy } = ctx; const m = W * 0.075;
      const b = base(ctx, grad("scrim", P.bg, "tb", [[0, 1], [0.3, 0.85], [0.48, 0]]) + grad("scrim2", "#000000", "bt", [[0, 0.55], [0.3, 0]]));
      const ink = readable(P.bg, P.ink, true);
      let y = H * 0.11;
      const k = copy.kicker ? text(ctx, copy.kicker, { x: W / 2, y, w: W * 0.8, size: W * 0.024, lines: 1, role: "bb", upper: true, track: 0.3, color: readable(P.bg, P.accent), anchor: "middle" }) : { svg: "", h: 0 };
      y += k.h + H * 0.012;
      const hl = text(ctx, copy.headline, { x: W / 2, y, w: W * 0.86, size: W * 0.11, lines: 3, role: "d", color: ink, accent: brandDisplay(P.bg, P.accent), anchor: "middle" });
      y += hl.h + H * 0.01;
      const sl = copy.subline ? text(ctx, copy.subline, { x: W / 2, y, w: W * 0.72, size: W * 0.03, lines: 2, color: readable(P.bg, mix(P.ink, P.bg, 0.2)), anchor: "middle" }) : { svg: "" };
      const cy = H * 0.74, ch = H * 0.15, cw = W - 2 * m, col = cw / 3;
      const cells = [["date", copy.date], ["pin", copy.venue], ["time", copy.time]].filter((c) => c[1]) as [string, string][];
      const cw2 = cw / Math.max(1, cells.length);
      const cardSvg = cells.length ? `<rect x="${n(m)}" y="${n(cy)}" width="${n(cw)}" height="${n(ch)}" rx="${n(W * 0.025)}" fill="#ffffff" filter="url(#soft)"/>` + cells.map(([k2, v], i) => {
        const cx = m + cw2 * i;
        return icon(k2, cx + W * 0.035, cy + ch * 0.3, W * 0.045, P.accent) + text(ctx, v, { x: cx + W * 0.095, y: cy + ch * 0.24, w: cw2 - W * 0.11, size: W * 0.027, min: W * 0.018, lines: 3, role: "bb", color: "#111111", lh: 1.15 }).svg + (i ? `<line x1="${n(cx)}" y1="${n(cy + ch * 0.2)}" x2="${n(cx)}" y2="${n(cy + ch * 0.8)}" stroke="#dddddd" stroke-width="2"/>` : "");
      }).join("") : "";
      void col;
      const link = copy.cta ? `<rect x="${n(m)}" y="${n(cy + ch + H * 0.02)}" width="${n(cw)}" height="${n(H * 0.06)}" rx="${n(W * 0.015)}" fill="${P.accent2}"/>` + text(ctx, copy.cta, { x: W / 2, y: cy + ch + H * 0.02 + H * 0.016, w: cw * 0.9, size: W * 0.03, lines: 1, role: "bb", color: readable(P.accent2!, "#ffffff"), anchor: "middle" }).svg : "";
      return wrap(ctx, b.defs + b.bg + art(ctx.art, 0, 0, W, H) + (ctx.art ? `<rect width="${W}" height="${H}" fill="url(#scrim)"/><rect width="${W}" height="${H}" fill="url(#scrim2)"/>` : "") + b.grain
        + logo(ctx, W / 2, H * 0.035, W * 0.055, "middle", P.bg) + k.svg + hl.svg + sl.svg + cardSvg + link);
    },
  },
  {
    id: "editorial_list", name: "Editorial info post with numbered cards", formats: ["flyer", "social", "story"],
    uses: "kicker (small label), headline (two-tone: accent words in *asterisks*), subline, bullets (3–4 points; each 'Title: short line'), cta. Tips, recaps, FAQs, 'Top 5'. No artwork.",
    art: () => null,
    render(ctx) {
      const { W, H, P, copy } = ctx; const m = W * 0.085;
      const b = base(ctx);
      const ink = readable(P.bg, P.ink, true), dark = isDark(P.bg) ? P.surface : P.ink;
      let y = H * 0.12;
      const k = copy.kicker ? `<line x1="${n(m)}" y1="${n(y + W * 0.012)}" x2="${n(m + W * 0.05)}" y2="${n(y + W * 0.012)}" stroke="${P.accent}" stroke-width="5"/>` + text(ctx, copy.kicker, { x: m + W * 0.07, y, w: W * 0.7, size: W * 0.022, lines: 1, role: "bb", upper: true, track: 0.3, color: ink }).svg : "";
      y += W * 0.06;
      const hl = text(ctx, copy.headline, { x: m, y, w: W * 0.83, size: W * 0.1, lines: 3, role: "d", color: ink, accent: brandDisplay(P.bg, P.accent) });
      y += hl.h + H * 0.01;
      const sl = copy.subline ? text(ctx, copy.subline, { x: m, y, w: W * 0.7, size: W * 0.03, lines: 2, color: readable(P.bg, mix(P.ink, P.bg, 0.35)) }) : { svg: "", h: 0 };
      y += sl.h + H * 0.03;
      const items = (copy.bullets || []).slice(0, 4);
      const avail = H * 0.84 - y, rowH = Math.min(H * 0.13, avail / Math.max(1, items.length) - H * 0.015);
      const rows = items.map((t, i) => {
        const [title, rest] = t.includes(":") ? [t.split(":")[0], t.split(":").slice(1).join(":").trim()] : [t, ""];
        const ry = y + i * (rowH + H * 0.015), nw = W * 0.17;
        return `<rect x="${n(m)}" y="${n(ry)}" width="${n(W - 2 * m)}" height="${n(rowH)}" rx="${n(W * 0.02)}" fill="${isDark(P.bg) ? mix(P.bg, "#fff", 0.07) : "#ffffff"}" stroke="${mix(P.bg, P.ink, 0.1)}" stroke-width="2"/>`
          + `<path d="M${n(m)} ${n(ry + W * 0.02)} q0 ${-W * 0.02} ${n(W * 0.02)} ${-W * 0.02} h${n(nw)} l${n(-W * 0.03)} ${n(rowH)} h${n(-nw + W * 0.01)} q${-W * 0.02} 0 ${-W * 0.02} ${-W * 0.02}z" fill="${dark}"/>`
          + text(ctx, String(i + 1).padStart(2, "0"), { x: m + nw * 0.42, y: ry + rowH * 0.2, w: nw, size: rowH * 0.5, lines: 1, family: "Playfair Display", weight: 400, color: readable(dark, "#ffffff", true), anchor: "middle" }).svg
          + text(ctx, title, { x: m + nw + W * 0.04, y: ry + rowH * (rest ? 0.2 : 0.32), w: W * 0.58, size: W * 0.032, lines: 1, role: "bb", color: ink }).svg
          + (rest ? text(ctx, rest, { x: m + nw + W * 0.04, y: ry + rowH * 0.52, w: W * 0.58, size: W * 0.023, lines: 2, color: readable(P.bg, mix(P.ink, P.bg, 0.4)) }).svg : "");
      }).join("");
      const cta = copy.cta ? pill(ctx, copy.cta, m, H * 0.89, W * 0.07, dark, readable(dark, "#ffffff"), { arrow: true }).svg : "";
      return wrap(ctx, b.defs + b.bg + `<g opacity="0.5">${genArt(ctx, { x: W * 0.55, y: 0, w: W * 0.45, h: H * 0.22 }, "dots")}</g>` + b.grain + `<circle cx="${W}" cy="${H}" r="${n(W * 0.16)}" fill="${dark}"/><circle cx="${W}" cy="${H}" r="${n(W * 0.2)}" fill="none" stroke="${P.accent}" stroke-width="2"/>`
        + logo(ctx, W - m, H * 0.045, W * 0.06, "end", P.bg) + k + hl.svg + sl.svg + rows + cta);
    },
  },
  {
    id: "type_poster", name: "Bold typographic statement", formats: [...PORTRAIT, "banner", "thumbnail"],
    uses: "headline (2–6 words; ONE accent word in *asterisks* gets a highlight box), subline, cta, contacts. Quotes, statements, announcements. No artwork.",
    art: () => null,
    render(ctx) {
      const { W, H, P, copy } = ctx; const m = W * 0.1, wide = W > H * 1.2;
      const b = base(ctx);
      const ink = readable(P.bg, P.ink, true);
      // Highlight box only when the accent words lead the headline (keeps the client's word order intact).
      const toks = tokens(copy.headline); let lead = 0; while (lead < toks.length && toks[lead].a) lead++;
      const boxLead = lead > 0 && !toks.slice(lead).some((t) => t.a);
      const accentWord = boxLead ? toks.slice(0, lead).map((t) => t.w).join(" ") : "";
      const rest = boxLead ? toks.slice(lead).map((t) => t.w).join(" ") : copy.headline;
      let y = wide ? H * 0.15 : H * 0.3;
      let hi = "";
      if (accentWord) {
        const f = PAIRS[ctx.pair].d, size = Math.min(wide ? H * 0.15 : W * 0.15, (W - 2 * m) / Math.max(1, accentWord.length * 0.62));
        const t = text(ctx, accentWord, { x: m + size * 0.18, y, w: W - 2 * m - size * 0.4, size, lines: 1, role: "d", color: readable(P.accent, "#111111", true) });
        hi = `<rect x="${n(m)}" y="${n(y - size * 0.06)}" width="${n((t.widest || 0) + size * 0.36)}" height="${n(t.size * 1.12)}" rx="${n(size * 0.14)}" fill="${P.accent}"/>` + t.svg;
        y += t.size * 1.2; void f;
      }
      const hl = text(ctx, rest, { x: m, y, w: W - 2 * m, size: wide ? H * 0.12 : W * 0.135, lines: wide ? 2 : 3, role: "d", color: ink, accent: readable(P.bg, P.accent2 || P.accent, true) });
      y += hl.h + H * 0.02;
      const sl = copy.subline ? text(ctx, copy.subline, { x: m, y, w: W * 0.7, size: wide ? H * 0.04 : W * 0.04, lines: wide ? 2 : 3, color: readable(P.bg, mix(P.ink, P.bg, 0.15)), accent: ink }) : { svg: "", h: 0 };
      y += sl.h + H * 0.035;
      const ph = wide ? H * 0.08 : W * 0.075;
      const cta = copy.cta ? `<rect x="${n(m + 6)}" y="${n(y + 6)}" width="${n(pill(ctx, copy.cta, 0, 0, ph, "#000", "#000", { arrow: true }).w)}" height="${n(ph)}" rx="${n(ph * 0.3)}" fill="${ink}"/>` + pill(ctx, copy.cta, m, y, ph, P.accent, readable(P.accent, "#111111"), { arrow: true, r: ph * 0.3 }).svg : "";
      return wrap(ctx, b.defs + b.bg + genArt(ctx, wide ? { x: W * 0.55, y: 0, w: W * 0.45, h: H } : { x: 0, y: H * 0.72, w: W, h: H * 0.28 }) + b.grain + logo(ctx, W - m * 0.75, H * 0.05, wide ? H * 0.08 : W * 0.06, "end", P.bg)
        + hi + hl.svg + sl.svg + cta + contactsRow(ctx, m * 0.6, H - (wide ? H * 0.06 : W * 0.06), W - m * 1.2, wide ? H * 0.032 : W * 0.026, ink, ink));
    },
  },
  {
    id: "magazine", name: "Magazine cover", formats: ["flyer", "story", "invite", "social"],
    uses: "brand (masthead word, short), kicker (cover tag e.g. 'EXPERT PANEL'), headline (cover story), subline, name + role (featured person), bullets (2 side cover lines). Coaches, executives, awards, birthdays.",
    art: (bg) => `Composition: magazine cover portrait, person waist-up centred, top of head at 28% from the top, confident, premium editorial lighting, dark seamless studio backdrop in tones of ${bg}.`,
    render(ctx) {
      const { W, H, P, copy } = ctx; const m = W * 0.06;
      const b = base(ctx, grad("scrim", "#000000", "bt", [[0, 0.85], [0.45, 0]]));
      const mast = text(ctx, copy.brand || "GURU", { x: W / 2, y: H * 0.02, w: W - 2 * m, size: W * 0.26, lines: 1, family: "Playfair Display", weight: 900, color: "#ffffff", anchor: "middle", track: -0.03 });
      const lines = (copy.bullets || []).slice(0, 2).map((t, i) => text(ctx, t, { x: i ? W - m : m, y: H * 0.36 + i * H * 0.06, w: W * 0.28, size: W * 0.03, lines: 4, role: "bb", upper: true, color: "#ffffff", anchor: i ? "end" : "start" }).svg + `<line x1="${n(i ? W - m - W * 0.12 : m)}" y1="${n(H * 0.36 + i * H * 0.06 - H * 0.012)}" x2="${n(i ? W - m : m + W * 0.12)}" y2="${n(H * 0.36 + i * H * 0.06 - H * 0.012)}" stroke="${P.accent}" stroke-width="4"/>`).join("");
      let y = H * 0.66;
      const tag = copy.kicker ? pill(ctx, copy.kicker.toUpperCase(), m, y, W * 0.055, P.accent, readable(P.accent, "#ffffff"), { r: 2 }).svg : "";
      y += W * 0.075;
      const hl = text(ctx, copy.headline, { x: m, y, w: W * 0.7, size: W * 0.075, lines: 3, role: "d", upper: true, color: "#ffffff", family: "Anton", weight: 400, lh: 1.0 });
      y += hl.h + H * 0.008;
      const sl = copy.subline ? text(ctx, copy.subline, { x: m, y, w: W * 0.62, size: W * 0.024, lines: 4, color: "#e8e8e8" }) : { svg: "" };
      const who = copy.name ? text(ctx, copy.name, { x: W - m, y: H * 0.88, w: W * 0.4, size: W * 0.05, lines: 2, family: "Playfair Display", weight: 700, color: "#ffffff", anchor: "end" }).svg + (copy.role ? text(ctx, copy.role, { x: W - m, y: H * 0.95, w: W * 0.45, size: W * 0.02, lines: 2, color: "#dddddd", anchor: "end" }).svg : "") : "";
      return wrap(ctx, b.defs + `<rect width="${W}" height="${H}" fill="${isDark(P.bg) ? P.bg : "#141821"}"/>` + art(ctx.photo || ctx.art, 0, 0, W, H) + `<rect width="${W}" height="${H}" fill="url(#scrim)"/>` + b.grain
        + `<g opacity="0.95">${mast.svg}</g>` + lines + tag + hl.svg + sl.svg + who);
    },
  },
  {
    id: "quote", name: "Quote / message of the day", formats: ["flyer", "social", "story"],
    uses: "kicker (e.g. 'QUOTE OF THE DAY'), headline (the quote, ≤22 words; accent words in *asterisks*), name (who said it / product), contacts.",
    art: (bg) => `Composition: one stylish person standing on the RIGHT 45%, three-quarter body, confident pose; LEFT 55% plain seamless backdrop in exactly ${bg}.`,
    render(ctx) {
      const { W, H, P, copy } = ctx; const m = W * 0.085;
      const b = base(ctx, grad("scrim", P.bg, "lr", [[0, 1], [0.48, 0.9], [0.62, 0]]));
      const ink = readable(P.bg, P.ink, true), dark = "#141414";
      const by = H * 0.28, bh = W * 0.14, bw = W * 0.4;
      const badge = `<rect x="${n(m)}" y="${n(by)}" width="${n(bw)}" height="${n(bh)}" rx="${n(W * 0.025)}" fill="${dark}"/><path d="M${n(m + bw * 0.78)} ${n(by + bh)} l${n(W * 0.02)} ${n(W * 0.03)} l${n(W * 0.01)} ${n(-W * 0.03)}z" fill="${dark}"/>`
        + text(ctx, "“", { x: m + bw * 0.1, y: by - bh * 0.05, w: bw * 0.3, size: bh * 1.1, lines: 1, family: "Playfair Display", weight: 900, color: P.accent }).svg
        + text(ctx, copy.kicker || "Quote of the day", { x: m + bw * 0.4, y: by + bh * 0.2, w: bw * 0.55, size: bh * 0.22, lines: 3, role: "d", upper: true, color: "#ffffff", lh: 1.0 }).svg;
      let y = by + bh + H * 0.04;
      const q = text(ctx, copy.headline, { x: m, y, w: W * 0.5, size: W * 0.05, lines: 6, role: "bb", color: ink, accent: brandDisplay(P.bg, P.accent), lh: 1.18 });
      y += q.h + H * 0.03;
      const nm = copy.name ? `<line x1="${n(m)}" y1="${n(y)}" x2="${n(m + W * 0.5)}" y2="${n(y)}" stroke="${mix(P.bg, P.ink, 0.3)}" stroke-width="2"/>` + text(ctx, copy.name, { x: m + W * 0.01, y: y + H * 0.02, w: W * 0.5, size: W * 0.032, lines: 1, role: "b", upper: true, track: 0.04, color: readable(P.bg, P.accent2!) }).svg : "";
      return wrap(ctx, b.defs + b.bg + art(ctx.photo || ctx.art, 0, 0, W, H * 0.86) + (ctx.photo || ctx.art ? `<rect width="${W}" height="${H}" fill="url(#scrim)"/>` : "") + b.grain
        + logo(ctx, m, H * 0.06, W * 0.09, "start", P.bg) + badge + q.svg + nm
        + `<path d="M0 ${n(H * 0.86)} H${n(W * 0.42)} L${n(W * 0.5)} ${n(H)} H0z" fill="#ffffff"/><rect x="0" y="${n(H * 0.86)}" width="${n(W * 0.42)}" height="6" fill="${dark}"/>`
        + contactsRow(ctx, m, H * 0.935, W * 0.4, W * 0.024, "#222222", "#222222", "start", 1));
    },
  },
  {
    id: "minimal_concept", name: "Minimal conceptual photo", formats: [...PORTRAIT, "banner", "thumbnail"],
    uses: "headline (2–4 words, one word in *asterisks* gets a white box), subline (one short italic line), contacts (web). Premium, brand awareness, agencies.",
    art: (bg) => `Composition: a striking minimal conceptual photograph, bold flat colour wall in ${bg} with dramatic hard sunlight and long shadows, the subject small in the LOWER half, the UPPER half a large empty wall for the headline.`,
    render(ctx) {
      const { W, H, P, copy } = ctx; const m = W * 0.075, wide = W > H * 1.2;
      const b = base(ctx);
      const toks = tokens(copy.headline), f = PAIRS[ctx.pair].d, tr = PAIRS[ctx.pair].track;
      const size = wide ? H * 0.11 : W * 0.085, y = wide ? H * 0.22 : H * 0.3, padX = 0.2;
      const sp = width(" ", f.f, f.w, size, 0) || size * 0.25;
      const ws = toks.map((t) => width(t.w, f.f, f.w, size, tr) + (t.a ? size * padX * 2 : 0));
      const total = ws.reduce((x, v) => x + v, 0) + sp * (toks.length - 1);
      const sc = Math.min(1, (W - 2 * m) / (total || 1)), s = size * sc;
      const plainC = readable(P.bg, "#ffffff", true), boxText = isDark(P.bg) ? P.bg : "#111111";
      let cx = W / 2 - (total * sc) / 2;
      const head = toks.map((t, i) => {
        const w = ws[i] * sc;
        const out = t.a
          ? `<rect x="${n(cx)}" y="${n(y - s * 0.05)}" width="${n(w)}" height="${n(s * 1.15)}" fill="#ffffff"/>` + `<text x="${n(cx + s * padX)}" y="${n(y + s * 0.8)}" font-family="'${f.f}', sans-serif" font-weight="${f.w}" font-size="${n(s)}" letter-spacing="${n(tr * s)}" fill="${boxText}">${esc(t.w)}</text>`
          : `<text x="${n(cx)}" y="${n(y + s * 0.8)}" font-family="'${f.f}', sans-serif" font-weight="${f.w}" font-size="${n(s)}" letter-spacing="${n(tr * s)}" fill="${plainC}">${esc(t.w)}</text>`;
        cx += w + sp * sc;
        return out;
      }).join("");
      const sl = copy.subline ? text(ctx, copy.subline, { x: W / 2, y: y + s * 1.35, w: W * 0.7, size: Math.max(s * 0.3, wide ? H * 0.03 : W * 0.026), lines: 2, color: plainC, anchor: "middle", italic: true }).svg : "";
      const web = copy.contacts?.find((c) => c.kind === "web") || copy.contacts?.[0];
      return wrap(ctx, b.defs + b.bg + art(ctx.art, 0, 0, W, H) + `<rect width="${W}" height="${n(H * 0.5)}" fill="#000" opacity="0.08"/>` + b.grain
        + logo(ctx, m, H * 0.05, wide ? H * 0.08 : W * 0.06, "start", mix(P.bg, "#000", 0.3)) + (web ? text(ctx, web.text, { x: W - m, y: H * 0.055, w: W * 0.45, size: wide ? H * 0.035 : W * 0.026, lines: 1, role: "bb", color: "#ffffff", anchor: "end" }).svg : "") + head + sl);
    },
  },
  {
    id: "arc_bottom", name: "Hero top, colour arc with message below", formats: ["flyer", "social", "story"],
    uses: "headline (bold, uppercase-friendly), subline, kicker (hashtag), contacts. Services, agencies, B2B.",
    art: (bg) => `Composition: clean bright scene with the subject in the UPPER-MIDDLE of the frame (top 60%), pure white or very light backdrop; the bottom 40% can stay empty and light. Accent colour ${bg} may appear in props.`,
    render(ctx) {
      const { W, H, P, copy } = ctx; const m = W * 0.08;
      const b = base(ctx);
      const arc = `<ellipse cx="${W / 2}" cy="${n(H * 1.18)}" rx="${n(W * 0.95)}" ry="${n(H * 0.6)}" fill="${P.accent}"/>`;
      const on = readable(P.accent, "#ffffff", true);
      let y = H * 0.67;
      const hl = text(ctx, copy.headline, { x: W / 2, y, w: W * 0.78, size: W * 0.075, lines: 2, role: "d", upper: true, color: on, anchor: "middle" });
      y += hl.h + H * 0.01;
      const sl = copy.subline ? text(ctx, copy.subline, { x: W / 2, y, w: W * 0.72, size: W * 0.03, lines: 3, color: on, anchor: "middle" }).svg : "";
      return wrap(ctx, b.defs + `<rect width="${W}" height="${H}" fill="#ffffff"/>` + art(ctx.art, 0, 0, W, H * 0.72) + arc + b.grain
        + logo(ctx, m, H * 0.05, W * 0.065, "start", "#ffffff")
        + contactsRow(ctx, W - m - W * 0.4, H * 0.07, W * 0.4, W * 0.02, "#222222", P.accent, "start", 2)
        + hl.svg + sl + sticker(ctx, W * 0.82, H * 0.56, W * 0.1) + (copy.kicker ? text(ctx, copy.kicker, { x: m, y: H * 0.94, w: W * 0.6, size: W * 0.026, lines: 1, role: "bb", italic: true, color: on }).svg : ""));
    },
  },
  {
    id: "concept_object", name: "Conceptual object — editorial ad", formats: [...PORTRAIT, "banner"],
    uses: "kicker (2–3 corner labels separated by ' · ', e.g. 'Revise · Refine · Repeat'), headline (two-tone: accent words in *asterisks*), subline (one or two calm lines), bullets (2–4 tiny credit items for the bottom row, optional), contacts. One surreal metaphor object tells the idea.",
    art: (bg) => `Composition: ONE surreal conceptual object shot like a premium product photograph, placed in the RIGHT half and lower-middle of the frame with a soft realistic shadow; the LEFT 45% and the top are completely empty, a seamless smooth studio backdrop in exactly ${bg} with a subtle vignette.`,
    render(ctx) {
      const { W, H, P, copy } = ctx; const m = W * 0.075, wide = W > H * 1.2;
      const b = base(ctx, grad("scrim", P.bg, "lr", [[0, 0.9], [0.4, 0.6], [0.58, 0]]));
      const ink = readable(P.bg, P.ink, true), soft = readable(P.bg, mix(P.ink, P.bg, 0.3));
      const labels = (copy.kicker || "").split(/\s*[·|•]\s*/).filter(Boolean).slice(0, 3);
      const top = labels.map((t, i) => text(ctx, t, { x: labels.length === 1 ? m : m + (W - 2 * m) * i / Math.max(1, labels.length - 1), y: H * 0.05, w: W * 0.3, size: wide ? H * 0.026 : W * 0.02, lines: 1, role: "b", upper: true, track: 0.12, color: soft, anchor: labels.length === 1 ? "start" : i === 0 ? "start" : i === labels.length - 1 ? "end" : "middle" }).svg).join("");
      let y = wide ? H * 0.3 : H * 0.36;
      const hl = text(ctx, copy.headline, { x: m, y, w: W * (wide ? 0.42 : 0.5), size: wide ? H * 0.1 : W * 0.085, lines: 3, role: "d", color: ink, accent: brandDisplay(P.bg, P.accent) });
      y += hl.h + H * 0.02;
      const rule = `<rect x="${n(m)}" y="${n(y)}" width="${n(W * 0.16)}" height="${n(Math.max(3, W * 0.004))}" fill="${readable(P.bg, P.accent, true)}"/>`;
      y += H * 0.03;
      const sl = copy.subline ? text(ctx, copy.subline, { x: m, y, w: W * (wide ? 0.38 : 0.44), size: wide ? H * 0.035 : W * 0.03, lines: 4, color: soft }) : { svg: "" };
      const credits = (copy.bullets || []).slice(0, 4);
      const row = credits.map((t, i) => text(ctx, t, { x: m + (W - 2 * m) * i / Math.max(1, credits.length), y: H * 0.915, w: (W - 2 * m) / credits.length - W * 0.02, size: wide ? H * 0.024 : W * 0.019, lines: 2, role: "b", color: soft }).svg).join("");
      return wrap(ctx, b.defs + b.bg + art(ctx.art, 0, 0, W, H) + (ctx.art ? `<rect width="${W}" height="${H}" fill="url(#scrim)"/>` : "") + b.grain
        + (labels.length ? top : logo(ctx, m, H * 0.045, wide ? H * 0.07 : W * 0.055, "start", P.bg))
        + (labels.length ? logo(ctx, m, H * 0.2, wide ? H * 0.06 : W * 0.05, "start", P.bg) : "")
        + hl.svg + rule + sl.svg + (credits.length ? row : contactsRow(ctx, m, H * 0.94, W - 2 * m, wide ? H * 0.028 : W * 0.022, soft, readable(P.bg, P.accent, true))));
    },
  },
  {
    id: "concept_center", name: "Centred concept with service row", formats: PORTRAIT,
    uses: "headline (centred, accent words in *asterisks*), subline, bullets (3–5 services for the icon-free divider row), cta (final line, accent words in *asterisks*), contacts (web). Agencies, logistics, multi-service brands, illustrations.",
    art: (bg) => `Composition: ONE clever hero object or illustrated scene centred in the MIDDLE of the frame (between 30% and 75% of the height), soft grounded shadow; the top 30% and bottom 25% are empty, seamless clean backdrop in exactly ${bg}.`,
    render(ctx) {
      const { W, H, P, copy } = ctx; const m = W * 0.08;
      const b = base(ctx, grad("scrimT", P.bg, "tb", [[0, 1], [0.28, 0.9], [0.36, 0]]) + grad("scrimB", P.bg, "bt", [[0, 1], [0.22, 0.95], [0.32, 0]]));
      const ink = readable(P.bg, P.ink, true), soft = readable(P.bg, mix(P.ink, P.bg, 0.35)), acc = readable(P.bg, P.accent, true);
      let y = H * 0.1;
      const lg = logo(ctx, W / 2, H * 0.035, W * 0.05, "middle", P.bg);
      const hl = text(ctx, copy.headline, { x: W / 2, y, w: W * 0.84, size: W * 0.085, lines: 3, role: "d", color: ink, accent: acc, anchor: "middle" });
      y += hl.h + H * 0.006;
      const rule = `<rect x="${n(W / 2 - W * 0.04)}" y="${n(y)}" width="${n(W * 0.08)}" height="3" fill="${acc}"/>`;
      const sl = copy.subline ? text(ctx, copy.subline, { x: W / 2, y: y + H * 0.018, w: W * 0.66, size: W * 0.026, lines: 2, color: soft, anchor: "middle" }) : { svg: "", h: 0 };
      // Solid backdrop under ALL the top text (headline + subline), fading only below it — the picture never shows through words.
      const textEnd = y + H * 0.018 + (sl.h || 0) + H * 0.02, fadeEnd = textEnd + H * 0.1;
      const topScrim = `<linearGradient id="scrimTT" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${n(fadeEnd)}"><stop offset="0" stop-color="${P.bg}"/><stop offset="${n(textEnd / fadeEnd * 100) / 100}" stop-color="${P.bg}" stop-opacity="0.97"/><stop offset="1" stop-color="${P.bg}" stop-opacity="0"/></linearGradient>`;
      const svc = (copy.bullets || []).slice(0, 5), cw = (W - 2 * m) / Math.max(1, svc.length);
      const row = svc.map((t, i) => text(ctx, t, { x: m + cw * (i + 0.5), y: H * 0.8, w: cw - W * 0.02, size: W * 0.02, min: W * 0.014, lines: 2, role: "bb", upper: true, track: 0.08, color: ink, anchor: "middle" }).svg + (i ? `<line x1="${n(m + cw * i)}" y1="${n(H * 0.795)}" x2="${n(m + cw * i)}" y2="${n(H * 0.84)}" stroke="${mix(P.bg, P.ink, 0.25)}" stroke-width="1.5"/>` : "")).join("");
      const cta = copy.cta ? text(ctx, copy.cta, { x: W / 2, y: H * 0.875, w: W * 0.8, size: W * 0.026, lines: 1, role: "bb", upper: true, track: 0.14, color: ink, accent: acc, anchor: "middle" }).svg : "";
      const web = copy.contacts?.find((c) => c.kind === "web") || copy.contacts?.[0];
      return wrap(ctx, b.defs + b.bg + art(ctx.art, 0, 0, W, H) + (ctx.art ? `<defs>${topScrim}</defs><rect width="${W}" height="${n(fadeEnd)}" fill="url(#scrimTT)"/><rect width="${W}" height="${H}" fill="url(#scrimB)"/>` : "") + b.grain
        + lg + hl.svg + rule + sl.svg + row + cta + (web ? text(ctx, web.text, { x: W / 2, y: H * 0.93, w: W * 0.7, size: W * 0.022, lines: 1, color: soft, anchor: "middle", track: 0.06 }).svg : ""));
    },
  },
  {
    id: "calendar", name: "Calendar-grid concept", formats: ["flyer", "social", "story"],
    uses: "number (the highlighted day, e.g. '18'), headline (short promise across the grid), subline, kicker (month or 'Stay tuned…'), contacts (web). Deadlines, delivery, promos with dates, new month greetings.",
    art: (bg) => `Composition: the hero (a delivery truck, open box, product or person) bursting forward out of a square opening in the CENTRE of the frame, centred, dramatic soft shadow, everything else plain textured paper in tones of ${bg}.`,
    render(ctx) {
      const { W, H, P, copy } = ctx;
      const b = base(ctx, `<clipPath id="cell"><rect x="${n(W * 0.27)}" y="${n(H * 0.36)}" width="${n(W * 0.46)}" height="${n(H * 0.38)}"/></clipPath>`);
      const paper = isDark(P.bg) ? P.bg : mix(P.bg, "#ffffff", 0.5), line = mix(paper, P.ink, 0.15), numC = mix(paper, P.ink, 0.35);
      const cols = 3, rows = 4, cw = W / cols, rh = H / rows;
      const day = parseInt(copy.number || "18", 10) || 18;
      let grid = "";
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const d = day - 4 + r * cols + c;
        grid += `<rect x="${n(c * cw)}" y="${n(r * rh)}" width="${n(cw)}" height="${n(rh)}" fill="none" stroke="${line}" stroke-width="2"/>`;
        if (!(r === 1 && c === 1) && !(r === 2 && c === 1) && !(r === 0 && c === 0)) grid += text(ctx, String(d > 0 ? d : d + 30), { x: c * cw + cw * 0.12, y: r * rh + rh * 0.1, w: cw, size: W * 0.07, lines: 1, family: "Inter", weight: 600, color: numC }).svg;
      }
      const band = `<rect x="0" y="${n(H * 0.36)}" width="${W}" height="${n(H * 0.38)}" fill="${P.accent}" opacity="0.92"/>`;
      const hero = ctx.art ? `<g filter="url(#soft)">${art(ctx.art, W * 0.27, H * 0.36, W * 0.46, H * 0.38, "cell")}</g>` : text(ctx, String(day), { x: W / 2, y: H * 0.42, w: W * 0.4, size: H * 0.22, lines: 1, family: "Anton", weight: 400, color: readable(P.accent, "#ffffff", true), anchor: "middle" }).svg;
      const ink = readable(paper, P.accent2 && !isDark(paper) ? P.accent2 : P.ink, true);
      const hl = text(ctx, copy.headline, { x: W / 2, y: H * 0.2, w: W * 0.8, size: W * 0.065, lines: 2, role: "d", color: ink, accent: readable(paper, P.accent, true), anchor: "middle" });
      const kk = copy.kicker ? text(ctx, copy.kicker, { x: W * 0.08, y: H * 0.84, w: W * 0.6, size: W * 0.04, lines: 1, role: "d", color: ink }).svg : "";
      const web = copy.contacts?.find((c) => c.kind === "web") || copy.contacts?.[0];
      return wrap(ctx, b.defs + `<rect width="${W}" height="${H}" fill="${paper}"/>` + b.grain.replace('opacity="0.06"', 'opacity="0.1"') + grid + band + hero
        + logo(ctx, W * 0.06, H * 0.035, W * 0.06, "start", paper) + hl.svg + kk
        + (web ? text(ctx, web.text, { x: W / 2, y: H * 0.92, w: W * 0.8, size: W * 0.035, lines: 1, role: "bb", color: readable(paper, P.accent, true), anchor: "middle" }).svg : ""));
    },
  },
  {
    id: "billboard_cutout", name: "Billboard cut-out (Guru house style: stacked weight-contrast headline, cut-out person bleeding off the right, dark brand footer with QR)", formats: [...PORTRAIT, "banner"],
    uses: "headline as 2–3 SHORT sentences ('No long story. Find work. *Call workman.*' — the LAST sentence, or the words in *asterisks*, becomes the bold brand-colour line; the others are light weight), kicker (optional second-language line, e.g. Yoruba/Pidgin, shown under the headline), bullets (0–4 services as 'Title: short detail'), subline (2–3 tiny lines if no bullets), cta (footer promise e.g. 'Free. No login.'), contacts (web — becomes the big footer wordmark + a real QR code). Best with the client's own photo (it is cut out automatically). Local services, marketplaces, apps, jobs, trades, public notices, standing boards.",
    art: (bg) => `Composition: ONE real person (head and shoulders to waist), smiling, facing camera, standing on the RIGHT 55% of the frame and cropped by the bottom edge; the LEFT 45% and the top 35% are completely empty, a seamless plain studio backdrop in exactly ${bg}.`,
    render(ctx) {
      const { W, H, P, copy } = ctx; const wide = W > H * 1.2, tall = H > W * 1.6, m = wide ? W * 0.05 : W * 0.075;
      const pr = PAIRS[ctx.pair];
      const lightFam = /Anton|Bebas|Archivo Black|DM Serif|Great Vibes|Pacifico/.test(pr.d.f) ? pr.b.f : pr.d.f;
      const light = isDark(P.bg) ? mix(P.bg, "#ffffff", 0.06) : mix(P.bg, "#ffffff", 0.75);
      const ink = readable(P.bg, P.ink, true), acc = brandDisplay(P.bg, P.accent), soft = readable(P.bg, mix(P.ink, P.bg, 0.2));
      const dark = isDark(P.ink) && !isDark(P.bg) ? P.ink : isDark(P.accent2 || "#fff") ? P.accent2! : "#1E1F22";
      const web = copy.contacts?.find((c) => c.kind === "web") || copy.contacts?.find((c) => c.kind === "handle") || copy.contacts?.[0];
      const footer = !tall && !!(web || ctx.qr || copy.cta);
      const barH = footer ? (wide ? H * 0.2 : H * (W > H * 0.9 ? 0.17 : 0.15)) : 0, barY = H - barH;
      // Headline: sentences stacked, weight contrast (light → bold accent), tight tracking.
      const raw = (copy.headline || "").trim();
      let segs: { t: string; bold: boolean }[];
      if (raw.includes("*")) {
        segs = raw.split(/(\*[^*]+\*)/).map((x) => x.trim()).filter(Boolean).map((x) => ({ t: x.replace(/\*/g, ""), bold: x.startsWith("*") }));
      } else {
        const ss = raw.split(/(?<=[.!?])\s+/).filter(Boolean);
        segs = ss.length > 1 ? ss.map((t, i) => ({ t, bold: i === ss.length - 1 })) : [{ t: raw, bold: true }];
      }
      segs = segs.slice(0, 4);
      const hw = W * (wide ? 0.52 : 0.86);
      const square = !wide && H < W * 1.1;
      const target = wide ? H * 0.12 : W * (square ? 0.085 : segs.length > 2 ? 0.1 : 0.115), track = -0.045;
      const fit = (size: number, min: number) => segs.map((g) => text(ctx, g.t, { x: m, y: 0, w: hw, size, min, lines: 2, family: g.bold ? pr.d.f : lightFam, weight: g.bold ? pr.d.w : 400, upper: g.bold ? pr.upper : false, track: g.bold && pr.upper ? 0 : track, lh: 0.98, color: ink }));
      const common = Math.min(...fit(target, target * 0.5).map((r) => r.size));
      let y = wide ? H * 0.2 : H * (tall ? 0.2 : square ? 0.15 : 0.15);
      const head = segs.map((g) => { const r = text(ctx, g.t, { x: m, y, w: hw, size: common, min: common, lines: 2, family: g.bold ? pr.d.f : lightFam, weight: g.bold ? pr.d.w : 400, upper: g.bold ? pr.upper : false, track: g.bold && pr.upper ? 0 : track, lh: 0.98, color: g.bold ? acc : ink }); y += r.h - common * 0.12; return r.svg; }).join("");
      const headEnd = y;
      y += common * 0.35;
      const colW = W * (wide ? 0.4 : 0.44);
      // Second-language line(s): one sentence per line, never broken mid-phrase.
      let kk = { svg: "", h: 0 };
      if (copy.kicker) { const ks = copy.kicker.split(/(?<=[.!?])\s+/).filter(Boolean).slice(0, 3); const ksz = wide ? H * 0.045 : W * 0.045; let ky = y; kk.svg = ks.map((t) => { const r = text(ctx, t, { x: m, y: ky, w: W * (wide ? 0.45 : 0.6), size: ksz, min: ksz * 0.6, lines: 1, family: lightFam, weight: 400, track: -0.02, color: ink }); ky += r.h + ksz * 0.15; return r.svg; }).join(""); kk.h = ky - y; }
      y += kk.h ? kk.h + H * 0.02 : 0;
      const items = (copy.bullets || []).slice(0, wide ? 2 : 4);
      let col = "";
      if (items.length || copy.subline) {
        col += `<rect x="${n(m)}" y="${n(y)}" width="${n(colW * 0.75)}" height="${n(Math.max(3, W * 0.003))}" fill="${ink}"/>`;
        y += H * 0.035;
        const bottom = (footer ? barY : H * 0.8) - H * 0.03;
        if (items.length) {
          const step = Math.min(H * 0.075, (bottom - y) / items.length);
          for (const t of items) {
            const [ti, de] = t.includes(":") ? [t.split(":")[0].trim(), t.split(":").slice(1).join(":").trim()] : [t, ""];
            const a = text(ctx, ti, { x: m, y, w: colW, size: Math.min(W * 0.036, step * 0.42), lines: 1, family: pr.d.f === lightFam ? pr.d.f : pr.b.f, weight: pr.d.f === lightFam ? Math.min(pr.d.w, 700) : pr.b.bw, track: -0.03, color: ink });
            const b2 = de ? text(ctx, de, { x: m, y: y + a.h * 0.95, w: colW, size: Math.min(W * 0.026, step * 0.3), lines: 1, color: soft }) : { svg: "" };
            col += a.svg + b2.svg; y += step;
          }
        } else if (copy.subline) {
          col += text(ctx, copy.subline, { x: m, y, w: colW * 0.9, size: wide ? H * 0.04 : W * 0.04, lines: 4, family: lightFam, weight: 400, track: -0.03, color: ink, lh: 1.2 }).svg;
        }
      }
      // The person: cut-out hugs the right edge and stands on the footer; a normal photo fades into the backdrop.
      const pic = ctx.cutout || ctx.photo || ctx.art;
      const top = wide ? H * 0.06 : Math.max(H * (tall ? 0.36 : 0.28), headEnd + common * 0.15), px = wide ? W * 0.46 : W * 0.3, pw = W - px, ph = (footer ? barY : H) - top;
      let person = "";
      if (pic && ctx.cutout && pic === ctx.cutout) person = `<image href="${pic}" x="${n(px)}" y="${n(top)}" width="${n(pw + W * 0.04)}" height="${n(ph)}" preserveAspectRatio="xMaxYMax meet" filter="url(#cutshadow)"/>`;
      else if (pic) {
        const fx = wide ? W * 0.5 : W * 0.42;
        person = art(pic, fx, top, W - fx, ph) + `<rect x="${n(fx)}" y="${n(top)}" width="${n((W - fx) * 0.45)}" height="${n(ph)}" fill="url(#fadeL)"/><rect x="${n(fx)}" y="${n(top)}" width="${n(W - fx)}" height="${n(ph * 0.25)}" fill="url(#fadeT)"/>`;
      }
      // Footer: dark brand band, QR on a white tile, the web address as a wordmark (TLD in brand colour), promise in brand colour.
      let foot = "";
      if (footer) {
        const darkFg = readable(dark, "#ffffff", true), accOnDark = readable(dark, P.accent, true);
        foot += `<rect x="0" y="${n(barY)}" width="${W}" height="${n(barH)}" fill="${dark}"/>`;
        let fx = m;
        if (ctx.qr) {
          const qs = barH * 0.72, pad = qs * 0.08, qy = barY + (barH - qs) / 2, sc = (qs - 2 * pad) / ctx.qr.n;
          foot += `<rect x="${n(fx)}" y="${n(qy)}" width="${n(qs)}" height="${n(qs)}" rx="${n(qs * 0.08)}" fill="#ffffff"/><g transform="translate(${n(fx + pad)} ${n(qy + pad)}) scale(${n(sc * 1000) / 1000})"><path d="${ctx.qr.d}" fill="#111111" shape-rendering="crispEdges"/></g>`;
          fx += qs + W * 0.04;
        }
        const fw = W - fx - m;
        if (web) {
          const w0 = web.text.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");
          const dot = w0.indexOf(".");
          const body = dot > 0 ? `${w0.slice(0, dot)}*${w0.slice(dot)}*` : w0;
          const wm = text(ctx, body, { x: fx, y: barY + barH * (copy.cta ? 0.14 : 0.26), w: fw * (copy.cta && !ctx.qr ? 0.62 : 1), size: barH * 0.42, min: barH * 0.2, lines: 1, family: pr.d.f, weight: pr.d.w, upper: false, track: -0.04, color: darkFg, accent: accOnDark });
          foot += wm.svg;
          if (copy.cta) foot += ctx.qr || wide
            ? text(ctx, copy.cta, { x: fx, y: barY + barH * 0.14 + wm.h + barH * 0.02, w: fw, size: barH * 0.16, lines: 1, family: pr.d.f, weight: Math.min(pr.d.w, 800), track: -0.02, color: accOnDark }).svg
            : text(ctx, copy.cta, { x: W - m, y: barY + barH * 0.3, w: fw * 0.34, size: barH * 0.17, lines: 2, family: lightFam, weight: 400, track: -0.02, color: darkFg, anchor: "end", lh: 1.15 }).svg;
        } else if (copy.cta) foot += text(ctx, copy.cta, { x: fx, y: barY + barH * 0.3, w: fw, size: barH * 0.3, lines: 1, role: "d", color: accOnDark }).svg;
      } else if (web || copy.cta) {
        // Tall story: a dark pill with the address and an arrow, like the house story format.
        const label = (web?.text || copy.cta || "").replace(/^https?:\/\/(www\.)?/i, "");
        const ph2 = W * 0.13, pl = pill(ctx, label, m, H * 0.72, ph2, dark, readable(dark, "#ffffff"), { arrow: true });
        foot += pl.svg.replace(/(<g transform="[^"]+"[^>]*stroke=")[^"]+/, `$1${readable(dark, P.accent, true)}`);
      }
      const b = base(ctx, `<linearGradient id="paper" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="${light}"/><stop offset="1" stop-color="${P.bg}"/></linearGradient>` + grad("fadeL", P.bg, "lr", [[0, 1], [1, 0]]) + grad("fadeT", P.bg, "tb", [[0, 1], [1, 0]]));
      return wrap(ctx, b.defs + `<rect width="${W}" height="${H}" fill="url(#paper)"/>` + b.grain + person
        + logo(ctx, m, H * (tall ? 0.135 : 0.05), wide ? H * 0.09 : W * 0.07, "start", P.bg) + head + kk.svg + col + foot);
    },
  },
  {
    id: "biz_card", name: "Business card front", formats: ["card"],
    uses: "name, role, contacts (phone, email, web, pin), brand. Logo from upload.",
    art: () => null,
    render(ctx) {
      const { W, H, P, copy } = ctx; const m = W * 0.07;
      const b = base(ctx);
      const ink = readable(P.bg, P.ink, true);
      const panel = `<path d="M${n(W * 0.64)} 0 H${W} V${H} H${n(W * 0.56)}z" fill="${P.accent}"/>`;
      const nm = text(ctx, copy.name || copy.brand, { x: m, y: H * 0.42, w: W * 0.5, size: H * 0.11, lines: 2, role: "d", color: ink });
      const rl = copy.role ? text(ctx, copy.role, { x: m, y: H * 0.42 + nm.h, w: W * 0.5, size: H * 0.045, lines: 1, role: "bb", upper: true, track: 0.12, color: readable(P.bg, P.accent) }).svg : "";
      const cs = (copy.contacts || []).slice(0, 4).map((c, i) => icon(c.kind, W * 0.67, H * 0.2 + i * H * 0.17, H * 0.06, readable(P.accent, "#ffffff")) + text(ctx, c.text, { x: W * 0.67 + H * 0.1, y: H * 0.2 + i * H * 0.17 - H * 0.005, w: W * 0.25, size: H * 0.045, min: H * 0.03, lines: 1, role: "bb", color: readable(P.accent, "#ffffff") }).svg).join("");
      return wrap(ctx, b.defs + b.bg + b.grain + panel + logo(ctx, m, H * 0.12, H * 0.16, "start", P.bg) + nm.svg + rl + cs);
    },
  },
];

export const layoutFor = (id: string) => LAYOUTS.find((l) => l.id === id);
export const layoutsForFormat = (fmt: string) => LAYOUTS.filter((l) => l.formats.includes(fmt));
export function catalog(fmt: string) {
  return layoutsForFormat(fmt).map((l) => `- ${l.id}: ${l.name}. Slots: ${l.uses}${l.art("#xxxxxx") ? "" : " (no artwork)"}`).join("\n");
}
/** House palettes distilled from Guru Designers' reference collection (bg / surface / ink / accent / accent2). */
export const PALETTES: Record<string, Palette & { mood: string }> = {
  sunshine: { bg: "#FFD400", surface: "#FFF4B3", ink: "#111111", accent: "#111111", accent2: "#E8262B", mood: "fintech, youth, energetic referral/app promos" },
  chilli: { bg: "#E8262B", surface: "#FFFFFF", ink: "#FFFFFF", accent: "#FFD400", accent2: "#1B1B1B", mood: "food, delivery, sales, urgency" },
  naija_green: { bg: "#0B5D2B", surface: "#E9F5EC", ink: "#FFFFFF", accent: "#C6F432", accent2: "#E8262B", mood: "national, finance, agriculture, campaigns, trust" },
  mint_fresh: { bg: "#3DDC97", surface: "#E8FFF4", ink: "#0B2E22", accent: "#FFE14D", accent2: "#0B2E22", mood: "apps, wellness, cleaning, fresh services" },
  royal_blue: { bg: "#1F5BFF", surface: "#EAF0FF", ink: "#FFFFFF", accent: "#FFD400", accent2: "#0A1F5C", mood: "education, tech, academies, corporate" },
  ink_teal_amber: { bg: "#F2EFE7", surface: "#FFFFFF", ink: "#0F3D3A", accent: "#F5A623", accent2: "#0F3D3A", mood: "editorial, masterclass, tips, premium education" },
  forest_lime: { bg: "#0E2A1F", surface: "#163A2C", ink: "#FFFFFF", accent: "#B6F23A", accent2: "#2E7D4F", mood: "startups, productivity, modern brands" },
  midnight_gold: { bg: "#0D1321", surface: "#1C2433", ink: "#FFFFFF", accent: "#E8B84A", accent2: "#C8102E", mood: "luxury, magazine covers, awards, executives" },
  cream_red: { bg: "#FFF6EE", surface: "#FFFFFF", ink: "#1B1B1B", accent: "#E8262B", accent2: "#FFC21A", mood: "agencies, printing, branding studios, bold minimal" },
  plum_rose: { bg: "#F7F1F5", surface: "#FFFFFF", ink: "#3D1B3A", accent: "#B23A7A", accent2: "#3D1B3A", mood: "fashion, beauty, women-focused brands" },
  sky_campaign: { bg: "#0B3D91", surface: "#EAF0FF", ink: "#FFFFFF", accent: "#E8262B", accent2: "#E8262B", mood: "political campaigns (blue parties), civic" },
  sage_calm: { bg: "#DDE8DD", surface: "#F4F8F4", ink: "#1F3A2B", accent: "#C2185B", accent2: "#1F3A2B", mood: "webinars, wellness, realtors, soft professional" },
};
export const paletteCatalog = () => Object.entries(PALETTES).map(([id, p]) => `- ${id}: bg ${p.bg}, surface ${p.surface}, ink ${p.ink}, accent ${p.accent}, accent2 ${p.accent2} — ${p.mood}`).join("\n");
export const pairCatalog = () => Object.entries(PAIRS).map(([id, p]) => `- ${id}: ${p.d.f} + ${p.b.f} — ${p.note}`).join("\n");

// ---------- brand colour enforcement ----------
const sat = (c: string) => { const [r, g, b] = hex(c); return Math.max(r, g, b) - Math.min(r, g, b); };
const dist = (a: string, b: string) => { const x = hex(a), y = hex(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };
const neutral = (c: string) => sat(c) < 28;
/** Keeps a palette inside the client's brand colours (plus neutrals). Never lets off-brand hues through. */
export function enforceBrand(P: Palette, brand: string[]): Palette {
  const B = [...new Set(brand.filter((c) => /^#[0-9a-f]{6}$/i.test(c)).map((c) => c.toUpperCase()))];
  if (!B.length) return P;
  const onBrand = (c: string) => neutral(c) || B.some((b) => dist(b, c) < 48);
  const vivid = [...B].sort((a, b) => sat(b) - sat(a));
  const out = { ...P };
  if (!onBrand(out.bg)) out.bg = sat(out.bg) > 60 ? B[0] : mix(B[0], "#ffffff", 0.9);
  if (!onBrand(out.accent) || dist(out.accent, out.bg) < 60) out.accent = vivid.find((c) => dist(c, out.bg) > 80) || (isDark(out.bg) ? "#ffffff" : vivid[0]);
  if (!onBrand(out.accent2 || "")) out.accent2 = B.find((c) => c !== out.accent && dist(c, out.bg) > 60) || mix(vivid[0], "#000000", 0.4);
  if (!onBrand(out.surface)) out.surface = isDark(out.bg) ? mix(out.bg, "#ffffff", 0.08) : "#ffffff";
  if (!neutral(out.ink) && !B.some((b) => dist(b, out.ink) < 48)) out.ink = isDark(out.bg) ? "#ffffff" : "#111111";
  return out;
}

/** Registers the client's own brand fonts as the "brand" type pair (used by every option when known). */
export function setBrandPair(display: { f: string; w: number }, body: { f: string; w: number; bw: number }) {
  const condensed = /condensed|anton|bebas|oswald|league gothic|compressed/i.test(display.f);
  const serif = /serif|playfair|garamond|lora|merriweather|fraunces|didot|bodoni/i.test(display.f) && !/sans/i.test(display.f);
  PAIRS.brand = { d: display, b: body, upper: condensed, track: condensed ? 0 : serif ? -0.02 : -0.03, lh: condensed ? 0.95 : 1.04, note: "the client's own brand fonts" };
}
