import { z } from "npm:zod@3.25.76";
import { corsHeaders, json, service } from "../_shared/card.ts";
import { areaCapacity } from "../_shared/boost.ts";

// Read-only campaign progress for clients (shared as /boost/report/:id).
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const { action, ...body } = await req.json();
    if (action === "capacity") {
      const scope = ["general", "state", "city"].includes(body.scope) ? body.scope : "general";
      const cap = await areaCapacity(service(), scope, typeof body.state === "string" ? body.state.slice(0, 40) : null, typeof body.city === "string" ? body.city.slice(0, 60) : null);
      return json(cap);
    }
    if (action !== "report") return json({ error: "Unknown action" }, 400);
    const id = z.string().uuid().safeParse(body.id);
    if (!id.success) return json({ error: "Campaign not found." }, 404);
    const db = service();
    const { data: c } = await db.from("boost_campaigns")
      .select("id,client_name,title,platform,post_url,scope,target_state,target_city,actions,client_total,payment_status,status,created_at,ends_at")
      .eq("id", id.data).maybeSingle();
    if (!c) return json({ error: "Campaign not found." }, 404);
    const { data: subs, error } = await db.from("boost_submissions").select("action,status").eq("campaign_id", c.id).in("status", ["pending", "approved"]);
    if (error) throw error;
    const progress: Record<string, { target: number; approved: number; pending: number }> = {};
    for (const [a, v] of Object.entries(c.actions as Record<string, { target: number }>)) progress[a] = { target: v.target, approved: 0, pending: 0 };
    for (const s of subs || []) if (progress[s.action]) progress[s.action][s.status as "approved" | "pending"] += 1;
    // Never expose promoter payouts or identities to clients.
    const { actions: _a, ...campaign } = c;
    return json({ campaign, progress });
  } catch (error) {
    console.error("boost-public", error instanceof Error ? error.message : "unknown");
    return json({ error: "Could not load this report." }, 400);
  }
});
