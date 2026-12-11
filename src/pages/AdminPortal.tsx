import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Award,
  CheckCircle2,
  Download,
  Eye,
  LogOut,
  PlayCircle,
  Radio,
  School,
  Search,
  Star,
  Users,
  Video,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import { DEFAULT_BATCHES } from "@/lib/defaultData";
import { gsap, gsapReveal, shouldRunGsapAnimations, useGSAP, useSmoothScroll } from "@/lib/gsapAnimations";
import type { AcademyBatch, SessionPhase } from "@/types/academy";

interface EnrollmentAdminRow {
  id: string;
  userId: string;
  studentName: string;
  parentName: string;
  phone: string;
  studentClass: "10th" | "11th" | "12th";
  planSlug: "summer-bundle" | "weekend-demo";
  batchName: string;
  paymentId: string;
  referredBy: string | null;
  status: string;
  referralsEarned: number;
  starCertCode: string | null;
  starCertStatus: "active" | "revoked" | null;
}

const SAMPLE_ENROLLMENT_ROWS: EnrollmentAdminRow[] = [
  {
    id: "enr-1",
    userId: "u-1",
    studentName: "Aarav Sharma",
    parentName: "Rajesh Sharma",
    phone: "+91 98765 43210",
    studentClass: "10th",
    planSlug: "summer-bundle",
    batchName: "Class 10th • Evening Batch B",
    paymentId: "pay_sample_88412",
    referredBy: null,
    status: "active",
    referralsEarned: 1,
    starCertCode: "ACAD-STAR-2026-A91B2C",
    starCertStatus: "active",
  },
  {
    id: "enr-2",
    userId: "u-2",
    studentName: "Diya Nair",
    parentName: "Suresh Nair",
    phone: "+91 98111 22334",
    studentClass: "12th",
    planSlug: "summer-bundle",
    batchName: "Class 11th–12th • Evening Batch B",
    paymentId: "pay_sample_99104",
    referredBy: "ACAD-REF-8492A",
    status: "active",
    referralsEarned: 0,
    starCertCode: null,
    starCertStatus: null,
  },
  {
    id: "enr-3",
    userId: "u-3",
    studentName: "Kabir Verma",
    parentName: "Neha Verma",
    phone: "+91 99220 55441",
    studentClass: "11th",
    planSlug: "weekend-demo",
    batchName: "Weekend Live Demo • Saturday 5:00 PM",
    paymentId: "pay_sample_77319",
    referredBy: null,
    status: "active",
    referralsEarned: 0,
    starCertCode: null,
    starCertStatus: null,
  },
];

const AdminPortal: React.FC = () => {
  const pageRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { user, primaryRole, loading, signOut } = useAuth();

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
      gsapReveal("[data-gsap-kpi]", {
        y: 20,
        opacity: 0,
        duration: 0.5,
        stagger: 0.08,
        ease: "power3.out",
      });
      gsapReveal("[data-gsap-admin-batch]", {
        y: 24,
        opacity: 0,
        duration: 0.5,
        stagger: 0.08,
        ease: "power3.out",
        scrollTrigger: {
          trigger: "[data-gsap-admin-batches]",
          start: "top 90%",
          toggleActions: "play none none reverse",
        },
      });
    },
    { scope: pageRef },
  );

  const [activeTab, setActiveTab] = useState<"batches" | "enrollments" | "certificates">("batches");
  const [batches, setBatches] = useState<AcademyBatch[]>(DEFAULT_BATCHES.slice(0, 4));
  const [meetingLinks, setMeetingLinks] = useState<Record<string, string>>({});
  const [rows, setRows] = useState<EnrollmentAdminRow[]>(SAMPLE_ENROLLMENT_ROWS);

  // Daily session updater form state
  const [updaterBatchId, setUpdaterBatchId] = useState<string>("");
  const [updaterDay, setUpdaterDay] = useState<number>(14);
  const [updaterPhase, setUpdaterPhase] = useState<SessionPhase>("soft-skills");
  const [updaterTopic, setUpdaterTopic] = useState("Mastering Confident Body Language");
  const [updaterRecording, setUpdaterRecording] = useState("");
  const [updaterNotes, setUpdaterNotes] = useState("");

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [filterType, setFilterType] = useState<"all" | "10th" | "11th_12th" | "demo" | "bundle">("all");
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(null), 3200);
  }, []);

  useEffect(() => {
    if (!loading && isSupabaseConfigured) {
      if (!user) {
        navigate("/login", { replace: true });
      } else if (primaryRole !== "admin" && primaryRole !== "trainer") {
        navigate("/dashboard", { replace: true });
      }
    }
  }, [loading, user, primaryRole, navigate]);

  useEffect(() => {
    if (!isSupabaseConfigured || !user) return;
    if (primaryRole !== "admin" && primaryRole !== "trainer") return;

    const loadAdminData = async () => {
      const [{ data: batchData }, { data: linkData }, { data: enrollData }, { data: profileData }, { data: paymentData }, { data: refData }, { data: certData }] =
        await Promise.all([
          supabase.from("academy_batches").select("*").order("code"),
          supabase.from("academy_batch_links").select("*"),
          supabase.from("academy_enrollments").select("*").eq("status", "active").order("activated_at", { ascending: false }),
          supabase.from("profiles").select("*"),
          supabase.from("academy_payments").select("*").eq("status", "paid"),
          supabase.from("academy_referrals").select("referrer_user_id"),
          supabase.from("academy_certificates").select("*"),
        ]);

      if (batchData && batchData.length > 0) {
        setBatches(batchData as AcademyBatch[]);
        setUpdaterBatchId((batchData[0] as AcademyBatch).id);
      }

      const linkMap: Record<string, string> = {};
      ((linkData as { batch_id: string; meeting_url: string }[] | null) ?? []).forEach((l) => {
        linkMap[l.batch_id] = l.meeting_url;
      });
      setMeetingLinks(linkMap);

      if (enrollData) {
        const profMap = new Map<string, any>(((profileData as any[]) ?? []).map((p) => [p.user_id, p]));
        const batchMap = new Map<string, AcademyBatch>(((batchData as AcademyBatch[]) ?? []).map((b) => [b.id, b]));
        const payMap = new Map<string, string>(
          ((paymentData as any[]) ?? []).map((p) => [p.enrollment_id, p.razorpay_payment_id || p.razorpay_order_id]),
        );

        const refCounts = new Map<string, number>();
        ((refData as { referrer_user_id: string }[]) ?? []).forEach((r) => {
          refCounts.set(r.referrer_user_id, (refCounts.get(r.referrer_user_id) || 0) + 1);
        });

        const starCertMap = new Map<string, any>();
        ((certData as any[]) ?? [])
          .filter((c) => c.cert_type === "star_referral")
          .forEach((c) => starCertMap.set(c.user_id, c));

        const mapped: EnrollmentAdminRow[] = (enrollData as any[]).map((enr) => {
          const prof = profMap.get(enr.user_id);
          const batch = batchMap.get(enr.batch_id);
          const cert = starCertMap.get(enr.user_id);
          return {
            id: enr.id,
            userId: enr.user_id,
            studentName: prof?.student_name || "Student",
            parentName: prof?.parent_name || "Parent",
            phone: prof?.mobile || "",
            studentClass: (prof?.student_class || "10th") as "10th" | "11th" | "12th",
            planSlug: enr.plan_slug,
            batchName: batch?.name || "Batch",
            paymentId: payMap.get(enr.id) || "—",
            referredBy: enr.referred_by_code || null,
            status: enr.status,
            referralsEarned: refCounts.get(enr.user_id) || 0,
            starCertCode: cert?.cert_code || null,
            starCertStatus: cert?.status || null,
          };
        });
        setRows(mapped);
      }
    };

    loadAdminData();
  }, [user, primaryRole]);

  const handleSaveBatchLink = async (batch: AcademyBatch) => {
    const url = (meetingLinks[batch.id] || "").trim();
    if (isSupabaseConfigured) {
      const { error } = await supabase.from("academy_batch_links").upsert({ batch_id: batch.id, meeting_url: url });
      if (error) {
        showToast(`Failed saving link: ${error.message}`);
        return;
      }
    }
    showToast(`Saved live link for ${batch.name}`);
  };

  const handlePublishSession = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetBatchId = updaterBatchId || batches[0]?.id;
    if (!targetBatchId) return;

    if (isSupabaseConfigured) {
      const { error } = await supabase.from("academy_sessions").upsert(
        {
          batch_id: targetBatchId,
          day_number: updaterDay,
          phase: updaterPhase,
          title: updaterTopic.trim(),
          session_date: new Date().toISOString().slice(0, 10),
          recording_url: updaterRecording.trim() || null,
          notes_url: updaterNotes.trim() || null,
        },
        { onConflict: "batch_id,day_number" },
      );
      if (error) {
        showToast(`Error publishing session: ${error.message}`);
        return;
      }
    }
    showToast(`Published Day ${updaterDay} recording & PDF notes to student dashboards!`);
  };

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rows.filter((r) => {
      if (filterType === "10th" && r.studentClass !== "10th") return false;
      if (filterType === "11th_12th" && r.studentClass === "10th") return false;
      if (filterType === "demo" && r.planSlug !== "weekend-demo") return false;
      if (filterType === "bundle" && r.planSlug !== "summer-bundle") return false;
      if (!q) return true;
      return (
        r.studentName.toLowerCase().includes(q) ||
        r.parentName.toLowerCase().includes(q) ||
        r.phone.toLowerCase().includes(q) ||
        (r.referredBy || "").toLowerCase().includes(q)
      );
    });
  }, [rows, searchQuery, filterType]);

  const handleExportCsv = () => {
    const headers = ["Student", "Parent", "Phone", "Class", "Plan", "Batch", "Payment ID", "Referred By"];
    const csv = [
      headers.join(","),
      ...filteredRows.map((r) =>
        [r.studentName, r.parentName, r.phone, r.studentClass, r.planSlug, r.batchName, r.paymentId, r.referredBy || ""]
          .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
          .join(","),
      ),
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "aadhyra-academy-enrollments.csv";
    a.click();
    URL.revokeObjectURL(url);
    showToast("Exported enrollments CSV.");
  };

  const handleToggleStarCertificate = async (row: EnrollmentAdminRow, nextStatus: "active" | "revoked") => {
    const nextCode = row.starCertCode || `ACAD-STAR-${new Date().getFullYear()}-${row.userId.slice(0, 6).toUpperCase()}`;
    if (isSupabaseConfigured) {
      const { error } = await supabase.from("academy_certificates").upsert(
        {
          user_id: row.userId,
          cert_type: "star_referral",
          cert_code: nextCode,
          status: nextStatus,
        },
        { onConflict: "user_id,cert_type" },
      );
      if (error) {
        showToast(`Failed updating certificate: ${error.message}`);
        return;
      }
    }
    setRows((prev) =>
      prev.map((item) =>
        item.id === row.id ? { ...item, starCertCode: nextCode, starCertStatus: nextStatus } : item,
      ),
    );
    showToast(`Star Certificate ${nextStatus === "active" ? "issued" : "revoked"} for ${row.studentName}.`);
  };

  const bundleRows = rows.filter((r) => r.planSlug === "summer-bundle");
  const demoRows = rows.filter((r) => r.planSlug === "weekend-demo");
  const tenthCount = bundleRows.filter((r) => r.studentClass === "10th").length;
  const seniorCount = bundleRows.filter((r) => r.studentClass !== "10th").length;
  const starCount = rows.filter((r) => r.starCertStatus === "active").length;

  return (
    <div ref={pageRef} className="min-h-screen flex flex-col bg-surface">
      <header className="sticky top-0 z-40 glass-nav">
        <div
          data-gsap-progress
          aria-hidden="true"
          className="scroll-progress-bar h-[3px] w-full bg-gradient-to-r from-royal-blue via-indigo-brand to-warm-amber"
        />
        <div className="max-w-7xl mx-auto px-md lg:px-xl h-20 flex items-center justify-between gap-md">
          <div className="flex items-center gap-sm sm:gap-md min-w-0">
            <Link to="/" className="flex items-center gap-sm shrink-0 rounded-md">
              <div className="w-10 h-10 rounded-md bg-gradient-to-br from-royal-blue to-indigo-brand flex items-center justify-center icon-badge-3d shrink-0">
                <School className="w-5 h-5 text-on-royal-blue" aria-hidden="true" />
              </div>
              <span className="font-title text-title-md text-midnight-navy">Aadhyra Academy</span>
            </Link>
            <span className="hidden sm:inline-flex items-center gap-xs px-sm py-xs rounded-full bg-midnight-navy text-on-midnight-navy font-label text-label-sm whitespace-nowrap shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-trust" aria-hidden="true" />
              Admin &amp; Trainer Portal
            </span>
          </div>

          <div className="flex items-center gap-sm">
            <Link
              to="/dashboard"
              className="hidden md:inline-flex items-center gap-xs px-md py-sm rounded-md bg-surface-container-low text-midnight-navy hover:bg-surface-container transition-colors font-label text-label-md whitespace-nowrap"
            >
              <Eye className="w-4 h-4" aria-hidden="true" />
              <span>Student View</span>
            </Link>

            <button
              type="button"
              onClick={async () => {
                await signOut();
                navigate("/login");
              }}
              className="inline-flex items-center gap-xs px-md py-sm rounded-md bg-surface-container-lowest text-midnight-navy border border-outline-variant font-label text-label-md hover:border-primary hover:text-primary transition-colors whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 py-lg lg:py-xl pb-24">
        <div className="max-w-7xl mx-auto px-md lg:px-xl flex flex-col gap-lg">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-sm">
            <div>
              <h1 className="font-headline text-headline-md text-midnight-navy">Operations &amp; Batch Control</h1>
              <p className="font-body text-body-sm text-on-surface-variant">
                Manage 45-day live batches, Zoom/Meet links, daily recordings, enrollments, and Star Certificates.
              </p>
            </div>
            <div className="inline-flex items-center gap-xs px-md py-xs rounded-full bg-surface-container-lowest border border-outline-variant self-start sm:self-auto">
              <CheckCircle2 className="w-4 h-4 text-emerald-trust" aria-hidden="true" />
              <span className="font-label text-label-md text-midnight-navy whitespace-nowrap">Summer Cohort 2026 • Live</span>
            </div>
          </div>

          {/* 4 KPI Cards */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-md">
            <div data-gsap-kpi className="bg-surface-container-lowest rounded-xl p-lg border border-outline-variant kpi-3d-card flex flex-col gap-sm">
              <div className="flex items-center justify-between gap-sm">
                <span className="font-label text-label-md text-on-surface-variant">Paid Bundle Students</span>
                <div className="w-9 h-9 rounded-md bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                  <Users className="w-4 h-4" aria-hidden="true" />
                </div>
              </div>
              <div className="font-headline text-headline-lg text-midnight-navy tabular-nums">
                {isSupabaseConfigured && user ? bundleRows.length : "1,240"}
              </div>
              <span className="font-label text-label-sm px-sm py-xs rounded-full bg-primary-container text-on-primary-container self-start whitespace-nowrap">
                {isSupabaseConfigured && user ? `10th: ${tenthCount} • 11th–12th: ${seniorCount}` : "10th: 520 • 11th–12th: 720"}
              </span>
            </div>

            <div data-gsap-kpi className="bg-surface-container-lowest rounded-xl p-lg border border-outline-variant kpi-3d-card flex flex-col gap-sm">
              <div className="flex items-center justify-between gap-sm">
                <span className="font-label text-label-md text-on-surface-variant">₹49 Demo Bookings</span>
                <div className="w-9 h-9 rounded-md bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
                  <PlayCircle className="w-4 h-4" aria-hidden="true" />
                </div>
              </div>
              <div className="font-headline text-headline-lg text-midnight-navy tabular-nums">
                {isSupabaseConfigured && user ? demoRows.length : "385"}
              </div>
              <span className="font-label text-label-sm px-sm py-xs rounded-full bg-secondary-container text-on-secondary-container self-start whitespace-nowrap">
                Weekend Demo Funnel
              </span>
            </div>

            <div data-gsap-kpi className="bg-surface-container-lowest rounded-xl p-lg border border-outline-variant kpi-3d-card flex flex-col gap-sm">
              <div className="flex items-center justify-between gap-sm">
                <span className="font-label text-label-md text-on-surface-variant">Active Live Batches</span>
                <div className="w-9 h-9 rounded-md bg-tertiary-container text-on-tertiary-container flex items-center justify-center shrink-0">
                  <Radio className="w-4 h-4" aria-hidden="true" />
                </div>
              </div>
              <div className="font-headline text-headline-lg text-midnight-navy tabular-nums">
                {batches.filter((b) => b.is_active).length}
              </div>
              <span className="font-label text-label-sm px-sm py-xs rounded-full bg-tertiary-container text-on-tertiary-container self-start whitespace-nowrap">
                Morning &amp; Evening Tracks
              </span>
            </div>

            <div data-gsap-kpi className="bg-surface-container-lowest rounded-xl p-lg border border-outline-variant kpi-3d-card flex flex-col gap-sm">
              <div className="flex items-center justify-between gap-sm">
                <span className="font-label text-label-md text-on-surface-variant">Star Certificates Unlocked</span>
                <div className="w-9 h-9 rounded-md bg-warm-amber/20 text-secondary flex items-center justify-center shrink-0">
                  <Star className="w-4 h-4 fill-warm-amber" aria-hidden="true" />
                </div>
              </div>
              <div className="font-headline text-headline-lg text-midnight-navy tabular-nums">
                {isSupabaseConfigured && user ? starCount : "96"}
              </div>
              <span className="font-label text-label-sm px-sm py-xs rounded-full bg-surface-container-low text-on-surface-variant self-start whitespace-nowrap">
                Verified Student Referrals
              </span>
            </div>
          </section>

          {/* Tabs */}
          <section className="flex flex-col gap-md">
            <div className="bg-surface-container-lowest p-xs rounded-lg border border-outline-variant inline-flex flex-wrap gap-xs self-start shadow-sm" role="tablist">
              {(
                [
                  { id: "batches", label: "Batches & Class Links" },
                  { id: "enrollments", label: "Paid Enrollments & Demo Leads" },
                  { id: "certificates", label: "Star Certificates & Completion" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-md py-sm rounded-md font-label text-label-md transition-colors ${
                    activeTab === tab.id
                      ? "bg-midnight-navy text-on-midnight-navy"
                      : "text-midnight-navy hover:bg-surface-container-low"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* TAB 1: Batches & Daily Session Updater */}
            {activeTab === "batches" && (
              <div className="animate-in fade-in-0 slide-in-from-bottom-2 duration-300 grid grid-cols-1 lg:grid-cols-12 gap-lg items-start">
                <div data-gsap-admin-batches className="lg:col-span-7 flex flex-col gap-md">
                  {batches.map((batch) => {
                    const pct = Math.min(100, Math.round((batch.enrolled_count / batch.max_seats) * 100));
                    return (
                      <article
                        key={batch.id}
                        data-gsap-admin-batch
                        className="bg-surface-container-lowest rounded-xl p-lg border border-outline-variant card-3d-surface flex flex-col gap-md"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-sm">
                          <div>
                            <h2 className="font-title text-title-md text-midnight-navy">{batch.name}</h2>
                            <p className="font-body text-body-sm text-on-surface-variant">
                              {batch.timing_label} • Trainer: {batch.trainer_name}
                            </p>
                          </div>
                          <span className="font-label text-label-sm px-sm py-xs rounded-full bg-tertiary-container text-on-tertiary-container whitespace-nowrap shrink-0 tabular-nums">
                            {batch.enrolled_count} / {batch.max_seats} seats
                          </span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-surface-container overflow-hidden">
                          <div className="h-full bg-primary rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                        <div className="flex flex-col sm:flex-row gap-sm">
                          <input
                            type="url"
                            aria-label={`Zoom or Meet URL for ${batch.name}`}
                            placeholder="https://zoom.us/j/..."
                            value={meetingLinks[batch.id] ?? ""}
                            onChange={(e) => setMeetingLinks((prev) => ({ ...prev, [batch.id]: e.target.value }))}
                            className="flex-1 rounded-md border border-outline-variant bg-surface px-md py-sm font-body text-body-sm text-midnight-navy focus:border-primary focus:ring-primary"
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveBatchLink(batch)}
                            className="px-md py-sm rounded-md bg-primary text-on-primary font-label text-label-md hover:opacity-95 transition-opacity whitespace-nowrap shrink-0"
                          >
                            Save Link
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>

                <aside className="lg:col-span-5 bg-surface-container-lowest rounded-xl p-lg border border-outline-variant card-3d-surface flex flex-col gap-md">
                  <div className="flex items-center gap-sm">
                    <div className="w-9 h-9 rounded-md bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                      <Video className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div>
                      <h2 className="font-title text-title-lg text-midnight-navy">Daily Session Updater</h2>
                      <p className="font-body text-body-sm text-on-surface-variant">
                        Publish recording &amp; PDF notes directly to student feeds.
                      </p>
                    </div>
                  </div>

                  <form onSubmit={handlePublishSession} className="flex flex-col gap-md">
                    <div>
                      <label htmlFor="updaterBatch" className="block font-label text-label-md text-midnight-navy mb-xs">
                        Select Batch
                      </label>
                      <select
                        id="updaterBatch"
                        value={updaterBatchId || batches[0]?.id || ""}
                        onChange={(e) => setUpdaterBatchId(e.target.value)}
                        className="w-full rounded-md border border-outline-variant bg-surface px-md py-sm font-body text-body-md text-midnight-navy focus:border-primary focus:ring-primary"
                      >
                        {batches.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-sm">
                      <div>
                        <label htmlFor="updaterDay" className="block font-label text-label-md text-midnight-navy mb-xs">
                          Day (1–45)
                        </label>
                        <input
                          id="updaterDay"
                          type="number"
                          min={1}
                          max={45}
                          value={updaterDay}
                          onChange={(e) => setUpdaterDay(Number(e.target.value))}
                          className="w-full rounded-md border border-outline-variant bg-surface px-md py-sm font-body text-body-md text-midnight-navy focus:border-primary focus:ring-primary"
                        />
                      </div>
                      <div>
                        <label htmlFor="updaterPhase" className="block font-label text-label-md text-midnight-navy mb-xs">
                          Skill Phase
                        </label>
                        <select
                          id="updaterPhase"
                          value={updaterPhase}
                          onChange={(e) => setUpdaterPhase(e.target.value as SessionPhase)}
                          className="w-full rounded-md border border-outline-variant bg-surface px-md py-sm font-body text-body-md text-midnight-navy focus:border-primary focus:ring-primary"
                        >
                          <option value="communication">Communication</option>
                          <option value="soft-skills">Soft Skills</option>
                          <option value="ai">AI Training</option>
                          <option value="career">Career Guidance</option>
                          <option value="capstone">Capstone</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="updaterTopic" className="block font-label text-label-md text-midnight-navy mb-xs">
                        Topic Title
                      </label>
                      <input
                        id="updaterTopic"
                        type="text"
                        required
                        value={updaterTopic}
                        onChange={(e) => setUpdaterTopic(e.target.value)}
                        className="w-full rounded-md border border-outline-variant bg-surface px-md py-sm font-body text-body-md text-midnight-navy focus:border-primary focus:ring-primary"
                      />
                    </div>

                    <div>
                      <label htmlFor="updaterRecording" className="block font-label text-label-md text-midnight-navy mb-xs">
                        Recording URL (YouTube Unlisted / Drive)
                      </label>
                      <input
                        id="updaterRecording"
                        type="url"
                        placeholder="https://youtu.be/..."
                        value={updaterRecording}
                        onChange={(e) => setUpdaterRecording(e.target.value)}
                        className="w-full rounded-md border border-outline-variant bg-surface px-md py-sm font-body text-body-sm text-midnight-navy focus:border-primary focus:ring-primary"
                      />
                    </div>

                    <div>
                      <label htmlFor="updaterNotes" className="block font-label text-label-md text-midnight-navy mb-xs">
                        Notes PDF URL
                      </label>
                      <input
                        id="updaterNotes"
                        type="url"
                        placeholder="https://drive.google.com/..."
                        value={updaterNotes}
                        onChange={(e) => setUpdaterNotes(e.target.value)}
                        className="w-full rounded-md border border-outline-variant bg-surface px-md py-sm font-body text-body-sm text-midnight-navy focus:border-primary focus:ring-primary"
                      />
                    </div>

                    <button
                      type="submit"
                      className="cta-amber-3d cta-shimmer w-full py-md px-lg rounded-md font-label text-label-md text-on-warm-amber"
                    >
                      Publish Recording &amp; Notes
                    </button>
                  </form>
                </aside>
              </div>
            )}

            {/* TAB 2: Paid Enrollments & Demo Leads */}
            {activeTab === "enrollments" && (
              <section className="animate-in fade-in-0 slide-in-from-bottom-2 duration-300 bg-surface-container-lowest rounded-xl p-lg border border-outline-variant card-3d-surface flex flex-col gap-md">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-md">
                  <div className="relative flex-1 max-w-md">
                    <Search className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search by Student, Parent, Phone, Referral Code..."
                      className="w-full pl-10 pr-md py-sm rounded-md border border-outline-variant bg-surface font-body text-body-sm text-midnight-navy focus:border-primary focus:ring-primary"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-xs">
                    {(
                      [
                        { id: "all", label: "All" },
                        { id: "10th", label: "Class 10th" },
                        { id: "11th_12th", label: "Class 11th–12th" },
                        { id: "demo", label: "₹49 Demo Only" },
                        { id: "bundle", label: "₹1,499 Bundle" },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setFilterType(f.id)}
                        className={`px-md py-xs rounded-full font-label text-label-sm transition-colors ${
                          filterType === f.id
                            ? "bg-primary text-on-primary"
                            : "bg-surface-container-low text-on-surface-variant hover:text-midnight-navy"
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}

                    <button
                      type="button"
                      onClick={handleExportCsv}
                      className="inline-flex items-center gap-xs px-md py-xs rounded-md border border-outline-variant bg-surface text-midnight-navy font-label text-label-sm hover:border-primary"
                    >
                      <Download className="w-4 h-4" />
                      <span>Export CSV</span>
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-outline-variant text-on-surface-variant font-label text-label-sm">
                        <th className="py-sm px-md">Student</th>
                        <th className="py-sm px-md">Parent &amp; Phone</th>
                        <th className="py-sm px-md">Class</th>
                        <th className="py-sm px-md">Plan</th>
                        <th className="py-sm px-md">Batch</th>
                        <th className="py-sm px-md">Payment ID</th>
                        <th className="py-sm px-md">Referred By</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant font-body text-body-sm">
                      {filteredRows.map((row) => (
                        <tr key={row.id} className="hover:bg-surface-container-low/60">
                          <td className="py-md px-md font-label text-midnight-navy">{row.studentName}</td>
                          <td className="py-md px-md">
                            <div>{row.parentName}</div>
                            <div className="text-on-surface-variant tabular-nums">{row.phone}</div>
                          </td>
                          <td className="py-md px-md">Class {row.studentClass}</td>
                          <td className="py-md px-md">
                            <span
                              className={`px-sm py-xs rounded-full font-label text-label-sm ${
                                row.planSlug === "summer-bundle"
                                  ? "bg-primary-container text-on-primary-container"
                                  : "bg-secondary-container text-on-secondary-container"
                              }`}
                            >
                              {row.planSlug === "summer-bundle" ? "Bundle ₹1,499" : "Demo ₹49"}
                            </span>
                          </td>
                          <td className="py-md px-md">{row.batchName}</td>
                          <td className="py-md px-md font-mono text-xs text-on-surface-variant">{row.paymentId}</td>
                          <td className="py-md px-md">{row.referredBy || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {/* TAB 3: Star Certificates & Completion */}
            {activeTab === "certificates" && (
              <section className="animate-in fade-in-0 slide-in-from-bottom-2 duration-300 bg-surface-container-lowest rounded-xl p-lg border border-outline-variant card-3d-surface flex flex-col gap-md">
                <div className="flex items-center justify-between gap-sm">
                  <div>
                    <h2 className="font-title text-title-lg text-midnight-navy">Star Certificates &amp; Completion</h2>
                    <p className="font-body text-body-sm text-on-surface-variant">
                      Review verified referral counts and manage Star Referral Certificates.
                    </p>
                  </div>
                  <Award className="w-6 h-6 text-warm-amber" />
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-outline-variant text-on-surface-variant font-label text-label-sm">
                        <th className="py-sm px-md">Student</th>
                        <th className="py-sm px-md">Class</th>
                        <th className="py-sm px-md">Verified Referrals</th>
                        <th className="py-sm px-md">Certificate Code</th>
                        <th className="py-sm px-md">Status</th>
                        <th className="py-sm px-md">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant font-body text-body-sm">
                      {rows
                        .filter((r) => r.planSlug === "summer-bundle")
                        .map((row) => (
                          <tr key={row.id} className="hover:bg-surface-container-low/60">
                            <td className="py-md px-md font-label text-midnight-navy">{row.studentName}</td>
                            <td className="py-md px-md">Class {row.studentClass}</td>
                            <td className="py-md px-md tabular-nums">{row.referralsEarned}</td>
                            <td className="py-md px-md font-mono text-xs">{row.starCertCode || "Not issued"}</td>
                            <td className="py-md px-md">
                              <span
                                className={`px-sm py-xs rounded-full font-label text-label-sm ${
                                  row.starCertStatus === "active"
                                    ? "bg-tertiary-container text-on-tertiary-container"
                                    : "bg-surface-container-low text-on-surface-variant"
                                }`}
                              >
                                {row.starCertStatus || "pending"}
                              </span>
                            </td>
                            <td className="py-md px-md">
                              {row.starCertStatus === "active" ? (
                                <button
                                  type="button"
                                  onClick={() => handleToggleStarCertificate(row, "revoked")}
                                  className="px-sm py-xs rounded-md border border-outline-variant text-secondary font-label text-label-sm hover:bg-secondary-container"
                                >
                                  Revoke
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleToggleStarCertificate(row, "active")}
                                  className="px-sm py-xs rounded-md bg-primary text-on-primary font-label text-label-sm hover:opacity-95"
                                >
                                  Issue Star Cert
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
          </section>
        </div>
      </main>

      {toastMsg && (
        <div
          className="animate-in fade-in-0 slide-in-from-bottom-3 duration-200 fixed bottom-6 right-6 z-50 bg-midnight-navy text-on-midnight-navy px-lg py-md rounded-lg shadow-xl flex items-center gap-sm max-w-sm"
          role="status"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-trust shrink-0" aria-hidden="true" />
          <span className="font-body text-body-sm">{toastMsg}</span>
        </div>
      )}
    </div>
  );
};

export default AdminPortal;
