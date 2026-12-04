import { corsHeaders, json } from "../_shared/card.ts";

// FUTURE PAYSTACK INTEGRATION:
// 1. Issue a dedicated Paystack virtual account to each active card member.
// 2. Store its account/reference mapping on card_members (additive migration).
// 3. Verify Paystack's x-paystack-signature against the raw request body.
// 4. Match a successful charge exactly once and call card_approve_topup in a transaction.
// Manual bank-transfer review is intentionally the only active top-up flow for now.
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  return json({ error: "Automatic Paystack funding is not configured. Use manual bank transfer approval." }, 503);
});
