import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  MessageCircle,
  Moon,
  Rocket,
  School,
  ShieldCheck,
  Star,
  Sun,
  TrendingUp,
  User,
  Users,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { extractEdgeError, isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import { DEFAULT_BATCHES, DEFAULT_PLANS } from "@/lib/defaultData";
import { gsap, gsapReveal, shouldRunGsapAnimations, useGSAP, useSmoothScroll } from "@/lib/gsapAnimations";
import { loadRazorpayScript } from "@/lib/razorpay";
import {
  getClassGroupForStudent,
  getClassGroupLabel,
  type AcademyBatch,
  type AcademyPlan,
  type PlanSlug,
  type StudentClass,
} from "@/types/academy";

const EnrollPage: React.FC = () => {
  const pageRef = useRef<HTMLDivElement>(null);
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, profile, signUp, signIn, refreshProfile } = useAuth();

  useSmoothScroll();

  useGSAP(
    () => {
      if (!shouldRunGsapAnimations()) return;
      gsap.to("[data-gsap-progress]", {
        scaleX: 1,
        ease: "none",
        force3D: true,
        scrollTrigger: {
          trigger: pageRef.current,
          start: "top top",
          end: "bottom bottom",
          scrub: true,
        },
      });
      gsapReveal("[data-gsap-checkout-top]", {
        y: 22,
        opacity: 0,
        duration: 0.5,
        stagger: 0.09,
        ease: "power3.out",
      });
      gsap.utils.toArray<HTMLElement>("[data-gsap-checkout-scroll]").forEach((section) => {
        gsapReveal(section, {
          y: 28,
          opacity: 0,
          duration: 0.55,
          ease: "power3.out",
          scrollTrigger: {
            trigger: section,
            start: "top 90%",
            toggleActions: "play none none reverse",
          },
        });
      });
      gsapReveal("[data-gsap-summary]", {
        y: 24,
        opacity: 0,
        duration: 0.55,
        delay: 0.12,
        ease: "power3.out",
      });
    },
    { scope: pageRef },
  );

  const initialPlan: PlanSlug = searchParams.get("plan") === "demo" ? "weekend-demo" : "summer-bundle";
  const initialRef = (searchParams.get("ref") || "").trim().toUpperCase();

  const [selectedPlan, setSelectedPlan] = useState<PlanSlug>(initialPlan);
  const [plans, setPlans] = useState<AcademyPlan[]>(DEFAULT_PLANS);
  const [batches, setBatches] = useState<AcademyBatch[]>(DEFAULT_BATCHES);

  const [studentName, setStudentName] = useState("");
  const [parentName, setParentName] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [studentClass, setStudentClass] = useState<StudentClass>("10th");
  const [selectedBatchId, setSelectedBatchId] = useState<string>("");
  const [referralInput, setReferralInput] = useState(initialRef);
  const [appliedReferral, setAppliedReferral] = useState<string | null>(initialRef || null);

  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setStudentName((prev) => prev || profile.student_name);
      setParentName((prev) => prev || profile.parent_name);
      setWhatsappNumber((prev) => prev || profile.mobile);
      setStudentClass(profile.student_class);
    }
    if (user?.email) {
      setEmail((prev) => prev || user.email || "");
    }
  }, [profile, user]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;

    Promise.all([
      supabase.from("academy_plans").select("*").eq("is_active", true),
      supabase.from("academy_batches").select("*").eq("is_active", true).order("code"),
    ]).then(([plansRes, batchesRes]) => {
      if (plansRes.data && plansRes.data.length > 0) {
        setPlans(plansRes.data as AcademyPlan[]);
      }
      if (batchesRes.data && batchesRes.data.length > 0) {
        setBatches(batchesRes.data as AcademyBatch[]);
      }
    });
  }, []);

  const targetClassGroup = selectedPlan === "weekend-demo" ? "demo" : getClassGroupForStudent(studentClass);

  const visibleBatches = useMemo(() => {
    return batches.filter((b) => b.class_group === targetClassGroup);
  }, [batches, targetClassGroup]);

  useEffect(() => {
    if (visibleBatches.length > 0 && !visibleBatches.some((b) => b.id === selectedBatchId)) {
      const firstOpen = visibleBatches.find((b) => b.enrolled_count < b.max_seats) || visibleBatches[0];
      setSelectedBatchId(firstOpen.id);
    }
  }, [visibleBatches, selectedBatchId]);

  const activePlan = plans.find((p) => p.slug === selectedPlan) || DEFAULT_PLANS[0];
  const activeBatch = visibleBatches.find((b) => b.id === selectedBatchId) || visibleBatches[0];

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);

    if (!isSupabaseConfigured) {
      setErrorMessage("Supabase is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local.");
      return;
    }

    if (!activeBatch) {
      setErrorMessage("No active batch available for this class group.");
      return;
    }

    setSubmitting(true);
    try {
      let currentUser = user;
      if (!currentUser) {
        const { error: signUpErr } = await signUp({
          email,
          password,
          studentName,
          parentName,
          studentClass,
          mobile: whatsappNumber,
        });

        if (signUpErr) {
          const { error: signInErr } = await signIn(email, password);
          if (signInErr) {
            throw new Error(signUpErr.message || signInErr.message);
          }
        }

        const { data: authData } = await supabase.auth.getUser();
        currentUser = authData.user;
        if (!currentUser) {
          throw new Error("Please verify your email or sign in before completing payment.");
        }
        await refreshProfile();
      }

      const sdkLoaded = await loadRazorpayScript();
      if (!sdkLoaded || !window.Razorpay) {
        throw new Error("Razorpay Checkout SDK failed to load. Check your network connection.");
      }

      const { data: orderData, error: orderErr } = await supabase.functions.invoke("create-academy-order", {
        body: {
          plan_slug: selectedPlan,
          batch_id: activeBatch.id,
          student_class: studentClass,
          referred_by_code: appliedReferral,
        },
      });

      if (orderErr || !orderData || orderData.error) {
        throw new Error(await extractEdgeError(orderData, orderErr, "Failed to create Razorpay order"));
      }

      const checkoutKey = orderData.key_id || import.meta.env.VITE_RAZORPAY_KEY_ID;
      if (!checkoutKey) {
        throw new Error("Razorpay Key ID is not configured.");
      }

      const rzp = new window.Razorpay({
        key: checkoutKey,
        amount: orderData.amount || orderData.order?.amount,
        currency: orderData.currency || orderData.order?.currency || "INR",
        name: "Aadhyra Academy",
        description: activePlan.title,
        order_id: orderData.id || orderData.order?.id,
        prefill: {
          name: studentName.trim(),
          email: email.trim(),
          contact: whatsappNumber.trim(),
        },
        theme: { color: "#2563EB" },
        handler: async (resp: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            setStatusMessage("Verifying payment and activating your My Classes Dashboard...");
            const { data: verifyData, error: verifyErr } = await supabase.functions.invoke("verify-academy-payment", {
              body: resp,
            });
            if (verifyErr || !verifyData?.success) {
              throw new Error(await extractEdgeError(verifyData, verifyErr, "Payment signature verification failed"));
            }
            navigate("/dashboard");
          } catch (err) {
            setErrorMessage(err instanceof Error ? err.message : "Verification error");
            setSubmitting(false);
          }
        },
        modal: {
          ondismiss: () => setSubmitting(false),
        },
      });

      rzp.on("payment.failed", (resp: any) => {
        setErrorMessage(resp?.error?.description || "Payment was declined or cancelled.");
        setSubmitting(false);
      });

      rzp.open();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Could not initiate payment.");
      setSubmitting(false);
    }
  };

  return (
    <div ref={pageRef} className="checkout-backdrop min-h-screen flex flex-col">
      <header className="sticky top-0 z-40 glass-nav">
        <div
          data-gsap-progress
          aria-hidden="true"
          className="scroll-progress-bar h-[3px] w-full bg-gradient-to-r from-royal-blue via-indigo-brand to-warm-amber"
        />
        <div className="max-w-7xl mx-auto px-md lg:px-xl h-20 flex items-center justify-between gap-md">
          <div className="flex items-center gap-md">
            <Link
              to="/"
              className="inline-flex items-center gap-xs px-sm py-xs rounded-md text-on-surface-variant hover:text-primary hover:bg-surface-container-low transition-colors"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span className="font-label text-label-md">Back</span>
            </Link>
            <div className="h-6 w-px bg-outline-variant hidden sm:block" aria-hidden="true" />
            <div className="flex items-center gap-sm">
              <div className="w-9 h-9 rounded-md bg-gradient-to-br from-royal-blue to-indigo-brand flex items-center justify-center icon-badge-3d shrink-0">
                <School className="w-4 h-4 text-on-royal-blue" aria-hidden="true" />
              </div>
              <span className="font-title text-title-md text-midnight-navy">Aadhyra Academy</span>
            </div>
          </div>

          <div className="inline-flex items-center gap-xs px-md py-xs rounded-full bg-tertiary-container text-on-tertiary-container shrink-0">
            <ShieldCheck className="w-4 h-4 text-emerald-trust" aria-hidden="true" />
            <span className="font-label text-label-sm">Razorpay Verified Checkout</span>
          </div>
        </div>
      </header>

      <main className="flex-1 py-xl lg:py-2xl">
        <div className="max-w-7xl mx-auto px-md lg:px-xl">
          <div className="mb-xl flex flex-col gap-xs">
            <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-midnight-navy text-balance">
              Complete Your Summer Enrollment
            </h1>
            <p className="font-body text-body-md text-on-surface-variant">
              Select your program, enter student &amp; parent details, and pick an age-matched live batch.
            </p>
          </div>

          <form onSubmit={handleCheckoutSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-xl items-start">
            <div className="lg:col-span-7 flex flex-col gap-lg">
              {/* 1. Program Switcher */}
              <section data-gsap-checkout-top className="bg-surface-container-lowest rounded-xl p-lg border border-outline-variant card-3d-surface flex flex-col gap-md">
                <div className="flex items-center justify-between gap-sm">
                  <h2 className="font-title text-title-lg text-midnight-navy">1. Choose Program</h2>
                  <span className="font-label text-label-sm text-on-surface-variant">Switch anytime</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-sm p-xs rounded-lg bg-surface-container-low border border-outline-variant" role="tablist">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={selectedPlan === "summer-bundle"}
                    onClick={() => setSelectedPlan("summer-bundle")}
                    className={`rounded-md p-md text-left border-2 flex flex-col gap-xs transition-all ${
                      selectedPlan === "summer-bundle"
                        ? "bg-surface-container-lowest border-primary shadow-sm"
                        : "bg-transparent border-transparent hover:bg-surface-container-lowest"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-xs">
                      <span className="font-label text-label-sm px-sm py-xs rounded-full bg-secondary-container text-on-secondary-container">
                        Most Popular
                      </span>
                      {selectedPlan === "summer-bundle" ? (
                        <CheckCircle2 className="w-4 h-4 text-primary" />
                      ) : (
                        <Circle className="w-4 h-4 text-outline opacity-40" />
                      )}
                    </div>
                    <span className="font-title text-title-md text-midnight-navy tabular-nums">45-Day Summer Bundle (₹1,499)</span>
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={selectedPlan === "weekend-demo"}
                    onClick={() => setSelectedPlan("weekend-demo")}
                    className={`rounded-md p-md text-left border-2 flex flex-col gap-xs transition-all ${
                      selectedPlan === "weekend-demo"
                        ? "bg-surface-container-lowest border-primary shadow-sm"
                        : "bg-transparent border-transparent hover:bg-surface-container-lowest"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-xs">
                      <span className="font-label text-label-sm px-sm py-xs rounded-full bg-primary-container text-on-primary-container">
                        Try Before Joining
                      </span>
                      {selectedPlan === "weekend-demo" ? (
                        <CheckCircle2 className="w-4 h-4 text-primary" />
                      ) : (
                        <Circle className="w-4 h-4 text-outline opacity-40" />
                      )}
                    </div>
                    <span className="font-title text-title-md text-midnight-navy tabular-nums">Weekend Live Demo Session (₹49)</span>
                  </button>
                </div>
              </section>

              {/* 2. Student & Parent Details */}
              <section data-gsap-checkout-top className="bg-surface-container-lowest rounded-xl p-lg border border-outline-variant card-3d-surface flex flex-col gap-md">
                <h2 className="font-title text-title-lg text-midnight-navy">2. Student &amp; Parent Details</h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-md">
                  <div className="flex flex-col gap-xs">
                    <label htmlFor="studentName" className="font-label text-label-md text-midnight-navy">
                      Student Full Name
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                      <input
                        id="studentName"
                        type="text"
                        required
                        value={studentName}
                        onChange={(e) => setStudentName(e.target.value)}
                        placeholder="e.g. Aarav Sharma"
                        className="w-full pl-10 pr-md py-sm rounded-md border border-outline-variant bg-surface text-on-surface font-body text-body-md focus:border-primary focus:ring-primary"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-xs">
                    <label htmlFor="parentName" className="font-label text-label-md text-midnight-navy">
                      Parent / Guardian Name
                    </label>
                    <div className="relative">
                      <Users className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                      <input
                        id="parentName"
                        type="text"
                        required
                        value={parentName}
                        onChange={(e) => setParentName(e.target.value)}
                        placeholder="e.g. Rajesh Sharma"
                        className="w-full pl-10 pr-md py-sm rounded-md border border-outline-variant bg-surface text-on-surface font-body text-body-md focus:border-primary focus:ring-primary"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-xs">
                    <label htmlFor="whatsappNumber" className="font-label text-label-md text-midnight-navy">
                      WhatsApp Mobile Number
                    </label>
                    <div className="relative">
                      <MessageCircle className="w-4 h-4 text-tertiary absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                      <input
                        id="whatsappNumber"
                        type="tel"
                        required
                        value={whatsappNumber}
                        onChange={(e) => setWhatsappNumber(e.target.value)}
                        placeholder="+91 98765 43210"
                        className="w-full pl-10 pr-md py-sm rounded-md border border-outline-variant bg-surface text-on-surface font-body text-body-md tabular-nums focus:border-primary focus:ring-primary"
                      />
                    </div>
                    <span className="font-body text-body-sm text-on-surface-variant">Used for live class links &amp; parent updates</span>
                  </div>

                  <div className="flex flex-col gap-xs">
                    <label htmlFor="emailAddress" className="font-label text-label-md text-midnight-navy">
                      Email Address
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                      <input
                        id="emailAddress"
                        type="email"
                        required
                        disabled={Boolean(user)}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="parent@example.com"
                        className="w-full pl-10 pr-md py-sm rounded-md border border-outline-variant bg-surface text-on-surface font-body text-body-md disabled:opacity-70 focus:border-primary focus:ring-primary"
                      />
                    </div>
                  </div>
                </div>

                {!user && (
                  <div className="flex flex-col gap-xs">
                    <label htmlFor="dashboardPassword" className="font-label text-label-md text-midnight-navy">
                      Create Dashboard Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                      <input
                        id="dashboardPassword"
                        type={showPassword ? "text" : "password"}
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Minimum 6 characters"
                        className="w-full pl-10 pr-12 py-sm rounded-md border border-outline-variant bg-surface text-on-surface font-body text-body-md focus:border-primary focus:ring-primary"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label="Toggle password visibility"
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-primary"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    <span className="font-body text-body-sm text-on-surface-variant">Used to access your My Classes Dashboard</span>
                  </div>
                )}
              </section>

              {/* 3. Class Selector */}
              <section data-gsap-checkout-scroll className="bg-surface-container-lowest rounded-xl p-lg border border-outline-variant card-3d-surface flex flex-col gap-md">
                <div className="flex flex-wrap items-center justify-between gap-sm">
                  <h2 className="font-title text-title-lg text-midnight-navy">3. Select Student Class</h2>
                  <span className="font-label text-label-sm px-sm py-xs rounded-full bg-primary-container text-on-primary-container">
                    Auto-assigns separate batch
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-md" role="radiogroup" aria-label="Student Class">
                  {[
                    { val: "10th" as const, label: "Class 10th", sub: "Stream & Foundation Track", icon: School },
                    { val: "11th" as const, label: "Class 11th", sub: "Senior Track", icon: TrendingUp },
                    { val: "12th" as const, label: "Class 12th", sub: "College & Career Track", icon: Rocket },
                  ].map((item) => {
                    const Icon = item.icon;
                    const active = studentClass === item.val;
                    return (
                      <button
                        key={item.val}
                        type="button"
                        onClick={() => setStudentClass(item.val)}
                        className={`card-3d-surface rounded-lg p-md bg-surface-container-lowest text-left flex flex-col gap-xs ${
                          active ? "card-3d-active border-2 border-primary" : "border border-outline-variant hover:border-primary"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-title text-title-md text-midnight-navy">{item.label}</span>
                          <Icon className={`w-4 h-4 ${active ? "text-primary" : "text-on-surface-variant"}`} aria-hidden="true" />
                        </div>
                        <span className="font-body text-body-sm text-on-surface-variant">{item.sub}</span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* 4. Live Batch Timing */}
              <section data-gsap-checkout-scroll className="bg-surface-container-lowest rounded-xl p-lg border border-outline-variant card-3d-surface flex flex-col gap-md">
                <div className="flex flex-wrap items-center justify-between gap-sm">
                  <h2 className="font-title text-title-lg text-midnight-navy">4. Pick Live Batch Timing</h2>
                  <span className="font-label text-label-sm px-md py-xs rounded-full bg-primary-container text-on-primary-container">
                    {getClassGroupLabel(targetClassGroup)}
                  </span>
                </div>

                <div key={targetClassGroup} className="animate-in fade-in-0 slide-in-from-bottom-1 duration-200 grid grid-cols-1 sm:grid-cols-2 gap-md" role="radiogroup" aria-label="Batch Timing">
                  {visibleBatches.map((b) => {
                    const seatsLeft = Math.max(0, b.max_seats - b.enrolled_count);
                    const full = seatsLeft === 0;
                    const active = activeBatch?.id === b.id;
                    const Icon = b.slot_period === "morning" ? Sun : Moon;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        disabled={full}
                        onClick={() => setSelectedBatchId(b.id)}
                        className={`card-3d-surface rounded-lg p-md bg-surface-container-lowest text-left flex flex-col gap-sm disabled:opacity-50 ${
                          active ? "card-3d-active border-2 border-primary" : "border border-outline-variant hover:border-primary"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-xs">
                          <span className="font-label text-label-sm px-sm py-xs rounded-full bg-tertiary-container text-on-tertiary-container tabular-nums">
                            {full ? "Batch Full" : `${seatsLeft} / ${b.max_seats} seats open`}
                          </span>
                          <Icon className={`w-4 h-4 ${b.slot_period === "morning" ? "text-warm-amber" : "text-indigo-brand"}`} aria-hidden="true" />
                        </div>
                        <div>
                          <p className="font-title text-title-md text-midnight-navy">{b.name}</p>
                          <p className="font-body text-body-md text-on-surface-variant tabular-nums">{b.timing_label}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* 5. Referral Code */}
              <section data-gsap-checkout-scroll className="bg-surface-container-lowest rounded-xl p-lg border border-outline-variant card-3d-surface flex flex-col gap-sm">
                <div className="flex items-center gap-sm">
                  <Star className="w-5 h-5 text-warm-amber fill-warm-amber" aria-hidden="true" />
                  <h2 className="font-title text-title-md text-midnight-navy">Have a Friend&apos;s Referral Code? (Optional)</h2>
                </div>
                <p className="font-body text-body-sm text-on-surface-variant">Helps your friend earn their Exclusive Star Certificate!</p>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-sm pt-xs">
                  <input
                    type="text"
                    value={referralInput}
                    onChange={(e) => setReferralInput(e.target.value.toUpperCase())}
                    placeholder="Enter code (e.g. ACAD-REF-8492A)"
                    className="flex-1 px-md py-sm rounded-md border border-outline-variant bg-surface text-on-surface font-body text-body-md uppercase focus:border-primary focus:ring-primary"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const trimmed = referralInput.trim().toUpperCase();
                      setAppliedReferral(trimmed || null);
                    }}
                    className="px-lg py-sm rounded-md bg-primary-container text-on-primary-container font-label text-label-md hover:bg-primary hover:text-on-primary transition-colors"
                  >
                    Apply
                  </button>
                </div>
                {appliedReferral && (
                  <p className="font-label text-label-sm text-tertiary pt-xs">
                    Referral code {appliedReferral} linked! Your friend is one step closer to their Star Certificate.
                  </p>
                )}
              </section>
            </div>

            {/* RIGHT COLUMN: Sticky Summary */}
            <aside data-gsap-summary className="lg:col-span-5 lg:sticky lg:top-28">
              <div className="glass-summary-3d rounded-xl p-lg lg:p-xl flex flex-col gap-lg">
                <div key={activePlan.slug} className="animate-in fade-in-0 slide-in-from-bottom-1 duration-200 flex flex-col gap-xs pb-md border-b border-outline-variant">
                  <div className="flex items-center justify-between gap-sm">
                    <span className="font-label text-label-sm px-sm py-xs rounded-full bg-primary-container text-on-primary-container">
                      Order Summary
                    </span>
                    <span className="font-label text-label-sm text-on-surface-variant tabular-nums">{activePlan.duration_label}</span>
                  </div>
                  <h2 className="font-headline text-headline-md text-midnight-navy pt-xs">{activePlan.title}</h2>
                  <p className="font-body text-body-sm text-on-surface-variant">{activePlan.subtitle}</p>
                </div>

                <div className="flex flex-col gap-sm bg-surface-container-low rounded-lg p-md border border-outline-variant">
                  <div className="flex items-center justify-between gap-md">
                    <span className="font-body text-body-sm text-on-surface-variant">Class Group</span>
                    <span className="font-label text-label-md text-midnight-navy text-right">
                      Class {studentClass} ({getClassGroupLabel(targetClassGroup)})
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-md">
                    <span className="font-body text-body-sm text-on-surface-variant">Batch Timing</span>
                    <span className="font-label text-label-md text-midnight-navy text-right tabular-nums">
                      {activeBatch?.timing_label || "Select batch"}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-sm">
                  <div className="flex items-center justify-between gap-md">
                    <span className="font-body text-body-md text-on-surface-variant">Course Fee</span>
                    <span className="font-label text-label-lg text-midnight-navy tabular-nums">₹{activePlan.price_inr.toLocaleString("en-IN")}</span>
                  </div>
                  <div className="flex items-center justify-between gap-md">
                    <span className="font-body text-body-md text-on-surface-variant">Tax / Convenience</span>
                    <span className="font-label text-label-md text-tertiary">Included</span>
                  </div>
                  <div className="pt-md border-t border-outline-variant flex items-center justify-between gap-md">
                    <span className="font-title text-title-md text-midnight-navy">Total Payable</span>
                    <span className="font-headline text-headline-md text-midnight-navy tabular-nums">
                      ₹{activePlan.price_inr.toLocaleString("en-IN")}
                    </span>
                  </div>
                </div>

                {errorMessage && (
                  <div className="rounded-lg bg-secondary-container text-on-secondary-container p-md font-body text-body-sm">
                    {errorMessage}
                  </div>
                )}

                {statusMessage && (
                  <div className="rounded-lg bg-tertiary-container text-on-tertiary-container p-md flex items-center gap-sm font-body text-body-sm">
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    <span>{statusMessage}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="cta-amber-3d cta-shimmer w-full inline-flex items-center justify-center gap-sm px-lg py-md rounded-md text-on-warm-amber font-label text-label-md disabled:opacity-60"
                >
                  {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" aria-hidden="true" />}
                  <span className="tabular-nums">Pay ₹{activePlan.price_inr.toLocaleString("en-IN")} Securely via Razorpay</span>
                </button>

                <div className="pt-sm border-t border-outline-variant text-center">
                  <span className="font-body text-body-sm text-on-surface-variant">
                    Secured by Razorpay • Instant Dashboard Access • Recordings Included
                  </span>
                </div>
              </div>
            </aside>
          </form>
        </div>
      </main>
    </div>
  );
};

export default EnrollPage;
