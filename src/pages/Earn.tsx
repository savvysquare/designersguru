import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  ArrowRight, Banknote, CheckCircle2, Crown, MessageCircle, Star, Clock, Copy, ExternalLink, Heart, ListChecks, Loader2, LogOut, MapPin,
  MessageSquare, Share2, User, UserPlus, Wallet, XCircle,
} from "lucide-react";
import { CardHeader, EmptyState, headerButton, inputClass, LoadingButton, StatusPill } from "@/components/card/CardUI";
import { PhoneInput } from "@/components/LocaleControls";
import { SiteFooter } from "@/components/site/SiteFooter";
import {
  ACTION_LABEL, NIGERIA_STATES, PLATFORM_LABEL, compressScreenshot, naira, promoterAction, registeredHandle, taskCode, TIER_LABEL, TIER_RANGE, tierFromFollowers, VERIFIED_PLATFORMS, whatsappAlertsUrl, type Tier,
  type BoostAction, type PromoterDashboard, type Task,
} from "@/lib/boost";

const KEY = "guru-boost-session";
const ACTION_ICON: Record<BoostAction, typeof Heart> = { like: Heart, follow: UserPlus, comment: MessageSquare, share: Share2, mega_share: Star };
const err = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");
const getSession = () => { try { return localStorage.getItem(KEY) || ""; } catch { return ""; } };
const setStored = (v: string) => { try { if (v) localStorage.setItem(KEY, v); else localStorage.removeItem(KEY); } catch { /* private mode */ } };

export default function Earn() {
  const [session, setSession] = useState(getSession);
  const [data, setData] = useState<PromoterDashboard | null>(null);
  const [loading, setLoading] = useState(!!session);
  const [tab, setTab] = useState<"tasks" | "wallet" | "profile">("tasks");
  const [focus, setFocus] = useState<string | null>(() => new URLSearchParams(window.location.search).get("task"));
  const [view, setView] = useState<"cards" | "list">(() => { try { return (localStorage.getItem("guru-earn-view") as "cards" | "list") || "cards"; } catch { return "cards"; } });
  const changeView = (v: "cards" | "list") => { setView(v); try { localStorage.setItem("guru-earn-view", v); } catch { /* ignore */ } };

  const refresh = useCallback(async (token = session) => {
    if (!token) return;
    setLoading(true);
    try { setData(await promoterAction<PromoterDashboard>("dashboard", { session: token })); }
    catch (e) {
      const m = err(e);
      if (/session|expired|suspended/i.test(m)) { setStored(""); setSession(""); setData(null); }
      toast.error(m);
    } finally { setLoading(false); }
  }, [session]);

  useEffect(() => { if (session) refresh(session); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function signedIn(token: string) { setStored(token); setSession(token); refresh(token); }
  async function logout() { await promoterAction("logout", { session }).catch(() => undefined); setStored(""); setSession(""); setData(null); }

  if (!session) return <Welcome onSignedIn={signedIn} />;
  if (!data) return <div className="flex min-h-screen items-center justify-center bg-background"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;

  const focusId = focus;
  const open = data.tasks.filter((t) => t.slots.some((s) => !s.done && (s.remaining > 0 || (s.reservedLeft || 0) > 0)))
    .sort((a, b) => Number(b.id === focusId) - Number(a.id === focusId));
  const focusMissing = !!focusId && !data.tasks.some((t) => t.id === focusId);
  return (
    <div className="min-h-screen bg-background pb-24">
      <CardHeader home="/earn" eyebrow="Earn" action={<button onClick={logout} aria-label="Sign out" className={headerButton}><LogOut className="h-3.5 w-3.5" /><span className="hidden sm:inline">Sign out</span></button>} />
      <main className="mx-auto max-w-3xl px-5 py-6">
        <div className="rounded-[26px] bg-foreground p-5 text-background">
          {data.promoter.influence_status === "verified" && data.promoter.influence_tier && data.promoter.influence_tier !== "standard" && <span className="mb-2 inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-amber-300 to-yellow-500 px-2.5 py-1 text-[11px] font-extrabold text-black"><Star className="h-3 w-3" /> {TIER_LABEL[data.promoter.influence_tier]} promoter</span>}
          <p className="text-sm text-background/70">Hi {data.promoter.full_name.split(" ")[0]} · <MapPin className="inline h-3.5 w-3.5" /> {data.promoter.city}, {data.promoter.state}</p>
          <div className="mt-3 flex items-end justify-between gap-3">
            <div><p className="font-mono text-[10px] uppercase tracking-[0.2em] text-background/55">Available to withdraw</p><p className="mt-1 font-mono text-4xl font-semibold tracking-tight">{naira(data.balance)}</p></div>
            <button onClick={() => setTab("wallet")} className="rounded-full bg-primary px-4 py-2.5 text-xs font-bold text-primary-foreground">Withdraw</button>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2 text-xs"><div className="rounded-xl bg-background/10 p-2.5">Being checked<br /><span className="font-mono text-sm font-semibold">{naira(data.pending)}</span></div><div className="rounded-xl bg-background/10 p-2.5">Earned all-time<br /><span className="font-mono text-sm font-semibold">{naira(data.lifetime)}</span></div></div>
        </div>

        {data.standing && (data.standing.regular
          ? <div className="mt-3 flex items-center gap-3 rounded-2xl bg-pastel-orange p-3.5 text-sm"><Crown className="h-5 w-5 shrink-0 text-primary" /><p><strong>You're a Regular.</strong> You get first pick: 30% of every task's slots are kept just for Regulars.</p></div>
          : <div className="mt-3 rounded-2xl border border-border bg-card p-3.5 text-sm"><div className="flex items-center justify-between gap-3"><p><strong>Become a Regular</strong> — get reserved slots on every task.</p><span className="shrink-0 font-mono text-xs font-semibold">{data.standing.approved30}/{data.standing.needed}</span></div><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-secondary"><div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, (data.standing.approved30 / data.standing.needed) * 100)}%` }} /></div><p className="mt-1.5 text-xs text-muted-foreground">Approved tasks in the last 30 days, with honest screenshots.</p></div>)}

        <a href={whatsappAlertsUrl()} target="_blank" rel="noreferrer" className="mt-3 flex items-center gap-3 rounded-2xl bg-[#25D366]/10 p-3.5 text-sm">
          <MessageCircle className="h-5 w-5 shrink-0 text-[#1da851]" />
          <span className="min-w-0 flex-1"><strong>Get new tasks first.</strong> Join the Guru Earn WhatsApp channel — we post every new task the moment it goes live.</span>
          <span className="shrink-0 rounded-full bg-[#25D366] px-3 py-1.5 text-xs font-bold text-white">Join</span>
        </a>
        <div className="mt-5">
          {tab === "tasks" && (open.length === 0
            ? <EmptyState icon={<ListChecks className="h-8 w-8" />} title="No tasks right now" copy="New tasks for your area appear here. Check back later — popular tasks fill up fast." />
            : <div className="space-y-4">
                <HowItWorks />
                <div className="grid grid-cols-2 rounded-full bg-secondary p-1 text-xs font-bold">{(["cards", "list"] as const).map((v) => <button key={v} onClick={() => changeView(v)} className={`rounded-full py-2 ${view === v ? "bg-card shadow-sm" : "text-muted-foreground"}`}>{v === "cards" ? "Task cards" : "Quick list by platform"}</button>)}</div>
                {view === "list" && <QuickList tasks={open} onUpload={(id) => { setFocus(id); changeView("cards"); }} />}
                {view === "cards" && focusMissing && <p className="rounded-2xl bg-secondary p-3 text-sm">That task is full or no longer available in your area. Here are your other tasks.</p>}
                {view === "cards" && open.map((t) => <TaskCard key={t.id} task={t} session={session} focused={t.id === focusId} promoter={data.promoter} onAddAccount={() => setTab("profile")} onDone={() => refresh()} />)}
              </div>)}
          {tab === "wallet" && <WalletPanel data={data} session={session} onDone={() => refresh()} />}
          {tab === "profile" && <ProfilePanel data={data} session={session} onDone={() => refresh()} />}
        </div>
      </main>
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 border-t border-border bg-card/95 px-2 py-2 backdrop-blur-md">
        {([{ id: "tasks", label: `Tasks${open.length ? ` (${open.length})` : ""}`, icon: ListChecks }, { id: "wallet", label: "Wallet", icon: Wallet }, { id: "profile", label: "Profile", icon: User }] as const).map((i) =>
          <button key={i.id} onClick={() => setTab(i.id)} className={`flex flex-col items-center gap-1 rounded-xl py-2 text-[11px] font-bold ${tab === i.id ? "bg-pastel-orange text-primary" : "text-muted-foreground"}`}><i.icon className="h-5 w-5" />{i.label}</button>)}
      </nav>
      {loading && <div className="fixed right-4 top-20 rounded-full bg-card p-2 shadow"><Loader2 className="h-4 w-4 animate-spin text-primary" /></div>}
    </div>
  );
}

/* ---------- Join / sign in ---------- */
function Welcome({ onSignedIn }: { onSignedIn: (token: string) => void }) {
  const [mode, setMode] = useState<"join" | "login">("join");
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({ fullName: "", phone: "", email: "", state: "Osun", city: "", facebook: "", instagram: "", tiktok: "", xHandle: "", pin: "" });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  async function submit(event: React.FormEvent) {
    event.preventDefault(); setBusy(true);
    try {
      const { session } = mode === "join"
        ? await promoterAction<{ session: string }>("join", f)
        : await promoterAction<{ session: string }>("login", { phone: f.phone, pin: f.pin });
      onSignedIn(session);
    } catch (e) { toast.error(err(e)); }
    finally { setBusy(false); }
  }

  return (
    <div className="min-h-screen bg-background">
      <CardHeader home="/earn" eyebrow="Earn" action={<a href="/boost" className={headerButton}>For businesses</a>} />
      <main className="mx-auto max-w-md px-5 py-10">
        <h1 className="text-4xl font-black leading-tight tracking-tight">Your phone time<br /><span className="text-primary">is worth more here.</span></h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">Like, follow, comment and share real business posts near you — and get paid properly for it. <strong className="text-foreground">₦15 a like, ₦20 a follow, ₦28 a comment, ₦55 a share.</strong> No activation fee. No minimum withdrawal. No withdrawal fee. Your money, any time.</p>
        <div className="mt-4 overflow-hidden rounded-2xl border border-border bg-card text-xs"><div className="grid grid-cols-3 bg-secondary/60 p-2.5 font-bold"><span /><span>Typical task apps</span><span className="text-primary">Guru Earn</span></div>{[["Per like / follow", "₦3–₦10", "₦15–₦20"], ["Per comment / share", "₦5–₦20", "₦28–₦55"], ["Joining fee", "Up to ₦1,000", "Free"], ["Minimum withdrawal", "₦500–₦2,500", "None"]].map(([a, b, c]) => <div key={a} className="grid grid-cols-3 border-t border-border p-2.5"><span className="font-bold">{a}</span><span className="text-muted-foreground">{b}</span><span className="font-bold text-primary">{c}</span></div>)}</div>
        <div className="mt-4 grid grid-cols-3 gap-2 text-center text-[11px] font-bold">{["₦100 welcome bonus after 5 approved tasks", "Trusted promoters get paid instantly", "Data-light: screenshots are shrunk for you"].map((t) => <div key={t} className="rounded-2xl bg-pastel-orange p-2.5 leading-snug">{t}</div>)}</div>
        <div className="mt-6 grid grid-cols-2 rounded-full bg-secondary p-1 text-sm font-bold">
          {(["join", "login"] as const).map((m) => <button key={m} onClick={() => setMode(m)} className={`rounded-full py-2.5 ${mode === m ? "bg-card shadow-sm" : "text-muted-foreground"}`}>{m === "join" ? "Join" : "Sign in"}</button>)}
        </div>
        <form onSubmit={submit} className="mt-4 space-y-3 rounded-[26px] border border-border bg-card p-5">
          {mode === "join" && <input required minLength={2} value={f.fullName} onChange={set("fullName")} className={inputClass} placeholder="Full name" />}
          <PhoneInput onChange={(v) => setF((x) => ({ ...x, phone: v }))} placeholder="Phone number (WhatsApp)" />
          {mode === "join" && <>
            <input type="email" value={f.email} onChange={set("email")} className={inputClass} placeholder="Email (optional)" />
            <p className="pt-1 text-xs font-bold">Where are you? <span className="font-medium text-muted-foreground">— you'll see tasks for this area</span></p>
            <div className="grid grid-cols-2 gap-2">
              <select required value={f.state} onChange={set("state")} className={inputClass}>{NIGERIA_STATES.map((s) => <option key={s}>{s}</option>)}</select>
              <input required minLength={2} value={f.city} onChange={set("city")} className={inputClass} placeholder="City / town" />
            </div>
            <p className="pt-1 text-xs font-bold">Accounts you will engage from <span className="font-medium text-muted-foreground">— at least one. We verify every task against these.</span></p>
            <div className="grid grid-cols-2 gap-2">
              <input value={f.instagram} onChange={set("instagram")} className={inputClass} placeholder="Instagram @" />
              <input value={f.facebook} onChange={set("facebook")} className={inputClass} placeholder="Facebook name" />
              <input value={f.tiktok} onChange={set("tiktok")} className={inputClass} placeholder="TikTok @" />
              <input value={f.xHandle} onChange={set("xHandle")} className={inputClass} placeholder="X @" />
            </div>
          </>}
          <input required inputMode="numeric" type="password" pattern="\d{4,6}" maxLength={6} value={f.pin} onChange={(e) => setF({ ...f, pin: e.target.value.replace(/\D/g, "") })} className={`${inputClass} text-center font-mono tracking-[0.4em]`} placeholder={mode === "join" ? "Choose a 4–6 digit PIN" : "PIN"} />
          <LoadingButton loading={busy} type="submit" className="w-full">{mode === "join" ? "Start earning — it's free" : "Sign in"} <ArrowRight className="h-4 w-4" /></LoadingButton>
          {mode === "join" && <p className="text-center text-[11px] leading-relaxed text-muted-foreground">Use your real accounts only. Fake accounts, bots or unliking after payment lead to removal and lost earnings.</p>}
        </form>
        <div className="mt-6 grid gap-3">
          <a href="/card" className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4"><span><span className="block text-sm font-bold">Spend earnings on Guru Designers</span><span className="text-xs text-muted-foreground">Move them to a Guru Card with a 5% bonus — flyers, logos, websites.</span></span><ArrowRight className="h-4 w-4 shrink-0 text-primary" /></a>
          <a href="/boost" className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4"><span><span className="block text-sm font-bold">Own a business?</span><span className="text-xs text-muted-foreground">Get real people engaging with your own posts on Guru Boost.</span></span><ArrowRight className="h-4 w-4 shrink-0 text-primary" /></a>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

/* ---------- One task ---------- */
function TaskCard({ task, session, onDone, focused = false, promoter, onAddAccount }: { task: Task; session: string; onDone: () => void; focused?: boolean; promoter: PromoterDashboard["promoter"]; onAddAccount: () => void }) {
  const [action, setAction] = useState<BoostAction | null>(null);
  const verified = (VERIFIED_PLATFORMS as readonly string[]).includes(task.platform);
  const myHandle = registeredHandle(promoter, task.platform);
  const needsAccount = verified && !myHandle;
  const [handle, setHandle] = useState(myHandle);
  const [comment, setComment] = useState("");
  const [proof, setProof] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const slot = task.slots.find((s) => s.action === action);
  const ref = useRef<HTMLElement>(null);
  useEffect(() => { if (focused) ref.current?.scrollIntoView({ behavior: "smooth", block: "start" }); }, [focused]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!action || !proof) return toast.error("Add a screenshot as proof.");
    if (proof.size > 15 * 1024 * 1024) return toast.error("That file is too large. Use a normal screenshot.");
    setBusy(true);
    try {
      const r = await promoterAction<{ message?: string }>("submit", { session, campaignId: task.id, action, handle, comment: action === "comment" ? comment : undefined, proof: await compressScreenshot(proof) });
      toast.success(r?.message || "Submitted! You'll be paid once it's checked.");
      setAction(null); setProof(null); setComment(""); onDone();
    } catch (e) { toast.error(err(e)); }
    finally { setBusy(false); }
  }

  return (
    <article ref={ref} className={`scroll-mt-24 rounded-[24px] border bg-card p-5 ${focused ? "border-primary ring-2 ring-primary/20" : "border-border"}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">{task.priority && <span className="mb-1.5 inline-flex items-center gap-1 rounded-full bg-foreground px-2 py-0.5 text-[10px] font-bold text-background"><Crown className="h-3 w-3" /> Priority client</span>}<p className="font-mono text-[10px] font-bold uppercase tracking-widest text-primary">{taskCode(task.id)} · {PLATFORM_LABEL[task.platform]}{task.scope !== "general" && ` · ${task.scope === "city" ? task.target_city : task.target_state} only`}</p><h3 className="mt-1 text-lg font-extrabold leading-snug">{task.title}</h3></div>
        <a href={task.post_url} target="_blank" rel="noreferrer" className="flex shrink-0 items-center gap-1 rounded-full bg-foreground px-3.5 py-2 text-xs font-bold text-background">Open post <ExternalLink className="h-3.5 w-3.5" /></a>
      </div>
      {task.instructions && <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{task.instructions}</p>}
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {task.slots.map((s) => {
          const Icon = ACTION_ICON[s.action];
          const disabled = s.done || s.remaining === 0;
          return (
            <button key={s.action} type="button" disabled={disabled} onClick={() => setAction(action === s.action ? null : s.action)}
              className={`flex h-[84px] flex-col items-center justify-center gap-1 rounded-2xl border text-center ${action === s.action ? "border-primary bg-pastel-orange" : "border-border"} ${disabled ? "opacity-55" : ""}`}>
              {s.done ? (s.status === "approved" ? <CheckCircle2 className="h-5 w-5 text-primary" /> : s.status === "rejected" ? <XCircle className="h-5 w-5 text-destructive" /> : <Clock className="h-5 w-5 text-muted-foreground" />) : <Icon className="h-5 w-5 text-primary" />}
              <span className="text-xs font-bold">{ACTION_LABEL[s.action]}</span>
              <span className="font-mono text-[11px] font-semibold">{s.done ? (s.status || "sent") : s.remaining === 0 ? ((s.reservedLeft || 0) > 0 ? "Regulars only" : "full") : `+${naira(s.pay)}`}</span>
            </button>
          );
        })}
      </div>

      {action && needsAccount && (
        <div className="mt-4 rounded-2xl bg-pastel-orange p-4 text-sm">
          <p><strong>Add your {PLATFORM_LABEL[task.platform]} account first.</strong> We check every screenshot against the account you registered, so you can only engage from your own verified account.</p>
          <button type="button" onClick={onAddAccount} className="mt-3 inline-flex h-9 items-center rounded-full bg-primary px-4 text-xs font-bold text-primary-foreground">Add my {PLATFORM_LABEL[task.platform]} account</button>
        </div>
      )}
      {action && slot && !needsAccount && (
        <form onSubmit={submit} className="mt-4 space-y-3 rounded-2xl bg-secondary/60 p-4">
          <ol className="list-decimal space-y-1 pl-5 text-xs leading-relaxed text-muted-foreground">
            <li>Tap <strong>Open post</strong> and {action === "like" ? "like or react to it" : action === "follow" ? "follow the page" : action === "comment" ? "leave a comment" : "share or repost it"} from your real account.</li>
            <li>Take a screenshot that shows <strong>your registered account name</strong> and the {action}.</li>
            <li>Upload it below. Keep the {action} up — removing it after payment gets you banned.</li>
          </ol>
          {action === "comment" && task.suggested_comments.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-bold">Comment ideas <span className="font-medium text-muted-foreground">— tap to use, then make it your own</span></p>
              <div className="space-y-2">{task.suggested_comments.map((c, i) => <button type="button" key={i} onClick={() => { setComment(c); navigator.clipboard?.writeText(c).catch(() => undefined); toast.success("Copied. Personalise it a little before posting."); }} className="flex w-full items-start gap-2 rounded-xl border border-border bg-card p-3 text-left text-sm"><Copy className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />{c}</button>)}</div>
            </div>
          )}
          {action === "comment" && <textarea required minLength={3} maxLength={500} rows={2} value={comment} onChange={(e) => setComment(e.target.value)} className={inputClass} placeholder="Paste the exact comment you posted" />}
          {verified
            ? <div className="flex items-center justify-between gap-2 rounded-2xl border border-border bg-card px-4 py-3 text-sm"><span>Engaging as <strong>@{myHandle}</strong></span><button type="button" onClick={onAddAccount} className="text-xs font-bold text-primary">Change</button></div>
            : <input required value={handle} onChange={(e) => setHandle(e.target.value)} className={inputClass} placeholder={`Your ${PLATFORM_LABEL[task.platform]} username or channel`} />}
          <input required type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setProof(e.target.files?.[0] || null)} className={`${inputClass} file:mr-3 file:rounded-full file:border-0 file:bg-secondary file:px-3 file:py-1.5 file:text-xs file:font-bold`} />
          <LoadingButton loading={busy} type="submit" className="w-full">Submit for {naira(slot.pay)}</LoadingButton>
        </form>
      )}
    </article>
  );
}

/* ---------- Wallet ---------- */
function WalletPanel({ data, session, onDone }: { data: PromoterDashboard; session: string; onDone: () => void }) {
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const fee = Number(data.settings.transfer_fee);
  const p = data.promoter;
  const hasBank = !!(p.bank_name && p.account_number && p.account_name);
  async function withdraw(event: React.FormEvent) {
    event.preventDefault();
    const kobo = Math.round(Number(amount) * 100);
    setBusy(true);
    try { await promoterAction("withdraw", { session, amountKobo: kobo }); toast.success("Withdrawal requested."); setAmount(""); onDone(); }
    catch (e) { toast.error(err(e)); }
    finally { setBusy(false); }
  }
  return (
    <div className="space-y-5">
      <MoveToCard data={data} session={session} onDone={onDone} />
      <form onSubmit={withdraw} className="space-y-3 rounded-[24px] border border-border bg-card p-5">
        <p className="flex items-center gap-2 font-extrabold"><Banknote className="h-5 w-5 text-primary" /> Withdraw</p>
        {hasBank ? <p className="text-sm text-muted-foreground">To {p.account_name} · {p.bank_name} · {p.account_number}</p> : <p className="rounded-xl bg-pastel-orange p-3 text-sm">Add your bank details in <strong>Profile</strong> first.</p>}
        <div className="flex gap-2">
          <input required type="number" min={(fee + 1) / 100} step="0.01" max={data.balance / 100} value={amount} onChange={(e) => setAmount(e.target.value)} className={`${inputClass} font-mono`} placeholder="Amount (₦)" />
          <button type="button" onClick={() => setAmount(String(data.balance / 100))} className="shrink-0 rounded-full border border-border px-4 text-xs font-bold">All</button>
        </div>
        <p className="text-xs text-muted-foreground">No minimum. {fee ? <>Bank transfer fee: {naira(fee)} per withdrawal</> : "No withdrawal fee — Guru covers it"}{amount ? ` — you'll receive ${naira(Math.max(0, Math.round(Number(amount) * 100) - fee))}` : ""}.</p>
        <LoadingButton loading={busy} disabled={!hasBank || data.balance <= fee} type="submit" className="w-full">Withdraw</LoadingButton>
      </form>
      {data.withdrawals.length > 0 && <section><h3 className="mb-2 text-sm font-extrabold">Withdrawals</h3><div className="overflow-hidden rounded-2xl border border-border bg-card">{data.withdrawals.map((w) => <div key={w.id} className="flex items-center justify-between border-b border-border p-3 text-sm last:border-0"><div><p className="font-mono font-semibold">{naira(w.amount)}</p><p className="text-xs text-muted-foreground">{new Date(w.created_at).toLocaleString()}</p></div><StatusPill value={w.status} /></div>)}</div></section>}
      <section><h3 className="mb-2 text-sm font-extrabold">My tasks</h3>{data.submissions.length === 0 ? <p className="text-sm text-muted-foreground">Nothing yet.</p> : <div className="overflow-hidden rounded-2xl border border-border bg-card">{data.submissions.map((s) => <div key={s.id} className="flex items-center justify-between gap-3 border-b border-border p-3 text-sm last:border-0"><div className="min-w-0"><p className="truncate font-bold">{ACTION_LABEL[s.action]} · {s.campaign_title}</p><p className="text-xs text-muted-foreground">{new Date(s.created_at).toLocaleDateString()}{s.review_note ? ` · ${s.review_note}` : ""}</p></div><div className="shrink-0 text-right"><p className="font-mono text-sm">{naira(s.payout)}</p><StatusPill value={s.status} /></div></div>)}</div>}</section>
    </div>
  );
}

/* ---------- Profile ---------- */
function ProfilePanel({ data, session, onDone }: { data: PromoterDashboard; session: string; onDone: () => void }) {
  const p = data.promoter;
  const [f, setF] = useState({ state: p.state, city: p.city, instagram: p.instagram || "", facebook: p.facebook || "", tiktok: p.tiktok || "", xHandle: p.x_handle || "", youtube: p.youtube || "", bankName: p.bank_name || "", accountNumber: p.account_number || "", accountName: p.account_name || "" });
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  async function save(event: React.FormEvent) {
    event.preventDefault(); setBusy(true);
    try {
      const payload: Record<string, string> = { ...f };
      for (const k of ["bankName", "accountNumber", "accountName"]) if (!payload[k]) delete payload[k];
      if (!("youtube" in p)) delete payload.youtube;
      await promoterAction("update-profile", { session, ...payload }); toast.success("Profile saved"); onDone();
    } catch (e) { toast.error(err(e)); }
    finally { setBusy(false); }
  }
  return (
    <div className="space-y-5">
    {"influence_status" in p && <InfluencePanel data={data} session={session} onDone={onDone} />}
    <form onSubmit={save} className="space-y-3 rounded-[24px] border border-border bg-card p-5">
      <p className="font-extrabold">{p.full_name}</p><p className="-mt-2 text-sm text-muted-foreground">{p.phone}</p>
      <p className="pt-2 text-xs font-bold">Location</p>
      <div className="grid grid-cols-2 gap-2"><select value={f.state} onChange={set("state")} className={inputClass}>{NIGERIA_STATES.map((s) => <option key={s}>{s}</option>)}</select><input required value={f.city} onChange={set("city")} className={inputClass} placeholder="City / town" /></div>
      <p className="pt-2 text-xs font-bold">Accounts you engage from <span className="font-medium text-muted-foreground">— every task on that platform must come from this account</span></p>
      <div className="grid grid-cols-2 gap-2"><input value={f.instagram} onChange={set("instagram")} className={inputClass} placeholder="Instagram @" /><input value={f.facebook} onChange={set("facebook")} className={inputClass} placeholder="Facebook" /><input value={f.tiktok} onChange={set("tiktok")} className={inputClass} placeholder="TikTok @" /><input value={f.xHandle} onChange={set("xHandle")} className={inputClass} placeholder="X @" />{"youtube" in p && <input value={f.youtube} onChange={set("youtube")} className={`${inputClass} col-span-2`} placeholder="YouTube channel @" />}</div>
      <p className="pt-2 text-xs font-bold">Bank for withdrawals</p>
      <input value={f.bankName} onChange={set("bankName")} className={inputClass} placeholder="Bank (e.g. Moniepoint, OPay, GTBank)" />
      <div className="grid grid-cols-2 gap-2"><input inputMode="numeric" pattern="\d{10}" maxLength={10} value={f.accountNumber} onChange={(e) => setF({ ...f, accountNumber: e.target.value.replace(/\D/g, "") })} className={`${inputClass} font-mono`} placeholder="Account number" /><input value={f.accountName} onChange={set("accountName")} className={inputClass} placeholder="Account name" /></div>
      <p className="text-[11px] text-muted-foreground">The account name must match your name, or payouts may be held.</p>
      <LoadingButton loading={busy} type="submit" className="w-full">Save</LoadingButton>
    </form>
    </div>
  );
}

/* ---------- Spend earnings on Guru Designers ---------- */
function MoveToCard({ data, session, onDone }: { data: PromoterDashboard; session: string; onDone: () => void }) {
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const bonus = Number(data.settings.card_transfer_bonus ?? 0);
  const kobo = Math.round(Number(amount || 0) * 100);
  async function move(event: React.FormEvent) {
    event.preventDefault(); setBusy(true);
    try {
      const r = await promoterAction<{ moved: number; bonus: number; card_code: string; created: boolean }>("move-to-card", { session, amountKobo: kobo });
      toast.success(`${naira(r.moved + r.bonus)} added to your Guru Card${r.created ? ` (new card ${r.card_code} — open it with your phone number and this same PIN)` : ""}.`);
      setAmount(""); onDone();
    } catch (e) { toast.error(err(e)); }
    finally { setBusy(false); }
  }
  return (
    <form onSubmit={move} className="space-y-3 rounded-[24px] bg-foreground p-5 text-background">
      <p className="font-extrabold">Spend it on Guru Designers{bonus > 0 && <span className="ml-2 rounded-full bg-primary px-2 py-0.5 text-[11px] text-primary-foreground">+{bonus}% bonus</span>}</p>
      <p className="text-sm text-background/70">Move earnings to your Guru Card and get {bonus > 0 ? `${bonus}% extra credit` : "member prices"} on flyers, logos, websites, videos — or to boost your own posts. Instant, no fees.</p>
      {data.card ? <p className="text-xs text-background/60">Your card: <span className="font-mono">{data.card.card_code}</span> · {data.card.tier}</p> : <p className="text-xs text-background/60">No card yet — we'll create one for you instantly, using this phone number and PIN.</p>}
      <div className="flex gap-2">
        <input required type="number" min="1" step="0.01" max={data.balance / 100} value={amount} onChange={(e) => setAmount(e.target.value)} className="w-full min-w-0 rounded-2xl border border-background/20 bg-background/10 px-4 py-3 font-mono text-background outline-none placeholder:text-background/40 focus:border-primary" placeholder="Amount (₦)" />
        <button type="button" onClick={() => setAmount(String(data.balance / 100))} className="shrink-0 rounded-full border border-background/30 px-4 text-xs font-bold">All</button>
      </div>
      {kobo > 0 && <p className="text-xs text-background/70">Your card gets <span className="font-mono font-semibold text-background">{naira(kobo + Math.floor((kobo * bonus) / 100))}</span></p>}
      <LoadingButton loading={busy} disabled={data.balance <= 0} type="submit" className="w-full">Move to my Guru Card</LoadingButton>
      {data.card && <a href={`/card/${data.card.card_code}`} className="block text-center text-xs font-bold text-primary">Open my Guru Card →</a>}
    </form>
  );
}

/* ---------- The whole process, in three steps ---------- */
function HowItWorks() {
  const [open, setOpen] = useState(() => { try { return localStorage.getItem("guru-earn-howto") !== "hide"; } catch { return true; } });
  const hide = () => { setOpen(false); try { localStorage.setItem("guru-earn-howto", "hide"); } catch { /* ignore */ } };
  if (!open) return <button onClick={() => setOpen(true)} className="text-xs font-bold text-primary">How does it work?</button>;
  return (
    <div className="rounded-[24px] border border-border bg-card p-5">
      <div className="flex items-center justify-between"><p className="font-extrabold">How to earn — 3 steps</p><button onClick={hide} className="text-xs font-bold text-muted-foreground">Got it</button></div>
      <ol className="mt-3 space-y-3 text-sm">
        {[
          ["Open the post", "From our WhatsApp channel (or tap Open post here), go to the post on your real Instagram, TikTok, Facebook or X account."],
          ["Do it, then screenshot", "Like, follow, comment or share. Take a screenshot straight away — your username must be visible. Keep going through the list and screenshot each one."],
          ["Upload your screenshots", "Tap the Upload proof link under each post in WhatsApp — it opens that exact task here. Pick the action, add your username, attach the screenshot, submit. Paid once checked."],
        ].map(([t, c], i) => <li key={t} className="flex gap-3"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary font-mono text-xs font-bold text-primary-foreground">{i + 1}</span><span><strong>{t}.</strong> <span className="text-muted-foreground">{c}</span></span></li>)}
      </ol>
      <p className="mt-3 rounded-xl bg-secondary p-2.5 text-xs text-muted-foreground">Tip: each task has a code like <span className="font-mono font-bold text-foreground">#A1B2</span> — it matches the code in the WhatsApp post, so you always upload to the right one.</p>
    </div>
  );
}

/* ---------- Every post link on one screen, grouped by platform ---------- */
const LIST_ORDER = ["instagram", "tiktok", "facebook", "x", "youtube", "other"] as const;
function QuickList({ tasks, onUpload }: { tasks: Task[]; onUpload: (id: string) => void }) {
  const groups = LIST_ORDER.map((p) => ({ p, items: tasks.filter((t) => t.platform === p) })).filter((g) => g.items.length);
  return (
    <div className="space-y-4">
      <p className="rounded-2xl bg-secondary p-3 text-xs leading-relaxed text-muted-foreground">Open each post, do the action and screenshot it. When you're done, tap <strong className="text-foreground">Upload</strong> beside each one to send your proof.</p>
      {groups.map((g) => (
        <section key={g.p} className="overflow-hidden rounded-[22px] border border-border bg-card">
          <p className="border-b border-border bg-secondary/50 px-4 py-2.5 text-sm font-extrabold">{PLATFORM_LABEL[g.p]} <span className="font-mono text-xs font-semibold text-muted-foreground">· {g.items.length}</span></p>
          <div className="divide-y divide-border">{g.items.map((t) => {
            const open = t.slots.filter((s) => !s.done && s.remaining > 0);
            return (
              <div key={t.id} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold"><span className="font-mono text-xs text-primary">{taskCode(t.id)}</span> {t.title}</p>
                  <p className="truncate text-xs text-muted-foreground">{open.length ? open.map((s) => `${ACTION_LABEL[s.action]} ${naira(s.pay)}`).join(" · ") : "Regulars only"}</p>
                </div>
                <a href={t.post_url} target="_blank" rel="noreferrer" className="inline-flex h-9 shrink-0 items-center gap-1 rounded-full bg-foreground px-3 text-xs font-bold text-background">Open <ExternalLink className="h-3 w-3" /></a>
                <button onClick={() => onUpload(t.id)} className="inline-flex h-9 shrink-0 items-center rounded-full border border-border px-3 text-xs font-bold">Upload</button>
              </div>
            );
          })}</div>
        </section>
      ))}
    </div>
  );
}

/* ---------- Influence: verified follower tiers ---------- */
const INFLUENCE_PLATFORMS = [["instagram", "Instagram"], ["tiktok", "TikTok"], ["facebook", "Facebook"], ["x", "X"], ["youtube", "YouTube"]] as const;
function InfluencePanel({ data, session, onDone }: { data: PromoterDashboard; session: string; onDone: () => void }) {
  const p = data.promoter;
  const status = p.influence_status || "none";
  const tier: Tier = p.influence_tier || "standard";
  const [followers, setFollowers] = useState<Record<string, string>>(() => Object.fromEntries(INFLUENCE_PLATFORMS.map(([k]) => [k, p.followers?.[k] ? String(p.followers[k]) : ""])));
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const counts = Object.fromEntries(Object.entries(followers).filter(([, v]) => Number(v) > 0).map(([k, v]) => [k, Math.round(Number(v))]));
  const suggested = tierFromFollowers(counts);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!Object.keys(counts).length) return toast.error("Enter your follower count on at least one platform.");
    if (!files.length) return toast.error("Add a screenshot of your profile showing your followers.");
    setBusy(true);
    try {
      const proofs = await Promise.all(files.slice(0, 3).map((f) => compressScreenshot(f, 1400, 0.75)));
      const r = await promoterAction<{ message: string }>("request-influence", { session, followers: counts, proofs });
      toast.success(r.message); setFiles([]); onDone();
    } catch (e) { toast.error(err(e)); }
    finally { setBusy(false); }
  }
  return (
    <form onSubmit={submit} className="space-y-3 rounded-[24px] border border-amber-300/60 bg-gradient-to-br from-amber-50 to-card p-5">
      <p className="flex items-center gap-2 font-extrabold"><Star className="h-5 w-5 text-amber-500" /> Your influence</p>
      {status === "verified" ? <p className="text-sm">Verified as <strong>{TIER_LABEL[tier]}</strong> ({TIER_RANGE[tier]}).{(tier === "mega" || tier === "star") ? " You get Mega share tasks, first pick on every task and priority for paid influencer deals." : " Reach 10k followers on any platform to unlock Mega share tasks."}</p>
        : status === "pending" ? <p className="text-sm">Your follower check is <strong>being reviewed</strong>. We usually finish within 24 hours.</p>
        : <p className="text-sm text-muted-foreground">Big accounts earn more. Verify your followers to unlock <strong className="text-foreground">Mega shares — {naira(400000)} each</strong> (10k+ followers), first pick on every task, and priority for paid influencer deals.</p>}
      {status === "rejected" && p.influence_note && <p className="rounded-xl bg-destructive/10 p-2.5 text-xs text-destructive">{p.influence_note}</p>}
      {status !== "pending" && <>
        <div className="grid grid-cols-2 gap-2">{INFLUENCE_PLATFORMS.map(([k, label]) => <label key={k} className="text-[11px] font-bold">{label} followers<input type="number" min="0" inputMode="numeric" value={followers[k]} onChange={(e) => setFollowers({ ...followers, [k]: e.target.value })} className={`${inputClass} mt-1 font-mono`} placeholder="0" /></label>)}</div>
        <label className="block text-[11px] font-bold">Profile screenshots (1–3) showing your follower count<input type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={(e) => setFiles(Array.from(e.target.files || []).slice(0, 3))} className={`${inputClass} mt-1 file:mr-3 file:rounded-full file:border-0 file:bg-secondary file:px-3 file:py-1.5 file:text-xs file:font-bold`} /></label>
        {Object.keys(counts).length > 0 && <p className="text-xs text-muted-foreground">Expected tier: <strong className="text-foreground">{TIER_LABEL[suggested]}</strong> ({TIER_RANGE[suggested]}). We check the accounts match the ones in your profile.</p>}
        <LoadingButton loading={busy} type="submit" className="w-full">{status === "verified" ? "Update my followers" : "Verify my influence"}</LoadingButton>
      </>}
    </form>
  );
}
