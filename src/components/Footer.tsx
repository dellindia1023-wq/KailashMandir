import { forwardRef, useState } from "react";
import { Link } from "react-router-dom";
import { Facebook, Instagram, Youtube, Twitter, ArrowUp, Users, MessageCircle } from "lucide-react";
import { getTempleWhatsAppChannelUrl } from "@/lib/shareUtils";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useLanguage } from "@/contexts/LanguageContext";
import { useVisitorCounter } from "@/hooks/useVisitorCounter";
import { SOCIAL_LINKS } from "@/constants/seo";
import { subscribeTempleUpdates } from "@/lib/newsletter";
import TempleLogo from "@/components/TempleLogo";

const Footer = forwardRef<HTMLElement>((_, ref) => {
  const [email, setEmail] = useState("");
  const [subscribing, setSubscribing] = useState(false);
  const { t } = useLanguage();
  const { stats: visitorStats } = useVisitorCounter();

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubscribe = async () => {
    const trimmed = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      toast.error("Please enter a valid email address");
      return;
    }

    setSubscribing(true);
    try {
      const res = await subscribeTempleUpdates(trimmed);
      if (res.alreadySubscribed) {
        toast.info("You are already subscribed to Temple Updates! 🙏");
      } else if (res.emailSent) {
        toast.success("You have subscribed! Confirmation email sent to your inbox. 🙏");
      } else {
        toast.success("You have subscribed! You'll receive updates whenever new temple notices are published. 🙏");
      }
      setEmail("");
    } catch (err: any) {
      toast.error(err?.message || "Could not subscribe right now. Please try again.");
    } finally {
      setSubscribing(false);
    }
  };

  const quickLinks = [
    { name: t("nav.home"), href: "/" },
    { name: t("nav.darshan"), href: "/darshan-timings" },
    { name: "पंचांग", href: "/panchang" },
    { name: t("nav.events"), href: "/events" },
    { name: t("nav.gallery"), href: "/gallery" },
    { name: t("nav.donate"), href: "/donate" },
    { name: t("nav.contact"), href: "/contact" },
    { name: "Social Posts", href: "/social" },
  ];

  const services = [
    { label: "Online Puja & Abhishek", href: "/online-puja" },
    { label: "दैनिक आगरा पंचांग एवं मुहूर्त", href: "/panchang" },
    { label: t("footer.services.pujaBooking"), href: "/pujas" },
    { label: t("footer.services.onlineDonation"), href: "/donate" },
    { label: t("footer.services.liveDarshan"), href: "/live-darshan" },
    { label: t("footer.services.prasadDelivery"), href: "/services/prasad-delivery" },
    { label: t("footer.services.templeTours"), href: "/services/temple-tours" },
    { label: t("footer.services.volunteerRegistration"), href: "/services/volunteer-registration" },
  ];

  const socialLinks = [
    { icon: Facebook, href: SOCIAL_LINKS.facebook, label: "Facebook" },
    { icon: Instagram, href: SOCIAL_LINKS.instagram, label: "Instagram" },
    { icon: Youtube, href: SOCIAL_LINKS.youtube, label: "YouTube" },
    { icon: Twitter, href: SOCIAL_LINKS.twitter, label: "X (Twitter)" },
  ];

  return (
    <footer ref={ref} className="relative bg-maroon-dark text-primary-foreground border-t border-gold/25 overflow-hidden">
      {/* Subtle sacred ambient warmth */}
      <div
        className="absolute top-0 left-1/2 -translate-x-1/2 w-3/4 max-w-4xl h-28 bg-gradient-to-b from-gold/15 via-gold/5 to-transparent blur-2xl pointer-events-none"
        aria-hidden="true"
      />
      <div className="container mx-auto px-4 py-8 md:py-12 md:px-6 relative z-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="lg:col-span-1">
            <div className="flex items-center gap-3 mb-3">
              <TempleLogo sizeClass="w-12 h-12" />
              <div>
                <h3 className="font-heading font-bold text-lg">Kailash Mahadev</h3>
                <p className="text-sm text-primary-foreground/70">Temple Agra</p>
              </div>
            </div>
            <p className="text-primary-foreground/70 text-sm mb-4">{t("footer.brandDesc")}</p>

            {/* UP Tourism Official Heritage Emblem (Logo Badge Only, No Link) */}
            <div className="mb-4 inline-flex items-center gap-3 rounded-xl border border-gold/30 bg-primary-foreground/10 px-3 py-2">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/95 p-1 shadow-sm">
                <img
                  src="/images/up-tourism-logo.png"
                  alt="UP Tourism Recognized Heritage Temple Emblem"
                  className="h-full w-full object-contain"
                  loading="lazy"
                />
              </div>
              <div className="leading-tight">
                <span className="block text-[10px] uppercase tracking-[0.14em] text-gold-light font-semibold">
                  UP Tourism
                </span>
                <span className="block text-[11px] text-primary-foreground/85">
                  Uttar Pradesh Heritage Site
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {socialLinks.map((social) => (
                <a key={social.label} href={social.href} target="_blank" rel="noreferrer noopener" aria-label={social.label} className="w-10 h-10 rounded-full bg-primary-foreground/10 hover:bg-gold flex items-center justify-center transition-colors">
                  <social.icon className="h-5 w-5" />
                </a>
              ))}
              <a
                href={getTempleWhatsAppChannelUrl()}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white px-3.5 py-2 text-xs font-semibold shadow-md transition-colors"
              >
                <MessageCircle className="h-4 w-4" />
                Join Mandir WhatsApp Channel
              </a>
            </div>
          </div>

          <div>
            <h4 className="font-heading font-semibold text-lg mb-3">{t("footer.quickLinks")}</h4>
            <ul className="flex flex-wrap gap-x-4 gap-y-2">
              {quickLinks.map((link) => (
                <li key={link.href}>
                  <Link to={link.href} className="text-primary-foreground/70 hover:text-gold transition-colors text-sm">{link.name}</Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="font-heading font-semibold text-lg mb-3">{t("footer.ourServices")}</h4>
            <ul className="flex flex-wrap gap-x-4 gap-y-2">
              {services.map((service) => (
                <li key={service.href}>
                  <Link
                    to={service.href}
                    className="text-primary-foreground/70 hover:text-gold transition-colors text-sm"
                  >
                    {service.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="min-w-0">
            <h4 className="font-heading font-semibold text-lg mb-3">{t("footer.templeUpdates")}</h4>
            <p className="text-primary-foreground/70 text-sm mb-3">{t("footer.subscribeDesc")}</p>
            <div className="flex flex-col sm:flex-row items-stretch gap-2 mb-4">
              <input
                type="email"
                placeholder={t("footer.emailPlaceholder")}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="flex-1 min-w-0 px-4 py-2 rounded-lg bg-primary-foreground/10 border border-primary-foreground/20 text-sm placeholder:text-primary-foreground/50 focus:outline-none focus:border-gold text-primary-foreground w-full"
              />
              <Button
                className="w-full sm:w-auto bg-gold hover:bg-gold-light text-accent-foreground px-4"
                onClick={() => void handleSubscribe()}
                disabled={subscribing}
              >
                {subscribing ? "Saving..." : t("common.subscribe")}
              </Button>
            </div>

            {/* Live Devotee / Visitor Counter */}
            <div className="rounded-xl border border-gold/25 bg-primary-foreground/5 px-3.5 py-2.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-400" />
                </span>
                <Users className="h-4 w-4 text-gold" />
                <span className="text-xs text-primary-foreground/80">Total Devotee Visits</span>
              </div>
              <div className="text-right">
                <span className="font-heading font-bold text-sm text-gold-light tabular-nums">
                  {visitorStats.totalVisitors.toLocaleString("en-IN")}
                </span>
                {visitorStats.todayVisits > 0 && (
                  <span className="block text-[10px] text-primary-foreground/60 tabular-nums">
                    +{visitorStats.todayVisits} today · Live
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="border-t border-primary-foreground/10">
        <div className="container mx-auto px-4 py-6 md:px-6">
          {/* Legal Links */}
          <div className="mb-4">
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 flex-wrap">
              <Link to="/terms-and-conditions" className="text-sm text-primary-foreground/70 hover:text-gold transition-colors">
                Terms & Conditions
              </Link>
              <span className="hidden sm:inline text-primary-foreground/20">•</span>
              <Link to="/refund-policy" className="text-sm text-primary-foreground/70 hover:text-gold transition-colors">
                Refund Policy
              </Link>
              <span className="hidden sm:inline text-primary-foreground/20">•</span>
              <Link to="/privacy-policy" className="text-sm text-primary-foreground/70 hover:text-gold transition-colors">
                Privacy Policy
              </Link>
            </div>
          </div>
          <div className="flex flex-col items-center justify-center gap-4 border-t border-primary-foreground/10 pt-4">
            <div className="w-16 h-px bg-gradient-to-r from-transparent via-primary-foreground/30 to-transparent mb-2"></div>
            <p className="text-sm font-medium text-primary-foreground/80 text-center max-w-2xl">
              {t("footer.copyright")}
            </p>
            <Button variant="ghost" size="sm" onClick={scrollToTop} className="text-primary-foreground/70 hover:text-gold hover:bg-primary-foreground/10">
              <ArrowUp className="h-4 w-4 mr-2" />
              {t("common.backToTop")}
            </Button>
          </div>
        </div>
      </div>
      {/* Space for mobile bottom nav */}
      <div className="h-16 md:hidden" />
    </footer>
  );
});

Footer.displayName = "Footer";
export default Footer;
