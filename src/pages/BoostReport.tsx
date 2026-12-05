import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { ExternalLink, Loader2, MapPin } from "lucide-react";
import { CardHeader, StatusPill } from "@/components/card/CardUI";
import { SiteFooter } from "@/components/site/SiteFooter";
import { ACTION_LABEL, PLATFORM_LABEL, boostPublic, naira, type BoostAction, type Platform, type Scope } from "@/lib/boost";

type Report = {
  campaign: { id: string; client_name: string; title: string; platform: Platform; post_url: string; scope: Scope; target_state: string | null; target_city: string | null; client_total: number; payment_status: string; status: string; created_at: string };
  progress: Record<string, { target: number; approved: number; pending: number }>;
};

export default function BoostReport() {
  const { id = "" } = useParams();
  const [data, setData] = useState<Report | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    const load = () => boostPublic<Report>("report", { id }).then(setData).catch((e) => setError(e.message));
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [id]);

  return (
    <div className="min-h-screen bg-background">
      <CardHeader home="/boost" eyebrow="Campaign report" />
      <main className="mx-auto max-w-2xl px-5 py-8">
        {error && <p className="rounded-2xl bg-destructive/10 p-4 text-sm text-destructive">{error}</p>}
        {!data && !error && <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>}
        {data && (() => {
          const c = data.campaign;
          const rows = Object.entries(data.progress);
          const done = rows.reduce((s, [, v]) => s + v.approved, 0);
          const total = rows.reduce((s, [, v]) => s + v.target, 0);
          return <>
            <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-primary">{c.client_name} · {PLATFORM_LABEL[c.platform]}</p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight">{c.title}</h1>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-muted-foreground"><StatusPill value={c.status} /><span className="flex items-center gap-1"><MapPin className="h-4 w-4" />{c.scope === "general" ? "All of Nigeria" : c.scope === "state" ? c.target_state : `${c.target_city}, ${c.target_state}`}</span><a href={c.post_url} target="_blank" rel="noreferrer" className="flex items-center gap-1 font-bold text-primary">View post <ExternalLink className="h-3.5 w-3.5" /></a></div>
            <div className="mt-6 rounded-[24px] bg-foreground p-6 text-background"><p className="text-sm text-background/70">Verified engagements delivered</p><p className="mt-1 font-mono text-5xl font-semibold">{done.toLocaleString()}<span className="text-2xl text-background/50"> / {total.toLocaleString()}</span></p><div className="mt-4 h-2 overflow-hidden rounded-full bg-background/15"><div className="h-full rounded-full bg-primary" style={{ width: `${total ? Math.min(100, (done / total) * 100) : 0}%` }} /></div></div>
            <div className="mt-4 space-y-3">{rows.map(([a, v]) => (
              <div key={a} className="rounded-2xl border border-border bg-card p-4">
                <div className="flex justify-between text-sm"><span className="font-bold">{ACTION_LABEL[a as BoostAction]}s</span><span className="font-mono">{v.approved} / {v.target}{v.pending ? <span className="text-muted-foreground"> (+{v.pending} being checked)</span> : null}</span></div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-secondary"><div className="h-full rounded-full bg-primary" style={{ width: `${v.target ? Math.min(100, (v.approved / v.target) * 100) : 0}%` }} /></div>
              </div>))}</div>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <a href="/boost" className="rounded-2xl bg-foreground p-4 text-background"><p className="text-sm font-extrabold">Boost your next post</p><p className="mt-1 text-xs text-background/70">Regular clients are launched first.</p></a>
              <a href="/card" className="rounded-2xl border border-border bg-card p-4"><p className="text-sm font-extrabold">Pay faster with a Guru Card</p><p className="mt-1 text-xs text-muted-foreground">Fund once, boost and buy design at member prices.</p></a>
            </div>
            <p className="mt-6 text-center text-xs text-muted-foreground">Campaign value {naira(c.client_total)} · Payment {c.payment_status === "unpaid" ? "pending" : "received"} · Updates every 30 seconds</p>
          </>;
        })()}
      </main>
      <SiteFooter />
    </div>
  );
}
