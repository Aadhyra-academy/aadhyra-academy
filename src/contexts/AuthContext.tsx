import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import type { AcademyProfile, AcademyRole, StudentClass } from "@/types/academy";

interface SignUpPayload {
  email: string;
  password: string;
  studentName: string;
  parentName: string;
  studentClass: StudentClass;
  mobile: string;
}

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  profile: AcademyProfile | null;
  roles: AcademyRole[];
  primaryRole: AcademyRole;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signUp: (payload: SignUpPayload) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<AcademyProfile | null>(null);
  const [roles, setRoles] = useState<AcademyRole[]>([]);
  const [loading, setLoading] = useState(true);

  const loadUserDetails = useCallback(async (userId: string) => {
    if (!isSupabaseConfigured) return;

    const [{ data: profileData }, { data: roleRows }] = await Promise.all([
      supabase.from("profiles").select("*").eq("user_id", userId).maybeSingle(),
      supabase.from("user_roles").select("role").eq("user_id", userId),
    ]);

    setProfile((profileData as AcademyProfile | null) ?? null);
    const parsedRoles = (roleRows ?? [])
      .map((r: { role: string }) => r.role as AcademyRole)
      .filter((r): r is AcademyRole => r === "admin" || r === "trainer" || r === "student");
    setRoles(parsedRoles.length > 0 ? parsedRoles : ["student"]);
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    let mounted = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      const nextSession = data.session ?? null;
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      if (nextSession?.user) {
        loadUserDetails(nextSession.user.id).finally(() => {
          if (mounted) setLoading(false);
        });
      } else {
        setLoading(false);
      }
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      if (nextSession?.user) {
        loadUserDetails(nextSession.user.id);
      } else {
        setProfile(null);
        setRoles([]);
      }
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [loadUserDetails]);

  const signIn = async (email: string, password: string) => {
    if (!isSupabaseConfigured) {
      return { error: new Error("Configure VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local first.") };
    }
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    return { error: error ? new Error(error.message) : null };
  };

  const signUp = async (payload: SignUpPayload) => {
    if (!isSupabaseConfigured) {
      return { error: new Error("Configure VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local first.") };
    }
    const { error } = await supabase.auth.signUp({
      email: payload.email.trim(),
      password: payload.password,
      options: {
        data: {
          student_name: payload.studentName.trim(),
          parent_name: payload.parentName.trim(),
          student_class: payload.studentClass,
          mobile: payload.mobile.trim(),
        },
      },
    });
    return { error: error ? new Error(error.message) : null };
  };

  const signOut = async () => {
    if (isSupabaseConfigured) {
      await supabase.auth.signOut();
    }
    setUser(null);
    setSession(null);
    setProfile(null);
    setRoles([]);
  };

  const refreshProfile = async () => {
    if (user) {
      await loadUserDetails(user.id);
    }
  };

  const primaryRole: AcademyRole = roles.includes("admin")
    ? "admin"
    : roles.includes("trainer")
      ? "trainer"
      : "student";

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        profile,
        roles,
        primaryRole,
        loading,
        signIn,
        signUp,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
