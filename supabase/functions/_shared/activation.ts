import { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

function makeStarCertCode(): string {
  const rand = crypto.randomUUID().replace(/-/g, "").slice(0, 6).toUpperCase();
  return `ACAD-STAR-${new Date().getFullYear()}-${rand}`;
}

export async function activateAcademyOrder(
  admin: SupabaseClient,
  params: {
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature?: string | null;
  },
) {
  const { data: payment, error: payErr } = await admin
    .from("academy_payments")
    .select("*")
    .eq("razorpay_order_id", params.razorpayOrderId)
    .maybeSingle();

  if (payErr || !payment) {
    throw new Error("Matching payment order not found");
  }

  if (payment.status === "paid") {
    return { alreadyActivated: true, payment };
  }

  const nowIso = new Date().toISOString();

  const { error: payUpdErr } = await admin
    .from("academy_payments")
    .update({
      status: "paid",
      razorpay_payment_id: params.razorpayPaymentId,
      razorpay_signature: params.razorpaySignature ?? payment.razorpay_signature,
      verified_at: nowIso,
    })
    .eq("id", payment.id);

  if (payUpdErr) throw payUpdErr;

  const { data: enrollment, error: enrErr } = await admin
    .from("academy_enrollments")
    .update({ status: "active", activated_at: nowIso })
    .eq("id", payment.enrollment_id)
    .select("*")
    .single();

  if (enrErr || !enrollment) throw enrErr || new Error("Enrollment update failed");

  // Increment batch seat counter cleanly
  const { data: batch } = await admin
    .from("academy_batches")
    .select("id, enrolled_count")
    .eq("id", enrollment.batch_id)
    .single();

  if (batch) {
    await admin
      .from("academy_batches")
      .update({ enrolled_count: Number(batch.enrolled_count || 0) + 1 })
      .eq("id", batch.id);
  }

  // Mint Star Certificate for verified referrer on 45-Day Summer Bundle purchases
  if (enrollment.plan_slug === "summer-bundle" && enrollment.referred_by_code) {
    const cleanCode = String(enrollment.referred_by_code).trim().toUpperCase();
    const { data: referrerProfile } = await admin
      .from("profiles")
      .select("user_id")
      .eq("my_referral_code", cleanCode)
      .maybeSingle();

    if (referrerProfile && referrerProfile.user_id !== enrollment.user_id) {
      const { error: refErr } = await admin.from("academy_referrals").insert({
        referrer_user_id: referrerProfile.user_id,
        referred_user_id: enrollment.user_id,
        enrollment_id: enrollment.id,
      });

      if (!refErr) {
        await admin
          .from("academy_certificates")
          .upsert(
            {
              user_id: referrerProfile.user_id,
              cert_type: "star_referral",
              cert_code: makeStarCertCode(),
              status: "active",
            },
            { onConflict: "user_id,cert_type", ignoreDuplicates: true },
          );
      }
    }
  }

  return { alreadyActivated: false, payment, enrollment };
}
