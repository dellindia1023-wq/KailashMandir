import { useEffect, useState } from "react";
import { Outlet, useNavigate, useLocation, Navigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useAdminCheck } from "@/hooks/useAdminCheck";
import { useUserRole } from "@/hooks/useUserRole";
import { fetchCanUserViewDonations } from "@/lib/adminPermissions";
import { Loader2 } from "lucide-react";
import { AdminSidebar } from "./AdminSidebar";
import { AdminTopbar } from "./AdminTopbar";
import { SidebarProvider } from "@/components/ui/sidebar";
import { toast } from "sonner";
import PrivateAreaSEO from "@/components/PrivateAreaSEO";

// Routes restricted to Super Admin only
const SUPER_ADMIN_ONLY_ROUTES = ["/admin/users", "/admin/settings"];

const AdminLayout = () => {
  const { user, loading: authLoading } = useAuth();
  const { isAdmin, isSuperAdmin, loading: adminLoading } = useAdminCheck();
  const { role, loading: roleLoading } = useUserRole();
  const [canViewDonations, setCanViewDonations] = useState(false);
  const [permLoading, setPermLoading] = useState(true);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    let active = true;
    if (authLoading || adminLoading) return;
    if (!user || !isAdmin) {
      setCanViewDonations(false);
      setPermLoading(false);
      return;
    }
    if (isSuperAdmin) {
      setCanViewDonations(true);
      setPermLoading(false);
      return;
    }
    setPermLoading(true);
    void fetchCanUserViewDonations(user.id, "admin")
      .then((allowed) => {
        if (active) setCanViewDonations(Boolean(allowed));
      })
      .catch(() => {
        if (active) setCanViewDonations(false);
      })
      .finally(() => {
        if (active) setPermLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, adminLoading, user, isAdmin, isSuperAdmin]);

  useEffect(() => {
    if (authLoading || adminLoading || roleLoading || permLoading) return;
    if (!user) return;

    if (!isAdmin) {
      if (location.pathname.startsWith("/admin")) {
        const homeRoute =
          role === "priest" ? "/priest" : role === "dealer" ? "/dealer" : "/dashboard";
        navigate(homeRoute, { replace: true });
      }
      return;
    }

    if (!isSuperAdmin && SUPER_ADMIN_ONLY_ROUTES.includes(location.pathname)) {
      toast.error("Access denied. This section is restricted to Super Admin only.");
      navigate("/admin", { replace: true });
      return;
    }

    if (location.pathname === "/admin/donations" && !isSuperAdmin && !canViewDonations) {
      toast.error("Donations access is restricted to Super Admin unless explicitly permitted.");
      navigate("/admin", { replace: true });
    }
  }, [authLoading, adminLoading, permLoading, user, isAdmin, isSuperAdmin, canViewDonations, location.pathname, navigate]);

  // Still loading — show spinner
  if (authLoading || adminLoading || roleLoading || (isAdmin && !isSuperAdmin && permLoading)) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  // Not logged in — redirect to auth immediately
  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  if (!isAdmin) {
    const homeRoute =
      role === "priest" ? "/priest" : role === "dealer" ? "/dealer" : "/dashboard";
    return <Navigate to={homeRoute} replace />;
  }

  // Block rendering of restricted pages for non-super-admins
  const isRestrictedRoute =
    SUPER_ADMIN_ONLY_ROUTES.includes(location.pathname) ||
    (location.pathname === "/admin/donations" && !canViewDonations);
  if (isRestrictedRoute && !isSuperAdmin) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <SidebarProvider>
      <PrivateAreaSEO title="Admin Panel" />
      <div className="min-h-screen flex w-full">
        <AdminSidebar isSuperAdmin={isSuperAdmin} canViewDonations={canViewDonations} />
        <div className="flex-1 flex flex-col min-w-0">
          <AdminTopbar />
          <main className="flex-1 p-4 md:p-6 lg:p-8 overflow-auto">
            <Outlet context={{ isSuperAdmin, canViewDonations }} />
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
};

export default AdminLayout;
