import { motion } from "framer-motion";
import { ArrowRight, CreditCard, Megaphone, Smartphone } from "lucide-react";
import { money, useCurrency } from "@/lib/locale";

const offers = [
  {
    icon: CreditCard,
    tag: "Guru Card",
    title: "Pay less on every project you'll ever do with us.",
    body: "Top up once and get member prices — up to 12% off every service, plus bonus credit on each top-up. Free to get, no monthly fee.",
    cta: "Get my free card",
    href: "/card",
    bg: "bg-foreground text-background",
  },
  {
    icon: Megaphone,
    tag: "Guru Boost",
    title: "LIKE_TITLE",
    body: "Platforms push posts that get real early engagement. Real Nigerians in your city like, comment and share yours — every action checked. First campaign half price.",
    cta: "See my price",
    href: "/boost",
    bg: "bg-pastel-orange",
  },
];

const GrowthStrip = () => {
  useCurrency();
  return (
  <section className="px-6 py-12 md:px-[60px]">
    <div className="mx-auto max-w-7xl">
      <div className="grid gap-6 md:grid-cols-2">
        {offers.map((o, i) => (
          <motion.a
            key={o.tag}
            href={o.href}
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ delay: i * 0.1, duration: 0.5 }}
            className={`crescent-card group flex flex-col ${o.bg}`}
          >
            <div className="flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-widest opacity-70"><o.icon className="h-4 w-4" /> {o.tag}</div>
            <h3 className="mt-5 text-2xl font-bold leading-snug md:text-3xl">{o.title === "LIKE_TITLE" ? `Put real people on your next post — from ${money(2000)} a like.` : o.title}</h3>
            <p className="mt-3 flex-grow text-base font-medium leading-relaxed opacity-75">{o.body}</p>
            <span className="mt-8 inline-flex w-fit items-center gap-2 rounded-full bg-primary px-6 py-3.5 text-sm font-bold text-primary-foreground transition-transform group-hover:translate-x-1">{o.cta} <ArrowRight className="h-4 w-4" /></span>
          </motion.a>
        ))}
      </div>
      <a href="/earn" className="mt-6 flex items-center justify-center gap-2 text-sm font-semibold text-foreground/60 hover:text-primary">
        <Smartphone className="h-4 w-4" /> Have a phone and a few free minutes? Earn ₦15–₦55 per task with Guru Earn <ArrowRight className="h-4 w-4" />
      </a>
    </div>
  </section>
  );
};

export default GrowthStrip;
