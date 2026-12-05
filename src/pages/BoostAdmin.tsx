import { useCallback, useEffect, useMemo, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { toast } from "sonner";
import { Activity, Check, Copy, Crown, Send, Star, ExternalLink, Image as ImageIcon, Loader2, LogOut, Megaphone, Plus, RefreshCw, Settings, Users, Wallet, X, ListChecks } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { CardHeader, EmptyState, inputClass, LoadingButton, StatusPill } from "@/components/card/CardUI";
import { BoostCalculator, type CalculatorValue } from "@/components/boost/BoostCalculator";
import {
  ACTION_LABEL, PLATFORM_LABEL, TIER_LABEL, TIER_RANGE, WHATSAPP_CHANNEL_URL, boostAdminAction, cleanHandle, tierFromFollowers, type Tier, naira, profileUrl, proofLink, registeredHandle, taskCode,
  type BoostAction, type BoostSettings, type Campaign, type Platform, type PricingRow, type Promoter, type Submission, type Withdrawal,
} from "@/lib/boost";

const db = supabase as unknown as SupabaseClient;
const err = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");
type Tab = "campaigns" | "broadcast" | "balance" | "review" | "payouts" | "promoters" | "pricing";
type Data = {
  campaigns: Campaign[]; submissions: (Submission & { promoter: Pick<Promoter, "full_name" | "phone" | "city" | "state" | "instagram" | "facebook" | "tiktok" | "x_handle"> | null; campaign: Pick<Campaign, "title" | "platform" | "post_url"> | null })[];
  promoters: Promoter[]; withdrawals: (Withdrawal & { promoter: Pick<Promoter, "full_name" | "phone"> | null })[];
  pricing: PricingRow[]; settings: BoostSettings & { id: boolean }; members: { id: string; business_name: string; card_code: string | null }[];
};

export default function BoostAdmin() {
  const [authLoading, setAuthLoading] = useState(true);
  const [signedIn, setSignedIn] = useState(false);
  const [email, setEmail] = useState(""); const [password, setPassword] = useState(""); const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<Tab>("campaigns");
  const [data, setData] = useState<Data | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const { data: l } = supabase.auth.onAuthStateChange((_e, s) => { setSignedIn(!!s); setAuthLoading(false); });
    supabase.auth.getSession().then(({ data: { session } }) => { setSignedIn(!!session); setAuthLoading(false); });
    return () => l.subscription.unsubscribe();
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    const r = await Promise.all([
      db.from("boost_campaigns").select("*").order("created_at", { ascending: false }),
      db.from("boost_submissions").select("*,promoter:boost_promoters(full_name,phone,city,state,instagram,facebook,tiktok,x_handle),campaign:boost_campaigns(title,platform,post_url)").order("created_at", { ascending: false }).limit(1000),
      db.from("boost_promoters").select("*").order("created_at", { ascending: false }),
      db.from("boost_withdrawals").select("*,promoter:boost_promoters(full_name,phone)").order("created_at", { ascending: false }).limit(500),
      db.from("boost_pricing").select("*").order("sort"),
      db.from("boost_settings").select("*").eq("id", true).maybeSingle(),
      db.from("card_members").select("id,business_name,card_code").eq("status", "active").order("business_name"),
    ]);
    const bad = r.find((x) => x.error);
    if (bad?.error) toast.error(bad.error.message);
    else setData({ campaigns: r[0].data, submissions: r[1].data, promoters: r[2].data, withdrawals: r[3].data, pricing: r[4].data, settings: r[5].data, members: r[6].data } as Data);
    setLoading(false);
  }, []);
  useEffect(() => { if (signedIn) load(); }, [signedIn, load]);

  async function login(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) toast.error(error.message);
    setBusy(false);
  }

  if (authLoading) return <div className="flex min-h-screen items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;
  if (!signedIn) return (
    <div className="min-h-screen bg-background"><CardHeader home="/boost" eyebrow="Boost admin" />
      <form onSubmit={login} className="mx-auto mt-16 max-w-sm space-y-3 rounded-[26px] border border-border bg-card p-6"><h1 className="text-2xl font-extrabold">Boost admin</h1>
        <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} placeholder="Admin email" />
        <input required type="password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} placeholder="Password" />
        <LoadingButton loading={busy} type="submit" className="w-full">Sign in</LoadingButton></form></div>
  );

  const pendingSubs = data?.submissions.filter((s) => s.status === "pending").length || 0;
  const pendingPay = data?.withdrawals.filter((w) => w.status === "pending").length || 0;
  const tabs: { id: Tab; label: string; icon: typeof Users; n?: number }[] = [
    { id: "campaigns", label: "Campaigns", icon: Megaphone }, { id: "broadcast", label: "Broadcast", icon: Send }, { id: "balance", label: "Balance", icon: Activity }, { id: "review", label: "Review", icon: ListChecks, n: pendingSubs },
    { id: "payouts", label: "Payouts", icon: Wallet, n: pendingPay }, { id: "promoters", label: "Promoters", icon: Users }, { id: "pricing", label: "Pricing", icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-background pb-16">
      <CardHeader home="/boost" eyebrow="Boost admin" action={<div className="flex gap-2"><button aria-label="Refresh" onClick={load} className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card"><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /></button><button aria-label="Sign out" onClick={() => supabase.auth.signOut()} className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card"><LogOut className="h-4 w-4" /></button></div>} />
      <div className="mx-auto max-w-6xl px-5 py-6 md:px-[60px]">
        <nav className="-mx-5 mb-6 flex gap-2 overflow-x-auto px-5 pb-1 md:mx-0 md:px-0">{tabs.map((t) => <button key={t.id} onClick={() => setTab(t.id)} className={`flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-xs font-bold ${tab === t.id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"}`}><t.icon className="h-4 w-4" />{t.label}{!!t.n && <span className="rounded-full bg-foreground px-1.5 font-mono text-[10px] text-background">{t.n}</span>}</button>)}</nav>
        {!data ? <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div> : <>
          {tab === "campaigns" && <Campaigns data={data} reload={load} />}
          {tab === "broadcast" && <Broadcast data={data} />}
          {tab === "balance" && <Balance data={data} />}
          {tab === "review" && <Review data={data} reload={load} />}
          {tab === "payouts" && <Payouts data={data} reload={load} />}
          {tab === "promoters" && <Promoters data={data} reload={load} />}
          {tab === "pricing" && <Pricing data={data} reload={load} />}
        </>}
      </div>
    </div>
  );
}

/* ---------- Campaigns ---------- */
function Campaigns({ data, reload }: { data: Data; reload: () => Promise<void> }) {
  const [creating, setCreating] = useState(false);
  const stats = useMemo(() => {
    const m: Record<string, { approved: number; pending: number; paid: number }> = {};
    for (const s of data.submissions) {
      const k = s.campaign_id; m[k] ||= { approved: 0, pending: 0, paid: 0 };
      if (s.status === "approved") { m[k].approved++; m[k].paid += Number(s.payout); } else if (s.status === "pending") m[k].pending++;
    }
    return m;
  }, [data.submissions]);
  const regularKeys = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of data.campaigns) if (c.payment_status !== "unpaid") { const k = c.client_member_id || c.client_phone; if (k) m.set(k, (m.get(k) || 0) + 1); }
    return new Set([...m].filter(([, n]) => n >= 2).map(([k]) => k));
  }, [data.campaigns]);
  const isRegular = (c: Campaign) => regularKeys.has(c.client_member_id || "") || regularKeys.has(c.client_phone || "");
  const order = { draft: 0, active: 1, paused: 2, completed: 3 } as const;
  const sorted = [...data.campaigns].sort((a, b) => order[a.status] - order[b.status] || Number(isRegular(b)) - Number(isRegular(a)) || +new Date(b.created_at) - +new Date(a.created_at));
  const revenue = data.campaigns.filter((c) => c.payment_status !== "unpaid").reduce((s, c) => s + Number(c.client_total), 0);
  const owed = data.submissions.filter((s) => s.status === "approved").reduce((s, x) => s + Number(x.payout), 0);

  async function update(c: Campaign, changes: Partial<Campaign>) {
    const { error } = await db.from("boost_campaigns").update(changes).eq("id", c.id);
    if (error) toast.error(error.message); else { toast.success("Updated"); reload(); }
  }
  async function chargeCard(c: Campaign) {
    if (!window.confirm(`Charge ${naira(c.client_total)} to the client's Guru Card?`)) return;
    try { await boostAdminAction("charge-card", { campaignId: c.id }); toast.success("Paid from Guru Card"); reload(); } catch (e) { toast.error(err(e)); }
  }
  const reportUrl = (c: Campaign) => `${window.location.origin}/boost/report/${c.id}`;
  function announce(c: Campaign) {
    const area = c.scope === "general" ? "All of Nigeria" : c.scope === "state" ? `${c.target_state} only` : `${c.target_city}, ${c.target_state} only`;
    const pays = Object.entries(c.actions).map(([a, v]) => `• ${ACTION_LABEL[a as BoostAction]}: ${naira(v!.pay)} (${v!.target} slots)`).join("\n");
    const text = `🔥 NEW TASK — ${c.title}\n📍 ${area} · ${PLATFORM_LABEL[c.platform]}\n\n${pays}\n\nOpen Guru Earn, tap the task, do it from your real account and upload your screenshot:\n${window.location.origin}/earn\n\nSlots fill fast — Regulars get first pick. ⚡`;
    navigator.clipboard?.writeText(text).then(() => toast.success("Announcement copied — paste it in the WhatsApp channel")).catch(() => undefined);
    window.open(WHATSAPP_CHANNEL_URL || `https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
  }

  return <div>
    <div className="mb-5 grid grid-cols-3 gap-3">{[{ l: "Paid campaigns", v: naira(revenue) }, { l: "Earned by promoters", v: naira(owed) }, { l: "Guru gross margin", v: naira(Math.max(0, revenue - owed)) }].map((s) => <div key={s.l} className="rounded-[20px] border border-border bg-card p-4"><p className="font-mono text-lg font-semibold sm:text-xl">{s.v}</p><p className="text-xs text-muted-foreground">{s.l}</p></div>)}</div>
    {!creating ? <button onClick={() => setCreating(true)} className="mb-5 flex w-full items-center justify-center gap-2 rounded-[22px] border border-dashed border-border bg-card py-5 text-sm font-bold"><Plus className="h-4 w-4 text-primary" /> New campaign</button> : <NewCampaign data={data} onClose={() => setCreating(false)} onSaved={() => { setCreating(false); reload(); }} />}
    {data.campaigns.length === 0 ? <EmptyState icon={<Megaphone className="h-8 w-8" />} title="No campaigns yet" copy="Create one for a client — it goes live to promoters when you activate it." /> :
      <div className="grid gap-3 md:grid-cols-2">{sorted.map((c) => {
        const st = stats[c.id] || { approved: 0, pending: 0, paid: 0 };
        const target = Object.values(c.actions).reduce((s, a) => s + (a?.target || 0), 0);
        return <div key={c.id} className="rounded-[22px] border border-border bg-card p-5">
          <div className="flex items-start justify-between gap-2"><div className="min-w-0">{isRegular(c) && <span className="mb-1 inline-flex items-center gap-1 rounded-full bg-foreground px-2 py-0.5 text-[10px] font-bold text-background"><Crown className="h-3 w-3" /> Regular client — launch first</span>}<p className="font-mono text-[10px] font-bold uppercase tracking-widest text-primary">{c.client_name} · {PLATFORM_LABEL[c.platform]}</p><p className="mt-1 truncate font-extrabold">{c.title}</p></div><StatusPill value={c.status} /></div>
          <p className="mt-1 text-xs text-muted-foreground">{c.scope === "general" ? "All Nigeria" : c.scope === "state" ? c.target_state : `${c.target_city}, ${c.target_state}`} · {Object.entries(c.actions).map(([a, v]) => `${v!.target} ${ACTION_LABEL[a as BoostAction].toLowerCase()}s`).join(", ")}</p>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-secondary"><div className="h-full bg-primary" style={{ width: `${target ? (st.approved / target) * 100 : 0}%` }} /></div>
          <p className="mt-1.5 text-xs text-muted-foreground">{st.approved}/{target} approved · {st.pending} to review · promoters earned {naira(st.paid)}</p>
          <p className="mt-2 font-mono text-sm font-semibold">{naira(c.client_total)} <span className="font-sans text-xs font-normal text-muted-foreground">· {c.payment_status === "unpaid" ? "unpaid" : c.payment_status === "card" ? "paid by Guru Card" : "paid"}</span></p>
          <div className="mt-3 flex flex-wrap gap-2 text-xs font-bold">
            {c.status !== "active" && c.status !== "completed" && <button onClick={() => c.payment_status === "unpaid" && !window.confirm("This campaign is unpaid. Activate anyway?") ? null : update(c, { status: "active" })} className="rounded-full bg-primary px-3 py-1.5 text-primary-foreground">Activate</button>}
            {c.status === "active" && <button onClick={() => update(c, { status: "paused" })} className="rounded-full border border-border px-3 py-1.5">Pause</button>}
            {c.status !== "completed" && <button onClick={() => update(c, { status: "completed" })} className="rounded-full border border-border px-3 py-1.5">Complete</button>}
            {c.payment_status === "unpaid" && <button onClick={() => update(c, { payment_status: "paid" })} className="rounded-full border border-border px-3 py-1.5">Mark paid</button>}
            {c.payment_status === "unpaid" && c.client_member_id && <button onClick={() => chargeCard(c)} className="rounded-full border border-border px-3 py-1.5">Charge Guru Card</button>}
            {c.status === "active" && <button onClick={() => announce(c)} className="flex items-center gap-1 rounded-full bg-[#25D366] px-3 py-1.5 text-white">Announce on WhatsApp</button>}
            <button onClick={() => { navigator.clipboard.writeText(reportUrl(c)); toast.success("Client report link copied"); }} className="flex items-center gap-1 rounded-full border border-border px-3 py-1.5"><Copy className="h-3 w-3" /> Report link</button>
            <a href={c.post_url} target="_blank" rel="noreferrer" className="flex items-center gap-1 rounded-full border border-border px-3 py-1.5"><ExternalLink className="h-3 w-3" /> Post</a>
          </div>
        </div>;
      })}</div>}
  </div>;
}

function NewCampaign({ data, onClose, onSaved }: { data: Data; onClose: () => void; onSaved: () => void }) {
  const [calc, setCalc] = useState<CalculatorValue | null>(null);
  const [f, setF] = useState({ client_name: "", client_phone: "", client_member_id: "", title: "", platform: "instagram" as Platform, post_url: "", instructions: "", comments: "", ends_at: "" });
  const [saving, setSaving] = useState(false);
  const [launchOffer, setLaunchOffer] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const clientTotal = calc ? (launchOffer ? Math.round(calc.quote.total / 2) : calc.quote.total) : 0;
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!calc || calc.quote.total === 0) return toast.error("Add at least one action.");
    if (calc.scope === "city" && !calc.city.trim()) return toast.error("Enter the target city.");
    const comments = f.comments.split("\n").map((c) => c.trim()).filter(Boolean);
    if (calc.quote.actions.comment && comments.length < 3) return toast.error("Add at least 3 comment ideas (one per line) so comments aren't identical.");
    setSaving(true);
    const { error } = await db.from("boost_campaigns").insert({
      client_name: f.client_name, client_phone: f.client_phone || null, client_member_id: f.client_member_id || null,
      title: f.title, platform: f.platform, post_url: f.post_url, instructions: f.instructions || null, suggested_comments: comments,
      scope: calc.scope, target_state: calc.scope === "general" ? null : calc.state, target_city: calc.scope === "city" ? calc.city.trim() : null,
      actions: calc.quote.actions, multiplier: calc.quote.multiplier, management_fee: launchOffer ? 0 : calc.quote.managementFee, client_total: clientTotal,
      ends_at: f.ends_at ? new Date(f.ends_at).toISOString() : null,
    });
    setSaving(false);
    if (error) toast.error(error.message); else { toast.success("Campaign saved as draft"); onSaved(); }
  }
  return <form onSubmit={save} className="mb-6 grid gap-5 rounded-[24px] border border-primary/30 bg-card p-5 lg:grid-cols-2">
    <div className="space-y-3">
      <div className="flex items-center justify-between"><p className="text-lg font-extrabold">New campaign</p><button type="button" onClick={onClose} aria-label="Close"><X className="h-5 w-5" /></button></div>
      <div className="grid grid-cols-2 gap-2"><input required value={f.client_name} onChange={set("client_name")} className={inputClass} placeholder="Client name" /><input value={f.client_phone} onChange={set("client_phone")} className={inputClass} placeholder="Client phone" /></div>
      <select value={f.client_member_id} onChange={set("client_member_id")} className={inputClass}><option value="">Not a Guru Card member</option>{data.members.map((m) => <option key={m.id} value={m.id}>{m.business_name} ({m.card_code})</option>)}</select>
      <input required value={f.title} onChange={set("title")} className={inputClass} placeholder="Task title promoters see, e.g. 'Mama Put Osogbo new menu'" />
      <div className="grid grid-cols-[130px_1fr] gap-2"><select value={f.platform} onChange={set("platform")} className={inputClass}>{Object.entries(PLATFORM_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select><input required type="url" value={f.post_url} onChange={set("post_url")} className={inputClass} placeholder="Post link" /></div>
      <textarea value={f.instructions} onChange={set("instructions")} rows={2} className={inputClass} placeholder="Instructions (optional), e.g. 'Tag a friend who loves amala'" />
      <textarea value={f.comments} onChange={set("comments")} rows={5} className={inputClass} placeholder={"Comment ideas — one per line (add several)\nThis looks delicious 😍\nWhere are you located in Osogbo?\nPrices are fair, I'll check it out"} />
      <label className="block text-xs font-bold">End date (optional)<input type="datetime-local" value={f.ends_at} onChange={set("ends_at")} className={`${inputClass} mt-1`} /></label>
      <label className="flex items-start gap-2 rounded-2xl bg-pastel-orange p-3 text-xs font-bold"><input type="checkbox" checked={launchOffer} onChange={(e) => setLaunchOffer(e.target.checked)} className="mt-0.5" /><span>First-campaign launch offer: client pays half ({naira(clientTotal)}). Promoters are still paid in full — Guru covers the difference{calc && launchOffer ? ` (${naira(calc.quote.promoterTotal - clientTotal > 0 ? calc.quote.promoterTotal - clientTotal : 0)} below promoter cost)` : ""}.</span></label>
      <LoadingButton loading={saving} type="submit" className="w-full">Save as draft</LoadingButton>
    </div>
    <BoostCalculator onChange={setCalc} showSplit enforceCapacity={false} platform={f.platform} />
  </form>;
}

/* ---------- Review submissions ---------- */
function Review({ data, reload }: { data: Data; reload: () => Promise<void> }) {
  const pending = data.submissions.filter((s) => s.status === "pending");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  async function review(ids: string[], approve: boolean) {
    let note: string | undefined;
    if (!approve) { note = window.prompt("Reason for rejecting (the promoter sees this):", "Screenshot doesn't show the action") || undefined; if (note === undefined) return; }
    setBusy(true);
    try { const r = await boostAdminAction<{ done: number }>("review", { ids, approve, note }); toast.success(`${r.done} ${approve ? "approved" : "rejected"}`); setSelected(new Set()); await reload(); }
    catch (e) { toast.error(err(e)); } finally { setBusy(false); }
  }
  async function proof(id: string) { try { const { url } = await boostAdminAction<{ url: string }>("proof-url", { id }); window.open(url, "_blank", "noopener"); } catch (e) { toast.error(err(e)); } }
  if (!pending.length) return <EmptyState icon={<ListChecks className="h-8 w-8" />} title="All caught up" copy="Promoter submissions waiting for checks appear here." />;
  const toggle = (id: string) => setSelected((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  return <div>
    <div className="sticky top-[68px] z-20 mb-3 flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-card/95 p-3 backdrop-blur">
      <button onClick={() => setSelected(selected.size === pending.length ? new Set() : new Set(pending.map((p) => p.id)))} className="rounded-full border border-border px-3 py-1.5 text-xs font-bold">{selected.size === pending.length ? "Clear" : "Select all"}</button>
      <span className="text-xs text-muted-foreground">{selected.size} selected</span>
      <div className="ml-auto flex gap-2"><button disabled={!selected.size || busy} onClick={() => review([...selected], false)} className="rounded-full border border-border px-3 py-1.5 text-xs font-bold disabled:opacity-40">Reject</button><button disabled={!selected.size || busy} onClick={() => review([...selected], true)} className="rounded-full bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground disabled:opacity-40">Approve & pay</button></div>
    </div>
    <p className="mb-3 text-xs text-muted-foreground">Open each screenshot before approving. Approval credits the promoter's wallet immediately.</p>
    <div className="space-y-2">{pending.map((s) => <div key={s.id} className={`flex items-start gap-3 rounded-2xl border bg-card p-4 ${selected.has(s.id) ? "border-primary" : "border-border"}`}>
      <input type="checkbox" checked={selected.has(s.id)} onChange={() => toggle(s.id)} className="mt-1 h-4 w-4 accent-[hsl(var(--primary))]" aria-label="Select" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold">{ACTION_LABEL[s.action]} · {s.campaign?.title}</p>
        <p className="text-xs text-muted-foreground">{s.promoter?.full_name} ({s.promoter?.city}, {s.promoter?.state}) · {naira(s.payout)}</p>
        {(() => {
          const platform = s.campaign?.platform as Platform | undefined;
          const reg = s.promoter && platform ? registeredHandle(s.promoter, platform) : "";
          const used = cleanHandle(s.handle_used);
          const url = platform ? profileUrl(platform, reg || used) : null;
          const mismatch = !!reg && reg.toLowerCase() !== used.toLowerCase();
          return <p className={`mt-1 text-xs ${mismatch ? "font-bold text-destructive" : ""}`}>Account: <span className="font-mono">@{reg || used}</span>{reg ? " (registered)" : " (not registered)"}{mismatch ? ` — screenshot claims @${used}` : ""}{url && <> · <a href={url} target="_blank" rel="noreferrer" className="font-bold text-primary">View profile</a></>} <span className="text-muted-foreground">— check the screenshot shows this account.</span></p>;
        })()}
        {s.comment_text && <p className="mt-1.5 rounded-lg bg-secondary p-2 text-xs">"{s.comment_text}"</p>}
        <div className="mt-2 flex gap-2 text-xs font-bold"><button onClick={() => proof(s.id)} className="flex items-center gap-1 text-primary"><ImageIcon className="h-3.5 w-3.5" /> Screenshot</button>{s.campaign?.post_url && <a href={s.campaign.post_url} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-muted-foreground"><ExternalLink className="h-3.5 w-3.5" /> Post</a>}</div>
      </div>
      <div className="flex shrink-0 flex-col gap-1.5"><button disabled={busy} onClick={() => review([s.id], true)} aria-label="Approve" className="rounded-full bg-primary p-2 text-primary-foreground"><Check className="h-4 w-4" /></button><button disabled={busy} onClick={() => review([s.id], false)} aria-label="Reject" className="rounded-full border border-border p-2"><X className="h-4 w-4" /></button></div>
    </div>)}</div>
  </div>;
}

/* ---------- Payouts ---------- */
function Payouts({ data, reload }: { data: Data; reload: () => Promise<void> }) {
  const pending = data.withdrawals.filter((w) => w.status === "pending");
  async function act(w: Data["withdrawals"][number], paid: boolean) {
    let reference: string | undefined;
    if (paid) { const r = window.prompt(`Send ${naira(w.amount - w.fee)} to ${w.account_name} · ${w.bank_name} · ${w.account_number}.\n\nThen enter the transfer reference:`); if (r === null) return; reference = r; }
    else if (!window.confirm("Reject and return the money to their wallet?")) return;
    try { await boostAdminAction("process-withdrawal", { id: w.id, paid, reference }); toast.success(paid ? "Marked as paid" : "Returned to wallet"); reload(); } catch (e) { toast.error(err(e)); }
  }
  const total = pending.reduce((s, w) => s + w.amount - w.fee, 0);
  return <div>
    <div className="mb-4 rounded-2xl bg-secondary p-4 text-sm">To send now: <span className="font-mono font-semibold">{naira(total)}</span> across {pending.length} withdrawal{pending.length === 1 ? "" : "s"}. Amounts shown are after the transfer fee.</div>
    {!pending.length ? <EmptyState icon={<Wallet className="h-8 w-8" />} title="No withdrawals waiting" copy="Promoter withdrawal requests appear here." /> :
      <div className="space-y-2">{pending.map((w) => <div key={w.id} className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4">
        <div className="min-w-0"><p className="font-mono text-lg font-semibold">{naira(w.amount - w.fee)}</p><p className="text-sm font-bold">{w.account_name}</p><p className="font-mono text-xs text-muted-foreground">{w.bank_name} · {w.account_number}</p><p className="text-xs text-muted-foreground">{w.promoter?.full_name} · {w.promoter?.phone} · {new Date(w.created_at).toLocaleString()}</p></div>
        <div className="flex shrink-0 flex-col gap-1.5"><button onClick={() => { navigator.clipboard.writeText(w.account_number); toast.success("Account number copied"); }} className="rounded-full border border-border px-3 py-1.5 text-xs font-bold">Copy acct</button><button onClick={() => act(w, true)} className="rounded-full bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground">Mark paid</button><button onClick={() => act(w, false)} className="rounded-full border border-border px-3 py-1.5 text-xs font-bold">Reject</button></div>
      </div>)}</div>}
    <p className="mt-4 rounded-2xl border border-dashed border-border p-4 text-xs text-muted-foreground"><strong className="text-foreground">Next step:</strong> connect Paystack Transfers so approved withdrawals are paid automatically within minutes.</p>
  </div>;
}

/* ---------- Promoters ---------- */
function Promoters({ data, reload }: { data: Data; reload: () => Promise<void> }) {
  const [q, setQ] = useState("");
  const counts = useMemo(() => { const m: Record<string, { ok: number; bad: number }> = {}; for (const s of data.submissions) { m[s.promoter_id] ||= { ok: 0, bad: 0 }; if (s.status === "approved") m[s.promoter_id].ok++; if (s.status === "rejected") m[s.promoter_id].bad++; } return m; }, [data.submissions]);
  const byState = useMemo(() => { const m: Record<string, number> = {}; for (const p of data.promoters) m[p.state] = (m[p.state] || 0) + 1; return Object.entries(m).sort((a, b) => b[1] - a[1]); }, [data.promoters]);
  async function toggle(p: Promoter) {
    const { error } = await db.from("boost_promoters").update({ status: p.status === "active" ? "suspended" : "active" }).eq("id", p.id);
    if (error) toast.error(error.message); else { toast.success("Updated"); reload(); }
  }
  const requests = data.promoters.filter((p) => p.influence_status === "pending");
  const list = data.promoters.filter((p) => !q || [p.full_name, p.phone, p.city, p.state, p.instagram, p.tiktok].some((v) => v?.toLowerCase().includes(q.toLowerCase())));
  return <div>
    <div className="mb-4 flex flex-wrap gap-2">{byState.slice(0, 8).map(([s, n]) => <span key={s} className="rounded-full bg-secondary px-3 py-1 text-xs font-bold">{s}: {n}</span>)}<span className="rounded-full bg-foreground px-3 py-1 text-xs font-bold text-background">Total: {data.promoters.length}</span></div>
    {requests.length > 0 && <div className="mb-5 space-y-3"><p className="flex items-center gap-2 text-sm font-extrabold"><Star className="h-4 w-4 text-amber-500" /> Influence checks waiting ({requests.length})</p>{requests.map((p) => <InfluenceReview key={p.id} p={p} reload={reload} />)}</div>}
    <input value={q} onChange={(e) => setQ(e.target.value)} className={`${inputClass} mb-3`} placeholder="Search name, phone, city, handle…" />
    <div className="overflow-hidden rounded-[22px] border border-border bg-card">{list.map((p) => { const c = counts[p.id] || { ok: 0, bad: 0 }; return <div key={p.id} className="flex items-center justify-between gap-3 border-b border-border p-4 last:border-0">
      <div className="min-w-0"><p className="font-bold">{p.full_name} {p.influence_status === "verified" && p.influence_tier && p.influence_tier !== "standard" && <span className="ml-1 inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 align-middle text-[10px] font-extrabold text-amber-800"><Star className="h-3 w-3" />{TIER_LABEL[p.influence_tier]}</span>} {p.status === "suspended" && <StatusPill value="suspended" />}</p><p className="text-xs text-muted-foreground">{p.phone} · {p.city}, {p.state}</p><p className="truncate text-xs text-muted-foreground">{[p.instagram && `IG ${p.instagram}`, p.tiktok && `TT ${p.tiktok}`, p.facebook && `FB ${p.facebook}`, p.x_handle && `X ${p.x_handle}`].filter(Boolean).join(" · ")}</p><p className="text-xs"><span className="text-primary">{c.ok} approved</span>{c.bad ? <span className="text-destructive"> · {c.bad} rejected</span> : null}</p></div>
      <button onClick={() => toggle(p)} className="shrink-0 rounded-full border border-border px-3 py-1.5 text-xs font-bold">{p.status === "active" ? "Suspend" : "Restore"}</button>
    </div>; })}{!list.length && <p className="p-4 text-sm text-muted-foreground">No promoters yet. Share /earn.</p>}</div>
  </div>;
}

/* ---------- Pricing ---------- */
function Pricing({ data, reload }: { data: Data; reload: () => Promise<void> }) {
  const [rows, setRows] = useState(data.pricing.map((p) => ({ ...p, client: String(p.client_price / 100), pay: String(p.promoter_pay / 100) })));
  const [s, setS] = useState({ state_multiplier: String(data.settings.state_multiplier), city_multiplier: String(data.settings.city_multiplier), management_fee: String(data.settings.management_fee / 100), transfer_fee: String(data.settings.transfer_fee / 100), daily_task_cap: String(data.settings.daily_task_cap) });
  const [saving, setSaving] = useState(false);
  const hasPlatforms = !!data.settings.platform_multipliers;
  const [plat, setPlat] = useState<Record<string, string>>(() => Object.fromEntries(Object.entries(data.settings.platform_multipliers || {}).map(([k, v]) => [k, String(v)])));
  async function save(e: React.FormEvent) {
    e.preventDefault(); setSaving(true);
    for (const r of rows) {
      const client = Math.round(Number(r.client) * 100), pay = Math.round(Number(r.pay) * 100);
      if (pay > client) { toast.error(`${r.label}: promoter pay can't exceed the client price.`); setSaving(false); return; }
      const { error } = await db.from("boost_pricing").update({ client_price: client, promoter_pay: pay, active: r.active }).eq("action", r.action);
      if (error) { toast.error(error.message); setSaving(false); return; }
    }
    const { error } = await db.from("boost_settings").update({ state_multiplier: Number(s.state_multiplier), city_multiplier: Number(s.city_multiplier), management_fee: Math.round(Number(s.management_fee) * 100), transfer_fee: Math.round(Number(s.transfer_fee) * 100), daily_task_cap: Number(s.daily_task_cap), ...(hasPlatforms ? { platform_multipliers: Object.fromEntries(Object.entries(plat).map(([k, v]) => [k, Math.max(0.5, Number(v) || 1)])) } : {}) }).eq("id", true);
    setSaving(false);
    if (error) toast.error(error.message); else { toast.success("Pricing saved. Existing campaigns keep their original prices."); reload(); }
  }
  return <form onSubmit={save} className="max-w-3xl space-y-5">
    <div className="overflow-hidden rounded-[22px] border border-border bg-card">
      <div className="grid grid-cols-[1fr_100px_100px_70px] gap-2 border-b border-border bg-secondary/60 p-3 text-xs font-bold"><span>Action</span><span>Client pays ₦</span><span>Promoter ₦</span><span>Guru %</span></div>
      {rows.map((r, i) => { const c = Number(r.client), p = Number(r.pay); return <div key={r.action} className="grid grid-cols-[1fr_100px_100px_70px] items-center gap-2 border-b border-border p-3 last:border-0">
        <label className="flex items-center gap-2 text-sm font-bold"><input type="checkbox" checked={r.active} onChange={(e) => setRows(rows.map((x, j) => j === i ? { ...x, active: e.target.checked } : x))} />{r.label}</label>
        <input type="number" min="0" step="1" value={r.client} onChange={(e) => setRows(rows.map((x, j) => j === i ? { ...x, client: e.target.value } : x))} className="rounded-xl border border-border bg-background px-2 py-2 font-mono text-sm" />
        <input type="number" min="0" step="1" value={r.pay} onChange={(e) => setRows(rows.map((x, j) => j === i ? { ...x, pay: e.target.value } : x))} className="rounded-xl border border-border bg-background px-2 py-2 font-mono text-sm" />
        <span className="font-mono text-sm">{c ? Math.round(((c - p) / c) * 100) : 0}%</span>
      </div>; })}
    </div>
    <div className="grid gap-3 rounded-[22px] border border-border bg-card p-5 sm:grid-cols-2">
      {([["state_multiplier", "State targeting ×"], ["city_multiplier", "City targeting ×"], ["management_fee", "Setup fee per campaign ₦"], ["transfer_fee", "Withdrawal transfer fee ₦"], ["daily_task_cap", "Max tasks per promoter / 24h"]] as const).map(([k, l]) =>
        <label key={k} className="text-xs font-bold">{l}<input required type="number" step="any" min="0" value={s[k]} onChange={(e) => setS({ ...s, [k]: e.target.value })} className={`${inputClass} mt-1 font-mono`} /></label>)}
    </div>
    {hasPlatforms ? <div className="rounded-[22px] border border-border bg-card p-5"><p className="mb-3 font-extrabold">Platform multipliers</p><div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{Object.keys(plat).map((k) => <label key={k} className="text-xs font-bold">{PLATFORM_LABEL[k as Platform] || k} ×<input required type="number" step="0.05" min="0.5" max="5" value={plat[k]} onChange={(e) => setPlat({ ...plat, [k]: e.target.value })} className={`${inputClass} mt-1 font-mono`} /></label>)}</div><p className="mt-3 text-xs text-muted-foreground">Applied on top of the base price and location, for both clients and promoters.</p></div>
      : <p className="rounded-2xl bg-secondary p-4 text-xs text-muted-foreground">Platform pricing switches on after the next database update.</p>}
    <p className="text-xs text-muted-foreground">Multipliers raise both the client price and the promoter's pay, so narrow targeting stays attractive to promoters. Set the transfer fee to what your bank or Paystack charges per payout.</p>
    <LoadingButton loading={saving} type="submit">Save pricing</LoadingButton>
  </form>;
}

/* ---------- Balance meter: is supply matched to demand in each area? ---------- */
const ACTIVE_SHARE = 0.4;   // share of registered promoters active on a typical day
const TASKS_PER_DAY = 20;   // tasks an active promoter does per day
function Balance({ data }: { data: Data }) {
  const rows = useMemo(() => {
    const promoters = data.promoters.filter((p) => p.status === "active");
    const byState = new Map<string, number>();
    for (const p of promoters) byState.set(p.state, (byState.get(p.state) || 0) + 1);
    const used = new Map<string, number>();
    for (const s of data.submissions) if (s.status !== "rejected") used.set(`${s.campaign_id}:${s.action}`, (used.get(`${s.campaign_id}:${s.action}`) || 0) + 1);
    const open = (c: Campaign) => Object.entries(c.actions).reduce((n, [a, v]) => n + Math.max(0, (v?.target || 0) - (used.get(`${c.id}:${a}`) || 0)), 0);
    const active = data.campaigns.filter((c) => c.status === "active");
    const total = promoters.length || 1;
    const demand = new Map<string, number>();
    for (const c of active) {
      const n = open(c);
      if (c.scope === "general") for (const [st, count] of byState) demand.set(st, (demand.get(st) || 0) + n * (count / total));
      else if (c.target_state) demand.set(c.target_state, (demand.get(c.target_state) || 0) + n);
    }
    const since = Date.now() - 7 * 24 * 3600 * 1000;
    const earned = new Map<string, number>();
    const stateOf = new Map(promoters.map((p) => [p.id, p.state]));
    for (const s of data.submissions) if (s.status === "approved" && +new Date(s.created_at) >= since) { const st = stateOf.get(s.promoter_id); if (st) earned.set(st, (earned.get(st) || 0) + Number(s.payout)); }
    const states = new Set([...byState.keys(), ...demand.keys()]);
    const list = [...states].map((st) => {
      const people = byState.get(st) || 0;
      const supply = people * ACTIVE_SHARE * TASKS_PER_DAY;
      const d = Math.round(demand.get(st) || 0);
      const rho = supply ? d / supply : d ? Infinity : 0;
      return { st, people, d, supply, rho, days: supply ? d / supply : Infinity, weekly: people ? (earned.get(st) || 0) / people : 0 };
    }).sort((a, b) => b.d - a.d || b.people - a.people);
    const allSupply = promoters.length * ACTIVE_SHARE * TASKS_PER_DAY;
    const allDemand = list.reduce((n, r) => n + r.d, 0);
    return { list, rho: allSupply ? allDemand / allSupply : allDemand ? Infinity : 0, allDemand, allSupply, people: promoters.length };
  }, [data]);

  const status = (rho: number) => rho === Infinity ? { t: "No promoters here — recruit", c: "bg-destructive/10 text-destructive" }
    : rho > 0.9 ? { t: "Need more promoters", c: "bg-destructive/10 text-destructive" }
    : rho >= 0.5 ? { t: "Healthy", c: "bg-emerald-100 text-emerald-800" }
    : { t: "Too little work — sell or seed tasks", c: "bg-amber-100 text-amber-800" };
  const overall = status(rows.rho);
  const fmtRho = (r: number) => r === Infinity ? "∞" : r.toFixed(2);

  return <div>
    <div className="rounded-[22px] bg-foreground p-5 text-background">
      <p className="text-sm text-background/70">Overall balance (ρ = open work ÷ daily promoter capacity)</p>
      <div className="mt-1 flex flex-wrap items-end gap-3"><p className="font-mono text-4xl font-semibold">{fmtRho(rows.rho)}</p><span className={`mb-1 rounded-full px-2.5 py-1 text-xs font-bold ${overall.c}`}>{overall.t}</span></div>
      <p className="mt-2 text-xs text-background/60">{rows.allDemand.toLocaleString()} open actions · {rows.people} active promoters ≈ {Math.round(rows.allSupply).toLocaleString()} actions/day capacity. Aim for 0.6–0.85: campaigns fill fast and promoters stay busy.</p>
    </div>
    <div className="mt-4 overflow-x-auto rounded-[22px] border border-border bg-card">
      <table className="w-full min-w-[560px] text-sm">
        <thead><tr className="border-b border-border bg-secondary/60 text-left text-xs">{["State", "Promoters", "Open actions", "ρ", "Fill time", "Earned/promoter (7d)", "Status"].map((h) => <th key={h} className="px-3 py-2.5 font-bold">{h}</th>)}</tr></thead>
        <tbody>{rows.list.map((r) => { const st = status(r.rho); return <tr key={r.st} className="border-b border-border last:border-0">
          <td className="px-3 py-2.5 font-bold">{r.st}</td><td className="px-3 py-2.5 font-mono">{r.people}</td><td className="px-3 py-2.5 font-mono">{r.d.toLocaleString()}</td><td className="px-3 py-2.5 font-mono">{fmtRho(r.rho)}</td>
          <td className="px-3 py-2.5 font-mono">{r.days === Infinity ? "—" : r.days < 1 ? `${Math.max(1, Math.round(r.days * 24))}h` : `${r.days.toFixed(1)}d`}</td><td className="px-3 py-2.5 font-mono">{naira(r.weekly)}</td>
          <td className="px-3 py-2.5"><span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold ${st.c}`}>{st.t}</span></td></tr>; })}
          {!rows.list.length && <tr><td colSpan={7} className="p-4 text-sm text-muted-foreground">No promoters or campaigns yet.</td></tr>}</tbody>
      </table>
    </div>
    <div className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
      <div className="rounded-2xl border border-border bg-card p-4"><p className="font-bold text-destructive">ρ above 0.9</p><p className="mt-1 text-muted-foreground">Clients wait. Recruit promoters in that state (share /earn there), or pause city targeting.</p></div>
      <div className="rounded-2xl border border-border bg-card p-4"><p className="font-bold text-emerald-700">ρ 0.5–0.9</p><p className="mt-1 text-muted-foreground">Balanced. Keep growing both sides at the same pace.</p></div>
      <div className="rounded-2xl border border-border bg-card p-4"><p className="font-bold text-amber-700">ρ below 0.5</p><p className="mt-1 text-muted-foreground">Promoters earn too little. Sell campaigns there, post Guru's own seed tasks, and hold new sign-ups.</p></div>
    </div>
    <p className="mt-3 text-xs text-muted-foreground">Estimates assume {ACTIVE_SHARE * 100}% of promoters are active daily, doing {TASKS_PER_DAY} tasks each. Nationwide campaigns are spread across states by promoter numbers.</p>
  </div>;
}

/* ---------- Broadcast: every live post, grouped by platform, ready to paste into WhatsApp ---------- */
const PLATFORM_ORDER: Platform[] = ["instagram", "tiktok", "facebook", "x", "youtube", "other"];
const PLATFORM_EMOJI: Record<Platform, string> = { instagram: "📸", tiktok: "🎵", facebook: "👍", x: "✖️", youtube: "▶️", other: "🔗" };
const HOW_TO = [
  "*How to earn:*",
  "1️⃣ Open each post below from your *real* account and do the action(s)",
  "2️⃣ Screenshot each one straight away — your username must show",
  "3️⃣ Tap *Upload proof* under the post, attach your screenshot, submit",
  "💰 Paid once checked · Regulars get first pick · One action per person per post",
].join("\n");

function Broadcast({ data }: { data: Data }) {
  const [origin, setOrigin] = useState(() => window.location.origin.includes("lovable.app") ? "https://designers.guru" : window.location.origin);
  const used = useMemo(() => { const m = new Map<string, number>(); for (const s of data.submissions) if (s.status !== "rejected") m.set(`${s.campaign_id}:${s.action}`, (m.get(`${s.campaign_id}:${s.action}`) || 0) + 1); return m; }, [data.submissions]);
  const live = data.campaigns.filter((c) => c.status === "active" && (!c.ends_at || new Date(c.ends_at) > new Date()))
    .map((c) => ({ c, open: Object.entries(c.actions).filter(([a, v]) => (v?.target || 0) > (used.get(`${c.id}:${a}`) || 0)) }))
    .filter((x) => x.open.length > 0);
  const groups = PLATFORM_ORDER.map((p) => ({ p, items: live.filter((x) => x.c.platform === p) })).filter((g) => g.items.length);
  const area = (c: Campaign) => c.scope === "general" ? "All Nigeria" : c.scope === "state" ? `${c.target_state} only` : `${c.target_city}, ${c.target_state} only`;
  const block = (x: typeof live[number], n: number) => [
    `*${n}. ${x.c.title}* ${taskCode(x.c.id)}`,
    `📍 ${area(x.c)}`,
    `👉 Post: ${x.c.post_url}`,
    `💰 ${x.open.map(([a, v]) => `${ACTION_LABEL[a as BoostAction]} ${naira(v!.pay)}`).join(" · ")}`,
    `📤 Upload proof: ${proofLink(x.c.id, origin)}`,
  ].join("\n");
  const date = new Date().toLocaleDateString("en-NG", { weekday: "short", day: "numeric", month: "short" });
  const groupText = (g: typeof groups[number], withHeader: boolean) => [
    ...(withHeader ? [`*🔥 GURU EARN — NEW TASKS (${date})*`, "", HOW_TO, ""] : []),
    `*${PLATFORM_EMOJI[g.p]} ${PLATFORM_LABEL[g.p].toUpperCase()}*`, "",
    g.items.map((x, i) => block(x, i + 1)).join("\n\n"),
  ].join("\n");
  const allText = [`*🔥 GURU EARN — NEW TASKS (${date})*`, "", HOW_TO, "", groups.map((g) => groupText(g, false)).join("\n\n— — —\n\n"), "", `All tasks: ${origin}/earn`].join("\n");
  const copy = (text: string, label: string) => navigator.clipboard?.writeText(text).then(() => toast.success(`${label} copied — paste it in the WhatsApp channel`)).catch(() => toast.error("Couldn't copy. Long-press the text to copy it."));
  const openChannel = () => window.open(WHATSAPP_CHANNEL_URL || "https://wa.me/", "_blank", "noopener");

  if (!live.length) return <EmptyState icon={<Send className="h-8 w-8" />} title="Nothing to broadcast" copy="Active campaigns with open slots appear here, grouped by platform, ready to copy into WhatsApp." />;
  return <div>
    <div className="rounded-[22px] bg-foreground p-5 text-background">
      <p className="text-lg font-extrabold">{live.length} live post{live.length > 1 ? "s" : ""} across {groups.length} platform{groups.length > 1 ? "s" : ""}</p>
      <p className="mt-1 text-sm text-background/70">Copy everything in one message, or one platform at a time if the list is long. Then paste it into the Guru Earn WhatsApp channel.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button onClick={() => copy(allText, "All posts")} className="inline-flex h-10 items-center gap-2 rounded-full bg-primary px-5 text-sm font-bold text-primary-foreground"><Copy className="h-4 w-4" /> Copy all posts</button>
        <button onClick={openChannel} className="inline-flex h-10 items-center gap-2 rounded-full bg-[#25D366] px-5 text-sm font-bold text-white">Open WhatsApp channel</button>
      </div>
      <label className="mt-4 flex items-center gap-2 text-xs text-background/60">Links point to<input value={origin} onChange={(e) => setOrigin(e.target.value.replace(/\/$/, ""))} className="min-w-0 flex-1 rounded-lg bg-background/10 px-2 py-1 font-mono text-xs text-background outline-none" /></label>
    </div>

    <div className="mt-5 space-y-5">{groups.map((g) => (
      <section key={g.p} className="rounded-[22px] border border-border bg-card">
        <div className="flex items-center justify-between gap-3 border-b border-border p-4">
          <p className="font-extrabold">{PLATFORM_EMOJI[g.p]} {PLATFORM_LABEL[g.p]} <span className="font-mono text-xs font-semibold text-muted-foreground">· {g.items.length}</span></p>
          <button onClick={() => copy(groupText(g, true), PLATFORM_LABEL[g.p])} className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full border border-border px-3.5 text-xs font-bold"><Copy className="h-3.5 w-3.5" /> Copy {PLATFORM_LABEL[g.p]}</button>
        </div>
        <div className="divide-y divide-border">{g.items.map((x, i) => (
          <div key={x.c.id} className="flex items-start justify-between gap-3 p-4">
            <div className="min-w-0 text-sm">
              <p className="font-bold">{i + 1}. {x.c.title} <span className="font-mono text-xs text-primary">{taskCode(x.c.id)}</span></p>
              <p className="text-xs text-muted-foreground">{area(x.c)} · {x.open.map(([a, v]) => `${ACTION_LABEL[a as BoostAction]} ${naira(v!.pay)} (${(v!.target) - (used.get(`${x.c.id}:${a}`) || 0)} left)`).join(" · ")}</p>
              <a href={x.c.post_url} target="_blank" rel="noreferrer" className="mt-1 block truncate text-xs text-primary">{x.c.post_url}</a>
            </div>
            <button onClick={() => copy(block(x, i + 1), "Post")} aria-label="Copy this post" className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border"><Copy className="h-3.5 w-3.5" /></button>
          </div>))}</div>
      </section>))}
    </div>

    <details className="mt-5 rounded-[22px] border border-border bg-card p-4 text-sm"><summary className="cursor-pointer font-bold">Preview the WhatsApp message</summary><pre className="mt-3 whitespace-pre-wrap break-words font-sans text-xs leading-relaxed text-muted-foreground">{allText}</pre></details>
  </div>;
}

function InfluenceReview({ p, reload }: { p: Promoter; reload: () => Promise<void> }) {
  const suggested = tierFromFollowers(p.followers || {});
  const [tier, setTier] = useState<Tier>(suggested);
  const [busy, setBusy] = useState(false);
  const handles: [Platform, string | null | undefined][] = [["instagram", p.instagram], ["tiktok", p.tiktok], ["facebook", p.facebook], ["x", p.x_handle], ["youtube", p.youtube]];
  async function proofs() { try { const { urls } = await boostAdminAction<{ urls: string[] }>("influence-proofs", { promoterId: p.id }); urls.forEach((u) => window.open(u, "_blank", "noopener")); if (!urls.length) toast.error("No screenshots found."); } catch (e) { toast.error(err(e)); } }
  async function decide(approve: boolean) {
    const note = approve ? undefined : (window.prompt("Reason (the promoter sees this):", "We couldn't match the follower count to your registered account.") ?? undefined);
    if (!approve && note === undefined) return;
    setBusy(true);
    try { await boostAdminAction("review-influence", { promoterId: p.id, approve, tier, note }); toast.success(approve ? `Verified as ${TIER_LABEL[tier]}` : "Rejected"); await reload(); }
    catch (e) { toast.error(err(e)); } finally { setBusy(false); }
  }
  return <div className="rounded-2xl border border-amber-300/60 bg-amber-50/50 p-4">
    <p className="font-bold">{p.full_name} <span className="text-xs font-normal text-muted-foreground">· {p.city}, {p.state}</span></p>
    <div className="mt-2 grid gap-1 text-xs">{handles.map(([pl, h]) => { const n = p.followers?.[pl]; if (!n && !h) return null; const url = h ? profileUrl(pl, h) : null; return <p key={pl}><strong>{PLATFORM_LABEL[pl]}:</strong> {n ? `${Number(n).toLocaleString()} followers` : "—"} {h ? <>· @{cleanHandle(h)}{url && <> · <a href={url} target="_blank" rel="noreferrer" className="font-bold text-primary">open profile</a></>}</> : <span className="text-destructive">· no registered account</span>}</p>; })}</div>
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <button onClick={proofs} className="inline-flex h-9 items-center rounded-full border border-border bg-card px-3 text-xs font-bold">View screenshots</button>
      <select value={tier} onChange={(e) => setTier(e.target.value as Tier)} className="h-9 rounded-full border border-border bg-card px-3 text-xs font-bold">{(["standard", "rising", "mega", "star"] as Tier[]).map((t) => <option key={t} value={t}>{TIER_LABEL[t]} — {TIER_RANGE[t]}</option>)}</select>
      <button disabled={busy} onClick={() => decide(true)} className="inline-flex h-9 items-center rounded-full bg-primary px-4 text-xs font-bold text-primary-foreground">Verify</button>
      <button disabled={busy} onClick={() => decide(false)} className="inline-flex h-9 items-center rounded-full border border-border bg-card px-3 text-xs font-bold">Reject</button>
    </div>
    <p className="mt-2 text-[11px] text-muted-foreground">Open each profile: the account must be theirs (same as registered), followers must look real (engagement on recent posts, not bought).</p>
  </div>;
}
