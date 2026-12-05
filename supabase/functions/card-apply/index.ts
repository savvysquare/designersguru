import { z } from "npm:zod@3.25.76";
import bcrypt from "npm:bcryptjs@2.4.3";
import { corsHeaders, json, normalisePhone, service } from "../_shared/card.ts";

const ApplicationSchema = z.object({
  businessName: z.string().trim().min(2).max(120),
  contactName: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(7).max(30).regex(/^[+\d\s()-]+$/),
  email: z.string().trim().email().max(255),
  pin: z.string().regex(/^\d{4,6}$/),
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const parsed = ApplicationSchema.safeParse(await req.json());
    if (!parsed.success) return json({ error: "Check your details. Your PIN must contain 4–6 digits." }, 400);
    const input = parsed.data;
    const pinHash = await bcrypt.hash(input.pin, 12);
    const { error } = await service().from("card_members").insert({
      business_name: input.businessName,
      contact_name: input.contactName,
      phone: normalisePhone(input.phone),
      email: input.email.toLowerCase(),
      pin_hash: pinHash,
    });
    if (error) throw error;
    return json({ success: true, message: "Application received. We’ll review it and share your card code." }, 201);
  } catch (error) {
    console.error("card-apply", error instanceof Error ? error.message : "unknown");
    return json({ error: "We couldn’t submit your application. Please try again or contact us on WhatsApp." }, 500);
  }
});
