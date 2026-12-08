import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEOHead from "@/components/SEOHead";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import VolunteerIdCard from "@/components/services/VolunteerIdCard";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Compass,
  HandHeart,
  Loader2,
  Lock,
  LogIn,
  MapPin,
  PackageCheck,
  QrCode,
  ShieldCheck,
  Upload,
} from "lucide-react";
import {
  bookTourPackageWithRazorpay,
  calculateTourPaymentBreakdown,
  DEFAULT_VOLUNTEER_CARD_SETTINGS,
  fetchServiceOfferings,
  fetchUserVolunteerApplications,
  fetchVolunteerCardSettings,
  submitServiceRequest,
  type TempleServiceOffering,
  type TempleServiceRequest,
  type TempleServiceType,
  type VolunteerCardSettings,
} from "@/lib/templeServices";

interface ServiceMeta {
  title: string;
  subtitle: string;
  seoTitle: string;
  seoDescription: string;
  canonical: string;
  badge: string;
  submitLabel: string;
  icon: typeof PackageCheck;
}

const SERVICE_META: Record<TempleServiceType, ServiceMeta> = {
  prasad_delivery: {
    title: "Sacred Prasad Delivery",
    subtitle:
      "Receive sanctified Kailash Mahadev Mandir Panchamrit, Vibhuti & Mahaprasad blessed at the Garbhagriha directly at your home.",
    seoTitle: "Prasad Delivery | Kailash Mahadev Temple Agra",
    seoDescription:
      "Order consecrated Kailash Mahadev Mandir Agra Prasad delivered nationwide from Sikandra sanctuary.",
    canonical: "/services/prasad-delivery",
    badge: "Sanctum Blessed Prasad",
    submitLabel: "Submit Prasad Delivery Request",
    icon: PackageCheck,
  },
  temple_tour: {
    title: "Heritage Temple Tours & Guided Darshan",
    subtitle:
      "Book a guided spiritual heritage tour of the Parashurama Twin Shivling sanctum, ancient architecture, and Yamuna river bank.",
    seoTitle: "Temple Tours & Guided Darshan | Kailash Mahadev Temple Agra",
    seoDescription:
      "Schedule a guided heritage walk and darshan tour at Kailash Mahadev Mandir, Sikandra, Agra.",
    canonical: "/services/temple-tours",
    badge: "5000+ Years Heritage Walk",
    submitLabel: "Book Guided Temple Tour",
    icon: Compass,
  },
  volunteer: {
    title: "Temple Volunteer & Seva Registration",
    subtitle:
      "Offer selfless Seva at Kailash Mahadev Temple Agra and receive an official QR-verifiable Volunteer Seva ID Card managed by Temple Administration.",
    seoTitle: "Volunteer Registration & Seva ID Card | Kailash Mahadev Temple Agra",
    seoDescription:
      "Sign in and register as a volunteer (Sevak) at Kailash Mahadev Mandir, Sikandra, Agra to receive your verified downloadable Volunteer ID Card.",
    canonical: "/services/volunteer-registration",
    badge: "Niskama Seva · Verified ID Card",
    submitLabel: "Submit Volunteer Application",
    icon: HandHeart,
  },
};

import {
  mergeProfileWithAuthDefaults,
  type DevoteeProfile,
} from "@/lib/devoteeProfile";

export default function TempleServicePage({
  serviceType,
  embedded = false,
}: {
  serviceType: TempleServiceType;
  embedded?: boolean;
}) {
  const { user, loading: authLoading } = useAuth();
  const meta = SERVICE_META[serviceType];
  const Icon = meta.icon;

  const [offerings, setOfferings] = useState<TempleServiceOffering[]>([]);
  const [offeringsLoading, setOfferingsLoading] = useState(true);
  const [selectedOfferingId, setSelectedOfferingId] = useState<string>("custom");

  // Volunteer portal state
  const [myApplications, setMyApplications] = useState<TempleServiceRequest[]>([]);
  const [appsLoading, setAppsLoading] = useState(false);
  const [cardSettings, setCardSettings] = useState<VolunteerCardSettings>(DEFAULT_VOLUNTEER_CARD_SETTINGS);

  // Common devotee details
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [volunteerPhotoUrl, setVolunteerPhotoUrl] = useState("");
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Service-specific fields
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [pincode, setPincode] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [gotra, setGotra] = useState("");

  const [preferredDate, setPreferredDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split("T")[0];
  });
  const [preferredTime, setPreferredTime] = useState("09:00 AM");
  const [groupSize, setGroupSize] = useState("2");
  const [guideLanguage, setGuideLanguage] = useState("Hindi & English");

  const [availability, setAvailability] = useState("Weekends & Mondays");
  const [sevaSkills, setSevaSkills] = useState("");
  const [notes, setNotes] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<{ id: string; title: string } | null>(null);

  useEffect(() => {
    if (!user) return;
    const defaults = mergeProfileWithAuthDefaults(null, user);
    setEmail((curr) => curr || defaults.email || "");
    if (defaults.full_name) setFullName((curr) => curr || defaults.full_name || "");
    if (defaults.phone) setPhone((curr) => curr || defaults.phone || "");
    if (defaults.gotra) setGotra((curr) => curr || defaults.gotra || "");
    if (defaults.city) setCity((curr) => curr || defaults.city || "");
    if (defaults.pincode) setPincode((curr) => curr || defaults.pincode || "");
    if (defaults.address) setAddress((curr) => curr || defaults.address || "");
    if (defaults.avatar_url) setVolunteerPhotoUrl((curr) => curr || defaults.avatar_url || "");

    if (typeof supabase?.from === "function") {
      try {
        const resPromise = supabase
          .from("profiles")
          .select("*")
          .eq("user_id", user.id)
          .maybeSingle();
        if (resPromise && typeof resPromise.then === "function") {
          void resPromise.then(({ data }: { data?: Partial<DevoteeProfile> | null }) => {
            if (!data) return;
            const merged = mergeProfileWithAuthDefaults(data, user);
            if (merged.full_name) setFullName((curr) => curr || merged.full_name || "");
            if (merged.phone) setPhone((curr) => curr || merged.phone || "");
            if (merged.gotra) setGotra((curr) => curr || merged.gotra || "");
            if (merged.city) setCity((curr) => curr || merged.city || "");
            if (merged.pincode) setPincode((curr) => curr || merged.pincode || "");
            if (merged.address) setAddress((curr) => curr || merged.address || "");
            if (merged.avatar_url) setVolunteerPhotoUrl((curr) => curr || merged.avatar_url || "");
          });
        }
      } catch {
        // Ignore in bare test mocks
      }
    }
  }, [user]);

  useEffect(() => {
    let active = true;
    setOfferingsLoading(true);
    setSubmittedRef(null);
    void fetchServiceOfferings(serviceType)
      .then((list) => {
        if (!active) return;
        setOfferings(list);
        setSelectedOfferingId(list[0]?.id || "custom");
      })
      .catch((err) => {
        console.error("Error loading service offerings:", err);
      })
      .finally(() => {
        if (active) setOfferingsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [serviceType]);

  const loadVolunteerPortal = useCallback(async () => {
    if (serviceType !== "volunteer" || !user?.id) {
      setMyApplications([]);
      return;
    }
    setAppsLoading(true);
    try {
      const [apps, settings] = await Promise.all([
        fetchUserVolunteerApplications(user.id),
        fetchVolunteerCardSettings(),
      ]);
      setMyApplications(apps);
      setCardSettings(settings);
    } catch (err) {
      console.error("Error loading volunteer applications:", err);
    } finally {
      setAppsLoading(false);
    }
  }, [serviceType, user?.id]);

  useEffect(() => {
    void loadVolunteerPortal();
  }, [loadVolunteerPortal]);

  const selectedOffering = offerings.find((o) => o.id === selectedOfferingId) || null;

  const handleVolunteerPhotoUpload = async (file: File | undefined) => {
    if (!file || !user?.id) return;
    if (file.size > 3 * 1024 * 1024) {
      toast.error("Please select an image under 3 MB");
      return;
    }

    setUploadingPhoto(true);
    try {
      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const filePath = `${user.id}/volunteer-${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from("avatars")
        .upload(filePath, file, { upsert: true });

      if (upErr) throw upErr;

      const { data: pubData } = supabase.storage.from("avatars").getPublicUrl(filePath);
      setVolunteerPhotoUrl(pubData.publicUrl);
      toast.success("Volunteer photo uploaded!");
    } catch (err: any) {
      console.error("Failed to upload volunteer photo:", err);
      toast.error(err?.message || "Could not upload photo. You may paste a photo URL instead.");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (serviceType === "volunteer" && !user?.id) {
      toast.error("Please sign in first to apply as a Volunteer.");
      return;
    }
    if (!fullName.trim() || !phone.trim()) {
      toast.error("Please enter your full name and phone number");
      return;
    }
    if (serviceType === "prasad_delivery" && (!address.trim() || !pincode.trim())) {
      toast.error("Please enter delivery address and pincode for Prasad Delivery");
      return;
    }

    setSubmitting(true);
    try {
      const details: Record<string, any> =
        serviceType === "prasad_delivery"
          ? {
              address: address.trim(),
              city: city.trim(),
              pincode: pincode.trim(),
              quantity: Math.max(1, Number(quantity || 1)),
              gotra: gotra.trim() || null,
              notes: notes.trim() || null,
            }
          : serviceType === "temple_tour"
            ? {
                group_size: Math.max(1, Number(groupSize || 1)),
                guide_language: guideLanguage,
                notes: notes.trim() || null,
              }
            : {
                availability,
                seva_skills: sevaSkills.trim() || null,
                photo_url: volunteerPhotoUrl.trim() || null,
                notes: notes.trim() || null,
              };

      const offeringTitle =
        selectedOffering?.title ||
        (serviceType === "prasad_delivery"
          ? "Custom Sacred Prasad Box"
          : serviceType === "temple_tour"
            ? "Guided Temple Darshan Tour"
            : "Temple Seva Volunteer");

      const baseReq = {
        service_type: serviceType,
        offering_id: selectedOffering?.id || null,
        offering_title: offeringTitle,
        user_id: user?.id || null,
        full_name: fullName.trim(),
        phone: phone.trim(),
        email: email.trim() || user?.email || null,
        preferred_date: serviceType === "prasad_delivery" ? null : preferredDate,
        preferred_time: serviceType === "temple_tour" ? preferredTime : null,
        photo_url: serviceType === "volunteer" ? volunteerPhotoUrl.trim() || null : null,
        details: {
          ...details,
          ...(serviceType === "temple_tour"
            ? {
                guide_included: selectedOffering?.guide_included ?? true,
                guide_name: selectedOffering?.guide_name || "Agra Certified Temple Guide",
                pickup_point: selectedOffering?.pickup_point || "Kailash Mahadev Temple Gate, Sikandra, Agra",
              }
            : {}),
        },
      };

      const parsedQty = Math.max(1, Number(quantity || 1));
      const basePaidAmount =
        serviceType === "temple_tour"
          ? Number(selectedOffering?.price || 0)
          : serviceType === "prasad_delivery"
            ? Number(selectedOffering?.price || 0) * parsedQty
            : 0;

      if ((serviceType === "temple_tour" || serviceType === "prasad_delivery") && basePaidAmount > 0) {
        const payRes = await bookTourPackageWithRazorpay({
          offeringId: selectedOffering?.id || null,
          offeringTitle,
          baseAmount: basePaidAmount,
          requestPayload: baseReq,
        });
        setSubmittedRef({
          id: `${payRes.id} (Paid ₹${payRes.totalPayable.toLocaleString("en-IN")} · Ref: ${payRes.paymentId})`,
          title: offeringTitle,
        });
        toast.success(
          serviceType === "prasad_delivery"
            ? "Sacred Prasad order placed & payment confirmed! 🙏"
            : "Tour Package booked & payment confirmed! Agra Guide details attached. 🙏"
        );
        setNotes("");
        return;
      }

      const result = await submitServiceRequest(baseReq);

      setSubmittedRef({ id: result.id, title: offeringTitle });
      toast.success("Your request has been saved cleanly with Kailash Mahadev Temple! 🙏");
      setNotes("");
      if (serviceType === "volunteer") {
        await loadVolunteerPortal();
      }
    } catch (err: any) {
      console.error("Failed to submit service request:", err);
      toast.error(err?.message || "Failed to submit request. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const volunteerRequiresAuth = serviceType === "volunteer" && !authLoading && !user;

  return (
    <div className={embedded ? "space-y-6" : "min-h-screen bg-background flex flex-col"}>
      {!embedded && (
        <>
          <SEOHead
            title={meta.seoTitle}
            description={meta.seoDescription}
            canonical={meta.canonical}
            breadcrumbLabel={meta.title}
          />
          <Header />
        </>
      )}

      <main className={embedded ? "space-y-6" : "flex-1 pt-24 pb-16"}>
        <div className={embedded ? "space-y-6" : "container mx-auto px-4 max-w-5xl space-y-8"}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              {!embedded && (
                <Link
                  to="/"
                  className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary mb-4"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back to Temple Home
                </Link>
              )}
              <div className="space-y-2.5">
                <Badge className="bg-primary/10 text-primary border-primary/20">
                  <Icon className="h-3.5 w-3.5 mr-1.5" />
                  {meta.badge}
                </Badge>
                <h1 className={embedded ? "font-heading text-2xl md:text-3xl font-bold text-foreground" : "font-heading text-3xl md:text-4xl font-bold text-foreground"}>
                  {meta.title}
                </h1>
                <p className="text-muted-foreground max-w-3xl text-sm md:text-base">{meta.subtitle}</p>
              </div>
            </div>

            {serviceType === "volunteer" && (
              <Link to="/verify-volunteer">
                <Button variant="outline" className="gap-2 border-primary/30">
                  <QrCode className="h-4 w-4 text-primary" />
                  Verify a Volunteer Card
                </Button>
              </Link>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Dynamic Catalog from Supabase */}
            <div className="lg:col-span-5 space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="font-heading text-lg">Available Options</CardTitle>
                  <CardDescription>
                    Live temple offerings loaded from the temple registry
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {offeringsLoading ? (
                    <div className="flex items-center justify-center py-8 text-muted-foreground text-sm gap-2">
                      <Loader2 className="h-4 w-4 animate-spin" /> Loading offerings...
                    </div>
                  ) : offerings.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
                      Temple-managed service packages appear here. You can still submit your request directly using the form.
                    </div>
                  ) : (
                    offerings.map((item) => {
                      const active = selectedOfferingId === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setSelectedOfferingId(item.id)}
                          className={`w-full text-left rounded-xl border p-4 transition-all ${
                            active
                              ? "border-primary bg-primary/5 shadow-sm"
                              : "border-border hover:border-primary/40"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h3 className="font-heading font-semibold text-sm text-foreground">
                                {item.title}
                              </h3>
                              {item.badge && (
                                <Badge variant="secondary" className="mt-1 text-[10px]">
                                  {item.badge}
                                </Badge>
                              )}
                            </div>
                            <span className="font-semibold text-sm text-primary shrink-0">
                              {item.price > 0 ? `₹${item.price.toLocaleString("en-IN")}` : "Free Seva"}
                            </span>
                          </div>
                          {item.description && (
                            <p className="text-xs text-muted-foreground mt-2">{item.description}</p>
                          )}
                          {serviceType === "temple_tour" && item.tour_itinerary && (
                            <p className="text-[11px] text-foreground/80 mt-2 bg-muted/60 rounded-md px-2 py-1">
                              <strong>Agra Route:</strong> {item.tour_itinerary}
                            </p>
                          )}
                          {serviceType === "temple_tour" && (
                            <div className="flex flex-wrap items-center gap-1.5 mt-2">
                              <Badge variant="outline" className="text-[10px] border-emerald-500/40 text-emerald-700">
                                Guide from Agra{item.guide_name ? `: ${item.guide_name}` : " Included"}
                              </Badge>
                              {item.pickup_point && (
                                <Badge variant="outline" className="text-[10px]">
                                  Pickup: {item.pickup_point}
                                </Badge>
                              )}
                            </div>
                          )}
                          {item.duration_or_schedule && (
                            <p className="text-[11px] text-primary/80 mt-2 font-medium">
                              {item.duration_or_schedule}
                            </p>
                          )}
                        </button>
                      );
                    })
                  )}

                  <div className="pt-2 border-t border-border flex items-center gap-2 text-xs text-muted-foreground">
                    <MapPin className="h-3.5 w-3.5 text-primary shrink-0" />
                    Kailash Mahadev Temple, Sikandra, Agra — 282007
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Interactive Submission Form (Login gated for Volunteer) */}
            <div className="lg:col-span-7">
              <Card>
                <CardHeader>
                  <CardTitle className="font-heading text-xl">
                    {selectedOffering ? selectedOffering.title : meta.title}
                  </CardTitle>
                  <CardDescription>
                    {serviceType === "volunteer"
                      ? "Sign in with your devotee account to submit your application and unlock your official QR-verified Seva ID Card once approved."
                      : "Fill in your details below — every submission is logged directly for temple coordination."}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {serviceType === "volunteer" && authLoading ? (
                    <div className="flex items-center justify-center py-10 text-muted-foreground gap-2">
                      <Loader2 className="h-5 w-5 animate-spin text-primary" />
                      Checking account session...
                    </div>
                  ) : volunteerRequiresAuth ? (
                    <div className="rounded-xl border border-primary/25 bg-primary/5 p-6 text-center space-y-4">
                      <div className="w-12 h-12 rounded-full bg-gradient-saffron text-primary-foreground mx-auto flex items-center justify-center">
                        <Lock className="h-5 w-5" />
                      </div>
                      <div className="space-y-1.5">
                        <h3 className="font-heading text-lg font-bold text-foreground">
                          Login Required for Volunteer Registration
                        </h3>
                        <p className="text-sm text-muted-foreground max-w-md mx-auto">
                          Volunteer Seva applications require a verified devotee login so Temple Administration can issue, manage, and attach your official downloadable Seva ID Card to your account.
                        </p>
                      </div>
                      <div className="flex flex-wrap justify-center gap-3 pt-1">
                        <Link to="/auth?redirect=/services/volunteer-registration">
                          <Button className="bg-gradient-saffron text-primary-foreground">
                            <LogIn className="h-4 w-4 mr-2" />
                            Sign In / Create Account to Apply
                          </Button>
                        </Link>
                        <Link to="/verify-volunteer">
                          <Button variant="outline">
                            <ShieldCheck className="h-4 w-4 mr-2" />
                            Verify an ID Card
                          </Button>
                        </Link>
                      </div>
                    </div>
                  ) : submittedRef ? (
                    <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-6 text-center space-y-3">
                      <CheckCircle2 className="h-10 w-10 text-emerald-600 mx-auto" />
                      <h3 className="font-heading text-lg font-bold text-foreground">
                        {serviceType === "volunteer" ? "Volunteer Application Submitted" : "Request Confirmed"}
                      </h3>
                      <p className="text-sm text-muted-foreground">
                        Thank you, <strong>{fullName}</strong>! Your{" "}
                        <strong>{submittedRef.title}</strong> registration is recorded.
                      </p>
                      {serviceType === "volunteer" && (
                        <p className="text-xs text-muted-foreground">
                          Once approved by Temple Admin, your downloadable Volunteer ID Card will appear below automatically.
                        </p>
                      )}
                      <p className="text-xs font-mono text-muted-foreground">
                        Reference ID: {submittedRef.id}
                      </p>
                      <Button variant="outline" onClick={() => setSubmittedRef(null)}>
                        Submit Another Request
                      </Button>
                    </div>
                  ) : (
                    <form onSubmit={handleSubmit} className="space-y-4">
                      {offerings.length > 0 && (
                        <div>
                          <Label>Selected Service Option</Label>
                          <Select value={selectedOfferingId} onValueChange={setSelectedOfferingId}>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {offerings.map((o) => (
                                <SelectItem key={o.id} value={o.id}>
                                  {o.title} {o.price > 0 ? `(₹${o.price})` : "(Free)"}
                                </SelectItem>
                              ))}
                              <SelectItem value="custom">Custom Request</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <Label htmlFor="svc-name">Full Name *</Label>
                          <Input
                            id="svc-name"
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            placeholder="Enter devotee name"
                            required
                          />
                        </div>
                        <div>
                          <Label htmlFor="svc-phone">Mobile / WhatsApp Number *</Label>
                          <Input
                            id="svc-phone"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder="+91 98XXXXXXXX"
                            required
                          />
                        </div>
                      </div>

                      <div>
                        <Label htmlFor="svc-email">Email Address (Optional)</Label>
                        <Input
                          id="svc-email"
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="devotee@example.com"
                        />
                      </div>

                      {serviceType === "prasad_delivery" && (
                        <>
                          <div>
                            <Label htmlFor="svc-address">Full Delivery Address *</Label>
                            <Textarea
                              id="svc-address"
                              rows={2}
                              value={address}
                              onChange={(e) => setAddress(e.target.value)}
                              placeholder="House / Street / Landmark"
                              required
                            />
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div>
                              <Label htmlFor="svc-city">City / State</Label>
                              <Input
                                id="svc-city"
                                value={city}
                                onChange={(e) => setCity(e.target.value)}
                                placeholder="Agra, UP"
                              />
                            </div>
                            <div>
                              <Label htmlFor="svc-pin">Pincode *</Label>
                              <Input
                                id="svc-pin"
                                value={pincode}
                                onChange={(e) => setPincode(e.target.value)}
                                placeholder="282007"
                                required
                              />
                            </div>
                            <div>
                              <Label htmlFor="svc-qty">Quantity</Label>
                              <Input
                                id="svc-qty"
                                type="number"
                                min={1}
                                max={20}
                                value={quantity}
                                onChange={(e) => setQuantity(e.target.value)}
                              />
                            </div>
                          </div>
                          <div>
                            <Label htmlFor="svc-gotra">Sankalp Name / Gotra (Optional)</Label>
                            <Input
                              id="svc-gotra"
                              value={gotra}
                              onChange={(e) => setGotra(e.target.value)}
                              placeholder="For Garbhagriha Sankalp before dispatch"
                            />
                          </div>
                        </>
                      )}

                      {serviceType === "temple_tour" && (
                        <>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                              <Label htmlFor="tour-date">Preferred Tour Date *</Label>
                              <div className="relative">
                                <Calendar className="h-4 w-4 absolute left-3 top-3 text-muted-foreground" />
                                <Input
                                  id="tour-date"
                                  type="date"
                                  className="pl-9"
                                  value={preferredDate}
                                  onChange={(e) => setPreferredDate(e.target.value)}
                                  required
                                />
                              </div>
                            </div>
                            <div>
                              <Label>Preferred Tour Time</Label>
                              <Select value={preferredTime} onValueChange={setPreferredTime}>
                                <SelectTrigger>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="06:00 AM">6:00 AM (Morning Shringar)</SelectItem>
                                  <SelectItem value="09:00 AM">9:00 AM (Heritage Walk)</SelectItem>
                                  <SelectItem value="11:30 AM">11:30 AM (Midday Darshan)</SelectItem>
                                  <SelectItem value="04:30 PM">4:30 PM (Yamuna Ghat Walk)</SelectItem>
                                  <SelectItem value="06:30 PM">6:30 PM (Evening Aarti Tour)</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                              <Label htmlFor="tour-group">Group Size (Devotees)</Label>
                              <Input
                                id="tour-group"
                                type="number"
                                min={1}
                                max={100}
                                value={groupSize}
                                onChange={(e) => setGroupSize(e.target.value)}
                              />
                            </div>
                            <div>
                              <Label>Preferred Guide Language</Label>
                              <Select value={guideLanguage} onValueChange={setGuideLanguage}>
                                <SelectTrigger>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="Hindi">Hindi</SelectItem>
                                  <SelectItem value="English">English</SelectItem>
                                  <SelectItem value="Hindi & English">Hindi &amp; English</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                          </div>
                        </>
                      )}

                      {serviceType === "volunteer" && (
                        <>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                              <Label>Availability</Label>
                              <Select value={availability} onValueChange={setAvailability}>
                                <SelectTrigger>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="Weekends & Mondays">Weekends &amp; Mondays</SelectItem>
                                  <SelectItem value="Daily Morning (5 AM - 10 AM)">Daily Morning (5 AM – 10 AM)</SelectItem>
                                  <SelectItem value="Daily Evening (4 PM - 9 PM)">Daily Evening (4 PM – 9 PM)</SelectItem>
                                  <SelectItem value="Special Festivals Only">Special Festivals (Shravan / Shivratri)</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                            <div>
                              <Label htmlFor="vol-start">Available From</Label>
                              <Input
                                id="vol-start"
                                type="date"
                                value={preferredDate}
                                onChange={(e) => setPreferredDate(e.target.value)}
                              />
                            </div>
                          </div>
                          <div>
                            <Label htmlFor="vol-skills">Previous Seva / Skills (Optional)</Label>
                            <Input
                              id="vol-skills"
                              value={sevaSkills}
                              onChange={(e) => setSevaSkills(e.target.value)}
                              placeholder="e.g. Crowd support, Prasad seva, First aid, Media"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="vol-photo">Volunteer ID Photo (For Seva Card)</Label>
                            <div className="flex flex-wrap items-center gap-3">
                              <Input
                                id="vol-photo"
                                value={volunteerPhotoUrl}
                                onChange={(e) => setVolunteerPhotoUrl(e.target.value)}
                                placeholder="Paste photo URL or upload below"
                                className="flex-1 min-w-[180px]"
                              />
                              <label className="inline-flex items-center gap-1.5 rounded-lg border border-input bg-background px-3 py-2 text-xs font-medium cursor-pointer hover:bg-accent">
                                {uploadingPhoto ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Upload className="h-3.5 w-3.5" />
                                )}
                                Upload Photo
                                <input
                                  type="file"
                                  accept="image/*"
                                  className="hidden"
                                  disabled={uploadingPhoto}
                                  onChange={(e) => void handleVolunteerPhotoUpload(e.target.files?.[0])}
                                />
                              </label>
                            </div>
                          </div>
                        </>
                      )}

                      <div>
                        <Label htmlFor="svc-notes">Special Instructions / Message</Label>
                        <Textarea
                          id="svc-notes"
                          rows={2}
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                          placeholder="Any note for the temple team..."
                        />
                      </div>

                      {(serviceType === "temple_tour" || serviceType === "prasad_delivery") &&
                        selectedOffering &&
                        selectedOffering.price > 0 &&
                        (() => {
                          const qty = serviceType === "prasad_delivery" ? Math.max(1, Number(quantity || 1)) : 1;
                          const baseAmount = Number(selectedOffering.price) * qty;
                          const fee = calculateTourPaymentBreakdown(baseAmount);
                          return (
                            <div className="rounded-xl border border-gold/40 bg-gold/5 p-4 space-y-2 text-sm">
                              {serviceType === "temple_tour" && (
                                <div className="flex items-center justify-between text-xs text-emerald-700 font-medium">
                                  <span>Certified Agra Local Guide Included</span>
                                  <span>{selectedOffering.guide_name || "Assigned from Agra"}</span>
                                </div>
                              )}
                              <div className="flex items-center justify-between">
                                <span className="text-muted-foreground">
                                  {serviceType === "prasad_delivery"
                                    ? `Prasad Offering (${qty} × ₹${Number(selectedOffering.price).toLocaleString("en-IN")})`
                                    : "Package Price"}
                                </span>
                                <span className="font-medium">₹{fee.basePackageAmount.toLocaleString("en-IN")}</span>
                              </div>
                              <div className="flex items-center justify-between">
                                <span className="text-muted-foreground">Payment Gateway Charge (2.5%)</span>
                                <span className="font-medium">+ ₹{fee.gatewayChargeAmount.toLocaleString("en-IN")}</span>
                              </div>
                              <div className="border-t border-gold/30 pt-2 flex items-center justify-between font-heading font-bold text-base text-primary">
                                <span>Total Payable (Razorpay)</span>
                                <span>₹{fee.totalPayableAmount.toLocaleString("en-IN")}</span>
                              </div>
                            </div>
                          );
                        })()}

                      <Button
                        type="submit"
                        disabled={submitting}
                        className="w-full bg-gradient-saffron text-primary-foreground"
                        size="lg"
                      >
                        {submitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                        {(serviceType === "temple_tour" || serviceType === "prasad_delivery") &&
                        selectedOffering &&
                        selectedOffering.price > 0
                          ? (() => {
                              const qty = serviceType === "prasad_delivery" ? Math.max(1, Number(quantity || 1)) : 1;
                              const payable = calculateTourPaymentBreakdown(Number(selectedOffering.price) * qty).totalPayableAmount;
                              return serviceType === "prasad_delivery"
                                ? `Order Prasad & Pay ₹${payable.toLocaleString("en-IN")}`
                                : `Book Package & Pay ₹${payable.toLocaleString("en-IN")}`;
                            })()
                          : meta.submitLabel}
                      </Button>
                    </form>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Authenticated Volunteer Portal: My Applications & Downloadable Seva ID Cards */}
          {serviceType === "volunteer" && user && (
            <section className="space-y-5 pt-4 border-t border-border">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-heading text-2xl font-bold text-foreground flex items-center gap-2">
                    <ShieldCheck className="h-6 w-6 text-primary" />
                    My Volunteer Seva ID Cards
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    Admin-verified Volunteer ID Cards appear here automatically for PNG &amp; PDF download and live QR verification.
                  </p>
                </div>
                <Button variant="outline" size="sm" onClick={() => void loadVolunteerPortal()}>
                  Refresh Card Status
                </Button>
              </div>

              {appsLoading ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                </div>
              ) : myApplications.length === 0 ? (
                <Card>
                  <CardContent className="py-8 text-center text-sm text-muted-foreground">
                    You have not submitted a Volunteer Seva application yet. Submit the form above to apply.
                  </CardContent>
                </Card>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {myApplications.map((app) => (
                    <Card key={app.id} className="overflow-hidden">
                      <CardHeader className="pb-3 flex flex-row items-center justify-between gap-2">
                        <div>
                          <CardTitle className="font-heading text-base">
                            {app.assigned_seva_role || app.offering_title || "Temple Seva Volunteer"}
                          </CardTitle>
                          <CardDescription className="text-xs">
                            Applied {app.created_at ? app.created_at.slice(0, 10) : "Recently"}
                          </CardDescription>
                        </div>
                        <Badge
                          variant={app.status === "approved" && app.card_enabled ? "default" : "secondary"}
                        >
                          {app.status === "approved" && app.card_enabled
                            ? "Active ID Card"
                            : app.status.toUpperCase()}
                        </Badge>
                      </CardHeader>
                      <CardContent className="pt-2">
                        <VolunteerIdCard volunteer={app} settings={cardSettings} />
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      </main>

      {!embedded && <Footer />}
    </div>
  );
}
