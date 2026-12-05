import { useState } from "react";
import { ArrowRight, BadgeCheck, MapPin, MessageCircle, ShieldCheck, Sparkles, Users } from "lucide-react";
import { CardHeader, inputClass } from "@/components/card/CardUI";
import { BoostCalculator, type CalculatorValue } from "@/components/boost/BoostCalculator";
import { ACTION_LABEL, naira, PLATFORM_LABEL, SCOPE_LABEL, type BoostAction, type Platform } from "@/lib/boost";

const WHATSAPP = "2349061989669";

const PACKS: { name: string; blurb: string; targets: Partial<Record<BoostAction, number>> }[] = [
  { name: "Starter", blurb: "A new post that needs a push", targets: { like: 60, comment: 10, share: 5 } },
  { name: "Shop launch", blurb: "Opening, new stock or a promo", targets: { like: 120, follow: 30, comment: 20, share: 15 } },
  { name: "Local buzz", blurb: "Get your town talking", targets: { like: 250, follow: 60, comment: 40, share: 30 } },
];

export default function Boost() {
  const [calc, setCalc] = useState<CalculatorValue | null>(null);
  const [pack, setPack] = useState(0);
  const [name, setName] = useState("");
  const [platform, setPlatform] = useState<Platform>("instagram");
  const [link, setLink] = useState("");

  function request(event: React.FormEvent) {
    event.preventDefault();
    if (!calc) return;
    const lines = Object.entries(calc.quote.actions).map(([a, v]) => `• ${v!.target} ${ACTION_LABEL[a as BoostAction]}s`);
    const where = calc.scope === "general" ? "All of Nigeria" : calc.scope === "state" ? calc.state : `${calc.city || "(city)"}, ${calc.state}`;
    const text = [
      "Hello Guru Designers, I want a Guru Boost campaign.",
      `Business: ${name}`, `Platform: ${PLATFORM_LABEL[platform]}`, link ? `Post link: ${link}` : "Post link: (I'll send it)",
      `Location: ${where}`, ...lines, `Quoted total: ${naira(calc.quote.total)}`,
    ].join("\n");
    window.open(`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(text)}`, "_blank", "noopener");
  }

  return (
    <div className="min-h-screen bg-background">
      <CardHeader home="/boost" eyebrow="Boost" action={<a href="/earn" className="rounded-full border border-border bg-card px-4 py-2 text-xs font-bold">Earn as a promoter</a>} />
      <main className="mx-auto max-w-6xl px-5 py-10 md:px-[60px] md:py-16">
        <div className="grid gap-10 lg:grid-cols-[1fr_440px] lg:items-start">
          <div>
            <div className="tag-label mb-5 bg-pastel-orange text-primary"><Sparkles className="mr-1.5 h-3.5 w-3.5" /> Guru Boost</div>
            <h1 className="text-[40px] font-black leading-[1.03] tracking-[-0.04em] sm:text-6xl">Real people.<br /><span className="text-primary">Real engagement.</span><br />Where you need it.</h1>
            <p className="mt-5 max-w-xl text-lg font-medium leading-relaxed text-muted-foreground">Send us your post link. We put it in front of verified local promoters who like, comment, follow and share — in all of Nigeria, one state, or right down to your town.</p>
            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              {[
                { icon: MapPin, t: "Target by location", c: "General by default. Narrow to a state or city when your customers are local." },
                { icon: Users, t: "Real promoters", c: "Registered people with real accounts — no bots. One action per person per post." },
                { icon: BadgeCheck, t: "Every action checked", c: "Promoters upload proof; our team verifies before anyone is paid." },
                { icon: ShieldCheck, t: "We do everything", c: "We post the task, prepare comment ideas and send you a live progress link." },
              ].map((f) => <div key={f.t} className="rounded-[22px] border border-border bg-card p-5"><f.icon className="h-5 w-5 text-primary" /><p className="mt-3 font-extrabold">{f.t}</p><p className="mt-1 text-sm leading-relaxed text-muted-foreground">{f.c}</p></div>)}
            </div>
            <div className="mt-8 rounded-[22px] bg-pastel-sand p-5 text-sm leading-relaxed text-foreground/75">
              <p className="font-extrabold text-foreground">Fair by design</p>
              <p className="mt-2">About <strong>80% of what you pay goes to the real people engaging</strong> with your post. We keep a small share to verify every action and run your campaign. Our first-campaign launch offer is half price.</p>
              <p className="mt-3 font-extrabold text-foreground">Good to know</p>
              <p className="mt-2">Best results come from posts with a clear offer. Promoters are encouraged to write comments in their own words — natural comments help your post; copy-paste ones can be flagged by the platforms. Guru Card members can pay from their card balance.</p>
            </div>
          </div>

          <div className="lg:sticky lg:top-24">
            <h2 className="mb-4 text-2xl font-extrabold tracking-tight">Price your campaign</h2>
            <div className="mb-4 grid grid-cols-3 gap-2">{PACKS.map((p, i) => <button type="button" key={p.name} onClick={() => setPack(i)} className={`rounded-2xl border p-3 text-left ${pack === i ? "border-primary bg-pastel-orange" : "border-border bg-card"}`}><p className="text-xs font-extrabold">{p.name}</p><p className="mt-0.5 text-[10px] leading-snug text-muted-foreground">{p.blurb}</p></button>)}</div>
            <BoostCalculator key={pack} initial={PACKS[pack].targets} onChange={setCalc} />
            <form onSubmit={request} className="mt-4 space-y-3 rounded-[22px] border border-border bg-card p-5">
              <input required value={name} onChange={(e) => setName(e.target.value)} className={inputClass} placeholder="Business name" />
              <div className="grid grid-cols-[130px_1fr] gap-2">
                <select value={platform} onChange={(e) => setPlatform(e.target.value as Platform)} className={inputClass}>{Object.entries(PLATFORM_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                <input type="url" value={link} onChange={(e) => setLink(e.target.value)} className={inputClass} placeholder="Post link (optional)" />
              </div>
              <button disabled={!calc || calc.quote.total === 0} className="flex w-full items-center justify-center gap-2 rounded-full bg-primary py-3.5 text-sm font-bold text-primary-foreground disabled:opacity-50"><MessageCircle className="h-4 w-4" /> Request on WhatsApp <ArrowRight className="h-4 w-4" /></button>
              <p className="text-center text-xs text-muted-foreground">{calc ? `${SCOPE_LABEL[calc.scope]} · ` : ""}We confirm, take payment and launch — usually same day.</p>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}
