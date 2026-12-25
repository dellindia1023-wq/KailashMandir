import { useNavigate, Link, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Badge } from "@/components/ui/badge";
import { LogOut, Home, Building2 } from "lucide-react";
import { NotificationBell } from "@/components/NotificationBell";
import { toast } from "sonner";

const DEALER_ROUTE_TITLES: Record<string, string> = {
  "/dealer": "Supplier & Dealer Hub",
  "/dealer/orders": "Purchase Orders & Dispatches",
  "/dealer/catalog": "Supply Rate Card & SKUs",
  "/dealer/notifications": "Order Alerts & Notifications",
  "/dealer/profile": "Firm Profile & Settlement",
};

export function DealerTopbar() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const currentTitle = DEALER_ROUTE_TITLES[location.pathname] || "Dealer Portal";

  const handleSignOut = async () => {
    await signOut();
    toast.success("Signed out successfully");
    navigate("/auth", { replace: true });
  };

  return (
    <header className="h-16 border-b border-border/70 bg-background/90 backdrop-blur-md flex items-center justify-between px-4 sm:px-6 sticky top-0 z-40">
      <div className="flex items-center gap-3 min-w-0">
        <SidebarTrigger className="hover:bg-emerald-500/10" />
        <div className="flex items-center gap-2 min-w-0">
          <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 text-[11px] font-semibold px-2.5 py-0.5 hidden sm:inline-flex">
            Dealer / Supplier
          </Badge>
          <span className="font-heading font-semibold text-sm sm:text-base text-foreground truncate">
            {currentTitle}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2">
        <Link to="/dealer/profile" className="hidden sm:block">
          <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground h-8 px-2.5 gap-1.5">
            <Building2 className="h-4 w-4" />
            <span className="hidden md:inline">Firm Profile</span>
          </Button>
        </Link>
        <Link to="/">
          <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground h-8 px-2.5">
            <Home className="h-4 w-4 sm:mr-1.5" />
            <span className="hidden lg:inline">Home</span>
          </Button>
        </Link>
        <NotificationBell />
        {user?.email && (
          <div className="hidden xl:flex items-center px-2.5 py-1 rounded-full bg-muted/60 border border-border/60 max-w-[190px]">
            <p className="text-xs text-muted-foreground truncate">{user.email}</p>
          </div>
        )}
        <Button
          variant="ghost"
          size="sm"
          onClick={handleSignOut}
          aria-label="Sign out"
          className="text-destructive hover:bg-destructive/10 h-8 px-2.5 gap-1.5"
        >
          <LogOut className="h-4 w-4" />
          <span className="hidden lg:inline text-xs font-medium">Sign Out</span>
        </Button>
      </div>
    </header>
  );
}
