import { Link, useLocation } from "react-router-dom";
import { Home, Radio, Sparkles, BookOpen, LayoutDashboard } from "lucide-react";
import { useIsMobile } from "@/hooks/use-mobile";
import { useAuth } from "@/contexts/AuthContext";
import { useUserRole } from "@/hooks/useUserRole";
import { useLanguage } from "@/contexts/LanguageContext";

const MobileBottomNav = () => {
  const isMobile = useIsMobile();
  const location = useLocation();
  const { user } = useAuth();
  const { role } = useUserRole();
  const { language } = useLanguage();
  const isHi = language === "hi";

  // Hide on dashboard/admin/priest/dealer layouts and auth page
  const hiddenPaths = ["/dashboard", "/admin", "/priest", "/dealer", "/auth", "/reset-password"];
  const shouldHide = hiddenPaths.some((p) => location.pathname.startsWith(p));

  if (!isMobile || shouldHide) return null;

  const accountHref = !user
    ? "/auth"
    : role === "super_admin" || role === "admin"
    ? "/admin"
    : role === "priest"
    ? "/priest"
    : role === "dealer"
    ? "/dealer"
    : "/dashboard";

  const tabs = [
    { href: "/", icon: Home, label: isHi ? "होम" : "Home", isCenter: false },
    { href: "/live-darshan", icon: Radio, label: isHi ? "दर्शन" : "Darshan", isCenter: false },
    {
      href: "/online-puja",
      icon: Sparkles,
      label: isHi ? "अभिषेक / आरती" : "Abhishek / Aarti",
      isCenter: true,
    },
    { href: "/pujas", icon: BookOpen, label: isHi ? "पूजा" : "Pujas", isCenter: false },
    {
      href: accountHref,
      icon: LayoutDashboard,
      label: user ? (isHi ? "डैशबोर्ड" : "Dashboard") : isHi ? "लॉगिन" : "Sign In",
      isCenter: false,
    },
  ];

  const isTabActive = (href: string) => {
    if (href === "/") return location.pathname === "/";
    if (href === "/online-puja") {
      return location.pathname === "/online-puja" || location.pathname === "/abhishek";
    }
    return location.pathname.startsWith(href);
  };

  return (
    <nav
      aria-label="Mobile Bottom Navigation"
      className="fixed bottom-0 left-0 right-0 z-50 bg-background/95 backdrop-blur-md border-t border-border/80 safe-area-bottom md:hidden shadow-[0_-4px_20px_rgba(0,0,0,0.12)]"
    >
      <div className="flex items-end justify-between px-1 min-h-[64px]">
        {tabs.map((tab) => {
          const isActive = isTabActive(tab.href);

          if (tab.isCenter) {
            return (
              <Link
                key={tab.href}
                to={tab.href}
                aria-label={tab.label}
                className="relative flex flex-col items-center justify-end flex-[1.25] min-w-0 min-h-[54px] pb-1.5 pt-0.5 group"
              >
                <span
                  className={`-mt-4 mb-0.5 flex h-11 w-11 items-center justify-center rounded-full border-2 shadow-lg transition-all duration-200 ${
                    isActive
                      ? "bg-gradient-to-br from-amber-400 via-orange-500 to-rose-600 text-white border-amber-200 scale-105 shadow-amber-500/35"
                      : "bg-gradient-to-br from-amber-500 via-orange-500 to-maroon text-white border-background group-active:scale-95 shadow-amber-500/25"
                  }`}
                >
                  <tab.icon className="h-5 w-5" />
                </span>
                <span
                  className={`text-[9.5px] font-semibold leading-none tracking-tight whitespace-nowrap ${
                    isActive ? "text-primary" : "text-foreground/90"
                  }`}
                >
                  {tab.label}
                </span>
              </Link>
            );
          }

          return (
            <Link
              key={tab.href}
              to={tab.href}
              className={`relative flex flex-col items-center justify-center gap-0.5 flex-1 min-w-0 min-h-[52px] py-2 transition-colors ${
                isActive ? "text-primary" : "text-muted-foreground"
              }`}
            >
              <tab.icon
                className={`h-5 w-5 transition-transform ${
                  isActive ? "scale-110" : ""
                }`}
              />
              <span className="text-[10px] font-medium leading-tight truncate max-w-full px-0.5">
                {tab.label}
              </span>
              {isActive && (
                <div className="absolute top-0 w-7 h-0.5 bg-primary rounded-full" />
              )}
            </Link>
          );
        })}
      </div>
    </nav>
  );
};

export default MobileBottomNav;
