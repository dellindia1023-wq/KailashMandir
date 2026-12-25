import { useNavigate, Link, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Badge } from "@/components/ui/badge";
import { LogOut, Home, Radio, BookOpen } from "lucide-react";
import { NotificationBell } from "@/components/NotificationBell";
import { toast } from "sonner";

const ROUTE_TITLES: Record<string, string> = {
  "/dashboard": "Devotee Sanctuary",
  "/dashboard/bookings": "My Puja Bookings",
  "/dashboard/favorites": "Favorite Pujas",
  "/dashboard/donations": "Donations & Offerings",
  "/dashboard/notifications": "Notifications",
  "/dashboard/profile": "Profile & Preferences",
  "/dashboard/pujas": "Book a Sacred Puja",
  "/dashboard/services/prasad-delivery": "Sacred Prasad Delivery",
  "/dashboard/services/temple-tours": "Agra Temple Tours",
  "/dashboard/services/volunteer-registration": "Volunteer Seva & ID Card",
  "/dashboard/donate": "Temple Seva & Donation",
  "/dashboard/live-darshan": "Live Darshan",
  "/dashboard/darshan-timings": "Darshan & Aarti Timings",
  "/dashboard/events": "Sacred Festivals & Events",
  "/dashboard/notice-board": "Official Notice Board",
};

export function UserTopbar() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const currentTitle =
    ROUTE_TITLES[location.pathname] ||
    (location.pathname.startsWith("/dashboard/pujas/") ? "Puja Details & Booking" : "Devotee Portal");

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
          <Badge className="bg-primary/15 text-primary border border-primary/20 text-[11px] font-semibold px-2.5 py-0.5 hidden sm:inline-flex">
            Devotee
          </Badge>
          <span className="font-heading font-semibold text-sm sm:text-base text-foreground truncate">
            {currentTitle}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2">
        <Link to="/dashboard/live-darshan" className="hidden md:block">
          <Button variant="ghost" size="sm" className="text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 gap-1.5 h-8">
            <Radio className="h-3.5 w-3.5 animate-pulse" />
            <span>Live Darshan</span>
          </Button>
        </Link>
        <Link to="/dashboard/pujas" className="hidden sm:block">
          <Button size="sm" className="bg-gradient-saffron hover:opacity-90 text-primary-foreground shadow-xs gap-1.5 h-8">
            <BookOpen className="h-3.5 w-3.5" />
            <span>Book Puja</span>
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
