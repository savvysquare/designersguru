import { z } from "npm:zod@3.25.76";
import { corsHeaders, json, randomCardCode, requireAdmin } from "../_shared/card.ts";

const IdSchema = z.string().uuid();
const AdjustmentSchema = z.object({ memberId: IdSchema, amountKobo: z.number().int().min(-100000000000).max(100000000000).refine((value) => value !== 0), note: z.string().trim().min(3).max(500) });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const { db, user } = await requireAdmin(req);
    const { action, ...body } = await req.json();
    if (action === "approve-application") {
      const id = IdSchema.parse(body.memberId);
      for (let attempt = 0; attempt < 5; attempt++) {
        const cardCode = randomCardCode();
        const { data, error } = await db.from("card_members").update({ card_code: cardCode, status: "active" }).eq("id", id).eq("status", "pending").select("id,card_code,business_name,tier").maybeSingle();
        if (!error && data) return json({ member: data });
        if (error && error.code !== "23505") throw error;
      }
      throw new Error("Could not generate a unique card code. Try again.");
    }
    if (action === "reject-application") {
      const id = IdSchema.parse(body.memberId);
      const { error } = await db.from("card_members").update({ status: "rejected" }).eq("id", id).eq("status", "pending");
      if (error) throw error;
      return json({ success: true });
    }
    if (action === "approve-topup") {
      const { data, error } = await db.rpc("card_approve_topup", { p_request_id: IdSchema.parse(body.requestId), p_admin_id: user.id });
      if (error) return json({ error: error.message }, 400);
      return json(data);
    }
    if (action === "reject-topup") {
      const { error } = await db.from("topup_requests").update({ status: "rejected", reviewed_at: new Date().toISOString(), reviewed_by: user.id }).eq("id", IdSchema.parse(body.requestId)).eq("status", "pending");
      if (error) throw error;
      return json({ success: true });
    }
    if (action === "adjust-member") {
      const input = AdjustmentSchema.parse(body);
      const { data, error } = await db.rpc("card_adjust_member", { p_member_id: input.memberId, p_amount: input.amountKobo, p_note: input.note, p_admin_id: user.id });
      if (error) return json({ error: error.message }, 400);
      return json({ balance: data });
    }
    if (action === "proof-url") {
      const { data: request } = await db.from("topup_requests").select("proof_url").eq("id", IdSchema.parse(body.requestId)).single();
      if (!request?.proof_url) return json({ error: "No proof was uploaded." }, 404);
      const { data, error } = await db.storage.from("card-proofs").createSignedUrl(request.proof_url, 600);
      if (error) throw error;
      return json({ url: data.signedUrl });
    }
    return json({ error: "Unknown action" }, 400);
  } catch (error) {
    console.error("card-admin", error instanceof Error ? error.message : "unknown");
    return json({ error: error instanceof Error ? error.message : "Admin action failed." }, 400);
  }
});
