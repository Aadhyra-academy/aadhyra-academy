import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { corsHeaders } from "../_shared/cors.ts";
import { createServiceClient, verifyHmacSha256Hex } from "../_shared/supabase.ts";
import { activateAcademyOrder } from "../_shared/activation.ts";

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  try {
    const webhookSecret = Deno.env.get("RAZORPAY_WEBHOOK_SECRET")?.trim();
    if (!webhookSecret) {
      return new Response(JSON.stringify({ error: "RAZORPAY_WEBHOOK_SECRET not configured" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 503,
      });
    }

    const rawBody = await req.text();
    const signature = req.headers.get("x-razorpay-signature") || "";
    const valid = await verifyHmacSha256Hex(webhookSecret, rawBody, signature);
    if (!valid) {
      return new Response(JSON.stringify({ error: "Invalid webhook signature" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 401,
      });
    }

    const payload = JSON.parse(rawBody);
    const event = payload?.event as string | undefined;
    const paymentEntity = payload?.payload?.payment?.entity;
    const orderEntity = payload?.payload?.order?.entity;
    const orderId: string | undefined = paymentEntity?.order_id || orderEntity?.id;
    const paymentId: string | undefined = paymentEntity?.id;

    const admin = createServiceClient();

    if ((event === "payment.captured" || event === "order.paid") && orderId && paymentId) {
      await activateAcademyOrder(admin, {
        razorpayOrderId: orderId,
        razorpayPaymentId: paymentId,
      });
    } else if (event === "payment.failed" && orderId) {
      await admin
        .from("academy_payments")
        .update({ status: "failed" })
        .eq("razorpay_order_id", orderId)
        .neq("status", "paid");
    }

    return new Response(JSON.stringify({ received: true, event }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Webhook processing error" }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 400 },
    );
  }
});
