import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LOGO_MARK_SVG } from "@/components/site/Logo";
import type { SupabaseClient } from "@supabase/supabase-js";
import QRCode from "qrcode";
import { toast } from "sonner";
import {
  BadgeCheck, Ban, Camera, KeyRound, Check, CreditCard, FileText, Landmark, LayoutDashboard, Loader2, LogOut, Printer,
  RefreshCw, ScanLine, Search, Settings, ShoppingBag, Snowflake, Users, Wallet, X,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { CardHeader, EmptyState, inputClass, LoadingButton, StatusPill } from "@/components/card/CardUI";
import {
  adminAction, formatNaira, memberAction, type CardMember, type CardOrder, type CardProduct, type CardSettings,
  type DashboardData, type LedgerEntry, type TopupRequest,
} from "@/lib/card";

// Untyped view of the client so admin queries stay flexible.
const db = supabase as unknown as SupabaseClient;

type Tab = "overview" | "applications" | "topups" | "members" | "orders" | "services" | "settings" | "scan";
type AdminData = {
  members: CardMember[];
  ledger: (LedgerEntry & { member_id: string })[];
  topups: TopupRequest[];
  orders: CardOrder[];
  products: CardProduct[];
  settings: (CardSettings & { bronze_bonus: number; silver_bonus: number; gold_bonus: number }) | null;
};

const TABS: { id: Tab; label: string; icon: typeof Users }[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "applications", label: "Applications", icon: BadgeCheck },
  { id: "topups", label: "Top-ups", icon: Landmark },
  { id: "members", label: "Members", icon: Users },
  { id: "orders", label: "Orders", icon: ShoppingBag },
  { id: "services", label: "Services", icon: CreditCard },
  { id: "settings", label: "Settings", icon: Settings },
  { id: "scan", label: "Scan", icon: ScanLine },
];

const MEMBER_COLUMNS = "id,business_name,contact_name,phone,email,card_code,tier,status,total_topups,created_at";
const errText = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");
const toKobo = (naira: string) => Math.round(Number(naira) * 100);
const startOfMonth = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1).getTime(); };

export default function CardAdmin() {
  const [authLoading, setAuthLoading] = useState(true);
  const [signedIn, setSignedIn] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);
  const [tab, setTab] = useState<Tab>("overview");
  const [data, setData] = useState<AdminData | null>(null);
  const [loading, setLoading] = useState(false);
  const [accessError, setAccessError] = useState("");

  useEffect(() => {
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => { setSignedIn(!!session); setAuthLoading(false); });
    supabase.auth.getSession().then(({ data: { session } }) => { setSignedIn(!!session); setAuthLoading(false); });
    return () => listener.subscription.unsubscribe();
  }, []);

  const load = useCallback(async () => {
    setLoading(true); setAccessError("");
    try {
      const [members, ledger, topups, orders, products, settings] = await Promise.all([
        db.from("card_members").select(MEMBER_COLUMNS).order("created_at", { ascending: false }),
        db.from("card_ledger").select("id,member_id,type,amount,reference,note,created_at").order("created_at", { ascending: false }),
        db.from("topup_requests").select("id,member_id,amount,transfer_reference,proof_url,status,created_at,reviewed_at,member:card_members(business_name,card_code)").order("created_at", { ascending: false }).overrideTypes<TopupRequest[], { merge: false }>(),
        db.from("card_orders").select("id,member_id,product_id,quantity,regular_total,member_total,discount_amount,status,notes,created_at,product:card_products(name,category),member:card_members(business_name,card_code)").order("created_at", { ascending: false }).overrideTypes<CardOrder[], { merge: false }>(),
        db.from("card_products").select("id,name,description,category,regular_price,image_url,active").order("created_at", { ascending: true }),
        db.from("card_settings").select("*").eq("id", true).maybeSingle(),
      ]);
      const failed = [members, ledger, topups, orders, products, settings].find((r) => r.error);
      if (failed?.error) throw failed.error;
      if (!settings.data) {
        setAccessError("This account can't see Guru Card data. Sign in with the Guru Designers admin account.");
        setData(null);
      } else {
        setData({
          members: members.data || [], ledger: ledger.data || [], topups: topups.data || [],
          orders: orders.data || [], products: products.data || [], settings: settings.data,
        });
      }
    } catch (e) { setAccessError(errText(e)); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { if (signedIn) load(); }, [signedIn, load]);

  async function login(event: React.FormEvent) {
    event.preventDefault(); setLoggingIn(true); setLoginError("");
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setLoginError(error.message);
    setLoggingIn(false);
  }

  const balances = useMemo(() => {
    const map: Record<string, number> = {};
    data?.ledger.forEach((row) => { map[row.member_id] = (map[row.member_id] || 0) + Number(row.amount); });
    return map;
  }, [data?.ledger]);

  if (authLoading) return <div className="flex min-h-screen items-center justify-center bg-background"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;

  if (!signedIn) {
    return (
      <div className="min-h-screen bg-background">
        <CardHeader eyebrow="Admin" />
        <main className="mx-auto max-w-sm px-5 py-16">
          <h1 className="text-center text-3xl font-extrabold tracking-tight">Guru Card admin</h1>
          <p className="mt-2 text-center text-sm text-muted-foreground">Staff only. Sign in with your Guru Designers admin account.</p>
          <form onSubmit={login} className="mt-8 space-y-4 rounded-[28px] border border-border bg-card p-6">
            <label className="block text-xs font-bold">Email<input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={`${inputClass} mt-2`} /></label>
            <label className="block text-xs font-bold">Password<input required type="password" value={password} onChange={(e) => setPassword(e.target.value)} className={`${inputClass} mt-2`} /></label>
            {loginError && <p className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{loginError}</p>}
            <LoadingButton loading={loggingIn} type="submit" className="w-full">Sign in</LoadingButton>
          </form>
        </main>
      </div>
    );
  }

  const pendingApps = data?.members.filter((m) => m.status === "pending") || [];
  const pendingTopups = data?.topups.filter((t) => t.status === "pending") || [];

  return (
    <div className="min-h-screen bg-background pb-24 md:pb-10">
      <CardHeader eyebrow="Admin" action={<div className="flex items-center gap-2"><button aria-label="Refresh" onClick={load} className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card"><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /></button><button aria-label="Sign out" onClick={() => supabase.auth.signOut()} className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card"><LogOut className="h-4 w-4" /></button></div>} />
      <div className="mx-auto max-w-7xl px-5 py-6 md:px-[60px]">
        <nav className="-mx-5 mb-6 flex gap-2 overflow-x-auto px-5 pb-2 md:mx-0 md:px-0">
          {TABS.map((t) => {
            const count = t.id === "applications" ? pendingApps.length : t.id === "topups" ? pendingTopups.length : 0;
            return <button key={t.id} onClick={() => setTab(t.id)} className={`flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-xs font-bold ${tab === t.id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground"}`}><t.icon className="h-4 w-4" />{t.label}{count > 0 && <span className={`rounded-full px-1.5 font-mono text-[10px] ${tab === t.id ? "bg-primary-foreground text-primary" : "bg-primary text-primary-foreground"}`}>{count}</span>}</button>;
          })}
        </nav>

        {accessError && <div className="mb-6 rounded-2xl border border-destructive/20 bg-destructive/10 p-4 text-sm text-destructive">{accessError}</div>}
        {!data && !accessError && <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>}

        {data && tab === "overview" && <Overview data={data} balances={balances} onGo={setTab} />}
        {data && tab === "applications" && <Applications members={pendingApps} reload={load} />}
        {data && tab === "topups" && <Topups topups={data.topups} reload={load} />}
        {data && tab === "members" && <Members data={data} balances={balances} reload={load} />}
        {data && tab === "orders" && <Orders orders={data.orders} reload={load} />}
        {data && tab === "services" && <Services products={data.products} reload={load} />}
        {data && tab === "settings" && data.settings && <SettingsPanel settings={data.settings} reload={load} />}
        {tab === "scan" && <ScanPanel />}
      </div>
    </div>
  );
}

/* ---------- Overview ---------- */
function Overview({ data, balances, onGo }: { data: AdminData; balances: Record<string, number>; onGo: (t: Tab) => void }) {
  const month = startOfMonth();
  const held = Object.values(balances).reduce((s, v) => s + v, 0);
  const topupsMonth = data.ledger.filter((l) => l.type === "topup" && new Date(l.created_at).getTime() >= month).reduce((s, l) => s + Number(l.amount), 0);
  const salesMonth = -data.ledger.filter((l) => l.type === "purchase" && new Date(l.created_at).getTime() >= month).reduce((s, l) => s + Number(l.amount), 0);
  const active = data.members.filter((m) => m.status === "active").length;
  const stats = [
    { label: "Credit held (owed to clients)", value: formatNaira(held), icon: Wallet },
    { label: "Top-ups this month", value: formatNaira(topupsMonth), icon: Landmark },
    { label: "Sales this month", value: formatNaira(salesMonth), icon: ShoppingBag },
    { label: "Active members", value: String(active), icon: Users },
  ];
  const pendingApps = data.members.filter((m) => m.status === "pending").length;
  const pendingTopups = data.topups.filter((t) => t.status === "pending").length;
  const openOrders = data.orders.filter((o) => o.status === "placed" || o.status === "in_progress").length;
  return (
    <div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => <div key={s.label} className="rounded-[22px] border border-border bg-card p-5"><s.icon className="h-5 w-5 text-primary" /><p className="mt-4 font-mono text-xl font-semibold tracking-tight sm:text-2xl">{s.value}</p><p className="mt-1 text-xs text-muted-foreground">{s.label}</p></div>)}
      </div>
      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <TodoCard count={pendingApps} label="applications to review" onClick={() => onGo("applications")} />
        <TodoCard count={pendingTopups} label="top-ups to approve" onClick={() => onGo("topups")} />
        <TodoCard count={openOrders} label="orders in progress" onClick={() => onGo("orders")} />
      </div>
      <p className="mt-6 rounded-2xl bg-secondary p-4 text-xs leading-relaxed text-secondary-foreground"><strong>Credit held</strong> is money clients have prepaid but not yet spent. Keep at least this much available so you can deliver or refund.</p>
    </div>
  );
}
function TodoCard({ count, label, onClick }: { count: number; label: string; onClick: () => void }) {
  return <button onClick={onClick} className={`rounded-[22px] border p-5 text-left ${count ? "border-primary/30 bg-pastel-orange" : "border-border bg-card"}`}><p className="font-mono text-3xl font-semibold">{count}</p><p className="mt-1 text-sm font-semibold">{label}</p></button>;
}

/* ---------- Applications ---------- */
function Applications({ members, reload }: { members: CardMember[]; reload: () => Promise<void> }) {
  const [busy, setBusy] = useState<string>("");
  async function act(id: string, approve: boolean) {
    setBusy(id);
    try {
      if (approve) {
        const res = await adminAction<{ member: Pick<CardMember, "id" | "card_code" | "business_name" | "tier"> }>("approve-application", { memberId: id });
        toast.success(`Approved. Card code ${res.member.card_code}`);
        await printCard(res.member);
      } else {
        await adminAction("reject-application", { memberId: id });
        toast.success("Application rejected");
      }
      await reload();
    } catch (e) { toast.error(errText(e)); }
    finally { setBusy(""); }
  }
  if (!members.length) return <EmptyState icon={<BadgeCheck className="h-8 w-8" />} title="No pending applications" copy="New Guru Card applications from /card will appear here." />;
  return <div className="grid gap-3 md:grid-cols-2">{members.map((m) => (
    <div key={m.id} className="rounded-[22px] border border-border bg-card p-5">
      <p className="text-lg font-extrabold">{m.business_name}</p>
      <p className="mt-1 text-sm text-muted-foreground">{m.contact_name} · {m.phone}</p>
      <p className="text-sm text-muted-foreground">{m.email}</p>
      <p className="mt-2 text-xs text-muted-foreground">Applied {new Date(m.created_at).toLocaleString()}</p>
      <div className="mt-4 flex gap-2">
        <LoadingButton loading={busy === m.id} onClick={() => act(m.id, true)} className="flex-1"><Check className="h-4 w-4" /> Approve & print card</LoadingButton>
        <button disabled={busy === m.id} onClick={() => act(m.id, false)} className="rounded-full border border-border px-4 text-sm font-bold"><X className="h-4 w-4" /></button>
      </div>
    </div>))}</div>;
}

/* ---------- Top-ups ---------- */
function Topups({ topups, reload }: { topups: TopupRequest[]; reload: () => Promise<void> }) {
  const [busy, setBusy] = useState("");
  const [filter, setFilter] = useState<"pending" | "all">("pending");
  const list = filter === "pending" ? topups.filter((t) => t.status === "pending") : topups;
  async function act(id: string, approve: boolean) {
    if (approve && !window.confirm("Only approve after you've confirmed this money is in the Guru Designers account. Approve now?")) return;
    setBusy(id);
    try {
      if (approve) {
        const res = await adminAction<{ tier: string; bonus: number }>("approve-topup", { requestId: id });
        toast.success(`Approved. Tier: ${res.tier}${res.bonus ? `, bonus ${formatNaira(res.bonus)}` : ""}`);
      } else { await adminAction("reject-topup", { requestId: id }); toast.success("Top-up rejected"); }
      await reload();
    } catch (e) { toast.error(errText(e)); }
    finally { setBusy(""); }
  }
  async function viewProof(id: string) {
    try { const { url } = await adminAction<{ url: string }>("proof-url", { requestId: id }); window.open(url, "_blank", "noopener"); }
    catch (e) { toast.error(errText(e)); }
  }
  return <div>
    <div className="mb-4 flex gap-2">{(["pending", "all"] as const).map((f) => <button key={f} onClick={() => setFilter(f)} className={`rounded-full px-4 py-1.5 text-xs font-bold capitalize ${filter === f ? "bg-foreground text-background" : "bg-secondary"}`}>{f}</button>)}</div>
    {!list.length ? <EmptyState icon={<Landmark className="h-8 w-8" />} title="Nothing to review" copy="Members' transfer submissions will appear here." /> :
      <div className="grid gap-3 md:grid-cols-2">{list.map((t) => (
        <div key={t.id} className="rounded-[22px] border border-border bg-card p-5">
          <div className="flex items-start justify-between gap-3"><div><p className="font-mono text-2xl font-semibold">{formatNaira(t.amount)}</p><p className="mt-1 text-sm font-bold">{t.member?.business_name}</p><p className="font-mono text-xs text-muted-foreground">{t.member?.card_code}</p></div><StatusPill value={t.status} /></div>
          <p className="mt-3 text-sm"><span className="text-muted-foreground">Reference:</span> {t.transfer_reference}</p>
          <p className="text-xs text-muted-foreground">{new Date(t.created_at).toLocaleString()}</p>
          {t.proof_url && <button onClick={() => viewProof(t.id)} className="mt-2 flex items-center gap-1 text-xs font-bold text-primary"><FileText className="h-3.5 w-3.5" /> View proof</button>}
          {t.status === "pending" && <div className="mt-4 flex gap-2"><LoadingButton loading={busy === t.id} onClick={() => act(t.id, true)} className="flex-1"><Check className="h-4 w-4" /> Approve</LoadingButton><button disabled={busy === t.id} onClick={() => act(t.id, false)} className="rounded-full border border-border px-4 text-sm font-bold">Reject</button></div>}
        </div>))}</div>}
  </div>;
}

/* ---------- Members ---------- */
function Members({ data, balances, reload }: { data: AdminData; balances: Record<string, number>; reload: () => Promise<void> }) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<CardMember | null>(null);
  const list = data.members.filter((m) => m.status !== "pending" && m.status !== "rejected")
    .filter((m) => !query || [m.business_name, m.contact_name, m.card_code, m.phone, m.email].some((v) => v?.toLowerCase().includes(query.toLowerCase())));
  return <div>
    <div className="mb-4 flex items-center gap-2 rounded-2xl border border-border bg-card px-4 py-2.5"><Search className="h-4 w-4 text-muted-foreground" /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search business, code, phone…" className="flex-1 bg-transparent text-sm outline-none" /></div>
    {!list.length ? <EmptyState icon={<Users className="h-8 w-8" />} title="No members yet" copy="Approved applications become members." /> :
      <div className="overflow-hidden rounded-[22px] border border-border bg-card">{list.map((m) => (
        <button key={m.id} onClick={() => setSelected(m)} className="flex w-full items-center justify-between gap-3 border-b border-border p-4 text-left last:border-0 hover:bg-secondary/50">
          <div className="min-w-0"><p className="truncate font-bold">{m.business_name}</p><p className="font-mono text-xs text-muted-foreground">{m.card_code} · <span className="capitalize">{m.tier}</span></p></div>
          <div className="flex shrink-0 items-center gap-3"><span className="font-mono text-sm font-semibold">{formatNaira(balances[m.id] || 0)}</span>{m.status === "frozen" && <StatusPill value="frozen" />}</div>
        </button>))}</div>}
    {selected && <MemberDrawer member={selected} ledger={data.ledger.filter((l) => l.member_id === selected.id)} balance={balances[selected.id] || 0} onClose={() => setSelected(null)} reload={async () => { await reload(); setSelected(null); }} />}
  </div>;
}

function MemberDrawer({ member, ledger, balance, onClose, reload }: { member: CardMember; ledger: LedgerEntry[]; balance: number; onClose: () => void; reload: () => Promise<void> }) {
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [tempPin, setTempPin] = useState("");
  async function resetPin() {
    if (!window.confirm(`Reset the PIN for ${member.business_name}? Only do this after confirming you're speaking to the real card holder (e.g. call the phone number on file).`)) return;
    setBusy(true);
    try { const { pin } = await adminAction<{ pin: string }>("reset-pin", { memberId: member.id }); setTempPin(pin); toast.success("PIN reset"); }
    catch (e) { toast.error(errText(e)); }
    finally { setBusy(false); }
  }
  async function toggleFreeze() {
    setBusy(true);
    const next = member.status === "frozen" ? "active" : "frozen";
    const { error } = await db.from("card_members").update({ status: next }).eq("id", member.id);
    if (error) toast.error(error.message); else { toast.success(next === "frozen" ? "Card frozen" : "Card unfrozen"); await reload(); }
    setBusy(false);
  }
  async function adjust(event: React.FormEvent) {
    event.preventDefault();
    const kobo = toKobo(amount);
    if (!kobo) return toast.error("Enter an amount (use minus for a deduction).");
    setBusy(true);
    try { await adminAction("adjust-member", { memberId: member.id, amountKobo: kobo, note }); toast.success("Adjustment recorded"); await reload(); }
    catch (e) { toast.error(errText(e)); }
    finally { setBusy(false); }
  }
  return <>
    <div onClick={onClose} className="fixed inset-0 z-40 bg-foreground/30 backdrop-blur-sm" />
    <aside className="fixed inset-y-0 right-0 z-50 w-full max-w-lg overflow-y-auto bg-card p-5 shadow-2xl">
      <div className="flex items-start justify-between"><div><h2 className="text-2xl font-extrabold">{member.business_name}</h2><p className="font-mono text-xs text-muted-foreground">{member.card_code}</p></div><button aria-label="Close" onClick={onClose} className="rounded-full bg-secondary p-2"><X className="h-5 w-5" /></button></div>
      <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <div className="rounded-2xl bg-secondary p-3"><p className="text-xs text-muted-foreground">Balance</p><p className="font-mono text-lg font-semibold">{formatNaira(balance)}</p></div>
        <div className="rounded-2xl bg-secondary p-3"><p className="text-xs text-muted-foreground">Tier · lifetime top-ups</p><p className="font-semibold capitalize">{member.tier} · <span className="font-mono">{formatNaira(member.total_topups)}</span></p></div>
      </div>
      <p className="mt-3 text-sm text-muted-foreground">{member.contact_name} · {member.phone} · {member.email}</p>
      <div className="mt-4 flex gap-2">
        <button disabled={busy} onClick={toggleFreeze} className="flex flex-1 items-center justify-center gap-2 rounded-full border border-border py-2.5 text-xs font-bold">{member.status === "frozen" ? <><Check className="h-4 w-4" /> Unfreeze</> : <><Snowflake className="h-4 w-4" /> Freeze card</>}</button>
        <button onClick={() => printCard(member)} className="flex flex-1 items-center justify-center gap-2 rounded-full border border-border py-2.5 text-xs font-bold"><Printer className="h-4 w-4" /> Print card</button>
      </div>
      <button disabled={busy} onClick={resetPin} className="mt-2 flex w-full items-center justify-center gap-2 rounded-full border border-border py-2.5 text-xs font-bold"><KeyRound className="h-4 w-4" /> Reset PIN</button>
      {tempPin && <div className="mt-3 rounded-2xl border border-primary/30 bg-pastel-orange p-4 text-center">
        <p className="text-xs font-bold">Temporary PIN — share it privately with the card holder</p>
        <p className="mt-2 font-mono text-3xl font-semibold tracking-[0.3em]">{tempPin}</p>
        <p className="mt-2 text-xs text-muted-foreground">They should unlock their card with it, then tap "Change PIN" to choose their own. It won't be shown again.</p>
      </div>}
      <form onSubmit={adjust} className="mt-5 space-y-3 rounded-2xl border border-border p-4">
        <p className="text-sm font-extrabold">Manual adjustment</p>
        <input required type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} className={`${inputClass} font-mono`} placeholder="Amount in ₦ (e.g. 5000 or -5000)" />
        <input required minLength={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} className={inputClass} placeholder="Reason (required)" />
        <LoadingButton loading={busy} type="submit" className="w-full">Record adjustment</LoadingButton>
      </form>
      <h3 className="mt-6 text-sm font-extrabold">Ledger</h3>
      <div className="mt-2 overflow-hidden rounded-2xl border border-border">{ledger.length === 0 ? <p className="p-4 text-sm text-muted-foreground">No entries yet.</p> : ledger.map((l) => (
        <div key={l.id} className="flex justify-between gap-3 border-b border-border p-3 text-sm last:border-0"><div><p className="font-bold capitalize">{l.type}</p><p className="text-xs text-muted-foreground">{l.note || l.reference}</p><p className="text-[10px] text-muted-foreground">{new Date(l.created_at).toLocaleString()}</p></div><p className={`shrink-0 font-mono font-semibold ${l.amount >= 0 ? "text-primary" : ""}`}>{l.amount >= 0 ? "+" : "−"}{formatNaira(Math.abs(l.amount))}</p></div>))}</div>
    </aside>
  </>;
}

/* ---------- Orders ---------- */
const ORDER_STATUSES = ["placed", "in_progress", "delivered", "cancelled"] as const;
function Orders({ orders, reload }: { orders: CardOrder[]; reload: () => Promise<void> }) {
  async function setStatus(id: string, status: string) {
    if (status === "cancelled" && !window.confirm("Cancelling doesn't refund automatically. Add a positive adjustment on the member if you're refunding. Continue?")) return;
    const { error } = await db.from("card_orders").update({ status }).eq("id", id);
    if (error) toast.error(error.message); else { toast.success("Order updated"); await reload(); }
  }
  if (!orders.length) return <EmptyState icon={<ShoppingBag className="h-8 w-8" />} title="No orders yet" copy="Services members buy with their card appear here." />;
  return <div className="grid gap-3 md:grid-cols-2">{orders.map((o) => (
    <div key={o.id} className="rounded-[22px] border border-border bg-card p-5">
      <div className="flex items-start justify-between gap-3"><div><p className="font-bold">{o.product?.name} × {o.quantity}</p><p className="text-sm text-muted-foreground">{o.member?.business_name} <span className="font-mono text-xs">{o.member?.card_code}</span></p></div><StatusPill value={o.status} /></div>
      <p className="mt-2 font-mono text-lg font-semibold">{formatNaira(o.member_total)} <span className="text-xs font-normal text-muted-foreground line-through">{formatNaira(o.regular_total)}</span></p>
      {o.notes && <p className="mt-2 rounded-xl bg-secondary p-2 text-xs">{o.notes}</p>}
      <p className="mt-2 text-xs text-muted-foreground">{new Date(o.created_at).toLocaleString()}</p>
      <select value={o.status} onChange={(e) => setStatus(o.id, e.target.value)} className={`${inputClass} mt-3 py-2.5`}>{ORDER_STATUSES.map((s) => <option key={s} value={s}>{s.replace(/_/g, " ")}</option>)}</select>
    </div>))}</div>;
}

/* ---------- Services ---------- */
function Services({ products, reload }: { products: CardProduct[]; reload: () => Promise<void> }) {
  const empty = { name: "", description: "", category: "", price: "" };
  const [form, setForm] = useState(empty);
  async function save(p: CardProduct, changes: Partial<CardProduct>) {
    const { error } = await db.from("card_products").update(changes).eq("id", p.id);
    if (error) toast.error(error.message); else { toast.success("Service updated"); await reload(); }
  }
  async function add(event: React.FormEvent) {
    event.preventDefault();
    const { error } = await db.from("card_products").insert({ name: form.name, description: form.description || null, category: form.category || "General", regular_price: toKobo(form.price) });
    if (error) toast.error(error.message); else { toast.success("Service added"); setForm(empty); await reload(); }
  }
  return <div className="space-y-3">
    {products.map((p) => <ServiceRow key={p.id} product={p} onSave={(c) => save(p, c)} />)}
    <form onSubmit={add} className="grid gap-3 rounded-[22px] border border-dashed border-border p-5 sm:grid-cols-2">
      <p className="text-sm font-extrabold sm:col-span-2">Add a service</p>
      <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputClass} placeholder="Name" />
      <input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={inputClass} placeholder="Category" />
      <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={`${inputClass} sm:col-span-2`} placeholder="Short description" />
      <input required type="number" min="0" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className={`${inputClass} font-mono`} placeholder="Regular price (₦)" />
      <LoadingButton type="submit">Add service</LoadingButton>
    </form>
  </div>;
}
function ServiceRow({ product, onSave }: { product: CardProduct; onSave: (c: Partial<CardProduct>) => void }) {
  const [price, setPrice] = useState(String(product.regular_price / 100));
  const [name, setName] = useState(product.name);
  const [description, setDescription] = useState(product.description || "");
  const dirty = toKobo(price) !== product.regular_price || name !== product.name || description !== (product.description || "");
  return <div className={`rounded-[22px] border border-border bg-card p-4 ${product.active ? "" : "opacity-60"}`}>
    <div className="grid gap-2 sm:grid-cols-[1fr_160px]">
      <input value={name} onChange={(e) => setName(e.target.value)} className={`${inputClass} font-bold`} />
      <input type="number" min="0" value={price} onChange={(e) => setPrice(e.target.value)} className={`${inputClass} font-mono`} />
      <input value={description} onChange={(e) => setDescription(e.target.value)} className={`${inputClass} sm:col-span-2`} placeholder="Description" />
    </div>
    <div className="mt-3 flex gap-2">
      {dirty && <button onClick={() => onSave({ name, description: description || null, regular_price: toKobo(price) })} className="rounded-full bg-primary px-4 py-2 text-xs font-bold text-primary-foreground">Save</button>}
      <button onClick={() => onSave({ active: !product.active })} className="rounded-full border border-border px-4 py-2 text-xs font-bold">{product.active ? "Hide from shop" : "Show in shop"}</button>
    </div>
  </div>;
}

/* ---------- Settings ---------- */
function SettingsPanel({ settings, reload }: { settings: NonNullable<AdminData["settings"]>; reload: () => Promise<void> }) {
  const [form, setForm] = useState({
    bank_name: settings.bank_name, account_name: settings.account_name, account_number: settings.account_number,
    bronze_discount: String(settings.bronze_discount), silver_discount: String(settings.silver_discount), gold_discount: String(settings.gold_discount),
    bronze_bonus: String(settings.bronze_bonus), silver_bonus: String(settings.silver_bonus), gold_bonus: String(settings.gold_bonus),
    silver_threshold: String(settings.silver_threshold / 100), gold_threshold: String(settings.gold_threshold / 100),
  });
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });
  async function save(event: React.FormEvent) {
    event.preventDefault(); setSaving(true);
    const { error } = await db.from("card_settings").update({
      bank_name: form.bank_name, account_name: form.account_name, account_number: form.account_number,
      bronze_discount: Number(form.bronze_discount), silver_discount: Number(form.silver_discount), gold_discount: Number(form.gold_discount),
      bronze_bonus: Number(form.bronze_bonus), silver_bonus: Number(form.silver_bonus), gold_bonus: Number(form.gold_bonus),
      silver_threshold: toKobo(form.silver_threshold), gold_threshold: toKobo(form.gold_threshold),
    }).eq("id", true);
    if (error) toast.error(error.message); else { toast.success("Settings saved"); await reload(); }
    setSaving(false);
  }
  const field = (label: string, k: keyof typeof form, mono = false) => <label className="block text-xs font-bold">{label}<input required value={form[k]} onChange={set(k)} className={`${inputClass} mt-2 ${mono ? "font-mono" : ""}`} /></label>;
  return <form onSubmit={save} className="max-w-3xl space-y-6">
    <section className="rounded-[22px] border border-border bg-card p-5"><h2 className="mb-4 font-extrabold">Transfer account</h2><div className="grid gap-3 sm:grid-cols-3">{field("Bank", "bank_name")}{field("Account name", "account_name")}{field("Account number", "account_number", true)}</div></section>
    <section className="rounded-[22px] border border-border bg-card p-5"><h2 className="mb-4 font-extrabold">Tiers</h2>
      <div className="grid gap-3 sm:grid-cols-3">
        {field("Bronze discount %", "bronze_discount", true)}{field("Silver discount %", "silver_discount", true)}{field("Gold discount %", "gold_discount", true)}
        {field("Bronze bonus %", "bronze_bonus", true)}{field("Silver bonus %", "silver_bonus", true)}{field("Gold bonus %", "gold_bonus", true)}
        <div />{field("Silver from (₦ total top-ups)", "silver_threshold", true)}{field("Gold from (₦ total top-ups)", "gold_threshold", true)}
      </div>
      <p className="mt-3 text-xs text-muted-foreground">The /card landing page shows 5% / 8% / 12% as marketing copy. Update that text too if you change these numbers.</p>
    </section>
    <LoadingButton loading={saving} type="submit">Save settings</LoadingButton>
  </form>;
}

/* ---------- Scan & charge at the counter ---------- */
function ScanPanel() {
  const [scanning, setScanning] = useState(false);
  const [code, setCode] = useState("");
  const [pin, setPin] = useState("");
  const [session, setSession] = useState("");
  const [member, setMember] = useState<DashboardData | null>(null);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const scannerRef = useRef<{ stop: () => Promise<void>; clear: () => void } | null>(null);

  async function stopScanner() {
    try { await scannerRef.current?.stop(); scannerRef.current?.clear(); } catch { /* already stopped */ }
    scannerRef.current = null; setScanning(false);
  }
  useEffect(() => () => { stopScanner(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function startScanner() {
    setScanning(true);
    const { Html5Qrcode } = await import("html5-qrcode");
    const scanner = new Html5Qrcode("guru-card-reader");
    scannerRef.current = scanner;
    try {
      await scanner.start({ facingMode: "environment" }, { fps: 10, qrbox: 240 }, (text) => {
        const match = text.match(/GURU-[A-Z0-9]{4}-[A-Z0-9]{4}/i);
        if (match) { setCode(match[0].toUpperCase()); stopScanner(); }
      }, () => undefined);
    } catch (e) { toast.error("Camera unavailable. Type the card code instead."); stopScanner(); }
  }

  function reset() { setCode(""); setPin(""); setSession(""); setMember(null); setAmount(""); setNote(""); }

  async function unlock(event: React.FormEvent) {
    event.preventDefault(); setBusy(true);
    try {
      const { session: token } = await memberAction<{ session: string }>("unlock", { code, pin });
      setSession(token); setPin("");
      setMember(await memberAction<DashboardData>("dashboard", { session: token }));
    } catch (e) { toast.error(errText(e)); }
    finally { setBusy(false); }
  }

  async function charge(event: React.FormEvent) {
    event.preventDefault();
    const kobo = toKobo(amount);
    if (!member || kobo <= 0) return;
    if (kobo > member.balance) return toast.error(`Balance too low. Available ${formatNaira(member.balance)}.`);
    if (!window.confirm(`Charge ${formatNaira(kobo)} to ${member.member.business_name}?`)) return;
    setBusy(true);
    try {
      const { balance } = await memberAction<{ balance: number }>("counter-charge", { session, amountKobo: kobo, note: note || undefined });
      toast.success(`Charged. New balance ${formatNaira(balance)}`);
      reset();
    } catch (e) { toast.error(errText(e)); }
    finally { setBusy(false); }
  }

  return <div className="mx-auto max-w-md">
    {!member && <>
      <div id="guru-card-reader" className={`overflow-hidden rounded-[22px] ${scanning ? "border border-border" : ""}`} />
      {!scanning && <button onClick={startScanner} className="flex w-full items-center justify-center gap-2 rounded-[22px] border border-dashed border-border bg-card py-10 text-sm font-bold"><Camera className="h-5 w-5 text-primary" /> Scan member's QR</button>}
      {scanning && <button onClick={stopScanner} className="mt-3 w-full rounded-full border border-border py-2.5 text-xs font-bold">Stop camera</button>}
      <form onSubmit={unlock} className="mt-4 space-y-3 rounded-[22px] border border-border bg-card p-5">
        <input required value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} className={`${inputClass} font-mono uppercase`} placeholder="GURU-XXXX-XXXX" />
        <input required inputMode="numeric" type="password" pattern="\d{4,6}" maxLength={6} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} className={`${inputClass} text-center font-mono tracking-[0.4em]`} placeholder="Member enters PIN" />
        <p className="text-xs text-muted-foreground">Hand the phone to the member so they type their own PIN.</p>
        <LoadingButton loading={busy} type="submit" className="w-full">Unlock card</LoadingButton>
      </form>
    </>}
    {member && <form onSubmit={charge} className="space-y-3 rounded-[22px] border border-border bg-card p-5">
      <div className="flex items-start justify-between"><div><p className="text-lg font-extrabold">{member.member.business_name}</p><p className="font-mono text-xs text-muted-foreground">{member.member.card_code} · <span className="capitalize">{member.member.tier}</span></p></div><button type="button" onClick={reset} aria-label="Cancel" className="rounded-full bg-secondary p-2"><X className="h-4 w-4" /></button></div>
      <p className="rounded-2xl bg-secondary p-3 text-sm">Available: <span className="font-mono font-semibold">{formatNaira(member.balance)}</span></p>
      {member.member.status !== "active" && <p className="flex items-center gap-2 text-sm text-destructive"><Ban className="h-4 w-4" /> Card not active</p>}
      <input required type="number" min="1" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} className={`${inputClass} font-mono text-lg`} placeholder="Amount to charge (₦)" />
      <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} className={inputClass} placeholder="What's it for? (optional)" />
      <LoadingButton loading={busy} type="submit" className="w-full">Charge card</LoadingButton>
    </form>}
    <p className="mt-4 text-center text-xs text-muted-foreground">Camera scanning needs the site to be opened over https.</p>
  </div>;
}

/* ---------- Printable card (front + back) ---------- */
async function printCard(member: Pick<CardMember, "business_name" | "card_code" | "tier">) {
  if (!member.card_code) return;
  const url = `${window.location.origin}/card/${member.card_code}`;
  const qr = await QRCode.toDataURL(url, { width: 600, margin: 1, errorCorrectionLevel: "H" });
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c] as string));
  const win = window.open("", "_blank");
  if (!win) { toast.error("Allow pop-ups to print the card."); return; }
  win.document.write(`<!doctype html><html><head><title>Guru Card - ${esc(member.business_name)}</title>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@600&family=Plus+Jakarta+Sans:wght@500;700;800&family=JetBrains+Mono:wght@500;600&display=swap" rel="stylesheet">
<style>
@page{size:A4;margin:15mm}body{font-family:"Plus Jakarta Sans",sans-serif;display:flex;flex-direction:column;align-items:center;gap:10mm;padding:10mm;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.card{width:85.6mm;height:54mm;border-radius:3.5mm;box-sizing:border-box;padding:5mm;position:relative;overflow:hidden;background:#141414;color:#fff}
.ring{position:absolute;right:-14mm;top:-16mm;width:46mm;height:46mm;border-radius:50%;border:9mm solid rgba(234,120,46,.28)}
.brand{display:flex;align-items:center;gap:1.8mm}.brand .mk{display:inline-flex;height:7.5mm}.brand .mk svg{height:100%;width:auto}.brand .wm{font-family:Inter,"Plus Jakarta Sans",sans-serif;font-weight:600;font-size:4.3mm;letter-spacing:-0.035em;color:#fff}.brand .wm em{display:inline-block;width:1mm;height:1mm;border-radius:50%;background:#FF4A1C;margin-left:.2mm}.brand span{color:#ea782e}.sub{font-family:"JetBrains Mono",monospace;font-size:2mm;letter-spacing:.25em;opacity:.6;text-transform:uppercase;margin-top:1mm}
.tier{position:absolute;right:5mm;top:5mm;font-family:"JetBrains Mono",monospace;font-size:2.2mm;font-weight:600;text-transform:uppercase;letter-spacing:.15em;color:#ea782e;border:.3mm solid #ea782e;border-radius:9mm;padding:.8mm 2.5mm}
.name{position:absolute;left:5mm;bottom:11mm;font-weight:800;font-size:3.6mm;text-transform:uppercase;max-width:70mm;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.code{position:absolute;left:5mm;bottom:5mm;font-family:"JetBrains Mono",monospace;font-size:3.2mm;letter-spacing:.12em}
.back{background:#fff;color:#141414;border:.3mm solid #ddd;display:flex;gap:4mm;align-items:center}
.back img{width:34mm;height:34mm}.back .info{font-size:2.4mm;line-height:1.5}.back .info b{font-size:3mm}.mono{font-family:"JetBrains Mono",monospace}
.note{font-size:3mm;color:#666;text-align:center;max-width:120mm}
@media print{.note{display:none}}
</style></head><body>
<div class="card"><div class="ring"></div><div class="brand"><i class="mk">${LOGO_MARK_SVG}</i><b class="wm">guru designers<em></em></b></div><div class="sub">Membership credit</div><div class="tier">${esc(member.tier)}</div><div class="name">${esc(member.business_name)}</div><div class="code">${esc(member.card_code)}</div></div>
<div class="card back"><img src="${qr}" alt="QR"><div class="info"><b>Scan to open your Guru Card</b><br><span class="mono">${esc(member.card_code)}</span><br><br>Support: +234 814 189 4696<br>+234 906 198 9669<br>IG @wearegurudesigners<br><br><span style="font-size:1.9mm;color:#777">Credit for Guru Designers services only. Not a bank card. Keep your PIN private.</span></div></div>
<p class="note">Print at 100% scale on card stock, cut both sides and glue back-to-back, or send this page to a card printer.</p>
<script>window.onload=()=>setTimeout(()=>window.print(),600)</script>
</body></html>`);
  win.document.close();
}
