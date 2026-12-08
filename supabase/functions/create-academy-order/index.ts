import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { corsHeaders, jsonResponse } from "../_shared/cors.ts";
import { requireAuthenticatedUser } from "../_shared/supabase.ts";

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const auth = await requireAuthenticatedUser(req);
    if (auth.error || !auth.user || !auth.serviceClient) {
      return jsonResponse({ error: auth.error }, auth.status);
    }

    const body = await req.json();
    const {
      plan_slug,
      batch_id,
      student_class,
      referred_by_code,
    } = body as {
      plan_slug?: "summer-bundle" | "weekend-demo";
      batch_id?: string;
      student_class?: "10th" | "11th" | "12th";
      referred_by_code?: string;
    };

    if (!plan_slug || !["summer-bundle", "weekend-demo"].includes(plan_slug)) {
      return jsonResponse({ error: "Valid plan_slug (summer-bundle or weekend-demo) is required" }, 400);
    }
    if (!batch_id) {
      return jsonResponse({ error: "Please select a batch timing" }, 400);
    }

    const admin = auth.serviceClient;
    const userId = auth.user.id;

    // 1. Authoritative server-side price lookup
    const { data: plan, error: planErr } = await admin
      .from("academy_plans")
      .select("slug, title, price_inr, is_active")
      .eq("slug", plan_slug)
      .eq("is_active", true)
      .maybeSingle();

    if (planErr || !plan) {
      return jsonResponse({ error: "Selected program is currently unavailable" }, 404);
    }

    // 2. Verify batch exists, is active, has seats, and matches student class separation
    const { data: batch, error: batchErr } = await admin
      .from("academy_batches")
      .select("id, name, class_group, max_seats, enrolled_count, is_active")
      .eq("id", batch_id)
      .eq("is_active", true)
      .maybeSingle();

    if (batchErr || !batch) {
      return jsonResponse({ error: "Selected batch was not found or is inactive" }, 404);
    }

    if (batch.enrolled_count >= batch.max_seats) {
      return jsonResponse({ error: `${batch.name} is full. Please choose another timing.` }, 409);
    }

    if (plan_slug === "summer-bundle") {
      const expectedGroup = student_class === "10th" ? "10th" : "11th_12th";
      if (batch.class_group !== expectedGroup) {
        return jsonResponse({
          error: `Class ${student_class || "selected"} students must enroll in a ${expectedGroup === "10th" ? "Class 10th" : "Class 11th–12th"} batch.`,
        }, 400);
      }
    }

    // 3. Duplicate active enrollment guard
    const { data: existingEnrollment } = await admin
      .from("academy_enrollments")
      .select("id, status")
      .eq("user_id", userId)
      .eq("plan_slug", plan_slug)
      .maybeSingle();

    if (existingEnrollment?.status === "active") {
      return jsonResponse({ error: "You already have an active enrollment for this program." }, 409);
    }

    // 4. Optional referral check (block self-referral cleanly)
    let cleanReferralCode: string | null = null;
    if (referred_by_code && referred_by_code.trim()) {
      cleanReferralCode = referred_by_code.trim().toUpperCase();
      const { data: myProfile } = await admin
        .from("profiles")
        .select("my_referral_code")
        .eq("user_id", userId)
        .maybeSingle();

      if (myProfile?.my_referral_code === cleanReferralCode) {
        return jsonResponse({ error: "You cannot apply your own referral code." }, 400);
      }
    }

    // 5. Upsert pending enrollment
    let enrollmentId: string;
    if (existingEnrollment) {
      const { data: updatedEnroll, error: updErr } = await admin
        .from("academy_enrollments")
        .update({ batch_id, referred_by_code: cleanReferralCode, status: "pending" })
        .eq("id", existingEnrollment.id)
        .select("id")
        .single();
      if (updErr || !updatedEnroll) throw updErr || new Error("Could not update enrollment");
      enrollmentId = updatedEnroll.id;
    } else {
      const { data: createdEnroll, error: insErr } = await admin
        .from("academy_enrollments")
        .insert({
          user_id: userId,
          plan_slug,
          batch_id,
          referred_by_code: cleanReferralCode,
          status: "pending",
        })
        .select("id")
        .single();
      if (insErr || !createdEnroll) throw insErr || new Error("Could not create enrollment");
      enrollmentId = createdEnroll.id;
    }

    const keyId = Deno.env.get("RAZORPAY_KEY_ID")?.trim();
    const keySecret = Deno.env.get("RAZORPAY_KEY_SECRET")?.trim();
    if (!keyId || !keySecret) {
      return jsonResponse({ error: "Razorpay credentials not configured on server" }, 503);
    }

    const amountInPaise = Math.round(plan.price_inr * 100);
    const receipt = `ACAD_${plan_slug === "weekend-demo" ? "DEMO" : "BUND"}_${Date.now()}`.slice(0, 40);

    const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${btoa(`${keyId}:${keySecret}`)}`,
      },
      body: JSON.stringify({
        amount: amountInPaise,
        currency: "INR",
        receipt,
        notes: {
          project: "aadhyra_academy",
          plan_slug,
          batch_id,
          user_id: userId,
          enrollment_id: enrollmentId,
        },
      }),
    });

    const rawBody = await rzpRes.text();
    let order: Record<string, unknown> | null = null;
    try {
      order = rawBody ? JSON.parse(rawBody) : null;
    } catch {
      order = null;
    }

    if (!rzpRes.ok || !order?.id) {
      const errDesc = (order as any)?.error?.description || rawBody || "Failed to create Razorpay order";
      return jsonResponse({ error: `Razorpay order error: ${errDesc}` }, 500);
    }

    const { error: payInsertErr } = await admin.from("academy_payments").insert({
      user_id: userId,
      enrollment_id: enrollmentId,
      plan_slug,
      amount_inr: plan.price_inr,
      currency: "INR",
      razorpay_order_id: String(order.id),
      status: "created",
    });

    if (payInsertErr) {
      return jsonResponse({ error: `Failed to record payment order: ${payInsertErr.message}` }, 500);
    }

    return jsonResponse({ ...order, order, key_id: keyId }, 200);
  } catch (err) {
    return jsonResponse({ error: err instanceof Error ? err.message : "Order creation error" }, 400);
  }
});
