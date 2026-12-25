import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import {
  BookOpen,
  Calendar,
  ChevronDown,
  Compass,
  HandHeart,
  Heart,
  Loader2,
  LogIn,
  Menu,
  PackageCheck,
  Phone,
  QrCode,
  Radio,
  ShieldCheck,
  Sparkles,
  User,
} from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import LanguageToggle from "@/components/LanguageToggle";
import TempleLogo from "@/components/TempleLogo";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { useAuth } from "@/contexts/AuthContext";
import { useUserRole } from "@/hooks/useUserRole";
import { useLanguage } from "@/contexts/LanguageContext";
import { fetchServiceOfferings, type TempleServiceOffering } from "@/lib/templeServices";
import { toast } from "sonner";

const SERVICE_HREF_BY_TYPE: Record<string, string> = {
  prasad_delivery: "/services/prasad-delivery",
  temple_tour: "/services/temple-tours",
  volunteer: "/services/volunteer-registration",
};

const Header = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [servicesMenuOpen, setServicesMenuOpen] = useState(false);
  const [liveOfferings, setLiveOfferings] = useState<TempleServiceOffering[]>([]);
  const closeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const megaMenuRef = useRef<HTMLDivElement>(null);
  const { user } = useAuth();
  const { role, isAdmin, isPriest, loading: roleLoading } = useUserRole();
  const navigate = useNavigate();
  const location = useLocation();
  const { t, language } = useLanguage();
  const isHindi = language === "hi";

  useEffect(() => {
    let active = true;
    void fetchServiceOfferings()
      .then((list) => {
        if (active) setLiveOfferings(list.slice(0, 4));
      })
      .catch(() => {
        // Safe fallback: static section routes remain accessible
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setServicesMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (megaMenuRef.current && !megaMenuRef.current.contains(e.target as Node)) {
        setServicesMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setServicesMenuOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const openServicesMenu = () => {
    if (closeTimeoutRef.current) clearTimeout(closeTimeoutRef.current);
    setServicesMenuOpen(true);
  };

  const scheduleCloseServicesMenu = () => {
    if (closeTimeoutRef.current) clearTimeout(closeTimeoutRef.current);
    closeTimeoutRef.current = setTimeout(() => setServicesMenuOpen(false), 160);
  };

  const megaMenuGroups = useMemo(
    () => [
      {
        heading: "Rituals & Temple Darshan",
        items: [
          {
            title: "Online Puja & Abhishek",
            desc: "Virtual Jal Abhishek, Belpatra, Aarti, Ghanti & Damru",
            href: "/online-puja",
            icon: Sparkles,
          },
          {
            title: t("footer.services.pujaBooking") || "Special Puja Booking",
            desc: "Rudrabhishek, Laghu Rudra & Vedic Anushthan slots",
            href: "/pujas",
            icon: Sparkles,
          },
          {
            title: t("footer.services.onlineDonation") || "Online Donation",
            desc: "Support temple rituals & Seva with QR acknowledgment receipt",
            href: "/donate",
            icon: Heart,
          },
          {
            title: t("liveDarshan.title") || "Live Darshan",
            desc: "Watch live temple sanctum stream & aarti",
            href: "/live-darshan",
            icon: Radio,
          },
          {
            title: t("nav.darshan") || "Darshan Timings",
            desc: "Daily Mangala, Shringar & Shayan Aarti timings",
            href: "/darshan-timings",
            icon: Calendar,
          },
        ],
      },
      {
        heading: "Devotee Services & Seva",
        items: [
          {
            title: t("footer.services.prasadDelivery") || "Prasad Delivery",
            desc: "Order consecrated temple Prasad delivered to your home",
            href: "/services/prasad-delivery",
            icon: PackageCheck,
          },
          {
            title: t("footer.services.templeTours") || "Temple Tours",
            desc: "Book guided Twin Shivling heritage & Yamuna ghat walk",
            href: "/services/temple-tours",
            icon: Compass,
          },
          {
            title: t("footer.services.volunteerRegistration") || "Volunteer Registration",
            desc: "Login to apply for Seva & download your Volunteer ID Card",
            href: "/services/volunteer-registration",
            icon: HandHeart,
          },
          {
            title: "Verify Volunteer ID Card",
            desc: "Instant live QR / Card ID registry verification",
            href: "/verify-volunteer",
            icon: QrCode,
          },
          {
            title: "Official Social Channels",
            desc: "Follow temple Instagram, Facebook, YouTube & updates",
            href: "/social",
            icon: Sparkles,
          },
          {
            title: "दैनिक आगरा पंचांग एवं मुहूर्त",
            desc: "Live Sikandra Agra Sunrise, Tithi, Ekadashi, Muhurat & Rashifal",
            href: "/panchang",
            icon: Calendar,
          },
          {
            title: "Vedic Janam Kundli",
            desc: "Free Lahiri Ayanamsa Lagna chart & Vimshottari Dasha",
            href: "/kundli",
            icon: Sparkles,
          },
        ],
      },
    ],
    [t]
  );

  const resolvedOnlinePujaLabel =
    t("nav.onlinePuja") !== "nav.onlinePuja"
      ? t("nav.onlinePuja")
      : isHindi
      ? "ऑनलाइन पूजा"
      : "Online Puja";

  const desktopNavLinks = [
    { name: t("nav.home"), href: "/", isRoute: true },
    { name: t("nav.about"), href: "/about", isRoute: true },
    { name: t("nav.pujas"), href: "/pujas", isRoute: true },
    { name: t("nav.donate"), href: "/donate", isRoute: true },
    { name: resolvedOnlinePujaLabel, href: "/online-puja", isRoute: true },
    { name: t("nav.contact"), href: "/contact", isRoute: true },
  ];

  const mobileNavLinks = [
    { name: t("nav.home"), href: "/", isRoute: true },
    { name: resolvedOnlinePujaLabel, href: "/online-puja", isRoute: true },
    { name: isHindi ? "आगरा पंचांग" : "Agra Panchang", href: "/panchang", isRoute: true },
    { name: isHindi ? "वैदिक कुंडली" : "Vedic Kundli", href: "/kundli", isRoute: true },
    { name: t("nav.about"), href: "/about", isRoute: true },
    { name: t("liveDarshan.title") || "Live Darshan", href: "/live-darshan", isRoute: true },
    { name: t("nav.darshan"), href: "/darshan-timings", isRoute: true },
    { name: t("nav.pujas"), href: "/pujas", isRoute: true },
    { name: t("nav.donate"), href: "/donate", isRoute: true },
    { name: t("footer.services.prasadDelivery") || "Prasad Delivery", href: "/services/prasad-delivery", isRoute: true },
    { name: t("footer.services.templeTours") || "Temple Tours", href: "/services/temple-tours", isRoute: true },
    { name: t("footer.services.volunteerRegistration") || "Volunteer Registration", href: "/services/volunteer-registration", isRoute: true },
    { name: "Verify Volunteer Card", href: "/verify-volunteer", isRoute: true },
    { name: "Social Pages", href: "/social", isRoute: true },
    { name: t("nav.events"), href: "/events", isRoute: true },
    { name: t("nav.gallery"), href: "/gallery", isRoute: true },
    { name: t("nav.notices"), href: "/notice-board", isRoute: true },
    { name: t("nav.contact"), href: "/contact", isRoute: true },
  ];

  const isLinkActive = (href: string) => {
    if (href === "/") return location.pathname === "/";
    if (href === "/online-puja" && location.pathname === "/abhishek") return true;
    return location.pathname === href || location.pathname.startsWith(`${href}/`);
  };

  const accountHref = useMemo(() => {
    switch (role) {
      case "super_admin":
      case "admin":
        return "/admin";
      case "priest":
        return "/priest";
      case "dealer":
        return "/dealer";
      default:
        return "/dashboard";
    }
  }, [role]);

  const shouldHoldAccountActions = !!user && roleLoading;

  const scrollToSection = (href: string) => {
    if (href.startsWith("#")) {
      if (location.pathname !== "/") {
        navigate("/");
        setTimeout(() => {
          const element = document.querySelector(href);
          if (element) element.scrollIntoView({ behavior: "smooth" });
        }, 500);
      } else {
        const element = document.querySelector(href);
        if (element) element.scrollIntoView({ behavior: "smooth" });
      }
    }
    setIsOpen(false);
  };

  const handleHelpline = () => {
    window.open("tel:+918859692841");
    toast.info("Calling temple helpline...");
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-background/95 backdrop-blur-md border-b border-primary/20">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between h-16 md:h-20">
          {/* Logo */}
          <Link to="/" translate="no" className="notranslate flex items-center gap-3 shrink-0">
            <TempleLogo sizeClass="w-10 h-10 md:w-12 md:h-12" className="glow-saffron" />
            <div className="hidden sm:block">
              <h1 className="font-heading text-sm md:text-base font-semibold text-foreground whitespace-nowrap">
                Kailash Mahadev
              </h1>
              <p className="text-xs text-muted-foreground whitespace-nowrap">Temple Agra</p>
            </div>
          </Link>

          {/* Desktop Navigation + Services Mega Menu */}
          <nav
            ref={megaMenuRef}
            translate="no"
            className="notranslate hidden lg:flex flex-1 items-center justify-center gap-1.5 xl:gap-3 min-w-0 px-4 py-1.5 mx-4 rounded-full bg-background/80 border border-primary/15 shadow-sm backdrop-blur-md relative"
          >
            {desktopNavLinks.map((link) => {
              const active = isLinkActive(link.href);
              return (
                <Link
                  key={link.href}
                  to={link.href}
                  className={`whitespace-nowrap text-sm font-medium transition-all relative py-1 px-2.5 rounded-full ${
                    active
                      ? "text-primary font-semibold bg-primary/10"
                      : "text-foreground/80 hover:text-primary hover:bg-primary/5"
                  }`}
                >
                  {link.name}
                  {active && (
                    <span className="absolute -bottom-1 left-3 right-3 h-0.5 rounded-full bg-gradient-to-r from-gold via-primary to-gold shadow-sm" />
                  )}
                </Link>
              );
            })}

            {/* Services Mega Menu Trigger */}
            <div
              className="relative"
              onMouseEnter={openServicesMenu}
              onMouseLeave={scheduleCloseServicesMenu}
            >
              <button
                type="button"
                aria-expanded={servicesMenuOpen}
                onClick={() => setServicesMenuOpen((prev) => !prev)}
                className={`whitespace-nowrap inline-flex items-center gap-1 text-sm font-medium transition-all py-1 px-2.5 rounded-full ${
                  location.pathname.startsWith("/services") || location.pathname.startsWith("/verify-volunteer")
                    ? "text-primary font-semibold bg-primary/10"
                    : "text-foreground/80 hover:text-primary hover:bg-primary/5"
                }`}
              >
                <span>{t("footer.ourServices") || "Services"}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform duration-200 ${servicesMenuOpen ? "rotate-180" : ""}`}
                />
              </button>

              {servicesMenuOpen && (
                <div
                  onMouseEnter={openServicesMenu}
                  onMouseLeave={scheduleCloseServicesMenu}
                  className="absolute left-1/2 -translate-x-1/2 top-full mt-3 w-[min(92vw,760px)] rounded-2xl border border-primary/20 bg-background/95 backdrop-blur-xl shadow-2xl p-5 z-50"
                >
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
                    {megaMenuGroups.map((group) => (
                      <div key={group.heading} className="md:col-span-4 space-y-2.5">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-primary">
                          {group.heading}
                        </p>
                        <div className="space-y-1.5">
                          {group.items.map((item) => {
                            const Icon = item.icon;
                            return (
                              <Link
                                key={item.href}
                                to={item.href}
                                onClick={() => setServicesMenuOpen(false)}
                                className="flex items-start gap-2.5 rounded-xl p-2 hover:bg-primary/5 transition-colors group"
                              >
                                <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0 group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                                  <Icon className="h-4 w-4" />
                                </div>
                                <div className="min-w-0">
                                  <span className="block text-sm font-semibold text-foreground group-hover:text-primary leading-tight">
                                    {item.title}
                                  </span>
                                  <span className="block text-[11px] text-muted-foreground line-clamp-2 mt-0.5">
                                    {item.desc}
                                  </span>
                                </div>
                              </Link>
                            );
                          })}
                        </div>
                      </div>
                    ))}

                    {/* Column 3: Live Offerings from Supabase */}
                    <div className="md:col-span-4 rounded-xl bg-muted/50 border border-border p-3.5 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-foreground">
                          Live Temple Seva
                        </p>
                        <Badge variant="outline" className="text-[10px]">
                          Live Registry
                        </Badge>
                      </div>
                      {liveOfferings.length > 0 ? (
                        <div className="space-y-2">
                          {liveOfferings.map((off) => (
                            <Link
                              key={off.id}
                              to={SERVICE_HREF_BY_TYPE[off.service_type] || "/services/prasad-delivery"}
                              onClick={() => setServicesMenuOpen(false)}
                              className="block rounded-lg border border-border/70 bg-background p-2.5 hover:border-primary/40 transition-colors"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-foreground line-clamp-1">
                                  {off.title}
                                </span>
                                <span className="text-[11px] font-bold text-primary shrink-0">
                                  {off.price > 0 ? `₹${off.price}` : "Free"}
                                </span>
                              </div>
                              {off.duration_or_schedule && (
                                <span className="block text-[10px] text-muted-foreground mt-0.5 line-clamp-1">
                                  {off.duration_or_schedule}
                                </span>
                              )}
                            </Link>
                          ))}
                        </div>
                      ) : (
                        <div className="space-y-2 text-xs text-muted-foreground">
                          <p>
                            Apply for Volunteer Seva after logging in, download your official Seva ID Card, or book Prasad &amp; Guided Temple Tours directly online.
                          </p>
                          <Link
                            to="/services/volunteer-registration"
                            onClick={() => setServicesMenuOpen(false)}
                            className="inline-flex items-center gap-1 text-primary font-semibold hover:underline"
                          >
                            Apply &amp; Get Seva ID Card →
                          </Link>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </nav>

          <div translate="no" className="notranslate flex items-center gap-2 md:gap-3 shrink-0">
            <LanguageToggle />
            <ThemeToggle />
            {!shouldHoldAccountActions && isAdmin && (
              <Link to="/admin">
                <Button
                  variant="ghost"
                  size="sm"
                  className="hidden md:flex text-primary hover:bg-primary/10"
                >
                  <ShieldCheck className="h-4 w-4 mr-2" />
                  {t("common.admin")}
                </Button>
              </Link>
            )}

            {!shouldHoldAccountActions && isPriest && !isAdmin && (
              <Link to="/priest">
                <Button
                  variant="ghost"
                  size="sm"
                  className="hidden md:flex text-maroon hover:bg-maroon/10"
                >
                  <BookOpen className="h-4 w-4 mr-2" />
                  {t("common.myPujas")}
                </Button>
              </Link>
            )}
            
            {user ? (
              shouldHoldAccountActions ? (
                <Button
                  variant="default"
                  size="sm"
                  disabled
                  className="hidden md:flex bg-gradient-saffron text-primary-foreground"
                >
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  {t("common.myAccount")}
                </Button>
              ) : (
                <Link to={accountHref}>
                  <Button
                    variant="default"
                    size="sm"
                    className="hidden md:flex bg-gradient-saffron hover:opacity-90 text-primary-foreground"
                  >
                    <User className="h-4 w-4 mr-2" />
                    {t("common.myAccount")}
                  </Button>
                </Link>
              )
            ) : (
              <Link to="/auth">
                <Button
                  variant="default"
                  size="sm"
                  className="hidden md:flex bg-gradient-saffron hover:opacity-90 text-primary-foreground"
                >
                  <LogIn className="h-4 w-4 mr-2" />
                  {t("common.signIn")}
                </Button>
              </Link>
            )}

            {/* Mobile Menu */}
            <Sheet open={isOpen} onOpenChange={setIsOpen}>
              <SheetTrigger asChild className="lg:hidden">
                <Button variant="ghost" size="icon">
                  <Menu className="h-6 w-6" />
                </Button>
              </SheetTrigger>
              <SheetContent side="right" translate="no" className="notranslate w-[min(86vw,320px)] h-dvh max-h-dvh p-0 flex flex-col bg-background overflow-hidden">
                <div className="flex-1 min-h-0 overflow-y-auto px-5 pt-10 pb-28 flex flex-col gap-5">
                  <div className="flex items-center gap-3 pb-4 border-b border-border shrink-0">
                    <TempleLogo sizeClass="w-12 h-12" />
                    <div>
                      <h2 className="font-heading font-semibold">Kailash Mahadev</h2>
                      <p className="text-sm text-muted-foreground">Temple Agra</p>
                    </div>
                  </div>
                  
                  <nav className="flex flex-col gap-1">
                    {mobileNavLinks.map((link) => {
                      const active = isLinkActive(link.href);
                      return (
                        <Link
                          key={link.href}
                          to={link.href}
                          onClick={() => setIsOpen(false)}
                          className={`py-2.5 px-4 rounded-xl text-sm transition-colors flex items-center justify-between ${
                            active
                              ? "bg-primary/10 text-primary font-semibold border-l-4 border-primary"
                              : "text-foreground hover:bg-muted hover:text-primary"
                          }`}
                        >
                          <span>{link.name}</span>
                          {active && <span className="h-2 w-2 rounded-full bg-primary" />}
                        </Link>
                      );
                    })}
                  </nav>

                  <div className="pt-4 border-t border-border space-y-2.5 shrink-0">
                    {!shouldHoldAccountActions && isAdmin && (
                      <Link to="/admin" onClick={() => setIsOpen(false)}>
                        <Button variant="outline" className="w-full mb-2">
                          <ShieldCheck className="h-4 w-4 mr-2" />
                          {t("nav.adminDashboard")}
                        </Button>
                      </Link>
                    )}
                    {!shouldHoldAccountActions && isPriest && !isAdmin && (
                      <Link to="/priest" onClick={() => setIsOpen(false)}>
                        <Button variant="outline" className="w-full mb-2">
                          <BookOpen className="h-4 w-4 mr-2" />
                          {t("common.myPujas")}
                        </Button>
                      </Link>
                    )}
                    {user ? (
                      shouldHoldAccountActions ? (
                        <Button disabled className="w-full bg-gradient-saffron text-primary-foreground">
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          {t("common.myAccount")}
                        </Button>
                      ) : (
                        <Link to={accountHref} onClick={() => setIsOpen(false)}>
                          <Button className="w-full bg-gradient-saffron hover:opacity-90 text-primary-foreground">
                            <User className="h-4 w-4 mr-2" />
                            {t("common.myAccount")}
                          </Button>
                        </Link>
                      )
                    ) : (
                      <Link to="/auth" onClick={() => setIsOpen(false)}>
                        <Button className="w-full bg-gradient-saffron hover:opacity-90 text-primary-foreground">
                          <LogIn className="h-4 w-4 mr-2" />
                          {t("common.signIn")}
                        </Button>
                      </Link>
                    )}
                    <Button variant="outline" className="w-full" onClick={handleHelpline}>
                      <Phone className="h-4 w-4 mr-2" />
                      {t("common.templeHelpline")}
                    </Button>
                  </div>
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;
