export type StudentClass = "10th" | "11th" | "12th";
export type ClassGroup = "10th" | "11th_12th" | "demo";
export type PlanSlug = "summer-bundle" | "weekend-demo";
export type AcademyRole = "student" | "trainer" | "admin";
export type SessionPhase = "communication" | "soft-skills" | "ai" | "career" | "capstone";

export interface AcademyProfile {
  id: string;
  user_id: string;
  student_name: string;
  parent_name: string;
  student_class: StudentClass;
  mobile: string;
  city: string | null;
  my_referral_code: string;
}

export interface AcademyPlan {
  slug: PlanSlug;
  title: string;
  subtitle: string;
  price_inr: number;
  duration_label: string;
  is_active: boolean;
}

export interface AcademyBatch {
  id: string;
  code: string;
  name: string;
  class_group: ClassGroup;
  timing_label: string;
  slot_period: "morning" | "evening" | "weekend";
  trainer_name: string;
  max_seats: number;
  enrolled_count: number;
  start_date: string | null;
  is_active: boolean;
}

export interface AcademyEnrollment {
  id: string;
  user_id: string;
  plan_slug: PlanSlug;
  batch_id: string;
  referred_by_code: string | null;
  status: "pending" | "active" | "upgraded";
  activated_at: string | null;
  created_at: string;
}

export interface AcademySession {
  id: string;
  batch_id: string;
  day_number: number;
  phase: SessionPhase;
  title: string;
  session_date: string | null;
  recording_url: string | null;
  notes_url: string | null;
}

export interface AcademyCertificate {
  id: string;
  user_id: string;
  cert_type: "completion" | "star_referral";
  cert_code: string;
  status: "active" | "revoked";
  issued_at: string;
}

export function getClassGroupForStudent(studentClass: StudentClass): "10th" | "11th_12th" {
  return studentClass === "10th" ? "10th" : "11th_12th";
}

export function getClassGroupLabel(group: ClassGroup): string {
  if (group === "10th") return "Class 10th Batch";
  if (group === "11th_12th") return "Class 11th–12th Batch";
  return "Weekend Live Demo";
}
