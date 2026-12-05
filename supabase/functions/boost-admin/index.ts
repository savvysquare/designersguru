import { z } from "npm:zod@3.25.76";
import { corsHeaders, json, requireAdmin } from "../_shared/card.ts";
import { maybeWelcomeBonus } from "../_shared/boost.ts";

const Id = z.string().uuid();

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const { db, user } = await requireAdmin(req);
    const { action, ...body } = await req.json();

    if (action === "review") {
      const ids = z.array(Id).min(1).max(200).parse(body.ids);
      const approve = z.boolean().parse(body.approve);
      const note = z.string().trim().max(300).optional().parse(body.note);
      const results: { id: string; ok: boolean; error?: string }[] = [];
      for (const id of ids) {
        const { error } = await db.rpc("boost_review_submission", { p_id: id, p_approve: approve, p_admin_id: user.id, p_note: note || null });
        results.push({ id, ok: !error, error: error?.message });
      }
      if (approve) {
        const { data: subs } = await db.from("boost_submissions").select("promoter_id").in("id", results.filter((r) => r.ok).map((r) => r.id));
        for (const pid of new Set((subs || []).map((s) => s.promoter_id))) await maybeWelcomeBonus(db, pid);
      }
      return json({ results, done: results.filter((r) => r.ok).length });
    }

    if (action === "process-withdrawal") {
      const { data, error } = await db.rpc("boost_process_withdrawal", {
        p_id: Id.parse(body.id), p_paid: z.boolean().parse(body.paid), p_admin_id: user.id,
        p_reference: z.string().trim().max(120).optional().parse(body.reference) || null,
      });
      if (error) return json({ error: error.message }, 400);
      return json({ status: data });
    }

    if (action === "review-influence") {
      const promoterId = Id.parse(body.promoterId);
      const approve = z.boolean().parse(body.approve);
      const tier = z.enum(["standard", "rising", "mega", "star"]).optional().parse(body.tier);
      const note = z.string().trim().max(300).optional().parse(body.note);
      const { error } = await db.from("boost_promoters").update(approve
        ? { influence_status: "verified", influence_tier: tier || "standard", influence_note: note || null }
        : { influence_status: "rejected", influence_tier: "standard", influence_note: note || "We couldn't verify your follower count." }).eq("id", promoterId);
      if (error) throw error;
      return json({ success: true });
    }
    if (action === "influence-proofs") {
      const { data: p } = await db.from("boost_promoters").select("influence_proofs").eq("id", Id.parse(body.promoterId)).single();
      const urls: string[] = [];
      for (const path of (p?.influence_proofs as string[] | null) || []) { const { data } = await db.storage.from("boost-proofs").createSignedUrl(path, 600); if (data?.signedUrl) urls.push(data.signedUrl); }
      return json({ urls });
    }
    if (action === "proof-url") {
      const { data: sub } = await db.from("boost_submissions").select("proof_path").eq("id", Id.parse(body.id)).single();
      if (!sub?.proof_path) return json({ error: "No screenshot uploaded." }, 404);
      const { data, error } = await db.storage.from("boost-proofs").createSignedUrl(sub.proof_path, 600);
      if (error) throw error;
      return json({ url: data.signedUrl });
    }

    // Pay for a campaign from the client's Guru Card balance.
    if (action === "charge-card") {
      const { data: c, error } = await db.from("boost_campaigns").select("id,title,client_member_id,client_total,payment_status").eq("id", Id.parse(body.campaignId)).single();
      if (error) throw error;
      if (!c.client_member_id) return json({ error: "Link this campaign to a Guru Card member first." }, 400);
      if (c.payment_status !== "unpaid") return json({ error: "This campaign is already paid." }, 400);
      const { data: balance, error: chargeError } = await db.rpc("card_adjust_member", {
        p_member_id: c.client_member_id, p_amount: -Number(c.client_total), p_note: `Guru Boost campaign: ${c.title}`, p_admin_id: user.id,
      });
      if (chargeError) return json({ error: chargeError.message.includes("negative") ? "The client's Guru Card balance is too low." : chargeError.message }, 400);
      await db.from("boost_campaigns").update({ payment_status: "card" }).eq("id", c.id);
      return json({ balance });
    }

    return json({ error: "Unknown action" }, 400);
  } catch (error) {
    console.error("boost-admin", error instanceof Error ? error.message : "unknown");
    return json({ error: error instanceof Error ? error.message : "Admin action failed." }, 400);
  }
});
