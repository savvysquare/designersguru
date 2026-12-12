// Guru DIY engine. Users write a plain-language BRIEF (never a "prompt"): notes, links, documents and images in one box.
// An AI art director reads everything, polishes the copy and picks 4 directions from the inspiration base. For each option an
// artwork is painted (no text), then an AI designer lays out the finished design as SVG: crisp type, the client's logo/photos,
// embedded fonts. Free setup: GEMINI_API_KEY (Google AI Studio, free tier) + CLOUDFLARE_ACCOUNT_ID & CLOUDFLARE_API_TOKEN
// (Workers AI free 10,000 neurons/day, FLUX.2 klein). Optional premium brain: ANTHROPIC_API_KEY with DIY_BRAIN=claude.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { encode as b64 } from "https://deno.land/std@0.168.0/encoding/base64.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import JSZip from "https://esm.sh/jszip@3.10.1";
import { DIY_FONTS, DIY_FORMATS, DIY_STYLES } from "../_shared/diy-styles.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

// Free Gemini models, best first. When one hits its daily/minute quota we move to the next (separate quotas).
const GEMINI_PLANNERS = ["gemini-3.8-flash", "gemini-3.6-flash", "gemini-4-hydrogen", "gemini-3-flash-preview", "gemini-3.5-flash-lite", "gemini-2.5-flash-lite"];
const GEMINI_DESIGNERS = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3-flash-preview", "gemini-2.5-flash-lite"];
const CLAUDE_MODEL = "claude-sonnet-5-5";
const ART_MODEL = "@cf/black-forest-labs/flux-2-klein-4b"; // Apache-2.0, commercial use OK
const DAILY_LIMIT = 6; // design runs per visitor per day (each run = 4 options)
const BUCKET = "brief-uploads";

const clip = (v: unknown, n = 400) => (typeof v === "string" ? v.trim().slice(0, n) : "");

class EngineError extends Error { constructor(msg: string, public code: "setup" | "credit" | "busy" | "other") { super(msg); } }

async function sha(s: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("").slice(0, 16);
}

// ---------- One interface over Gemini (free) and Claude (premium) ----------
type Part = { text: string } | { media: { mime: string; data: string } };
type Brain = { kind: "gemini" | "claude"; key: string };

function pickBrain(): Brain {
  const gemini = Deno.env.get("GEMINI_API_KEY"), claude = Deno.env.get("ANTHROPIC_API_KEY");
  if (claude && (Deno.env.get("DIY_BRAIN") === "claude" || !gemini)) return { kind: "claude", key: claude };
  if (gemini) return { kind: "gemini", key: gemini };
  throw new EngineError("No AI key configured", "setup");
}

async function timed(url: string, init: RequestInit, ms: number) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try { return await fetch(url, { ...init, signal: ctl.signal }); } finally { clearTimeout(t); }
}

async function gemini(key: string, models: string[], system: string, parts: Part[], o: { json?: boolean; maxTokens: number; timeoutMs: number }) {
  let last: unknown = new EngineError("busy", "busy");
  for (const model of models) {
    try {
      const r = await timed(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST", headers: { "x-goog-api-key": key, "content-type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: "user", parts: parts.map((p) => ("text" in p ? { text: p.text } : { inline_data: { mime_type: p.media.mime, data: p.media.data } })) }],
          generationConfig: { maxOutputTokens: o.maxTokens, temperature: 0.9, ...(o.json ? { responseMimeType: "application/json" } : {}) },
        }),
      }, o.timeoutMs);
      if (!r.ok) {
        const t = await r.text();
        console.error("gemini", model, r.status, t.slice(0, 300));
        if (r.status === 400 && /API key/i.test(t)) throw new EngineError("bad key", "setup");
        last = new EngineError(`gemini ${r.status}`, r.status === 429 ? "busy" : "other");
        continue; // quota, overload or unknown model → next model
      }
      const data = await r.json();
      const text = (data?.candidates?.[0]?.content?.parts || []).map((x: { text?: string }) => x.text || "").join("");
      if (text) return text;
    } catch (e) { if (e instanceof EngineError && e.code === "setup") throw e; last = e; }
  }
  throw last;
}

async function claudeCall(key: string, system: string, parts: Part[], o: { maxTokens: number; timeoutMs: number }) {
  const r = await timed("https://api.anthropic.com/v1/messages", {
    method: "POST", headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({
      model: CLAUDE_MODEL, max_tokens: o.maxTokens, system,
      messages: [{ role: "user", content: parts.map((p) => ("text" in p ? { type: "text", text: p.text } : p.media.mime === "application/pdf" ? { type: "document", source: { type: "base64", media_type: p.media.mime, data: p.media.data } } : { type: "image", source: { type: "base64", media_type: p.media.mime, data: p.media.data } })) }],
    }),
  }, o.timeoutMs);
  if (!r.ok) {
    const t = await r.text();
    console.error("anthropic", r.status, t.slice(0, 300));
    if (r.status === 401 || r.status === 403) throw new EngineError("auth", "setup");
    if (/credit balance|billing/i.test(t)) throw new EngineError("credit", "credit");
    throw new EngineError(`anthropic ${r.status}`, r.status === 429 || r.status >= 500 ? "busy" : "other");
  }
  const data = await r.json();
  return (data?.content || []).filter((c: { type: string }) => c.type === "text").map((c: { text: string }) => c.text).join("");
}

const think = (b: Brain, role: "plan" | "design", system: string, parts: Part[]) =>
  b.kind === "claude"
    ? claudeCall(b.key, system + (role === "plan" ? "\nReply with the JSON only." : ""), parts, { maxTokens: role === "plan" ? 5000 : 12000, timeoutMs: role === "plan" ? 55_000 : 110_000 })
    : gemini(b.key, role === "plan" ? GEMINI_PLANNERS : GEMINI_DESIGNERS, system, parts, { json: role === "plan", maxTokens: role === "plan" ? 8000 : 16000, timeoutMs: role === "plan" ? 50_000 : 90_000 });

function parseJson<T>(text: string): T {
  const t = text.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "");
  return JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1));
}

// ---------- Artwork (Cloudflare Workers AI, FLUX.2 klein — free daily allowance) ----------
const artEnabled = () => !!(Deno.env.get("CLOUDFLARE_ACCOUNT_ID") && Deno.env.get("CLOUDFLARE_API_TOKEN"));

async function paint(prompt: string, w: number, h: number): Promise<string | null> {
  const scale = Math.min(1, 1024 / Math.max(w, h));
  const form = new FormData();
  form.append("prompt", `${prompt}. Absolutely no text, letters, numbers, logos or watermarks anywhere in the image.`);
  form.append("width", String(Math.round((w * scale) / 16) * 16));
  form.append("height", String(Math.round((h * scale) / 16) * 16));
  try {
    const r = await timed(`https://api.cloudflare.com/client/v4/accounts/${Deno.env.get("CLOUDFLARE_ACCOUNT_ID")}/ai/run/${ART_MODEL}`, {
      method: "POST", headers: { Authorization: `Bearer ${Deno.env.get("CLOUDFLARE_API_TOKEN")}` }, body: form,
    }, 40_000);
    if (!r.ok) { console.error("cloudflare art", r.status, (await r.text()).slice(0, 300)); return null; }
    const data = await r.json();
    const img = data?.result?.image as string | undefined;
    return img ? (img.startsWith("data:") ? img : `data:image/jpeg;base64,${img}`) : null;
  } catch (e) { console.error("cloudflare art", e); return null; }
}

type Copy = { brand: string; headline: string; subline: string; details: string[]; cta: string };
type Role = { name: string; role: "logo" | "photo" | "reference" | "ignore" };
type Option = { style_id: string; title: string; why: string; spec: string; art?: string | null };
type Plan = { copy: Copy; assets?: Role[]; options: Option[] };

const FONT_LIST = Object.entries(DIY_FONTS).map(([f, w]) => `${f} (${w.replaceAll(";", "/")})`).join(", ");

function artDirectorSystem(category: string, art: boolean) {
  const f = DIY_FORMATS[category];
  const library = DIY_STYLES.map((s) => `- ${s.id} — ${s.name}: ${s.look}. Palette: ${s.palette}. Type: ${s.type}. Layout: ${s.layout}. Best for: ${s.bestFor.join(", ")}`).join("\n");
  return `You are the senior art director at Guru Designers, an award-level studio in Nigeria. A client dropped everything they have into one box — rough notes, any spelling, links, documents and images. That is their BRIEF (not a prompt — most clients cannot describe design well). Read all of it, extract what matters (brand, offer, audience, details, colours, tone) and ignore noise. Every design decision is yours. They must love at least one of four options on the first try, with no back-and-forth.

Deliverable: ${f.brief}. Canvas: ${f.w}×${f.h}px. ${art ? "Designs combine ONE optional AI-generated artwork per option (a photo or illustration with no text) with crisp vector typography, shapes and the client's own logo/photos layered on top." : "Designs are built as vector graphics (shapes, gradients, patterns, vector illustration and typography) plus any photos/logo the client attached. There is no AI photography, so never plan a design that depends on photos the client did not supply."}

1. COPY — Rewrite their words into flawless, short, persuasive marketing copy. Fix spelling and grammar. Keep names, prices, dates, phone numbers, handles and addresses EXACTLY as given; never invent contact details, prices or dates. Headline max 7 words. Less text looks more premium. For a logo, copy is just the brand name (and tagline if given).
2. DIRECTIONS — Choose FOUR clearly different directions from the inspiration base that genuinely fit this business, audience and occasion. Option 1 is your safest, most on-target pick; option 4 your boldest. If they uploaded past designs, make one option clearly evolve their existing style. Honour any requested mood in at least two options. Use the client's colours / logo colours when given.
3. ASSETS — Give every attached image (img1, img2 …) a role: logo, photo (place it), reference (taste only) or ignore. If a logo is present, the designs must use it and take colours from it unless the client asked otherwise.
4. SPECS — For each option write a precise spec a designer can execute without guessing: layout zones with rough coordinates, palette as hex codes, fonts ONLY from this list: ${FONT_LIST}; sizes and weights, graphic motifs, where the logo/photos go (refer to them as asset:imgN), and every piece of text in double quotes exactly as it must appear.${art ? `\n5. ART — For each option set \"art\" to a detailed image-model prompt (subject, setting, lighting, camera/illustration style, colour palette) for the artwork that makes the design beautiful, explicitly with NO text, NO letters, NO logos, NO watermark, and composed to leave clean empty space where the headline and details will sit; the spec must say where asset:art goes (usually full-bleed background, or inside a frame/shape). Set art to null for pure typographic/vector or logo designs (logos must be vector, never use art).` : ""}

Inspiration base (pick by id):
${library}

Reply with JSON only, exactly this shape:
{"copy":{"brand":"","headline":"","subline":"","details":[""],"cta":""},"assets":[{"name":"img1","role":"logo|photo|reference|ignore"}],"options":[{"style_id":"","title":"2–4 words","why":"one short sentence","spec":"full spec"${art ? ',"art":"prompt or null"' : ""}}]} with exactly 4 options.`;
}

function designerSystem(category: string) {
  const f = DIY_FORMATS[category];
  return `You are a world-class graphic designer who designs directly in SVG code. Output ONE complete, finished, award-quality SVG and nothing else — no explanation, no markdown fences.

Hard rules:
- Root: <svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${f.w}" height="${f.h}" viewBox="0 0 ${f.w} ${f.h}">. Fill the whole canvas with a background first.
- Fonts: ONLY ${FONT_LIST}. Write font-family like font-family="'Bebas Neue', sans-serif" and only the listed weights. They are embedded automatically.
- Text must fit: break lines yourself with <tspan x=".." dy="..">. Estimate width per character ≈ 0.58×font-size (sans), 0.42×font-size (Bebas Neue/Anton), 0.5×font-size (serif). Keep every line at least 6% inside the canvas edges. Never let text overlap other text or important shapes.
- Images: available ONLY as the asset:… hrefs listed in the message (asset:art = the artwork made for this design; asset:imgN = the client's files). Artwork: <image href="asset:art" … preserveAspectRatio="xMidYMid slice"/>, full-bleed or clipped into a shape, and add gradient scrims or solid panels so every piece of text has strong contrast. Logo: <image href="asset:imgN" x y width height preserveAspectRatio="xMidYMid meet"/>; for photos use preserveAspectRatio="xMidYMid slice" inside a clipPath for clean crops. Never distort, recolour or redraw a supplied logo. Never reference any other URL.
- Make it rich and professional: real hierarchy, a clear focal point, balanced spacing on a grid, gradients, subtle shadows/grain via filters, patterns and vector illustration where they serve the idea. No clip-art feel, no lorem ipsum, no placeholder boxes, no watermark, no border around the canvas.
- Spell every piece of text exactly as given in the spec. Nothing else may be written.
- No <script>, no event attributes, no <foreignObject>, no external resources. Keep the code lean (under ~350 lines).`;
}

// ---------- Post-processing: sanitise, embed assets and fonts ----------
function sanitise(svg: string) {
  return svg
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*')/gi, "")
    .replace(/(href\s*=\s*["'])(?!asset:|#|data:image\/)[^"']*(["'])/gi, "$1#$2");
}

async function toDataUri(url: string) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`asset ${r.status}`);
  const type = r.headers.get("content-type") || "image/png";
  return `data:${type};base64,${b64(new Uint8Array(await r.arrayBuffer()))}`;
}

const fontCache = new Map<string, string>();
async function fontFaces(family: string, weights: string) {
  const cacheKey = `${family}:${weights}`;
  if (fontCache.has(cacheKey)) return fontCache.get(cacheKey)!;
  const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${encodeURIComponent(family).replace(/%20/g, "+")}:wght@${weights}&display=swap`, {
    headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36" },
  })).text();
  // Keep only the Latin subset of each weight.
  const blocks = css.split("/* ").filter((b) => b.startsWith("latin */"));
  const faces = await Promise.all(blocks.map(async (b) => {
    const url = /url\((https:[^)]+\.woff2)\)/.exec(b)?.[1];
    const weight = /font-weight:\s*(\d+)/.exec(b)?.[1] || "400";
    if (!url) return "";
    const data = b64(new Uint8Array(await (await fetch(url)).arrayBuffer()));
    return `@font-face{font-family:'${family}';font-style:normal;font-weight:${weight};src:url(data:font/woff2;base64,${data}) format('woff2');}`;
  }));
  const out = faces.join("");
  fontCache.set(cacheKey, out);
  return out;
}

async function finalise(raw: string, assets: Record<string, string>) {
  const m = /<svg[\s\S]*<\/svg>/i.exec(raw);
  if (!m) throw new Error("no svg");
  let svg = sanitise(m[0]);
  for (const [name, dataUri] of Object.entries(assets)) svg = svg.replaceAll(`asset:${name}`, dataUri);
  svg = svg.replace(/href\s*=\s*["']asset:[a-z0-9]+["']/gi, 'href="#"'); // any asset the client didn't supply
  const used = Object.keys(DIY_FONTS).filter((f) => svg.includes(f));
  const css = (await Promise.all(used.map((f) => fontFaces(f, DIY_FONTS[f]).catch(() => "")))).join("");
  if (css) svg = svg.replace(/<svg([^>]*)>/i, `<svg$1><defs><style>${css}</style></defs>`);
  if (!/xmlns:xlink/.test(svg)) svg = svg.replace(/<svg/i, '<svg xmlns:xlink="http://www.w3.org/1999/xlink"');
  return svg;
}

// ---------- Reading what the client dropped in ----------
async function fetchWithTimeout(url: string, ms = 8000) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try { return await fetch(url, { signal: ctl.signal, redirect: "follow", headers: { "User-Agent": "Mozilla/5.0 (compatible; GuruDesignersBot/1.0; +https://designers.guru)" } }); }
  finally { clearTimeout(t); }
}

const htmlToText = (html: string) => {
  const title = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1]?.trim() || "";
  const desc = /<meta[^>]+(?:name|property)=["'](?:og:)?description["'][^>]+content=["']([^"']*)/i.exec(html)?.[1] || "";
  const body = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<noscript[\s\S]*?<\/noscript>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
  return `${title ? `Title: ${title}\n` : ""}${desc ? `Description: ${desc}\n` : ""}${body.slice(0, 4000)}`;
};

function isPublicUrl(raw: string) {
  try {
    const u = new URL(raw);
    if (!/^https?:$/.test(u.protocol)) return false;
    const h = u.hostname.toLowerCase();
    return !(h === "localhost" || h.endsWith(".local") || h.endsWith(".internal") || /^(127\.|10\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h) || h.includes(":") || h === "metadata.google.internal");
  } catch { return false; }
}

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp"];
type InFile = { url: string; name: string; type: string };
type Img = { name: string; mime: string; data: string };

async function fetchMedia(url: string, max = 9_000_000) {
  const r = await fetchWithTimeout(url, 12000);
  if (!r.ok) throw new Error(`fetch ${r.status}`);
  const bytes = new Uint8Array(await r.arrayBuffer());
  if (bytes.length > max) throw new Error("too large");
  return { mime: (r.headers.get("content-type") || "").split(";")[0].trim(), data: b64(bytes), bytes };
}

async function readDoc(f: InFile): Promise<Part | null> {
  const n = f.name.toLowerCase();
  try {
    const m = await fetchMedia(f.url);
    if (f.type === "application/pdf" || n.endsWith(".pdf")) return { media: { mime: "application/pdf", data: m.data } };
    if (n.endsWith(".docx")) {
      const zip = await JSZip.loadAsync(m.bytes);
      const xml = (await zip.file("word/document.xml")?.async("string")) || "";
      return { text: `Document "${f.name}":\n${xml.replace(/<\/w:p>/g, "\n").replace(/<[^>]+>/g, "").replace(/\n{3,}/g, "\n\n").trim().slice(0, 8000)}` };
    }
    return { text: `Document "${f.name}":\n${new TextDecoder().decode(m.bytes).slice(0, 8000)}` };
  } catch { return null; }
}

async function readLink(url: string): Promise<{ text?: string; image?: { mime: string; data: string } }> {
  if (!isPublicUrl(url)) return { text: `Link ${url}: not a public web address.` };
  try {
    const r = await fetchWithTimeout(url);
    if (!r.ok) return { text: `Link ${url}: could not be opened (${r.status}).` };
    const type = (r.headers.get("content-type") || "").split(";")[0].trim();
    if (IMAGE_TYPES.includes(type)) {
      const bytes = new Uint8Array(await r.arrayBuffer());
      return bytes.length > 4_500_000 ? { text: `Link ${url}: image too large to use.` } : { image: { mime: type, data: b64(bytes) } };
    }
    if (type.includes("html") || type.startsWith("text/")) return { text: `From the link ${url}:\n${htmlToText(await r.text())}` };
    return { text: `Link ${url}: (${type || "unknown"} file, not readable)` };
  } catch { return { text: `Link ${url}: could not be opened.` }; }
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const brain = pickBrain();
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const body = await req.json().catch(() => ({}));

    const category = clip(body.category, 20);
    const format = DIY_FORMATS[category];
    if (!format) return json({ error: "Pick what you'd like designed." }, 400);
    const text = clip(body.text, 8000);
    const uploadPrefix = `${Deno.env.get("SUPABASE_URL")}/storage/v1/object/public/${BUCKET}/diy/uploads/`;
    const files: InFile[] = (Array.isArray(body.files) ? body.files : [])
      .filter((f: InFile) => f && typeof f.url === "string" && f.url.startsWith(uploadPrefix))
      .slice(0, 12).map((f: InFile) => ({ url: f.url, name: clip(f.name, 120) || "file", type: clip(f.type, 80) }));
    const variationOf = body.variationOf && typeof body.variationOf === "object" ? { title: clip(body.variationOf.title, 60), spec: clip(body.variationOf.spec, 6000), art: clip(body.variationOf.art, 1500) } : null;
    if (!variationOf && !text && !files.length) return json({ error: "Drop in a few words, a link or a file so we know what to design." }, 400);

    // Fair-use limit per visitor per day.
    const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "anon";
    const day = new Date().toISOString().slice(0, 10);
    const who = await sha(ip + day);
    const { data: used } = await db.storage.from(BUCKET).list(`diy/usage/${day}`, { search: who, limit: 50 });
    if ((used?.length || 0) >= DAILY_LIMIT) return json({ error: `You've used today's ${DAILY_LIMIT} free design runs. Come back tomorrow, or let a Guru designer take it from here.`, limit: true }, 429);

    // Gather everything the client dropped in.
    const imgFiles = files.filter((f) => IMAGE_TYPES.includes(f.type)).slice(0, 6);
    const docFiles = files.filter((f) => !f.type.startsWith("image/")).slice(0, 4);
    const links = variationOf ? [] : [...new Set((text.match(/https?:\/\/[^\s<>"')\]]+/g) || []).map((u) => u.replace(/[.,;:!?]+$/, "")))].slice(0, 3);
    const [imgData, docParts, linkResults] = await Promise.all([
      Promise.all(imgFiles.map((f) => fetchMedia(f.url, 5_000_000).catch(() => null))),
      Promise.all(docFiles.map(readDoc)),
      Promise.all(links.map(readLink)),
    ]);
    const imgs: Img[] = [];
    imgData.forEach((m) => { if (m && IMAGE_TYPES.includes(m.mime)) imgs.push({ name: `img${imgs.length + 1}`, mime: m.mime, data: m.data }); });
    for (const l of linkResults) if (l.image && imgs.length < 8) imgs.push({ name: `img${imgs.length + 1}`, ...l.image });
    const art = artEnabled();

    // 1) Art direction
    let plan: Plan;
    if (variationOf?.spec) {
      plan = {
        copy: body.copy || { brand: "", headline: "", subline: "", details: [], cta: "" },
        assets: Array.isArray(body.roles) ? body.roles : [],
        options: [1, 2, 3, 4].map((n) => ({
          style_id: "variation", title: `${variationOf.title} · take ${n}`, why: "A fresh take on the option you picked.", art: variationOf.art || null,
          spec: `${variationOf.spec}\n\nThis is take ${n} of 4: keep the same direction, palette family, fonts and exact text, but create a fresh composition${n > 2 ? " with a different focal point and graphic motif" : " with different accent details"}. It must be just as polished.`,
        })),
      };
    } else {
      const parts: Part[] = [{ text: `The client wants a ${format.label}. Everything they dropped in:\n\n"""\n${text || "(no text — work from the files)"}\n"""\n\n${imgs.length ? `Images attached, in order: ${imgs.map((i) => i.name).join(", ")}.` : "No images attached."}` }];
      imgs.forEach((i) => { parts.push({ text: `${i.name}:` }); parts.push({ media: { mime: i.mime, data: i.data } }); });
      for (const d of docParts) if (d) parts.push(d);
      for (const l of linkResults) if (l.text) parts.push({ text: l.text });
      plan = parseJson<Plan>(await think(brain, "plan", artDirectorSystem(category, art), parts));
      if (!plan?.options?.length) throw new Error("art director returned no options");
      plan.options = plan.options.slice(0, 4);
    }

    // 2) Paint + design all four in parallel
    const roles = (plan.assets || []).filter((a) => imgs.some((i) => i.name === a.name));
    const placeable = roles.filter((a) => a.role === "logo" || a.role === "photo");
    const id = crypto.randomUUID();
    const results = await Promise.allSettled(plan.options.map(async (o, i) => {
      const artUri = art && o.art && category !== "logo" ? await paint(o.art, format.w, format.h) : null;
      const assets: Record<string, string> = Object.fromEntries(placeable.map((a) => { const im = imgs.find((x) => x.name === a.name)!; return [a.name, `data:${im.mime};base64,${im.data}`]; }));
      if (artUri) assets.art = artUri;
      const listed = [artUri ? "asset:art (the artwork for this design)" : "", ...placeable.map((a) => `asset:${a.name} (${a.role})`)].filter(Boolean);
      const parts: Part[] = [{ text: `Design this ${format.label} (${format.w}×${format.h}).\n\nDirection: ${o.title}\n\nSpec:\n${o.spec}\n\n${listed.length ? `Images you may place: ${listed.join(", ")}. They are shown below.` : "No images to place — design with vector graphics and type only."}${!artUri && o.art ? "\nThe planned artwork is unavailable, so replace it with a rich vector treatment in the same palette." : ""}` }];
      if (artUri) { parts.push({ text: "asset:art:" }); parts.push({ media: { mime: "image/jpeg", data: artUri.split(",")[1] } }); }
      for (const a of placeable) { const im = imgs.find((x) => x.name === a.name)!; parts.push({ text: `asset:${a.name} (${a.role}):` }); parts.push({ media: { mime: im.mime, data: im.data } }); }
      const svg = await finalise(await think(brain, "design", designerSystem(category), parts), assets);
      const path = `diy/results/${day}/${id}/${i + 1}.svg`;
      const { error } = await db.storage.from(BUCKET).upload(path, new Blob([svg], { type: "image/svg+xml" }), { contentType: "image/svg+xml", upsert: true });
      if (error) throw error;
      return { title: o.title, why: o.why, style: o.style_id, spec: o.spec, art: o.art || null, url: db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl, w: format.w, h: format.h };
    }));
    const options = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
    if (!options.length) {
      const reason = results.find((r) => r.status === "rejected") as PromiseRejectedResult | undefined;
      throw reason?.reason instanceof EngineError ? reason.reason : new Error("no designs");
    }

    const manifest = { id, at: new Date().toISOString(), brain: brain.kind, art, category, text, files, links, roles, copy: plan.copy, options: options.map(({ spec: _s, ...o }) => o) };
    await Promise.all([
      db.storage.from(BUCKET).upload(`diy/jobs/${day}/${id}.json`, new Blob([JSON.stringify(manifest)], { type: "application/json" }), { upsert: true }),
      db.storage.from(BUCKET).upload(`diy/usage/${day}/${who}-${id}.txt`, new Blob(["1"]), { upsert: true }),
    ]);

    return json({ id, copy: plan.copy, roles, options, remaining: Math.max(0, DAILY_LIMIT - (used?.length || 0) - 1) });
  } catch (e) {
    console.error("diy-design", e);
    const code = e instanceof EngineError ? e.code : "other";
    if (code === "busy") return json({ error: "Lots of people are designing right now. Please try again in a minute." }, 429);
    if (code === "credit" || code === "setup") return json({ error: "Our design engine is taking a short break." }, 503);
    return json({ error: "We couldn't finish your designs this time." }, 500);
  }
});
