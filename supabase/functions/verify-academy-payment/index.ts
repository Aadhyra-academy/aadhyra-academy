import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { corsHeaders, jsonResponse } from "../_shared/cors.ts";
import { requireAuthenticatedUser, verifyHmacSha256Hex } from "../_shared/supabase.ts";
import { activateAcademyOrder } from "../_shared/activation.ts";

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const auth = await requireAuthenticatedUser(req);
    if (auth.error || !auth.user || !auth.serviceClient) {
      return jsonResponse({ success: false, error: auth.error }, auth.status);
    }

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = await req.json();
    const keySecret = Deno.env.get("RAZORPAY_KEY_SECRET")?.trim();

    if (!keySecret) {
      return jsonResponse({ success: false, error: "Razorpay secret not configured" }, 503);
    }
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return jsonResponse({ success: false, error: "Missing required Razorpay verification fields" }, 400);
    }

    const validSig = await verifyHmacSha256Hex(
      keySecret,
      `${razorpay_order_id}|${razorpay_payment_id}`,
      razorpay_signature,
    );

    if (!validSig) {
      return jsonResponse({ success: false, error: "Invalid Razorpay payment signature" }, 400);
    }

    const { data: orderRow } = await auth.serviceClient
      .from("academy_payments")
      .select("user_id")
      .eq("razorpay_order_id", razorpay_order_id)
      .maybeSingle();

    if (!orderRow) {
      return jsonResponse({ success: false, error: "Matching order record not found" }, 404);
    }

    if (orderRow.user_id !== auth.user.id) {
      return jsonResponse({ success: false, error: "Order ownership mismatch" }, 403);
    }

    const result = await activateAcademyOrder(auth.serviceClient, {
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      razorpaySignature: razorpay_signature,
    });

    return jsonResponse({
      success: true,
      alreadyActivated: result.alreadyActivated,
      message: "Payment verified and Aadhyra Academy enrollment activated.",
    }, 200);
  } catch (err) {
    return jsonResponse({
      success: false,
      error: err instanceof Error ? err.message : "Payment verification failed",
    }, 400);
  }
});
