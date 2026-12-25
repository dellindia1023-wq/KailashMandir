import { useEffect, useRef, useState, useCallback } from "react";
import SEOHead from "@/components/SEOHead";
import { Star as StarIcon } from "lucide-react";
import { Link } from "react-router-dom";
import Header from "@/components/Header";
import Hero from "@/components/Hero";
import NoticeMarquee from "@/components/NoticeMarquee";
import LiveDarshan from "@/components/LiveDarshan";
import NextAartiCountdown from "@/components/NextAartiCountdown";
import MobileHomeCards from "@/components/MobileHomeCards";
import Footer from "@/components/Footer";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  ArrowRight, Clock, History, Camera, Video, Heart, Phone,
  CalendarDays, Megaphone, BookOpen, MessageCircle, Sun, Moon,
  Sunrise, Sunset, MapPin, Users, Star, Quote, ChevronLeft, ChevronRight,
  Flame, Sparkles, Eye, BookMarked,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAartiTimings, formatTime, timeToMinutes } from "@/hooks/useAartiTimings";
import templeHero from "@/assets/gallery/devotees-prayer.jpg";
import shivaLingam from "@/assets/gallery/shivling-chandan.jpg";
import aartiCeremony from "@/assets/gallery/shivling-shringar-1.jpg";
import festival from "@/assets/gallery/shivling-flowers-3.jpg";
import shivlingGarland from "@/assets/gallery/shivling-garland.jpg";
import shivlingMala from "@/assets/gallery/shivling-mala.jpg";
import sanctumOverview from "@/assets/gallery/sanctum-overview.jpg";
import shivlingShringar2 from "@/assets/gallery/shivling-shringar-2.jpg";

import CampaignSlot from "@/components/campaigns/CampaignSlot";
import TempleDivider from "@/components/TempleDivider";
import { useLanguage } from "@/contexts/LanguageContext";
import { mergeKeywords, SAME_AS, SITE_ALTERNATE_NAMES } from "@/constants/seo";
import { useBlogs } from "@/hooks/useBlog";
import { useFeaturedPujas } from "@/hooks/usePujas";
import { useVisitorCounter, getIstFormattedDate } from "@/hooks/useVisitorCounter";
import { cleanPujaDisplayText, getPujaCategoryLabel, getPujaImage } from "@/lib/pujaCms";
import { fetchApprovedTestimonials, type DevoteeTestimonial } from "@/lib/devoteeTestimonials";
import { buildTempleAeoFaqs, TempleAeoFaqSection } from "@/components/TempleAeoFaqSection";

const formatBlogDate = (publishedAt?: string | null, createdAt?: string | null) => {
  const date = publishedAt ? new Date(publishedAt) : createdAt ? new Date(createdAt) : null;
  return date ? date.toLocaleDateString("en-IN") : "";
};

/* ─── Animated Counter Hook ─── */
const useCountUp = (target: number, duration = 2000) => {
  const [count, setCount] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const started = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !started.current) {
          started.current = true;
          const start = performance.now();
          const animate = (now: number) => {
            const progress = Math.min((now - start) / duration, 1);
            setCount(Math.floor(progress * target));
            if (progress < 1) requestAnimationFrame(animate);
          };
          requestAnimationFrame(animate);
        }
      },
      { threshold: 0.5 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [target, duration]);

  useEffect(() => {
    if (started.current && target > count) {
      setCount(target);
    }
  }, [target, count]);

  return { count, ref };
};

import useScrollReveal from "@/hooks/useScrollReveal";

/* ─── Parallax Hook ─── */
const useParallax = (speed = 0.3) => {
  const ref = useRef<HTMLElement>(null);
  const [offset, setOffset] = useState(0);

  const handleScroll = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const windowH = window.innerHeight;
    if (rect.bottom < 0 || rect.top > windowH) return;
    const center = rect.top + rect.height / 2 - windowH / 2;
    setOffset(center * speed);
  }, [speed]);

  useEffect(() => {
    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, [handleScroll]);

  return { ref, offset };
};

/* ─── Staggered Reveal Hook (Content-Safe: never traps async items at opacity-0) ─── */
const useStaggerReveal = (itemCount: number) => {
  const ref = useRef<HTMLDivElement>(null);
  const [visibleItems, setVisibleItems] = useState<boolean[]>(() =>
    new Array(Math.max(itemCount, 1)).fill(true)
  );

  useEffect(() => {
    setVisibleItems(new Array(Math.max(itemCount, 1)).fill(true));
  }, [itemCount]);

  return { ref, visibleItems };
};

/* ─── Quick Nav Sections ─── */
const getExploreSections = (isHindi: boolean) => [
  { title: isHindi ? "ऑनलाइन पूजा" : "Online Puja", description: isHindi ? "वर्चुअल अभिषेक, आरती व पुष्प सेवा" : "Virtual Abhishek, Aarti & Pushp Seva", icon: Sparkles, href: "/online-puja", color: "text-amber-600 dark:text-amber-400", bg: "bg-amber-500/10", borderColor: "border-amber-500/30" },
  { title: isHindi ? "हिंदू पंचांग, त्योहार व राशिफल" : "Agra Panchang, Festivals & Rashifal", description: isHindi ? "दैनिक आगरा पंचांग, मुहूर्त व 12 राशियाँ" : "Daily Agra Sunrise, Tithi, Ekadashi, Muhurat & 12 Rashis", icon: CalendarDays, href: "/panchang", color: "text-amber-700 dark:text-amber-300", bg: "bg-amber-500/15", borderColor: "border-amber-500/35" },
  { title: "Darshan Timings", description: "Daily aarti & darshan schedule", icon: Clock, href: "/darshan-timings", color: "text-primary", bg: "bg-primary/10", borderColor: "border-primary/20" },
  { title: "About Temple", description: "500+ years of heritage", icon: History, href: "/about", color: "text-saffron", bg: "bg-saffron/10", borderColor: "border-saffron/20" },
  { title: "Upcoming Events", description: "Festivals & celebrations", icon: CalendarDays, href: "/events", color: "text-maroon", bg: "bg-maroon/10", borderColor: "border-maroon/20" },
  { title: "Photo Gallery", description: "Divine moments captured", icon: Camera, href: "/gallery", color: "text-gold", bg: "bg-gold/10", borderColor: "border-gold/20" },
  { title: "Live Darshan", description: "Watch live 24/7", icon: Video, href: "/live-darshan", color: "text-primary", bg: "bg-primary/10", borderColor: "border-primary/20" },
  { title: "Blogs", description: "Insights & temple articles", icon: BookMarked, href: "/blogs", color: "text-primary", bg: "bg-primary/10", borderColor: "border-primary/20" },
  { title: "Knowledge Hub", description: "FAQ & common questions", icon: BookOpen, href: "/knowledge", color: "text-gold", bg: "bg-gold/10", borderColor: "border-gold/20" },
  { title: "Donate", description: "Support the temple", icon: Heart, href: "/donate", color: "text-destructive", bg: "bg-destructive/10", borderColor: "border-destructive/20" },
  { title: "Book a Puja", description: "Sacred rituals & ceremonies", icon: BookOpen, href: "/pujas", color: "text-saffron", bg: "bg-saffron/10", borderColor: "border-saffron/20" },
  { title: "Notice Board", description: "Latest announcements", icon: Megaphone, href: "/notice-board", color: "text-maroon", bg: "bg-maroon/10", borderColor: "border-maroon/20" },
  { title: "Contact Us", description: "Get in touch & directions", icon: Phone, href: "/contact", color: "text-primary", bg: "bg-primary/10", borderColor: "border-primary/20" },
];
const sections = getExploreSections(false);

const getIST = () => {
  const now = new Date();
  const utc = now.getTime() + now.getTimezoneOffset() * 60000;
  return new Date(utc + 5.5 * 3600000);
};

const getAartiStatus = (startTime: string, endTime: string) => {
  const now = getIST();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const start = timeToMinutes(startTime);
  const end = timeToMinutes(endTime);

  if (currentMinutes >= start && currentMinutes < end) return "Live";
  if (currentMinutes < start) return "Upcoming";
  return "Closed";
};

const getIconForAarti = (name: string) => {
  const nameLower = name.toLowerCase();
  if (nameLower.includes("mangla") || nameLower.includes("shayan")) return Moon;
  if (nameLower.includes("shringar")) return Sunrise;
  if (nameLower.includes("evening") || nameLower.includes("sandhya")) return Sunset;
  return Sun;
};

/* ─── Sacred Mantras ─── */
const sacredMantras = [
  "ॐ नमः शिवाय",
  "हर हर महादेव",
  "ॐ त्र्यम्बकं यजामहे",
  "महामृत्युंजय मंत्र",
  "ॐ नमः शिवाय",
  "शिवोहम् शिवोहम्",
  "बम बम भोले",
  "जय शिव शंकर",
];

interface HomeGalleryPhoto {
  id: string;
  image_url: string;
  title: string;
  category?: string | null;
}

const HOME_GALLERY_FALLBACKS: HomeGalleryPhoto[] = [
  { id: "fallback-1", image_url: shivaLingam, title: "Sacred Twin Shivlings", category: "Sanctum" },
  { id: "fallback-2", image_url: aartiCeremony, title: "Evening Aarti & Shringar", category: "Ceremony" },
  { id: "fallback-3", image_url: festival, title: "Sacred Floral Offerings", category: "Festivals" },
  { id: "fallback-4", image_url: templeHero, title: "Devotees in Prayer", category: "Devotees" },
  { id: "fallback-5", image_url: shivlingGarland, title: "Divine Shringar Darshan", category: "Sanctum" },
  { id: "fallback-6", image_url: shivlingShringar2, title: "Mangla & Sandhya Aarti", category: "Rituals" },
];

const Index = () => {
  const [currentTestimonial, setCurrentTestimonial] = useState(0);
  const [testimonialDirection, setTestimonialDirection] = useState<"left" | "right">("right");
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [testimonials, setTestimonials] = useState<DevoteeTestimonial[]>([]);
  const [galleryImages, setGalleryImages] = useState<HomeGalleryPhoto[]>(HOME_GALLERY_FALLBACKS);
  const [events, setEvents] = useState<{ id: string; event_name: string; start_date: string; end_date: string | null; image_url: string | null; location: string | null }[]>([]);
  const { t, isHindi } = useLanguage();
  const exploreSections = getExploreSections(isHindi);
  const { data: blogs = [] } = useBlogs("published");
  const { data: aartiSchedule = [], isLoading: isAartiLoading } = useAartiTimings(true);
  const { data: featuredPujas = [], isLoading: isFeaturedPujasLoading } = useFeaturedPujas(4);
  const { stats: visitorStats } = useVisitorCounter();

  const counter1 = useCountUp(500);
  const counter2 = useCountUp(visitorStats.totalVisitors);
  const counter3 = useCountUp(365);
  const counter4 = useCountUp(Math.max(featuredPujas.length, 19));

  // Scroll reveal refs for each section
  const revealStats = useScrollReveal();
  const revealExplore = useScrollReveal();
  const revealBlogs = useScrollReveal();
  const revealAarti = useScrollReveal();
  const revealPujas = useScrollReveal();
  const revealEvents = useScrollReveal();
  const revealGallery = useScrollReveal();
  const revealTestimonials = useScrollReveal();
  const revealCta = useScrollReveal();
  const revealEngage = useScrollReveal();
  const parallax = useParallax(0.35);

  // Staggered reveals
  const navStagger = useStaggerReveal(sections.length);
  const aartiStagger = useStaggerReveal(Math.max(aartiSchedule.length, 4));
  const pujaStagger = useStaggerReveal(Math.max(featuredPujas.length, 4));
  const galleryStagger = useStaggerReveal(Math.max(galleryImages.length, 6));
  const blogStagger = useStaggerReveal(Math.min(blogs.length, 3));

  // Fetch dynamic Events, Gallery Photos & Approved Testimonials from Supabase
  useEffect(() => {
    const loadDynamicHomeData = async () => {
      const todayIso = new Date().toISOString();
      const [upcomingRes, galleryRes, reviews] = await Promise.all([
        supabase
          .from("events")
          .select("id, event_name, start_date, end_date, image_url, location")
          .eq("is_active", true)
          .gte("start_date", todayIso)
          .order("start_date", { ascending: true })
          .limit(3),
        supabase
          .from("gallery_photos")
          .select("id, image_url, title, category")
          .eq("is_active", true)
          .order("display_order", { ascending: true })
          .limit(6),
        fetchApprovedTestimonials().catch(() => [] as DevoteeTestimonial[]),
      ]);

      let resolvedEvents = upcomingRes.data || [];
      if (resolvedEvents.length === 0) {
        const { data: latestEvents } = await supabase
          .from("events")
          .select("id, event_name, start_date, end_date, image_url, location")
          .eq("is_active", true)
          .order("start_date", { ascending: false })
          .limit(3);
        resolvedEvents = latestEvents || [];
      }

      const dbGallery = ((galleryRes.data as HomeGalleryPhoto[]) || []).filter(
        (photo) => Boolean(photo?.image_url)
      );

      setEvents(resolvedEvents);
      setGalleryImages(dbGallery.length > 0 ? dbGallery : HOME_GALLERY_FALLBACKS);
      setTestimonials(reviews);
    };
    void loadDynamicHomeData();
  }, []);

  // Auto-rotate testimonials cleanly when approved testimonials exist
  const changeTestimonial = useCallback((direction: "left" | "right") => {
    if (isTransitioning || testimonials.length <= 1) return;
    setIsTransitioning(true);
    setTestimonialDirection(direction);
    setTimeout(() => {
      setCurrentTestimonial((prev) =>
        direction === "right"
          ? (prev + 1) % testimonials.length
          : (prev - 1 + testimonials.length) % testimonials.length
      );
      setIsTransitioning(false);
    }, 300);
  }, [isTransitioning, testimonials.length]);

  useEffect(() => {
    if (testimonials.length <= 1) return;
    const timer = setInterval(() => {
      changeTestimonial("right");
    }, 5000);
    return () => clearInterval(timer);
  }, [changeTestimonial, testimonials.length]);

  return (
    <div className="min-h-screen bg-background">
      <SEOHead
        title="Kailash Mandir Agra | Kailash Mahadev Temple Agra — Official Website"
        description="Official site for kailash mandir, kailash mandir agra, kailash mahadev, kailash mahadev agra, kailash mahadev mandir agra, kailash mahadev temple agra. Timings, darshan, puja, live stream. Follow on Facebook, Instagram, YouTube & X."
        canonical="/"
        keywords={mergeKeywords("Kailash mandir timings", "live darshan", "puja booking Agra", "Mahashivratri")}

        jsonLd={[
          {
            "@context": "https://schema.org",
            "@type": "ReligiousOrganization",
            name: "Kailash Mahadev Temple Agra",
            alternateName: [...SITE_ALTERNATE_NAMES],
            url: "https://kailashmahadev.in",
            description:
              "Kailash mandir agra (Kailash Mahadev Temple) is a sacred Shiva temple in Sikandra, Agra, Uttar Pradesh, India — darshan timings, puja booking, and visitor guide.",
            sameAs: [...SAME_AS],
            address: {
              "@type": "PostalAddress",
              addressLocality: "Agra",
              addressRegion: "Uttar Pradesh",
              addressCountry: "IN",
            },
          },
          {
            "@context": "https://schema.org",
            "@type": "Place",
            name: "Kailash Mahadev Temple Agra",
            url: "https://kailashmahadev.in",
            description:
              "A famous Shiva temple near Sikandra in Agra that welcomes pilgrims and visitors seeking darshan, puja, and local travel guidance.",
            address: {
              "@type": "PostalAddress",
              addressLocality: "Agra",
              addressRegion: "Uttar Pradesh",
              addressCountry: "IN",
            },
          },
          {
            "@context": "https://schema.org",
            "@type": "TouristAttraction",
            name: "Kailash Mahadev Temple Agra",
            url: "https://kailashmahadev.in",
            description:
              "A well-known Shiva temple in Agra listed under Uttar Pradesh Tourism, favored by devotees for darshan, puja, and Mahashivratri celebrations.",
            sameAs: [...SAME_AS, "https://uptourism.gov.in/"],
            interactionStatistic: {
              "@type": "InteractionCounter",
              interactionType: "https://schema.org/VisitAction",
              userInteractionCount: visitorStats.totalVisitors,
            },
          },
          {
            "@context": "https://schema.org",
            "@type": "WebPage",
            name: "Kailash Mandir Agra | Kailash Mahadev Temple Agra — Official Website",
            url: "https://kailashmahadev.in/",
            dateModified: visitorStats.lastVisitDate,
            interactionStatistic: {
              "@type": "InteractionCounter",
              interactionType: "https://schema.org/VisitAction",
              userInteractionCount: visitorStats.totalVisitors,
            },
          },
          {
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: buildTempleAeoFaqs(aartiSchedule).map((faq) => ({
              "@type": "Question",
              name: faq.question,
              acceptedAnswer: {
                "@type": "Answer",
                text: `${faq.answer} (${faq.hindiAnswer})`,
              },
            })),
          },
          {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              {
                "@type": "ListItem",
                position: 1,
                name: "Home",
                item: "https://kailashmahadev.in",
              },
            ],
          },
        ]}
      />
      <Header />
      <main>
        <Hero />
        <LiveDarshan simple />
        {/* Homepage hero campaigns removed to avoid duplicate live-darshan static card */}
        <NoticeMarquee />
        <NextAartiCountdown />
        <div className="container mx-auto px-4 py-3 empty:hidden">
          <CampaignSlot locationKey="homepage.top" pageType="home" />
        </div>
        {/* ═══ Sacred Mantra Ticker ═══ */}
        <div className="bg-gradient-to-r from-maroon via-maroon-dark to-maroon py-2.5 overflow-hidden relative border-y border-gold/30 shadow-sm">
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-gold/10 to-transparent pointer-events-none" />
          <div className="flex animate-marquee whitespace-nowrap relative z-10">
            {[...sacredMantras, ...sacredMantras].map((mantra, i) => (
              <span key={i} className="mx-6 md:mx-10 text-gold-light font-heading text-sm md:text-base tracking-widest flex items-center gap-2 drop-shadow-sm font-medium">
                <Flame className="h-3.5 w-3.5 text-gold animate-diya-glow" />
                {mantra}
              </span>
            ))}
          </div>
        </div>

        {/* ═══ Animated Stats Bar ═══ */}
        <section ref={revealStats.ref} className={`relative py-8 md:py-10 bg-gradient-saffron overflow-hidden border-b border-gold/30 ${revealStats.className}`}>
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-amber-400/20 via-transparent to-transparent pointer-events-none" />
          <div className="container mx-auto px-4 relative z-10">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-6">
              {[
                { ref: counter1.ref, count: `${counter1.count}+`, label: t("index.stats.yearsHeritage"), sub: null },
                {
                  ref: counter2.ref,
                  count: `${Math.max(counter2.count, visitorStats.totalVisitors).toLocaleString("en-IN")}+`,
                  label: "Total Devotee Visits",
                  sub: visitorStats.todayVisits > 0 ? `+${visitorStats.todayVisits} today` : "Live website visits",
                },
                { ref: counter3.ref, count: `${counter3.count}`, label: t("index.stats.daysOpen"), sub: null },
                { ref: counter4.ref, count: `${counter4.count}+`, label: t("index.stats.sacredPujas"), sub: null },
              ].map((stat, i) => (
                <div
                  key={i}
                  ref={stat.ref}
                  className="text-center p-3.5 md:p-5 rounded-2xl bg-black/20 dark:bg-black/35 backdrop-blur-md border border-white/20 dark:border-white/10 shadow-lg transition-transform duration-300 hover:scale-105"
                >
                  <p className="text-2xl sm:text-3xl md:text-5xl font-heading font-bold text-white drop-shadow">{stat.count}</p>
                  <p className="text-xs md:text-sm text-white/90 font-medium mt-1">{stat.label}</p>
                  {stat.sub && (
                    <p className="text-[10px] md:text-xs text-gold-light font-medium mt-0.5">{stat.sub}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ═══ Mobile: Card-based Dashboard ═══ */}
        <MobileHomeCards />

        {/* ═══ Quick Navigation Cards — Desktop Only ═══ */}
        <section ref={revealExplore.ref} className={`hidden md:block border-y border-border/60 bg-muted/70 py-10 shadow-[0_20px_50px_rgba(15,23,42,0.04)] backdrop-blur-sm md:py-20 ${revealExplore.className}`}>
          <div className="container mx-auto px-4">
            <div className="text-center mb-8 md:mb-12">
              <h2 className="font-heading text-2xl md:text-4xl lg:text-5xl font-bold text-foreground mb-2 md:mb-4">
                {t("index.exploreTitle")} <span className="text-gradient-sacred">{t("index.exploreHighlight")}</span>
              </h2>
              <p className="text-muted-foreground text-sm md:text-base max-w-2xl mx-auto">
                {t("index.exploreSubtitle")}
              </p>
            </div>
            <div ref={navStagger.ref} className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3 md:gap-6">
              {exploreSections.map((section, i) => (
                <Link key={section.title} to={section.href}>
                  <Card
                    className={`group h-full overflow-hidden transition-all duration-500 hover:shadow-xl hover:-translate-y-2 ${section.borderColor} cursor-pointer active:scale-95 animate-tilt-3d ${
                      navStagger.visibleItems[i]
                        ? "opacity-100 translate-y-0"
                        : "opacity-0 translate-y-8"
                    }`}
                    style={{ transitionDelay: `${i * 50}ms` }}
                  >
                    <CardContent className="p-4 md:p-6 flex flex-col items-center text-center">
                      <div className={`w-12 h-12 md:w-14 md:h-14 rounded-2xl ${section.bg} flex items-center justify-center mb-3 md:mb-4 group-hover:scale-110 group-hover:rotate-3 transition-all duration-300`}>
                        <section.icon className={`h-6 w-6 md:h-7 md:w-7 ${section.color}`} />
                      </div>
                      <h3 className="font-heading font-semibold text-foreground text-sm md:text-base mb-0.5 md:mb-1 leading-tight">{section.title}</h3>
                      <p className="text-xs md:text-sm text-muted-foreground line-clamp-2">{section.description}</p>
                      <ArrowRight className={`h-4 w-4 ${section.color} mt-2 md:opacity-0 md:group-hover:opacity-100 md:group-hover:translate-x-1 transition-all duration-300`} />
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          </div>
        </section>

        <TempleDivider />

        {/* ═══ Blog & Insights — Featured Posts ═══ */}
        {blogs.length > 0 && (
          <>
            <section ref={revealBlogs.ref} className={`py-10 md:py-20 bg-background ${revealBlogs.className}`}>
              <div className="container mx-auto px-4">
                <div className="text-center mb-8 md:mb-12">
                  <Badge className="mb-3 bg-primary/10 text-primary border-primary/20">
                    <BookOpen className="h-3 w-3 mr-1" />
                    Blog & Insights
                  </Badge>
                  <h2 className="font-heading text-2xl md:text-4xl font-bold text-foreground mb-2">
                    Explore Spiritual <span className="text-gradient-sacred">Wisdom</span>
                  </h2>
                  <p className="text-muted-foreground text-sm md:text-base max-w-2xl mx-auto">
                    Discover articles about temple rituals, spiritual teachings, and temple updates
                  </p>
                </div>

                {/* Desktop: 3 Column Grid */}
                <div ref={blogStagger.ref} className="hidden md:grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6 max-w-5xl mx-auto mb-6">
                  {blogs.slice(0, 3).map((blog, i) => (
                    <Link key={blog.id} to={`/blog/${blog.slug}`}>
                      <Card
                        className={`group h-full overflow-hidden transition-all duration-500 hover:shadow-xl hover:-translate-y-2 cursor-pointer ${
                          blogStagger.visibleItems[i]
                            ? "opacity-100 translate-y-0"
                            : "opacity-0 translate-y-8"
                        }`}
                        style={{ transitionDelay: `${i * 100}ms` }}
                      >
                        {blog.featured_image_url && (
                          <div className="h-40 overflow-hidden">
                            <img
                              src={blog.featured_image_url}
                              alt={blog.title}
                              className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                              loading="lazy"
                            />
                          </div>
                        )}
                        <CardContent className="p-4 md:p-5 flex flex-col h-full">
                          <div className="mb-2">
                            <Badge className="bg-primary/10 text-primary border-primary/20 text-xs">
                              {blog.category?.name || blog.category_id || "Insights"}
                            </Badge>
                          </div>
                          <h3 className="font-heading font-semibold text-foreground text-base md:text-lg mb-2 line-clamp-2 group-hover:text-primary transition-colors">
                            {blog.title}
                          </h3>
                          <p className="text-sm text-muted-foreground line-clamp-2 mb-3 flex-grow">
                            {blog.excerpt}
                          </p>
                          <div className="flex items-center justify-between text-xs text-muted-foreground">
                            <span>{formatBlogDate(blog.published_at, blog.created_at)}</span>
                            <div className="flex items-center gap-1">
                              <Eye className="h-3 w-3" />
                              <span>{blog.view_count || 0}</span>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    </Link>
                  ))}
                </div>

                {/* Mobile: Vertical Stack */}
                <div className="md:hidden space-y-3 mb-6">
                  {blogs.slice(0, 2).map((blog) => (
                    <Link key={blog.id} to={`/blog/${blog.slug}`}>
                      <Card className="group overflow-hidden hover:shadow-lg transition-all duration-300 cursor-pointer">
                        <div className="flex gap-3">
                          {blog.featured_image_url && (
                            <div className="w-20 h-20 shrink-0 overflow-hidden rounded-l-lg">
                              <img
                                src={blog.featured_image_url}
                                alt={blog.title}
                                className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                                loading="lazy"
                              />
                            </div>
                          )}
                          <CardContent className="p-3 flex flex-col justify-between flex-grow">
                            <div>
                              <Badge className="bg-primary/10 text-primary border-primary/20 text-xs mb-1">
                                {blog.category?.name || blog.category_id || "Insights"}
                              </Badge>
                              <h3 className="font-heading font-semibold text-foreground text-sm line-clamp-2 group-hover:text-primary transition-colors">
                                {blog.title}
                              </h3>
                            </div>
                            <div className="flex items-center justify-between text-xs text-muted-foreground">
                              <span>{formatBlogDate(blog.published_at, blog.created_at)}</span>
                              <div className="flex items-center gap-1">
                                <Eye className="h-3 w-3" />
                                <span>{blog.view_count || 0}</span>
                              </div>
                            </div>
                          </CardContent>
                        </div>
                      </Card>
                    </Link>
                  ))}
                </div>

                <div className="text-center">
                  <Link to="/blogs">
                    <Button variant="outline" className="border-primary text-primary hover:bg-primary hover:text-primary-foreground group">
                      Read All Articles <ArrowRight className="ml-2 h-4 w-4 group-hover:translate-x-1 transition-transform" />
                    </Button>
                  </Link>
                </div>
              </div>
            </section>

            <TempleDivider />
          </>
        )}

        {/* ═══ Today's Aarti Schedule — Staggered ═══ */}
        <section ref={revealAarti.ref} className={`py-12 md:py-20 bg-gradient-to-b from-background via-amber-50/25 to-background dark:from-background dark:via-card/40 dark:to-background relative overflow-hidden ${revealAarti.className}`}>
          {/* Subtle ambient sacred aura - motion safe */}
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-amber-500/8 via-gold/4 to-transparent pointer-events-none" aria-hidden="true" />
          
          <div className="container mx-auto px-4 relative z-10">
            <div className="text-center mb-8 md:mb-12">
              <Badge className="mb-3 bg-primary/10 text-primary border-primary/20">
                <Clock className="h-3 w-3 mr-1" />
                {t("index.todaysSchedule")}
              </Badge>
              <h2 className="font-heading text-2xl md:text-4xl font-bold text-foreground mb-2">
                {t("darshan.title")} <span className="text-gradient-sacred">{t("darshan.titleHighlight")}</span>
              </h2>
              <p className="text-muted-foreground text-sm md:text-base max-w-xl mx-auto">
                {t("darshan.subtitle")}
              </p>
            </div>
            
            <div className="flex items-center justify-between sm:hidden mb-2 text-xs text-muted-foreground">
              <span>Today&apos;s Timings</span>
              <span className="text-primary font-medium flex items-center gap-1">Swipe <ArrowRight className="h-3 w-3" /></span>
            </div>
            <div ref={aartiStagger.ref} className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5 md:gap-5 max-w-7xl mx-auto">
              {isAartiLoading
                ? Array.from({ length: 6 }).map((_, i) => (
                    <Card
                      key={`skeleton-${i}`}
                      className={`animate-pulse border-border/60 bg-muted/50 rounded-2xl ${
                        aartiStagger.visibleItems[i] ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"
                      }`}
                      style={{ transitionDelay: `${i * 80}ms` }}
                    >
                      <CardContent className="p-5 h-48" />
                    </Card>
                  ))
                : aartiSchedule.length > 0
                ? aartiSchedule.map((aarti, i) => {
                    const status = getAartiStatus(aarti.start_time, aarti.end_time);
                    const Icon = getIconForAarti(aarti.name);
                    const isLive = status === "Live";
                    const isUpcoming = status === "Upcoming";
                    
                    return (
                      <Card
                        key={aarti.id}
                        className={`group relative flex flex-col justify-between h-full rounded-2xl transition-all duration-300 hover:-translate-y-1 hover:shadow-xl ${
                          isLive
                            ? "border-red-500/60 bg-gradient-to-b from-red-500/10 via-background to-card shadow-md shadow-red-500/10 dark:from-red-950/20"
                            : aarti.is_special
                            ? "border-gold/50 bg-gradient-to-b from-gold/15 via-background to-card shadow-sm shadow-gold/15"
                            : isUpcoming
                            ? "border-primary/40 bg-gradient-to-b from-primary/8 via-background to-card shadow-sm hover:border-primary/70"
                            : "border-border/60 bg-card/85 opacity-90 hover:opacity-100 hover:border-gold/40"
                        } ${
                          aartiStagger.visibleItems[i] ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"
                        }`}
                        style={{ transitionDelay: `${i * 80}ms` }}
                      >
                        <CardContent className="p-4 sm:p-5 flex flex-col justify-between h-full space-y-3.5">
                          {/* Top: Icon + Status Badges */}
                          <div className="flex items-center justify-between gap-2">
                            <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-transform duration-300 group-hover:scale-105 ${
                              isLive
                                ? "bg-red-500/15 text-red-600 dark:text-red-400"
                                : aarti.is_special
                                ? "bg-gold/20 text-gold-dark dark:text-gold-light"
                                : "bg-primary/10 text-primary"
                            }`}>
                              <Icon className="h-5 w-5" />
                            </div>

                            <div className="flex flex-wrap items-center justify-end gap-1.5">
                              {aarti.is_special && (
                                <Badge className="bg-gold/20 text-gold-dark dark:text-gold-light border-gold/40 text-[10px] px-1.5 py-0.5 font-medium shadow-none">
                                  <Sparkles className="h-2.5 w-2.5 mr-0.5 inline" />
                                  Special
                                </Badge>
                              )}
                              <Badge className={`text-[10px] px-2 py-0.5 font-semibold shadow-none ${
                                isLive
                                  ? "bg-red-500 text-white"
                                  : isUpcoming
                                  ? "bg-primary/15 text-primary border border-primary/30"
                                  : "bg-muted text-muted-foreground border border-border/50"
                              }`}>
                                {isLive && <span className="w-1.5 h-1.5 rounded-full bg-white mr-1 inline-block animate-ping" />}
                                {status}
                              </Badge>
                            </div>
                          </div>

                          {/* Center: Title & Timing */}
                          <div className="space-y-2 text-center">
                            <h4 className="font-heading text-sm sm:text-base font-bold text-foreground group-hover:text-primary transition-colors min-h-[2.5rem] flex items-center justify-center leading-snug">
                              {aarti.name}
                            </h4>
                            
                            {/* Timing badge with Clock icon & non-breaking span */}
                            <div className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1 rounded-lg bg-primary/10 text-primary font-semibold text-xs whitespace-nowrap border border-primary/20 w-full">
                              <Clock className="h-3 w-3 shrink-0" />
                              <span>{formatTime(aarti.start_time)} – {formatTime(aarti.end_time)}</span>
                            </div>

                            {/* Description with normalized height */}
                            <p className="text-[11px] text-muted-foreground line-clamp-2 leading-relaxed min-h-[2rem]">
                              {aarti.description || "Sacred daily darshan & aarti ceremony"}
                            </p>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })
                : (
                  <div className="col-span-full rounded-3xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
                    No active aarti timings are available right now. Please check the full schedule page for the latest timing updates.
                  </div>
                )}
            </div>
            
            <div className="text-center mt-8">
              <Link to="/darshan-timings">
                <Button variant="outline" className="rounded-xl border-primary text-primary hover:bg-primary hover:text-primary-foreground group px-6 py-2.5 shadow-sm">
                  {t("common.viewFullSchedule")} <ArrowRight className="ml-2 h-4 w-4 group-hover:translate-x-1 transition-transform" />
                </Button>
              </Link>
            </div>
          </div>
        </section>

        <TempleDivider />

        {/* ═══ Featured Pujas — Staggered with 3D hover ═══ */}
        <section ref={revealPujas.ref} className={`py-12 md:py-20 bg-muted/60 dark:bg-card/30 temple-pattern relative overflow-hidden ${revealPujas.className}`}>
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-amber-500/5 via-gold/3 to-transparent pointer-events-none" aria-hidden="true" />
          <div className="container mx-auto px-4 relative z-10">
            <div className="text-center mb-8 md:mb-12">
              <Badge className="mb-3 bg-saffron/10 text-saffron border-saffron/20">
                <BookOpen className="h-3 w-3 mr-1" />
                {t("index.sacredServices")}
              </Badge>
              <h2 className="font-heading text-2xl md:text-4xl font-bold text-foreground mb-2">
                {t("index.featuredPujas")} <span className="text-gradient-sacred">{t("index.featuredPujasHighlight")}</span>
              </h2>
              <p className="text-muted-foreground text-sm md:text-base max-w-xl mx-auto">
                {t("index.featuredPujasSubtitle")}
              </p>
            </div>
            <div ref={pujaStagger.ref} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
              {isFeaturedPujasLoading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <Card key={`puja-skeleton-${i}`} className="h-80 rounded-2xl animate-pulse bg-muted/50 border-border/50" />
                ))
              ) : featuredPujas.length > 0 ? (
                featuredPujas.map((puja, i) => {
                  const pujaImg = getPujaImage(puja, "");
                  const displayName = cleanPujaDisplayText(puja.name);
                  return (
                    <Link key={puja.id} to={`/puja/${puja.slug}`} className="flex">
                      <Card
                        className={`group overflow-hidden w-full flex flex-col justify-between rounded-2xl transition-all duration-300 hover:shadow-2xl hover:-translate-y-1.5 border border-border/70 dark:border-border/40 hover:border-gold/50 bg-card ${
                          pujaStagger.visibleItems[i] ?? true
                            ? "opacity-100 translate-y-0"
                            : "opacity-0 translate-y-10"
                        }`}
                        style={{ transitionDelay: `${i * 120}ms` }}
                      >
                        <div>
                          <div className="relative aspect-[16/10] overflow-hidden bg-muted">
                            {pujaImg ? (
                              <img src={pujaImg} alt={displayName} className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" loading="lazy" />
                            ) : null}
                            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                            <Badge className="absolute top-3 left-3 bg-black/65 text-gold-light border border-gold/30 text-[10px]">
                              {getPujaCategoryLabel(puja.category)}
                            </Badge>
                            <Badge className="absolute top-3 right-3 bg-gold text-accent-foreground font-semibold shadow-md">
                              ₹{Number(puja.price || 0).toLocaleString("en-IN")}
                            </Badge>
                          </div>
                          <CardContent className="p-4 sm:p-5 space-y-2">
                            <h3 className="font-heading font-bold text-foreground text-base sm:text-lg min-h-[2.5rem] flex items-center leading-snug group-hover:text-primary transition-colors line-clamp-2">
                              {displayName}
                            </h3>
                            <p className="text-xs sm:text-sm text-muted-foreground line-clamp-2 leading-relaxed min-h-[2.5rem]">
                              {puja.shortDescription || puja.description}
                            </p>
                          </CardContent>
                        </div>
                        <div className="p-4 sm:p-5 pt-0">
                          <Button size="sm" className="w-full rounded-xl bg-gradient-saffron hover:opacity-90 text-primary-foreground group-hover:glow-saffron transition-shadow font-semibold">
                            {t("common.bookNow")} <ArrowRight className="ml-1 h-3.5 w-3.5 group-hover:translate-x-1 transition-transform" />
                          </Button>
                        </div>
                      </Card>
                    </Link>
                  );
                })
              ) : (
                <div className="col-span-full rounded-2xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
                  Pujas are updating. <Link to="/pujas" className="text-primary underline">View all pujas</Link>
                </div>
              )}
            </div>
            <div className="text-center mt-8">
              <Link to="/pujas">
                <Button variant="outline" className="rounded-xl border-primary text-primary hover:bg-primary hover:text-primary-foreground group px-6 py-2.5 shadow-sm">
                  View All Pujas <ArrowRight className="ml-2 h-4 w-4 group-hover:translate-x-1 transition-transform" />
                </Button>
              </Link>
            </div>
          </div>
        </section>

        <TempleDivider />

        {/* ═══ Upcoming Events Preview ═══ */}
        <section ref={revealEvents.ref} className={`py-12 md:py-20 bg-gradient-to-b from-background via-amber-50/20 to-background dark:from-background dark:via-card/30 dark:to-background relative overflow-hidden ${revealEvents.className}`}>
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-amber-500/5 via-transparent to-transparent pointer-events-none" aria-hidden="true" />
          <div className="container mx-auto px-4 relative z-10">
            <div className="text-center mb-8 md:mb-12">
              <Badge className="mb-3 bg-maroon/10 text-maroon border-maroon/20">
                <CalendarDays className="h-3 w-3 mr-1" />
                Upcoming Events
              </Badge>
              <h2 className="font-heading text-2xl md:text-4xl font-bold text-foreground mb-2">
                {t("index.sacredCelebrations")} <span className="text-gradient-sacred">{t("index.sacredCelebrationsHighlight")}</span>
              </h2>
            </div>
            {events.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6 max-w-5xl mx-auto">
                {events.map((event, i) => (
                  <Card key={event.id} className="group overflow-hidden transition-all duration-500 hover:shadow-xl hover:-translate-y-2 animate-tilt-3d" style={{ animationDelay: `${i * 150}ms` }}>
                    <div className="h-40 overflow-hidden bg-muted">
                      <img
                        src={event.image_url || festival}
                        alt={event.event_name}
                        className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                        loading="lazy"
                        onError={(e) => {
                          if (e.currentTarget.src !== festival) {
                            e.currentTarget.src = festival;
                          }
                        }}
                      />
                    </div>
                    <CardContent className="p-4 md:p-5">
                      <h3 className="font-heading font-semibold text-foreground text-lg mb-2">{event.event_name}</h3>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
                        <CalendarDays className="h-4 w-4 text-primary" />
                        <span>{new Date(event.start_date).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}</span>
                      </div>
                      {event.location && (
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <MapPin className="h-4 w-4 text-primary" />
                          <span>{event.location}</span>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <div className="max-w-xl mx-auto rounded-2xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
                No temple events published yet. Check <Link to="/events" className="text-primary underline">all temple celebrations</Link>.
              </div>
            )}
            <div className="text-center mt-6">
              <Link to="/events">
                <Button variant="outline" className="border-maroon text-maroon hover:bg-maroon hover:text-secondary-foreground group">
                  {t("common.viewAllEvents")} <ArrowRight className="ml-2 h-4 w-4 group-hover:translate-x-1 transition-transform" />
                </Button>
              </Link>
            </div>
          </div>
        </section>

        <TempleDivider />

        {/* ═══ Photo Gallery — 3D Tilt + Staggered ═══ */}
        <section ref={revealGallery.ref} className={`py-12 md:py-20 bg-muted/60 dark:bg-card/40 temple-pattern overflow-hidden relative ${revealGallery.className}`}>
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-gold/5 via-transparent to-transparent pointer-events-none" aria-hidden="true" />
          <div className="container mx-auto px-4 relative z-10">
            <div className="text-center mb-8 md:mb-12">
              <Badge className="mb-3 bg-gold/10 text-gold border-gold/20">
                <Camera className="h-3 w-3 mr-1" />
                Photo Gallery
              </Badge>
              <h2 className="font-heading text-2xl md:text-4xl font-bold text-foreground mb-2">
                {t("gallery.title")} <span className="text-gradient-sacred">{t("index.divineHighlight")}</span>
              </h2>
            </div>
            {galleryImages.length > 0 ? (
              <div ref={galleryStagger.ref} className="grid grid-cols-2 md:grid-cols-3 gap-3 md:gap-4">
                {galleryImages.map((img, i) => (
                  <Link
                    key={img.id}
                    to="/gallery"
                    className={`group relative aspect-square rounded-xl overflow-hidden cursor-pointer border border-gold/15 bg-card animate-tilt-3d transition-all duration-500 ${
                      galleryStagger.visibleItems[i] ?? true
                        ? "opacity-100 scale-100"
                        : "opacity-0 scale-90"
                    }`}
                    style={{
                      transitionDelay: `${i * 80}ms`,
                    }}
                  >
                    <img
                      src={img.image_url}
                      alt={img.title || "Kailash Mahadev Temple Photo"}
                      className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                      onError={(e) => {
                        const fallback = HOME_GALLERY_FALLBACKS[i % HOME_GALLERY_FALLBACKS.length].image_url;
                        if (e.currentTarget.src !== fallback) {
                          e.currentTarget.src = fallback;
                        }
                      }}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-maroon/80 via-maroon/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-400" />
                    <div className="absolute bottom-0 left-0 right-0 p-3 translate-y-full group-hover:translate-y-0 transition-transform duration-400">
                      <p className="text-primary-foreground font-heading font-semibold text-sm">{img.title}</p>
                    </div>
                    {/* Shimmer overlay */}
                    <div className="absolute inset-0 animate-shimmer opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />
                  </Link>
                ))}
              </div>
            ) : (
              <div className="max-w-xl mx-auto rounded-2xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
                Temple gallery photos will appear here as added in Admin Gallery.
              </div>
            )}
            <div className="text-center mt-6">
              <Link to="/gallery">
                <Button variant="outline" className="border-gold text-gold hover:bg-gold hover:text-accent-foreground group">
                  {t("common.viewFullGallery")} <ArrowRight className="ml-2 h-4 w-4 group-hover:translate-x-1 transition-transform" />
                </Button>
              </Link>
            </div>
          </div>
        </section>

        <TempleDivider />

        {/* ═══ Testimonials — Smooth Slide Transitions ═══ */}
        <section ref={revealTestimonials.ref} className={`py-12 md:py-20 bg-gradient-to-b from-background via-amber-50/20 to-background dark:from-background dark:via-muted/20 dark:to-background relative overflow-hidden ${revealTestimonials.className}`}>
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom,_var(--tw-gradient-stops))] from-amber-500/5 via-transparent to-transparent pointer-events-none" aria-hidden="true" />
          <div className="container mx-auto px-4 relative z-10">
            <div className="text-center mb-8 md:mb-12">
              <Badge className="mb-3 bg-primary/10 text-primary border-primary/20">
                <Quote className="h-3 w-3 mr-1" />
                Devotee Stories
              </Badge>
              <h2 className="font-heading text-2xl md:text-4xl font-bold text-foreground mb-2">
                {t("index.voicesOf")} <span className="text-gradient-sacred">{t("index.devotion")}</span>
              </h2>
            </div>
            {testimonials.length > 0 ? (
              <div className="max-w-3xl mx-auto relative">
                <Card className="border-gold/20 bg-card overflow-hidden">
                  <CardContent className="p-6 md:p-10 text-center">
                    <Quote className="h-8 w-8 text-gold/40 mx-auto mb-4" />
                    <div
                      className={`transition-all duration-300 ease-in-out ${
                        isTransitioning
                          ? testimonialDirection === "right"
                            ? "opacity-0 -translate-x-4"
                            : "opacity-0 translate-x-4"
                          : "opacity-100 translate-x-0"
                      }`}
                    >
                      {(() => {
                        const activeItem = testimonials[currentTestimonial % testimonials.length];
                        return (
                          <>
                            <p className="text-foreground text-base md:text-lg leading-relaxed mb-6 italic">
                              "{activeItem.review_text}"
                            </p>
                            <div className="flex justify-center gap-1 mb-4">
                              {Array.from({ length: activeItem.rating || 5 }).map((_, i) => (
                                <Star key={i} className="h-4 w-4 fill-gold text-gold" />
                              ))}
                            </div>
                            <p className="font-heading font-semibold text-foreground">{activeItem.devotee_name}</p>
                            <p className="text-sm text-muted-foreground flex items-center justify-center gap-1">
                              <MapPin className="h-3 w-3" /> {activeItem.location || "Agra"}
                            </p>
                            {activeItem.admin_reply && (
                              <p className="mt-4 mx-auto max-w-xl rounded-xl bg-primary/5 border border-primary/15 px-4 py-2 text-xs text-muted-foreground">
                                <strong className="text-primary">Temple Response:</strong> {activeItem.admin_reply}
                              </p>
                            )}
                          </>
                        );
                      })()}
                    </div>
                  </CardContent>
                </Card>
                {testimonials.length > 1 && (
                  <div className="flex justify-center items-center gap-2 mt-4">
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-8 w-8 rounded-full hover:bg-gold/10 hover:border-gold transition-colors"
                      onClick={() => changeTestimonial("left")}
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    {testimonials.map((_, i) => (
                      <button
                        key={i}
                        onClick={() => {
                          if (i === currentTestimonial) return;
                          setTestimonialDirection(i > currentTestimonial ? "right" : "left");
                          setIsTransitioning(true);
                          setTimeout(() => {
                            setCurrentTestimonial(i);
                            setIsTransitioning(false);
                          }, 300);
                        }}
                        className={`h-2 rounded-full transition-all duration-300 ${
                          i === currentTestimonial ? "bg-gold w-6" : "bg-muted-foreground/30 w-2 hover:bg-gold/50"
                        }`}
                      />
                    ))}
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-8 w-8 rounded-full hover:bg-gold/10 hover:border-gold transition-colors"
                      onClick={() => changeTestimonial("right")}
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              <div className="max-w-2xl mx-auto">
                <Card className="border-gold/20 bg-card text-center">
                  <CardContent className="p-8 space-y-3">
                    <Quote className="h-8 w-8 text-gold/40 mx-auto" />
                    <p className="text-sm md:text-base text-muted-foreground">
                      Completed a Puja or offered a Sacred Donation? Share your blessings &amp; experience from your devotee dashboard.
                    </p>
                    <Link to="/dashboard/bookings">
                      <Button variant="outline" size="sm" className="border-primary/40 text-primary">
                        Share Devotee Experience
                      </Button>
                    </Link>
                  </CardContent>
                </Card>
              </div>
            )}
          </div>
        </section>

        <TempleDivider />

        <section className="container mx-auto px-4 py-8 md:py-12 bg-gradient-to-br from-maroon/10 via-gold/5 to-maroon/10 rounded-2xl border border-gold/20 shadow-lg overflow-hidden">
          <div className="max-w-7xl mx-auto">
            <div className="text-center mb-6 md:mb-8">
              <p className="text-xs md:text-sm uppercase tracking-[0.2em] text-gold/80 mb-2">Visitor Information</p>
              <h2 className="font-heading text-2xl md:text-3xl font-bold text-foreground">
                Kailash Mahadev Temple Agra
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4 mb-6">
              <article className="rounded-2xl border border-gold/30 bg-background/70 p-4 shadow-md hover:shadow-lg transition-shadow">
                <h3 className="font-heading text-sm md:text-base font-semibold text-foreground mb-2">Temple Timings</h3>
                <p className="text-xs md:text-sm text-muted-foreground leading-relaxed">
                  Kailash Mahadev Temple Agra offers daily darshan in the morning and evening. <Link to="/darshan-timings" className="text-gold underline hover:text-gold-light">View Timings</Link>
                </p>
              </article>

              <article className="rounded-2xl border border-gold/30 bg-background/70 p-4 shadow-md hover:shadow-lg transition-shadow">
                <h3 className="font-heading text-sm md:text-base font-semibold text-foreground mb-2">How to Reach</h3>
                <p className="text-xs md:text-sm text-muted-foreground leading-relaxed">
                  Located near Sikandra in Agra. Reach by taxi, auto or local transport. <Link to="/contact" className="text-gold underline hover:text-gold-light">Route Guide</Link>
                </p>
              </article>

              <article className="rounded-2xl border border-gold/30 bg-background/70 p-4 shadow-md hover:shadow-lg transition-shadow">
                <h3 className="font-heading text-sm md:text-base font-semibold text-foreground mb-2">Temple History</h3>
                <p className="text-xs md:text-sm text-muted-foreground leading-relaxed">
                  Ancient Shiva heritage with unique twin Shivlings. <Link to="/about" className="text-gold underline hover:text-gold-light">Learn More</Link>
                </p>
              </article>

              <article className="rounded-2xl border border-gold/30 bg-background/70 p-4 shadow-md hover:shadow-lg transition-shadow">
                <h3 className="font-heading text-sm md:text-base font-semibold text-foreground mb-2">Festivals</h3>
                <p className="text-xs md:text-sm text-muted-foreground leading-relaxed">
                  Major destination during Mahashivratri and Shravan month. <Link to="/events" className="text-gold underline hover:text-gold-light">View Events</Link>
                </p>
              </article>

              <article className="rounded-2xl border border-gold/30 bg-background/70 p-4 shadow-md hover:shadow-lg transition-shadow">
                <h3 className="font-heading text-sm md:text-base font-semibold text-foreground mb-2">Visitor Info</h3>
                <p className="text-xs md:text-sm text-muted-foreground leading-relaxed">
                  Updated {getIstFormattedDate(visitorStats.lastVisitDate)}. {visitorStats.totalVisitors.toLocaleString("en-IN")}+ devotee visits recorded. Arrive early, follow temple etiquette, and respect worship areas.
                </p>
              </article>

              <article className="rounded-2xl border border-gold/30 bg-background/70 p-4 shadow-md hover:shadow-lg transition-shadow">
                <h3 className="font-heading text-sm md:text-base font-semibold text-foreground mb-2">Nearby Places</h3>
                <p className="text-xs md:text-sm text-muted-foreground leading-relaxed">
                  Explore Agra landmarks around Sikandra. <Link to="/gallery" className="text-gold underline hover:text-gold-light">View Gallery</Link>
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* ═══ Bilingual Direct-Answer AEO FAQ & Geographic Authority ═══ */}
        <TempleAeoFaqSection aartiTimings={aartiSchedule} />

        {/* ═══ Engage With Us ═══ */}
        <section ref={revealEngage.ref} className={`py-10 md:py-16 bg-muted ${revealEngage.className}`}>
          <div className="container mx-auto px-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
              {[
                { to: "/live-darshan", icon: Video, color: "text-primary", bg: "bg-primary/10", border: "border-primary/20", title: t("index.liveDarshan"), desc: t("index.liveDarshanDesc") },
                { to: "/contact", icon: Phone, color: "text-maroon", bg: "bg-maroon/10", border: "border-maroon/20", title: t("index.contactTemple"), desc: t("index.contactDesc") },
              ].map((item, i) => (
                <Link key={i} to={item.to} className="group">
                  <Card className={`h-full ${item.border} transition-all duration-500 hover:shadow-xl hover:-translate-y-2 animate-tilt-3d`}>
                    <CardContent className="p-5 md:p-6 flex items-center gap-4">
                      <div className={`w-12 h-12 rounded-full ${item.bg} flex items-center justify-center shrink-0 group-hover:scale-110 group-hover:rotate-6 transition-all duration-300`}>
                        <item.icon className={`h-6 w-6 ${item.color}`} />
                      </div>
                      <div>
                        <h3 className="font-heading font-semibold text-foreground">{item.title}</h3>
                        <p className="text-sm text-muted-foreground">{item.desc}</p>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          </div>
        </section>
      </main>
      
      <Footer />
    </div>
  );
};

export default Index;
