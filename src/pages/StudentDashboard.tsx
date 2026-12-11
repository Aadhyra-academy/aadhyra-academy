import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  CheckCircle2,
  Download,
  FileText,
  Lock,
  LogOut,
  MessageCircle,
  PlayCircle,
  Radio,
  School,
  Star,
  Video,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import { gsap, gsapReveal, shouldRunGsapAnimations, useGSAP, useSmoothScroll } from "@/lib/gsapAnimations";
import { ACADEMY_PUBLIC_URL, buildWhatsAppUrl } from "@/lib/razorpay";
import type {
  AcademyBatch,
  AcademyCertificate,
  AcademyEnrollment,
  AcademySession,
  SessionPhase,
} from "@/types/academy";

const SAMPLE_SESSIONS: AcademySession[] = [
  {
    id: "sample-14",
    batch_id: "sample",
    day_number: 14,
    phase: "soft-skills",
    title: "Mastering Confident Body Language",
    session_date: "12 May 2026",
    recording_url: null,
    notes_url: null,
  },
  {
    id: "sample-13",
    batch_id: "sample",
    day_number: 13,
    phase: "soft-skills",
    title: "Time Blocking for School & Coaching",
    session_date: "11 May 2026",
    recording_url: "#recording-13",
    notes_url: "#notes-13",
  },
  {
    id: "sample-12",
    batch_id: "sample",
    day_number: 12,
    phase: "soft-skills",
    title: "Teamwork & Peer Leadership Drills",
    session_date: "10 May 2026",
    recording_url: "#recording-12",
    notes_url: "#notes-12",
  },
  {
    id: "sample-10",
    batch_id: "sample",
    day_number: 10,
    phase: "communication",
    title: "2-Minute Impromptu Presentation Lab",
    session_date: "08 May 2026",
    recording_url: "#recording-10",
    notes_url: "#notes-10",
  },
  {
    id: "sample-21",
    batch_id: "sample",
    day_number: 21,
    phase: "ai",
    title: "Smart Study Prompts & Safe AI Tools",
    session_date: "19 May 2026",
    recording_url: null,
    notes_url: null,
  },
  {
    id: "sample-34",
    batch_id: "sample",
    day_number: 34,
    phase: "career",
    title: "Class 10th Stream Selection Workshop",
    session_date: "01 Jun 2026",
    recording_url: null,
    notes_url: null,
  },
];

const PHASE_LABELS: Record<SessionPhase, { text: string; pill: string }> = {
  communication: { text: "Communication", pill: "bg-primary-container text-on-primary-container" },
  "soft-skills": { text: "Soft Skills", pill: "bg-secondary-container text-on-secondary-container" },
  ai: { text: "AI Training", pill: "bg-primary-container text-on-primary-container" },
  career: { text: "Career Guidance", pill: "bg-tertiary-container text-on-tertiary-container" },
  capstone: { text: "Capstone", pill: "bg-surface-container text-midnight-navy" },
};

const StudentDashboard: React.FC = () => {
  const pageRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { user, profile, loading, signOut } = useAuth();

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
      gsapReveal("[data-gsap-dash-card]", {
        y: 20,
        opacity: 0,
        duration: 0.55,
        stagger: 0.08,
        ease: "power3.out",
      });
      gsap.from("[data-gsap-attendance-bar]", {
        scaleX: 0,
        transformOrigin: "left center",
        duration: 0.9,
        delay: 0.2,
        ease: "power3.out",
        force3D: true,
        clearProps: "transform",
      });
      gsapReveal("[data-gsap-session-row]", {
        y: 20,
        opacity: 0,
        duration: 0.45,
        stagger: 0.07,
        ease: "power2.out",
        scrollTrigger: {
          trigger: "[data-gsap-sessions-list]",
          start: "top 90%",
          toggleActions: "play none none reverse",
        },
      });
    },
    { scope: pageRef },
  );

  const [enrollments, setEnrollments] = useState<AcademyEnrollment[]>([]);
  const [activeBatch, setActiveBatch] = useState<AcademyBatch | null>(null);
  const [meetingUrl, setMeetingUrl] = useState<string>("");
  const [sessions, setSessions] = useState<AcademySession[]>(SAMPLE_SESSIONS);
  const [attendedSessionIds, setAttendedSessionIds] = useState<Set<string>>(new Set());
  const [referralCount, setReferralCount] = useState(0);
  const [certificates, setCertificates] = useState<AcademyCertificate[]>([]);

  const [phaseFilter, setPhaseFilter] = useState<"all" | SessionPhase>("all");
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(null), 3200);
  }, []);

  useEffect(() => {
    if (!loading && isSupabaseConfigured && !user) {
      navigate("/login", { replace: true });
    }
  }, [loading, user, navigate]);

  useEffect(() => {
    if (!isSupabaseConfigured || !user) return;

    const loadDashboard = async () => {
      const [{ data: enrollData }, { data: refData }, { data: certData }, { data: attData }] = await Promise.all([
        supabase
          .from("academy_enrollments")
          .select("*")
          .eq("user_id", user.id)
          .eq("status", "active"),
        supabase.from("academy_referrals").select("id").eq("referrer_user_id", user.id),
        supabase.from("academy_certificates").select("*").eq("user_id", user.id).eq("status", "active"),
        supabase.from("academy_attendance").select("session_id").eq("user_id", user.id),
      ]);

      const activeEnrollList = (enrollData as AcademyEnrollment[] | null) ?? [];
      setEnrollments(activeEnrollList);
      setReferralCount((refData ?? []).length);
      setCertificates((certData as AcademyCertificate[] | null) ?? []);
      setAttendedSessionIds(new Set(((attData as { session_id: string }[] | null) ?? []).map((r) => r.session_id)));

      const primaryEnroll =
        activeEnrollList.find((e) => e.plan_slug === "summer-bundle") || activeEnrollList[0];

      if (primaryEnroll?.batch_id) {
        const [{ data: batchData }, { data: linkData }, { data: sessData }] = await Promise.all([
          supabase.from("academy_batches").select("*").eq("id", primaryEnroll.batch_id).maybeSingle(),
          supabase.from("academy_batch_links").select("meeting_url").eq("batch_id", primaryEnroll.batch_id).maybeSingle(),
          supabase.from("academy_sessions").select("*").eq("batch_id", primaryEnroll.batch_id).order("day_number", { ascending: false }),
        ]);

        if (batchData) setActiveBatch(batchData as AcademyBatch);
        if (linkData?.meeting_url) setMeetingUrl(linkData.meeting_url);
        if (sessData && sessData.length > 0) setSessions(sessData as AcademySession[]);
      }
    };

    loadDashboard();
  }, [user]);

  const hasBundle = enrollments.some((e) => e.plan_slug === "summer-bundle");
  const hasDemoOnly = !hasBundle && enrollments.some((e) => e.plan_slug === "weekend-demo");

  const displayName = profile?.student_name || "Prasanth";
  const displayClass = profile?.student_class || "10th";
  const displayBatch = activeBatch?.name || "Evening Batch";
  const referralCode = profile?.my_referral_code || "ACAD-REF-8492A";
  const referralShareUrl = `${ACADEMY_PUBLIC_URL}/enroll?plan=bundle&ref=${referralCode}`;

  const attendedDaysCount = isSupabaseConfigured && user ? attendedSessionIds.size : 14;
  const attendancePct = Math.min(100, Math.round((attendedDaysCount / 45) * 100));
  const starCert = certificates.find((c) => c.cert_type === "star_referral");
  const completionCert = certificates.find((c) => c.cert_type === "completion");
  const starUnlocked = Boolean(starCert) || referralCount >= 1;

  const latestSession = sessions[0];
  const filteredSessions = sessions.filter((s) => phaseFilter === "all" || s.phase === phaseFilter);

  const handleJoinLiveClass = async () => {
    if (isSupabaseConfigured && latestSession && !latestSession.id.startsWith("sample-")) {
      await supabase.rpc("mark_session_attended", { p_session_id: latestSession.id });
      setAttendedSessionIds((prev) => new Set([...prev, latestSession.id]));
    }
    if (meetingUrl) {
      window.open(meetingUrl, "_blank", "noopener,noreferrer");
      showToast("Opening Live Classroom... Attendance logged!");
    } else {
      showToast("Your trainer will share today's live meeting link shortly before class!");
    }
  };

  const handleWatchRecording = async (session: AcademySession) => {
    if (isSupabaseConfigured && !session.id.startsWith("sample-")) {
      await supabase.rpc("mark_session_attended", { p_session_id: session.id });
      setAttendedSessionIds((prev) => new Set([...prev, session.id]));
    }
    if (session.recording_url && session.recording_url.startsWith("http")) {
      window.open(session.recording_url, "_blank", "noopener,noreferrer");
    } else {
      showToast(`Playing Day ${session.day_number} HD Recording...`);
    }
  };

  return (
    <div ref={pageRef} className="min-h-screen flex flex-col bg-surface">
      <header className="sticky top-0 z-40 glass-nav">
        <div
          data-gsap-progress
          aria-hidden="true"
          className="scroll-progress-bar h-[3px] w-full bg-gradient-to-r from-royal-blue via-indigo-brand to-warm-amber"
        />
        <div className="max-w-7xl mx-auto px-md lg:px-xl h-20 flex items-center justify-between gap-md">
          <Link to="/" className="flex items-center gap-sm shrink-0 rounded-md">
            <div className="w-10 h-10 rounded-md bg-gradient-to-br from-royal-blue to-indigo-brand flex items-center justify-center icon-badge-3d shrink-0">
              <School className="w-5 h-5 text-on-royal-blue" aria-hidden="true" />
            </div>
            <span className="font-title text-title-md text-midnight-navy">Aadhyra Academy</span>
          </Link>

          <div className="flex items-center gap-sm sm:gap-md">
            <div className="hidden sm:inline-flex items-center gap-sm px-md py-xs rounded-full bg-surface-container-lowest border border-outline-variant shadow-sm">
              <span className="w-2 h-2 rounded-full bg-emerald-trust shrink-0" aria-hidden="true" />
              <span className="font-label text-label-md text-midnight-navy">
                {displayName} • Class {displayClass} • {displayBatch}
              </span>
            </div>

            <button
              type="button"
              onClick={async () => {
                await signOut();
                navigate("/login");
              }}
              className="inline-flex items-center gap-xs px-md py-sm rounded-md bg-surface-container-lowest text-midnight-navy border border-outline-variant font-label text-label-md hover:border-primary hover:text-primary transition-colors"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 py-lg lg:py-xl">
        <div className="max-w-7xl mx-auto px-md lg:px-xl flex flex-col gap-xl">
          <div className="sm:hidden inline-flex items-center gap-sm px-md py-xs rounded-full bg-surface-container-lowest border border-outline-variant self-start">
            <span className="w-2 h-2 rounded-full bg-emerald-trust shrink-0" aria-hidden="true" />
            <span className="font-label text-label-sm text-midnight-navy">
              {displayName} • Class {displayClass} • {displayBatch}
            </span>
          </div>

          {/* 1. Hero Live Class Card */}
          <section data-gsap-dash-card className="hero-live-card rounded-xl p-lg sm:p-xl flex flex-col lg:flex-row lg:items-center justify-between gap-lg">
            <div className="flex flex-col gap-sm">
              <div className="inline-flex items-center gap-sm px-md py-xs rounded-full bg-tertiary-container text-on-tertiary-container self-start">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-trust live-dot-pulse shrink-0" aria-hidden="true" />
                <span className="font-label text-label-sm">NEXT LIVE CLASS</span>
              </div>

              <h1 className="font-headline text-headline-lg-mobile lg:text-headline-md text-midnight-navy text-balance">
                {latestSession
                  ? `Today's Topic: Day ${latestSession.day_number} — ${latestSession.title}`
                  : "45-Day Summer Bundle Live Classroom"}
              </h1>

              <div className="flex flex-wrap items-center gap-md text-on-surface-variant">
                <span className="inline-flex items-center gap-xs font-body text-body-md tabular-nums">
                  <Video className="w-4 h-4 text-primary" aria-hidden="true" />
                  <span>{activeBatch?.timing_label || "5:30 PM – 6:30 PM"} • Live with {activeBatch?.trainer_name || "Trainer"}</span>
                </span>
                <span className="inline-flex items-center gap-xs font-body text-body-sm text-tertiary">
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  <span>Attendance logged automatically when you join</span>
                </span>
              </div>
            </div>

            <div className="flex flex-col items-stretch sm:items-start lg:items-end gap-xs shrink-0">
              <button
                type="button"
                onClick={handleJoinLiveClass}
                className="cta-amber-3d cta-shimmer inline-flex items-center justify-center gap-sm px-lg py-md rounded-md text-on-warm-amber font-label text-label-md sm:text-label-lg"
              >
                <Video className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>Join Today&apos;s Live Class (Zoom / Meet)</span>
              </button>
            </div>
          </section>

          {/* Demo-Only Upgrade Banner */}
          {(hasDemoOnly || !isSupabaseConfigured || enrollments.length === 0) && (
            <section className="bg-secondary-container/60 border border-outline-variant rounded-lg px-lg py-md flex flex-col sm:flex-row items-start sm:items-center justify-between gap-md">
              <div className="flex items-center gap-sm">
                <Radio className="w-5 h-5 text-secondary shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-label text-label-md text-midnight-navy">
                    {hasDemoOnly ? "Weekend Demo Booked! Join Demo Session" : "Ready for the Full 45-Day Live Batch?"}
                  </p>
                  <p className="font-body text-body-sm text-on-surface-variant">
                    Unlock all 45 live sessions, HD recordings, and Completion + Star Referral certificates.
                  </p>
                </div>
              </div>
              <Link
                to="/enroll?plan=bundle"
                className="inline-flex items-center justify-center gap-xs px-md py-sm rounded-md bg-surface-container-lowest text-primary border border-primary font-label text-label-md hover:bg-primary hover:text-on-primary transition-colors shrink-0 tabular-nums"
              >
                Upgrade to Full 45-Day Bundle — ₹1,499
              </Link>
            </section>
          )}

          {/* Main 2/3 + 1/3 Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-xl items-start">
            <div className="lg:col-span-8 flex flex-col gap-lg">
              {/* Attendance Progress */}
              <section data-gsap-dash-card className="bg-surface-container-lowest rounded-xl p-lg border border-outline-variant card-3d-surface flex flex-col gap-md">
                <div className="flex flex-wrap items-center justify-between gap-sm">
                  <div>
                    <h2 className="font-title text-title-lg text-midnight-navy">45-Day Attendance Progress</h2>
                    <p className="font-body text-body-sm text-on-surface-variant tabular-nums">
                      Attendance: {attendedDaysCount} / 45 Days ({attendancePct}%) • Minimum 70% needed for Completion Certificate
                    </p>
                  </div>
                  <span className="font-label text-label-md px-md py-xs rounded-full bg-primary-container text-on-primary-container tabular-nums">
                    {attendancePct}% Complete
                  </span>
                </div>

                <div
                  className="w-full h-3 rounded-full bg-surface-container-low overflow-hidden border border-outline-variant"
                  role="progressbar"
                  aria-valuenow={attendancePct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    data-gsap-attendance-bar
                    className="h-full rounded-full bg-gradient-to-r from-royal-blue to-indigo-brand transition-all duration-300"
                    style={{ width: `${attendancePct}%` }}
                  />
                </div>
              </section>

              {/* Recordings & Notes Feed */}
              <section data-gsap-dash-card className="bg-surface-container-lowest rounded-xl p-lg border border-outline-variant card-3d-surface flex flex-col gap-lg">
                <div className="flex flex-col gap-md">
                  <div className="flex items-center justify-between gap-sm">
                    <h2 className="font-title text-title-lg text-midnight-navy">Class Recordings &amp; Notes</h2>
                    <span className="font-label text-label-sm text-on-surface-variant">HD Replays + PDF</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-xs" role="tablist">
                    {(
                      [
                        { id: "all", label: "All Days" },
                        { id: "communication", label: "Communication" },
                        { id: "soft-skills", label: "Soft Skills" },
                        { id: "ai", label: "AI Training" },
                        { id: "career", label: "Career Guidance" },
                      ] as const
                    ).map((pill) => (
                      <button
                        key={pill.id}
                        type="button"
                        onClick={() => setPhaseFilter(pill.id)}
                        className={`px-md py-xs rounded-full font-label text-label-md transition-colors ${
                          phaseFilter === pill.id
                            ? "bg-primary text-on-primary"
                            : "bg-surface-container-low text-on-surface-variant hover:text-midnight-navy"
                        }`}
                      >
                        {pill.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div data-gsap-sessions-list key={phaseFilter} className="animate-in fade-in-0 slide-in-from-bottom-1 duration-200 flex flex-col gap-sm">
                  {filteredSessions.map((session) => {
                    const phaseMeta = PHASE_LABELS[session.phase];
                    const hasReplay = Boolean(session.recording_url);
                    return (
                      <article
                        key={session.id}
                        data-gsap-session-row
                        className="rounded-lg p-md border border-outline-variant bg-surface flex flex-col sm:flex-row sm:items-center justify-between gap-md hover:border-primary transition-colors"
                      >
                        <div className="flex items-start sm:items-center gap-md">
                          <span className={`font-label text-label-sm px-sm py-xs rounded-md shrink-0 tabular-nums ${phaseMeta.pill}`}>
                            Day {session.day_number}
                          </span>
                          <div>
                            <h3 className="font-title text-title-md text-midnight-navy">{session.title}</h3>
                            <p className="font-body text-body-sm text-on-surface-variant">
                              {phaseMeta.text} • {session.session_date || "Upcoming"}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-sm shrink-0">
                          {hasReplay ? (
                            <>
                              <button
                                type="button"
                                onClick={() => handleWatchRecording(session)}
                                className="inline-flex items-center gap-xs px-md py-xs rounded-full bg-primary-container text-on-primary-container font-label text-label-md hover:bg-primary hover:text-on-primary transition-colors"
                              >
                                <PlayCircle className="w-4 h-4" aria-hidden="true" />
                                <span>Watch Recording</span>
                              </button>
                              {session.notes_url && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (session.notes_url?.startsWith("http")) {
                                      window.open(session.notes_url, "_blank", "noopener,noreferrer");
                                    } else {
                                      showToast(`Downloading Day ${session.day_number} Notes (PDF)...`);
                                    }
                                  }}
                                  aria-label="Download Notes (PDF)"
                                  title="Download Notes (PDF)"
                                  className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container-lowest border border-outline-variant text-on-surface hover:border-primary hover:text-primary transition-colors"
                                >
                                  <Download className="w-4 h-4" aria-hidden="true" />
                                </button>
                              )}
                            </>
                          ) : (
                            <span className="font-label text-label-sm px-md py-xs rounded-full bg-surface-container-low text-on-surface-variant">
                              Starts Day {session.day_number}
                            </span>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            </div>

            {/* RIGHT 1/3 COLUMN: Referral & Certificates */}
            <aside className="lg:col-span-4 flex flex-col gap-lg">
              <section data-gsap-dash-card className="navy-metallic-card text-on-midnight-navy rounded-xl p-lg flex flex-col gap-md">
                <div className="flex items-start justify-between gap-md">
                  <div>
                    <span className="font-label text-label-sm text-warm-amber">Referral Rewards</span>
                    <h2 className="font-title text-title-lg text-on-midnight-navy">Refer &amp; Earn Star Certificate</h2>
                  </div>
                  <div className="w-12 h-12 rounded-lg star-emblem-3d flex items-center justify-center float-slow shrink-0" aria-hidden="true">
                    <Star className="w-6 h-6 text-midnight-navy fill-midnight-navy" />
                  </div>
                </div>

                <p className="font-body text-body-sm text-surface-container">
                  Invite 1 friend to join the 45-Day Bundle using your code and unlock the official Aadhyra Star Certificate!
                </p>

                <div className="rounded-lg bg-surface-container-lowest/10 border border-surface-container-high/20 p-md flex flex-col gap-sm">
                  <div className="flex items-center justify-between gap-sm">
                    <span className="font-title text-title-md text-warm-amber tracking-wider tabular-nums">{referralCode}</span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(referralShareUrl);
                        showToast(`Referral link copied: ${referralShareUrl}`);
                      }}
                      className="px-sm py-xs rounded-md bg-surface-container-lowest text-midnight-navy font-label text-label-sm hover:bg-primary-container transition-colors"
                    >
                      Copy Link
                    </button>
                  </div>

                  <a
                    href={buildWhatsAppUrl(
                      `Hey! Join me at Aadhyra Academy's 45-Day Live Summer Bundle (Class 10th-12th). Use my referral code ${referralCode}: ${referralShareUrl}`,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-xs px-md py-sm rounded-md bg-tertiary text-on-tertiary font-label text-label-md hover:opacity-95 transition-opacity"
                  >
                    <MessageCircle className="w-4 h-4" aria-hidden="true" />
                    <span>Share on WhatsApp</span>
                  </a>
                </div>

                <div className="pt-sm border-t border-surface-container-high/20 flex items-center justify-between gap-sm">
                  <span className="font-label text-label-md text-surface-container tabular-nums">
                    Verified Referrals: {isSupabaseConfigured && user ? referralCount : 1}
                  </span>
                  <span className="font-label text-label-sm px-sm py-xs rounded-full bg-tertiary-container text-on-tertiary-container">
                    {starUnlocked || !isSupabaseConfigured ? "Star Certificate Unlocked!" : "Refer 1 friend to unlock"}
                  </span>
                </div>
              </section>

              <section data-gsap-dash-card className="bg-surface-container-lowest rounded-xl p-lg border border-outline-variant card-3d-surface flex flex-col gap-md">
                <h2 className="font-title text-title-lg text-midnight-navy">My Certificates</h2>

                <div className="rounded-lg p-md border border-outline-variant bg-surface flex flex-col gap-sm">
                  <div className="flex items-center justify-between gap-sm">
                    <div className="flex items-center gap-xs">
                      <Star className="w-4 h-4 text-warm-amber fill-warm-amber" aria-hidden="true" />
                      <h3 className="font-title text-title-md text-midnight-navy">Star Referral Certificate</h3>
                    </div>
                    <span className="font-label text-label-sm px-sm py-xs rounded-full bg-tertiary-container text-on-tertiary-container">
                      {starUnlocked || !isSupabaseConfigured ? "Unlocked" : "Locked"}
                    </span>
                  </div>
                  {(starUnlocked || !isSupabaseConfigured) && (
                    <button
                      type="button"
                      onClick={() =>
                        showToast(
                          `Certificate ${starCert?.cert_code || "ACAD-STAR-2026"} verified for ${displayName}.`,
                        )
                      }
                      className="w-full inline-flex items-center justify-center gap-xs px-md py-sm rounded-md bg-primary text-on-primary font-label text-label-md hover:opacity-95 transition-opacity"
                    >
                      <FileText className="w-4 h-4" aria-hidden="true" />
                      <span>View / Download PDF</span>
                    </button>
                  )}
                </div>

                <div className="rounded-lg p-md border border-outline-variant bg-surface-container-low flex flex-col gap-xs">
                  <div className="flex items-center gap-xs">
                    {completionCert ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-trust shrink-0" />
                    ) : (
                      <Lock className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
                    )}
                    <h3 className="font-title text-title-md text-midnight-navy">45-Day Completion Certificate</h3>
                  </div>
                  <p className="font-body text-body-sm text-on-surface-variant">
                    {completionCert ? `Issued (${completionCert.cert_code})` : "Complete 70% attendance + capstone to unlock"}
                  </p>
                  <div className="pt-xs flex items-center justify-between gap-sm">
                    <div className="flex-1 h-2 rounded-full bg-surface-container overflow-hidden">
                      <div className="h-full bg-primary rounded-full" style={{ width: `${attendancePct}%` }} />
                    </div>
                    <span className="font-label text-label-sm text-on-surface-variant tabular-nums whitespace-nowrap shrink-0">
                      {attendancePct}% / 70%
                    </span>
                  </div>
                </div>
              </section>
            </aside>
          </div>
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

export default StudentDashboard;
