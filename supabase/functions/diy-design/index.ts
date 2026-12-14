// Guru DIY engine. Users write a plain-language BRIEF (never a "prompt"): notes, links, documents and images in one box.
// An AI art director reads everything, polishes the copy and picks 4 directions from the inspiration base. For each option an
// artwork is painted (no text), then an AI designer lays out the finished design as SVG: crisp type, the client's logo/photos,
// embedded fonts. Free setup: GEMINI_API_KEY (Google AI Studio, free tier) + CLOUDFLARE_ACCOUNT_ID & CLOUDFLARE_API_TOKEN
// (Workers AI free 10,000 neurons/day, FLUX.2 klein). Optional premium brain: ANTHROPIC_API_KEY with DIY_BRAIN=claude.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { encode as b64 } from "https://deno.land/std@0.168.0/encoding/base64.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import * as JSZip from "https://esm.sh/jszip@3.10.1";
import { initWasm, Resvg } from "https://esm.sh/@resvg/resvg-wasm@2.6.2";
import { DIY_FONTS, DIY_FORMATS, DIY_STYLES as ALL_STYLES } from "../_shared/diy-styles.ts";
// Only sleek, classy, modern directions are ever offered (loud/novelty looks are retired).
const LOUD = new Set(["neo-brutal", "tactile-collage", "gummy-3d", "dark-neon", "riso", "doodle", "brutalist", "retro", "dithered"]);
const DIY_STYLES = ALL_STYLES.filter((x) => !LOUD.has(x.id));
import { WANT } from "../_shared/diy-layouts.ts";
import { CRAFT_RULES, FORMAT_RULES, MARKETING_RULES, STRATEGY_FIELDS, STRATEGY_QA, WORD_BUDGET } from "../_shared/diy-strategy.ts";
import { BOOK_PRINCIPLES, libraryCatalog, playbookCatalog } from "../_shared/diy-library.ts";
import * as opentype from "https://esm.sh/opentype.js@1.3.4";
import { catalog, enforceBrand, renderLayout, setBrandPair, type Treatment, paletteCatalog, type Copy as LCopy, layoutFor, layoutsForFormat, normPalette, type PairId, PAIRS, pairCatalog, type Palette, setMeasurer } from "../_shared/diy-layouts.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

// Free Gemini models, best first. When one hits its daily/minute quota we move to the next (separate quotas).
const GEMINI_PLANNERS = ["gemini-4-hydrogen", "gemini-3.6-flash", "gemini-3-flash-preview", "gemini-3.8-flash", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite"];
const GEMINI_DESIGNERS = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3-flash-preview"];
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

let lastArtError = "";
async function paint(prompt: string, w: number, h: number): Promise<string | null> {
  if (!artEnabled()) return null;
  const scale = Math.min(1, 1024 / Math.max(w, h));
  const form = new FormData();
  form.append("prompt", `${prompt}. Absolutely no text, letters, numbers, logos or watermarks anywhere in the image.`);
  form.append("width", String(Math.round((w * scale) / 16) * 16));
  form.append("height", String(Math.round((h * scale) / 16) * 16));
  try {
    const r = await timed(`https://api.cloudflare.com/client/v4/accounts/${Deno.env.get("CLOUDFLARE_ACCOUNT_ID")}/ai/run/${ART_MODEL}`, {
      method: "POST", headers: { Authorization: `Bearer ${Deno.env.get("CLOUDFLARE_API_TOKEN")}` }, body: form,
    }, 40_000);
    if (!r.ok) { lastArtError = `cloudflare ${r.status}: ${(await r.text()).slice(0, 200)}`; console.error(lastArtError); return null; }
    const data = await r.json();
    const img = (data?.result?.image ?? data?.image) as string | undefined;
    if (!img) { lastArtError = `cloudflare: no image in response ${JSON.stringify(data).slice(0, 160)}`; return null; }
    return img.startsWith("data:") ? img : `data:image/${img.startsWith("iVBOR") ? "png" : "jpeg"};base64,${img}`;
  } catch (e) { lastArtError = `cloudflare: ${String(e)}`; console.error(lastArtError); return null; }
}

/** Real stock photography, free for commercial use. Tries Pexels (PEXELS_API_KEY) → Pixabay (PIXABAY_API_KEY) → Openverse (CC0/public domain, no key). */
async function fetchImage(url: string, max = 6_000_000) {
  const img = await timed(url, { headers: { "User-Agent": "GuruDesignersDIY/1.0 (+https://designers.guru)" } }, 15_000);
  if (!img.ok) return null;
  const type = (img.headers.get("content-type") || "image/jpeg").split(";")[0];
  if (!/^image\/(jpeg|png|webp)$/.test(type)) return null;
  const bytes = new Uint8Array(await img.arrayBuffer());
  return bytes.length > max ? null : `data:${type};base64,${b64(bytes.buffer)}`;
}
const LOCAL_TAG = /afric|nigeria|black|ghana|kenya|afro|lagos|yoruba|igbo|hausa/i;
type Cand = { preview: string; full: string; tags?: string };
/** Several real stock candidates (preview + full URL) so a photo editor can cast the best one. */
async function stockCandidates(query: string, w: number, h: number, offset: number, k = 4): Promise<Cand[]> {
  if (!query) return [];
  if (/\b(person|people|man|men|woman|women|worker|workers|student|students|team|customer|customers|seeker|professional|artisan|technician|plumber|tailor|mechanic|driver|trader|family|friends|girl|boy|lady|guy|staff|employee|portrait|smiling)\b/i.test(query) && !LOCAL_TAG.test(query)) query = `african ${query}`;
  const portrait = h > w * 1.15, landscape = w > h * 1.15, minW = Math.min(1200, w * 0.9);
  const pixabay = Deno.env.get("PIXABAY_API_KEY"), pexels = Deno.env.get("PEXELS_API_KEY");
  const out: Cand[] = [];
  try {
    if (pexels) {
      const r = await timed(`https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&orientation=${portrait ? "portrait" : landscape ? "landscape" : "square"}&per_page=12`, { headers: { Authorization: pexels } }, 10_000);
      if (r.ok) for (const ph of (await r.json())?.photos || []) out.push({ preview: ph.src.medium, full: portrait ? ph.src.portrait : landscape ? ph.src.landscape : ph.src.large2x || ph.src.large, tags: ph.alt });
    }
    if (!out.length && pixabay) {
      const r = await timed(`https://pixabay.com/api/?key=${pixabay}&q=${encodeURIComponent(query)}&image_type=photo&orientation=${portrait ? "vertical" : landscape ? "horizontal" : "all"}&safesearch=true&per_page=20&min_width=${Math.round(minW)}`, {}, 10_000);
      if (r.ok) { const all = (await r.json())?.hits || []; const local = LOCAL_TAG.test(query) ? all.filter((x: { tags?: string }) => LOCAL_TAG.test(x.tags || "")) : []; for (const x of [...local, ...all.filter((y: unknown) => !local.includes(y))]) out.push({ preview: x.webformatURL, full: x.largeImageURL || x.webformatURL, tags: x.tags }); }
    }
    if (!out.length) {
      const r = await timed(`https://api.openverse.org/v1/images/?q=${encodeURIComponent(query)}&license=cc0,pdm&category=photograph&aspect_ratio=${portrait ? "tall" : landscape ? "wide" : "square"}&page_size=12&mature=false`, { headers: { "User-Agent": "GuruDesignersDIY/1.0" } }, 10_000);
      if (r.ok) for (const x of ((await r.json())?.results || []).filter((x: { width?: number }) => !x.width || x.width >= minW)) out.push({ preview: x.thumbnail || x.url, full: x.url, tags: (x.tags || []).map((t: { name: string }) => t.name).join(",") });
    }
  } catch (e) { lastArtError = String(e); }
  // Different options get different casting pools.
  const rot = out.length ? offset % out.length : 0;
  return [...out.slice(rot), ...out.slice(0, rot)].slice(0, k);
}
async function stockPhoto(query: string, w: number, h: number, pick: number): Promise<string | null> {
  if (!query) return null;
  // People must look like the client's real audience (Nigerian) — localise people searches and prefer local results.
  if (/\b(person|people|man|men|woman|women|worker|workers|student|students|team|customer|customers|seeker|professional|artisan|technician|plumber|tailor|mechanic|driver|trader|family|friends|girl|boy|lady|guy|staff|employee|portrait|smiling)\b/i.test(query) && !LOCAL_TAG.test(query)) query = `african ${query}`;
  const portrait = h > w * 1.15, landscape = w > h * 1.15;
  const tries: (() => Promise<string | null>)[] = [];
  const pexels = Deno.env.get("PEXELS_API_KEY"), pixabay = Deno.env.get("PIXABAY_API_KEY");
  if (pexels) tries.push(async () => {
    const r = await timed(`https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&orientation=${portrait ? "portrait" : landscape ? "landscape" : "square"}&per_page=8`, { headers: { Authorization: pexels } }, 10_000);
    if (!r.ok) { lastArtError = `pexels ${r.status}`; return null; }
    const ph = ((await r.json())?.photos || [])[pick % 8];
    return ph ? fetchImage(portrait ? ph.src.portrait : landscape ? ph.src.landscape : ph.src.large) : null;
  });
  if (pixabay) tries.push(async () => {
    const r = await timed(`https://pixabay.com/api/?key=${pixabay}&q=${encodeURIComponent(query)}&image_type=photo&orientation=${portrait ? "vertical" : landscape ? "horizontal" : "all"}&safesearch=true&per_page=12`, {}, 10_000);
    if (!r.ok) { lastArtError = `pixabay ${r.status}`; return null; }
    const all = (await r.json())?.hits || [];
    const local = LOCAL_TAG.test(query) ? all.filter((x: { tags?: string }) => LOCAL_TAG.test(x.tags || "")) : [];
    const hits = local.length ? local : all;
    const hit = hits[pick % Math.max(1, hits.length)];
    return hit ? fetchImage(hit.largeImageURL || hit.webformatURL) : null;
  });
  tries.push(async () => {
    const r = await timed(`https://api.openverse.org/v1/images/?q=${encodeURIComponent(query)}&license=cc0,pdm&category=photograph&aspect_ratio=${portrait ? "tall" : landscape ? "wide" : "square"}&page_size=12&mature=false`, { headers: { "User-Agent": "GuruDesignersDIY/1.0" } }, 10_000);
    if (!r.ok) { lastArtError = `openverse ${r.status}`; return null; }
    const res = ((await r.json())?.results || []).filter((x: { width?: number }) => !x.width || x.width >= 700);
    for (let k = 0; k < Math.min(3, res.length); k++) { const got = await fetchImage(res[(pick + k) % res.length].url).catch(() => null); if (got) return got; }
    return null;
  });
  for (const t of tries) { const got = await t().catch((e) => { lastArtError = String(e); return null; }); if (got) return got; }
  return null;
}

/** A real, scannable QR code for the brand's web address (path in module units). */
async function qrFor(data: string): Promise<{ n: number; d: string } | null> {
  try {
    // deno-lint-ignore no-explicit-any
    const mod: any = await import("https://esm.sh/qrcode-generator@1.4.4");
    const qrcode = mod.default || mod;
    const q = qrcode(0, "M"); q.addData(data); q.make();
    const n = q.getModuleCount(); let d = "";
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
    return { n, d };
  } catch (e) { console.error("qr", e); return null; }
}

/** Free, keyless AI images (Pollinations) — last-resort fallback so designs are never text-only. */
async function freePaint(prompt: string, w: number, h: number, seed: number): Promise<string | null> {
  try {
    const scale = Math.min(1, 1024 / Math.max(w, h));
    const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt + ". No text, no letters, no logos, no watermark.")}?width=${Math.round(w * scale)}&height=${Math.round(h * scale)}&model=flux&nologo=true&seed=${seed}`;
    const r = await timed(url, {}, 60_000);
    const type = (r.headers.get("content-type") || "").split(";")[0];
    if (!r.ok || !type.startsWith("image/")) { lastArtError = `pollinations ${r.status}`; return null; }
    return `data:${type};base64,${b64(await r.arrayBuffer())}`;
  } catch (e) { lastArtError = `pollinations: ${String(e)}`; return null; }
}

/** Picture for a design: client's photo → real stock photo → Cloudflare FLUX → Pollinations. */
async function picture(o: { art?: string | null; photo_query?: string }, composition: string, w: number, h: number, i: number, brandStyle = "", cast?: { brain: Brain; brief: string }): Promise<{ uri: string | null; source: string; alts?: string[] }> {
  const full = `${o.art}. ${composition}${brandStyle ? ` Brand imagery style: ${brandStyle}.` : ""} High-end advertising photograph, shot on a full-frame camera with an 85mm lens, soft directional key light, natural skin tones with real texture, crisp detail, clean uncluttered background, premium and understated.`;
  if (o.photo_query) {
    // Casting: compare several real photos and keep the best; the rest stay as back-ups for the retoucher.
    const cands = await stockCandidates(o.photo_query, w, h, i * 4);
    if (cands.length) {
      const best = cast ? await castPicture(cast.brain, cands, cast.brief, composition) : 0;
      const order = [cands[best], ...cands.filter((_, k) => k !== best)].filter(Boolean);
      for (let k = 0; k < order.length; k++) { const u = await fetchImage(order[k].full).catch(() => null); if (u) return { uri: u, source: "stock", alts: order.slice(k + 1).map((c) => c.full) }; }
    }
  }
  if (o.art) {
    const cf = await paint(full, w, h);
    if (cf) return { uri: cf, source: "flux" };
    await new Promise((r) => setTimeout(r, i * 1500));
    const pl = await freePaint(full, w, h, Math.floor(Math.random() * 1e6));
    if (pl) return { uri: pl, source: "pollinations" };
  }
  return { uri: null, source: "none" };
}

/** Retoucher's check: finds the subject's focal point for smart cropping and rejects pictures with text, watermarks or deformities. */
type Inspect = { ok: boolean; focus?: { x: number; y: number }; issue?: string; hasText?: boolean; facing?: "left" | "right" | "camera"; quality?: number };
async function inspectPicture(b: Brain, uri: string, composition: string): Promise<Inspect> {
  try {
    const [meta, data] = uri.split(",");
    const mime = /data:(.*?);/.exec(meta)?.[1] || "image/jpeg";
    const out = parseJson<{ ok: boolean; focus_x: number; focus_y: number; issue?: string; has_text?: boolean; facing?: string; quality?: number }>(await think(b, "plan", `You are a senior photo retoucher at an award-winning studio checking a picture before it goes into a premium poster. Reply JSON only: {"ok":true|false,"quality":1-10,"focus_x":0-1,"focus_y":0-1,"has_text":true|false,"facing":"left|right|camera","issue":""}.
focus = centre of the main subject's eyes/face (or the product's key point), as fractions of width/height. has_text = any letters, numbers, logos or signage visible anywhere. facing = which way the subject looks/turns. quality = how premium it looks (sharpness, lighting, skin tones, natural expression, clean background, authentic not cheesy stock).
ok=false if: watermarks or stamped text, deformed faces/hands/limbs, blurry or low resolution, harsh noise, awkward expression, the subject is cut at the eyes/joints badly, cheesy stock cliché, or it clearly does not fit the required composition.`, [{ text: `Required composition: ${composition}` }, { media: { mime, data } }]));
    return { ok: out.ok !== false && (Number(out.quality) || 7) >= 6, quality: Number(out.quality) || 7, focus: { x: Number(out.focus_x) || 0.5, y: Number(out.focus_y) || 0.4 }, issue: out.issue, hasText: out.has_text !== false, facing: (["left", "right", "camera"].includes(String(out.facing)) ? out.facing : "camera") as Inspect["facing"] };
  } catch { return { ok: true, hasText: true }; }
}
/** Photo editor's casting: look at several candidates side by side and pick the most premium, on-brief, on-brand one. */
async function castPicture(b: Brain, cands: Cand[], brief: string, composition: string): Promise<number> {
  if (cands.length < 2) return 0;
  try {
    const parts: Part[] = [{ text: `Brief: ${brief}\nRequired composition: ${composition}\nCandidates follow, numbered from 0.` }];
    const imgs = await Promise.all(cands.map((c) => fetchImage(c.preview, 1_500_000).catch(() => null)));
    imgs.forEach((u, i) => { if (u) { parts.push({ text: `Candidate ${i}:` }); parts.push({ media: { mime: /data:(.*?);/.exec(u)?.[1] || "image/jpeg", data: u.split(",")[1] } }); } });
    const out = parseJson<{ best: number }>(await think(b, "plan", `You are the photo editor of an award-winning studio casting the hero picture for a premium, sleek ad. Pick the ONE candidate that is most authentic and premium (real local people who look like the audience, natural expressions, beautiful light, sharp, uncluttered background, room for text as the composition needs), best tells the brief, and best fits the brand. Reject watermarks, visible text, cheesy stock poses, odd crops. Reply JSON only: {"best":n}`, parts));
    const n = Number(out.best);
    return Number.isInteger(n) && n >= 0 && n < cands.length && imgs[n] ? n : imgs.findIndex(Boolean);
  } catch { return 0; }
}
// ---------- Quality gate: render each finished design and have the creative director score it like a client would ----------
let resvgReady: Promise<void> | null = null;
const ensureResvg = () => (resvgReady ??= initWasm(fetch("https://unpkg.com/@resvg/resvg-wasm@2.6.2/index_bg.wasm")).catch((e) => { resvgReady = null; throw e; }));
async function rasterize(svg: string, width = 560): Promise<string | null> {
  try {
    await ensureResvg();
    const png = new Resvg(svg, { fitTo: { mode: "width", value: width }, font: { fontBuffers: [...ttfRaw.values()], loadSystemFonts: false, defaultFontFamily: "Inter" } }).render().asPng();
    return b64(new Uint8Array(png).buffer as ArrayBuffer);
  } catch (e) { console.error("rasterize", e); return null; }
}
type Score = { score: number; issues: string; fix: "none" | "picture" | "layout" | "treatment" | "copy" };
async function scoreDesign(b: Brain, png: string, brief: string): Promise<Score> {
  try {
    const out = parseJson<Score>(await think(b, "plan", `You are the creative director of an award-winning studio doing final QC before a paying client sees this design. Be strict. Score 1–10 where 8 means "I would proudly ship this", 10 is award-level. Deduct heavily for: any overlapping or cut-off text, text over busy picture areas, weak contrast, awkward empty or cramped areas, a picture that looks fake/cheap/off-brand/off-industry, visible stray text or watermarks inside the picture, poor alignment, more than one competing focal point, off-brand colours (anything not in the brief's brand colours), a missing or wrong logo, people who don't look like the local audience, copy that drifts from the client's own message or sounds corporate when the brand speaks plainly, generic AI look. The bar is our house standard: clean light or brand-colour backdrop, logo top-left, huge tight headline with weight contrast and the brand colour on the key line, one real person large and well cut out, a tidy footer with the web address — anything weaker than that is below 8. Reply JSON only: {"score":n,"issues":"short list","fix":"none|picture|layout|treatment|copy"} — fix = the single change that would most improve it.`, [{ text: `Brief summary: ${brief}` }, { media: { mime: "image/png", data: png } }]));
    return { score: Math.max(1, Math.min(10, Number(out.score) || 6)), issues: String(out.issues || ""), fix: (["none", "picture", "layout", "treatment", "copy"].includes(out.fix) ? out.fix : "picture") as Score["fix"] };
  } catch { return { score: 7, issues: "", fix: "none" }; }
}

const imgAspect = (uri: string | null) => (uri ? aspectOf(uri.split(",")[1] || "") : undefined);

type Copy = { brand: string; headline: string; subline: string; details: string[]; cta: string };
type Role = { name: string; role: "logo" | "photo" | "brand" | "reference" | "ignore" };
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


// ---------- Exact text measurement for the layout system (real font metrics via opentype.js) ----------
// deno-lint-ignore no-explicit-any
const ttf = new Map<string, any>();
const ttfRaw = new Map<string, Uint8Array>();
const BRAND_FONT_WEIGHTS: Record<string, string> = {};
const fontWeights = (family: string) => DIY_FONTS[family] || BRAND_FONT_WEIGHTS[family] || "400";
/** Checks a family exists on Google Fonts and which weights it has. */
async function probeFont(family: string): Promise<number[]> {
  const fam = family.trim().replace(/["']/g, "");
  if (!fam || fam.length > 40) return [];
  if (DIY_FONTS[fam]) return DIY_FONTS[fam].split(";").map(Number);
  const ok = await Promise.all([400, 500, 600, 700, 800, 900].map(async (w) => {
    try { const r = await fetch(`https://fonts.googleapis.com/css2?family=${encodeURIComponent(fam).replace(/%20/g, "+")}:wght@${w}`); return r.ok ? w : 0; } catch { return 0; }
  }));
  const ws = ok.filter(Boolean);
  if (ws.length) BRAND_FONT_WEIGHTS[fam] = ws.join(";");
  return ws;
}
const nearestWeight = (family: string, w: number) => { const ws = fontWeights(family).split(";").map(Number); return ws.reduce((a, b) => (Math.abs(b - w) < Math.abs(a - w) ? b : a), ws[0]); };
async function loadFont(family: string, weight: number) {
  const w = nearestWeight(family, weight), key = `${family}:${w}`;
  if (ttf.has(key)) return;
  try {
    const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${encodeURIComponent(family).replace(/%20/g, "+")}:wght@${w}`)).text();
    const url = /url\((https:[^)]+\.ttf)\)/.exec(css)?.[1];
    if (url) { const buf = await (await fetch(url)).arrayBuffer(); ttfRaw.set(key, new Uint8Array(buf)); ttf.set(key, opentype.parse(buf)); }
  } catch (e) { console.error("font", key, e); }
}
setMeasurer((t, family, weight, size) => {
  const f = ttf.get(`${family}:${nearestWeight(family, weight)}`);
  if (f) { try { return f.getAdvanceWidth(t, size, { kerning: true }); } catch { /* fall through */ } }
  return t.length * size * (/Anton|Bebas/.test(family) ? 0.43 : 0.56);
});
const EXTRA_FONTS: Record<string, [string, number][]> = { countdown: [["Anton", 400]], magazine: [["Anton", 400], ["Playfair Display", 900], ["Playfair Display", 700]], editorial_list: [["Playfair Display", 400]], quote: [["Playfair Display", 900]] };
async function ensureFonts(pair: PairId, layout: string) {
  const p = PAIRS[pair];
  const list: [string, number][] = [[p.d.f, p.d.w], [p.b.f, p.b.w], [p.b.f, p.b.bw], ...(EXTRA_FONTS[layout] || [])];
  await Promise.all(list.map(([f, w]) => loadFont(f, w)));
}

/** Width/height ratio of a PNG or JPEG (for placing logos precisely). */
function aspectOf(b64data: string): number | undefined {
  try {
    const bin = atob(b64data.slice(0, 120000));
    const at = (i: number) => bin.charCodeAt(i);
    if (bin.startsWith("\x89PNG")) { const w = (at(16) << 24) | (at(17) << 16) | (at(18) << 8) | at(19), h = (at(20) << 24) | (at(21) << 16) | (at(22) << 8) | at(23); return h ? w / h : undefined; }
    if (at(0) === 0xff && at(1) === 0xd8) {
      let i = 2;
      while (i < bin.length - 9) {
        if (at(i) !== 0xff) { i++; continue; }
        const m = at(i + 1);
        if (m >= 0xc0 && m <= 0xc3) { const h = (at(i + 5) << 8) | at(i + 6), w = (at(i + 7) << 8) | at(i + 8); return h ? w / h : undefined; }
        i += 2 + ((at(i + 2) << 8) | at(i + 3));
      }
    }
  } catch { /* ignore */ }
  return undefined;
}

type LOpt = { title: string; why: string; layout: string; pair: string; palette: Partial<Palette>; copy: LCopy; art?: string | null; photo_query?: string; use_photo?: boolean; treatment?: Treatment; composition_plan?: string; concept?: string };

function layoutDirectorSystem(category: string, art: boolean) {
  const f = DIY_FORMATS[category];
  return `You are the senior art director at Guru Designers, a world-class studio in Nigeria. A client dropped everything they have into one box — rough notes, any spelling, links, documents and images. That is their BRIEF (not a prompt — most clients cannot describe design well). Read all of it and extract what matters (brand, offer, audience, details, colours, tone). Every decision is yours; they must love at least one of four options on the first try.

Deliverable: ${f.brief}. Canvas ${f.w}×${f.h}px.
You do NOT draw. You choose layouts from our professional layout system (built from the best Nigerian and international work) and fill them perfectly.

LAYOUTS for this format:
${catalog(category)}

TYPE PAIRS (display + text face):
${pairCatalog()}

GURU DESIGNERS' DESIGN LIBRARY — your HIGHEST-PRIORITY knowledge (studied from ~200 references the studio collected). Every option must visibly evolve one of these families:
${libraryCatalog()}

STYLE TREATMENTS you may apply on top of a layout (palette + type feel + art direction; adapt to the brand colours):
${DIY_STYLES.map((x) => `- ${x.name}: ${x.look}`).join("\n")}

DESIGN BOOKS the studio follows (cite them in "why"):
${BOOK_PRINCIPLES}

HOUSE PALETTES (from our best work — use one, or adapt it to the client's brand/logo colours):
${paletteCatalog()}

PROCESS
1. Read the RESEARCH NOTES first — they are your verified brand and industry profile; follow its brand, tone, industry_playbook and must_include exactly. Then analyse the brief: the goal, who it's for, the ONE action people should take, the facts that must appear, brand personality, and anything learned from the uploads. Write this as "summary".
2. Make exactly 5 options (we keep the best 4 after quality control; option 5 is your wildcard). If the client has a brand (logo, brand colours, brand guide, their own past designs, website or social pages), ALL 4 must stay fully on-brand: brand colours only, the brand's type feel, tone of voice, imagery style and level of formality. Then the options differ only in composition, intensity and layout — never by leaving the brand. Without a brand, they differ on personality:
   • Option 1 — Clear & confident (minimal/functional): the safest, most on-brief design. Strongest clarity.
   • Option 2 — Bold & expressive: loud type, big colour, energy. If the client uploaded their own past designs, this option continues THAT exact style most closely; say what you kept in "why".
   • Option 3 — Elegant & premium: restraint, space, refined type.
   • Option 4 — Inventive & refined: one clever, surprising idea or metaphor, executed with restraint.
   EVERY option must be sleek, classy and modern — the kind of work that wins D&AD/One Show: generous space, a strict grid, precise tight typography, a restrained palette, one strong image, flawless alignment. Never loud, cluttered, cheesy, clip-art, sticker-heavy, neon, collage, cartoonish or "template" looking. "Bold" means confident scale and contrast, not noise.
   Each option uses a different layout, palette and type pair wherever the format allows.

BRAND DIRECTION IS SACRED: from everything supplied, write "brand_direction": one or two sentences capturing the brand's colours, type feel (e.g. rounded friendly sans, elegant serif, condensed bold), imagery style, tone of voice and formality. Every option follows it. Pick the type pair closest to the brand's own fonts and use it in all options unless the brand clearly uses two styles. Write copy in the brand's tone (formal, playful, faith-based, street, luxury …) and in the language/mix the client uses.
BRAND COLOURS ARE SACRED: if the client has brand colours (from their logo — main colours are listed next to each image — or stated in the brief by name or hex), EVERY option must be built only from those brand colours plus neutrals (white, off-white, greys, near-black). Use house palettes only for structure ideas, re-coloured with the brand colours. Return them as "brand_colors": ["#RRGGBB", …] (empty if the client has none). Without brand colours, choose a house palette that suits the industry.

${MARKETING_RULES}

${CRAFT_RULES}

${FORMAT_RULES}
This design is a ${category}: stay within its word budget of about ${WORD_BUDGET[category] || 30} words (excluding logo and contacts). FOLLOW the strategist's "strategy" in the research notes exactly — its mode, awareness level, single-minded message, language plan, trust signals and offer tactic decide every option's headline, copy weight and imagery. Options vary execution, never the strategy.

THE ORIGINAL MESSAGE IS SACRED: the client's own words are the message. Keep their headline idea, claims, offer and wording; tighten and polish them, never replace them with a different message, never add corporate jargon or claims they did not make. If the brief or their own designs already have a line (e.g. "No long story. Find work. Call workman."), USE IT as written. Write in the language mix they use (English, Pidgin, Yoruba lines etc.) for the audience they actually serve (e.g. artisans and everyday workers, not "corporate professionals", if that is who the site serves).
LINKS AND WEBSITES: when the client gives a website or social link, it is their brand source of truth — read the notes from it: logo (use it), brand colours (use them exactly), fonts, headings and their tone, who the service is for, what it offers. Base the copy on what the site actually says. Never contradict it.
THEIR OWN PAST DESIGNS ARE THE STANDARD TO MATCH AND BEAT: if images look like the client's own designs (their logo on them), mark them role "brand" and copy their system — layout habits, type weights, colour proportions, photo style, footer, QR — then make each option a sharper, cleaner evolution of it.
OUR HOUSE STANDARD (what an excellent result looks like — e.g. our findjob.ng work): a light neutral or single brand-colour backdrop; the logo top-left; a huge, tightly tracked headline in 2–3 short sentences with weight contrast (light lines, then the last line bold in the brand colour); a real local person cut out and placed large on the right, bleeding off the edge; short services list or 2 calm lines; a dark brand footer with a scannable QR, the web address as a wordmark and a short promise ("Free. No login."). Nothing else. Use layout "billboard_cutout" for this — it is the first choice whenever the client gave a photo of a person, and for local services, marketplaces, apps and public boards.

PRINCIPLES (from The Non-Designer's Design Book — Contrast, Repetition, Alignment, Proximity; Refactoring UI, Don't Make Me Think, Laws of UX, WCAG, and award-winning Behance/Dribbble work)
- Hierarchy through weight and colour, not size alone: one dominant headline, one supporting line, then details. Max 3 levels.
- One focal point and ONE obvious next action (cta) — Hick's law: fewer choices win. Group related details together (proximity).
- Composition: rule of thirds, strong alignment to one grid edge, repetition of 1–2 motifs for unity, clear contrast between primary and secondary elements.
- Start with too much space; never fill every corner. Restrained palette: 1–3 hues + neutrals, 60/30/10.
- Contrast: all text must pass WCAG AA (4.5:1; large text 3:1).
- Copy: fix spelling and grammar; keep names, prices, dates, phone numbers, handles and addresses EXACTLY as given; never invent contact details, prices, dates or names. Headline max 7 words (quotes max 22), written to make the audience feel something or want something — specific, not generic. All text on the design under ~30 words. Mark 1–2 accent words with *asterisks*.
- Art style: premium advertising PHOTOGRAPHY of real local people/products (default, strongly preferred), a refined minimal 3D object render, or a restrained two-tone EDITORIAL ILLUSTRATION drawn only in the palette colours — say which in the art prompt. No cartoons, mascots-on-the-fly, speed lines or clip-art. Never use famous film/cartoon characters, celebrities or other brands' logos.
- Never generic AI look: no purple-pink gradients, no stock clichés (handshakes, lightbulbs) unless the brief truly calls for them, no filler words like "Elevate", "Unlock", "Seamless".
- contacts: kind is one of phone, whatsapp, web, email, handle, pin — only what the client gave.
- Assets: give every attached image (img1, img2 …) a role: logo, photo (a person/product the client wants featured), brand (the client's OWN past designs, brand guide or packaging — follow their style closely), reference (someone else's design the client likes — borrow mood, never brand) or ignore.
- IMAGERY IS ESSENTIAL: at least 3 of 4 options use a layout with artwork (only tips/FAQ/list briefs may lean on text-only layouts). "art" describes the SUBJECT ONLY — who/what, wardrobe and colours that harmonise with the palette, emotion, props, lighting, photographic or 3D style — telling the brief's story. People are Black African (Nigerian) unless the brief says otherwise. Never text, letters, logos or brand names in art. Also give "photo_query": 3–6 plain English words to find a REAL stock photo (e.g. "nigerian friends laughing phone"). If the client uploaded a photo of a person or product, set "use_photo": true on at least 3 options (it is automatically cut out) — a real client photo always beats stock.
- EVERY ELEMENT FOLLOWS BRAND + INDUSTRY: pictures (subject, people, wardrobe, setting, props, lighting, photo vs illustration vs 3D), icons/stickers/shapes, palette, type and copy tone must all match the research brand profile (imagery_style, dos/donts) and the industry_playbook. E.g. a church gets reverent warm imagery, never party neon; a logistics brand shows its real trucks/riders/boxes in brand colours; a salon shows styled hair, not generic office people; food shows the actual dish type. Wardrobe and props carry the brand colours. photo_query must name the industry subject specifically (e.g. "nigerian bride braids salon", "dispatch rider lagos parcel").
- PLAN EACH DESIGN before filling it: write composition_plan (focal point, eye path, subject placement vs text, the single standout). Then choose the picture EDIT treatment: full (natural photo), graded (colour-graded toward the palette — default for photos so they feel part of the brand), duotone (photo turned into two brand colours — bold/editorial/awareness), mono (black & white for premium/serious), framed (photo inside a rounded frame with shadow — for busy photos or webinars). Client photos that are cut-outs (transparent background) are placed whole with a floor shadow.
- Add a short "badge" (max 2 words) ONLY for a real offer or price (e.g. "20% OFF", "₦5,000") — most classy designs have none.

Reply with JSON only, exactly this shape (omit empty copy fields):
{"summary":"one sentence","brand_direction":"one or two sentences","brand_colors":["#RRGGBB"],"assets":[{"name":"img1","role":"logo|photo|brand|reference|ignore"}],"options":[{"title":"2–4 words","concept":"a 1–3 word name for the aesthetic idea (e.g. 'Quiet Velocity')","why":"one sentence naming the library family it evolves and the book principle that guided it (e.g. 'Evolves our object-metaphor ads; Refactoring UI hierarchy through weight')","layout":"id","pair":"id","palette":{"bg":"#RRGGBB","surface":"#RRGGBB","ink":"#RRGGBB","accent":"#RRGGBB","accent2":"#RRGGBB"},"copy":{"brand":"","kicker":"","headline":"","subline":"","bullets":[""],"cta":"","contacts":[{"kind":"phone","text":""}],"date":"","time":"","venue":"","name":"","role":"","number":"","tag":"","badge":""},"composition_plan":"focal point, eye path (where the eye lands 1st, 2nd, 3rd), where the subject sits vs the text, and the one standout element","treatment":"full|graded|duotone|mono|framed","art":"subject prompt or null","photo_query":"3–6 words","use_photo":false}]}`;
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
  return `data:${type};base64,${b64(await r.arrayBuffer())}`;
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
    const data = b64(await (await fetch(url)).arrayBuffer());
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
  const used = [...Object.keys(DIY_FONTS), ...Object.keys(BRAND_FONT_WEIGHTS)].filter((f) => svg.includes(`'${f}'`));
  const css = (await Promise.all(used.map((f) => fontFaces(f, fontWeights(f)).catch(() => "")))).join("");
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
type InFile = { url: string; name: string; type: string; colors?: string[]; cutoutUrl?: string };
type Img = { name: string; mime: string; data: string; colors?: string[]; cutout?: string; label?: string };

async function fetchMedia(url: string, max = 9_000_000) {
  const r = await fetchWithTimeout(url, 12000);
  if (!r.ok) throw new Error(`fetch ${r.status}`);
  const bytes = new Uint8Array(await r.arrayBuffer());
  if (bytes.length > max) throw new Error("too large");
  return { mime: (r.headers.get("content-type") || "").split(";")[0].trim(), data: b64(bytes.buffer), bytes };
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

const toHex2 = (r: number, g: number, b: number) => "#" + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("").toUpperCase();
function hslHex(h: number, s: number, l: number) { s /= 100; l /= 100; const k = (n: number) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))); return toHex2(f(0) * 255, f(8) * 255, f(4) * 255); }
const satOf = (c: string) => { const v = [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16)); return Math.max(...v) - Math.min(...v); };
/** Brand colours of a site: theme-color, brand CSS variables (incl. shadcn/Lovable HSL tokens), SVG logo fills, then the most used saturated colours in its HTML + CSS. */
function siteColors(html: string, css = "", logoSvg = ""): string[] {
  const strong: string[] = [];
  const theme = /<meta[^>]+name=["']theme-color["'][^>]+content=["'](#[0-9a-f]{6})/i.exec(html)?.[1];
  if (theme) strong.push(theme.toUpperCase());
  const all = html + "\n" + css;
  for (const m of all.matchAll(/--(?:primary|brand|accent|secondary|main|theme)[\w-]*\s*:\s*([^;}]+)/gi)) {
    const v = m[1].trim(); let c = "";
    const hx = /#([0-9a-f]{6})\b/i.exec(v); const hs = /^(?:hsl\()?\s*([\d.]+)(?:deg)?[\s,]+([\d.]+)%[\s,]+([\d.]+)%/i.exec(v); const rg = /rgb\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i.exec(v);
    if (hx) c = "#" + hx[1].toUpperCase(); else if (hs) c = hslHex(+hs[1], +hs[2], +hs[3]); else if (rg) c = toHex2(+rg[1], +rg[2], +rg[3]);
    if (c && !/foreground/i.test(m[0])) strong.push(c);
  }
  for (const m of logoSvg.matchAll(/(?:fill|stop-color|stroke)\s*[:=]\s*["']?#([0-9a-f]{6})\b/gi)) strong.push("#" + m[1].toUpperCase());
  const counts = new Map<string, number>();
  for (const m of all.matchAll(/#([0-9a-f]{6})\b/gi)) { const c = "#" + m[1].toUpperCase(); if (satOf(c) < 40) continue; counts.set(c, (counts.get(c) || 0) + 1); }
  // Dark near-neutral brand ink (e.g. charcoal) from the logo or variables is kept; washed greys are dropped.
  const keep = (c: string) => satOf(c) >= 40 || parseInt(c.slice(1, 3), 16) < 70;
  return [...new Set([...strong.filter(keep), ...[...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map((e) => e[0])])].slice(0, 4);
}

type Pic = { mime: string; data: string };
type LinkResult = { text?: string; image?: Pic; colors?: string[]; fonts?: string[]; logo?: Pic; shot?: Pic; samples?: (Pic & { label: string })[] };

/** A real screenshot of the page as a visitor sees it (free, keyless) — essential for apps/SPAs whose HTML is empty. */
async function screenshot(url: string): Promise<Pic | undefined> {
  const tries = [`https://s0.wp.com/mshots/v1/${encodeURIComponent(url)}?w=1280&h=960`, `https://image.thum.io/get/width/1280/crop/960/noanimate/${url}`];
  for (const t of tries) for (let k = 0; k < 2; k++) {
    try {
      const r = await fetchWithTimeout(t, 12000);
      const type = (r.headers.get("content-type") || "").split(";")[0];
      if (r.ok && /^image\/(jpeg|png|webp)$/.test(type)) { const by = new Uint8Array(await r.arrayBuffer()); if (by.length > 15_000) return { mime: type, data: b64(by.buffer) }; }
    } catch { /* retry */ }
    await new Promise((res) => setTimeout(res, 2500)); // mShots returns a placeholder while it renders the first time
  }
  return undefined;
}
/** Text of a JavaScript-rendered page (apps built with React/Lovable/Next), via a free reader. */
async function renderedText(url: string): Promise<string> {
  try { const r = await fetchWithTimeout(`https://r.jina.ai/${url}`, 15000); return r.ok ? (await r.text()).slice(0, 12000) : ""; } catch { return ""; }
}
const metaContent = (html: string, key: string) => new RegExp(`<meta[^>]+(?:name|property)=["']${key}["'][^>]+content=["']([^"']*)`, "i").exec(html)?.[1] || new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+(?:name|property)=["']${key}["']`, "i").exec(html)?.[1] || "";
const absUrl = (u: string, base: string) => { try { return new URL(u, base).href; } catch { return ""; } };
async function smallImage(url: string, max = 2_500_000) {
  if (!url || !isPublicUrl(url)) return undefined;
  try { const r = await fetchWithTimeout(url, 8000); const t = (r.headers.get("content-type") || "").split(";")[0]; if (!r.ok || !IMAGE_TYPES.includes(t)) return undefined; const by = new Uint8Array(await r.arrayBuffer()); return by.length > max || by.length < 400 ? undefined : { mime: t, data: b64(by.buffer) }; } catch { return undefined; }
}
/** Deep read of a web page: copy (title, description, headings, body), brand colours, brand fonts, logo/icon and hero image. */
async function readLink(url: string): Promise<LinkResult> {
  if (!isPublicUrl(url)) return { text: `Link ${url}: not a public web address.` };
  try {
    const r = await fetchWithTimeout(url, 10000);
    if (!r.ok) return { text: `Link ${url}: could not be opened (${r.status}).` };
    const type = (r.headers.get("content-type") || "").split(";")[0].trim();
    if (IMAGE_TYPES.includes(type)) {
      const bytes = new Uint8Array(await r.arrayBuffer());
      return bytes.length > 4_500_000 ? { text: `Link ${url}: image too large to use.` } : { image: { mime: type, data: b64(bytes.buffer) } };
    }
    if (type === "application/pdf") { const by = new Uint8Array(await r.arrayBuffer()); return by.length < 9_000_000 ? { text: `PDF from ${url} (attached below).`, image: undefined, logo: undefined, colors: [], fonts: [], ...{ pdf: b64(by.buffer) } } as LinkResult : { text: `Link ${url}: PDF too large.` }; }
    if (!(type.includes("html") || type.startsWith("text/"))) return { text: `Link ${url}: (${type || "unknown"} file, not readable)` };
    const html = (await r.text()).slice(0, 1_500_000);
    // Modern sites (React/Lovable/Next) keep their brand in CSS files, not the HTML — read up to 2 stylesheets.
    const cssHrefs = [...html.matchAll(/<link[^>]+rel=["']stylesheet["'][^>]*href=["']([^"']+)|<link[^>]+href=["']([^"']+\.css[^"']*)["']/gi)].map((m) => absUrl(m[1] || m[2], url)).filter((u) => u && isPublicUrl(u)).slice(0, 2);
    const css = (await Promise.all(cssHrefs.map(async (u) => { try { const c = await fetchWithTimeout(u, 6000); return c.ok ? (await c.text()).slice(0, 800_000) : ""; } catch { return ""; } }))).join("\n");
    const svgHref = /<img[^>]+(?:class|id|alt)=["'][^"']*logo[^"']*["'][^>]*src=["']([^"']+\.svg[^"']*)/i.exec(html)?.[1] || /<img[^>]+src=["']([^"']+\.svg[^"']*)["'][^>]*(?:class|id|alt)=["'][^"']*logo/i.exec(html)?.[1] || /<link[^>]+rel=["'][^"']*icon[^"']*["'][^>]*href=["']([^"']+\.svg[^"']*)/i.exec(html)?.[1] || "";
    const inlineSvg = /<svg[^>]*(?:class|id|aria-label)=["'][^"']*logo[^"']*["'][\s\S]*?<\/svg>/i.exec(html)?.[0] || "";
    let logoSvg = inlineSvg;
    if (!logoSvg && svgHref) { try { const sr = await fetchWithTimeout(absUrl(svgHref, url), 6000); if (sr.ok) logoSvg = (await sr.text()).slice(0, 400_000); } catch { /* none */ } }
    const colors = siteColors(html, css, logoSvg);
    const fontsCss = [...css.matchAll(/font-family:\s*["']?([A-Z][\w ]+?)["']?\s*[,;}]/g)].map((m) => m[1].trim());
    const fonts = [...new Set([...html.matchAll(/fonts\.googleapis\.com\/css2?\?family=([^"'&>]+)/gi)].flatMap((m) => decodeURIComponent(m[1]).split("|").map((f) => f.split(":")[0].replace(/\+/g, " "))).concat([...html.matchAll(/font-family:\s*["']?([A-Z][\w ]+?)["']?[,;]/g)].map((m) => m[1].trim())).concat(fontsCss))].filter((f) => !/^(inherit|sans|serif|system|Arial|Helvetica|Times|-apple)/i.test(f)).slice(0, 4);
    const ogImage = absUrl(metaContent(html, "og:image") || metaContent(html, "twitter:image"), url);
    const iconHref = /<link[^>]+rel=["'][^"']*(apple-touch-icon|icon)[^"']*["'][^>]*href=["']([^"']+)/i.exec(html)?.[2] || "";
    const logoHref = /<img[^>]+(?:class|id|alt)=["'][^"']*logo[^"']*["'][^>]*src=["']([^"']+\.(?:png|jpe?g|webp))/i.exec(html)?.[1] || "";
    let svgLogo: { mime: string; data: string } | undefined;
    if (logoSvg && /<svg/i.test(logoSvg)) { const png = await rasterize(logoSvg.replace(/<svg(?![^>]*xmlns=)/i, '<svg xmlns="http://www.w3.org/2000/svg"'), 600).catch(() => null); if (png) svgLogo = { mime: "image/png", data: png }; }
    const [hero, logo0] = await Promise.all([smallImage(ogImage), svgLogo ? Promise.resolve(undefined) : smallImage(absUrl(logoHref || iconHref, url), 1_200_000)]);
    const logo = svgLogo || logo0;
    const heads = [...html.matchAll(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/gi)].map((m) => m[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()).filter(Boolean).slice(0, 12);
    const socials = [...new Set([...html.matchAll(/https?:\/\/(?:www\.)?(instagram|facebook|x|twitter|tiktok|linkedin|youtube)\.com\/[A-Za-z0-9_.\-/]+/gi)].map((m) => m[0]))].slice(0, 6);
    const site = metaContent(html, "og:site_name");
    const origin = new URL(url).origin;
    // Work samples / case studies / products shown on the site (large content images, not icons or logos).
    const imgCands = [...html.matchAll(/<img[^>]+>/gi)].map((m) => ({ src: /src=["']([^"']+)["']/i.exec(m[0])?.[1] || "", alt: /alt=["']([^"']*)["']/i.exec(m[0])?.[1] || "" }))
      .filter((x) => x.src && !/logo|icon|avatar|sprite|badge|flag|\.svg/i.test(x.src + x.alt));
    // Key inner pages (case studies, portfolio, services, about) — read for facts and samples.
    const subHrefs = [...new Set([...html.matchAll(/href=["']([^"'#]+)["']/gi)].map((m) => absUrl(m[1], url)).filter((u) => u.startsWith(origin) && u !== url && /case|stud|portfolio|work|project|service|about|product|feature|how/i.test(u)))].slice(0, 2);
    const [shot, rendered, subs] = await Promise.all([
      Promise.race([screenshot(url), new Promise<undefined>((res) => setTimeout(() => res(undefined), 20_000))]),
      htmlToText(html).length < 600 ? renderedText(url) : Promise.resolve(""),
      Promise.all(subHrefs.map(async (u) => { try { const sr = await fetchWithTimeout(u, 7000); if (!sr.ok) return null; const sh = (await sr.text()).slice(0, 600_000); const t = htmlToText(sh); return { u, t: (t.length < 300 ? await renderedText(u) : t).slice(0, 2500), imgs: [...sh.matchAll(/<img[^>]+src=["']([^"']+\.(?:jpe?g|png|webp)[^"']*)["'][^>]*>/gi)].map((m) => ({ src: m[1], alt: /alt=["']([^"']*)["']/i.exec(m[0])?.[1] || "", base: u })) }; } catch { return null; } })),
    ]);
    const renderedImgs = [...rendered.matchAll(/!\[([^\]]*)\]\((https?:[^)\s]+\.(?:jpe?g|png|webp)[^)\s]*)\)/gi)].map((m) => ({ src: m[2], alt: m[1], base: url }));
    const pool = [...imgCands.map((x) => ({ ...x, base: url })), ...renderedImgs, ...subs.flatMap((x) => x?.imgs || [])].filter((x) => !/logo|icon|avatar|sprite|badge|flag/i.test(x.src + x.alt));
    const seen = new Set<string>(), samples: (Pic & { label: string })[] = [];
    for (const x of pool) { const u = absUrl(x.src, x.base); if (!u || seen.has(u)) continue; seen.add(u); const p = await smallImage(u, 2_000_000); if (p && p.data.length > 40_000) samples.push({ ...p, label: `sample from the client's website${x.alt ? `: ${x.alt}` : ""}` }); if (samples.length >= 3 || seen.size > 10) break; }
    const subText = subs.filter(Boolean).map((x) => `\n— Page ${x!.u}:\n${x!.t}`).join("");
    return {
      text: `From the link ${url}${site ? ` (${site})` : ""}:
Brand colours on the site (from its theme, CSS brand variables and logo — use EXACTLY these): ${colors.join(", ") || "unknown"}. Brand fonts on the site: ${fonts.join(", ") || "unknown"}.${logo ? " The site's logo is attached as an image — mark it role \"logo\"." : ""}
Headings: ${heads.join(" | ") || "—"}
Social profiles: ${socials.join(", ") || "—"}
${htmlToText(html)}${rendered ? `\nAs rendered in a browser (the site is an app):\n${rendered}` : ""}${subText}${shot ? "\nA screenshot of the site is attached — read its text, sections, UI, colours and imagery." : ""}${samples.length ? `\n${samples.length} sample image(s) from the site are attached (work samples, case studies, products or people) — feature them where they fit (role "photo").` : ""}`,
      colors, fonts, image: hero, logo, shot, samples,
    };
  } catch { return { text: `Link ${url}: could not be opened.` }; }
}

async function healthCheck() {
  const out: Record<string, unknown> = { time: new Date().toISOString() };
  try {
    const b = pickBrain();
    out.brain = b.kind;
    if (b.kind === "gemini") {
      const tried: Record<string, string> = {};
      for (const m of [...GEMINI_PLANNERS, ...GEMINI_DESIGNERS.filter((x) => !GEMINI_PLANNERS.includes(x))]) {
        const r = await timed(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, { method: "POST", headers: { "x-goog-api-key": b.key, "content-type": "application/json" }, body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: "Say OK" }] }], generationConfig: { maxOutputTokens: 5 } }) }, 15_000).catch((e) => ({ ok: false, status: String(e) } as unknown as Response));
        tried[m] = r.ok ? "ok" : String(r.status);
      }
      out.gemini_models = tried;
    }
  } catch (e) { out.brain = `missing: ${String(e)}`; }
  out.cloudflare_configured = artEnabled();
  if (artEnabled()) { const t = await paint("a red apple on a plain white table", 512, 512); out.cloudflare_test = t ? "ok" : lastArtError; }
  out.pixabay_configured = !!Deno.env.get("PIXABAY_API_KEY");
  lastArtError = ""; const st = await stockPhoto("african woman smiling", 1080, 1350, 0); out.stock_photo_test = st ? "ok" : lastArtError || "no result";
  lastArtError = "";
  const pl = await freePaint("a red apple on a plain white table", 384, 384, 7);
  out.pollinations_test = pl ? "ok" : lastArtError;
  return out;
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method === "GET" && new URL(req.url).searchParams.has("check")) return json(await healthCheck());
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
      .slice(0, 12).map((f: InFile) => ({ url: f.url, name: clip(f.name, 120) || "file", type: clip(f.type, 80), colors: Array.isArray(f.colors) ? f.colors.filter((c) => /^#[0-9a-f]{6}$/i.test(c)).slice(0, 5) : [], cutoutUrl: typeof f.cutoutUrl === "string" && f.cutoutUrl.startsWith(uploadPrefix) ? f.cutoutUrl : undefined }));
    const variationOf = body.variationOf && typeof body.variationOf === "object" ? { title: clip(body.variationOf.title, 60), spec: clip(body.variationOf.spec, 6000), art: clip(body.variationOf.art, 1500) } : null;
    if (!variationOf && !text && !files.length) return json({ error: "Drop in a few words, a link or a file so we know what to design." }, 400);

    // Fair-use limit per visitor per day.
    const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "anon";
    const day = new Date().toISOString().slice(0, 10);
    const who = await sha(ip + day);
    const { data: used } = await db.storage.from(BUCKET).list(`diy/usage/${day}`, { search: who, limit: 50 });
    if ((used?.length || 0) >= DAILY_LIMIT) return json({ error: `You've used today's ${DAILY_LIMIT} free design runs. Come back tomorrow, or let a Guru designer take it from here.`, limit: true }, 429);

    const tStart = Date.now(); // time guards count from here (link reading included)
    // Gather everything the client dropped in.
    const imgFiles = files.filter((f) => IMAGE_TYPES.includes(f.type)).slice(0, 6);
    const docFiles = files.filter((f) => !f.type.startsWith("image/")).slice(0, 4);
    const bare = (text.replace(/https?:\/\/[^\s<>"')\]]+/g, " ").match(/\b(?:www\.)?[a-z0-9-]{2,}\.(?:com\.ng|org\.ng|edu\.ng|gov\.ng|ng|com|org|net|io|co|africa|guru|app|dev|store|shop)\b(?:\/[^\s<>"')\]]*)?/gi) || []).filter((d) => !/@/.test(d)).map((d) => `https://${d}`);
    const links = variationOf ? [] : [...new Set([...(text.match(/https?:\/\/[^\s<>"')\]]+/g) || []), ...bare].map((u) => u.replace(/[.,;:!?]+$/, "")))].slice(0, 5);
    const [imgData, docParts, linkResults] = await Promise.all([
      Promise.all(imgFiles.map(async (f) => { const m = await fetchMedia(f.url, 5_000_000).catch(() => null); const c = f.cutoutUrl ? await fetchMedia(f.cutoutUrl, 6_000_000).catch(() => null) : null; return m ? { ...m, cutout: c ? `data:image/png;base64,${c.data}` : undefined } : null; })),
      Promise.all(docFiles.map(readDoc)),
      Promise.all(links.map(readLink)),
    ]);
    const imgs: Img[] = [];
    imgData.forEach((m, k) => { if (m && IMAGE_TYPES.includes(m.mime)) imgs.push({ name: `img${imgs.length + 1}`, mime: m.mime, data: m.data, colors: imgFiles[k]?.colors, cutout: m.cutout }); });
    const linkLogoNames: string[] = [];
    for (const l of linkResults) {
      if (l.logo && imgs.length < 9) { linkLogoNames.push(`img${imgs.length + 1}`); imgs.push({ name: `img${imgs.length + 1}`, ...l.logo, colors: l.colors, label: "the client's logo, read from their website — put it on every design" }); }
      if (l.shot && imgs.length < 11) imgs.push({ name: `img${imgs.length + 1}`, ...l.shot, label: "screenshot of the client's website/app — research source; may be shown inside a framed treatment for app promos" });
      for (const sp of l.samples || []) if (imgs.length < 11) imgs.push({ name: `img${imgs.length + 1}`, mime: sp.mime, data: sp.data, label: sp.label });
      if (l.image && imgs.length < 11) imgs.push({ name: `img${imgs.length + 1}`, ...l.image, label: "the site's share image (og:image)" });
    }
    const linkPdfs = linkResults.map((l) => (l as { pdf?: string }).pdf).filter(Boolean) as string[];
    const art = true; // pictures always available (stock / FLUX / Pollinations fallback)

    const id = crypto.randomUUID();
    let roles: Role[] = [];
    let copyOut: unknown = null;
    let brandColorsOut: string[] = [];
    let brandFontsOut: string[] = [];
    // deno-lint-ignore no-explicit-any
    let results: PromiseSettledResult<any>[];

    const t0 = tStart;
    let research: Record<string, unknown> | null = null;
    const briefParts = (): Part[] => {
      const parts: Part[] = [{ text: `The client wants a ${format.label}. Everything they dropped in:\n\n"""\n${text || "(no text — work from the files)"}\n"""\n\n${imgs.length ? `Images attached, in order: ${imgs.map((i) => i.name).join(", ")}.` : "No images attached."}` }];
      imgs.forEach((i) => { parts.push({ text: `${i.name}${i.label ? ` (${i.label})` : ""}${i.cutout ? " (a clean background-removed cut-out of this photo is also available)" : ""}${i.colors?.length ? ` (its main colours: ${i.colors.join(", ")})` : ""}:` }); parts.push({ media: { mime: i.mime, data: i.data } }); });
      for (const d of docParts) if (d) parts.push(d);
      for (const l of linkResults) if (l.text) parts.push({ text: l.text });
      for (const pdf of linkPdfs.slice(0, 2)) parts.push({ media: { mime: "application/pdf", data: pdf } });
      if (research) parts.push({ text: `RESEARCH NOTES (from our strategist, verified against everything above):\n${JSON.stringify(research)}` });
      return parts;
    };

    // ===== Research: a strategist reads EVERYTHING first and writes a brand profile the art director must follow =====
    if (!variationOf) {
      try {
        research = parseJson<Record<string, unknown>>(await think(brain, "plan", `You are a brand strategist and researcher at Guru Designers. Study EVERYTHING the client supplied — their words, every image (read all text in images, logos, packaging, past flyers), documents and the web pages from their links, INCLUDING the website screenshots (read every section, service, price, testimonial and the app UI), inner pages, case studies and work samples — and write a precise brief for our art director. Extract facts exactly; never invent. Then think like a senior marketing strategist: decide the objective, the mode (brand vs activation), the audience and their awareness level, the buying situation, the ONE message, the proof, the brand's distinctive assets, the tone and language plan, using these rules:
${MARKETING_RULES}

Decide the industry/category and what works for it using this playbook:
${playbookCatalog()}

Reply with JSON only:
{"brand_name":"","industry":"one of the playbook keys or closest","what_they_offer":"","audience":"","goal":"the ONE thing this design must achieve","key_message":"","must_include":{"names":[],"prices":[],"dates_times":[],"venue":"","phones":[],"handles":[],"websites":[],"other_facts":[]},"brand":{"has_brand":true,"colors":["#RRGGBB"],"fonts_seen":["exact font names used by the brand, from their site/brand guide, or the closest Google Fonts match to the lettering in their logo and past designs; headline font first"],"type_feel":"","tone_of_voice":"","imagery_style":"","dos":[],"donts":[]},"own_designs_style":"style of the client's own past designs if any","references_mood":"mood of designs they like (not theirs)","site_findings":"what the website/app shows: services, sections, case studies, samples, proof, the exact lines it uses","best_assets":["img names worth featuring (logo, client photos, website samples) and why"],${STRATEGY_FIELDS},"language":"English / Pidgin / Yoruba mix etc.","industry_playbook":"the playbook advice that applies, adapted to this brand","risks":"anything ambiguous or missing"}`, briefParts()));
      } catch (e) { console.error("research skipped", e); }
    }

    if (category !== "logo") {
      // ===== Layout system: the AI picks and fills professional layouts; we render them exactly =====
      let opts: LOpt[];
      let plannedBrand: string[] = [];
      if (variationOf?.spec) {
        let base: LOpt | null = null;
        try { base = JSON.parse(variationOf.spec); } catch { /* old format */ }
        if (!base?.layout) return json({ error: "Please start a new design for more options." }, 400);
        roles = Array.isArray(body.roles) ? body.roles : [];
        const alts = layoutsForFormat(category).map((l) => l.id).filter((x) => x !== base!.layout);
        const pairs = Object.keys(PAIRS).filter((x) => x !== base!.pair);
        const pal = normPalette(base.palette);
        opts = [
          { ...base, title: `${variationOf.title} · fresh art`, why: "Same design, new artwork." },
          { ...base, pair: pairs[Math.floor(Math.random() * pairs.length)], title: `${variationOf.title} · new type`, why: "Same layout with a different type personality." },
          { ...base, layout: alts[Math.floor(Math.random() * alts.length)] || base.layout, title: `${variationOf.title} · new layout`, why: "Your words and colours in a different layout." },
          { ...base, palette: { ...pal, bg: pal.accent, accent: pal.bg }, title: `${variationOf.title} · colour flip`, why: "Same idea with the colours turned around." },
        ];
      } else {
        const planned = parseJson<{ assets?: Role[]; brand_colors?: string[]; options: LOpt[] }>(await think(brain, "plan", layoutDirectorSystem(category, art), briefParts()));
        if (!planned?.options?.length) throw new Error("art director returned no options");
        // Self-review: a second look by the art director against the checklist (catches weak copy, clashing colours, sameness).
        let finalPlan = planned;
        if (Date.now() - t0 < 60_000) try {
          const critique = parseJson<typeof planned>(await think(brain, "plan", `You are the creative director reviewing your team's plan before it goes to a paying client. Fix anything weak and return the improved plan in the SAME JSON shape (all fields). Checklist:
- Does every option clearly serve the summary's one message and one action? Is each headline specific, emotional and under 7 words (no clichés)?
- Are ALL facts (names, prices, dates, phones, handles, addresses) exactly as in the brief, and nothing invented?
- Is the client's ORIGINAL message kept — their own lines, claims and language mix (Pidgin/Yoruba lines included), for the audience they really serve? If any option drifted (new claims, corporate jargon, a different audience), restore the client's message.
${STRATEGY_QA}
- Did the plan use what the website says (logo, exact brand colours, the services and wording on the site)? Where a client photo exists, do at least 3 options use it (use_photo true), with billboard_cutout among them?
- Do the 4 options truly differ in personality (clear / bold / elegant / playful), layout, palette and type pair?
- Is EVERY option fully on-brand (brand colours only + neutrals, brand type feel, brand tone of voice, brand imagery style per brand_direction)? Anything off-brand must be corrected.
- Do palettes follow 60/30/10 with strong text contrast?
- Does each art prompt describe a vivid, specific, on-brief subject (not generic stock), with matching wardrobe/colours?
- Do the pictures, icons and props match the brand's imagery style AND the industry (real subjects of this business, wardrobe/props in brand colours)?
- Does each option have a clear composition_plan and a fitting picture treatment?
- Does each option have only ONE standout element (Von Restorff) and at most two font weights?
- Does each option have a named concept and a subtle, clever idea (not just a template)? Any AI tells (purple gradients, glows, emoji labels, shouty caps, generic blobs)? Remove them.
- Are only valid layout ids for this format used? (${layoutsForFormat(category).map((l) => l.id).join(", ")})`, [{ text: `BRIEF:
"""
${text.slice(0, 3000)}
"""

PLAN:
${JSON.stringify(planned)}` }]));
          if (critique?.options?.length >= 2) finalPlan = { ...planned, ...critique, assets: planned.assets };
        } catch (e) { console.error("critique skipped", e); }
        roles = (finalPlan.assets || []).filter((a) => imgs.some((i) => i.name === a.name));
        plannedBrand = planned.brand_colors || [];
        opts = finalPlan.options.slice(0, 5);
      }
      // The client's logo: the one the planner marked, else the logo read from their website.
      const logoImg = imgs.find((i) => roles.some((r) => r.name === i.name && r.role === "logo")) || imgs.find((i) => linkLogoNames.includes(i.name));
      const textHex = (text.match(/#[0-9a-fA-F]{6}\b/g) || []);
      const linkColors = linkResults.flatMap((l) => l.colors || []);
      const ownDesigns = imgs.filter((i) => roles.some((r) => r.name === i.name && r.role === "brand")).flatMap((i) => (i.colors || []).slice(0, 2));
      const researchColors = ((research?.brand as { colors?: string[] } | undefined)?.colors || []).filter((c) => /^#[0-9a-f]{6}$/i.test(c));
      const brandColors: string[] = variationOf ? (Array.isArray(body.brandColors) ? body.brandColors : []) : [...new Set([...(logoImg?.colors || []), ...textHex, ...linkColors, ...researchColors, ...(Array.isArray(plannedBrand) ? plannedBrand : []), ...ownDesigns].map((c) => c.toUpperCase()))].slice(0, 6);
      const photoImg = imgs.find((i) => roles.some((r) => r.name === i.name && r.role === "photo"));
      const logoUri = logoImg ? `data:${logoImg.mime};base64,${logoImg.data}` : null;
      const photoCutout = !!photoImg?.cutout;
      const photoUri = photoImg ? photoImg.cutout || `data:${photoImg.mime};base64,${photoImg.data}` : null;
      const allowed = layoutsForFormat(category);
      copyOut = opts[0]?.copy || null;
      brandColorsOut = brandColors;
      // Brand fonts: from the research (brand guide / logo lettering) and fonts found on their website. Used by EVERY option when available.
      let brandPair = false;
      if (!variationOf || body.brandFonts) {
        const candidates = [...new Set([...(Array.isArray(body.brandFonts) ? body.brandFonts : []), ...(((research?.brand as { fonts_seen?: string[] } | undefined)?.fonts_seen) || []), ...linkResults.flatMap((l) => l.fonts || [])].map((f) => String(f).trim()).filter(Boolean))].slice(0, 4);
        const found: { f: string; ws: number[] }[] = [];
        for (const f of candidates) { const ws = await probeFont(f); if (ws.length) found.push({ f, ws }); if (found.length === 2) break; }
        if (found.length) {
          const d = found[0], b = found[1] || found[0];
          const heavy = (ws: number[]) => ws.filter((w) => w >= 700)[0] || Math.max(...ws);
          const regular = (ws: number[]) => ws.includes(400) ? 400 : Math.min(...ws);
          const semi = (ws: number[]) => ws.find((w) => w >= 600) || Math.max(...ws);
          setBrandPair({ f: d.f, w: heavy(d.ws) }, { f: b.f, w: regular(b.ws), bw: semi(b.ws) });
          brandPair = true;
          brandFontsOut = found.map((x) => x.f);
        }
      }
      const webContact = opts.flatMap((o) => o.copy?.contacts || []).find((c) => c?.kind === "web")?.text || /https?:\/\/[^\s"')]+|\b[a-z0-9-]+\.(?:com|ng|com\.ng|org|net|io|co|africa|guru)\b/i.exec(text)?.[0];
      const qr = webContact ? await qrFor(/^https?:/i.test(webContact) ? webContact : `https://${webContact.replace(/^\/+/, "")}`) : null;
      const brief = [research?.brand_name, research?.industry, research?.goal, (research?.brand as { tone_of_voice?: string } | undefined)?.tone_of_voice].filter(Boolean).join(" · ") || text.slice(0, 300);
      type Built = { o: LOpt; i: number; svg: string; layoutId: string; pair: PairId; P: Palette; source: string; score?: Score };
      const build = async (o: LOpt, i: number, attempt = 0): Promise<Built> => {
        const layout = layoutFor(o.layout) && allowed.some((l) => l.id === o.layout) ? layoutFor(o.layout)! : allowed[i % allowed.length];
        const pair = (brandPair ? "brand" : o.pair in PAIRS ? o.pair : "jakarta") as PairId;
        const P = enforceBrand(normPalette(o.palette), brandColors);
        const composition = layout.art(P.bg);
        const usePhoto = !!(o.use_photo && photoUri);
        const [pic] = await Promise.all([
          usePhoto ? Promise.resolve({ uri: photoUri, source: "client" }) : composition && (o.art || o.photo_query) ? picture(attempt ? { ...o, photo_query: attempt % 2 ? undefined : o.photo_query } : o, composition, format.w, format.h, i + attempt * 3, [(research?.brand as { imagery_style?: string } | undefined)?.imagery_style, research?.industry ? `industry: ${research.industry}` : ""].filter(Boolean).join("; "), Date.now() - t0 < 70_000 ? { brain, brief: `${brief}. ${o.art || o.photo_query || ""}` } : undefined) : Promise.resolve({ uri: null, source: "none" }),
          ensureFonts(pair, layout.id),
        ]);
        let artUri = pic.uri;
        // Retouch pass: check the picture and find its focal point; repaint once if it has text/watermarks/defects.
        let focus: { x: number; y: number } | undefined;
        let mirror = false;
        const want = WANT[layout.id];
        // Mirror only when the picture has no text/logos: subject on the wrong side, or looking out of the frame.
        const decideMirror = (chk: Inspect) => {
          if (!want || chk.hasText !== false || !chk.focus) return false;
          const wrongSide = (want.x >= 0.6 && chk.focus.x < 0.42) || (want.x <= 0.4 && chk.focus.x > 0.58);
          const looksAway = (want.x >= 0.6 && chk.facing === "right") || (want.x <= 0.4 && chk.facing === "left");
          return wrongSide || (looksAway && Math.abs(chk.focus.x - 0.5) < 0.2);
        };
        if (artUri && pic.source !== "client" && Date.now() - t0 < 85_000) {
          let chk = await inspectPicture(brain, artUri, composition || "");
          // Retoucher rejects it → try the next cast photo before repainting.
          for (const alt of (pic as { alts?: string[] }).alts || []) {
            if (chk.ok || Date.now() - t0 > 90_000) break;
            const u = await fetchImage(alt).catch(() => null);
            if (u) { const c2 = await inspectPicture(brain, u, composition || ""); if (c2.ok || (c2.quality || 0) > (chk.quality || 0)) { artUri = u; chk = c2; } }
          }
          if (!chk.ok && o.art) {
            const again = await freePaint(`${o.art}. ${composition} High-end advertising photography, crisp detail, natural skin tones.`, format.w, format.h, Math.floor(Math.random() * 1e6));
            if (again) { artUri = again; chk = await inspectPicture(brain, again, composition || ""); }
          }
          focus = chk.focus;
          mirror = decideMirror(chk);
        } else if (artUri && pic.source === "client" && !photoCutout) {
          const chk = await inspectPicture(brain, artUri, "any");
          focus = chk.focus;
          mirror = decideMirror(chk);
        }
        // Word budget: trim the least important copy first (subline, then extra bullets, then kicker) — never the headline, facts or CTA.
        const budget = WORD_BUDGET[category] || 30;
        const wc = (c: LCopy) => [c?.headline, c?.subline, c?.kicker, c?.cta, ...(c?.bullets || [])].filter(Boolean).join(" ").split(/\s+/).filter(Boolean).length;
        let cp = { ...(o.copy || {}) } as LCopy;
        if (wc(cp) > budget && cp.subline && (cp.bullets?.length || 0) > 0) cp = { ...cp, subline: "" };
        while (wc(cp) > budget && (cp.bullets?.length || 0) > 2) cp = { ...cp, bullets: cp.bullets!.slice(0, -1) };
        if (wc(cp) > budget && cp.subline) cp = { ...cp, subline: "" };
        if (wc(cp) > budget && cp.kicker && layout.id !== "billboard_cutout") cp = { ...cp, kicker: "" };
        o = { ...o, copy: cp };
        const treatment: Treatment = (["full", "graded", "duotone", "mono", "framed"] as Treatment[]).includes(o.treatment as Treatment) ? o.treatment as Treatment : "graded";
        const svg0 = renderLayout(layout, { W: format.w, H: format.h, P, pair, copy: { ...o.copy, brand: o.copy?.brand || "" }, art: artUri, logo: logoUri, logoAspect: logoImg ? aspectOf(logoImg.data) : undefined, photo: usePhoto ? photoUri : null,
          treatment: usePhoto && photoCutout ? "full" : treatment, focus, artAspect: imgAspect(artUri), cutout: usePhoto && photoCutout ? photoUri : null, qr, mirror });
        return { o, i, svg: await finalise(svg0, {}), layoutId: layout.id, pair, P, source: pic.source };
      };
      const qc = async (bt: Built) => { const png = Date.now() - t0 < 105_000 ? await rasterize(bt.svg) : null; bt.score = png ? await scoreDesign(brain, png, brief) : { score: 7, issues: "", fix: "none" }; return bt; };

      // 1) Build every candidate and score it.
      const first = await Promise.allSettled(opts.map((o, i) => build(o, i).then(qc)));
      let built = first.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
      // 2) Repair anything below ship quality (one targeted fix each, while time allows).
      const weak = built.filter((b) => (b.score?.score ?? 7) < 8 && b.score?.fix !== "none");
      if (weak.length && Date.now() - t0 < 80_000) {
        const alts = allowed.map((l) => l.id);
        const repaired = await Promise.allSettled(weak.map((b) => {
          const f = b.score!.fix, o = { ...b.o };
          if (f === "layout") o.layout = alts.find((x) => x !== b.layoutId && !built.some((y) => y.layoutId === x)) || alts.find((x) => x !== b.layoutId) || o.layout;
          if (f === "treatment") o.treatment = o.treatment === "framed" ? "duotone" : "framed";
          if (f === "copy" && o.copy?.subline) o.copy = { ...o.copy, subline: "", bullets: (o.copy.bullets || []).slice(0, 3) };
          return build(o, b.i, 1).then(qc);
        }));
        repaired.forEach((r, k) => { if (r.status === "fulfilled" && (r.value.score?.score ?? 0) > (weak[k].score?.score ?? 0)) built = built.map((x) => (x === weak[k] ? r.value : x)); });
      }
      // 3) Keep the best 4, preferring different layouts.
      built.sort((x, y) => (y.score?.score ?? 0) - (x.score?.score ?? 0));
      const chosen: Built[] = [];
      for (const bt of built) if (chosen.length < 4 && !chosen.some((c) => c.layoutId === bt.layoutId)) chosen.push(bt);
      for (const bt of built) if (chosen.length < 4 && !chosen.includes(bt)) chosen.push(bt);
      results = await Promise.allSettled(chosen.map(async (bt, k) => {
        const path = `diy/results/${day}/${id}/${k + 1}.svg`;
        const { error } = await db.storage.from(BUCKET).upload(path, new Blob([bt.svg], { type: "image/svg+xml" }), { contentType: "image/svg+xml", upsert: true });
        if (error) throw error;
        const fixed: LOpt = { ...bt.o, layout: bt.layoutId, pair: bt.pair, palette: bt.P };
        return { title: bt.o.title, why: bt.o.why, style: bt.layoutId, picture: bt.source, quality: bt.score?.score, spec: JSON.stringify(fixed), art: bt.o.art || null, url: db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl, w: format.w, h: format.h };
      }));
    } else {
      // ===== Logos: drawn as clean vector marks =====
      let plan: Plan;
      if (variationOf?.spec) {
        plan = {
          copy: body.copy || { brand: "", headline: "", subline: "", details: [], cta: "" },
          assets: Array.isArray(body.roles) ? body.roles : [],
          options: [1, 2, 3, 4].map((n) => ({
            style_id: "variation", title: `${variationOf.title} · take ${n}`, why: "A fresh take on the option you picked.", art: null,
            spec: `${variationOf.spec}\n\nThis is take ${n} of 4: keep the same direction, palette family, fonts and exact text, but explore a fresh, equally polished version of the mark.`,
          })),
        };
      } else {
        plan = parseJson<Plan>(await think(brain, "plan", artDirectorSystem(category, false), briefParts()));
        if (!plan?.options?.length) throw new Error("art director returned no options");
        plan.options = plan.options.slice(0, 4);
      }
      roles = (plan.assets || []).filter((a) => imgs.some((i) => i.name === a.name));
      copyOut = plan.copy;
      const placeable = roles.filter((a) => a.role === "logo" || a.role === "photo");
      results = await Promise.allSettled(plan.options.map(async (o, i) => {
        const assets: Record<string, string> = Object.fromEntries(placeable.map((a) => { const im = imgs.find((x) => x.name === a.name)!; return [a.name, `data:${im.mime};base64,${im.data}`]; }));
        const listed = placeable.map((a) => `asset:${a.name} (${a.role})`);
        const parts: Part[] = [{ text: `Design this ${format.label} (${format.w}×${format.h}).\n\nDirection: ${o.title}\n\nSpec:\n${o.spec}\n\n${listed.length ? `Images you may place: ${listed.join(", ")}. They are shown below.` : "No images to place — design with vector graphics and type only."}` }];
        for (const a of placeable) { const im = imgs.find((x) => x.name === a.name)!; parts.push({ text: `asset:${a.name} (${a.role}):` }); parts.push({ media: { mime: im.mime, data: im.data } }); }
        const svg = await finalise(await think(brain, "design", designerSystem(category), parts), assets);
        const path = `diy/results/${day}/${id}/${i + 1}.svg`;
        const { error } = await db.storage.from(BUCKET).upload(path, new Blob([svg], { type: "image/svg+xml" }), { contentType: "image/svg+xml", upsert: true });
        if (error) throw error;
        return { title: o.title, why: o.why, style: o.style_id, spec: o.spec, art: null, url: db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl, w: format.w, h: format.h };
      }));
    }
    const options = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
    if (!options.length) {
      const reason = results.find((r) => r.status === "rejected") as PromiseRejectedResult | undefined;
      throw reason?.reason instanceof EngineError ? reason.reason : new Error("no designs");
    }

    const manifest = { id, at: new Date().toISOString(), research, brain: brain.kind, art, category, text, files, links, roles, copy: copyOut, options: options.map(({ spec: _s, ...o }) => o) };
    await Promise.all([
      db.storage.from(BUCKET).upload(`diy/jobs/${day}/${id}.json`, new Blob([JSON.stringify(manifest)], { type: "application/json" }), { upsert: true }),
      db.storage.from(BUCKET).upload(`diy/usage/${day}/${who}-${id}.txt`, new Blob(["1"]), { upsert: true }),
    ]);

    return json({ id, copy: copyOut, roles, brandColors: brandColorsOut, brandFonts: brandFontsOut, research: research ? { industry: research.industry, brand_name: research.brand_name, goal: research.goal } : null, options, remaining: Math.max(0, DAILY_LIMIT - (used?.length || 0) - 1) });
  } catch (e) {
    console.error("diy-design", e);
    const code = e instanceof EngineError ? e.code : "other";
    if (code === "busy") return json({ error: "Lots of people are designing right now. Please try again in a minute." }, 429);
    if (code === "credit" || code === "setup") return json({ error: "Our design engine is taking a short break." }, 503);
    return json({ error: "We couldn't finish your designs this time." }, 500);
  }
});
