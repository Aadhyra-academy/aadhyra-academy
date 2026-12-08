-- ==============================================================================
-- Aadhyra Academy Initial Schema
-- Target: Fresh isolated Supabase project (aadhyra-academy-dev / prod)
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ------------------------------------------------------------------------------
-- 1. ROLE & TIMESTAMP HELPERS
-- ------------------------------------------------------------------------------

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'app_role') THEN
    CREATE TYPE public.app_role AS ENUM ('student', 'trainer', 'admin');
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TABLE IF NOT EXISTS public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL DEFAULT 'student',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  );
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT public.has_role(auth.uid(), 'admin'::public.app_role);
$$;

CREATE OR REPLACE FUNCTION public.is_trainer_or_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT public.has_role(auth.uid(), 'admin'::public.app_role)
      OR public.has_role(auth.uid(), 'trainer'::public.app_role);
$$;

DROP POLICY IF EXISTS "Users can view own roles" ON public.user_roles;
CREATE POLICY "Users can view own roles"
  ON public.user_roles FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.is_admin());

REVOKE ALL ON public.user_roles FROM PUBLIC;
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;

-- ------------------------------------------------------------------------------
-- 2. STUDENT & PARENT PROFILES (WITH AUTO REFERRAL CODE)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  student_name TEXT NOT NULL DEFAULT 'Student',
  parent_name TEXT NOT NULL DEFAULT '',
  student_class TEXT NOT NULL DEFAULT '10th' CHECK (student_class IN ('10th', '11th', '12th')),
  mobile TEXT NOT NULL DEFAULT '',
  city TEXT,
  my_referral_code TEXT NOT NULL UNIQUE DEFAULT (
    'ACAD-REF-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6))
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS update_profiles_updated_at ON public.profiles;
CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP POLICY IF EXISTS "Users can view own profile or admin/trainer" ON public.profiles;
CREATE POLICY "Users can view own profile or admin/trainer"
  ON public.profiles FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.is_trainer_or_admin());

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

REVOKE ALL ON public.profiles FROM PUBLIC;
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;

-- Safe auth signup trigger (never trusts client-sent role metadata)
CREATE OR REPLACE FUNCTION public.handle_new_academy_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_class TEXT;
BEGIN
  v_class := CASE
    WHEN NEW.raw_user_meta_data ->> 'student_class' IN ('10th', '11th', '12th')
      THEN NEW.raw_user_meta_data ->> 'student_class'
    ELSE '10th'
  END;

  INSERT INTO public.profiles (user_id, student_name, parent_name, student_class, mobile)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(trim(NEW.raw_user_meta_data ->> 'student_name'), ''), 'Student'),
    COALESCE(trim(NEW.raw_user_meta_data ->> 'parent_name'), ''),
    v_class,
    COALESCE(trim(NEW.raw_user_meta_data ->> 'mobile'), '')
  )
  ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'student'::public.app_role)
  ON CONFLICT (user_id, role) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created_academy ON auth.users;
CREATE TRIGGER on_auth_user_created_academy
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_academy_user();

-- ------------------------------------------------------------------------------
-- 3. PLANS & AGE-SEPARATED BATCHES
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.academy_plans (
  slug TEXT PRIMARY KEY CHECK (slug IN ('summer-bundle', 'weekend-demo')),
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL,
  price_inr INTEGER NOT NULL CHECK (price_inr >= 1),
  duration_label TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.academy_plans ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view active plans" ON public.academy_plans;
CREATE POLICY "Public can view active plans"
  ON public.academy_plans FOR SELECT
  USING (is_active = true OR public.is_admin());

DROP POLICY IF EXISTS "Admins manage plans" ON public.academy_plans;
CREATE POLICY "Admins manage plans"
  ON public.academy_plans FOR ALL TO authenticated
  USING (public.is_admin());

REVOKE ALL ON public.academy_plans FROM PUBLIC;
GRANT SELECT ON public.academy_plans TO anon, authenticated;
GRANT ALL ON public.academy_plans TO service_role;

CREATE TABLE IF NOT EXISTS public.academy_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  class_group TEXT NOT NULL CHECK (class_group IN ('10th', '11th_12th', 'demo')),
  timing_label TEXT NOT NULL,
  slot_period TEXT NOT NULL CHECK (slot_period IN ('morning', 'evening', 'weekend')),
  trainer_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  trainer_name TEXT NOT NULL DEFAULT 'Aadhyra Senior Trainer',
  max_seats INTEGER NOT NULL DEFAULT 100 CHECK (max_seats > 0),
  enrolled_count INTEGER NOT NULL DEFAULT 0 CHECK (enrolled_count >= 0),
  start_date DATE,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.academy_batches ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS update_academy_batches_updated_at ON public.academy_batches;
CREATE TRIGGER update_academy_batches_updated_at
  BEFORE UPDATE ON public.academy_batches
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP POLICY IF EXISTS "Public can view active batches" ON public.academy_batches;
CREATE POLICY "Public can view active batches"
  ON public.academy_batches FOR SELECT
  USING (is_active = true OR public.is_trainer_or_admin());

DROP POLICY IF EXISTS "Admins manage batches" ON public.academy_batches;
CREATE POLICY "Admins manage batches"
  ON public.academy_batches FOR ALL TO authenticated
  USING (public.is_admin());

REVOKE ALL ON public.academy_batches FROM PUBLIC;
GRANT SELECT ON public.academy_batches TO anon, authenticated;
GRANT ALL ON public.academy_batches TO service_role;

-- Separate table for private Zoom/Meet URLs (hidden from unpaid visitors)
CREATE TABLE IF NOT EXISTS public.academy_batch_links (
  batch_id UUID PRIMARY KEY REFERENCES public.academy_batches(id) ON DELETE CASCADE,
  meeting_url TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.academy_batch_links ENABLE ROW LEVEL SECURITY;

-- ------------------------------------------------------------------------------
-- 4. ENROLLMENTS, PAYMENTS, REFERRALS & CERTIFICATES
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.academy_enrollments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  plan_slug TEXT NOT NULL REFERENCES public.academy_plans(slug),
  batch_id UUID NOT NULL REFERENCES public.academy_batches(id),
  referred_by_code TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'upgraded')),
  activated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, plan_slug)
);

ALTER TABLE public.academy_enrollments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users view own enrollments or trainer/admin" ON public.academy_enrollments;
CREATE POLICY "Users view own enrollments or trainer/admin"
  ON public.academy_enrollments FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.is_trainer_or_admin());

DROP POLICY IF EXISTS "Admins manage enrollments" ON public.academy_enrollments;
CREATE POLICY "Admins manage enrollments"
  ON public.academy_enrollments FOR ALL TO authenticated
  USING (public.is_admin());

REVOKE ALL ON public.academy_enrollments FROM PUBLIC;
GRANT SELECT ON public.academy_enrollments TO authenticated;
GRANT ALL ON public.academy_enrollments TO service_role;

-- Now attach private meeting_url RLS referencing academy_enrollments
DROP POLICY IF EXISTS "Enrolled students or trainers view meeting links" ON public.academy_batch_links;
CREATE POLICY "Enrolled students or trainers view meeting links"
  ON public.academy_batch_links FOR SELECT TO authenticated
  USING (
    public.is_trainer_or_admin()
    OR EXISTS (
      SELECT 1 FROM public.academy_enrollments e
      WHERE e.batch_id = academy_batch_links.batch_id
        AND e.user_id = auth.uid()
        AND e.status = 'active'
    )
  );

DROP POLICY IF EXISTS "Trainers and admins update meeting links" ON public.academy_batch_links;
CREATE POLICY "Trainers and admins update meeting links"
  ON public.academy_batch_links FOR ALL TO authenticated
  USING (public.is_trainer_or_admin())
  WITH CHECK (public.is_trainer_or_admin());

REVOKE ALL ON public.academy_batch_links FROM PUBLIC;
GRANT SELECT, INSERT, UPDATE ON public.academy_batch_links TO authenticated;
GRANT ALL ON public.academy_batch_links TO service_role;

CREATE TABLE IF NOT EXISTS public.academy_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  enrollment_id UUID NOT NULL REFERENCES public.academy_enrollments(id) ON DELETE CASCADE,
  plan_slug TEXT NOT NULL REFERENCES public.academy_plans(slug),
  amount_inr INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'INR',
  razorpay_order_id TEXT NOT NULL UNIQUE,
  razorpay_payment_id TEXT UNIQUE,
  razorpay_signature TEXT,
  status TEXT NOT NULL DEFAULT 'created' CHECK (status IN ('created', 'paid', 'failed')),
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.academy_payments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users view own payments or admin" ON public.academy_payments;
CREATE POLICY "Users view own payments or admin"
  ON public.academy_payments FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.is_admin());

REVOKE ALL ON public.academy_payments FROM PUBLIC;
GRANT SELECT ON public.academy_payments TO authenticated;
GRANT ALL ON public.academy_payments TO service_role;

CREATE TABLE IF NOT EXISTS public.academy_referrals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  referred_user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  enrollment_id UUID NOT NULL REFERENCES public.academy_enrollments(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (referrer_user_id <> referred_user_id)
);

ALTER TABLE public.academy_referrals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users view own referrals or admin" ON public.academy_referrals;
CREATE POLICY "Users view own referrals or admin"
  ON public.academy_referrals FOR SELECT TO authenticated
  USING (auth.uid() = referrer_user_id OR auth.uid() = referred_user_id OR public.is_admin());

REVOKE ALL ON public.academy_referrals FROM PUBLIC;
GRANT SELECT ON public.academy_referrals TO authenticated;
GRANT ALL ON public.academy_referrals TO service_role;

CREATE TABLE IF NOT EXISTS public.academy_certificates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  cert_type TEXT NOT NULL CHECK (cert_type IN ('completion', 'star_referral')),
  cert_code TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked')),
  issued_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, cert_type)
);

ALTER TABLE public.academy_certificates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public verify active certificates or view own" ON public.academy_certificates;
CREATE POLICY "Public verify active certificates or view own"
  ON public.academy_certificates FOR SELECT
  USING (status = 'active' OR auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "Admins manage certificates" ON public.academy_certificates;
CREATE POLICY "Admins manage certificates"
  ON public.academy_certificates FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

REVOKE ALL ON public.academy_certificates FROM PUBLIC;
GRANT SELECT ON public.academy_certificates TO anon, authenticated;
GRANT ALL ON public.academy_certificates TO service_role;

-- ------------------------------------------------------------------------------
-- 5. SESSIONS, RECORDINGS, ATTENDANCE & DEMO LEADS
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.academy_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id UUID NOT NULL REFERENCES public.academy_batches(id) ON DELETE CASCADE,
  day_number INTEGER NOT NULL CHECK (day_number BETWEEN 1 AND 45),
  phase TEXT NOT NULL CHECK (phase IN ('communication', 'soft-skills', 'ai', 'career', 'capstone')),
  title TEXT NOT NULL,
  session_date DATE,
  recording_url TEXT,
  notes_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (batch_id, day_number)
);

ALTER TABLE public.academy_sessions ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS update_academy_sessions_updated_at ON public.academy_sessions;
CREATE TRIGGER update_academy_sessions_updated_at
  BEFORE UPDATE ON public.academy_sessions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP POLICY IF EXISTS "Enrolled students or trainers view sessions" ON public.academy_sessions;
CREATE POLICY "Enrolled students or trainers view sessions"
  ON public.academy_sessions FOR SELECT TO authenticated
  USING (
    public.is_trainer_or_admin()
    OR EXISTS (
      SELECT 1 FROM public.academy_enrollments e
      WHERE e.batch_id = academy_sessions.batch_id
        AND e.user_id = auth.uid()
        AND e.status = 'active'
    )
  );

DROP POLICY IF EXISTS "Trainers and admins manage sessions" ON public.academy_sessions;
CREATE POLICY "Trainers and admins manage sessions"
  ON public.academy_sessions FOR ALL TO authenticated
  USING (public.is_trainer_or_admin())
  WITH CHECK (public.is_trainer_or_admin());

REVOKE ALL ON public.academy_sessions FROM PUBLIC;
GRANT SELECT, INSERT, UPDATE ON public.academy_sessions TO authenticated;
GRANT ALL ON public.academy_sessions TO service_role;

CREATE TABLE IF NOT EXISTS public.academy_attendance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  session_id UUID NOT NULL REFERENCES public.academy_sessions(id) ON DELETE CASCADE,
  attended_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, session_id)
);

ALTER TABLE public.academy_attendance ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users view own attendance or trainer/admin" ON public.academy_attendance;
CREATE POLICY "Users view own attendance or trainer/admin"
  ON public.academy_attendance FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.is_trainer_or_admin());

REVOKE ALL ON public.academy_attendance FROM PUBLIC;
GRANT SELECT ON public.academy_attendance TO authenticated;
GRANT ALL ON public.academy_attendance TO service_role;

CREATE TABLE IF NOT EXISTS public.academy_leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_class TEXT NOT NULL,
  parent_phone TEXT NOT NULL,
  source_context TEXT NOT NULL DEFAULT 'landing_modal',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.academy_leads ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can submit lead" ON public.academy_leads;
CREATE POLICY "Anyone can submit lead"
  ON public.academy_leads FOR INSERT
  WITH CHECK (length(trim(parent_phone)) >= 6);

DROP POLICY IF EXISTS "Admins view leads" ON public.academy_leads;
CREATE POLICY "Admins view leads"
  ON public.academy_leads FOR SELECT TO authenticated
  USING (public.is_trainer_or_admin());

REVOKE ALL ON public.academy_leads FROM PUBLIC;
GRANT INSERT ON public.academy_leads TO anon, authenticated;
GRANT SELECT ON public.academy_leads TO authenticated;
GRANT ALL ON public.academy_leads TO service_role;

-- ------------------------------------------------------------------------------
-- 6. SECURITY DEFINER RPCS (ATTENDANCE + ATOMIC SEAT INCREMENT)
-- ------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.mark_session_attended(p_session_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_batch_id UUID;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;

  SELECT batch_id INTO v_batch_id FROM public.academy_sessions WHERE id = p_session_id;
  IF v_batch_id IS NULL THEN
    RETURN FALSE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.academy_enrollments
    WHERE user_id = v_uid AND batch_id = v_batch_id AND status = 'active'
  ) THEN
    RAISE EXCEPTION 'not_enrolled_in_batch' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.academy_attendance (user_id, session_id)
  VALUES (v_uid, p_session_id)
  ON CONFLICT (user_id, session_id) DO NOTHING;

  RETURN TRUE;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.mark_session_attended(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_session_attended(UUID) TO authenticated;

-- ------------------------------------------------------------------------------
-- 7. SEED PLANS & DEFAULT 10TH / 11TH-12TH / DEMO BATCHES
-- ------------------------------------------------------------------------------

INSERT INTO public.academy_plans (slug, title, subtitle, price_inr, duration_label) VALUES
  ('summer-bundle', '45-Day Summer Bundle — All 4 Skills', 'Communication, Soft Skills, AI Training & Career Guidance', 1499, '45 Days Live'),
  ('weekend-demo', 'Weekend Live Demo Session', 'Live trainer trial — 100% adjustable against bundle fee', 49, '60-Min Weekend Demo')
ON CONFLICT (slug) DO UPDATE SET
  title = EXCLUDED.title,
  subtitle = EXCLUDED.subtitle,
  price_inr = EXCLUDED.price_inr,
  duration_label = EXCLUDED.duration_label;

INSERT INTO public.academy_batches (code, name, class_group, timing_label, slot_period, trainer_name, max_seats, enrolled_count) VALUES
  ('10TH-MORN-A', 'Class 10th • Morning Batch A', '10th', '10:00 AM – 11:00 AM', 'morning', 'Vikram Sethi', 100, 0),
  ('10TH-EVE-B', 'Class 10th • Evening Batch B', '10th', '5:30 PM – 6:30 PM', 'evening', 'Ananya Rao', 100, 0),
  ('11_12-MORN-A', 'Class 11th–12th • Morning Batch A', '11th_12th', '10:00 AM – 11:00 AM', 'morning', 'Meera Kulkarni', 100, 0),
  ('11_12-EVE-B', 'Class 11th–12th • Evening Batch B', '11th_12th', '5:30 PM – 6:30 PM', 'evening', 'Rohan Deshmukh', 100, 0),
  ('DEMO-WEEKEND-1', 'Weekend Live Demo • Saturday 5:00 PM', 'demo', 'Saturday 5:00 PM – 6:00 PM', 'weekend', 'Aadhyra Lead Mentor', 250, 0)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.academy_batch_links (batch_id, meeting_url)
SELECT id, ''
FROM public.academy_batches
ON CONFLICT (batch_id) DO NOTHING;
