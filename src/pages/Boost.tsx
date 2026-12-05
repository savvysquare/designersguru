import { useState } from "react";
import { ArrowRight, BadgeCheck, Crown, Star, MapPin, MessageCircle, ShieldCheck, Sparkles, TrendingUp, Users } from "lucide-react";
import { CardHeader, headerButton, inputClass } from "@/components/card/CardUI";
import { SiteFooter } from "@/components/site/SiteFooter";
import { money, useCurrency } from "@/lib/locale";
import { BoostCalculator, type CalculatorValue } from "@/components/boost/BoostCalculator";
import { ACTION_LABEL, PLATFORM_LABEL, SCOPE_LABEL, type BoostAction, type Platform } from "@/lib/boost";

const WHATSAPP = "2349061989669";

const PACKS: { name: string; blurb: string; targets: Partial<Record<BoostAction, number>> }[] = [
  { name: "Starter", blurb: "A new post that needs a push", targets: { like: 60, comment: 10, share: 5 } },
  { name: "Shop launch", blurb: "Opening, new stock or a promo", targets: { like: 120, follow: 30, comment: 20, share: 15 } },
  { name: "Local buzz", blurb: "Get your town talking", targets: { like: 250, follow: 60, comment: 40, share: 30 } },
];

export default function Boost() {
  const [calc, setCalc] = useState<CalculatorValue | null>(null);
  const [pack, setPack] = useState(0);
  useCurrency();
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
      `Location: ${where}`, ...lines, `Quoted total: ${money(calc.quote.total, { forceNaira: true })}`,
    ].join("\n");
    window.open(`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(text)}`, "_blank", "noopener");
  }

  return (
    <div className="min-h-screen bg-background">
      <CardHeader home="/boost" eyebrow="Boost" showCurrency action={<div className="flex items-center gap-2"><a href="/earn" className={`${headerButton} hidden sm:inline-flex`}>Earn as a promoter</a></div>} />
      <main className="mx-auto max-w-6xl px-5 py-10 md:px-[60px] md:py-16">
        <div className="grid gap-10 lg:grid-cols-[1fr_440px] lg:items-start">
          <div>
            <div className="tag-label mb-5 bg-pastel-orange text-primary"><Sparkles className="mr-1.5 h-3.5 w-3.5" /> Guru Boost</div>
            <h1 className="text-[40px] font-black leading-[1.03] tracking-[-0.04em] sm:text-6xl">Your post deserves<br /><span className="text-primary">a crowd.</span><br />We bring real people.</h1>
            <p className="mt-5 max-w-xl text-lg font-medium leading-relaxed text-muted-foreground">Stop posting to silence. Send us one link and real Nigerians — in your city if you want — like, follow, comment and share it. From <strong className="text-foreground">{money(2000)} per real like</strong>. No bots, no setup fee, and every single action checked before it counts.</p>
            <div className="mt-6 flex flex-wrap gap-2 text-xs font-bold">{["✓ Real, verified people", "✓ No setup fee", "✓ Target your own town", "✓ Live progress link", "✓ Unfilled actions refunded as credit"].map((t) => <span key={t} className="rounded-full bg-secondary px-3 py-1.5">{t}</span>)}</div>
            <div className="mt-8 rounded-[22px] border border-primary/30 bg-pastel-orange p-5">
              <p className="flex items-center gap-2 font-extrabold"><TrendingUp className="h-5 w-5 text-primary" /> Why real engagement wins the algorithm</p>
              <p className="mt-2 text-sm leading-relaxed text-foreground/75">Instagram, TikTok and Facebook watch how people react to a post in its first hours. Real comments, shares and saves tell them it's worth showing to more people — so a post with genuine early engagement gets pushed further, for free. Bots and fake accounts do the opposite: platforms detect them and quietly bury the post. Guru Boost gives your post that early push with real people.</p>
              <p className="mt-2 text-[11px] text-muted-foreground">Platforms don't publish their exact formulas, and no one can guarantee virality — but genuine early engagement is one of the clearest signals they reward.</p>
            </div>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {[
                { icon: MapPin, t: "Reach buyers near you", c: "Nationwide by default — or only people in your state or city, the ones who can actually walk into your shop." },
                { icon: Users, t: "Real people, not bots", c: "Every promoter is registered with a real phone number and real accounts. One action per person per post." },
                { icon: BadgeCheck, t: "Pay for what's proven", c: "Each like, comment and share comes with screenshot proof that we check. Anything we can't deliver comes back to you as credit." },
                { icon: ShieldCheck, t: "Done for you, today", c: "Send the link on WhatsApp. We write the comment ideas, launch the task and send you a live progress page — usually the same day." },
                { icon: Star, t: "Mega shares from big accounts", c: "Add shares from verified promoters with 10,000+ real followers. One Mega share can put your post in front of more people than hundreds of likes." },
                { icon: Crown, t: "Regulars go first", c: "After your second campaign you're a Regular: your posts are launched first and shown to promoters before anyone else's." },
              ].map((f) => <div key={f.t} className="rounded-[22px] border border-border bg-card p-5"><f.icon className="h-5 w-5 text-primary" /><p className="mt-3 font-extrabold">{f.t}</p><p className="mt-1 text-sm leading-relaxed text-muted-foreground">{f.c}</p></div>)}
            </div>
            <div className="mt-8 overflow-hidden rounded-[22px] border border-border bg-card">
              <div className="grid grid-cols-3 border-b border-border bg-secondary/60 p-3 text-xs font-bold"><span>Per real action</span><span>Typical "real" sellers</span><span className="text-primary">Guru Boost</span></div>
              {[["Like", "₦35–45", "₦20"], ["Follow", "₦25–40", "₦25"], ["Comment", "₦35–45", "₦35"], ["Setup fee", "Often charged", "₦0"], ["Target your town", "Rarely", "Yes"], ["Proof for every action", "Rarely", "Yes"]].map(([a, b, c]) => <div key={a} className="grid grid-cols-3 border-b border-border p-3 text-sm last:border-0"><span className="font-bold">{a}</span><span className="text-muted-foreground">{b}</span><span className="font-bold text-primary">{c}</span></div>)}
              <p className="p-3 text-[11px] text-muted-foreground">Nigerian market rates in naira, checked December 2026. Bot panels are cheaper — and can get your page flagged. We only use real people.</p>
            </div>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <a href="/card" className="rounded-[22px] bg-foreground p-5 text-background transition-transform hover:-translate-y-0.5"><p className="font-extrabold">Pay with your Guru Card</p><p className="mt-1 text-sm text-background/70">Boost straight from your card balance — no transfer each time, and your campaigns count towards Regular status.</p><span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-primary">Get a free card <ArrowRight className="h-3.5 w-3.5" /></span></a>
              <a href="/earn" className="rounded-[22px] border border-border bg-card p-5 transition-transform hover:-translate-y-0.5"><p className="font-extrabold">Want to earn instead?</p><p className="mt-1 text-sm text-muted-foreground">Join Guru Earn and get paid for every approved like, follow, comment and share.</p><span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-primary">Start earning <ArrowRight className="h-3.5 w-3.5" /></span></a>
            </div>
            <div className="mt-6 rounded-[22px] bg-pastel-sand p-5 text-sm leading-relaxed text-foreground/75">
              <p className="font-extrabold text-foreground">Fair by design</p>
              <p className="mt-2">Around <strong>80% of what you pay goes straight to the real people engaging</strong> with your post — that's why they show up and do it properly. We keep a small share to verify every action and run your campaign. <strong>Your first campaign is half price.</strong></p>
              <p className="mt-3 font-extrabold text-foreground">Good to know</p>
              <p className="mt-2">Best results come from posts with a clear offer. Promoters are encouraged to write comments in their own words — natural comments help your post; copy-paste ones can be flagged by the platforms. Guru Card members can pay from their card balance.</p>
            </div>
          </div>

          <div className="lg:sticky lg:top-24">
            <h2 className="text-2xl font-extrabold tracking-tight">See your price in seconds</h2>
            <p className="mb-4 mt-1 text-sm text-muted-foreground">Pick a pack or set your own numbers. First campaign: half price.</p>
            <div className="mb-4 grid grid-cols-3 gap-2">{PACKS.map((p, i) => <button type="button" key={p.name} onClick={() => setPack(i)} className={`rounded-2xl border p-3 text-left ${pack === i ? "border-primary bg-pastel-orange" : "border-border bg-card"}`}><p className="text-xs font-extrabold">{p.name}</p><p className="mt-0.5 text-[10px] leading-snug text-muted-foreground">{p.blurb}</p></button>)}</div>
            <BoostCalculator key={pack} initial={PACKS[pack].targets} onChange={setCalc} platform={platform} onPlatform={setPlatform} />
            <form onSubmit={request} className="mt-4 space-y-3 rounded-[22px] border border-border bg-card p-5">
              <input required value={name} onChange={(e) => setName(e.target.value)} className={inputClass} placeholder="Business name" />
              <input type="url" value={link} onChange={(e) => setLink(e.target.value)} className={inputClass} placeholder={`${PLATFORM_LABEL[platform]} post link (optional)`} />
              <button disabled={!calc || calc.quote.total === 0} className="flex w-full items-center justify-center gap-2 rounded-full bg-primary py-3.5 text-sm font-bold text-primary-foreground disabled:opacity-50"><MessageCircle className="h-4 w-4" /> Request on WhatsApp <ArrowRight className="h-4 w-4" /></button>
              <p className="text-center text-xs text-muted-foreground">{calc ? `${SCOPE_LABEL[calc.scope]} · ` : ""}We confirm, take payment and launch — usually same day.</p>
            </form>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
