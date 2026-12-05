import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, BadgeCheck, Check, CreditCard, Landmark, QrCode, ShieldCheck, Sparkles, WalletCards } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { CardHeader, headerButtonPrimary, inputClass, LoadingButton } from "@/components/card/CardUI";
import { DigitalCard } from "@/components/card/DigitalCard";
import { PhoneInput } from "@/components/LocaleControls";
import { SiteFooter } from "@/components/site/SiteFooter";
import { money, useCurrency } from "@/lib/locale";
import { memberAction } from "@/lib/card";

const tiers = [
  { name: "Bronze", discount: "5%", threshold: "Start here", bonus: "Member pricing on every service" },
  { name: "Silver", discount: "8%", threshold: "SILVER", bonus: "+ 3% bonus credit on every top-up" },
  { name: "Gold", discount: "12%", threshold: "GOLD", bonus: "+ 5% bonus credit on every top-up" },
];

export default function CardLanding() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ businessName: "", contactName: "", phone: "", email: "", pin: "" });
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const update = (key: keyof typeof form, value: string) => setForm((current) => ({ ...current, [key]: value }));
  useCurrency();
  const [openMode, setOpenMode] = useState<"phone" | "code">("phone");
  const [loginPhone, setLoginPhone] = useState("");
  const [loginPin, setLoginPin] = useState("");
  const [opening, setOpening] = useState(false);
  const [openError, setOpenError] = useState("");

  async function openCard(event: React.FormEvent) {
    event.preventDefault(); setOpenError("");
    if (openMode === "code") { if (code.trim()) navigate(`/card/${encodeURIComponent(code.trim().toUpperCase())}`); return; }
    setOpening(true);
    try {
      const r = await memberAction<{ session: string; code: string }>("unlock", { phone: loginPhone, pin: loginPin });
      try { localStorage.setItem(`guru-card-session-${r.code}`, r.session); } catch { /* private mode */ }
      navigate(`/card/${r.code}`);
    } catch (e) { setOpenError(e instanceof Error ? e.message : "Couldn't open your card."); }
    finally { setOpening(false); }
  }

  async function apply(event: React.FormEvent) {
    event.preventDefault();
    setError(""); setMessage("");
    if (!/^\d{4,6}$/.test(form.pin)) return setError("Choose a PIN containing 4–6 digits.");
    setLoading(true);
    const { data, error: invokeError } = await supabase.functions.invoke("card-apply", { body: form });
    if (invokeError) {
      const body = await invokeError.context?.json?.().catch(() => null);
      setError(body?.error || "We couldn’t submit your application. Please try again.");
    } else if (data?.error) setError(data.error);
    else {
      setMessage(data.message);
      setForm({ businessName: "", contactName: "", phone: "", email: "", pin: "" });
    }
    setLoading(false);
  }

  return (
    <div className="min-h-screen bg-background">
      <CardHeader showCurrency action={<a href="#open" className={headerButtonPrimary}>Open my card</a>} />
      <main>
        <section className="mx-auto grid max-w-7xl items-center gap-12 px-5 pb-20 pt-12 md:px-[60px] md:pb-28 md:pt-20 lg:grid-cols-[1.05fr_.95fr]">
          <div>
            <div className="tag-label mb-6 bg-pastel-orange text-primary"><Sparkles className="mr-1.5 h-3.5 w-3.5" /> Client membership credit</div>
            <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-3xl text-[46px] font-black leading-[1.02] tracking-[-0.045em] text-foreground sm:text-6xl md:text-7xl">Pay less for<br /><span className="text-primary">every design you'll ever need.</span></motion.h1>
            <p className="mt-6 max-w-xl text-lg font-medium leading-relaxed text-muted-foreground">Put your design budget on a Guru Card and every flyer, logo, website and video costs you less — up to 12% off, plus bonus credit every time you top up. No queues, no haggling: open your card, pick a service, done.</p>
            <form id="open" onSubmit={openCard} className="mt-8 max-w-md scroll-mt-28 rounded-[24px] border border-border bg-card p-4 shadow-sm">
              <p className="mb-3 flex items-center gap-2 text-sm font-extrabold"><QrCode className="h-4 w-4 text-primary" /> Already a member? Open your card</p>
              <div className="mb-3 grid grid-cols-2 rounded-full bg-secondary p-1 text-xs font-bold">{(["phone", "code"] as const).map((m) => <button type="button" key={m} onClick={() => { setOpenMode(m); setOpenError(""); }} className={`rounded-full py-2 ${openMode === m ? "bg-card shadow-sm" : "text-muted-foreground"}`}>{m === "phone" ? "Phone number" : "Card code"}</button>)}</div>
              {openMode === "phone" ? <div className="space-y-2">
                <PhoneInput onChange={setLoginPhone} placeholder="Your phone number" />
                <div className="flex gap-2"><input required inputMode="numeric" type="password" autoComplete="current-password" pattern="\d{4,6}" maxLength={6} value={loginPin} onChange={(e) => setLoginPin(e.target.value.replace(/\D/g, ""))} className={`${inputClass} py-3 text-center font-mono tracking-[0.4em]`} placeholder="PIN" /><LoadingButton loading={opening} type="submit" className="shrink-0 px-6">Open</LoadingButton></div>
              </div> : <div className="flex gap-2"><input aria-label="Card code" required value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} className={`${inputClass} py-3 font-mono uppercase`} placeholder="GURU-XXXX-XXXX" /><button className="shrink-0 rounded-full bg-primary px-5 text-sm font-bold text-primary-foreground">Open</button></div>}
              {openError && <p className="mt-2 rounded-xl bg-destructive/10 p-2.5 text-xs font-medium text-destructive">{openError}</p>}
              <p className="mt-2 text-xs text-muted-foreground">Use the phone number you applied with, or just scan the QR on your card.</p>
            </form>
            <div className="mt-4 flex flex-wrap gap-3"><a href="#apply" className="btn-outline">New here? Apply for a card <ArrowRight className="h-4 w-4" /></a><a href="#tiers" className="text-sm font-bold text-muted-foreground underline-offset-4 hover:underline self-center">See member benefits</a></div>
            <p className="mt-5 flex items-center gap-2 text-xs font-semibold text-muted-foreground"><ShieldCheck className="h-4 w-4 text-primary" /> PIN-protected balance. Not a bank card.</p>
          </div>
          <motion.div initial={{ opacity: 0, rotate: -3, y: 20 }} animate={{ opacity: 1, rotate: -2, y: 0 }} className="mx-auto w-full max-w-lg lg:rotate-2">
            <DigitalCard member={{ business_name: "Your business", card_code: "GURU-7KQ2-9XMA", tier: "gold" }} balance={125000000} />
            <div className="relative mx-auto -mt-5 w-[88%] rounded-b-[24px] border border-border bg-card p-5 text-center shadow-lg"><p className="font-mono text-xs font-semibold uppercase tracking-widest text-primary">One card. Every Guru service.</p></div>
          </motion.div>
        </section>

        <section className="border-y border-border bg-card">
          <div className="mx-auto grid max-w-7xl gap-8 px-5 py-16 md:grid-cols-3 md:px-[60px] md:py-20">
            {[{ icon: CreditCard, n: "01", title: "Apply", copy: "Tell us about your business and choose a private PIN. We’ll approve your membership." }, { icon: Landmark, n: "02", title: "Fund", copy: "Transfer to Guru Designers. Once approved, your paid credit and any tier bonus appear on your card." }, { icon: WalletCards, n: "03", title: "Spend at member prices", copy: "Shop Guru Designers services from your phone and pay with your available credit." }].map((step) => <div key={step.n} className="relative"><div className="mb-5 flex items-center justify-between"><step.icon className="h-7 w-7 text-primary" /><span className="font-mono text-sm font-semibold text-muted-foreground">{step.n}</span></div><h2 className="text-2xl font-extrabold tracking-tight">{step.title}</h2><p className="mt-3 text-sm font-medium leading-relaxed text-muted-foreground">{step.copy}</p></div>)}
          </div>
        </section>

        <section id="tiers" className="mx-auto max-w-7xl px-5 py-20 md:px-[60px] md:py-28">
          <div className="mb-10 text-center"><p className="font-mono text-xs font-bold uppercase tracking-[0.18em] text-primary">Membership tiers</p><h2 className="mt-3 text-3xl font-extrabold tracking-tight md:text-5xl">The more you plan, the more you save.</h2><p className="mx-auto mt-4 max-w-xl text-muted-foreground">Your tier grows automatically with your approved total top-ups.</p></div>
          <div className="grid gap-4 md:grid-cols-3">{tiers.map((tier, index) => <div key={tier.name} className={`rounded-[28px] border p-7 ${index === 2 ? "border-primary bg-pastel-orange" : "border-border bg-card"}`}><div className="flex items-center justify-between"><h3 className="text-xl font-extrabold">{tier.name}</h3>{index === 2 && <BadgeCheck className="h-6 w-6 text-primary" />}</div><p className="mt-7 font-mono text-5xl font-semibold tracking-[-0.06em] text-primary">{tier.discount}</p><p className="mt-1 text-sm font-bold">off member prices</p><div className="mt-7 border-t border-border pt-5"><p className="text-sm font-semibold">{tier.threshold === "SILVER" ? `${money(25000000)} total top-ups` : tier.threshold === "GOLD" ? `${money(100000000)} total top-ups` : tier.threshold}</p><p className="mt-2 text-sm leading-relaxed text-muted-foreground">{tier.bonus}</p></div></div>)}</div>
        </section>

        <section id="apply" className="border-y border-border bg-secondary/60">
          <div className="mx-auto grid max-w-7xl gap-10 px-5 py-20 md:px-[60px] md:py-24 lg:grid-cols-2">
            <div><p className="font-mono text-xs font-bold uppercase tracking-[0.18em] text-primary">Ready when you are</p><h2 className="mt-3 text-3xl font-extrabold tracking-tight md:text-5xl">Get your card today. It's free.</h2><p className="mt-5 max-w-md font-medium leading-relaxed text-muted-foreground">No fee, no monthly charge, no commitment. We review your details and activate your card — usually the same day.</p><div className="mt-8 space-y-3">{["A unique QR-linked card code", "Secure 4–6 digit PIN", "Credit that works across our services"].map((item) => <p key={item} className="flex items-center gap-3 text-sm font-semibold"><span className="rounded-full bg-primary/10 p-1"><Check className="h-4 w-4 text-primary" /></span>{item}</p>)}</div></div>
            <form onSubmit={apply} className="rounded-[28px] border border-border bg-card p-5 shadow-sm sm:p-7">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="text-xs font-bold text-foreground">Business name<input required minLength={2} maxLength={120} value={form.businessName} onChange={(e) => update("businessName", e.target.value)} className={`${inputClass} mt-2`} placeholder="Acme Ltd" /></label>
                <label className="text-xs font-bold text-foreground">Contact name<input required minLength={2} maxLength={120} value={form.contactName} onChange={(e) => update("contactName", e.target.value)} className={`${inputClass} mt-2`} placeholder="Your full name" /></label>
                <div className="text-xs font-bold text-foreground">Phone (used to open your card)<div className="mt-2"><PhoneInput onChange={(v) => update("phone", v)} placeholder="Phone number" /></div></div>
                <label className="text-xs font-bold text-foreground">Email<input required type="email" maxLength={255} value={form.email} onChange={(e) => update("email", e.target.value)} className={`${inputClass} mt-2`} placeholder="you@business.com" /></label>
                <label className="text-xs font-bold text-foreground sm:col-span-2">Choose a 4–6 digit PIN<input required inputMode="numeric" autoComplete="new-password" type="password" pattern="\d{4,6}" maxLength={6} value={form.pin} onChange={(e) => update("pin", e.target.value.replace(/\D/g, ""))} className={`${inputClass} mt-2 font-mono tracking-[0.4em]`} placeholder="••••••" /></label>
              </div>
              {error && <p className="mt-4 rounded-xl border border-destructive/20 bg-destructive/10 p-3 text-sm font-medium text-destructive">{error}</p>}
              {message && <p className="mt-4 rounded-xl border border-primary/20 bg-primary/10 p-3 text-sm font-medium text-foreground">{message}</p>}
              <LoadingButton loading={loading} type="submit" className="mt-5 w-full">Submit application <ArrowRight className="h-4 w-4" /></LoadingButton>
            </form>
          </div>
        </section>


        <section className="mx-auto max-w-7xl px-5 pb-16 md:px-[60px]">
          <div className="mb-6"><p className="font-mono text-xs font-bold uppercase tracking-[0.18em] text-primary">Your card does more</p><h2 className="mt-2 text-3xl font-extrabold tracking-tight">One balance. Three ways to grow.</h2></div>
          <div className="grid gap-4 md:grid-cols-3">
            {[
              { t: "Design at member prices", c: "Brand identity, websites, flyers, motion and AI systems — up to 12% off, paid from your balance.", href: "#apply", cta: "Get my card" },
              { t: "Boost your posts", c: "Real people like, comment and share your posts — paid straight from your card, launched first for regulars.", href: "/boost", cta: "See Boost prices" },
              { t: "Earn free credit", c: "Do quick tasks on Guru Earn and move your earnings to your card with a 5% bonus.", href: "/earn", cta: "Start earning" },
            ].map((x) => <a key={x.t} href={x.href} className="rounded-[24px] border border-border bg-card p-6 transition-transform hover:-translate-y-0.5"><h3 className="text-lg font-extrabold">{x.t}</h3><p className="mt-2 text-sm leading-relaxed text-muted-foreground">{x.c}</p><span className="mt-4 inline-flex items-center gap-1 text-sm font-bold text-primary">{x.cta} <ArrowRight className="h-4 w-4" /></span></a>)}
          </div>
        </section>
        <section className="mx-auto max-w-4xl px-5 pb-16 md:px-[60px]"><div className="rounded-[24px] bg-pastel-sand p-6 sm:p-8"><h2 className="text-xl font-extrabold">Guru Card terms</h2><ul className="mt-4 space-y-3 text-sm font-medium leading-relaxed text-foreground/70"><li>Credit remains valid for 12 months from your latest approved top-up.</li><li>Unused paid credit can be refunded on request, minus any member discounts already used. Bonus credit is not refundable.</li><li>Approved top-ups and bonuses are added to your ledger; corrections are recorded as new adjustments.</li></ul></div></section>
      </main>
      <SiteFooter note="Guru Card credit can only be spent on Guru Designers services, including Guru Boost campaigns. It is not a bank account or a payment card. Top-ups are in naira; other currencies are shown as estimates." />
    </div>
  );
}
