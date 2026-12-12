import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Check, Download, ImagePlus, Loader2, Megaphone, MessageCircle, Palette, PenTool, RefreshCw, Sparkles, Wand2, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { toast } from "@/hooks/use-toast";
import { CardHeader, headerButton, inputClass } from "@/components/card/CardUI";
import { SiteFooter } from "@/components/site/SiteFooter";
import { CONTACT } from "@/lib/site";
import { DIY_AUDIENCES, DIY_KINDS, DIY_MOODS, shrinkImage, svgToPng, type DiyOption, type DiyResult } from "@/lib/diy";

const LAST_KEY = "guru-diy-last";
const STAGES = ["Reading your brief", "Polishing your words", "Choosing four design directions", "Designing your options", "Checking spacing, spelling and contrast", "Almost there — final touches"];

type Upload = { url: string; name: string };

async function uploadFile(file: File, folder: string, keepPng = false): Promise<Upload> {
  const blob = await shrinkImage(file, folder === "logo" ? 1024 : 1600, keepPng);
  const ext = blob.type === "image/png" ? "png" : blob.type === "image/webp" ? "webp" : "jpg";
  const path = `diy/uploads/${folder}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from("brief-uploads").upload(path, blob, { contentType: blob.type || file.type });
  if (error) throw error;
  return { url: supabase.storage.from("brief-uploads").getPublicUrl(path).data.publicUrl, name: file.name };
}

function saveBlob(blob: Blob, filename: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

async function downloadDesign(o: DiyOption, name: string, as: "png" | "svg") {
  try {
    if (as === "svg") return saveBlob(await (await fetch(o.url)).blob(), `${name}.svg`);
    saveBlob(await svgToPng(o.url, o.w || 1080, o.h || 1080), `${name}.png`);
  } catch { window.open(o.url, "_blank"); }
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition-colors ${active ? "border-foreground bg-foreground text-background" : "border-border bg-card text-foreground/80 hover:border-foreground/40"}`}>
      {active && <Check className="h-3.5 w-3.5" />}{children}
    </button>
  );
}

function UploadSlot({ label, hint, items, max, busy, onPick, onRemove }: { label: string; hint: string; items: Upload[]; max: number; busy: boolean; onPick: (f: File[]) => void; onRemove: (i: number) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className="rounded-3xl border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0"><p className="text-sm font-bold">{label}</p><p className="text-xs text-muted-foreground">{hint}</p></div>
        {items.length < max && (
          <button type="button" onClick={() => ref.current?.click()} disabled={busy} className={headerButton}>
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ImagePlus className="h-3.5 w-3.5" />} Add
          </button>
        )}
      </div>
      <input ref={ref} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" multiple={max > 1} className="hidden" onChange={(e) => { onPick(Array.from(e.target.files || []).slice(0, max - items.length)); e.target.value = ""; }} />
      {items.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {items.map((u, i) => (
            <div key={u.url} className="relative h-16 w-16 overflow-hidden rounded-2xl border border-border bg-secondary">
              <img src={u.url} alt={u.name} className="h-full w-full object-contain" />
              <button type="button" onClick={() => onRemove(i)} aria-label="Remove" className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-foreground/80 text-background"><X className="h-3 w-3" /></button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Diy() {
  const [kind, setKind] = useState("flyer");
  const [brief, setBrief] = useState({ brand: "", business: "", message: "", details: "", extra: "" });
  const [audience, setAudience] = useState("");
  const [mood, setMood] = useState("");
  const [colourMode, setColourMode] = useState<"guru" | "logo" | "mine">("guru");
  const [colours, setColours] = useState(["#FF4A1C", "#111111", "#F5F0E8"]);
  const [logo, setLogo] = useState<Upload[]>([]);
  const [past, setPast] = useState<Upload[]>([]);
  const [photos, setPhotos] = useState<Upload[]>([]);
  const [uploading, setUploading] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [stage, setStage] = useState(0);
  const [result, setResult] = useState<DiyResult | null>(null);
  const [open, setOpen] = useState<DiyOption | null>(null);
  const [handoff, setHandoff] = useState("");
  const resultsRef = useRef<HTMLDivElement>(null);

  const k = useMemo(() => DIY_KINDS.find((x) => x.key === kind)!, [kind]);
  const set = (key: keyof typeof brief, v: string) => setBrief((b) => ({ ...b, [key]: v }));

  useEffect(() => {
    try { const saved = JSON.parse(localStorage.getItem(LAST_KEY) || "null"); if (saved?.options?.length && saved.options[0].spec) setResult(saved); } catch { /* ignore */ }
  }, []);
  useEffect(() => {
    if (!running) return;
    setStage(0);
    const t = setInterval(() => setStage((s) => Math.min(s + 1, STAGES.length - 1)), 9000);
    return () => clearInterval(t);
  }, [running]);

  const pick = (folder: string, setter: React.Dispatch<React.SetStateAction<Upload[]>>) => async (files: File[]) => {
    if (!files.length) return;
    setUploading(folder);
    try {
      const done = await Promise.all(files.map((f) => uploadFile(f, folder, folder === "logo")));
      setter((cur) => [...cur, ...done]);
      if (folder === "logo" && colourMode === "guru") setColourMode("logo");
    } catch { toast({ title: "Upload didn't go through", description: "Please check your connection and try again.", variant: "destructive" }); }
    finally { setUploading(null); }
  };

  const run = async (variationOf?: DiyOption) => {
    if (!variationOf && !brief.brand.trim() && !brief.message.trim()) {
      toast({ title: "Tell us a little first", description: "Your brand name or main message is enough to start." });
      return;
    }
    setRunning(true);
    setOpen(null);
    setHandoff("");
    setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    try {
      const body = {
        category: variationOf ? result?.kind || kind : kind,
        brief: { ...brief, audience, mood, colours: colourMode === "mine" ? colours.join(", ") : colourMode === "logo" ? "use the colours in my logo" : "" },
        logo: logo[0]?.url, past: past.map((p) => p.url), photos: photos.map((p) => p.url),
        ...(variationOf ? { variationOf: { title: variationOf.title.split(" · ")[0], spec: variationOf.spec }, copy: result?.copy } : {}),
      };
      const { data, error } = await supabase.functions.invoke("diy-design", { body });
      if (error) { const parsed = await error.context?.json?.().catch(() => null); throw new Error(parsed?.error || "Something went wrong. Please try again."); }
      if (data?.error) throw new Error(data.error);
      const next: DiyResult = { ...data, kind: body.category };
      setResult(next);
      try { localStorage.setItem(LAST_KEY, JSON.stringify(next)); } catch { /* ignore */ }
    } catch (e) {
      // Never leave a customer stuck: hand the brief to a Guru designer instead.
      setHandoff((e as Error).message);
    } finally { setRunning(false); }
  };

  const resultKind = DIY_KINDS.find((x) => x.key === result?.kind) || k;
  const briefLink = () => {
    const lines = [
      `Hi Guru Designers! Please design this ${k.label.toLowerCase()} for me (from Guru DIY):`,
      brief.brand && `Brand: ${brief.brand}`, brief.business && `What we do: ${brief.business}`,
      brief.message && `${k.message.replace("?", "")}: ${brief.message}`, brief.details && `Details: ${brief.details}`,
      audience && `For: ${audience}`, mood && `Feel: ${mood}`,
      colourMode === "mine" ? `Colours: ${colours.join(", ")}` : colourMode === "logo" ? "Colours: from my logo" : "",
      brief.extra && `Also: ${brief.extra}`,
      ...[...logo, ...past, ...photos].map((u, i) => `File ${i + 1}: ${u.url}`),
    ].filter(Boolean);
    return `${CONTACT.whatsapp}?text=${encodeURIComponent(lines.join("\n"))}`;
  };
  const fileName = (o: DiyOption) => `guru-diy-${o.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  const finishLink = (o: DiyOption) => `${CONTACT.whatsapp}?text=${encodeURIComponent(`Hi Guru Designers! I made this on Guru DIY and I'd like it finished (print-ready / editable files):\n${o.title}\n${o.url}\nRef: ${result?.id || ""}`)}`;

  return (
    <div className="min-h-screen bg-background">
      <CardHeader eyebrow="Guru DIY" home="/diy" action={<a href="#brief" className="hidden h-9 items-center rounded-full bg-primary px-4 text-xs font-bold text-primary-foreground sm:inline-flex">Start my design</a>} />

      <main className="mx-auto max-w-6xl px-5 pb-24 md:px-[60px]">
        {/* Hero */}
        <section className="pb-10 pt-12 md:pt-20">
          <div className="tag-label mb-6 inline-flex border border-border bg-white text-foreground"><Sparkles className="mr-1.5 h-3.5 w-3.5 text-primary" /> Guru DIY</div>
          <h1 className="max-w-4xl text-4xl font-bold leading-[1.05] tracking-tight md:text-6xl">Tell us what you need. <span className="text-primary">Pick your favourite design.</span></h1>
          <p className="mt-5 max-w-2xl text-lg font-medium text-foreground/70">
            Fill a short brief in your own words — just like you'd explain it to a designer. Guru makes every design decision for you and hands you <strong className="text-foreground">four finished options</strong> in about a minute.
          </p>
          <div className="mt-6 flex flex-wrap gap-2 text-sm font-semibold text-foreground/80">
            {["No prompts to write", "No design skills needed", "No back-and-forth", "Free to try"].map((t) => (
              <span key={t} className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1.5"><Check className="h-3.5 w-3.5 text-primary" />{t}</span>
            ))}
          </div>
        </section>

        <div id="brief" className="grid scroll-mt-24 gap-8 lg:grid-cols-[1.15fr_0.85fr]">
          {/* Brief */}
          <section className="space-y-8">
            <div>
              <h2 className="text-xl font-bold">1. What would you like designed?</h2>
              <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {DIY_KINDS.map((x) => (
                  <button key={x.key} type="button" onClick={() => setKind(x.key)} className={`flex flex-col items-start gap-2 rounded-3xl border p-3.5 text-left transition-all ${kind === x.key ? "border-primary bg-pastel-orange ring-1 ring-primary" : "border-border bg-card hover:border-foreground/30"}`}>
                    <x.icon className={`h-5 w-5 ${kind === x.key ? "text-primary" : "text-foreground/70"}`} />
                    <span className="min-w-0"><span className="block text-sm font-bold">{x.label}</span><span className="block truncate text-[11px] text-muted-foreground">{x.hint}</span></span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <h2 className="text-xl font-bold">2. Your brief</h2>
              <p className="mt-1 text-sm text-muted-foreground">Write it the way you'd say it. Spelling and wording will be polished for you.</p>
              <div className="mt-4 space-y-3">
                <input className={inputClass} placeholder="Brand or business name" value={brief.brand} onChange={(e) => set("brand", e.target.value)} />
                <input className={inputClass} placeholder="What do you do? e.g. Hair salon in Osogbo" value={brief.business} onChange={(e) => set("business", e.target.value)} />
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-foreground/70">{k.message}</label>
                  <textarea rows={2} className={`${inputClass} resize-none`} placeholder={k.messagePh} value={brief.message} onChange={(e) => set("message", e.target.value)} />
                </div>
                {k.details && <textarea rows={3} className={`${inputClass} resize-none`} placeholder={k.detailsPh} value={brief.details} onChange={(e) => set("details", e.target.value)} />}
              </div>
            </div>

            <div>
              <h2 className="text-xl font-bold">3. A few quick choices <span className="text-sm font-medium text-muted-foreground">(optional)</span></h2>
              <p className="mt-4 text-xs font-bold text-foreground/70">Who is it for?</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Chip active={!audience} onClick={() => setAudience("")}>Let Guru decide</Chip>
                {DIY_AUDIENCES.map((a) => <Chip key={a} active={audience === a} onClick={() => setAudience(audience === a ? "" : a)}>{a}</Chip>)}
              </div>
              <p className="mt-5 text-xs font-bold text-foreground/70">How should it feel?</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Chip active={!mood} onClick={() => setMood("")}>Let Guru decide</Chip>
                {DIY_MOODS.map((m) => <Chip key={m} active={mood === m} onClick={() => setMood(mood === m ? "" : m)}>{m}</Chip>)}
              </div>
              <p className="mt-5 text-xs font-bold text-foreground/70">Colours</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Chip active={colourMode === "guru"} onClick={() => setColourMode("guru")}>Let Guru decide</Chip>
                <Chip active={colourMode === "logo"} onClick={() => setColourMode("logo")}>Use my logo's colours</Chip>
                <Chip active={colourMode === "mine"} onClick={() => setColourMode("mine")}>Pick my colours</Chip>
                {colourMode === "mine" && colours.map((c, i) => (
                  <label key={i} className="relative h-9 w-9 cursor-pointer overflow-hidden rounded-full border border-border" style={{ background: c }}>
                    <input type="color" value={c} onChange={(e) => setColours((cs) => cs.map((x, j) => (j === i ? e.target.value : x)))} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" aria-label={`Colour ${i + 1}`} />
                  </label>
                ))}
              </div>
              <textarea rows={2} className={`${inputClass} mt-5 resize-none`} placeholder="Anything else? e.g. Put my photo on it, keep it simple, use our church name in Yoruba…" value={brief.extra} onChange={(e) => set("extra", e.target.value)} />
            </div>
          </section>

          {/* Uploads + action */}
          <aside className="space-y-3 lg:sticky lg:top-24 lg:self-start">
            <h2 className="text-xl font-bold">4. Add what you have <span className="text-sm font-medium text-muted-foreground">(optional)</span></h2>
            <UploadSlot label="Your logo" hint="We'll place it exactly as it is" items={logo} max={1} busy={uploading === "logo"} onPick={pick("logo", setLogo)} onRemove={(i) => setLogo((l) => l.filter((_, j) => j !== i))} />
            <UploadSlot label="Past designs you like" hint="Yours or ones you love — we learn your taste" items={past} max={4} busy={uploading === "past"} onPick={pick("past", setPast)} onRemove={(i) => setPast((l) => l.filter((_, j) => j !== i))} />
            <UploadSlot label="Photos to include" hint="Products, people, your shop" items={photos} max={3} busy={uploading === "photos"} onPick={pick("photos", setPhotos)} onRemove={(i) => setPhotos((l) => l.filter((_, j) => j !== i))} />
            <button type="button" onClick={() => run()} disabled={running || !!uploading} className="mt-2 inline-flex h-14 w-full items-center justify-center gap-2 rounded-full bg-primary text-base font-bold text-primary-foreground shadow-lg shadow-primary/25 transition-transform hover:-translate-y-0.5 disabled:opacity-60">
              {running ? <Loader2 className="h-5 w-5 animate-spin" /> : <Wand2 className="h-5 w-5" />} {running ? "Designing…" : "Design it for me"}
            </button>
            <p className="text-center text-xs text-muted-foreground">Four finished options in about a minute. Free to try.</p>
          </aside>
        </div>

        {/* Results */}
        <section ref={resultsRef} className="scroll-mt-24 pt-14">
          {running && (
            <div>
              <div className="flex items-center gap-3"><Loader2 className="h-5 w-5 animate-spin text-primary" /><AnimatePresence mode="wait"><motion.p key={stage} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="text-lg font-bold">{STAGES[stage]}…</motion.p></AnimatePresence></div>
              <p className="mt-1 text-sm text-muted-foreground">Keep this page open. A senior-designer standard takes about a minute.</p>
              <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
                {[0, 1, 2, 3].map((i) => <div key={i} className={`${k.aspect} animate-pulse rounded-3xl bg-secondary`} style={{ animationDelay: `${i * 150}ms` }} />)}
              </div>
            </div>
          )}

          {!running && handoff && (
            <div className="rounded-[28px] border border-border bg-card p-6 md:p-8">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-pastel-orange"><MessageCircle className="h-5 w-5 text-primary" /></span>
              <h2 className="mt-4 text-2xl font-bold">Let a Guru designer take it from here.</h2>
              <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{handoff} Your brief is ready — send it to our team on WhatsApp in one tap and a designer will start on it, with your files attached.</p>
              <div className="mt-5 flex flex-wrap gap-2">
                <a href={briefLink()} target="_blank" rel="noreferrer" className="inline-flex h-12 items-center gap-2 rounded-full bg-primary px-6 text-sm font-bold text-primary-foreground"><MessageCircle className="h-4 w-4" /> Send my brief to Guru</a>
                <button type="button" onClick={() => run()} className="inline-flex h-12 items-center gap-2 rounded-full border border-border bg-background px-6 text-sm font-bold"><RefreshCw className="h-4 w-4" /> Try again</button>
              </div>
            </div>
          )}

          {!running && !handoff && result && (
            <div>
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="font-mono text-xs font-semibold uppercase tracking-widest text-primary">Your {resultKind.label.toLowerCase()} options</p>
                  <h2 className="mt-1 text-2xl font-bold md:text-3xl">Pick the one that feels like you.</h2>
                </div>
                {typeof result.remaining === "number" && <p className="text-xs text-muted-foreground">{result.remaining} free design runs left today</p>}
              </div>
              {result.copy?.headline && (
                <p className="mt-3 max-w-3xl text-sm text-muted-foreground">We wrote it as: <span className="font-semibold text-foreground">"{result.copy.headline}"</span>{result.copy.subline ? <> — {result.copy.subline}</> : null}</p>
              )}
              <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
                {result.options.map((o, i) => (
                  <motion.button key={o.url} type="button" onClick={() => setOpen(o)} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }} className="group text-left">
                    <div className={`${resultKind.aspect} overflow-hidden rounded-3xl border border-border bg-secondary`}>
                      <img src={o.url} alt={o.title} loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
                    </div>
                    <p className="mt-2.5 text-sm font-bold">{o.title}</p>
                    <p className="line-clamp-2 text-xs text-muted-foreground">{o.why}</p>
                  </motion.button>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* How it works + cross-links */}
        <section className="mt-20 grid gap-5 md:grid-cols-3">
          {[
            ["1", "You write a brief", "Plain words, any spelling. Add your logo, photos or designs you like if you have them."],
            ["2", "Guru art-directs", "Our design engine fixes your copy and picks four directions from a library built on the best work on Behance, Dribbble and Pinterest."],
            ["3", "You pick and download", "Four finished designs — download in one tap, or have a Guru designer finish it print-ready."],
          ].map(([n, t, c]) => (
            <div key={n} className="rounded-3xl border border-border bg-card p-6">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary font-mono text-xs font-bold text-primary-foreground">{n}</span>
              <h3 className="mt-4 text-lg font-bold">{t}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">{c}</p>
            </div>
          ))}
        </section>
        <section className="mt-5 grid gap-5 md:grid-cols-3">
          <a href="/boost" className="group rounded-3xl bg-pastel-orange p-6"><Megaphone className="h-5 w-5 text-primary" /><h3 className="mt-3 font-bold">Posted it? Get it seen.</h3><p className="mt-1 text-sm text-foreground/70">Real people like, comment and share — platforms push posts with real early engagement.</p><span className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-primary">Price a Boost <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" /></span></a>
          <a href="/card" className="group rounded-3xl bg-foreground p-6 text-background"><Palette className="h-5 w-5 text-primary" /><h3 className="mt-3 font-bold">Pay less for finishing</h3><p className="mt-1 text-sm opacity-70">Guru Card members get up to 12% off every design job, plus bonus credit on top-ups.</p><span className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-primary">Get my free card <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" /></span></a>
          <a href="/brief" className="group rounded-3xl bg-pastel-sand p-6"><Sparkles className="h-5 w-5 text-primary" /><h3 className="mt-3 font-bold">Need a full brand or website?</h3><p className="mt-1 text-sm text-foreground/70">Send a project brief and our senior designers build it with you, start to finish.</p><span className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-primary">Send a project brief <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" /></span></a>
        </section>
      </main>

      {/* Viewer */}
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/70 p-0 backdrop-blur-sm sm:items-center sm:p-6" onClick={() => setOpen(null)}>
            <motion.div initial={{ y: 40 }} animate={{ y: 0 }} exit={{ y: 40 }} onClick={(e) => e.stopPropagation()} className="max-h-[94vh] w-full max-w-3xl overflow-y-auto rounded-t-[28px] bg-background p-4 sm:rounded-[28px] sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0"><p className="truncate text-lg font-bold">{open.title}</p><p className="truncate text-xs text-muted-foreground">{open.why}</p></div>
                <button onClick={() => setOpen(null)} aria-label="Close" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border"><X className="h-4 w-4" /></button>
              </div>
              <img src={open.url} alt={open.title} className="mx-auto mt-4 max-h-[60vh] w-auto rounded-2xl border border-border" />
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                <button onClick={() => downloadDesign(open, fileName(open), "png")} className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-primary text-sm font-bold text-primary-foreground"><Download className="h-4 w-4" /> Download</button>
                <button onClick={() => downloadDesign(open, fileName(open), "svg")} className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-border bg-card text-sm font-bold"><PenTool className="h-4 w-4" /> Editable SVG</button>
                <a href={finishLink(open)} target="_blank" rel="noreferrer" className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-border bg-card text-sm font-bold"><MessageCircle className="h-4 w-4" /> Finish with Guru</a>
                <button onClick={() => run(open)} className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-border bg-card text-sm font-bold"><RefreshCw className="h-4 w-4" /> 4 more like it</button>
              </div>
              <p className="mt-3 text-center text-xs text-muted-foreground">Download is a sharp PNG for WhatsApp and Instagram. The SVG is a vector file — print it at any size or edit it in Illustrator, Figma or Canva.</p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <SiteFooter />
    </div>
  );
}
