import { createContext, useContext, useEffect, useRef, useState, ReactNode } from "react";
import { User, Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { syncProfileFromAuthUser } from "@/lib/devoteeProfile";

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  signUp: (email: string, password: string, fullName?: string) => Promise<{ error: Error | null }>;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const syncedUserIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const syncAuthState = (nextSession: Session | null) => {
      setSession((prev) =>
        prev?.access_token === nextSession?.access_token &&
        prev?.refresh_token === nextSession?.refresh_token
          ? prev
          : nextSession
      );

      const nextUser = nextSession?.user ?? null;
      setUser((prev) => {
        if (!prev && !nextUser) return prev;
        if (
          prev &&
          nextUser &&
          prev.id === nextUser.id &&
          prev.email === nextUser.email &&
          prev.updated_at === nextUser.updated_at &&
          prev.role === nextUser.role &&
          JSON.stringify(prev.user_metadata || {}) === JSON.stringify(nextUser.user_metadata || {})
        ) {
          // Keep the existing user reference across TOKEN_REFRESHED / window focus
          // so layout guards and forms do not flicker or reset.
          return prev;
        }
        return nextUser;
      });
      if (nextUser?.id && !syncedUserIdsRef.current.has(nextUser.id)) {
        syncedUserIdsRef.current.add(nextUser.id);
        void syncProfileFromAuthUser(nextUser);
      }
      setLoading(false);
    };

    // Set up auth state listener FIRST
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        syncAuthState(nextSession);
      }
    );

    // THEN check for existing session
    supabase.auth.getSession().then(({ data: { session: existingSession } }) => {
      syncAuthState(existingSession);
    });

    return () => subscription.unsubscribe();
  }, []);

  const signUp = async (email: string, password: string, fullName?: string) => {
    const redirectUrl = `${window.location.origin}/`;
    
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: redirectUrl,
        data: {
          full_name: fullName,
        },
      },
    });
    if (!error) {
      try {
        // Fire-and-forget welcome email via Edge Function
        await supabase.functions.invoke("send-welcome-email", {
          body: { email, fullName },
        });
      } catch (err) {
        // don't block signup on email failure
        console.warn("send-welcome-email failed:", err);
      }
    }

    return { error };
  };

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    return { error };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider value={{ user, session, loading, signUp, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    return { user: null, session: null, loading: false, signUp: async () => ({ error: null }), signIn: async () => ({ error: null }), signOut: async () => undefined } as AuthContextType;
  }
  return context;
};
