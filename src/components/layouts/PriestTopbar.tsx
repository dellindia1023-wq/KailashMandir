import { useNavigate, Link, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Badge } from "@/components/ui/badge";
import { LogOut, Home, User } from "lucide-react";
import { NotificationBell } from "@/components/NotificationBell";
import { toast } from "sonner";

const PRIEST_ROUTE_TITLES: Record<string, string> = {
  "/priest": "Acharya Sanctuary",
  "/priest/schedule": "Assigned Pujas & Schedule",
  "/priest/notifications": "Assignment Alerts & Notifications",
  "/priest/notices": "Temple Notice Board",
  "/priest/darshan-timings": "Darshan & Aarti Schedule",
  "/priest/live-darshan": "Live Darshan",
  "/priest/profile": "Acharya Profile & Preferences",
};

export function PriestTopbar() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const currentTitle = PRIEST_ROUTE_TITLES[location.pathname] || "Priest Panel";

  const handleSignOut = async () => {
    await signOut();
    toast.success("Signed out successfully");
    navigate("/auth", { replace: true });
  };

  return (
    <header className="h-16 border-b border-border/70 bg-background/90 backdrop-blur-md flex items-center justify-between px-4 sm:px-6 sticky top-0 z-40">
      <div className="flex items-center gap-3 min-w-0">
        <SidebarTrigger className="hover:bg-primary/10" />
        <div className="flex items-center gap-2 min-w-0">
          <Badge className="bg-maroon/15 text-maroon dark:text-amber-300 border border-maroon/25 text-[11px] font-semibold px-2.5 py-0.5 hidden sm:inline-flex">
            Acharya / Priest
          </Badge>
          <span className="font-heading font-semibold text-sm sm:text-base text-foreground truncate">
            {currentTitle}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2">
        <Link to="/priest/profile" className="hidden sm:block">
          <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground h-8 px-2.5 gap-1.5">
            <User className="h-4 w-4" />
            <span className="hidden md:inline">My Profile</span>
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
