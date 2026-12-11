import React, { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Calendar, CheckCircle2, Eye, EyeOff, Lock, Mail, MessageCircle, School, Star, UserPlus, Video } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import { gsapReveal, shouldRunGsapAnimations, useGSAP } from "@/lib/gsapAnimations";
import { buildWhatsAppUrl } from "@/lib/razorpay";
import type { StudentClass } from "@/types/academy";

const AuthPage: React.FC<{ defaultMode?: "signin" | "signup" }> = ({ defaultMode = "signin" }) => {
  const pageRef = useRef<HTMLDivElement>(null);
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, primaryRole, signIn, signUp } = useAuth();

  useGSAP(
    () => {
      if (!shouldRunGsapAnimations()) return;
      gsapReveal("[data-gsap-auth-chip]", {
        x: -18,
        opacity: 0,
        duration: 0.5,
        stagger: 0.09,
        ease: "power3.out",
      });
      gsapReveal("[data-gsap-auth-card]", {
        y: 20,
        opacity: 0,
        duration: 0.55,
        delay: 0.08,
        ease: "power3.out",
      });
    },
    { scope: pageRef },
  );

  const initialMode = searchParams.get("mode") === "signup" ? "signup" : defaultMode;
  const [mode, setMode] = useState<"signin" | "signup">(initialMode);

  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showLoginPw, setShowLoginPw] = useState(false);

  const [regStudent, setRegStudent] = useState("");
  const [regParent, setRegParent] = useState("");
  const [regClass, setRegClass] = useState<StudentClass>("10th");
  const [regPhone, setRegPhone] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [showRegPw, setShowRegPw] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    if (user) {
      navigate(primaryRole === "admin" || primaryRole === "trainer" ? "/admin" : "/dashboard", { replace: true });
    }
  }, [user, primaryRole, navigate]);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    const { error } = await signIn(loginEmail, loginPassword);
    if (error) {
      setFeedback({ type: "err", text: error.message });
      setSubmitting(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    const { error } = await signUp({
      email: regEmail,
      password: regPassword,
      studentName: regStudent,
      parentName: regParent,
      studentClass: regClass,
      mobile: regPhone,
    });
    if (error) {
      setFeedback({ type: "err", text: error.message });
    } else {
      setFeedback({ type: "ok", text: "Student account created! Check your email if verification is enabled or continue to dashboard." });
    }
    setSubmitting(false);
  };

  const handleForgotPassword = async () => {
    if (!loginEmail.trim()) {
      setFeedback({ type: "err", text: "Enter your registered email address first to reset your password." });
      return;
    }
    if (!isSupabaseConfigured) {
      setFeedback({ type: "err", text: "Supabase is not configured yet." });
      return;
    }
    const { error } = await supabase.auth.resetPasswordForEmail(loginEmail.trim(), {
      redirectTo: `${window.location.origin}/login`,
    });
    if (error) {
      setFeedback({ type: "err", text: error.message });
    } else {
      setFeedback({ type: "ok", text: "Password reset link sent to your registered email." });
    }
  };

  return (
    <div ref={pageRef} className="min-h-screen grid grid-cols-1 lg:grid-cols-12">
      {/* LEFT PANEL */}
      <aside className="lg:col-span-5 navy-showcase-bg text-on-midnight-navy p-lg sm:p-xl lg:p-2xl flex flex-col justify-between gap-2xl">
        <div className="flex items-center justify-between gap-md">
          <Link to="/" className="flex items-center gap-sm rounded-md">
            <div className="w-10 h-10 rounded-md bg-gradient-to-br from-royal-blue to-indigo-brand flex items-center justify-center icon-badge-3d shrink-0">
              <School className="w-5 h-5 text-on-royal-blue" aria-hidden="true" />
            </div>
            <div className="flex flex-col">
              <span className="font-title text-title-md text-on-midnight-navy leading-none">Aadhyra Academy</span>
              <span className="font-label text-label-sm text-surface-container">My Classes Portal</span>
            </div>
          </Link>

          <Link to="/" className="inline-flex items-center gap-xs px-sm py-xs rounded-md text-surface-container hover:text-on-midnight-navy transition-colors">
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span className="font-label text-label-md">Home</span>
          </Link>
        </div>

        <div className="flex flex-col gap-xl my-auto">
          <div className="flex flex-col gap-sm">
            <span className="font-label text-label-md text-warm-amber">Class 10th, 11th &amp; 12th</span>
            <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-on-midnight-navy text-balance">
              Your 45-Day Live Classroom Awaits.
            </h1>
            <p className="font-body text-body-md text-surface-container text-pretty">
              Join today&apos;s live trainer session, replay HD recordings, and track your completion &amp; star referral certificates.
            </p>
          </div>

          <div className="flex flex-col gap-md">
            <div data-gsap-auth-chip className="dark-glass-chip rounded-lg p-md flex items-center justify-between gap-md float-slow">
              <div className="flex items-center gap-md">
                <div className="w-10 h-10 rounded-md bg-tertiary-container text-on-tertiary-container flex items-center justify-center shrink-0">
                  <Video className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-label text-label-md text-on-midnight-navy">Live Class Today • 5:30 PM</p>
                  <p className="font-body text-body-sm text-surface-container">Zoom Link Ready</p>
                </div>
              </div>
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-trust live-dot-pulse shrink-0" aria-hidden="true" />
            </div>

            <div data-gsap-auth-chip className="dark-glass-chip rounded-lg p-md flex items-center justify-between gap-md float-delayed">
              <div className="flex items-center gap-md">
                <div className="w-10 h-10 rounded-md bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                  <Calendar className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-label text-label-md text-on-midnight-navy tabular-nums">18 / 45 Days Attended</p>
                  <p className="font-body text-body-sm text-surface-container">AI Training &amp; Soft Skills Active</p>
                </div>
              </div>
              <span className="font-label text-label-sm px-sm py-xs rounded-full bg-primary-container text-on-primary-container tabular-nums">40%</span>
            </div>

            <div data-gsap-auth-chip className="dark-glass-chip rounded-lg p-md flex items-center gap-md float-slow">
              <div className="w-10 h-10 rounded-md star-emblem-3d flex items-center justify-center shrink-0">
                <Star className="w-5 h-5 text-midnight-navy fill-midnight-navy" aria-hidden="true" />
              </div>
              <div>
                <p className="font-label text-label-md text-warm-amber">Star Referral Certificate Unlocked!</p>
                <p className="font-body text-body-sm text-surface-container">1 friend joined • Golden Star added</p>
              </div>
            </div>
          </div>
        </div>

        <p className="font-body text-body-sm text-surface-container">
          Separate live batches for Class 10th and Class 11th–12th • Recordings uploaded within 2 hours
        </p>
      </aside>

      {/* RIGHT PANEL */}
      <main className="lg:col-span-7 flex items-center justify-center p-md sm:p-xl lg:p-2xl bg-surface">
        <div className="w-full max-w-md flex flex-col gap-lg">
          <div data-gsap-auth-card className="bg-surface-container-lowest rounded-xl p-lg sm:p-xl border border-outline-variant shadow-xl flex flex-col gap-lg">
            <div className="grid grid-cols-2 gap-xs p-xs rounded-lg bg-surface-container-low border border-outline-variant" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={mode === "signin"}
                onClick={() => {
                  setMode("signin");
                  setFeedback(null);
                }}
                className={`py-sm px-md rounded-md font-label text-label-md transition-all ${
                  mode === "signin" ? "bg-surface-container-lowest text-midnight-navy shadow-sm" : "text-on-surface-variant hover:text-midnight-navy"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "signup"}
                onClick={() => {
                  setMode("signup");
                  setFeedback(null);
                }}
                className={`py-sm px-md rounded-md font-label text-label-md transition-all ${
                  mode === "signup" ? "bg-surface-container-lowest text-midnight-navy shadow-sm" : "text-on-surface-variant hover:text-midnight-navy"
                }`}
              >
                Create Account
              </button>
            </div>

            {mode === "signin" ? (
              <form onSubmit={handleSignIn} className="auth-panel-fade flex flex-col gap-md">
                <div>
                  <h2 className="font-headline text-headline-md text-midnight-navy">Welcome Back</h2>
                  <p className="font-body text-body-sm text-on-surface-variant">Sign in with your student or parent credentials.</p>
                </div>

                <div className="flex flex-col gap-xs">
                  <label htmlFor="loginEmail" className="font-label text-label-md text-midnight-navy">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                    <input
                      id="loginEmail"
                      type="email"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="student@example.com"
                      className="w-full pl-10 pr-md py-sm rounded-md border border-outline-variant bg-surface text-on-surface font-body text-body-md focus:border-primary focus:ring-primary"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-xs">
                  <div className="flex items-center justify-between gap-sm">
                    <label htmlFor="loginPassword" className="font-label text-label-md text-midnight-navy">
                      Password
                    </label>
                    <button type="button" onClick={handleForgotPassword} className="font-label text-label-sm text-primary hover:underline">
                      Forgot Password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                    <input
                      id="loginPassword"
                      type={showLoginPw ? "text" : "password"}
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full pl-10 pr-12 py-sm rounded-md border border-outline-variant bg-surface text-on-surface font-body text-body-md focus:border-primary focus:ring-primary"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPw((v) => !v)}
                      aria-label="Toggle password visibility"
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-primary"
                    >
                      {showLoginPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="cta-amber-3d cta-shimmer w-full mt-xs inline-flex items-center justify-center gap-sm px-lg py-md rounded-md text-on-warm-amber font-label text-label-lg disabled:opacity-60"
                >
                  <span>{submitting ? "Signing In..." : "Sign In to My Classes"}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </form>
            ) : (
              <form onSubmit={handleSignUp} className="auth-panel-fade flex flex-col gap-sm">
                <div className="mb-xs">
                  <h2 className="font-headline text-headline-md text-midnight-navy">Create Student Account</h2>
                  <p className="font-body text-body-sm text-on-surface-variant">Set up access for Class 10th, 11th, or 12th live batches.</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-sm">
                  <div className="flex flex-col gap-xs">
                    <label htmlFor="regStudent" className="font-label text-label-md text-midnight-navy">
                      Student Name
                    </label>
                    <input
                      id="regStudent"
                      type="text"
                      required
                      value={regStudent}
                      onChange={(e) => setRegStudent(e.target.value)}
                      placeholder="Aarav Sharma"
                      className="w-full px-md py-sm rounded-md border border-outline-variant bg-surface text-on-surface font-body text-body-md focus:border-primary focus:ring-primary"
                    />
                  </div>
                  <div className="flex flex-col gap-xs">
                    <label htmlFor="regParent" className="font-label text-label-md text-midnight-navy">
                      Parent Name
                    </label>
                    <input
                      id="regParent"
                      type="text"
                      required
                      value={regParent}
                      onChange={(e) => setRegParent(e.target.value)}
                      placeholder="Rajesh Sharma"
                      className="w-full px-md py-sm rounded-md border border-outline-variant bg-surface text-on-surface font-body text-body-md focus:border-primary focus:ring-primary"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-sm">
                  <div className="flex flex-col gap-xs">
                    <label htmlFor="regClass" className="font-label text-label-md text-midnight-navy">
                      Class
                    </label>
                    <select
                      id="regClass"
                      value={regClass}
                      onChange={(e) => setRegClass(e.target.value as StudentClass)}
                      className="w-full px-md py-sm rounded-md border border-outline-variant bg-surface text-on-surface font-body text-body-md focus:border-primary focus:ring-primary"
                    >
                      <option value="10th">Class 10th</option>
                      <option value="11th">Class 11th</option>
                      <option value="12th">Class 12th</option>
                    </select>
                  </div>
                  <div className="flex flex-col gap-xs">
                    <label htmlFor="regPhone" className="font-label text-label-md text-midnight-navy">
                      WhatsApp Mobile
                    </label>
                    <input
                      id="regPhone"
                      type="tel"
                      required
                      value={regPhone}
                      onChange={(e) => setRegPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="w-full px-md py-sm rounded-md border border-outline-variant bg-surface text-on-surface font-body text-body-md tabular-nums focus:border-primary focus:ring-primary"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-xs">
                  <label htmlFor="regEmail" className="font-label text-label-md text-midnight-navy">
                    Email Address
                  </label>
                  <input
                    id="regEmail"
                    type="email"
                    required
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="parent@example.com"
                    className="w-full px-md py-sm rounded-md border border-outline-variant bg-surface text-on-surface font-body text-body-md focus:border-primary focus:ring-primary"
                  />
                </div>

                <div className="flex flex-col gap-xs">
                  <label htmlFor="regPassword" className="font-label text-label-md text-midnight-navy">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="regPassword"
                      type={showRegPw ? "text" : "password"}
                      required
                      minLength={6}
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="w-full px-md pr-12 py-sm rounded-md border border-outline-variant bg-surface text-on-surface font-body text-body-md focus:border-primary focus:ring-primary"
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPw((v) => !v)}
                      aria-label="Toggle password visibility"
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-primary"
                    >
                      {showRegPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="cta-amber-3d cta-shimmer w-full mt-xs inline-flex items-center justify-center gap-sm px-lg py-md rounded-md text-on-warm-amber font-label text-label-lg disabled:opacity-60"
                >
                  <span>{submitting ? "Creating Account..." : "Create Student Account"}</span>
                  <UserPlus className="w-4 h-4" aria-hidden="true" />
                </button>
              </form>
            )}

            {feedback && (
              <div
                className={`rounded-lg p-md flex items-center gap-sm font-body text-body-sm ${
                  feedback.type === "ok"
                    ? "bg-tertiary-container text-on-tertiary-container"
                    : "bg-secondary-container text-on-secondary-container"
                }`}
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{feedback.text}</span>
              </div>
            )}

            <div className="pt-md border-t border-outline-variant flex items-center justify-center gap-xs text-center">
              <span className="font-body text-body-sm text-on-surface-variant">Need help logging in?</span>
              <a
                href={buildWhatsAppUrl("Hi Aadhyra Academy! I need help logging into my student portal.")}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-xs font-label text-label-md text-tertiary hover:underline"
              >
                <MessageCircle className="w-4 h-4" aria-hidden="true" />
                <span>Chat on WhatsApp</span>
              </a>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default AuthPage;
