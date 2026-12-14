import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Check, Download, FileText, Link2, Loader2, Megaphone, MessageCircle, Palette, Paperclip, PenTool, RefreshCw, Scissors, Sparkles, Wand2, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { toast } from "@/hooks/use-toast";
import { CardHeader } from "@/components/card/CardUI";
import { SiteFooter } from "@/components/site/SiteFooter";
import { CONTACT } from "@/lib/site";
import { DIY_KINDS, dominantColors, shrinkImage, svgToPng, type DiyOption, type DiyResult } from "@/lib/diy";

const LAST_KEY = "guru-diy-last";
const MAX_FILES = 10;
const ACCEPT = "image/png,image/jpeg,image/webp,image/svg+xml,application/pdf,.pdf,.docx,.txt,.md,.csv";
const STAGES = ["Reading everything you sent", "Opening your links and documents", "Polishing your words", "Choosing four design directions", "Designing your options", "Checking spacing, spelling and contrast", "Almost there — final touches"];

type Upload = { url: string; name: string; type: string; preview?: string; colors?: string[]; cutout?: boolean };

const isImage = (f: File) => f.type.startsWith("image/");
const docType = (f: File) => f.type || (/\.docx$/i.test(f.name) ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document" : /\.pdf$/i.test(f.name) ? "application/pdf" : "text/plain");

async function uploadFile(file: File): Promise<Upload> {
  if (file.size > 15 * 1024 * 1024) throw new Error(`${file.name} is over 15 MB`);
  const blob: Blob = isImage(file) ? await shrinkImage(file, 1600) : file;
  const colors = isImage(file) ? await dominantColors(blob) : undefined;
  const type = isImage(file) ? blob.type || file.type : docType(file);
  const ext = isImage(file) ? (type === "image/png" ? "png" : type === "image/webp" ? "webp" : "jpg") : (file.name.split(".").pop() || "txt").toLowerCase().replace(/[^a-z0-9]/g, "");
  const path = `diy/uploads/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from("brief-uploads").upload(path, blob, { contentType: type });
  if (error) throw error;
  const url = supabase.storage.from("brief-uploads").getPublicUrl(path).data.publicUrl;
  return { url, name: file.name, type, preview: isImage(file) ? url : undefined, colors };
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

export default function Diy() {
  const [kind, setKind] = useState("flyer");
  const [text, setText] = useState("");
  const [files, setFiles] = useState<Upload[]>([]);
  const [uploading, setUploading] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [running, setRunning] = useState(false);
  const [stage, setStage] = useState(0);
  const [result, setResult] = useState<DiyResult | null>(null);
  const [open, setOpen] = useState<DiyOption | null>(null);
  const [handoff, setHandoff] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  const k = useMemo(() => DIY_KINDS.find((x) => x.key === kind)!, [kind]);
  const linkCount = useMemo(() => new Set(text.match(/https?:\/\/[^\s<>"')\]]+/g) || []).size, [text]);

  useEffect(() => {
    try { const saved = JSON.parse(localStorage.getItem(LAST_KEY) || "null"); if (saved?.options?.length && saved.options[0].spec) setResult(saved); } catch { /* ignore */ }
  }, []);
  useEffect(() => {
    if (!running) return;
    setStage(0);
    const t = setInterval(() => setStage((s) => Math.min(s + 1, STAGES.length - 1)), 8000);
    return () => clearInterval(t);
  }, [running]);

  const addFiles = async (list: File[]) => {
    const room = MAX_FILES - files.length;
    if (!list.length) return;
    if (room <= 0) { toast({ title: `Up to ${MAX_FILES} files`, description: "Remove one to add another." }); return; }
    const batch = list.slice(0, room);
    setUploading((n) => n + batch.length);
    await Promise.all(batch.map(async (f) => {
      try { const u = await uploadFile(f); setFiles((cur) => [...cur, u]); }
      catch (e) { toast({ title: "Couldn't add a file", description: (e as Error).message || "Please check your connection and try again.", variant: "destructive" }); }
      finally { setUploading((n) => n - 1); }
    }));
  };

  const [cutting, setCutting] = useState<string | null>(null);
  /** Removes a photo's background right on the phone (free, private) so it can be placed like a studio cut-out. */
  const cutOut = async (f: Upload) => {
    setCutting(f.url);
    try {
      const { removeBackground } = await import("@imgly/background-removal");
      const src = await (await fetch(f.url)).blob();
      const png = await removeBackground(src, { output: { format: "image/png", quality: 0.9 } });
      const path = `diy/uploads/${crypto.randomUUID()}.png`;
      const { error } = await supabase.storage.from("brief-uploads").upload(path, png, { contentType: "image/png" });
      if (error) throw error;
      const url = supabase.storage.from("brief-uploads").getPublicUrl(path).data.publicUrl;
      setFiles((cur) => cur.map((x) => (x.url === f.url ? { ...x, url, preview: url, type: "image/png", cutout: true } : x)));
      toast({ title: "Background removed", description: "This photo will be placed as a clean cut-out." });
    } catch {
      toast({ title: "Couldn't cut this one out", description: "We'll still edit and crop it for you.", variant: "destructive" });
    } finally { setCutting(null); }
  };

  const run = async (variationOf?: DiyOption) => {
    if (!variationOf && !text.trim() && !files.length) {
      toast({ title: "Drop something in first", description: "A few words, a link, a document or a picture is enough to start." });
      return;
    }
    setRunning(true);
    setOpen(null);
    setHandoff("");
    setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    try {
      const body = {
        category: variationOf ? result?.kind || kind : kind,
        text, files: files.map(({ url, name, type, colors, cutout }) => ({ url, name, type, colors, cutout })),
        ...(variationOf ? { variationOf: { title: variationOf.title.split(" · ")[0], spec: variationOf.spec, art: variationOf.art }, copy: result?.copy, roles: result?.roles, brandColors: result?.brandColors, brandFonts: result?.brandFonts } : {}),
      };
      const { data, error } = await supabase.functions.invoke("diy-design", { body });
      if (error) { const parsed = await error.context?.json?.().catch(() => null); throw new Error(parsed?.error || "Something went wrong."); }
      if (data?.error) throw new Error(data.error);
      const next: DiyResult = { ...data, kind: body.category };
      setResult(next);
      try { localStorage.setItem(LAST_KEY, JSON.stringify(next)); } catch { /* ignore */ }
    } catch (e) {
      setHandoff((e as Error).message);
    } finally { setRunning(false); }
  };

  const resultKind = DIY_KINDS.find((x) => x.key === result?.kind) || k;
  const fileName = (o: DiyOption) => `guru-diy-${o.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  const finishLink = (o: DiyOption) => `${CONTACT.whatsapp}?text=${encodeURIComponent(`Hi Guru Designers! I made this on Guru DIY and I'd like it finished (print-ready / editable files):\n${o.title}\n${o.url}\nRef: ${result?.id || ""}`)}`;
  const briefLink = () => `${CONTACT.whatsapp}?text=${encodeURIComponent([`Hi Guru Designers! Please design a ${k.label.toLowerCase()} for me (from Guru DIY):`, text.trim(), ...files.map((f, i) => `File ${i + 1} (${f.name}): ${f.url}`)].filter(Boolean).join("\n\n"))}`;

  return (
    <div className="min-h-screen bg-background">
      <CardHeader eyebrow="Guru DIY" home="/diy" action={<a href="#brief" className="hidden h-9 items-center rounded-full bg-primary px-4 text-xs font-bold text-primary-foreground sm:inline-flex">Start my design</a>} />

      <main className="mx-auto max-w-6xl px-5 pb-24 md:px-[60px]">
        {/* Hero */}
        <section className="pb-10 pt-12 md:pt-20">
          <div className="tag-label mb-6 inline-flex border border-border bg-white text-foreground"><Sparkles className="mr-1.5 h-3.5 w-3.5 text-primary" /> Guru DIY</div>
          <h1 className="max-w-4xl text-4xl font-bold leading-[1.05] tracking-tight md:text-6xl">Drop in what you have. <span className="text-primary">Pick your favourite design.</span></h1>
          <p className="mt-5 max-w-2xl text-lg font-medium text-foreground/70">
            Notes, links, documents, your logo, photos — put it all in one place, in your own words. Guru reads everything, makes every design decision and hands you <strong className="text-foreground">four finished options</strong>.
          </p>
          <div className="mt-6 flex flex-wrap gap-2 text-sm font-semibold text-foreground/80">
            {["No prompts to write", "No forms to fill", "No back-and-forth", "Free to try"].map((t) => (
              <span key={t} className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1.5"><Check className="h-3.5 w-3.5 text-primary" />{t}</span>
            ))}
          </div>
        </section>

        <div id="brief" className="mx-auto max-w-4xl scroll-mt-24 space-y-8">
          {/* Format */}
          <section>
            <h2 className="text-xl font-bold">1. What are we making?</h2>
            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {DIY_KINDS.map((x) => (
                <button key={x.key} type="button" onClick={() => setKind(x.key)} className={`flex flex-col items-start gap-2 rounded-3xl border p-3.5 text-left transition-all ${kind === x.key ? "border-primary bg-pastel-orange ring-1 ring-primary" : "border-border bg-card hover:border-foreground/30"}`}>
                  <x.icon className={`h-5 w-5 ${kind === x.key ? "text-primary" : "text-foreground/70"}`} />
                  <span className="min-w-0"><span className="block text-sm font-bold">{x.label}</span><span className="block truncate text-[11px] text-muted-foreground">{x.hint}</span></span>
                </button>
              ))}
            </div>
          </section>

          {/* One box for everything */}
          <section>
            <h2 className="text-xl font-bold">2. Drop in everything you have</h2>
            <p className="mt-1 text-sm text-muted-foreground">Write it the way you'd say it — any spelling. Paste links, attach documents and images, or drag them in.</p>
            <div
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => { e.preventDefault(); setDragging(false); addFiles(Array.from(e.dataTransfer.files)); }}
              className={`mt-4 rounded-[28px] border bg-card p-2 transition-all ${dragging ? "border-primary ring-2 ring-primary/30" : "border-border focus-within:border-foreground/40"}`}
            >
              <textarea
                rows={7}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onPaste={(e) => { const pasted = Array.from(e.clipboardData.files); if (pasted.length) { e.preventDefault(); addFiles(pasted); } }}
                placeholder={`e.g. ${k.messagePh.replace(/^e\.g\. /, "")}. We're on Instagram @yourbrand, call 0803 000 0000. Use the colours in my logo. My old flyer is attached, and here's our website: https://…`}
                className="block w-full resize-none rounded-[22px] bg-transparent px-4 py-3.5 text-base leading-relaxed text-foreground outline-none placeholder:text-muted-foreground/80"
              />
              {(files.length > 0 || uploading > 0) && (
                <div className="flex flex-wrap gap-2 px-3 pb-2">
                  {files.map((f, i) => (
                    <div key={f.url} className="relative flex h-16 items-center gap-2 overflow-hidden rounded-2xl border border-border bg-secondary pr-7">
                      {f.preview ? <img src={f.preview} alt={f.name} className={`h-16 w-16 ${f.cutout ? "object-contain bg-[repeating-conic-gradient(#eee_0_25%,#fff_0_50%)] bg-[length:10px_10px]" : "object-cover"}`} /> : <span className="flex h-16 w-12 items-center justify-center pl-2"><FileText className="h-6 w-6 text-primary" /></span>}
                      {f.preview && !f.cutout && (
                        <button type="button" onClick={() => cutOut(f)} disabled={!!cutting} className="absolute inset-x-1 bottom-1 inline-flex h-5 items-center justify-center gap-1 rounded-full bg-foreground/80 text-[9px] font-bold text-background">
                          {cutting === f.url ? <Loader2 className="h-3 w-3 animate-spin" /> : <Scissors className="h-3 w-3" />} Cut out
                        </button>
                      )}
                      {!f.preview && <span className="max-w-[9rem] truncate text-xs font-semibold">{f.name}</span>}
                      <button type="button" onClick={() => setFiles((cur) => cur.filter((_, j) => j !== i))} aria-label={`Remove ${f.name}`} className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-foreground/80 text-background"><X className="h-3 w-3" /></button>
                    </div>
                  ))}
                  {Array.from({ length: uploading }).map((_, i) => <div key={`u${i}`} className="flex h-16 w-16 items-center justify-center rounded-2xl border border-dashed border-border"><Loader2 className="h-4 w-4 animate-spin text-muted-foreground" /></div>)}
                </div>
              )}
              <div className="flex items-center justify-between gap-2 border-t border-border/70 px-2 pt-2">
                <div className="flex min-w-0 items-center gap-1">
                  <button type="button" onClick={() => fileRef.current?.click()} className="inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-bold text-foreground/80 transition-colors hover:bg-secondary"><Paperclip className="h-4 w-4" /> Attach</button>
                  <span className="hidden truncate text-xs text-muted-foreground sm:inline">Images, PDF, Word or text · up to {MAX_FILES}</span>
                  {linkCount > 0 && <span className="inline-flex items-center gap-1 rounded-full bg-pastel-orange px-2.5 py-1 text-[11px] font-bold text-primary"><Link2 className="h-3 w-3" />{linkCount} link{linkCount > 1 ? "s" : ""}</span>}
                </div>
                <button type="button" onClick={() => run()} disabled={running || uploading > 0 || !!cutting} className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-primary px-5 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/25 transition-transform hover:-translate-y-0.5 disabled:opacity-60">
                  {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />} {running ? "Designing…" : "Design it"}
                </button>
              </div>
              <input ref={fileRef} type="file" accept={ACCEPT} multiple className="hidden" onChange={(e) => { addFiles(Array.from(e.target.files || [])); e.target.value = ""; }} />
            </div>
            <p className="mt-3 text-center text-xs text-muted-foreground">Four finished options in about a minute. Free to try. We'll open your links and read your documents for you.</p>
          </section>
        </div>

        {/* Results */}
        <section ref={resultsRef} className="scroll-mt-24 pt-14">
          {running && (
            <div>
              <div className="flex items-center gap-3"><Loader2 className="h-5 w-5 animate-spin text-primary" /><AnimatePresence mode="wait"><motion.p key={stage} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="text-lg font-bold">{STAGES[stage]}…</motion.p></AnimatePresence></div>
              <p className="mt-1 text-sm text-muted-foreground">Keep this page open — it takes about a minute.</p>
              <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
                {[0, 1, 2, 3].map((i) => <div key={i} className={`${k.aspect} animate-pulse rounded-3xl bg-secondary`} style={{ animationDelay: `${i * 150}ms` }} />)}
              </div>
            </div>
          )}

          {!running && handoff && (
            <div className="rounded-[28px] border border-border bg-card p-6 md:p-8">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-pastel-orange"><MessageCircle className="h-5 w-5 text-primary" /></span>
              <h2 className="mt-4 text-2xl font-bold">Let a Guru designer take it from here.</h2>
              <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{handoff} Everything you dropped in is ready — send it to our team on WhatsApp in one tap and a designer will start on it.</p>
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
              {result.research?.industry && (
                <p className="mt-3 max-w-3xl text-sm text-muted-foreground">Designed for <span className="font-semibold text-foreground">{result.research.brand_name || "your brand"}</span> · {result.research.industry}{result.research.goal ? <> — goal: {result.research.goal}</> : null}</p>
              )}
              {(result.brandColors?.length || result.brandFonts?.length) ? (
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">Kept on-brand:{(result.brandColors || []).slice(0, 5).map((c) => <span key={c} className="h-4 w-4 rounded-full border border-border" style={{ background: c }} title={c} />)}{result.brandFonts?.length ? <span className="font-semibold text-foreground">{result.brandFonts.join(" + ")}</span> : null}</div>
              ) : null}
              {result.copy?.headline && (
                <p className="mt-3 max-w-3xl text-sm text-muted-foreground">We wrote it as: <span className="font-semibold text-foreground">"{result.copy.headline.replace(/\*/g, "")}"</span>{result.copy.subline ? <> — {result.copy.subline.replace(/\*/g, "")}</> : null}</p>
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
            ["1", "You drop it in", "Notes in your own words, links, documents, your logo, photos or designs you like — all in one box."],
            ["2", "Guru art-directs", "We read everything, polish your words and pick four directions from a library built on the best work on Behance, Dribbble and Pinterest."],
            ["3", "You pick and download", "Four finished designs — a sharp PNG in one tap, an editable vector file, or have a Guru designer finish it."],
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
