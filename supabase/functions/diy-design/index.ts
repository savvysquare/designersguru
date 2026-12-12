// Guru DIY — turns a plain-language BRIEF (never a "prompt") into 4 finished design options.
// 1) An art-director model reads the brief + uploads, fixes the copy, and picks 4 distinct
//    directions from the inspiration base. 2) An image model renders all 4 in parallel.
// Results are stored in the brief-uploads bucket under diy/ so links keep working.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { DIY_FORMATS, DIY_STYLES } from "../_shared/diy-styles.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const GATEWAY = "https://ai.gateway.lovable.dev/v1/chat/completions";
const PLANNER_MODEL = "google/gemini-2.5-pro";
const IMAGE_MODELS = ["google/gemini-3-pro-image-preview", "google/gemini-2.5-flash-image"];
const DAILY_LIMIT = 6; // design runs per visitor per day (each run = 4 options)
const BUCKET = "brief-uploads";

const clip = (v: unknown, n = 400) => (typeof v === "string" ? v.trim().slice(0, n) : "");
const urls = (v: unknown, n: number) => (Array.isArray(v) ? v.filter((u) => typeof u === "string" && /^https:\/\//.test(u)).slice(0, n) : []);

async function sha(s: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("").slice(0, 16);
}

async function callGateway(key: string, body: unknown, timeoutMs: number) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(GATEWAY, { method: "POST", signal: ctl.signal, headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (!r.ok) { const e = new Error(`gateway ${r.status}`) as Error & { status?: number }; e.status = r.status; throw e; }
    return await r.json();
  } finally { clearTimeout(t); }
}

type Plan = {
  copy: { brand: string; headline: string; subline: string; details: string[]; cta: string };
  options: { style_id: string; title: string; why: string; prompt: string }[];
};

const PLAN_TOOL = {
  type: "function",
  function: {
    name: "design_plan",
    description: "The final copy and four distinct design directions with complete image-model instructions.",
    parameters: {
      type: "object",
      properties: {
        copy: {
          type: "object",
          properties: {
            brand: { type: "string" }, headline: { type: "string" }, subline: { type: "string" },
            details: { type: "array", items: { type: "string" } }, cta: { type: "string" },
          },
          required: ["brand", "headline", "subline", "details", "cta"],
        },
        options: {
          type: "array", minItems: 4, maxItems: 4,
          items: {
            type: "object",
            properties: {
              style_id: { type: "string" }, title: { type: "string", description: "2–4 word name the client sees" },
              why: { type: "string", description: "one short sentence on why this suits their audience" },
              prompt: { type: "string", description: "complete, self-contained instruction for the image model" },
            },
            required: ["style_id", "title", "why", "prompt"],
          },
        },
      },
      required: ["copy", "options"],
    },
  },
};

function plannerSystem(category: string) {
  const f = DIY_FORMATS[category];
  const library = DIY_STYLES.map((s) => `- ${s.id} — ${s.name}: ${s.look}. Palette: ${s.palette}. Type: ${s.type}. Layout: ${s.layout}. Best for: ${s.bestFor.join(", ")}`).join("\n");
  return `You are the senior art director at Guru Designers, an award-level studio in Nigeria. A client has filled a short BRIEF (not a prompt — most clients cannot describe design well). Every decision is yours. They must love at least one of four options on the first try, with no back-and-forth.

Deliverable: ${f.brief}. Format: ${f.ratio}.

Your job:
1. COPY — Rewrite their words into flawless, short, persuasive marketing copy. Fix spelling and grammar, keep names, prices, dates, phone numbers and addresses EXACTLY as given (never invent contact details, prices or dates). Headline max 7 words. Keep total on-design text minimal; designs with less text look more premium. For a logo, copy is just the brand name (and tagline if given).
2. DIRECTIONS — Choose FOUR clearly different directions from the inspiration base below that genuinely fit this business, audience and occasion. Option 1 is your safest, most on-target pick; option 4 your boldest. If the client uploaded past designs, make one option clearly evolve their existing style. If a mood was requested, honour it in at least two options.
3. PROMPTS — For each option write a complete, self-contained instruction for an image model: state the deliverable and exact aspect ratio, describe composition, hierarchy, palette (use the client's colours/logo colours when given), typography, imagery and finishing. Quote every piece of on-design text EXACTLY in double quotes and say it must be spelled exactly like that, perfectly legible, with nothing else written. If a logo is attached, say "place the attached logo exactly as provided, undistorted". If photos are attached, say how to use them. Ask for professional studio quality: balanced spacing, clear focal point, aligned grid, no watermarks, no fake gibberish text, no borders around the canvas, no mockup frame unless the format requires it.

Inspiration base (pick by id):
${library}`;
}

async function generateImage(key: string, prompt: string, refs: string[]) {
  const content: unknown[] = [{ type: "text", text: prompt }];
  for (const u of refs) content.push({ type: "image_url", image_url: { url: u } });
  let lastErr: unknown;
  for (const [i, model] of IMAGE_MODELS.entries()) {
    try {
      const data = await callGateway(key, { model, messages: [{ role: "user", content }], modalities: ["image", "text"] }, i === 0 ? 80_000 : 45_000);
      const img = data?.choices?.[0]?.message?.images?.[0]?.image_url?.url as string | undefined;
      if (img?.startsWith("data:image")) return img;
      lastErr = new Error("no image returned");
    } catch (e) { lastErr = e; if ((e as { status?: number }).status === 402) throw e; }
  }
  throw lastErr;
}

function dataUrlToBytes(d: string) {
  const [meta, b64] = d.split(",");
  const type = /data:(.*?);/.exec(meta)?.[1] || "image/png";
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return { bytes, type };
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!KEY) throw new Error("LOVABLE_API_KEY not configured");
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const body = await req.json().catch(() => ({}));

    const category = clip(body.category, 20);
    if (!DIY_FORMATS[category]) return json({ error: "Pick what you'd like designed." }, 400);
    const b = body.brief || {};
    const brief = {
      brand: clip(b.brand, 80), business: clip(b.business, 200), message: clip(b.message, 300), details: clip(b.details, 600),
      audience: clip(b.audience, 120), mood: clip(b.mood, 60), colours: clip(b.colours, 120), extra: clip(b.extra, 400),
    };
    if (!brief.brand && !brief.message) return json({ error: "Tell us your brand name or your main message." }, 400);
    const logo = urls(body.logo ? [body.logo] : [], 1);
    const past = urls(body.past, 4);
    const photos = urls(body.photos, 3);
    const variationOf = body.variationOf && typeof body.variationOf === "object" ? { title: clip(body.variationOf.title, 60), prompt: clip(body.variationOf.prompt, 4000) } : null;

    // Fair-use limit per visitor per day (by IP hash, stored as tiny marker files).
    const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "anon";
    const day = new Date().toISOString().slice(0, 10);
    const who = await sha(ip + day);
    const { data: used } = await db.storage.from(BUCKET).list(`diy/usage/${day}`, { search: who, limit: 50 });
    if ((used?.length || 0) >= DAILY_LIMIT) return json({ error: `You've used today's ${DAILY_LIMIT} free design runs. Come back tomorrow, or let a Guru designer take it from here.`, limit: true }, 429);

    // 1) Art direction
    let plan: Plan;
    if (variationOf?.prompt) {
      plan = {
        copy: body.copy || { brand: brief.brand, headline: "", subline: "", details: [], cta: "" },
        options: [1, 2, 3, 4].map((n) => ({
          style_id: "variation", title: `${variationOf.title} · take ${n}`, why: "A fresh take on the option you picked.",
          prompt: `${variationOf.prompt}\n\nCreate a fresh, equally polished variation (take ${n} of 4): keep the same direction, palette family and exact text, but change the composition${n > 2 ? ", imagery and focal point" : " and accent details"}.`,
        })),
      };
    } else {
      const userText = `BRIEF for a ${DIY_FORMATS[category].label}:
Brand name: ${brief.brand || "(not given)"}
What they do: ${brief.business || "(not given)"}
Main message / what people should know or do: ${brief.message || "(not given)"}
Details to include (keep exact): ${brief.details || "(none)"}
Who it's for: ${brief.audience || "(let the art director decide)"}
Mood: ${brief.mood || "(let the art director decide)"}
Colours: ${brief.colours || (logo.length ? "use the logo's colours" : "(let the art director decide)")}
Anything else: ${brief.extra || "(none)"}
Attached: ${logo.length ? "their logo (image 1)" : "no logo"}${past.length ? `, ${past.length} of their past designs` : ""}${photos.length ? `, ${photos.length} photo(s) to feature` : ""}.`;
      const content: unknown[] = [{ type: "text", text: userText }];
      for (const u of [...logo, ...past, ...photos]) content.push({ type: "image_url", image_url: { url: u } });
      const data = await callGateway(KEY, {
        model: PLANNER_MODEL,
        messages: [{ role: "system", content: plannerSystem(category) }, { role: "user", content }],
        tools: [PLAN_TOOL], tool_choice: { type: "function", function: { name: "design_plan" } },
      }, 45_000);
      const args = data?.choices?.[0]?.message?.tool_calls?.[0]?.function?.arguments;
      plan = typeof args === "string" ? JSON.parse(args) : args;
      if (!plan?.options?.length) throw new Error("planner returned no options");
      plan.options = plan.options.slice(0, 4);
    }

    // 2) Render all four in parallel
    const refs = [...logo, ...photos];
    const id = crypto.randomUUID();
    const results = await Promise.allSettled(plan.options.map(async (o, i) => {
      const img = await generateImage(KEY, `${o.prompt}\n\nFinal output: one finished ${DIY_FORMATS[category].label}, aspect ratio ${DIY_FORMATS[category].ratio}.`, refs);
      const { bytes, type } = dataUrlToBytes(img);
      const path = `diy/results/${day}/${id}/${i + 1}.${type.includes("jpeg") ? "jpg" : "png"}`;
      const { error } = await db.storage.from(BUCKET).upload(path, bytes, { contentType: type, upsert: true });
      if (error) throw error;
      return { title: o.title, why: o.why, style: o.style_id, prompt: o.prompt, url: db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl };
    }));
    const options = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
    const outOfCredit = results.some((r) => r.status === "rejected" && (r.reason as { status?: number })?.status === 402);
    if (!options.length) return json({ error: outOfCredit ? "Our design engine is taking a short break. Please try again in a little while." : "We couldn't finish your designs this time. Please try once more." }, outOfCredit ? 402 : 502);

    // Record the job (admin can review it later) and count usage
    const manifest = { id, at: new Date().toISOString(), category, brief, logo, past, photos, copy: plan.copy, options: options.map(({ prompt: _p, ...o }) => o) };
    await Promise.all([
      db.storage.from(BUCKET).upload(`diy/jobs/${day}/${id}.json`, new Blob([JSON.stringify(manifest)], { type: "application/json" }), { upsert: true }),
      db.storage.from(BUCKET).upload(`diy/usage/${day}/${who}-${id}.txt`, new Blob(["1"]), { upsert: true }),
    ]);

    return json({ id, copy: plan.copy, options, remaining: Math.max(0, DAILY_LIMIT - (used?.length || 0) - 1) });
  } catch (e) {
    console.error("diy-design", e);
    const status = (e as { status?: number }).status;
    if (status === 429) return json({ error: "Lots of people are designing right now. Please try again in a minute." }, 429);
    if (status === 402) return json({ error: "Our design engine is taking a short break. Please try again in a little while." }, 402);
    return json({ error: "Something went wrong on our side. Please try again." }, 500);
  }
});
