import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowDownToLine, ArrowLeft, ArrowRight, CheckCircle2, Copy, Download, History, Landmark, Loader2, LockKeyhole, Minus, Plus, ReceiptText, ShieldCheck, ShoppingBag, Smartphone, Trash2, WalletCards, X } from "lucide-react";
import { toast } from "sonner";
import { CardHeader, EmptyState, headerButton, inputClass, LoadingButton, StatusPill } from "@/components/card/CardUI";
import { CurrencySwitcher } from "@/components/LocaleControls";
import { BoostCalculator, type CalculatorValue } from "@/components/boost/BoostCalculator";
import { PLATFORM_LABEL, type Platform } from "@/lib/boost";
import { money, useCurrency } from "@/lib/locale";
import { DigitalCard, PrintableCardFaces, downloadPrintFiles, type PrintFaceRefs } from "@/components/card/DigitalCard";
import { ledgerWithRunningBalance, memberAction, memberPrice, type CardProduct, type DashboardData } from "@/lib/card";

type Tab = "card" | "fund" | "shop" | "history";
type Cart = Record<string, number>;

export default function CardMember() {
  const { code = "" } = useParams();
  const normalizedCode = code.toUpperCase();
  useCurrency();
  const storageKey = `guru-card-session-${normalizedCode}`;
  const [session, setSession] = useState(() => { try { return localStorage.getItem(storageKey) || ""; } catch { return ""; } });
  const [pin, setPin] = useState("");
  const [unlocking, setUnlocking] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [data, setData] = useState<DashboardData | null>(null);
  const [tab, setTab] = useState<Tab>("card");
  const [cart, setCart] = useState<Cart>({});
  const [cartOpen, setCartOpen] = useState(false);
  const [checkingOut, setCheckingOut] = useState(false);
  const [orderNotes, setOrderNotes] = useState("");
  const cardRef = useRef<HTMLDivElement>(null);
  const printRef = useRef<PrintFaceRefs>(null);
  const [pinOpen, setPinOpen] = useState(false);

  const refresh = useCallback(async (token = session) => {
    if (!token) return;
    setLoading(true);
    try {
      const result = await memberAction<DashboardData>("dashboard", { session: token });
      setData(result);
    } catch (refreshError) {
      const message = refreshError instanceof Error ? refreshError.message : "Something went wrong.";
      // Only sign out when the session itself is no longer valid; otherwise keep the member signed in.
      if (/session|expired|inactive|frozen/i.test(message)) {
        try { localStorage.removeItem(storageKey); } catch { /* ignore */ }
        setSession("");
        setData(null);
        setError(message);
      } else {
        toast.error(`Couldn't refresh your card: ${message}`);
        if (!data) setError(message);
      }
    } finally { setLoading(false); }
  }, [session, storageKey]);

  useEffect(() => { if (session) refresh(session); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function unlock(event: React.FormEvent) {
    event.preventDefault(); setUnlocking(true); setError("");
    try {
      const result = await memberAction<{ session: string }>("unlock", { code: normalizedCode, pin });
      try { localStorage.setItem(storageKey, result.session); } catch { /* private mode */ }
      setSession(result.session); setPin("");
      await refresh(result.session);
    } catch (unlockError) { setError(unlockError instanceof Error ? unlockError.message : "Unable to unlock card."); }
    finally { setUnlocking(false); }
  }

  function lock() {
    try { localStorage.removeItem(storageKey); } catch { /* ignore */ } setSession(""); setData(null); setCart({}); setTab("card");
  }

  async function downloadCard() {
    try {
      toast.message("Preparing print-ready files…");
      await downloadPrintFiles(printRef.current, data?.member.business_name || "guru-card");
      toast.success("Front and back saved. Send both files to any plastic card printer.");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Download failed."); }
  }

  const cartItems = useMemo(() => Object.entries(cart).map(([productId, quantity]) => ({ product: data?.products.find((item) => item.id === productId), quantity })).filter((item): item is { product: CardProduct; quantity: number } => !!item.product && item.quantity > 0), [cart, data?.products]);
  const cartTotal = data ? cartItems.reduce((sum, item) => sum + memberPrice(item.product.regular_price, data.member.tier, data.settings) * item.quantity, 0) : 0;
  const cartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  function changeCart(productId: string, delta: number) {
    setCart((current) => ({ ...current, [productId]: Math.max(0, Math.min(20, (current[productId] || 0) + delta)) }));
  }

  async function checkout() {
    if (!data || !cartItems.length) return;
    if (cartTotal > data.balance) { setCartOpen(false); setTab("fund"); toast.error("Your balance is too low. Fund your card to continue."); return; }
    setCheckingOut(true);
    try {
      await memberAction("purchase", { session, items: cartItems.map((item) => ({ productId: item.product.id, quantity: item.quantity })), notes: orderNotes || undefined });
      setCart({}); setCartOpen(false); setOrderNotes(""); toast.success("Order placed and paid with your Guru Card."); await refresh();
      setTab("history");
    } catch (checkoutError) { toast.error(checkoutError instanceof Error ? checkoutError.message : "Purchase failed."); }
    finally { setCheckingOut(false); }
  }

  if (!session || !data) {
    return <div className="min-h-screen bg-background"><CardHeader eyebrow="Member access" action={<Link to="/card" className={headerButton}>Apply for a card</Link>} /><main className="mx-auto flex max-w-md flex-col justify-center px-5 py-16 md:py-24"><div className="mb-8 text-center"><div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-[22px] bg-pastel-orange"><LockKeyhole className="h-7 w-7 text-primary" /></div><h1 className="text-3xl font-extrabold tracking-tight">Unlock your Guru Card</h1><p className="mt-3 font-mono text-xs font-semibold tracking-wider text-primary">{normalizedCode}</p><p className="mt-3 text-sm leading-relaxed text-muted-foreground">Your QR identifies the card. Your private PIN keeps its credit safe.</p></div><form onSubmit={unlock} className="rounded-[28px] border border-border bg-card p-6 shadow-sm"><label className="text-xs font-bold">Card PIN<input autoFocus required autoComplete="current-password" inputMode="numeric" type="password" pattern="\d{4,6}" maxLength={6} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} className={`${inputClass} mt-2 text-center font-mono text-xl tracking-[0.5em]`} placeholder="••••••" /></label>{error && <p className="mt-4 rounded-xl border border-destructive/20 bg-destructive/10 p-3 text-sm font-medium text-destructive">{error}</p>}<LoadingButton loading={unlocking || loading} type="submit" className="mt-5 w-full">Unlock card <ArrowRight className="h-4 w-4" /></LoadingButton><p className="mt-4 text-center text-xs leading-relaxed text-muted-foreground">Five wrong attempts lock access for 15 minutes.</p></form><Link to="/card" className="mx-auto mt-6 flex items-center gap-2 text-xs font-bold text-muted-foreground"><ArrowLeft className="h-4 w-4" /> Back to Guru Card</Link></main></div>;
  }

  const { member, balance, settings } = data;
  const runningLedger = ledgerWithRunningBalance(data.ledger, balance);
  const pendingTopups = data.topups.filter((item) => item.status === "pending");

  return (
    <div className="min-h-screen bg-background pb-24 md:pb-8">
      <CardHeader eyebrow="Member card" action={<div className="flex items-center gap-2"><CurrencySwitcher /><button onClick={lock} aria-label="Lock card" className={headerButton}><LockKeyhole className="h-3.5 w-3.5" /><span className="hidden sm:inline">Lock card</span><span className="sm:hidden">Lock</span></button></div>} />
      <main className="mx-auto max-w-7xl px-5 py-6 md:px-[60px] md:py-10">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
          <div className="min-w-0">
            <AnimatePresence mode="wait">
              <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                {tab === "card" && <div>
                  <div className="mx-auto max-w-xl"><DigitalCard ref={cardRef} member={member} balance={balance} /></div>
                  <div className="mx-auto mt-5 grid max-w-xl grid-cols-3 gap-3">
                    {([{ id: "fund", label: "Fund", icon: Landmark }, { id: "shop", label: "Shop", icon: ShoppingBag }, { id: "history", label: "History", icon: History }] as const).map((a) => <button key={a.id} onClick={() => setTab(a.id)} className="flex h-[92px] flex-col items-center justify-center gap-2 rounded-2xl border border-border bg-card px-2 text-center transition-colors hover:border-primary"><span className="flex h-9 w-9 items-center justify-center rounded-full bg-pastel-orange"><a.icon className="h-[18px] w-[18px] text-primary" /></span><span className="text-sm font-bold leading-none">{a.label}</span></button>)}
                  </div>
                  {pendingTopups.length > 0 && <button onClick={() => setTab("history")} className="mx-auto mt-5 flex w-full max-w-xl items-center gap-3 rounded-2xl border border-primary/20 bg-pastel-orange p-4 text-left"><Loader2 className="h-5 w-5 text-primary" /><div><p className="text-sm font-bold">Top-up pending approval</p><p className="text-xs text-muted-foreground">{money(pendingTopups[0].amount)} · {pendingTopups[0].transfer_reference}</p></div></button>}
                  <div className="mx-auto mt-3 grid max-w-xl grid-cols-3 gap-3">
                    <button onClick={downloadCard} className="flex h-[76px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-border bg-card px-2 text-center text-xs font-bold transition-colors hover:border-primary"><Download className="h-4 w-4 text-primary" />Download</button>
                    <button onClick={() => { navigator.clipboard.writeText(`${window.location.origin}/card/${member.card_code}`); toast.success("Card link copied"); }} className="flex h-[76px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-border bg-card px-2 text-center text-xs font-bold transition-colors hover:border-primary"><Copy className="h-4 w-4 text-primary" />Copy link</button>
                    <button onClick={() => setPinOpen((v) => !v)} className="flex h-[76px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-border bg-card px-2 text-center text-xs font-bold transition-colors hover:border-primary"><LockKeyhole className="h-4 w-4 text-primary" />Change PIN</button>
                  </div>
                  {pinOpen && <ChangePin session={session} onClose={() => setPinOpen(false)} />}
                  <PrintableCardFaces ref={printRef} member={member} />
                  <a href="/earn" className="mx-auto mt-3 flex max-w-xl items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4"><span><span className="block text-sm font-bold">Earn free credit</span><span className="text-xs text-muted-foreground">Do quick tasks on Guru Earn and move your earnings here with a bonus.</span></span><ArrowRight className="h-4 w-4 shrink-0 text-primary" /></a>
                  <div className="mx-auto mt-6 flex max-w-xl gap-3 rounded-2xl bg-secondary p-4"><Smartphone className="h-5 w-5 shrink-0 text-primary" /><p className="text-xs font-medium leading-relaxed text-secondary-foreground"><strong>Save card to home screen:</strong> open your browser menu and choose “Add to Home Screen” for one-tap access.</p></div>
                </div>}

                {tab === "fund" && <FundPanel session={session} settings={settings} pending={pendingTopups} onSubmitted={() => refresh()} />}
                {tab === "shop" && <div><BoostBuy session={session} balance={balance} onDone={async () => { await refresh(); setTab("history"); }} onFund={() => setTab("fund")} /><div className="mb-6 mt-8 flex items-end justify-between gap-4"><div><p className="font-mono text-[10px] font-bold uppercase tracking-widest text-primary">{member.tier} member pricing</p><h1 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">Your member prices</h1></div><button onClick={() => setCartOpen(true)} className="inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-foreground px-4 text-xs font-bold text-background"><ShoppingBag className="h-4 w-4" /> Cart{cartCount > 0 && <span className="rounded-full bg-primary px-1.5 font-mono text-[10px] text-primary-foreground">{cartCount}</span>}</button></div><div className="grid gap-4 sm:grid-cols-2">{data.products.map((product) => { const price = memberPrice(product.regular_price, member.tier, settings); const quantity = cart[product.id] || 0; return <article key={product.id} className="flex flex-col rounded-[24px] border border-border bg-card p-5"><p className="font-mono text-[10px] font-bold uppercase tracking-widest text-primary">{product.category}</p><h2 className="mt-3 text-xl font-extrabold tracking-tight">{product.name}</h2><p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">{product.description}</p><div className="mt-5"><p className="font-mono text-xs text-muted-foreground line-through">{money(product.regular_price)}</p><p className="mt-1 font-mono text-2xl font-semibold tracking-tight text-foreground">{money(price)}</p></div>{quantity ? <div className="mt-4 flex items-center justify-between rounded-full bg-secondary p-1.5"><button aria-label={`Remove one ${product.name}`} onClick={() => changeCart(product.id, -1)} className="rounded-full bg-card p-2"><Minus className="h-4 w-4" /></button><span className="font-mono text-sm font-semibold">{quantity} in cart</span><button aria-label={`Add one ${product.name}`} onClick={() => changeCart(product.id, 1)} className="rounded-full bg-primary p-2 text-primary-foreground"><Plus className="h-4 w-4" /></button></div> : <button onClick={() => changeCart(product.id, 1)} className="mt-4 rounded-full border border-border py-3 text-xs font-bold hover:border-primary">Add to cart</button>}</article>; })}</div></div>}
                {tab === "history" && <HistoryPanel data={data} runningLedger={runningLedger} />}
              </motion.div>
            </AnimatePresence>
          </div>

          <aside className="rounded-[24px] border border-border bg-card p-5 lg:sticky lg:top-24">
            <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Membership summary</p><h2 className="mt-3 truncate text-xl font-extrabold">{member.business_name}</h2><p className="mt-1 text-sm text-muted-foreground">{member.contact_name}</p>
            <div className="mt-5 space-y-3 border-y border-border py-5 text-sm"><div className="flex justify-between"><span className="text-muted-foreground">Tier</span><span className="font-bold capitalize text-primary">{member.tier}</span></div><div className="flex justify-between"><span className="text-muted-foreground">Member saving</span><span className="font-mono font-semibold">{settings[`${member.tier}_discount` as keyof typeof settings]}%</span></div><div className="flex justify-between"><span className="text-muted-foreground">Lifetime top-ups</span><span className="font-mono font-semibold">{money(member.total_topups)}</span></div></div>
            <p className="mt-5 text-xs leading-relaxed text-muted-foreground">Credit is for Guru Designers services only. Questions? WhatsApp <a className="font-bold text-primary" href="https://wa.me/2349061989669" target="_blank" rel="noreferrer">+234 906 198 9669</a>.</p>
          </aside>
        </div>
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-border bg-card/95 px-2 py-2 backdrop-blur-md md:hidden">{([{ id: "card", label: "Card", icon: WalletCards }, { id: "fund", label: "Fund", icon: Landmark }, { id: "shop", label: "Shop", icon: ShoppingBag }, { id: "history", label: "History", icon: History }] as const).map((item) => <button key={item.id} onClick={() => setTab(item.id)} className={`flex flex-col items-center gap-1 rounded-xl py-2 text-[10px] font-bold ${tab === item.id ? "bg-pastel-orange text-primary" : "text-muted-foreground"}`}><item.icon className="h-5 w-5" />{item.label}</button>)}</nav>

      <AnimatePresence>{cartOpen && <><motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setCartOpen(false)} className="fixed inset-0 z-40 bg-foreground/30 backdrop-blur-sm" /><motion.aside initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col bg-card p-5 shadow-2xl"><div className="flex items-center justify-between"><h2 className="text-2xl font-extrabold">Your cart</h2><button aria-label="Close cart" onClick={() => setCartOpen(false)} className="rounded-full bg-secondary p-2"><X className="h-5 w-5" /></button></div><div className="mt-6 flex-1 space-y-3 overflow-y-auto">{cartItems.length === 0 ? <p className="py-16 text-center text-sm text-muted-foreground">Your cart is empty.</p> : cartItems.map(({ product, quantity }) => <div key={product.id} className="rounded-2xl border border-border p-4"><div className="flex justify-between gap-3"><div><p className="font-bold">{product.name}</p><p className="mt-1 text-xs text-muted-foreground">Quantity {quantity}</p></div><button aria-label={`Remove ${product.name}`} onClick={() => setCart((current) => ({ ...current, [product.id]: 0 }))}><Trash2 className="h-4 w-4 text-muted-foreground" /></button></div><p className="mt-3 font-mono font-semibold">{money(memberPrice(product.regular_price, member.tier, settings) * quantity)}</p></div>)}</div>{cartItems.length > 0 && <div className="border-t border-border pt-5"><textarea value={orderNotes} onChange={(e) => setOrderNotes(e.target.value)} maxLength={1000} className={inputClass} rows={2} placeholder="Project note (optional)" /><div className="my-4 flex items-center justify-between"><span className="text-sm text-muted-foreground">Total</span><span className="font-mono text-2xl font-semibold">{money(cartTotal)}</span></div>{cartTotal > balance && <p className="mb-3 rounded-xl bg-destructive/10 p-3 text-xs font-semibold text-destructive">You need {money(cartTotal - balance)} more credit.</p>}<LoadingButton loading={checkingOut} onClick={checkout} className="w-full">{cartTotal > balance ? "Fund to continue" : "Pay with card balance"} <ArrowRight className="h-4 w-4" /></LoadingButton></div>}</motion.aside></>}</AnimatePresence>
    </div>
  );
}

function FundPanel({ session, settings, pending, onSubmitted }: { session: string; settings: DashboardData["settings"]; pending: DashboardData["topups"]; onSubmitted: () => Promise<void> }) {
  const [amount, setAmount] = useState(""); const [reference, setReference] = useState(""); const [proof, setProof] = useState<File | null>(null); const [submitting, setSubmitting] = useState(false);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const amountKobo = Math.round(Number(amount) * 100);
    if (!Number.isFinite(amountKobo) || amountKobo < 10000) return toast.error("Enter at least ₦100.");
    setSubmitting(true);
    try {
      let proofPayload;
      if (proof) {
        if (proof.size > 5 * 1024 * 1024) throw new Error("Proof must be below 5 MB.");
        const data = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result).split(",")[1]); reader.onerror = reject; reader.readAsDataURL(proof); });
        proofPayload = { name: proof.name, type: proof.type, data };
      }
      await memberAction("fund", { session, amountKobo, transferReference: reference, proof: proofPayload });
      toast.success("Transfer submitted for approval."); setAmount(""); setReference(""); setProof(null); await onSubmitted();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not submit top-up."); }
    finally { setSubmitting(false); }
  }
  return <div className="mx-auto max-w-2xl"><p className="font-mono text-[10px] font-bold uppercase tracking-widest text-primary">Manual bank transfer</p><h1 className="mt-2 text-3xl font-extrabold tracking-tight">Top up in 2 minutes</h1><p className="mt-3 text-sm leading-relaxed text-muted-foreground">Transfer first, then submit the exact amount and reference below. Your credit appears after our team approves it. Top-ups are in naira (₦). Paying from outside Nigeria? <a className="font-bold text-primary" href="https://wa.me/2349061989669?text=Hello%20Guru%20Designers%2C%20I%27d%20like%20to%20top%20up%20my%20Guru%20Card%20from%20abroad." target="_blank" rel="noreferrer">Message us</a> for an international payment link.</p><div className="mt-6 rounded-[24px] bg-foreground p-6 text-background"><div className="flex items-center gap-3"><Landmark className="h-6 w-6 text-primary" /><p className="font-bold">Guru Designers transfer details</p></div><dl className="mt-5 space-y-4 text-sm"><div><dt className="text-xs text-background/55">Bank</dt><dd className="mt-1 font-bold">{settings.bank_name}</dd></div><div><dt className="text-xs text-background/55">Account name</dt><dd className="mt-1 font-bold">{settings.account_name}</dd></div><div className="flex items-end justify-between gap-3"><div><dt className="text-xs text-background/55">Account number</dt><dd className="mt-1 font-mono text-2xl font-semibold tracking-wider">{settings.account_number}</dd></div><button onClick={() => { navigator.clipboard.writeText(settings.account_number); toast.success("Account number copied"); }} className="rounded-full bg-background/10 p-2"><Copy className="h-4 w-4" /></button></div></dl></div>{pending.length > 0 && <div className="mt-4 rounded-2xl border border-primary/20 bg-pastel-orange p-4 text-sm"><strong>{pending.length} pending top-up{pending.length > 1 ? "s" : ""}</strong><p className="mt-1 text-xs text-muted-foreground">We’ll add credit after reviewing your transfer.</p></div>}<form onSubmit={submit} className="mt-6 space-y-4 rounded-[24px] border border-border bg-card p-5"><label className="block text-xs font-bold">Amount transferred (₦)<input required type="number" min="100" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} className={`${inputClass} mt-2 font-mono`} placeholder="250,000" /></label><label className="block text-xs font-bold">Transfer reference<input required minLength={3} maxLength={120} value={reference} onChange={(e) => setReference(e.target.value)} className={`${inputClass} mt-2`} placeholder="Reference or narration" /></label><label className="block text-xs font-bold">Proof of transfer (optional)<input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(e) => setProof(e.target.files?.[0] || null)} className={`${inputClass} mt-2 file:mr-3 file:rounded-full file:border-0 file:bg-secondary file:px-3 file:py-2 file:text-xs file:font-bold`} /></label><LoadingButton loading={submitting} type="submit" className="w-full">Submit for approval <ArrowRight className="h-4 w-4" /></LoadingButton></form><div className="mt-5 rounded-2xl border border-dashed border-border p-4 text-xs leading-relaxed text-muted-foreground"><strong className="text-foreground">Coming later:</strong> automatic Paystack funding through a dedicated virtual account. Manual transfer approval is used for now.</div></div>;
}

function HistoryPanel({ data, runningLedger }: { data: DashboardData; runningLedger: ReturnType<typeof ledgerWithRunningBalance> }) {
  return <div><h1 className="text-3xl font-extrabold tracking-tight">History</h1><p className="mt-2 text-sm text-muted-foreground">Every credit movement and service order, in one permanent ledger.</p><div className="mt-6 grid gap-6 xl:grid-cols-2"><section><h2 className="mb-3 flex items-center gap-2 text-sm font-extrabold"><ReceiptText className="h-4 w-4 text-primary" /> Credit ledger</h2>{runningLedger.length === 0 ? <EmptyState icon={<History className="h-8 w-8" />} title="No activity yet" copy="Fund your card to see your first ledger entry." /> : <div className="overflow-hidden rounded-[24px] border border-border bg-card">{runningLedger.map((entry) => <div key={entry.id} className="flex items-start justify-between gap-3 border-b border-border p-4 last:border-0"><div><p className="text-sm font-bold capitalize">{entry.type}</p><p className="mt-1 text-xs text-muted-foreground">{entry.note || entry.reference || "Guru Card entry"}</p><p className="mt-1 text-[10px] text-muted-foreground">{new Date(entry.created_at).toLocaleString()}</p><p className="mt-2 font-mono text-[10px] text-muted-foreground">Balance {money(entry.runningBalance)}</p></div><p className={`shrink-0 font-mono text-sm font-semibold ${entry.amount >= 0 ? "text-primary" : "text-foreground"}`}>{entry.amount >= 0 ? "+" : "−"}{money(Math.abs(entry.amount))}</p></div>)}</div>}</section><section><h2 className="mb-3 flex items-center gap-2 text-sm font-extrabold"><ShoppingBag className="h-4 w-4 text-primary" /> Service orders</h2>{data.orders.length === 0 ? <EmptyState icon={<ShoppingBag className="h-8 w-8" />} title="No orders yet" copy="Your Guru Designers service orders will appear here." /> : <div className="space-y-3">{data.orders.map((order) => <div key={order.id} className="rounded-[20px] border border-border bg-card p-4"><div className="flex items-start justify-between gap-3"><div><p className="font-bold">{order.product?.name || "Guru service"} × {order.quantity}</p><p className="mt-1 text-xs text-muted-foreground">{new Date(order.created_at).toLocaleDateString()}</p></div><StatusPill value={order.status} /></div><div className="mt-3 flex items-center justify-between"><span className="font-mono text-sm font-semibold">{money(order.member_total)}</span><span className="text-xs font-semibold text-primary">Saved {money(order.discount_amount)}</span></div></div>)}</div>}</section></div>{(data.boostCampaigns?.length || 0) > 0 && <section className="mt-8"><h2 className="mb-3 text-sm font-extrabold">Boost campaigns</h2><div className="grid gap-3 sm:grid-cols-2">{data.boostCampaigns!.map((c) => <a key={c.id} href={`/boost/report/${c.id}`} className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4"><div className="min-w-0"><p className="truncate text-sm font-bold">{c.title}</p><p className="text-xs text-muted-foreground">{money(c.client_total)} · {c.status === "draft" ? "launching soon" : c.status}</p></div><span className="shrink-0 text-xs font-bold text-primary">Progress →</span></a>)}</div></section>}{data.topups.length > 0 && <section className="mt-8"><h2 className="mb-3 text-sm font-extrabold">Top-up requests</h2><div className="grid gap-3 sm:grid-cols-2">{data.topups.map((request) => <div key={request.id} className="flex items-center justify-between rounded-2xl border border-border bg-card p-4"><div><p className="font-mono font-semibold">{money(request.amount)}</p><p className="mt-1 text-xs text-muted-foreground">{request.transfer_reference}</p></div><StatusPill value={request.status} /></div>)}</div></section>}</div>;
}

function ChangePin({ session, onClose }: { session: string; onClose: () => void }) {
  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [saving, setSaving] = useState(false);
  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (newPin !== confirmPin) return toast.error("The new PINs don't match.");
    setSaving(true);
    try {
      await memberAction("change-pin", { session, currentPin, newPin });
      toast.success("PIN changed. Use your new PIN next time.");
      onClose(); setCurrentPin(""); setNewPin(""); setConfirmPin("");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not change PIN."); }
    finally { setSaving(false); }
  }
  const pinInput = (label: string, value: string, set: (v: string) => void) => <label className="block text-xs font-bold">{label}<input required inputMode="numeric" type="password" pattern="\d{4,6}" maxLength={6} value={value} onChange={(e) => set(e.target.value.replace(/\D/g, ""))} className={`${inputClass} mt-2 text-center font-mono tracking-[0.4em]`} placeholder="••••" /></label>;
  return <form onSubmit={save} className="mx-auto mt-3 max-w-xl space-y-3 rounded-2xl border border-border bg-card p-5">
    <div className="flex items-center justify-between"><p className="text-sm font-extrabold">Change PIN</p><button type="button" aria-label="Close" onClick={onClose}><X className="h-4 w-4" /></button></div>
    {pinInput("Current PIN", currentPin, setCurrentPin)}
    {pinInput("New PIN (4–6 digits)", newPin, setNewPin)}
    {pinInput("Confirm new PIN", confirmPin, setConfirmPin)}
    <LoadingButton loading={saving} type="submit" className="w-full">Save new PIN</LoadingButton>
  </form>;
}

function BoostBuy({ session, balance, onDone, onFund }: { session: string; balance: number; onDone: () => Promise<void>; onFund: () => void }) {
  const [open, setOpen] = useState(false);
  const [calc, setCalc] = useState<CalculatorValue | null>(null);
  const [platform, setPlatform] = useState<Platform>("instagram");
  const [postUrl, setPostUrl] = useState("");
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const total = calc?.quote.total || 0;
  async function buy(event: React.FormEvent) {
    event.preventDefault();
    if (!calc || !total) return toast.error("Add at least one like, follow, comment or share.");
    if (total > balance) { toast.error("Your balance is too low for this campaign."); onFund(); return; }
    if (!window.confirm(`Pay ${money(total, { forceNaira: true })} from your Guru Card for this Boost campaign?`)) return;
    setBusy(true);
    try {
      await memberAction("buy-boost", { session, title, platform, postUrl, scope: calc.scope, state: calc.state, city: calc.city, targets: calc.targets, notes: notes || undefined });
      toast.success("Paid! We'll review your post and launch it to real people — usually within a few hours.");
      setOpen(false); setPostUrl(""); setTitle(""); setNotes(""); await onDone();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't start the campaign."); }
    finally { setBusy(false); }
  }
  if (!open) return <button onClick={() => setOpen(true)} className="flex w-full items-center justify-between gap-3 rounded-[24px] bg-foreground p-5 text-left text-background"><span><span className="block text-lg font-extrabold">Boost a post with your card</span><span className="text-sm text-background/70">Real early engagement tells the algorithm your post is worth showing to more people. Paid straight from your balance.</span></span><ArrowRight className="h-5 w-5 shrink-0 text-primary" /></button>;
  return (
    <form onSubmit={buy} className="grid gap-5 rounded-[24px] border border-primary/30 bg-card p-5 lg:grid-cols-2">
      <div className="space-y-3">
        <div className="flex items-center justify-between"><p className="text-lg font-extrabold">Boost a post</p><button type="button" aria-label="Close" onClick={() => setOpen(false)}><X className="h-5 w-5" /></button></div>
        <div className="flex gap-2"><select value={platform} onChange={(e) => setPlatform(e.target.value as Platform)} className="w-[130px] flex-none rounded-2xl border border-border bg-card px-3 py-3.5 text-sm outline-none">{Object.entries(PLATFORM_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select><input required type="url" value={postUrl} onChange={(e) => setPostUrl(e.target.value)} className={`${inputClass} min-w-0 flex-1`} placeholder="Paste your post link" /></div>
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} className={inputClass} placeholder="What's the post about? (e.g. New menu this weekend)" />
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} rows={2} className={inputClass} placeholder="Anything promoters should mention? (optional)" />
        <p className="rounded-2xl bg-secondary p-3 text-xs leading-relaxed text-muted-foreground">We check your post, write varied comment ideas and launch to real, verified people. Regular clients (2+ campaigns) are launched first. Anything we can't deliver is refunded to your card.</p>
        <div className="flex items-center justify-between text-sm"><span className="text-muted-foreground">Card balance</span><span className="font-mono font-semibold">{money(balance)}</span></div>
        <LoadingButton loading={busy} type="submit" className="w-full">{total > balance ? "Top up to continue" : `Pay ${money(total)} from my card`}</LoadingButton>
      </div>
      <BoostCalculator onChange={setCalc} initial={{ like: 60, comment: 10, share: 5 }} platform={platform} />
    </form>
  );
}
