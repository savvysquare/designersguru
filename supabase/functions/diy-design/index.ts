// Guru DIY engine, powered by Claude (Anthropic API).
// Users write a plain-language BRIEF (never a "prompt"). Claude, as art director, polishes the copy
// and picks 4 distinct directions from the inspiration base; then four Claude designers each build a
// finished design as SVG in parallel. Logos, photos and fonts are embedded so every file renders
// identically everywhere and stays editable and print-ready.
// Secret required: ANTHROPIC_API_KEY (Lovable → Cloud → Secrets).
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

const ANTHROPIC = "https://api.anthropic.com/v1/messages";
const ART_DIRECTOR_MODEL = "claude-sonnet-5-5";
const DESIGNER_MODEL = "claude-sonnet-5-5";
const DAILY_LIMIT = 6; // design runs per visitor per day (each run = 4 options)
const BUCKET = "brief-uploads";

const clip = (v: unknown, n = 400) => (typeof v === "string" ? v.trim().slice(0, n) : "");
const urls = (v: unknown, n: number) => (Array.isArray(v) ? v.filter((u) => typeof u === "string" && /^https:\/\//.test(u)).slice(0, n) : []);

class EngineError extends Error { constructor(msg: string, public code: "setup" | "credit" | "busy" | "other") { super(msg); } }

async function sha(s: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("").slice(0, 16);
}

async function claude(key: string, body: Record<string, unknown>, timeoutMs: number) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(ANTHROPIC, {
      method: "POST", signal: ctl.signal,
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!r.ok) {
      const text = await r.text();
      console.error("anthropic", r.status, text.slice(0, 500));
      if (r.status === 401 || r.status === 403) throw new EngineError("auth", "setup");
      if (/credit balance|billing/i.test(text)) throw new EngineError("credit", "credit");
      if (r.status === 429 || r.status === 529 || r.status >= 500) throw new EngineError("busy", "busy");
      throw new EngineError(`anthropic ${r.status}`, "other");
    }
    return await r.json();
  } finally { clearTimeout(t); }
}

const imageBlock = (url: string) => ({ type: "image", source: { type: "url", url } });

type Copy = { brand: string; headline: string; subline: string; details: string[]; cta: string };
type Role = { name: string; role: "logo" | "photo" | "reference" | "ignore" };
type Plan = { copy: Copy; assets?: Role[]; options: { style_id: string; title: string; why: string; spec: string }[] };

const PLAN_TOOL = {
  name: "design_plan",
  description: "The final copy and four distinct design directions, each with a complete spec for a designer.",
  input_schema: {
    type: "object",
    properties: {
      copy: {
        type: "object",
        properties: { brand: { type: "string" }, headline: { type: "string" }, subline: { type: "string" }, details: { type: "array", items: { type: "string" } }, cta: { type: "string" } },
        required: ["brand", "headline", "subline", "details", "cta"],
      },
      assets: {
        type: "array", description: "Role of every attached image (img1, img2 …): logo = the client's logo, photo = to be placed in the design, reference = taste/inspiration only, ignore = irrelevant",
        items: { type: "object", properties: { name: { type: "string" }, role: { type: "string", enum: ["logo", "photo", "reference", "ignore"] } }, required: ["name", "role"] },
      },
      options: {
        type: "array", minItems: 4, maxItems: 4,
        items: {
          type: "object",
          properties: {
            style_id: { type: "string" },
            title: { type: "string", description: "2–4 word name the client sees" },
            why: { type: "string", description: "one short sentence on why this suits their audience" },
            spec: { type: "string", description: "complete, specific design spec: composition, hierarchy, palette as hex codes, fonts (from the allowed list) with weights and sizes, graphic elements, how to use the logo/photos, and every piece of text exactly" },
          },
          required: ["style_id", "title", "why", "spec"],
        },
      },
    },
    required: ["copy", "assets", "options"],
  },
};

const FONT_LIST = Object.entries(DIY_FONTS).map(([f, w]) => `${f} (${w.replaceAll(";", "/")})`).join(", ");

function artDirectorSystem(category: string) {
  const f = DIY_FORMATS[category];
  const library = DIY_STYLES.map((s) => `- ${s.id} — ${s.name}: ${s.look}. Palette: ${s.palette}. Type: ${s.type}. Layout: ${s.layout}. Best for: ${s.bestFor.join(", ")}`).join("\n");
  return `You are the senior art director at Guru Designers, an award-level studio in Nigeria. A client dropped everything they have into one box — rough notes, any spelling, links, documents and images. That is their BRIEF (not a prompt — most clients cannot describe design well). Read all of it, extract what matters (brand, offer, audience, details, colours, tone) and ignore noise. Every design decision is yours. They must love at least one of four options on the first try, with no back-and-forth.

Deliverable: ${f.brief}. Canvas: ${f.w}×${f.h}px. Designs are built as vector graphics (shapes, gradients, patterns, vector illustration and typography) plus any photos/logo the client attached. There is no AI photography, so never plan a design that depends on photos the client did not supply.

1. COPY — Rewrite their words into flawless, short, persuasive marketing copy. Fix spelling and grammar. Keep names, prices, dates, phone numbers, handles and addresses EXACTLY as given; never invent contact details, prices or dates. Headline max 7 words. Less text looks more premium. For a logo, copy is just the brand name (and tagline if given).
2. DIRECTIONS — Choose FOUR clearly different directions from the inspiration base that genuinely fit this business, audience and occasion. Option 1 is your safest, most on-target pick; option 4 your boldest. If they uploaded past designs, make one option clearly evolve their existing style. Honour any requested mood in at least two options. Use the client's colours / logo colours when given.
3. ASSETS — Give every attached image (img1, img2 …) a role: logo, photo (place it), reference (taste only) or ignore. If a logo is present, the designs must use it and take colours from it unless the client asked otherwise.
4. SPECS — For each option write a precise spec a designer can execute without guessing: layout zones with rough coordinates, palette as hex codes, fonts ONLY from this list: ${FONT_LIST}; sizes and weights, graphic motifs, where the logo/photos go (refer to them as asset:imgN), and every piece of text in double quotes exactly as it must appear.

Inspiration base (pick by id):
${library}`;
}

function designerSystem(category: string) {
  const f = DIY_FORMATS[category];
  return `You are a world-class graphic designer who designs directly in SVG code. Output ONE complete, finished, award-quality SVG and nothing else — no explanation, no markdown fences.

Hard rules:
- Root: <svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${f.w}" height="${f.h}" viewBox="0 0 ${f.w} ${f.h}">. Fill the whole canvas with a background first.
- Fonts: ONLY ${FONT_LIST}. Write font-family like font-family="'Bebas Neue', sans-serif" and only the listed weights. They are embedded automatically.
- Text must fit: break lines yourself with <tspan x=".." dy="..">. Estimate width per character ≈ 0.58×font-size (sans), 0.42×font-size (Bebas Neue/Anton), 0.5×font-size (serif). Keep every line at least 6% inside the canvas edges. Never let text overlap other text or important shapes.
- Images: the client's files are available ONLY as the asset:imgN hrefs listed in the message (with their role). Logo: <image href="asset:imgN" x y width height preserveAspectRatio="xMidYMid meet"/>; for photos use preserveAspectRatio="xMidYMid slice" inside a clipPath for clean crops. Never distort, recolour or redraw a supplied logo. Never reference any other URL.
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
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp"];
type InFile = { url: string; name: string; type: string };
type Img = { name: string; url?: string; data?: string; mediaType?: string };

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

async function readDoc(f: InFile): Promise<unknown | null> {
  const n = f.name.toLowerCase();
  try {
    if (f.type === "application/pdf" || n.endsWith(".pdf")) return { type: "document", source: { type: "url", url: f.url }, title: f.name };
    const r = await fetchWithTimeout(f.url, 10000);
    if (!r.ok) return null;
    if (n.endsWith(".docx")) {
      const zip = await JSZip.loadAsync(await r.arrayBuffer());
      const xml = (await zip.file("word/document.xml")?.async("string")) || "";
      const text = xml.replace(/<\/w:p>/g, "\n").replace(/<[^>]+>/g, "").replace(/\n{3,}/g, "\n\n").trim();
      return { type: "text", text: `Document "${f.name}":\n${text.slice(0, 8000)}` };
    }
    const text = await r.text();
    return { type: "text", text: `Document "${f.name}":\n${text.slice(0, 8000)}` };
  } catch { return null; }
}

/** Links in the brief: web pages become text; direct image links become images the designers can use. */
function isPublicUrl(raw: string) {
  try {
    const u = new URL(raw);
    if (!/^https?:$/.test(u.protocol)) return false;
    const h = u.hostname.toLowerCase();
    return !(h === "localhost" || h.endsWith(".local") || h.endsWith(".internal") || /^(127\.|10\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h) || h.includes(":") || h === "metadata.google.internal");
  } catch { return false; }
}

async function readLink(url: string): Promise<{ text?: string; image?: { data: string; mediaType: string } }> {
  if (!isPublicUrl(url)) return { text: `Link ${url}: not a public web address.` };
  try {
    const r = await fetchWithTimeout(url);
    if (!r.ok) return { text: `Link ${url}: could not be opened (${r.status}).` };
    const type = (r.headers.get("content-type") || "").split(";")[0].trim();
    if (IMAGE_TYPES.includes(type)) {
      const bytes = new Uint8Array(await r.arrayBuffer());
      if (bytes.length > 4_500_000) return { text: `Link ${url}: image too large to use.` };
      return { image: { data: b64(bytes), mediaType: type } };
    }
    if (type.includes("html") || type.startsWith("text/")) return { text: `From the link ${url}:\n${htmlToText(await r.text())}` };
    return { text: `Link ${url}: (${type || "unknown"} file, not readable)` };
  } catch { return { text: `Link ${url}: could not be opened.` }; }
}

const imgBlock = (i: Img) => (i.data ? { type: "image", source: { type: "base64", media_type: i.mediaType, data: i.data } } : imageBlock(i.url!));

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const KEY = Deno.env.get("ANTHROPIC_API_KEY");
    if (!KEY) throw new EngineError("ANTHROPIC_API_KEY not configured", "setup");
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const body = await req.json().catch(() => ({}));

    const category = clip(body.category, 20);
    const format = DIY_FORMATS[category];
    if (!format) return json({ error: "Pick what you'd like designed." }, 400);
    const text = clip(body.text, 8000);
    const files: InFile[] = (Array.isArray(body.files) ? body.files : [])
      .filter((f: InFile) => f && typeof f.url === "string" && f.url.startsWith(`${Deno.env.get("SUPABASE_URL")}/storage/v1/object/public/${BUCKET}/diy/uploads/`))
      .slice(0, 12).map((f: InFile) => ({ url: f.url, name: clip(f.name, 120) || "file", type: clip(f.type, 80) }));
    const variationOf = body.variationOf && typeof body.variationOf === "object" ? { title: clip(body.variationOf.title, 60), spec: clip(body.variationOf.spec, 6000) } : null;
    if (!variationOf && !text && !files.length) return json({ error: "Drop in a few words, a link or a file so we know what to design." }, 400);

    // Fair-use limit per visitor per day.
    const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "anon";
    const day = new Date().toISOString().slice(0, 10);
    const who = await sha(ip + day);
    const { data: used } = await db.storage.from(BUCKET).list(`diy/usage/${day}`, { search: who, limit: 50 });
    if ((used?.length || 0) >= DAILY_LIMIT) return json({ error: `You've used today's ${DAILY_LIMIT} free design runs. Come back tomorrow, or let a Guru designer take it from here.`, limit: true }, 429);

    // Gather everything: uploaded images, documents, and links found in the text.
    const imgs: Img[] = files.filter((f) => IMAGE_TYPES.includes(f.type)).slice(0, 6).map((f, i) => ({ name: `img${i + 1}`, url: f.url }));
    const docFiles = files.filter((f) => !f.type.startsWith("image/")).slice(0, 4);
    const links = variationOf ? [] : [...new Set((text.match(/https?:\/\/[^\s<>"')\]]+/g) || []).map((u) => u.replace(/[.,;:!?]+$/, "")))].slice(0, 3);
    const [docBlocks, linkResults] = await Promise.all([Promise.all(docFiles.map(readDoc)), Promise.all(links.map(readLink))]);
    for (const l of linkResults) if (l.image && imgs.length < 8) imgs.push({ name: `img${imgs.length + 1}`, data: l.image.data, mediaType: l.image.mediaType });

    // Images as data URIs for embedding (in parallel with the art director).
    const assetsPromise = Promise.all(imgs.map(async (i) => [i.name, i.data ? `data:${i.mediaType};base64,${i.data}` : await toDataUri(i.url!).catch(() => "#")] as const)).then(Object.fromEntries);

    // 1) Art direction
    let plan: Plan;
    if (variationOf?.spec) {
      plan = {
        copy: body.copy || { brand: "", headline: "", subline: "", details: [], cta: "" },
        assets: Array.isArray(body.roles) ? body.roles : [],
        options: [1, 2, 3, 4].map((n) => ({
          style_id: "variation", title: `${variationOf.title} · take ${n}`, why: "A fresh take on the option you picked.",
          spec: `${variationOf.spec}\n\nThis is take ${n} of 4: keep the same direction, palette family, fonts and exact text, but create a fresh composition${n > 2 ? " with a different focal point and graphic motif" : " with different accent details"}. It must be just as polished.`,
        })),
      };
    } else {
      const intro = `The client wants a ${format.label}. Everything they dropped in:\n\n"""\n${text || "(no text — work from the files)"}\n"""\n\n${imgs.length ? `Images attached, in order: ${imgs.map((i) => i.name).join(", ")}.` : "No images attached."}${docBlocks.some(Boolean) ? " Documents follow." : ""}`;
      const content: unknown[] = [{ type: "text", text: intro }];
      imgs.forEach((i) => { content.push({ type: "text", text: `${i.name}:` }); content.push(imgBlock(i)); });
      for (const d of docBlocks) if (d) content.push(d);
      for (const l of linkResults) if (l.text) content.push({ type: "text", text: l.text });
      const data = await claude(KEY, {
        model: ART_DIRECTOR_MODEL, max_tokens: 4000,
        system: artDirectorSystem(category),
        tools: [PLAN_TOOL], tool_choice: { type: "tool", name: "design_plan" },
        messages: [{ role: "user", content }],
      }, 55_000);
      plan = data?.content?.find((c: { type: string }) => c.type === "tool_use")?.input;
      if (!plan?.options?.length) throw new Error("art director returned no options");
      plan.options = plan.options.slice(0, 4);
    }

    // 2) Four designers in parallel
    const roles = (plan.assets || []).filter((a) => imgs.some((i) => i.name === a.name));
    const placeable = roles.filter((a) => a.role === "logo" || a.role === "photo");
    const assets = await assetsPromise;
    const usable: Record<string, string> = Object.fromEntries(placeable.map((a) => [a.name, assets[a.name] || "#"]));
    const note = placeable.length ? `Client files you may place: ${placeable.map((a) => `asset:${a.name} (${a.role})`).join(", ")}. They are shown below.` : "No client files to place — design with vector graphics and type only.";
    const id = crypto.randomUUID();
    const results = await Promise.allSettled(plan.options.map(async (o, i) => {
      const content: unknown[] = [{ type: "text", text: `Design this ${format.label} (${format.w}×${format.h}).\n\nDirection: ${o.title}\n\nSpec:\n${o.spec}\n\n${note}` }];
      for (const a of placeable) { const im = imgs.find((x) => x.name === a.name)!; content.push({ type: "text", text: `asset:${a.name} (${a.role}):` }); content.push(imgBlock(im)); }
      const data = await claude(KEY, { model: DESIGNER_MODEL, max_tokens: 12000, system: designerSystem(category), messages: [{ role: "user", content }] }, 110_000);
      const raw = (data?.content || []).filter((c: { type: string }) => c.type === "text").map((c: { text: string }) => c.text).join("");
      const svg = await finalise(raw, usable);
      const path = `diy/results/${day}/${id}/${i + 1}.svg`;
      const { error } = await db.storage.from(BUCKET).upload(path, new Blob([svg], { type: "image/svg+xml" }), { contentType: "image/svg+xml", upsert: true });
      if (error) throw error;
      return { title: o.title, why: o.why, style: o.style_id, spec: o.spec, url: db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl, w: format.w, h: format.h };
    }));
    const options = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
    if (!options.length) {
      const reason = results.find((r) => r.status === "rejected") as PromiseRejectedResult | undefined;
      throw reason?.reason instanceof EngineError ? reason.reason : new Error("no designs");
    }

    const manifest = { id, at: new Date().toISOString(), engine: DESIGNER_MODEL, category, text, files, links, roles, copy: plan.copy, options: options.map(({ spec: _s, ...o }) => o) };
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
