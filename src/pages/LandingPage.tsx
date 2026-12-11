import React, { useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Award,
  Bot,
  CalendarCheck,
  CheckCircle2,
  Compass,
  Lock,
  Menu,
  MessageCircle,
  Mic,
  PlayCircle,
  Rocket,
  School,
  Sparkles,
  Star,
  Users,
  Video,
  X,
} from "lucide-react";
import { AcademyAccordion } from "@/components/ui/AcademyAccordion";
import { AcademyDialog } from "@/components/ui/AcademyDialog";
import { useAuth } from "@/contexts/AuthContext";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import { gsap, gsapReveal, shouldRunGsapAnimations, useGSAP, useSmoothScroll } from "@/lib/gsapAnimations";
import { buildWhatsAppUrl } from "@/lib/razorpay";
import { handleTiltLeave, handleTiltMove } from "@/lib/tilt3d";

const PHASES = [
  {
    pill: "Days 1–10",
    tag: "Phase 1 • Days 1–10",
    title: "Communication Foundations & Stage Confidence",
    short: "Confidence & speaking labs",
    desc: "Daily interactive speaking drills, structured storytelling, body language feedback, and group discussion practice with live trainers.",
    badgeClass: "bg-primary-container text-on-primary-container",
    icon: Mic,
    iconColor: "text-primary",
  },
  {
    pill: "Days 11–20",
    tag: "Phase 2 • Days 11–20",
    title: "Soft Skills, Time Mastery & Leadership",
    short: "Time & leadership habits",
    desc: "Practical time-blocking for school + coaching, team collaboration exercises, emotional resilience, and habit-building frameworks.",
    badgeClass: "bg-secondary-container text-on-secondary-container",
    icon: Sparkles,
    iconColor: "text-secondary",
  },
  {
    pill: "Days 21–33",
    tag: "Phase 3 • Days 21–33",
    title: "Practical AI Training & Mini-Projects",
    short: "Prompts & mini-projects",
    desc: "Learn safe prompting, AI study assistants for Science/Commerce/Arts, fact-checking habits, and build 2 real portfolio mini-projects.",
    badgeClass: "bg-primary-container text-on-primary-container",
    icon: Bot,
    iconColor: "text-indigo-brand",
  },
  {
    pill: "Days 34–42",
    tag: "Phase 4 • Days 34–42",
    title: "Age-Specific Career & Stream Guidance",
    short: "Streams & college clarity",
    desc: "Class 10th students explore stream clarity; Class 11th–12th students map entrance exams, degree options, and future-ready careers.",
    badgeClass: "bg-tertiary-container text-on-tertiary-container",
    icon: Compass,
    iconColor: "text-tertiary",
  },
  {
    pill: "Days 43–45",
    tag: "Phase 5 • Days 43–45",
    title: "Capstone Showcase & Certificate Graduation",
    short: "Live demo & graduation",
    desc: "Students present their AI + Communication capstone live, earn their Completion Certificate, and unlock Star Referral honors.",
    badgeClass: "bg-surface-container-low text-midnight-navy",
    icon: Award,
    iconColor: "text-amber-orange",
  },
];

const FAQS = [
  {
    q: "1. What if my child misses a live class?",
    a: "No learning is lost. Every live session is recorded in HD and uploaded to your student portal within 2 hours, along with trainer slides and practice worksheets.",
  },
  {
    q: "2. How do class recordings work?",
    a: "Students receive 90-day replay access to all 45 sessions from any phone, tablet, or laptop so they can revise AI prompts, communication frameworks, or career roadmaps anytime.",
  },
  {
    q: "3. Why is the weekend live demo ₹49?",
    a: "The ₹49 booking fee keeps demo rooms focused with genuinely interested parents and students. If you enroll in the ₹1,499 bundle afterward, the ₹49 is adjusted against your fee.",
  },
  {
    q: "4. How are Class 10th and Class 11th–12th students separated?",
    a: "Class 10th students attend their own dedicated live batch focused on stream selection and foundation habits. Class 11th–12th students join a separate senior batch tailored to college admissions, entrance timelines, and portfolio projects.",
  },
  {
    q: "5. What are the certificate rules?",
    a: "Every student who completes the 45-day bundle and submits their capstone project receives the official Aadhyra Academy Completion Certificate. Referring at least one friend who enrolls unlocks the additional Exclusive Star Referral Certificate.",
  },
];

const LandingPage: React.FC = () => {
  const pageRef = useRef<HTMLDivElement>(null);
  const { user, primaryRole } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedPhaseIdx, setSelectedPhaseIdx] = useState(0);
  const [leadModalOpen, setLeadModalOpen] = useState(false);
  const [leadClass, setLeadClass] = useState("Class 10th (Separate Batch)");
  const [leadPhone, setLeadPhone] = useState("");
  const [leadSaving, setLeadSaving] = useState(false);
  const [leadSubmitted, setLeadSubmitted] = useState(false);

  const activePhase = PHASES[selectedPhaseIdx];
  const dashboardRoute = primaryRole === "admin" || primaryRole === "trainer" ? "/admin" : "/dashboard";

  useSmoothScroll();

  useGSAP(
    () => {
      if (!shouldRunGsapAnimations()) return;

      // Top page scroll progress bar (direct scrub with Lenis smoothing)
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

      // Above-the-fold hero stagger
      const heroTl = gsap.timeline({ defaults: { ease: "power3.out", duration: 0.55, force3D: true } });
      heroTl
        .from("[data-gsap-hero]", {
          y: 18,
          opacity: 0,
          stagger: 0.08,
          clearProps: "transform,opacity",
        })
        .from(
          "[data-gsap-hero-card]",
          {
            y: 22,
            scale: 0.97,
            opacity: 0,
            duration: 0.65,
            clearProps: "transform,opacity",
          },
          "-=0.38",
        );

      // Gentle GPU parallax drift on the floating hero showcase while scrolling
      gsap.to("[data-gsap-parallax]", {
        y: -14,
        ease: "none",
        force3D: true,
        scrollTrigger: {
          trigger: "[data-gsap-hero-section]",
          start: "top top",
          end: "bottom top",
          scrub: true,
        },
      });

      // 4-Skill heading + cards wave reveal
      gsapReveal("[data-gsap-skills-head]", {
        y: 28,
        opacity: 0,
        duration: 0.6,
        ease: "power3.out",
        scrollTrigger: {
          trigger: "[data-gsap-skills-head]",
          start: "top 90%",
          toggleActions: "play none none reverse",
        },
      });

      gsapReveal("[data-gsap-skill-card]", {
        y: 48,
        opacity: 0,
        scale: 0.94,
        duration: 0.7,
        stagger: 0.12,
        ease: "power3.out",
        scrollTrigger: {
          trigger: "[data-gsap-skills-grid]",
          start: "top 86%",
          toggleActions: "play none none reverse",
        },
      });

      // 45-Day roadmap heading, phase buttons & active phase panel
      gsapReveal("[data-gsap-plan-head]", {
        y: 30,
        opacity: 0,
        duration: 0.6,
        ease: "power3.out",
        scrollTrigger: {
          trigger: "[data-gsap-plan-head]",
          start: "top 90%",
          toggleActions: "play none none reverse",
        },
      });

      gsapReveal("[data-gsap-phase-btn]", {
        y: 42,
        opacity: 0,
        scale: 0.92,
        duration: 0.65,
        stagger: 0.09,
        ease: "power3.out",
        scrollTrigger: {
          trigger: "[data-gsap-phases-grid]",
          start: "top 88%",
          toggleActions: "play none none reverse",
        },
      });

      gsapReveal("[data-gsap-phase-detail-wrap]", {
        y: 28,
        opacity: 0,
        duration: 0.55,
        ease: "power3.out",
        scrollTrigger: {
          trigger: "[data-gsap-phase-detail-wrap]",
          start: "top 92%",
          toggleActions: "play none none reverse",
        },
      });

      // Batch comparison cards reveal
      gsapReveal("[data-gsap-batch-card]", {
        y: 44,
        opacity: 0,
        scale: 0.95,
        duration: 0.7,
        stagger: 0.14,
        ease: "power3.out",
        scrollTrigger: {
          trigger: "[data-gsap-batches]",
          start: "top 86%",
          toggleActions: "play none none reverse",
        },
      });

      // Demo & Star Certificate opposing slide reveal
      gsapReveal("[data-gsap-demo-left]", {
        x: -44,
        y: 20,
        opacity: 0,
        duration: 0.75,
        ease: "power3.out",
        scrollTrigger: {
          trigger: "[data-gsap-demo-grid]",
          start: "top 84%",
          toggleActions: "play none none reverse",
        },
      });
      gsapReveal("[data-gsap-demo-right]", {
        x: 44,
        y: 20,
        opacity: 0,
        duration: 0.75,
        ease: "power3.out",
        scrollTrigger: {
          trigger: "[data-gsap-demo-grid]",
          start: "top 84%",
          toggleActions: "play none none reverse",
        },
      });

      // FAQ heading, accordion items, WhatsApp banner & footer
      gsapReveal("[data-gsap-faq-head]", {
        y: 28,
        opacity: 0,
        duration: 0.6,
        ease: "power3.out",
        scrollTrigger: {
          trigger: "[data-gsap-faq-head]",
          start: "top 90%",
          toggleActions: "play none none reverse",
        },
      });

      gsapReveal("[data-gsap-faq]", {
        y: 28,
        opacity: 0,
        duration: 0.55,
        stagger: 0.08,
        ease: "power2.out",
        scrollTrigger: {
          trigger: "[data-gsap-faq-list]",
          start: "top 88%",
          toggleActions: "play none none reverse",
        },
      });

      gsapReveal("[data-gsap-wa-banner]", {
        y: 30,
        scale: 0.97,
        opacity: 0,
        duration: 0.6,
        ease: "power3.out",
        scrollTrigger: {
          trigger: "[data-gsap-wa-banner]",
          start: "top 92%",
          toggleActions: "play none none reverse",
        },
      });

      gsapReveal("[data-gsap-footer]", {
        y: 20,
        opacity: 0,
        duration: 0.55,
        ease: "power2.out",
        scrollTrigger: {
          trigger: "[data-gsap-footer]",
          start: "top 96%",
          toggleActions: "play none none reverse",
        },
      });
    },
    { scope: pageRef },
  );

  const handleLeadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leadPhone.trim()) return;
    setLeadSaving(true);
    try {
      if (isSupabaseConfigured) {
        await supabase.from("academy_leads").insert({
          student_class: leadClass,
          parent_phone: leadPhone.trim(),
          source_context: "whatsapp_support_modal",
        });
      }
      setLeadSubmitted(true);
      const waUrl = buildWhatsAppUrl(
        `Hi Aadhyra Academy! I am a parent looking for details on the 45-Day Summer Bundle (${leadClass}).`,
      );
      window.open(waUrl, "_blank", "noopener,noreferrer");
    } finally {
      setLeadSaving(false);
    }
  };

  return (
    <div ref={pageRef} className="min-h-screen flex flex-col">
      {/* 1. Sticky Glassmorphic Navbar */}
      <header className="sticky top-0 z-50 glass-nav">
        <div
          data-gsap-progress
          aria-hidden="true"
          className="scroll-progress-bar h-[3px] w-full bg-gradient-to-r from-royal-blue via-indigo-brand to-warm-amber"
        />
        <div className="max-w-6xl mx-auto px-md lg:px-xl h-20 flex items-center justify-between gap-md">
          <Link
            to="/"
            className="flex items-center gap-sm shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-md"
          >
            <div className="w-10 h-10 rounded-md bg-gradient-to-br from-royal-blue to-indigo-brand flex items-center justify-center icon-badge-3d shrink-0">
              <School className="w-5 h-5 text-on-royal-blue" aria-hidden="true" />
            </div>
            <div className="flex flex-col">
              <span className="font-title text-title-md text-midnight-navy leading-none">Aadhyra Academy</span>
              <span className="hidden sm:block font-label text-label-sm text-on-surface-variant">Summer Bundle</span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-xl" aria-label="Primary Navigation">
            <a href="#skills" className="font-label text-label-lg text-on-surface-variant hover:text-primary transition-colors">
              4 Skills
            </a>
            <a href="#plan" className="font-label text-label-lg text-on-surface-variant hover:text-primary transition-colors">
              45-Day Plan
            </a>
            <a href="#demo" className="font-label text-label-lg text-on-surface-variant hover:text-primary transition-colors tabular-nums">
              ₹49 Live Demo
            </a>
            <a href="#faqs" className="font-label text-label-lg text-on-surface-variant hover:text-primary transition-colors">
              Parent FAQs
            </a>
          </nav>

          <div className="flex items-center gap-xs sm:gap-sm shrink-0">
            <Link
              to={user ? dashboardRoute : "/login"}
              className="hidden sm:inline-flex items-center justify-center px-md py-sm rounded-md bg-surface-container-lowest text-midnight-navy border border-outline-variant font-label text-label-md hover:border-primary hover:text-primary transition-colors duration-hover-lift ease-hover-lift"
            >
              {user ? "My Classes" : "Login"}
            </Link>

            <Link
              to="/enroll?plan=bundle"
              className="cta-amber-3d cta-shimmer inline-flex items-center justify-center px-md sm:px-lg py-sm rounded-md text-on-warm-amber font-label text-label-md"
            >
              Enroll Now
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
              className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-md bg-surface-container-lowest border border-outline-variant text-on-surface hover:bg-surface-container-low"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-outline-variant bg-surface-container-lowest px-md py-md">
            <nav className="flex flex-col gap-sm" aria-label="Mobile Navigation">
              <a href="#skills" onClick={() => setMobileMenuOpen(false)} className="py-sm px-sm rounded-sm font-label text-label-lg text-on-surface hover:bg-surface-container-low">
                4 Skills
              </a>
              <a href="#plan" onClick={() => setMobileMenuOpen(false)} className="py-sm px-sm rounded-sm font-label text-label-lg text-on-surface hover:bg-surface-container-low">
                45-Day Plan
              </a>
              <a href="#demo" onClick={() => setMobileMenuOpen(false)} className="py-sm px-sm rounded-sm font-label text-label-lg text-on-surface hover:bg-surface-container-low tabular-nums">
                ₹49 Live Demo
              </a>
              <a href="#faqs" onClick={() => setMobileMenuOpen(false)} className="py-sm px-sm rounded-sm font-label text-label-lg text-on-surface hover:bg-surface-container-low">
                Parent FAQs
              </a>
              <Link
                to={user ? dashboardRoute : "/login"}
                className="mt-xs w-full py-sm px-md rounded-md border border-outline-variant text-midnight-navy font-label text-label-md text-center"
              >
                {user ? "My Classes" : "Login"}
              </Link>
            </nav>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* 2. Hero Section */}
        <section data-gsap-hero-section className="hero-backdrop pt-xl pb-2xl lg:pt-2xl lg:pb-3xl overflow-hidden">
          <div className="max-w-6xl mx-auto px-md lg:px-xl grid grid-cols-1 lg:grid-cols-12 gap-xl lg:gap-2xl items-center">
            <div className="lg:col-span-7 flex flex-col items-start gap-lg">
              <div
                data-gsap-hero
                role="status"
                className="inline-flex items-center gap-sm px-md py-xs rounded-full bg-surface-container-lowest border border-outline-variant shadow-sm"
              >
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-trust live-dot-pulse shrink-0" aria-hidden="true" />
                <span className="font-label text-label-md text-midnight-navy">
                  Live Trainer-Led • Separate Batches for Class 10th &amp; 11th–12th
                </span>
              </div>

              <h1 data-gsap-hero className="font-display text-display-lg-mobile lg:text-display-lg text-midnight-navy text-balance">
                Prepare Your Teen for the Future in 45 Days This Summer.
              </h1>

              <p data-gsap-hero className="font-body text-body-lg text-on-surface-variant text-pretty max-w-prose">
                One structured live summer bundle combining Soft Skills, Communication, Practical AI Training, and Career Guidance — taught live by expert trainers.
              </p>

              <div data-gsap-hero className="w-full sm:w-auto flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-md pt-xs">
                <Link
                  to="/enroll?plan=demo"
                  className="cta-amber-3d cta-shimmer inline-flex items-center justify-center gap-sm px-lg py-md rounded-md text-on-warm-amber font-label text-label-lg"
                >
                  <PlayCircle className="w-5 h-5" aria-hidden="true" />
                  <span className="tabular-nums">Book ₹49 Weekend Live Demo</span>
                </Link>

                <Link
                  to="/enroll?plan=bundle"
                  className="inline-flex items-center justify-center gap-sm px-lg py-md rounded-md bg-surface-container-lowest text-primary border-2 border-primary font-label text-label-lg hover:bg-primary-container hover:-translate-y-0.5 transition-transform duration-hover-lift ease-hover-lift"
                >
                  <span className="tabular-nums">Join 45-Day Bundle — ₹1,499</span>
                </Link>
              </div>

              <div data-gsap-hero className="w-full pt-md border-t border-outline-variant grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-x-lg gap-y-sm">
                <div className="flex items-center gap-xs">
                  <CheckCircle2 className="w-4 h-4 text-emerald-trust shrink-0" aria-hidden="true" />
                  <span className="font-label text-label-md text-midnight-navy">45 Days Live</span>
                </div>
                <div className="flex items-center gap-xs">
                  <Video className="w-4 h-4 text-emerald-trust shrink-0" aria-hidden="true" />
                  <span className="font-label text-label-md text-midnight-navy">Class Recordings Included</span>
                </div>
                <div className="flex items-center gap-xs">
                  <Award className="w-4 h-4 text-emerald-trust shrink-0" aria-hidden="true" />
                  <span className="font-label text-label-md text-midnight-navy">Completion + Star Referral Certificate</span>
                </div>
                <div className="flex items-center gap-xs">
                  <Lock className="w-4 h-4 text-emerald-trust shrink-0" aria-hidden="true" />
                  <span className="font-label text-label-md text-midnight-navy">Razorpay Verified</span>
                </div>
              </div>
            </div>

            {/* Right Column: 3D-Layered Floating Glass Showcase */}
            <div data-gsap-hero-card data-gsap-parallax className="lg:col-span-5 relative pt-md lg:pt-0">
              <div className="glass-showcase spotlight-card rounded-xl p-lg sm:p-xl relative z-10">
                <div className="flex items-center justify-between gap-sm mb-lg pb-md border-b border-outline-variant">
                  <div className="inline-flex items-center gap-xs px-md py-xs rounded-full bg-tertiary-container text-on-tertiary-container">
                    <span className="w-2 h-2 rounded-full bg-emerald-trust live-dot-pulse" aria-hidden="true" />
                    <span className="font-label text-label-sm">Live Trainer Class</span>
                  </div>
                  <span className="font-label text-label-sm text-on-surface-variant tabular-nums">4 Skills • 1 Bundle</span>
                </div>

                <div className="grid grid-cols-2 gap-md">
                  <div
                    onMouseMove={handleTiltMove}
                    onMouseLeave={handleTiltLeave}
                    className="card-3d-tilt bg-surface-container-lowest rounded-lg p-md border border-outline-variant flex flex-col gap-sm float-slow"
                  >
                    <div className="w-10 h-10 rounded-md bg-gradient-to-br from-royal-blue to-indigo-brand text-on-royal-blue flex items-center justify-center icon-badge-3d">
                      <Mic className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="font-title text-title-md text-midnight-navy">Communication</p>
                      <p className="font-body text-body-sm text-on-surface-variant">Clarity &amp; Stage Confidence</p>
                    </div>
                  </div>

                  <div
                    onMouseMove={handleTiltMove}
                    onMouseLeave={handleTiltLeave}
                    className="card-3d-tilt bg-surface-container-lowest rounded-lg p-md border border-outline-variant flex flex-col gap-sm float-delayed"
                  >
                    <div className="w-10 h-10 rounded-md bg-gradient-to-br from-warm-amber to-amber-orange text-on-midnight-navy flex items-center justify-center icon-badge-3d">
                      <Sparkles className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="font-title text-title-md text-midnight-navy">Soft Skills</p>
                      <p className="font-body text-body-sm text-on-surface-variant">Leadership &amp; Mindset</p>
                    </div>
                  </div>

                  <div
                    onMouseMove={handleTiltMove}
                    onMouseLeave={handleTiltLeave}
                    className="card-3d-tilt bg-surface-container-lowest rounded-lg p-md border border-outline-variant flex flex-col gap-sm float-delayed"
                  >
                    <div className="w-10 h-10 rounded-md bg-gradient-to-br from-indigo-brand to-royal-blue text-on-indigo-brand flex items-center justify-center icon-badge-3d">
                      <Bot className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="font-title text-title-md text-midnight-navy">AI Training</p>
                      <p className="font-body text-body-sm text-on-surface-variant">Safe Study Prompts</p>
                    </div>
                  </div>

                  <div
                    onMouseMove={handleTiltMove}
                    onMouseLeave={handleTiltLeave}
                    className="card-3d-tilt bg-surface-container-lowest rounded-lg p-md border border-outline-variant flex flex-col gap-sm float-slow"
                  >
                    <div className="w-10 h-10 rounded-md bg-tertiary text-on-tertiary flex items-center justify-center icon-badge-3d">
                      <Compass className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="font-title text-title-md text-midnight-navy">Career Guidance</p>
                      <p className="font-body text-body-sm text-on-surface-variant">Streams &amp; Roadmaps</p>
                    </div>
                  </div>
                </div>

                <div className="mt-lg pt-md border-t border-outline-variant flex items-center justify-between gap-md">
                  <div className="flex items-center gap-sm">
                    <Users className="w-5 h-5 text-royal-blue" aria-hidden="true" />
                    <div>
                      <p className="font-label text-label-md text-midnight-navy">Separate Age Batches</p>
                      <p className="font-body text-body-sm text-on-surface-variant">10th vs 11th–12th</p>
                    </div>
                  </div>
                  <div className="glass-pill-3d px-md py-xs rounded-full">
                    <span className="font-label text-label-md text-primary tabular-nums">₹1,499 All-In</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. 4-Skill Bundle Grid */}
        <section id="skills" className="py-2xl lg:py-section-y bg-surface-container-low">
          <div className="max-w-6xl mx-auto px-md lg:px-xl">
            <div data-gsap-skills-head className="max-w-2xl mx-auto text-center mb-2xl flex flex-col gap-sm">
              <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-midnight-navy text-balance">
                1 Bundle • 4 Future-Ready Skills — No Choosing Needed
              </h2>
              <p className="font-body text-body-lg text-on-surface-variant text-pretty">
                Every student masters all four pillars in one cohesive 45-day live schedule, guided step-by-step by industry trainers.
              </p>
            </div>

            <div data-gsap-skills-grid className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-lg items-stretch">
              {[
                {
                  title: "Communication",
                  days: "Days 1–10",
                  daysColor: "text-primary",
                  bg: "from-royal-blue to-indigo-brand text-on-royal-blue",
                  icon: Mic,
                  items: [
                    "Speak with poise & zero stage fear",
                    "Crisp spoken clarity & active listening",
                    "Structured presentation & etiquette",
                  ],
                },
                {
                  title: "Soft Skills",
                  days: "Days 11–20",
                  daysColor: "text-secondary",
                  bg: "from-warm-amber to-amber-orange text-on-midnight-navy",
                  icon: Sparkles,
                  items: [
                    "Daily time management & focus habits",
                    "Practical leadership & teamwork drills",
                    "Growth mindset for exam resilience",
                  ],
                },
                {
                  title: "AI Training",
                  days: "Days 21–33",
                  daysColor: "text-indigo-brand",
                  bg: "from-indigo-brand to-royal-blue text-on-indigo-brand",
                  icon: Bot,
                  items: [
                    "Smart study prompts for faster revision",
                    "Safe, ethical AI tools for schoolwork",
                    "Build 2 real-world AI mini-projects",
                  ],
                },
                {
                  title: "Career Guidance",
                  days: "Days 34–42",
                  daysColor: "text-tertiary",
                  bg: "bg-tertiary text-on-tertiary",
                  icon: Compass,
                  items: [
                    "10th stream selection clarity",
                    "11th–12th college & entrance roadmaps",
                    "Emerging 2027+ career pathways",
                  ],
                },
              ].map((skill) => {
                const Icon = skill.icon;
                return (
                  <article
                    key={skill.title}
                    data-gsap-skill-card
                    onMouseMove={handleTiltMove}
                    onMouseLeave={handleTiltLeave}
                    className="card-3d-tilt spotlight-card bg-surface-container-lowest rounded-lg p-lg border border-outline-variant flex flex-col gap-md h-full"
                  >
                    <header className="flex flex-col items-start gap-sm">
                      <div className={`w-12 h-12 rounded-md bg-gradient-to-br ${skill.bg} flex items-center justify-center shrink-0 icon-badge-3d`}>
                        <Icon className="w-6 h-6" aria-hidden="true" />
                      </div>
                      <div>
                        <h3 className="font-title text-title-lg text-midnight-navy">{skill.title}</h3>
                        <p className={`font-body text-body-sm ${skill.daysColor}`}>{skill.days}</p>
                      </div>
                    </header>
                    <ul className="flex flex-col gap-sm text-on-surface-variant font-body text-body-md">
                      {skill.items.map((bullet) => (
                        <li key={bullet} className="flex items-start gap-xs">
                          <CheckCircle2 className="w-4 h-4 text-emerald-trust shrink-0 mt-1" aria-hidden="true" />
                          <span>{bullet}</span>
                        </li>
                      ))}
                    </ul>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* 4. 45-Day Roadmap + Batch Clarity */}
        <section id="plan" className="py-2xl lg:py-section-y bg-surface">
          <div className="max-w-6xl mx-auto px-md lg:px-xl flex flex-col gap-2xl">
            <div data-gsap-plan-head className="max-w-2xl mx-auto text-center flex flex-col gap-sm">
              <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-midnight-navy text-balance">
                Your 45-Day Structured Summer Roadmap
              </h2>
              <p className="font-body text-body-lg text-on-surface-variant text-pretty">
                A clear, predictable daily rhythm designed around school holidays — ending with a live capstone showcase.
              </p>
            </div>

            <div data-gsap-phases-grid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-md items-stretch">
              {PHASES.map((phase, idx) => {
                const Icon = phase.icon;
                const active = idx === selectedPhaseIdx;
                return (
                  <button
                    key={phase.pill}
                    data-gsap-phase-btn
                    type="button"
                    onClick={() => setSelectedPhaseIdx(idx)}
                    className={`text-left bg-surface-container-lowest rounded-lg p-md flex flex-col justify-between gap-sm transition-[border-color,box-shadow,transform] duration-200 ease-out hover:-translate-y-1 ${
                      active ? "border-2 border-primary shadow-md ring-2 ring-primary/15" : "border border-outline-variant shadow-sm hover:border-primary"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-xs">
                      <span className={`font-label text-label-sm px-sm py-xs rounded-full tabular-nums ${phase.badgeClass}`}>
                        {phase.pill}
                      </span>
                      <Icon className={`w-5 h-5 ${phase.iconColor}`} aria-hidden="true" />
                    </div>
                    <div>
                      <h3 className="font-title text-title-md text-midnight-navy">{phase.title.split(" ")[0]}</h3>
                      <p className="font-body text-body-sm text-on-surface-variant">{phase.short}</p>
                    </div>
                  </button>
                );
              })}
            </div>

            <div data-gsap-phase-detail-wrap>
              <div
                key={activePhase.pill}
                className="animate-in fade-in-0 slide-in-from-bottom-2 duration-300 bg-surface-container-low rounded-lg p-lg border border-outline-variant flex flex-col sm:flex-row items-start sm:items-center justify-between gap-md"
              >
                <div className="flex flex-col gap-xs">
                  <span className="font-label text-label-md text-primary tabular-nums">{activePhase.tag}</span>
                  <h3 className="font-title text-title-lg text-midnight-navy">{activePhase.title}</h3>
                  <p className="font-body text-body-md text-on-surface-variant">{activePhase.desc}</p>
                </div>
                <CalendarCheck className="w-8 h-8 text-primary shrink-0" aria-hidden="true" />
              </div>
            </div>

            <div data-gsap-batches className="grid grid-cols-1 md:grid-cols-2 gap-lg items-stretch">
              <article
                data-gsap-batch-card
                onMouseMove={handleTiltMove}
                onMouseLeave={handleTiltLeave}
                className="card-3d-tilt spotlight-card bg-surface-container-lowest rounded-xl p-xl border border-outline-variant flex flex-col justify-between gap-lg h-full"
              >
                <div className="flex flex-col gap-md">
                  <div className="flex items-center justify-between gap-sm">
                    <span className="font-label text-label-md px-md py-xs rounded-full bg-primary-container text-on-primary-container">
                      Class 10th Separate Batch
                    </span>
                    <School className="w-5 h-5 text-primary" aria-hidden="true" />
                  </div>
                  <h3 className="font-headline text-headline-md text-midnight-navy">Post-10th Stream &amp; Foundation Track</h3>
                  <p className="font-body text-body-md text-on-surface-variant">
                    Tailored for 14–16 year olds transitioning from board exams to senior secondary choices without peer pressure from older students.
                  </p>
                  <ul className="flex flex-col gap-sm text-on-surface font-body text-body-md">
                    <li className="flex items-center gap-sm">
                      <CheckCircle2 className="w-4 h-4 text-emerald-trust shrink-0" aria-hidden="true" />
                      <span>Science vs Commerce vs Humanities aptitude clarity</span>
                    </li>
                    <li className="flex items-center gap-sm">
                      <CheckCircle2 className="w-4 h-4 text-emerald-trust shrink-0" aria-hidden="true" />
                      <span>Board-level study habits &amp; safe AI homework workflows</span>
                    </li>
                    <li className="flex items-center gap-sm">
                      <CheckCircle2 className="w-4 h-4 text-emerald-trust shrink-0" aria-hidden="true" />
                      <span>Age-matched peer group for confident speaking</span>
                    </li>
                  </ul>
                </div>
              </article>

              <article
                data-gsap-batch-card
                onMouseMove={handleTiltMove}
                onMouseLeave={handleTiltLeave}
                className="card-3d-tilt spotlight-card glow-border-card bg-surface-container-lowest rounded-xl p-xl flex flex-col justify-between gap-lg h-full"
              >
                <div className="flex flex-col gap-md">
                  <div className="flex items-center justify-between gap-sm">
                    <span className="font-label text-label-md px-md py-xs rounded-full bg-secondary-container text-on-secondary-container">
                      Class 11th–12th Separate Batch
                    </span>
                    <Rocket className="w-5 h-5 text-secondary" aria-hidden="true" />
                  </div>
                  <h3 className="font-headline text-headline-md text-midnight-navy">College, Entrance &amp; Career Track</h3>
                  <p className="font-body text-body-md text-on-surface-variant">
                    Built for 16–18 year olds preparing for college admissions, competitive exams, and early portfolio projects.
                  </p>
                  <ul className="flex flex-col gap-sm text-on-surface font-body text-body-md">
                    <li className="flex items-center gap-sm">
                      <CheckCircle2 className="w-4 h-4 text-emerald-trust shrink-0" aria-hidden="true" />
                      <span>College degree &amp; entrance exam roadmap planning</span>
                    </li>
                    <li className="flex items-center gap-sm">
                      <CheckCircle2 className="w-4 h-4 text-emerald-trust shrink-0" aria-hidden="true" />
                      <span>Interview etiquette, SOP thinking &amp; AI productivity</span>
                    </li>
                    <li className="flex items-center gap-sm">
                      <CheckCircle2 className="w-4 h-4 text-emerald-trust shrink-0" aria-hidden="true" />
                      <span>Capstone mini-project ready for student portfolios</span>
                    </li>
                  </ul>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* 5. ₹49 Demo + Star Certificate Spotlight */}
        <section id="demo" className="py-2xl lg:py-section-y bg-surface-container-low overflow-hidden">
          <div data-gsap-demo-grid className="max-w-6xl mx-auto px-md lg:px-xl grid grid-cols-1 lg:grid-cols-2 gap-xl items-stretch">
            <article data-gsap-demo-left className="glass-showcase spotlight-card glow-border-card rounded-xl p-xl lg:p-2xl flex flex-col justify-between gap-xl h-full">
              <div className="flex flex-col gap-md">
                <div className="inline-flex items-center gap-xs px-md py-xs rounded-full bg-secondary-container text-on-secondary-container self-start">
                  <PlayCircle className="w-4 h-4" aria-hidden="true" />
                  <span className="font-label text-label-md tabular-nums">Weekend Live Trial • ₹49 Only</span>
                </div>

                <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-midnight-navy text-balance">
                  Not Sure Yet? Try a ₹49 Weekend Live Demo With Our Trainers
                </h2>

                <p className="font-body text-body-lg text-on-surface-variant text-pretty">
                  Sit together with your teen in a live 60-minute weekend session. Meet the mentors, see the 4-skill teaching style, and get your ₹49 credited back if you join the 45-Day Bundle.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row sm:flex-wrap items-start sm:items-center gap-md">
                <Link
                  to="/enroll?plan=demo"
                  className="cta-amber-3d cta-shimmer inline-flex items-center justify-center gap-sm px-lg py-md rounded-md text-on-warm-amber font-label text-label-lg"
                >
                  <span className="tabular-nums">Book ₹49 Weekend Live Demo</span>
                  <ArrowRight className="w-5 h-5" aria-hidden="true" />
                </Link>
                <span className="font-body text-body-sm text-on-surface-variant">100% adjustable against bundle fee</span>
              </div>
            </article>

            <article data-gsap-demo-right className="bg-midnight-navy text-on-midnight-navy rounded-xl p-xl lg:p-2xl shadow-xl flex flex-col justify-between gap-xl h-full relative overflow-hidden">
              <div className="flex flex-col gap-md relative z-10">
                <div className="flex items-center justify-between gap-md">
                  <div className="inline-flex items-center gap-xs px-md py-xs rounded-full bg-surface-container-lowest text-midnight-navy">
                    <Star className="w-4 h-4 text-amber-orange fill-amber-orange" aria-hidden="true" />
                    <span className="font-label text-label-md">Exclusive Recognition</span>
                  </div>

                  <div className="w-16 h-16 rounded-xl star-emblem-3d flex items-center justify-center float-slow shrink-0" aria-hidden="true">
                    <Star className="w-8 h-8 text-midnight-navy fill-midnight-navy" />
                  </div>
                </div>

                <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-on-midnight-navy text-balance">
                  Refer a Friend to Aadhyra Academy &amp; Unlock the Exclusive Star Certificate!
                </h2>

                <p className="font-body text-body-lg text-surface-container text-pretty">
                  Every student earns a verified 45-Day Completion Certificate. Students who invite a friend to join receive our distinguished Golden Star Referral Certificate for their academic portfolio.
                </p>
              </div>

              <footer className="flex flex-wrap items-center gap-md relative z-10">
                <Link
                  to="/enroll?plan=bundle"
                  className="cta-amber-3d cta-shimmer inline-flex items-center justify-center gap-sm px-lg py-md rounded-md text-on-warm-amber font-label text-label-lg"
                >
                  Unlock Star Certificate
                </Link>
              </footer>
            </article>
          </div>
        </section>

        {/* 6. Parent FAQs & WhatsApp Support */}
        <section id="faqs" className="py-2xl lg:py-section-y bg-surface">
          <div className="max-w-4xl mx-auto px-md lg:px-xl flex flex-col gap-2xl">
            <div data-gsap-faq-head className="text-center flex flex-col gap-sm">
              <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-midnight-navy text-balance">
                Questions Parents Ask Us Most
              </h2>
              <p className="font-body text-body-lg text-on-surface-variant">
                Clear answers on live schedules, class recordings, batch separation, and certification.
              </p>
            </div>

            <div data-gsap-faq-list>
              <AcademyAccordion
                defaultOpenId="faq-0"
                items={FAQS.map((item, i) => ({
                  id: `faq-${i}`,
                  question: item.q,
                  answer: item.a,
                }))}
              />
            </div>

            <div data-gsap-wa-banner className="bg-surface-container-low rounded-xl p-xl border border-outline-variant flex flex-col sm:flex-row items-center justify-between gap-lg">
              <div className="flex flex-col gap-xs text-center sm:text-left">
                <h3 className="font-title text-title-lg text-midnight-navy">Still deciding? Speak with our Admissions Team</h3>
                <p className="font-body text-body-md text-on-surface-variant">
                  Get batch timings, syllabus PDF, and parent guidance directly on WhatsApp.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setLeadSubmitted(false);
                  setLeadModalOpen(true);
                }}
                className="inline-flex items-center justify-center gap-sm px-xl py-md rounded-full bg-tertiary text-on-tertiary font-label text-label-lg shadow-md hover:-translate-y-0.5 hover:shadow-lg transition-transform duration-hover-lift ease-hover-lift shrink-0"
              >
                <MessageCircle className="w-5 h-5" aria-hidden="true" />
                <span>Questions? Chat with Admissions on WhatsApp</span>
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer data-gsap-footer className="bg-midnight-navy text-on-midnight-navy py-2xl border-t border-surface-container-high">
        <div className="max-w-6xl mx-auto px-md lg:px-xl flex flex-col gap-xl">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-lg">
            <div className="flex items-center gap-sm">
              <div className="w-10 h-10 rounded-md bg-gradient-to-br from-royal-blue to-indigo-brand flex items-center justify-center">
                <School className="w-5 h-5 text-on-royal-blue" aria-hidden="true" />
              </div>
              <div>
                <p className="font-title text-title-md text-on-midnight-navy">Aadhyra Academy</p>
                <p className="font-body text-body-sm text-surface-container">45-Day Live Summer Bundle • Class 10th, 11th &amp; 12th</p>
              </div>
            </div>

            <nav className="flex flex-wrap items-center gap-lg" aria-label="Footer Navigation">
              <a href="#skills" className="font-label text-label-md text-surface-container hover:text-on-midnight-navy transition-colors">
                4 Skills
              </a>
              <a href="#plan" className="font-label text-label-md text-surface-container hover:text-on-midnight-navy transition-colors">
                45-Day Plan
              </a>
              <a href="#demo" className="font-label text-label-md text-surface-container hover:text-on-midnight-navy transition-colors">
                ₹49 Live Demo
              </a>
              <a href="#faqs" className="font-label text-label-md text-surface-container hover:text-on-midnight-navy transition-colors">
                Parent FAQs
              </a>
            </nav>
          </div>

          <div className="pt-lg border-t border-on-surface-variant flex flex-col sm:flex-row items-center justify-between gap-sm text-center sm:text-left">
            <p className="font-body text-body-sm text-surface-container">Aadhyra Academy — An Initiative by Aadhyra Innovations</p>
            <p className="font-body text-body-sm text-surface-container">Razorpay Verified Payments • Live Interactive Batches Across India</p>
          </div>
        </div>
      </footer>

      <AcademyDialog
        open={leadModalOpen}
        onOpenChange={setLeadModalOpen}
        title="WhatsApp Admissions Support"
        description="Our counselor will message you on WhatsApp within 10 minutes with batch timings and syllabus details."
      >
        <form onSubmit={handleLeadSubmit} className="flex flex-col gap-md">
          <div className="flex flex-col gap-xs">
            <label htmlFor="studentClass" className="font-label text-label-md text-midnight-navy">
              Student Class
            </label>
            <select
              id="studentClass"
              value={leadClass}
              onChange={(e) => setLeadClass(e.target.value)}
              className="rounded-md border border-outline-variant px-md py-sm font-body text-body-md text-midnight-navy focus:border-primary focus:ring-primary"
            >
              <option>Class 10th (Separate Batch)</option>
              <option>Class 11th (Separate 11th–12th Batch)</option>
              <option>Class 12th (Separate 11th–12th Batch)</option>
            </select>
          </div>
          <div className="flex flex-col gap-xs">
            <label htmlFor="parentPhone" className="font-label text-label-md text-midnight-navy">
              Parent WhatsApp Number
            </label>
            <input
              id="parentPhone"
              type="tel"
              required
              value={leadPhone}
              onChange={(e) => setLeadPhone(e.target.value)}
              placeholder="+91 98765 43210"
              className="rounded-md border border-outline-variant px-md py-sm font-body text-body-md text-midnight-navy focus:border-primary focus:ring-primary"
            />
          </div>
          <button
            type="submit"
            disabled={leadSaving}
            className="cta-amber-3d cta-shimmer w-full py-md px-lg rounded-md font-label text-label-lg text-on-warm-amber disabled:opacity-60"
          >
            {leadSaving ? "Connecting..." : "Open WhatsApp & Request Details"}
          </button>
        </form>
        {leadSubmitted && (
          <p className="animate-in fade-in-0 zoom-in-95 duration-200 font-label text-label-md text-tertiary bg-tertiary-container p-md rounded-md text-center">
            Thank you! Our admissions team received your details.
          </p>
        )}
      </AcademyDialog>
    </div>
  );
};

export default LandingPage;
