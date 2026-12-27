import { createContext, useContext, useEffect, useState, useRef, ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { User, Session } from "@supabase/supabase-js";

type AppRole = "super_admin" | "content_manager" | "seo_manager" | "lead_manager" | "editor" | "admin" | "user";

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  roles: AppRole[];
  isAdmin: boolean;
  hasRole: (role: AppRole) => boolean;
  refreshRoles: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signUp: (email: string, password: string, displayName?: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [roles, setRoles] = useState<AppRole[]>([]);
  const rolesLoaded = useRef(false);
  const currentUserId = useRef<string | null>(null);

  const fetchRoles = async (userId: string): Promise<AppRole[]> => {
    try {
      const { data, error } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", userId);
      if (error) {
        console.error("Failed to fetch roles:", error.message);
        return [];
      }
      const fetchedRoles = (data || []).map((r) => r.role as AppRole);
      setRoles(fetchedRoles);
      rolesLoaded.current = true;
      return fetchedRoles;
    } catch (err) {
      console.error("Exception fetching roles:", err);
      return [];
    }
  };

  const refreshRoles = async () => {
    if (user) {
      await fetchRoles(user.id);
    }
  };

  useEffect(() => {
    // Set up auth state listener FIRST
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setSession(session);
        setUser(session?.user ?? null);
        
        if (session?.user) {
          if (currentUserId.current !== session.user.id) {
            currentUserId.current = session.user.id;
            setRoles([]);
            rolesLoaded.current = false;
            setLoading(true);
          }
          // Use setTimeout to avoid potential Supabase client deadlock
          // where onAuthStateChange callback blocks the client
          setTimeout(() => {
            fetchRoles(session.user.id).then(() => {
              setLoading(false);
            });
          }, 0);
        } else {
          currentUserId.current = null;
          setRoles([]);
          rolesLoaded.current = false;
          setLoading(false);
        }
      }
    );

    // Then get initial session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        fetchRoles(session.user.id).then(() => {
          setLoading(false);
        });
      } else {
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const acceptPendingInvitations = async (userId: string, email: string) => {
    try {
      // Find pending invitations for this email
      const { data: pendingInvites } = await supabase
        .from("invitations")
        .select("*")
        .eq("email", email)
        .eq("status", "pending");

      if (pendingInvites && pendingInvites.length > 0) {
        for (const invite of pendingInvites) {
          // Assign the invited role
          await supabase.from("user_roles").upsert(
            { user_id: userId, role: invite.role },
            { onConflict: "user_id,role" }
          );

          // Mark invitation as accepted
          await supabase.from("invitations").update({
            status: "accepted" as any,
            accepted_at: new Date().toISOString(),
          }).eq("id", invite.id);
        }
      }
    } catch (err) {
      console.error("Error accepting invitations:", err);
    }
  };

  const signIn = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (!error && data.user) {
      // Accept any pending invitations for this user
      await acceptPendingInvitations(data.user.id, email);
      // Eagerly fetch roles so isAdmin is set before navigation
      await fetchRoles(data.user.id);
    }
    return { error: error as Error | null };
  };

  const signUp = async (email: string, password: string, displayName?: string) => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: window.location.origin,
        data: { display_name: displayName },
      },
    });
    return { error: error as Error | null };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setRoles([]);
    rolesLoaded.current = false;
  };

  const hasRole = (role: AppRole) => roles.includes(role);
  const isAdmin = roles.some(r => r !== "user");

  return (
    <AuthContext.Provider value={{ user, session, loading, roles, isAdmin, hasRole, refreshRoles, signIn, signUp, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
