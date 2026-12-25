import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { isUserActiveDealer } from "@/lib/inventoryPlatform";

export type AppRole = "super_admin" | "admin" | "priest" | "dealer" | "user";

interface UserRoleResult {
  role: AppRole;
  loading: boolean;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  isPriest: boolean;
  isDealer: boolean;
}

const VALID_ROLES: AppRole[] = ["super_admin", "admin", "priest", "dealer", "user"];

export const useUserRole = (): UserRoleResult => {
  const { user, loading: authLoading } = useAuth();
  const userId = user?.id ?? null;
  const [role, setRole] = useState<AppRole>("user");
  const [loading, setLoading] = useState(true);
  const [checkedUserId, setCheckedUserId] = useState<string | null>(null);

  // Stay in loading until the role for the CURRENT user is resolved
  const effectiveLoading = authLoading || loading || (!!userId && checkedUserId !== userId);

  useEffect(() => {
    let cancelled = false;
    let retries = 0;

    if (!userId) {
      setRole("user");
      setCheckedUserId(null);
      setLoading(false);
      return;
    }

    // Already verified this userId; avoid resetting role on token refresh/window focus
    if (checkedUserId === userId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setRole("user");

    const checkUserRole = async () => {
      try {
        const { data, error } = await supabase.rpc("get_user_role", {
          _user_id: userId,
        });

        if (cancelled) return;

        if (error) {
          console.error("Error fetching user role:", error);
          if (retries < 3) {
            retries++;
            setTimeout(checkUserRole, 800 * retries);
            return; // Don't resolve during retry
          }
        }

        let resolvedRole: AppRole = VALID_ROLES.includes(data as AppRole)
          ? (data as AppRole)
          : "user";

        // If user has not yet had Postgres enum altered, verify Super Admin Dealer registry
        if (resolvedRole === "user") {
          const dealerActive = await isUserActiveDealer(userId).catch(() => false);
          if (cancelled) return;
          if (dealerActive) {
            resolvedRole = "dealer";
          }
        }

        setRole(resolvedRole);
        setCheckedUserId(userId);
        setLoading(false);
      } catch (error) {
        if (cancelled) return;
        console.error("Error checking user role:", error);
        if (retries < 3) {
          retries++;
          setTimeout(checkUserRole, 800 * retries);
          return; // Don't resolve during retry
        }
        setRole("user");
        setCheckedUserId(userId);
        setLoading(false);
      }
    };

    checkUserRole();
    return () => { cancelled = true; };
  }, [userId, checkedUserId]);

  return {
    role,
    loading: effectiveLoading,
    isAdmin: role === "admin" || role === "super_admin",
    isSuperAdmin: role === "super_admin",
    isPriest: role === "priest",
    isDealer: role === "dealer",
  };
};
