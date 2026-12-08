import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEOHead from "@/components/SEOHead";
import TempleDivider from "@/components/TempleDivider";
import { PujaBookingDialog } from "@/components/PujaBookingDialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CalendarCheck,
  Check,
  CheckCircle2,
  Clock,
  Globe,
  Heart,
  Home,
  Loader2,
  MapPin,
  ShieldCheck,
  Sparkles,
  Tag,
  Ticket,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  cleanPujaDisplayText,
  formatDurationLabel,
  getPujaCategoryLabel,
  getPujaImage,
  normalizePujaRecord,
  normalizeSlug,
  type NormalizedPuja,
} from "@/lib/pujaCms";
import { lookupAndValidateCoupon, type AppliedCouponResult } from "@/lib/coupons";
import { fetchPujaSlotAvailability, type SlotAvailabilityItem } from "@/lib/pujaSlots";
import { BASE_URL, mergeKeywords } from "@/constants/seo";

const PujaDetailPage = ({ embedded = false }: { embedded?: boolean }) => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { t } = useLanguage();

  const [puja, setPuja] = useState<NormalizedPuja | null>(null);
  const [relatedPujas, setRelatedPujas] = useState<NormalizedPuja[]>([]);
  const [loading, setLoading] = useState(true);
  const [isFavorite, setIsFavorite] = useState(false);
  const [activeMediaIndex, setActiveMediaIndex] = useState(0);
  const [selectedChargeStates, setSelectedChargeStates] = useState<Record<number, boolean>>({});
  const [bookingDialogOpen, setBookingDialogOpen] = useState(false);
  const [quickSlotDate, setQuickSlotDate] = useState<Date | undefined>();
  const [quickSlotTime, setQuickSlotTime] = useState<string | undefined>();
  const [tomorrowSlots, setTomorrowSlots] = useState<SlotAvailabilityItem[]>([]);

  // Coupon state
  const [couponInput, setCouponInput] = useState("");
  const [couponLoading, setCouponLoading] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCouponResult | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);

  const fetchPujaData = useCallback(async () => {
    if (!slug) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await (supabase.from("pujas" as any) as any)
        .select("*, puja_categories(*), puja_details(*), puja_booking_settings(*), puja_seo(*), puja_media(*), puja_benefits(*)")
        .eq("is_active", true);

      if (error) {
        console.error("Error fetching puja details:", error);
        toast.error("Failed to load puja details.");
        setPuja(null);
        return;
      }

      const normalizedAll = ((data || []) as Array<Record<string, unknown>>)
        .map((row) => normalizePujaRecord(row as any))
        .filter((item) => item.active !== false);

      const targetSlug = decodeURIComponent(slug).trim().toLowerCase();
      const matched =
        normalizedAll.find(
          (item) =>
            item.slug.toLowerCase() === targetSlug ||
            item.id.toLowerCase() === targetSlug ||
            normalizeSlug(item.name) === targetSlug
        ) || null;

      setPuja(matched);
      setActiveMediaIndex(0);
      setSelectedChargeStates({});
      setAppliedCoupon(null);
      setCouponInput("");
      setCouponError(null);

      if (matched) {
        const sameCategory = normalizedAll.filter(
          (item) => item.id !== matched.id && item.category.toLowerCase() === matched.category.toLowerCase()
        );
        const others = normalizedAll.filter(
          (item) => item.id !== matched.id && item.category.toLowerCase() !== matched.category.toLowerCase()
        );
        setRelatedPujas([...sameCategory, ...others].slice(0, 3));
      } else {
        setRelatedPujas([]);
      }
    } catch (err) {
      console.error("Unexpected error loading puja detail:", err);
      toast.error("Failed to load puja details.");
    } finally {
      setLoading(false);
    }
  }, [slug]);

  const userId = user?.id ?? null;

  const fetchFavoriteStatus = useCallback(async (pujaId: string) => {
    if (!userId) {
      setIsFavorite(false);
      return;
    }
    try {
      const { data } = await supabase
        .from("favorite_pujas")
        .select("id")
        .eq("user_id", userId)
        .eq("puja_id", pujaId)
        .maybeSingle();
      setIsFavorite(Boolean(data));
    } catch {
      setIsFavorite(false);
    }
  }, [userId]);

  useEffect(() => {
    void fetchPujaData();
  }, [fetchPujaData]);

  useEffect(() => {
    if (puja?.id) {
      void fetchFavoriteStatus(puja.id);
    }
  }, [puja?.id, fetchFavoriteStatus]);

  useEffect(() => {
    if (!puja?.id) {
      setTomorrowSlots([]);
      return;
    }
    let active = true;
    const tmrw = new Date();
    tmrw.setDate(tmrw.getDate() + 1);
    const tmrwIso = tmrw.toISOString().slice(0, 10);
    void fetchPujaSlotAvailability(puja.id, tmrwIso, puja.durationMinutes).then((list) => {
      if (active) setTomorrowSlots(list);
    });
    return () => {
      active = false;
    };
  }, [puja?.id, puja?.durationMinutes]);

  const toggleFavorite = async () => {
    if (!puja) return;
    if (!user) {
      toast.error(t("pujas.signInToFav"));
      navigate("/auth");
      return;
    }

    if (isFavorite) {
      const { error } = await supabase
        .from("favorite_pujas")
        .delete()
        .eq("user_id", user.id)
        .eq("puja_id", puja.id);
      if (error) {
        toast.error("Failed to remove favorite");
      } else {
        setIsFavorite(false);
        toast.success("Removed from favorites");
      }
    } else {
      const { error } = await supabase
        .from("favorite_pujas")
        .insert({ user_id: user.id, puja_id: puja.id });
      if (error) {
        toast.error("Failed to add favorite");
      } else {
        setIsFavorite(true);
        toast.success("Added to favorites!");
      }
    }
  };

  const gallery = useMemo(() => {
    if (!puja) return [];
    if (puja.media && puja.media.length > 0) return puja.media;
    const fallbackUrl = getPujaImage(puja, "");
    return fallbackUrl
      ? [
          {
            url: fallbackUrl,
            role: "image",
            mediaType: "image" as const,
            altText: cleanPujaDisplayText(puja.name),
            isPrimary: true,
          },
        ]
      : [];
  }, [puja]);

  const selectedAddOns = useMemo(() => {
    if (!puja?.additionalCharges) return [];
    return puja.additionalCharges.filter(
      (item, index) => selectedChargeStates[index] && !item.included && item.amount > 0
    );
  }, [puja, selectedChargeStates]);

  const addOnsTotal = useMemo(
    () => selectedAddOns.reduce((sum, item) => sum + Math.max(0, Number(item.amount || 0)), 0),
    [selectedAddOns]
  );

  const basePrice = Math.max(0, Number(puja?.price || 0));
  const subtotal = basePrice + addOnsTotal;
  const discountAmount = appliedCoupon?.valid ? Math.min(appliedCoupon.discountAmount, Math.max(0, subtotal - 1)) : 0;
  const totalPayable = Math.max(subtotal > 0 ? 1 : 0, subtotal - discountAmount);

  // Re-validate applied coupon whenever Samagri selection changes subtotal
  useEffect(() => {
    if (!appliedCoupon?.code || subtotal <= 0) return;
    let active = true;
    void lookupAndValidateCoupon(appliedCoupon.code, subtotal, "puja").then((res) => {
      if (!active) return;
      if (res.valid) {
        setAppliedCoupon(res);
        setCouponError(null);
      } else {
        setAppliedCoupon(null);
        setCouponError(res.error || "Coupon no longer applies to this amount");
      }
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subtotal]);

  const handleApplyCoupon = async () => {
    const code = couponInput.trim();
    if (!code) {
      setCouponError("Please enter a coupon code");
      return;
    }
    setCouponLoading(true);
    setCouponError(null);
    const result = await lookupAndValidateCoupon(code, subtotal, "puja");
    setCouponLoading(false);
    if (result.valid) {
      setAppliedCoupon(result);
      toast.success(`Coupon ${result.code} applied! You saved ₹${result.discountAmount.toLocaleString("en-IN")}`);
    } else {
      setAppliedCoupon(null);
      setCouponError(result.error || "Invalid coupon code");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!puja) {
    return (
      <div className={embedded ? "py-16 text-center" : "min-h-screen bg-background flex flex-col"}>
        {!embedded && <Header />}
        <main className={embedded ? "flex flex-col items-center justify-center px-4 text-center" : "flex-1 flex flex-col items-center justify-center px-4 py-24 text-center"}>
          <h1 className="font-heading text-3xl font-bold mb-3">Puja Not Found</h1>
          <p className="text-muted-foreground mb-6 max-w-md">
            The sacred puja you are looking for could not be found or is currently unavailable.
          </p>
          <Button asChild className="bg-gradient-saffron">
            <Link to={embedded ? "/dashboard/pujas" : "/pujas"}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              Browse All Pujas
            </Link>
          </Button>
        </main>
        {!embedded && <Footer />}
      </div>
    );
  }

  const displayName = cleanPujaDisplayText(puja.name);
  const displaySubtitle = cleanPujaDisplayText(puja.subtitle);
  const activeMedia = gallery[activeMediaIndex] || gallery[0];
  const categoryLabel = getPujaCategoryLabel(puja.category);
  const formattedDuration = formatDurationLabel(puja.durationMinutes);
  const showEstimatedCompletion =
    Boolean(puja.estimatedCompletion) &&
    puja.estimatedCompletion.trim().toLowerCase() !== `${puja.durationMinutes} mins`.toLowerCase() &&
    puja.estimatedCompletion.trim().toLowerCase() !== `${puja.durationMinutes} minutes`.toLowerCase();

  const modes = [
    puja.templePuja ? { label: "Temple Sanctum", desc: "Performed inside Shri Kailash Mahadev sanctum", icon: MapPin } : null,
    puja.onlinePuja ? { label: "Online Sankalp", desc: "Live Sankalp via video/audio call with Gotra", icon: Globe } : null,
    puja.offlinePuja ? { label: "In-Person Ritual", desc: "Attend directly with family in Agra", icon: CalendarCheck } : null,
    puja.homePuja ? { label: "Home Puja", desc: "Temple Vedic Acharya visits your home", icon: Home } : null,
  ].filter(Boolean) as Array<{ label: string; desc: string; icon: typeof MapPin }>;

  const seoTitle = puja.seoTitle || `${displayName} | Puja Booking | Kailash Mahadev Temple Agra`;
  const seoDescription =
    puja.seoDescription ||
    puja.shortDescription ||
    puja.description ||
    `Book ${displayName} at Kailash Mahadev Temple Agra performed by Vedic priests.`;
  const extraKeywords = puja.seoKeywords
    ? puja.seoKeywords.split(",").map((k) => k.trim()).filter(Boolean)
    : [];
  const seoKeywords = mergeKeywords(displayName, categoryLabel, ...extraKeywords);

  const serviceSchema = {
    "@context": "https://schema.org",
    "@type": "Service",
    name: displayName,
    description: seoDescription,
    url: `${BASE_URL}/puja/${puja.slug}`,
    image: activeMedia?.url || `${BASE_URL}/og-image.jpg.webp`,
    category: categoryLabel,
    provider: {
      "@type": "HinduTemple",
      name: "Kailash Mahadev Temple Agra",
      url: BASE_URL,
    },
    areaServed: {
      "@type": "Place",
      name: "Sikandra, Agra, Uttar Pradesh, India",
    },
    offers: {
      "@type": "Offer",
      price: basePrice,
      priceCurrency: "INR",
      availability: puja.bookingEnabled ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      url: `${BASE_URL}/puja/${puja.slug}`,
    },
  };

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: `What is the duration and offering for ${displayName} at Kailash Mahadev Temple Agra?`,
        acceptedAnswer: {
          "@type": "Answer",
          text: `${displayName} takes approximately ${formattedDuration} and the base offering is ₹${basePrice.toLocaleString("en-IN")}.`,
        },
      },
      {
        "@type": "Question",
        name: `Can I book ${displayName} online or in-person at Kailash Mahadev Mandir?`,
        acceptedAnswer: {
          "@type": "Answer",
          text: `${displayName} is available in ${modes.map((m) => m.label).join(", ") || "Temple Sanctum"} mode${puja.additionalCharges.length > 0 ? " with customizable Samagri add-ons" : ""}.`,
        },
      },
    ],
  };

  const showDifferentLongDesc =
    Boolean(puja.longDescription) &&
    puja.longDescription.trim() !== puja.description.trim();

  const showDifferentDescription =
    Boolean(puja.description) &&
    puja.description.trim() !== puja.shortDescription.trim();

  const savingsPct =
    puja.discountPrice > basePrice
      ? Math.round(((puja.discountPrice - basePrice) / puja.discountPrice) * 100)
      : 0;

  return (
    <div className={embedded ? "space-y-6" : "min-h-screen bg-background flex flex-col"}>
      {!embedded && (
        <>
          <SEOHead
            title={seoTitle}
            description={seoDescription}
            keywords={seoKeywords}
            canonical={`/puja/${puja.slug}`}
            ogImage={activeMedia?.url}
            ogType="product"
            breadcrumbLabel={displayName}
            jsonLd={[serviceSchema, faqSchema]}
          />
          <Header />
        </>
      )}

      <main className={embedded ? "pb-6" : "flex-1 pt-20 md:pt-24 pb-16"}>
        <div className={embedded ? "space-y-8" : "container mx-auto px-4 max-w-6xl space-y-8 md:space-y-10"}>
          {/* Breadcrumb & Back */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
            <Breadcrumb>
              <BreadcrumbList>
                <BreadcrumbItem>
                  <BreadcrumbLink asChild>
                    <Link to={embedded ? "/dashboard" : "/"}>
                      {embedded ? "Dashboard" : "Home"}
                    </Link>
                  </BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  <BreadcrumbLink asChild>
                    <Link to={embedded ? "/dashboard/pujas" : "/pujas"}>Pujas</Link>
                  </BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  <BreadcrumbPage className="line-clamp-1 max-w-[200px] sm:max-w-none">{displayName}</BreadcrumbPage>
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>

            <Link
              to="/pujas"
              className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline"
            >
              <ArrowLeft className="h-4 w-4" />
              All Pujas
            </Link>
          </div>

          {/* 2-Column E-Commerce Product Layout */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-start">
            {/* Left Column: Sticky Gallery + Temple Assurances + Modes */}
            <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-24">
              <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-border/70 bg-muted shadow-md">
                {activeMedia ? (
                  activeMedia.mediaType === "video" ? (
                    <video
                      src={activeMedia.url}
                      controls
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <img
                      src={activeMedia.url}
                      alt={activeMedia.altText || displayName}
                      className="h-full w-full object-cover"
                    />
                  )
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                    No media available
                  </div>
                )}

                <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                  {puja.featured && <Badge className="bg-gold text-accent-foreground shadow">Featured</Badge>}
                  {puja.popular && <Badge className="bg-primary text-primary-foreground shadow">Popular</Badge>}
                  {puja.trending && <Badge className="bg-amber-600 text-white shadow">Trending</Badge>}
                  {puja.recommended && <Badge variant="secondary" className="shadow">Recommended</Badge>}
                </div>

                <Button
                  variant="ghost"
                  size="icon"
                  onClick={toggleFavorite}
                  aria-label="Toggle favorite"
                  className={`absolute top-3 right-3 h-10 w-10 rounded-full bg-black/50 hover:bg-black/70 backdrop-blur-md border border-white/20 ${
                    isFavorite ? "text-red-500" : "text-white"
                  }`}
                >
                  <Heart className={`h-5 w-5 ${isFavorite ? "fill-current" : ""}`} />
                </Button>
              </div>

              {/* Thumbnail Strip */}
              {gallery.length > 1 && (
                <div className="flex gap-2.5 overflow-x-auto pb-1">
                  {gallery.map((item, idx) => (
                    <button
                      key={`${item.url}-${idx}`}
                      type="button"
                      onClick={() => setActiveMediaIndex(idx)}
                      className={`relative h-16 w-20 sm:h-20 sm:w-24 shrink-0 overflow-hidden rounded-xl border-2 transition ${
                        idx === activeMediaIndex
                          ? "border-primary ring-2 ring-primary/30"
                          : "border-border/60 opacity-75 hover:opacity-100"
                      }`}
                    >
                      {item.mediaType === "video" ? (
                        <div className="flex h-full w-full items-center justify-center bg-black/80 text-xs text-white font-medium">
                          Video
                        </div>
                      ) : (
                        <img
                          src={item.url}
                          alt={item.altText}
                          className="h-full w-full object-cover"
                        />
                      )}
                      <span className="sr-only">{item.role}</span>
                    </button>
                  ))}
                </div>
              )}

              {/* Temple Service Assurances (balances left column cleanly on desktop) */}
              <Card className="border-gold/25 bg-gradient-to-br from-card to-gold/5">
                <CardContent className="p-4 space-y-3">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Kailash Mahadev Temple Assurance
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-2.5 text-xs sm:text-sm">
                    <div className="flex items-center gap-2.5">
                      <Award className="h-4 w-4 text-primary shrink-0" />
                      <span>Performed by Verified Temple Vedic Acharyas</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                      <span>Official Shri Kailash Mahadev Trust Receipt</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <Sparkles className="h-4 w-4 text-gold shrink-0" />
                      <span>Dedicated Gotra Sankalp & Prasad Assistance</span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Available Modes */}
              {modes.length > 0 && (
                <Card className="border-border/60">
                  <CardContent className="p-4 space-y-2.5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Available Ritual Modes
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {modes.map((m) => (
                        <div key={m.label} className="rounded-xl border border-border/60 bg-muted/25 p-2.5">
                          <div className="flex items-center gap-1.5 font-medium text-xs text-foreground">
                            <m.icon className="h-3.5 w-3.5 text-primary shrink-0" />
                            <span>{m.label}</span>
                          </div>
                          <p className="text-[11px] text-muted-foreground mt-0.5 leading-snug">{m.desc}</p>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>

            {/* Right Column: Title, Offering Pricing, Samagri, Coupon & Checkout */}
            <div className="lg:col-span-7 space-y-5">
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline" className="border-primary/40 text-primary bg-primary/5">
                    <Tag className="mr-1 h-3 w-3" />
                    {categoryLabel}
                  </Badge>
                  <Badge variant="secondary" className="gap-1">
                    <Clock className="h-3 w-3 text-primary" />
                    {formattedDuration}
                  </Badge>
                  <Badge variant={puja.bookingEnabled ? "default" : "secondary"} className="text-xs">
                    {puja.bookingEnabled ? "Booking Open" : "Booking Closed"}
                  </Badge>
                </div>

                <h1 className="font-heading text-2xl sm:text-3xl lg:text-4xl font-bold text-foreground leading-tight">
                  {displayName}
                </h1>

                {displaySubtitle && (
                  <p className="text-sm sm:text-base font-medium text-primary leading-relaxed">
                    {displaySubtitle}
                  </p>
                )}

                {puja.shortDescription && (
                  <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                    {puja.shortDescription}
                  </p>
                )}
              </div>

              {/* Price Hero Strip */}
              <Card className="border-border/70 bg-card shadow-sm">
                <CardContent className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <span className="text-xs uppercase tracking-wider text-muted-foreground block">
                      Base Puja Offering
                    </span>
                    <div className="flex flex-wrap items-baseline gap-2.5 mt-1">
                      <span className="font-heading text-3xl sm:text-4xl font-bold text-primary">
                        ₹{basePrice.toLocaleString("en-IN")}
                      </span>
                      {puja.discountPrice > basePrice && (
                        <>
                          <span className="text-base text-muted-foreground line-through">
                            ₹{puja.discountPrice.toLocaleString("en-IN")}
                          </span>
                          {savingsPct > 0 && (
                            <Badge className="bg-emerald-600 text-white text-xs">
                              Save {savingsPct}%
                            </Badge>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                  {showEstimatedCompletion && (
                    <div className="text-right">
                      <span className="text-xs text-muted-foreground block">Estimated Completion</span>
                      <span className="text-sm font-semibold">{puja.estimatedCompletion}</span>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Interactive Optional Puja Samagri & Offerings Selector */}
              <Card className="border-primary/25 bg-gradient-to-br from-card to-primary/5 shadow-sm">
                <CardContent className="p-4 sm:p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-5 w-5 text-primary" />
                      <h2 className="font-heading text-base sm:text-lg font-semibold">
                        Puja Samagri & Optional Offerings
                      </h2>
                    </div>
                    {puja.additionalCharges.length > 0 && (
                      <Badge variant="outline">{puja.additionalCharges.length} options</Badge>
                    )}
                  </div>

                  {puja.additionalCharges.length > 0 ? (
                    <div className="space-y-2">
                      {puja.additionalCharges.map((item, index) => {
                        const isIncluded = Boolean(item.included || item.amount === 0);
                        const isChecked = isIncluded ? true : Boolean(selectedChargeStates[index]);

                        return (
                          <label
                            key={item.id || `${item.label}-${index}`}
                            className={`flex items-start justify-between gap-3 rounded-xl border p-3 transition cursor-pointer ${
                              isChecked
                                ? "border-primary/60 bg-primary/5"
                                : "border-border/60 bg-background hover:border-primary/30"
                            }`}
                          >
                            <div className="flex items-start gap-3">
                              <Checkbox
                                checked={isChecked}
                                disabled={isIncluded}
                                onCheckedChange={(checked) =>
                                  setSelectedChargeStates((prev) => ({
                                    ...prev,
                                    [index]: Boolean(checked),
                                  }))
                                }
                                className="mt-0.5"
                              />
                              <div>
                                <p className="font-medium text-sm text-foreground">{item.label}</p>
                                {item.description && (
                                  <p className="text-xs text-muted-foreground mt-0.5">
                                    {item.description}
                                  </p>
                                )}
                              </div>
                            </div>
                            <span
                              className={`text-sm font-semibold shrink-0 ${
                                isIncluded ? "text-emerald-600 dark:text-emerald-400" : "text-primary"
                              }`}
                            >
                              {isIncluded
                                ? "Included"
                                : `+₹${Number(item.amount || 0).toLocaleString("en-IN")}`}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3 text-xs sm:text-sm text-foreground">
                      <Check className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>All essential Vedic ritual Samagri, Sankalp items, and priest dakshina arrangements are included by the temple.</span>
                    </div>
                  )}

                  {/* E-Commerce Coupon Code Box */}
                  <div className="rounded-xl border border-dashed border-primary/35 bg-background/80 p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="puja-coupon-input" className="text-xs font-semibold uppercase tracking-wide text-foreground flex items-center gap-1.5">
                        <Ticket className="h-3.5 w-3.5 text-primary" />
                        Have a Coupon Code?
                      </label>
                      {appliedCoupon?.valid && (
                        <Badge className="bg-emerald-600 text-white text-xs gap-1">
                          {appliedCoupon.code} (-₹{discountAmount.toLocaleString("en-IN")})
                          <button
                            type="button"
                            onClick={() => {
                              setAppliedCoupon(null);
                              setCouponInput("");
                              setCouponError(null);
                            }}
                            aria-label="Remove coupon"
                            className="ml-1 hover:opacity-80"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </Badge>
                      )}
                    </div>
                    <div className="flex gap-2">
                      <Input
                        id="puja-coupon-input"
                        value={couponInput}
                        onChange={(e) => {
                          setCouponInput(e.target.value.toUpperCase());
                          if (couponError) setCouponError(null);
                        }}
                        placeholder="Enter coupon code (e.g. SHIV10)"
                        className="uppercase h-9 text-sm"
                        disabled={couponLoading}
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleApplyCoupon}
                        disabled={couponLoading || !couponInput.trim()}
                        className="h-9 px-4 shrink-0 border-primary/40 text-primary hover:bg-primary hover:text-primary-foreground"
                      >
                        {couponLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Apply"}
                      </Button>
                    </div>
                    {couponError && (
                      <p className="text-xs text-destructive">{couponError}</p>
                    )}
                  </div>

                  {/* Dynamic Total Price Summary */}
                  <div className="rounded-xl border border-border/70 bg-background p-4 space-y-2">
                    <div className="flex justify-between text-sm text-muted-foreground">
                      <span>Base Puja Offering</span>
                      <span>₹{basePrice.toLocaleString("en-IN")}</span>
                    </div>
                    {selectedAddOns.length > 0 && (
                      <div className="flex justify-between text-sm text-muted-foreground">
                        <span>
                          Selected Samagri ({selectedAddOns.length}{" "}
                          {selectedAddOns.length === 1 ? "item" : "items"})
                        </span>
                        <span>+₹{addOnsTotal.toLocaleString("en-IN")}</span>
                      </div>
                    )}
                    {discountAmount > 0 && (
                      <div className="flex justify-between text-sm font-medium text-emerald-600 dark:text-emerald-400">
                        <span>Coupon Discount ({appliedCoupon?.code})</span>
                        <span>-₹{discountAmount.toLocaleString("en-IN")}</span>
                      </div>
                    )}
                    <div className="flex justify-between items-center border-t border-border/60 pt-2">
                      <span className="font-semibold text-foreground">Total Payable</span>
                      <span className="font-heading text-2xl font-bold text-primary">
                        ₹{totalPayable.toLocaleString("en-IN")}
                      </span>
                    </div>
                  </div>

                  {/* Primary Pay & Book Action */}
                  {tomorrowSlots.some((s) => s.status === "available") && (
                    <div className="rounded-xl border border-border/60 bg-background/80 p-3 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-foreground flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5 text-emerald-600" />
                          Quick Slots Tomorrow
                        </span>
                        <span className="text-emerald-600 font-medium">
                          {tomorrowSlots.filter((s) => s.status === "available").length} open
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {tomorrowSlots
                          .filter((s) => s.status === "available")
                          .slice(0, 5)
                          .map((s) => (
                            <button
                              key={s.slotTime}
                              type="button"
                              onClick={() => {
                                if (!user) {
                                  toast.error(t("pujas.signInToBook"));
                                  navigate("/auth");
                                  return;
                                }
                                const tmrw = new Date();
                                tmrw.setDate(tmrw.getDate() + 1);
                                tmrw.setHours(0, 0, 0, 0);
                                setQuickSlotDate(tmrw);
                                setQuickSlotTime(s.slotTime);
                                setBookingDialogOpen(true);
                              }}
                              className="rounded-lg border border-emerald-500/40 bg-emerald-500/5 hover:border-primary hover:bg-primary/10 px-2.5 py-1 text-xs font-medium text-foreground transition"
                            >
                              {s.label}
                            </button>
                          ))}
                      </div>
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row gap-3 pt-1">
                    <Button
                      size="lg"
                      disabled={!puja.bookingEnabled}
                      onClick={() => {
                        if (!user) {
                          toast.error(t("pujas.signInToBook"));
                          navigate("/auth");
                          return;
                        }
                        setQuickSlotDate(undefined);
                        setQuickSlotTime(undefined);
                        setBookingDialogOpen(true);
                      }}
                      className="flex-1 bg-gradient-to-r from-primary to-orange-500 hover:opacity-95 text-primary-foreground font-semibold rounded-xl shadow-md h-12 text-base"
                    >
                      {puja.bookingEnabled ? (
                        <>
                          Book & Pay ₹{totalPayable.toLocaleString("en-IN")}
                          <ArrowRight className="ml-2 h-4 w-4" />
                        </>
                      ) : (
                        "Booking Currently Unavailable"
                      )}
                    </Button>
                    {puja.donationEnabled && (
                      <Button asChild size="lg" variant="outline" className="rounded-xl h-12">
                        <Link to="/donate">Offer Donation</Link>
                      </Button>
                    )}
                  </div>

                  <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                    Secure Razorpay checkout · Official Kailash Mahadev Temple Agra booking receipt
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>

          <TempleDivider />

          {/* Detailed Product Information Sections */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
            <div className="lg:col-span-8 space-y-6">
              {(showDifferentDescription || showDifferentLongDesc || puja.description) && (
                <Card className="border-border/60">
                  <CardContent className="p-5 sm:p-6 space-y-4">
                    <h2 className="font-heading text-xl sm:text-2xl font-bold">About This Puja</h2>
                    {(showDifferentDescription ? puja.description : !puja.shortDescription ? puja.description : "") && (
                      <p className="text-sm sm:text-base text-muted-foreground leading-relaxed whitespace-pre-line">
                        {puja.description}
                      </p>
                    )}
                    {showDifferentLongDesc && (
                      <div className="pt-3 border-t border-border/50">
                        <h3 className="text-sm font-semibold uppercase tracking-wide text-foreground mb-2">
                          Detailed Ritual Vidhi & Significance
                        </h3>
                        <p className="text-sm sm:text-base text-muted-foreground leading-relaxed whitespace-pre-line">
                          {puja.longDescription}
                        </p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              {puja.benefits && puja.benefits.length > 0 && (
                <Card className="border-border/60">
                  <CardContent className="p-5 sm:p-6 space-y-4">
                    <h2 className="font-heading text-xl sm:text-2xl font-bold">
                      Spiritual Benefits & Blessings
                    </h2>
                    <ul className="grid gap-3 sm:grid-cols-2">
                      {puja.benefits.map((benefit, idx) => (
                        <li
                          key={idx}
                          className="flex items-start gap-2.5 rounded-xl border border-border/50 bg-muted/20 p-3 text-sm text-foreground"
                        >
                          <CheckCircle2 className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                          <span>{benefit}</span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              )}
            </div>

            {/* Right: Full Specifications Table */}
            <div className="lg:col-span-4 space-y-6">
              <Card className="border-border/60">
                <CardContent className="p-5 sm:p-6 space-y-4">
                  <h2 className="font-heading text-xl font-bold">Puja Specifications</h2>
                  <dl className="divide-y divide-border/50 text-sm">
                    <div className="py-2.5 flex justify-between gap-4">
                      <dt className="text-muted-foreground">Category</dt>
                      <dd className="font-medium text-right">{categoryLabel}</dd>
                    </div>
                    <div className="py-2.5 flex justify-between gap-4">
                      <dt className="text-muted-foreground">Duration</dt>
                      <dd className="font-medium text-right">{formattedDuration}</dd>
                    </div>
                    {showEstimatedCompletion && (
                      <div className="py-2.5 flex justify-between gap-4">
                        <dt className="text-muted-foreground">Completion Time</dt>
                        <dd className="font-medium text-right">{puja.estimatedCompletion}</dd>
                      </div>
                    )}
                    <div className="py-2.5 flex justify-between gap-4">
                      <dt className="text-muted-foreground">Temple Sanctum</dt>
                      <dd className="font-medium text-right">{puja.templePuja ? "Yes" : "No"}</dd>
                    </div>
                    <div className="py-2.5 flex justify-between gap-4">
                      <dt className="text-muted-foreground">Online Puja</dt>
                      <dd className="font-medium text-right">{puja.onlinePuja ? "Available" : "No"}</dd>
                    </div>
                    <div className="py-2.5 flex justify-between gap-4">
                      <dt className="text-muted-foreground">Offline Puja</dt>
                      <dd className="font-medium text-right">{puja.offlinePuja ? "Available" : "No"}</dd>
                    </div>
                    <div className="py-2.5 flex justify-between gap-4">
                      <dt className="text-muted-foreground">Home Puja</dt>
                      <dd className="font-medium text-right">{puja.homePuja ? "Available" : "No"}</dd>
                    </div>
                    <div className="py-2.5 flex justify-between gap-4">
                      <dt className="text-muted-foreground">Online Booking</dt>
                      <dd className="font-medium text-right">{puja.bookingEnabled ? "Enabled" : "Disabled"}</dd>
                    </div>
                  </dl>
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Related Pujas */}
          {relatedPujas.length > 0 && (
            <section className="space-y-6 pt-4">
              <div className="flex items-center justify-between">
                <h2 className="font-heading text-2xl font-bold">Other Sacred Pujas</h2>
                <Link to={embedded ? "/dashboard/pujas" : "/pujas"} className="text-sm font-medium text-primary hover:underline">
                  View all →
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5">
                {relatedPujas.map((item) => (
                  <Link
                    key={item.id}
                    to={embedded ? `/dashboard/pujas/${item.slug}` : `/puja/${item.slug}`}
                    className="group block"
                  >
                    <Card className="h-full overflow-hidden border-border/60 transition hover:-translate-y-1 hover:shadow-lg">
                      <div className="aspect-[16/10] bg-muted overflow-hidden">
                        <img
                          src={getPujaImage(item, "")}
                          alt={cleanPujaDisplayText(item.name)}
                          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                          loading="lazy"
                        />
                      </div>
                      <CardContent className="p-4 space-y-2">
                        <Badge variant="outline" className="text-xs">
                          {getPujaCategoryLabel(item.category)}
                        </Badge>
                        <h3 className="font-heading font-semibold text-base line-clamp-2 group-hover:text-primary transition-colors">
                          {cleanPujaDisplayText(item.name)}
                        </h3>
                        <p className="text-primary font-bold">
                          ₹{item.price.toLocaleString("en-IN")}
                        </p>
                      </CardContent>
                    </Card>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      </main>

      {!embedded && <Footer />}

      <PujaBookingDialog
        puja={{ ...puja, name: displayName }}
        open={bookingDialogOpen}
        onOpenChange={setBookingDialogOpen}
        initialSelectedCharges={selectedChargeStates}
        initialCouponCode={appliedCoupon?.valid ? appliedCoupon.code : undefined}
        initialDate={quickSlotDate}
        initialTime={quickSlotTime}
      />
    </div>
  );
};

export default PujaDetailPage;
