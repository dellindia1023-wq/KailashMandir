import { Outlet, Navigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useUserRole } from "@/hooks/useUserRole";
import { Loader2 } from "lucide-react";
import { UserSidebar } from "./UserSidebar";
import { UserTopbar } from "./UserTopbar";
import { SidebarProvider } from "@/components/ui/sidebar";
import PrivateAreaSEO from "@/components/PrivateAreaSEO";

const UserLayout = () => {
  const { user, loading: authLoading } = useAuth();
  const { role, loading: roleLoading } = useUserRole();

  if (authLoading || roleLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  if (role === "super_admin" || role === "admin") {
    return <Navigate to="/admin" replace />;
  }

  if (role === "priest") {
    return <Navigate to="/priest" replace />;
  }

  if (role === "dealer") {
    return <Navigate to="/dealer" replace />;
  }

  return (
    <SidebarProvider>
      <PrivateAreaSEO title="Devotee Dashboard" />
      <div className="min-h-screen flex w-full bg-gradient-to-br from-background via-background to-saffron/[0.04]">
        <UserSidebar />
        <div className="flex-1 flex flex-col min-w-0">
          <UserTopbar />
          <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-16 overflow-auto">
            <div className="max-w-7xl mx-auto w-full">
              <Outlet />
            </div>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
};

export default UserLayout;
