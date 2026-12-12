import { motion } from "framer-motion";
import { ArrowRight, CreditCard, Megaphone, Palette, Repeat, Smartphone, Wand2 } from "lucide-react";
import { money, useCurrency } from "@/lib/locale";

/** Homepage overview of everything Guru offers and how the pieces connect. */
const GrowthStrip = () => {
  useCurrency();
  const tiles = [
    { icon: Wand2, tag: "Guru DIY", title: "Brief in. Four finished designs out.", body: "Flyers, posts, logos, invites and more — write a simple brief, add your logo, and pick from four designer-standard options in about a minute. No prompts, no design skills.", cta: "Design it now", href: "/diy", tone: "bg-pastel-peach sm:col-span-2" },
    { icon: Palette, tag: "Studio", title: "Brand, websites & AI systems", body: "Senior designers build the brand, the site and the automations that make customers trust you sooner.", cta: "Send a brief", href: "/brief", tone: "bg-pastel-sand" },
    { icon: CreditCard, tag: "Guru Card", title: "Pay less on every project", body: "Top up once, get member prices — up to 12% off — plus bonus credit on every top-up. Free, no monthly fee.", cta: "Get my free card", href: "/card", tone: "bg-foreground text-background" },
    { icon: Megaphone, tag: "Guru Boost", title: `Real people on your posts, from ${money(2000)} a like`, body: "Platforms push posts that get real early engagement. Verified Nigerians — in your city if you like — like, comment and share yours.", cta: "See my price", href: "/boost", tone: "bg-pastel-orange" },
    { icon: Smartphone, tag: "Guru Earn", title: "Get paid to engage", body: "Earn on every approved like, follow, comment and share. No joining fee, no minimum withdrawal — or move earnings to your card with a bonus.", cta: "Start earning", href: "/earn", tone: "bg-pastel-gray" },
  ];
  return (
    <section id="everything" className="px-6 py-20 md:px-[60px]">
      <div className="mx-auto max-w-7xl">
        <div className="mb-10 max-w-3xl">
          <div className="tag-label mb-6 border border-border bg-white text-foreground">Everything Guru</div>
          <h2 className="text-3xl font-bold tracking-tight md:text-5xl">One studio. A whole <span className="text-primary">growth system</span>.</h2>
          <p className="mt-4 text-lg font-medium text-foreground/70">Look credible, spend less doing it, and get real people talking about you — all in one place, all connected.</p>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          {tiles.map((t, i) => (
            <motion.a key={t.tag} href={t.href} initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-80px" }} transition={{ delay: i * 0.08, duration: 0.5 }}
              className={`crescent-card group flex flex-col ${t.tone}`}>
              <div className="flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-widest opacity-70"><t.icon className="h-4 w-4" /> {t.tag}</div>
              <h3 className="mt-5 text-2xl font-bold leading-snug md:text-3xl">{t.title}</h3>
              <p className="mt-3 flex-grow text-base font-medium leading-relaxed opacity-75">{t.body}</p>
              <span className="mt-8 inline-flex w-fit items-center gap-2 rounded-full bg-primary px-6 py-3.5 text-sm font-bold text-primary-foreground transition-transform group-hover:translate-x-1">{t.cta} <ArrowRight className="h-4 w-4" /></span>
            </motion.a>
          ))}
        </div>
        <div className="mt-6 rounded-[24px] border border-border bg-white p-6">
          <p className="flex items-center gap-2 font-bold"><Repeat className="h-5 w-5 text-primary" /> How it all connects</p>
          <ol className="mt-4 grid gap-3 text-sm md:grid-cols-4">
            {[
              ["Earn", "Promoters complete real tasks and get paid.", "/earn"],
              ["Card", "Earnings move to a Guru Card with +5% bonus — or clients top up directly.", "/card"],
              ["Spend", "Card credit pays for design work at member prices — or for a Boost campaign.", "/card"],
              ["Boost", "Each campaign creates new paid tasks for promoters, and the loop continues.", "/boost"],
            ].map(([t, c, href], i) => <li key={t}><a href={href} className="flex gap-3 rounded-2xl p-2 transition-colors hover:bg-secondary/60"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary font-mono text-xs font-bold text-primary-foreground">{i + 1}</span><span><strong>{t}.</strong> <span className="text-muted-foreground">{c}</span></span></a></li>)}
          </ol>
        </div>
      </div>
    </section>
  );
};

export default GrowthStrip;
