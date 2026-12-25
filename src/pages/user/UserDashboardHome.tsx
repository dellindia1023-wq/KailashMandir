import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { EditProfileDialog } from "@/components/EditProfileDialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Calendar,
  Heart,
  CreditCard,
  IndianRupee,
  ArrowRight,
  Pencil,
  Clock,
  BookOpen,
  Flame,
  Radio,
  Compass,
  HandHeart,
  Megaphone,
  CalendarDays,
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  QrCode,
  BellRing,
  Sun,
  Navigation,
} from "lucide-react";
import { toast } from "sonner";
import ProfileCompletionCard from "@/components/ProfileCompletionCard";
import { formatTime, getNextAarti, type AartiTiming } from "@/hooks/useAartiTimings";
import { fetchUserVolunteerApplications, type TempleServiceRequest } from "@/lib/templeServices";
import { mergeProfileWithAuthDefaults, type DevoteeProfile } from "@/lib/devoteeProfile";
import { FALLBACK_AARTI_TIMINGS } from "@/lib/sanctumDefaults";
import {
  fetchPanchangOverride,
  getAgraDailyPanchang,
  isAartiReminderEnabled,
  toggleAartiReminderPreference,
} from "@/lib/panchang";
import {
  fetchUserBhaktiHistory,
  SEVA_LABELS,
  type VirtualSevaRecord,
} from "@/lib/sevaPlatform";
import InDashboardBookingDrawer from "@/components/user/InDashboardBookingDrawer";
import InDashboardSevaDonation from "@/components/user/InDashboardSevaDonation";
import FestivalDarshanPassCard from "@/components/user/FestivalDarshanPassCard";
import AgraYatraGuideCard from "@/components/AgraYatraGuideCard";

const QUICK_SERVICES = [
  {
    title: "Book a Puja",
    subtitle: "Vedic rituals & sankalp",
    to: "/dashboard/pujas",
    icon: BookOpen,
    accent: "bg-primary/15 text-primary",
  },
  {
    title: "Live Sanctum Darshan",
    subtitle: "Twin-Shivling darshan",
    to: "/dashboard/live-darshan",
    icon: Radio,
    accent: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
  },
  {
    title: "Temple Tours",
    subtitle: "Guided Agra heritage",
    to: "/dashboard/services/temple-tours",
    icon: Compass,
    accent: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
  },
  {
    title: "Volunteer Seva",
    subtitle: "Serve & earn Seva ID",
    to: "/dashboard/services/volunteer-registration",
    icon: HandHeart,
    accent: "bg-rose-500/15 text-rose-600 dark:text-rose-400",
  },
  {
    title: "दैनिक आगरा पंचांग एवं मुहूर्त",
    subtitle: "Tithi, Rahu Kaal & Rashifal",
    to: "/panchang",
    icon: CalendarDays,
    accent: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  },
  {
    title: "Temple Events",
    subtitle: "Festivals & mahotsav",
    to: "/dashboard/events",
    icon: CalendarDays,
    accent: "bg-violet-500/15 text-violet-600 dark:text-violet-400",
  },
  {
    title: "Notice Board",
    subtitle: "Official updates",
    to: "/dashboard/notice-board",
    icon: Megaphone,
    accent: "bg-sky-500/15 text-sky-600 dark:text-sky-400",
  },
];

const formatBookingDate = (d: string) =>
  new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

const formatSlotTime = (t: string) => {
  if (!t || !t.includes(":")) return t || "";
  const [h, m] = t.split(":");
  const hr = parseInt(h, 10);
  if (Number.isNaN(hr)) return t;
  return `${hr % 12 || 12}:${m} ${hr >= 12 ? "PM" : "AM"}`;
};

const getStatusBadgeStyle = (status: string) => {
  switch (status) {
    case "paid":
    case "completed":
      return {
        label: "Confirmed",
        className: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
      };
    case "pending":
      return {
        label: "Pending",
        className: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
      };
    case "cancelled":
    case "failed":
      return {
        label: status === "cancelled" ? "Cancelled" : "Failed",
        className: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30",
      };
    default:
      return {
        label: status || "Booked",
        className: "bg-muted text-muted-foreground border-border",
      };
  }
};

export const isConfirmedDonationStatus = (status?: string | null) =>
  ["completed", "paid", "verified", "captured"].includes((status || "").trim().toLowerCase());

interface RecentBooking {
  id: string;
  booking_date: string;
  booking_time: string;
  amount: number;
  payment_status: string;
  booking_status?: string | null;
  assigned_priest_id?: string | null;
  pujas: { id: string; name: string; category: string | null } | null;
}

interface DashboardNotice {
  id: string;
  title: string;
  description: string;
  priority: string;
  publish_date: string;
  expiry_date: string | null;
}

const UserDashboardHome = () => {
  const { user } = useAuth();
  const [profile, setProfile] = useState<DevoteeProfile | null>(null);
  const [stats, setStats] = useState({
    bookings: 0,
    upcomingBookings: 0,
    favorites: 0,
    donations: 0,
    totalDonated: 0,
  });
  const [recentBookings, setRecentBookings] = useState<RecentBooking[]>([]);
  const [nextAarti, setNextAarti] = useState<AartiTiming | null>(null);
  const [notices, setNotices] = useState<DashboardNotice[]>([]);
  const [volunteerApps, setVolunteerApps] = useState<TempleServiceRequest[]>([]);
  const [bhaktiHistory, setBhaktiHistory] = useState<VirtualSevaRecord[]>([]);
  const [panchang, setPanchang] = useState(() => getAgraDailyPanchang());
  const [aartiAlertsEnabled, setAartiAlertsEnabled] = useState(() => isAartiReminderEnabled());
  const [bookingDrawerOpen, setBookingDrawerOpen] = useState(false);
  // PRIMARY DEFAULT TAB: "Aaj Ke Darshan & Abhishek" so devotee sees it immediately!
  const [activeTab, setActiveTab] = useState("darshan");
  const [loading, setLoading] = useState(true);
  const [editProfileOpen, setEditProfileOpen] = useState(false);

  const fetchData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const todayPanchang = getAgraDailyPanchang();
      const todayStr = todayPanchang.dateIso;

      const [
        profileRes,
        bookingsCountRes,
        recentBookingsRes,
        favoritesRes,
        donationsRes,
        aartiRes,
        noticesRes,
        volunteerRes,
        bhaktiRes,
        overrideRes,
      ] = await Promise.allSettled([
        supabase.from("profiles").select("*").eq("user_id", user.id).maybeSingle(),
        supabase.from("puja_bookings").select("id", { count: "exact", head: true }).eq("user_id", user.id),
        supabase
          .from("puja_bookings")
          .select("id, booking_date, booking_time, amount, payment_status, booking_status, assigned_priest_id, pujas (id, name, category)")
          .eq("user_id", user.id)
          .order("booking_date", { ascending: false })
          .limit(3),
        supabase.from("favorite_pujas").select("id", { count: "exact", head: true }).eq("user_id", user.id),
        supabase.from("donations").select("amount, status").eq("user_id", user.id),
        supabase
          .from("aarti_schedule")
          .select("id, name, start_time, end_time, description, is_special, order, is_active")
          .eq("is_active", true)
          .order("order", { ascending: true }),
        supabase
          .from("notices")
          .select("id, title, description, priority, publish_date, expiry_date")
          .eq("is_active", true)
          .order("publish_date", { ascending: false })
          .limit(6),
        fetchUserVolunteerApplications(user.id),
        fetchUserBhaktiHistory(user.id),
        fetchPanchangOverride(todayStr),
      ]);

      const profileData =
        profileRes.status === "fulfilled"
          ? (profileRes.value.data as Partial<DevoteeProfile> | null)
          : null;
      const bookingsCount =
        bookingsCountRes.status === "fulfilled" ? bookingsCountRes.value.count || 0 : 0;
      const recentList =
        recentBookingsRes.status === "fulfilled"
          ? ((recentBookingsRes.value.data as unknown as RecentBooking[]) || [])
          : [];
      const favoritesCount =
        favoritesRes.status === "fulfilled" ? favoritesRes.value.count || 0 : 0;
      const donationRows =
        donationsRes.status === "fulfilled" ? donationsRes.value.data || [] : [];
      const aartiRows =
        aartiRes.status === "fulfilled" && (aartiRes.value.data as AartiTiming[])?.length > 0
          ? ((aartiRes.value.data as AartiTiming[]) || [])
          : FALLBACK_AARTI_TIMINGS;
      const noticeRows =
        noticesRes.status === "fulfilled" ? ((noticesRes.value.data as DashboardNotice[]) || []) : [];
      const volunteerList =
        volunteerRes.status === "fulfilled" ? volunteerRes.value || [] : [];
      const bhaktiList =
        bhaktiRes.status === "fulfilled" ? bhaktiRes.value || [] : [];
      const panchangOverride =
        overrideRes.status === "fulfilled" ? overrideRes.value : null;

      const upcomingCount = recentList.filter(
        (b) =>
          b.booking_date >= todayStr &&
          (b.payment_status === "paid" || b.payment_status === "completed")
      ).length;

      const confirmedDonations = (
        donationRows as Array<{ amount: number | string | null; status?: string | null }>
      ).filter((d) => isConfirmedDonationStatus(d.status));

      setProfile(mergeProfileWithAuthDefaults(profileData, user));
      setRecentBookings(recentList);
      setNextAarti(getNextAarti(aartiRows));
      setNotices(
        noticeRows.filter((n) => !n.expiry_date || n.expiry_date >= todayStr).slice(0, 3)
      );
      setVolunteerApps(volunteerList);
      setBhaktiHistory(bhaktiList);
      setPanchang(getAgraDailyPanchang(new Date(), panchangOverride));
      setStats({
        bookings: bookingsCount,
        upcomingBookings: upcomingCount,
        favorites: favoritesCount,
        donations: confirmedDonations.length,
        totalDonated: confirmedDonations.reduce((sum, d) => sum + (Number(d.amount) || 0), 0),
      });
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  if (loading) {
    return (
      <div className="space-y-6 py-2">
        <Skeleton className="h-48 rounded-3xl" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Skeleton className="h-80 rounded-2xl lg:col-span-7" />
          <Skeleton className="h-80 rounded-2xl lg:col-span-5" />
        </div>
      </div>
    );
  }

  const displayName = profile?.full_name?.trim() || "Devotee";
  const activeVolunteerCard = volunteerApps.find(
    (app) => app.card_enabled && Boolean(app.card_number)
  );
  const latestVolunteerApp = volunteerApps[0] || null;

  return (
    <div className="space-y-6">
      {/* Sacred Welcome Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-gold/30 bg-gradient-to-br from-[#2a0f18] via-[#4a1825] to-[#7a3114] text-white shadow-xl">
        <div className="pointer-events-none absolute -top-20 -right-16 h-64 w-64 rounded-full bg-amber-400/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-orange-500/15 blur-3xl" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-6 bottom-2 text-[110px] leading-none font-heading font-bold text-white/[0.05] select-none hidden md:block"
        >
          ॐ
        </div>

        <div className="relative z-10 p-4 sm:p-7 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-5 sm:gap-6">
          <div className="space-y-4 min-w-0 flex-1">
            {/* Photo Left + Devotee Sanctuary & Bhakti Punya Badges Beside Photo */}
            <div className="flex flex-row items-start sm:items-center gap-3.5 sm:gap-5">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-saffron flex items-center justify-center text-white text-2xl sm:text-3xl font-heading font-bold overflow-hidden shadow-lg ring-2 ring-gold/60 shrink-0">
                {profile?.avatar_url ? (
                  <img
                    src={profile.avatar_url}
                    alt={displayName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  displayName[0]?.toUpperCase() || "D"
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  <Badge className="bg-white/15 text-amber-100 border border-white/20 hover:bg-white/20 backdrop-blur-xs text-[11px] px-2 py-0.5">
                    <Sparkles className="h-3 w-3 mr-1 text-gold shrink-0" />
                    Devotee Sanctuary
                  </Badge>
                  <Badge className="bg-amber-500/25 text-amber-100 border border-amber-400/30 text-[11px] px-2 py-0.5">
                    🪔 {bhaktiHistory.length} Bhakti Punya
                  </Badge>
                  <span className="text-[11px] font-medium text-amber-200/90">हर हर महादेव</span>
                </div>
                <h1 className="font-heading text-xl sm:text-3xl font-bold tracking-tight text-white leading-tight break-words">
                  Namaste, {displayName}
                </h1>
                <p className="text-xs sm:text-sm text-amber-100/80 flex flex-wrap items-center gap-x-2 gap-y-0.5 break-all sm:break-normal">
                  <span>{user?.email}</span>
                  {profile?.phone && <span>· {profile.phone}</span>}
                </p>
              </div>
            </div>

            {/* Clean Balanced Action Buttons Row (No Text Overflow on Small Screens) */}
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-stretch sm:items-center gap-2 sm:gap-2.5">
              <Button
                size="sm"
                onClick={() => setBookingDrawerOpen(true)}
                className="min-w-0 w-full sm:w-auto min-h-[42px] h-auto py-2 px-2.5 sm:px-3.5 bg-gradient-saffron hover:opacity-95 text-white border border-amber-300/30 shadow-md whitespace-normal sm:whitespace-nowrap text-center leading-tight text-xs sm:text-sm"
              >
                <BookOpen className="h-3.5 w-3.5 sm:h-4 sm:w-4 mr-1.5 shrink-0" />
                <span>Book Puja Here</span>
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setActiveTab("seva")}
                className="min-w-0 w-full sm:w-auto min-h-[42px] h-auto py-2 px-2.5 sm:px-3.5 bg-white/15 hover:bg-white/25 text-white border border-white/20 backdrop-blur-xs whitespace-normal sm:whitespace-nowrap text-center leading-tight text-xs sm:text-sm"
              >
                <Heart className="h-3.5 w-3.5 sm:h-4 sm:w-4 mr-1.5 text-amber-300 shrink-0" />
                <span>Offer Seva &amp; Receipt</span>
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setActiveTab("pass")}
                className="min-w-0 w-full sm:w-auto min-h-[42px] h-auto py-2 px-2.5 sm:px-3.5 text-amber-100 hover:bg-white/15 hover:text-white border border-white/15 whitespace-normal sm:whitespace-nowrap text-center leading-tight text-xs sm:text-sm"
              >
                <QrCode className="h-3.5 w-3.5 sm:h-4 sm:w-4 mr-1.5 shrink-0" />
                <span>QR Darshan Pass</span>
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="min-w-0 w-full sm:w-auto min-h-[42px] h-auto py-2 px-2.5 sm:px-3.5 text-amber-100 hover:bg-white/15 hover:text-white border border-white/15 whitespace-normal sm:whitespace-nowrap text-center leading-tight text-xs sm:text-sm"
                onClick={() => setEditProfileOpen(true)}
              >
                <Pencil className="h-3.5 w-3.5 mr-1.5 shrink-0" />
                <span>Edit Profile</span>
              </Button>
            </div>
          </div>

          {/* Right Live Aarti Highlight Box */}
          <div className="rounded-2xl bg-black/25 backdrop-blur-md border border-white/15 p-4 sm:p-5 xl:min-w-[270px] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-wider font-semibold text-amber-300">
                <Flame className="h-3.5 w-3.5" />
                Next Temple Ceremony
              </span>
              <Link
                to="/dashboard/live-darshan"
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-300 hover:text-rose-200"
              >
                <Radio className="h-3 w-3 animate-pulse" />
                Live
              </Link>
            </div>

            {nextAarti ? (
              <div>
                <p className="font-heading text-lg font-bold text-white leading-snug">
                  {nextAarti.name}
                </p>
                <p className="text-xs text-amber-100/85 flex items-center gap-1.5 mt-1">
                  <Clock className="h-3.5 w-3.5 text-gold" />
                  {formatTime(nextAarti.start_time)} – {formatTime(nextAarti.end_time)}
                </p>
              </div>
            ) : (
              <div>
                <p className="font-heading text-lg font-bold text-white leading-snug">
                  Daily Darshan & Aarti
                </p>
                <p className="text-xs text-amber-100/80 mt-1">
                  Open daily · Sikandra, Agra
                </p>
              </div>
            )}

            <div className="pt-1 flex items-center justify-between border-t border-white/10">
              <Link
                to="/dashboard/darshan-timings"
                className="text-xs font-medium text-amber-200 hover:text-white inline-flex items-center gap-1"
              >
                Darshan Timings <ArrowRight className="h-3 w-3" />
              </Link>
              <Link
                to="/dashboard/live-darshan"
                className="text-xs font-medium text-white/90 hover:text-white underline underline-offset-2"
              >
                Watch Live
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Link to="/dashboard/bookings" className="group">
          <Card className="h-full rounded-2xl border border-border/70 bg-card hover:border-primary/40 hover:shadow-md transition-all">
            <CardContent className="p-3 sm:p-5 flex items-center gap-2.5 sm:gap-4">
              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-primary/15 text-primary flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <Calendar className="h-5 w-5 sm:h-6 sm:w-6" />
              </div>
              <div className="min-w-0">
                <p className="text-xl sm:text-2xl font-heading font-bold text-foreground">{stats.bookings}</p>
                <p className="text-xs sm:text-sm font-medium text-foreground/90 leading-tight">Puja Bookings</p>
                <p className="text-[11px] sm:text-xs text-muted-foreground truncate">
                  {stats.upcomingBookings > 0
                    ? `${stats.upcomingBookings} upcoming`
                    : "Booking history"}
                </p>
              </div>
            </CardContent>
          </Card>
        </Link>

        <Link to="/dashboard/favorites" className="group">
          <Card className="h-full rounded-2xl border border-border/70 bg-card hover:border-saffron/50 hover:shadow-md transition-all">
            <CardContent className="p-3 sm:p-5 flex items-center gap-2.5 sm:gap-4">
              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <Heart className="h-5 w-5 sm:h-6 sm:w-6" />
              </div>
              <div className="min-w-0">
                <p className="text-xl sm:text-2xl font-heading font-bold text-foreground">{stats.favorites}</p>
                <p className="text-xs sm:text-sm font-medium text-foreground/90 leading-tight">Favorite Pujas</p>
                <p className="text-[11px] sm:text-xs text-muted-foreground truncate">Sacred rituals</p>
              </div>
            </CardContent>
          </Card>
        </Link>

        <Link to="/dashboard/donations" className="group">
          <Card className="h-full rounded-2xl border border-border/70 bg-card hover:border-maroon/40 hover:shadow-md transition-all">
            <CardContent className="p-3 sm:p-5 flex items-center gap-2.5 sm:gap-4">
              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <CreditCard className="h-5 w-5 sm:h-6 sm:w-6" />
              </div>
              <div className="min-w-0">
                <p className="text-xl sm:text-2xl font-heading font-bold text-foreground">{stats.donations}</p>
                <p className="text-xs sm:text-sm font-medium text-foreground/90 leading-tight">Offerings Made</p>
                <p className="text-[11px] sm:text-xs text-muted-foreground truncate">Receipts &amp; reviews</p>
              </div>
            </CardContent>
          </Card>
        </Link>

        <Link to="/dashboard/donate" className="group">
          <Card className="h-full rounded-2xl border border-border/70 bg-card hover:border-gold/50 hover:shadow-md transition-all">
            <CardContent className="p-3 sm:p-5 flex items-center gap-2.5 sm:gap-4">
              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <IndianRupee className="h-5 w-5 sm:h-6 sm:w-6" />
              </div>
              <div className="min-w-0">
                <p className="text-xl sm:text-2xl font-heading font-bold text-foreground truncate">
                  ₹{stats.totalDonated.toLocaleString("en-IN")}
                </p>
                <p className="text-xs sm:text-sm font-medium text-foreground/90 leading-tight">Total Contributed</p>
                <p className="text-[11px] sm:text-xs text-muted-foreground truncate">Temple Seva</p>
              </div>
            </CardContent>
          </Card>
        </Link>
      </section>

      {/* Unified Tabs — PRIMARY DEFAULT TAB IS "Aaj Ke Darshan & Abhishek" */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="w-full justify-start overflow-x-auto h-auto p-1.5 bg-card border border-border/70 rounded-2xl flex-nowrap sm:flex-wrap gap-1">
          <TabsTrigger value="darshan" className="min-h-[42px] px-3.5 rounded-xl text-xs sm:text-sm shrink-0 font-semibold">
            <Sparkles className="h-3.5 w-3.5 mr-1.5 text-amber-500" /> Aaj Ke Darshan &amp; Abhishek
          </TabsTrigger>
          <TabsTrigger value="seva" className="min-h-[42px] px-3.5 rounded-xl text-xs sm:text-sm shrink-0">
            <Heart className="h-3.5 w-3.5 mr-1.5" /> Offer Temple Seva
          </TabsTrigger>
          <TabsTrigger value="pass" className="min-h-[42px] px-3.5 rounded-xl text-xs sm:text-sm shrink-0">
            <QrCode className="h-3.5 w-3.5 mr-1.5" /> QR Darshan Pass
          </TabsTrigger>
          <TabsTrigger value="bhakti" className="min-h-[42px] px-3.5 rounded-xl text-xs sm:text-sm shrink-0">
            <Sun className="h-3.5 w-3.5 mr-1.5" /> Panchang &amp; My Bhakti History ({bhaktiHistory.length})
          </TabsTrigger>
          <TabsTrigger value="yatra" className="min-h-[42px] px-3.5 rounded-xl text-xs sm:text-sm shrink-0">
            <Navigation className="h-3.5 w-3.5 mr-1.5" /> Agra Yatra Guide
          </TabsTrigger>
        </TabsList>

        {/* DEFAULT VISIBLE TAB: Attractive Online Puja Banner + Panchang & Bookings */}
        <TabsContent value="darshan" className="space-y-6 mt-0">
          {/* Attractive Divine Online Puja & Abhishek Banner */}
          <div className="relative overflow-hidden rounded-3xl border border-amber-400/35 bg-gradient-to-r from-[#240b13] via-[#411320] to-[#632512] p-5 sm:p-7 text-white shadow-xl">
            <div className="pointer-events-none absolute -top-16 right-8 h-48 w-48 rounded-full bg-amber-400/20 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-16 left-12 h-40 w-40 rounded-full bg-orange-500/15 blur-2xl" />

            <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
              <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-5">
                <div className="relative h-20 w-20 sm:h-24 sm:w-24 rounded-2xl overflow-hidden border-2 border-amber-300/60 shadow-lg shrink-0 bg-black/50">
                  <img
                    src="/images/sanctum/twin-shivling-shringar.jpg"
                    alt="Baba Kailash Mahadev Twin Shivlings Online Puja"
                    className="h-full w-full object-cover"
                  />
                  <span className="absolute bottom-1 right-1 rounded-full bg-black/75 px-1.5 py-0.5 text-[10px] text-amber-200 border border-amber-400/40">
                    🔱 Live
                  </span>
                </div>

                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge className="bg-amber-400/20 text-amber-100 border border-amber-300/35 text-[11px]">
                      <Sparkles className="h-3 w-3 mr-1 text-amber-300" />
                      Divya Garbhagriha Experience
                    </Badge>
                    <span className="text-xs text-amber-200/90 font-medium">
                      ॐ नमः शिवाय · Multi-Deity Sanctum
                    </span>
                  </div>
                  <h2 className="font-heading text-xl sm:text-2xl font-bold text-white leading-snug">
                    Online Puja &amp; Divya Abhishek Karein
                  </h2>
                  <p className="text-xs sm:text-sm text-amber-100/85 max-w-2xl leading-relaxed">
                    Ghar baithe Twin Shivlings, Maa Laxmi, Ganesh Ji aur Hanuman Ji par Jal &amp; Panchamrit Abhishek, Belpatra, Pushp Arpan, rotating Aarti, Ghanti aur Damru Seva arpit karein.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0">
                <Link to="/dashboard/online-puja" className="w-full sm:w-auto">
                  <Button
                    size="lg"
                    className="w-full sm:w-auto min-h-[46px] rounded-2xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-600 hover:opacity-95 text-white font-semibold px-6 shadow-lg shadow-amber-500/25 border border-amber-200/40"
                  >
                    <Sparkles className="h-4 w-4 mr-2" />
                    Online Puja Karein
                    <ArrowRight className="h-4 w-4 ml-2" />
                  </Button>
                </Link>
                <Link to="/dashboard/live-darshan" className="w-full sm:w-auto">
                  <Button
                    size="lg"
                    variant="outline"
                    className="w-full sm:w-auto min-h-[46px] rounded-2xl border-white/25 bg-white/10 hover:bg-white/20 text-white"
                  >
                    <Radio className="h-4 w-4 mr-1.5 text-rose-300" />
                    Live Darshan
                  </Button>
                </Link>
              </div>
            </div>
          </div>

          {/* Dynamic Agra Panchang & Bookings/Seva Row */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <div className="xl:col-span-12 space-y-6">
              {/* Dynamic Today's Agra Panchang Card */}
              <Card className="rounded-2xl border border-gold/30 shadow-sm">
                <CardHeader className="pb-3 border-b border-border/60 flex flex-row items-center justify-between gap-2">
                  <div>
                    <CardTitle className="font-heading text-base sm:text-lg flex items-center gap-2">
                      <Sun className="h-5 w-5 text-amber-500" />
                      Aaj Ka Agra Panchang · {panchang.dateLabel}
                    </CardTitle>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Vikram Samvat {panchang.vikramSamvat} · {panchang.hinduMaas} Maas · Sikandra, Agra
                    </p>
                  </div>
                  <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30 text-[11px]">
                    Dynamic IST
                  </Badge>
                </CardHeader>
                <CardContent className="p-4 space-y-3">
                  {(panchang.adminFestivalNote || panchang.parv?.parvTitle) && (
                    <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs font-semibold text-amber-800 dark:text-amber-200 flex items-center justify-between gap-2 flex-wrap">
                      <span>🪔 {panchang.adminFestivalNote || panchang.parv?.parvTitle}</span>
                      {(panchang.adminSpecialMuhurat || panchang.parv?.parvSubtitle) && (
                        <span className="text-[11px] font-normal">
                          {panchang.adminSpecialMuhurat || panchang.parv?.parvSubtitle}
                        </span>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                    <div className="rounded-xl bg-muted/40 p-2.5">
                      <p className="text-[10px] text-muted-foreground">Tithi / Paksha</p>
                      <p className="font-semibold text-foreground">{panchang.tithi}</p>
                    </div>
                    <div className="rounded-xl bg-muted/40 p-2.5">
                      <p className="text-[10px] text-muted-foreground">Nakshatra / Yoga</p>
                      <p className="font-semibold text-foreground">{panchang.nakshatra} · {panchang.yoga}</p>
                    </div>
                    <div className="rounded-xl bg-muted/40 p-2.5">
                      <p className="text-[10px] text-muted-foreground">Agra Sunrise / Sunset</p>
                      <p className="font-semibold text-foreground">{panchang.sunrise} / {panchang.sunset}</p>
                    </div>
                    <div className="rounded-xl bg-muted/40 p-2.5">
                      <p className="text-[10px] text-muted-foreground">Rahu Kaal</p>
                      <p className="font-semibold text-rose-600 dark:text-rose-400">{panchang.rahuKaal}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Recent & Upcoming Puja Bookings with 3-Step Tracker */}
              <Card className="rounded-2xl border border-border/70 shadow-sm">
                <CardHeader className="pb-3 flex flex-row items-center justify-between gap-3">
                  <div>
                    <CardTitle className="font-heading text-lg flex items-center gap-2">
                      <Calendar className="h-5 w-5 text-primary" />
                      Recent &amp; Upcoming Pujas
                    </CardTitle>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Track your scheduled sankalps, payment confirmations &amp; receipts.
                    </p>
                  </div>
                  <Link to="/dashboard/bookings">
                    <Button variant="ghost" size="sm" className="text-primary hover:bg-primary/10 gap-1">
                      View All <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                </CardHeader>

                <CardContent className="space-y-3">
                  {recentBookings.length > 0 ? (
                    recentBookings.map((booking) => {
                      const statusBadge = getStatusBadgeStyle(booking.payment_status);
                      const isPaid = booking.payment_status === "paid" || booking.payment_status === "completed";
                      const isAssigned =
                        Boolean(booking.assigned_priest_id) ||
                        booking.booking_status === "in_progress" ||
                        booking.booking_status === "completed";
                      const isDone = booking.booking_status === "completed";

                      return (
                        <div
                          key={booking.id}
                          className="rounded-xl border border-border/70 bg-muted/20 hover:bg-muted/40 transition-colors p-4 space-y-3"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="flex items-start gap-3 min-w-0">
                              <div className="w-10 h-10 rounded-xl bg-primary/15 text-primary flex items-center justify-center shrink-0">
                                <Flame className="h-5 w-5" />
                              </div>
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <h3 className="font-heading font-semibold text-sm sm:text-base text-foreground truncate">
                                    {booking.pujas?.name || "Temple Puja Booking"}
                                  </h3>
                                  {booking.pujas?.category && (
                                    <Badge variant="outline" className="text-[10px]">
                                      {booking.pujas.category}
                                    </Badge>
                                  )}
                                </div>
                                <p className="text-xs text-muted-foreground mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                                  <span>{formatBookingDate(booking.booking_date)}</span>
                                  {booking.booking_time && (
                                    <span>· {formatSlotTime(booking.booking_time)}</span>
                                  )}
                                  <span className="font-medium text-foreground">
                                    · ₹{Number(booking.amount || 0).toLocaleString("en-IN")}
                                  </span>
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 sm:shrink-0">
                              <Badge variant="outline" className={statusBadge.className}>
                                {statusBadge.label}
                              </Badge>
                              <Link to="/dashboard/bookings">
                                <Button variant="outline" size="sm" className="h-9 text-xs">
                                  Manage
                                </Button>
                              </Link>
                            </div>
                          </div>

                          <div className="grid grid-cols-3 gap-1.5 text-[10px]">
                            <div className={`rounded-md px-2 py-1 text-center font-medium ${isPaid ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : "bg-background text-muted-foreground"}`}>
                              1. Confirmed
                            </div>
                            <div className={`rounded-md px-2 py-1 text-center font-medium ${isAssigned ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : "bg-background text-muted-foreground"}`}>
                              2. Pandit Assigned
                            </div>
                            <div className={`rounded-md px-2 py-1 text-center font-medium ${isDone ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : "bg-background text-muted-foreground"}`}>
                              3. Sankalp Done
                            </div>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="rounded-2xl border border-dashed border-border p-8 text-center bg-muted/25">
                      <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto mb-3">
                        <Calendar className="h-6 w-6" />
                      </div>
                      <h3 className="font-heading text-base font-semibold text-foreground mb-1">
                        No Puja Bookings Yet
                      </h3>
                      <p className="text-sm text-muted-foreground max-w-md mx-auto mb-4">
                        Reserve a Rudrabhishek, Laghu Rudra, or special Vedic ritual slot with Baba Kailash Mahadev.
                      </p>
                      <Button
                        onClick={() => setBookingDrawerOpen(true)}
                        className="bg-gradient-saffron hover:opacity-90 text-primary-foreground"
                      >
                        Explore Sacred Pujas <ArrowRight className="ml-2 h-4 w-4" />
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Lower Workspace Two-Column Rail: Services & Profile / Seva ID / Notices */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 space-y-6">
              <Card className="rounded-2xl border border-border/70 shadow-sm">
                <CardHeader className="pb-3">
                  <CardTitle className="font-heading text-lg">Explore Temple Seva &amp; Services</CardTitle>
                  <p className="text-xs text-muted-foreground">
                    Quick access to spiritual offerings, live sanctum seva, temple tours, and announcements.
                  </p>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    {QUICK_SERVICES.map((service) => (
                      <Link key={service.to} to={service.to} className="group">
                        <div className="h-full rounded-xl border border-border/70 bg-background hover:border-primary/40 hover:bg-primary/[0.03] p-4 transition-all flex flex-col justify-between gap-3">
                          <div className="flex items-start justify-between gap-2">
                            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${service.accent}`}>
                              <service.icon className="h-5 w-5" />
                            </div>
                            <ArrowRight className="h-4 w-4 text-muted-foreground/60 group-hover:text-primary group-hover:translate-x-0.5 transition-all" />
                          </div>
                          <div>
                            <p className="font-heading font-semibold text-sm text-foreground">{service.title}</p>
                            <p className="text-xs text-muted-foreground mt-0.5">{service.subtitle}</p>
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="lg:col-span-5 space-y-6">
              {user && (
                <ProfileCompletionCard
                  userId={user.id}
                  profile={profile}
                  fallbackSocials={user.user_metadata?.official_socials_followed}
                  onEditProfileClick={() => setEditProfileOpen(true)}
                  onUpdated={(nextSocials) =>
                    setProfile((curr) =>
                      curr ? { ...curr, official_socials_followed: nextSocials } : curr
                    )
                  }
                />
              )}

              {/* Volunteer Seva & ID Card Status */}
              <Card className="rounded-2xl border border-border/70 shadow-sm overflow-hidden">
                <CardHeader className="pb-3 bg-gradient-to-r from-primary/10 via-amber-500/5 to-transparent">
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="font-heading text-base flex items-center gap-2">
                      <ShieldCheck className="h-5 w-5 text-primary" />
                      Volunteer Seva &amp; Digital ID
                    </CardTitle>
                    {activeVolunteerCard ? (
                      <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                        Active ID
                      </Badge>
                    ) : latestVolunteerApp ? (
                      <Badge variant="outline" className="capitalize">
                        {latestVolunteerApp.status}
                      </Badge>
                    ) : null}
                  </div>
                </CardHeader>
                <CardContent className="p-5 space-y-3">
                  {activeVolunteerCard ? (
                    <>
                      <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3.5 space-y-1">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                          <CheckCircle2 className="h-4 w-4" />
                          Verified Temple Volunteer
                        </div>
                        <p className="font-mono text-sm font-bold text-foreground">
                          {activeVolunteerCard.card_number}
                        </p>
                        {activeVolunteerCard.assigned_seva_role && (
                          <p className="text-xs text-muted-foreground">
                            Seva Role: {activeVolunteerCard.assigned_seva_role}
                          </p>
                        )}
                      </div>
                      <Link to="/dashboard/services/volunteer-registration" className="block">
                        <Button variant="outline" size="sm" className="w-full">
                          View &amp; Download Seva ID Card
                          <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
                        </Button>
                      </Link>
                    </>
                  ) : latestVolunteerApp ? (
                    <>
                      <p className="text-sm text-muted-foreground">
                        Your Volunteer Seva application is currently{" "}
                        <span className="font-medium text-foreground capitalize">
                          {latestVolunteerApp.status}
                        </span>
                        . Once approved by Temple Admin, your downloadable Digital Seva ID card will appear here.
                      </p>
                      <Link to="/dashboard/services/volunteer-registration" className="block">
                        <Button variant="outline" size="sm" className="w-full">
                          Check Seva Application
                          <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
                        </Button>
                      </Link>
                    </>
                  ) : (
                    <>
                      <p className="text-sm text-muted-foreground">
                        Join temple festival management or crowd seva and receive an official verifiable Temple Volunteer ID Card.
                      </p>
                      <Link to="/dashboard/services/volunteer-registration" className="block">
                        <Button variant="outline" size="sm" className="w-full border-primary/30 text-primary hover:bg-primary/5">
                          <HandHeart className="h-4 w-4 mr-1.5" />
                          Apply for Volunteer Seva
                        </Button>
                      </Link>
                    </>
                  )}
                </CardContent>
              </Card>

              {/* Latest Temple Notices */}
              <Card className="rounded-2xl border border-border/70 shadow-sm">
                <CardHeader className="pb-3 flex flex-row items-center justify-between gap-2">
                  <CardTitle className="font-heading text-base flex items-center gap-2">
                    <Megaphone className="h-5 w-5 text-primary" />
                    Temple Notice Board
                  </CardTitle>
                  <Link
                    to="/dashboard/notice-board"
                    className="text-xs font-medium text-primary hover:underline inline-flex items-center gap-1"
                  >
                    All Notices <ArrowRight className="h-3 w-3" />
                  </Link>
                </CardHeader>
                <CardContent className="space-y-3">
                  {notices.length > 0 ? (
                    notices.map((notice) => (
                      <Link key={notice.id} to="/dashboard/notice-board" className="block group">
                        <div className="rounded-xl border border-border/60 bg-muted/20 group-hover:border-primary/30 p-3.5 transition-colors space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-sm text-foreground group-hover:text-primary transition-colors line-clamp-1">
                              {notice.title}
                            </span>
                            <Badge
                              variant="outline"
                              className={`text-[10px] capitalize shrink-0 ${
                                notice.priority === "urgent"
                                  ? "border-rose-500/40 text-rose-600 dark:text-rose-400"
                                  : notice.priority === "important"
                                    ? "border-amber-500/40 text-amber-600 dark:text-amber-400"
                                    : "border-border text-muted-foreground"
                              }`}
                            >
                              {notice.priority || "Notice"}
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground line-clamp-2">
                            {notice.description}
                          </p>
                          <p className="text-[11px] text-muted-foreground/80">
                            {formatBookingDate(notice.publish_date)}
                          </p>
                        </div>
                      </Link>
                    ))
                  ) : (
                    <div className="text-center py-6 rounded-xl border border-dashed border-border bg-muted/20">
                      <p className="text-sm text-muted-foreground">No active announcements right now.</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="seva" className="space-y-6 mt-0">
          <InDashboardSevaDonation defaultName={displayName} onSuccess={() => void fetchData()} />
        </TabsContent>

        <TabsContent value="pass" className="space-y-6 mt-0">
          {user && (
            <FestivalDarshanPassCard
              userId={user.id}
              defaultName={displayName}
              defaultPhone={profile?.phone}
              onBookPujaClick={() => setBookingDrawerOpen(true)}
            />
          )}
        </TabsContent>

        <TabsContent value="bhakti" className="space-y-6 mt-0">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <Card className="lg:col-span-6 rounded-2xl border border-gold/30 shadow-sm">
              <CardHeader className="pb-3 border-b border-border/60">
                <CardTitle className="font-heading text-lg flex items-center gap-2">
                  <Sun className="h-5 w-5 text-amber-500" />
                  Dynamic Agra Panchang · {panchang.dateLabel}
                </CardTitle>
              </CardHeader>
              <CardContent className="p-5 space-y-4">
                {(panchang.adminFestivalNote || panchang.parv?.parvTitle) && (
                  <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs font-semibold text-amber-800 dark:text-amber-200">
                    🪔 {panchang.adminFestivalNote || panchang.parv?.parvTitle}
                    {panchang.adminSpecialMuhurat || panchang.parv?.parvSubtitle
                      ? ` — ${panchang.adminSpecialMuhurat || panchang.parv?.parvSubtitle}`
                      : ""}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div className="rounded-xl bg-muted/40 p-3">
                    <p className="text-[11px] text-muted-foreground">Samvat &amp; Maas</p>
                    <p className="font-semibold text-foreground">VS {panchang.vikramSamvat} · {panchang.hinduMaas}</p>
                  </div>
                  <div className="rounded-xl bg-muted/40 p-3">
                    <p className="text-[11px] text-muted-foreground">Vaar &amp; Tithi</p>
                    <p className="font-semibold text-foreground">{panchang.tithi}</p>
                  </div>
                  <div className="rounded-xl bg-muted/40 p-3">
                    <p className="text-[11px] text-muted-foreground">Nakshatra &amp; Yoga</p>
                    <p className="font-semibold text-foreground">{panchang.nakshatra} · {panchang.yoga}</p>
                  </div>
                  <div className="rounded-xl bg-muted/40 p-3">
                    <p className="text-[11px] text-muted-foreground">Brahma &amp; Abhijit Muhurat</p>
                    <p className="font-semibold text-primary text-xs">{panchang.brahmaMuhurta} | {panchang.abhijitMuhurat}</p>
                  </div>
                  <div className="rounded-xl bg-muted/40 p-3">
                    <p className="text-[11px] text-muted-foreground">Sunrise / Sunset (Agra)</p>
                    <p className="font-semibold text-foreground">{panchang.sunrise} / {panchang.sunset}</p>
                  </div>
                  <div className="rounded-xl bg-muted/40 p-3">
                    <p className="text-[11px] text-muted-foreground">Rahu Kaal &amp; Pradosh</p>
                    <p className="font-semibold text-rose-600 dark:text-rose-400 text-xs">{panchang.rahuKaal} | Pradosh: {panchang.pradoshKaal}</p>
                  </div>
                </div>

                <div className="rounded-xl border border-gold/30 bg-amber-500/10 p-3.5 flex items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <p className="font-heading font-semibold text-sm flex items-center gap-1.5">
                      <BellRing className="h-4 w-4 text-primary" />
                      Mangla &amp; Sandhya Aarti Alerts
                    </p>
                    <p className="text-xs text-muted-foreground">
                      1-click reminder before daily aarti broadcast begins.
                    </p>
                  </div>
                  <Switch
                    checked={aartiAlertsEnabled}
                    onCheckedChange={async (checked) => {
                      const next = await toggleAartiReminderPreference(checked);
                      setAartiAlertsEnabled(next);
                      toast.success(next ? "Aarti reminders enabled!" : "Aarti reminders paused.");
                    }}
                  />
                </div>
              </CardContent>
            </Card>

            <Card className="lg:col-span-6 rounded-2xl border border-border/70 shadow-sm">
              <CardHeader className="pb-3 border-b border-border/60 flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="font-heading text-lg flex items-center gap-2">
                    <Flame className="h-5 w-5 text-primary" />
                    My Bhakti History
                  </CardTitle>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Saved Twin-Shivling Abhishek, Belpatra, Pushp, Aarti &amp; Deepdan offerings.
                  </p>
                </div>
                <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30">
                  🪔 {bhaktiHistory.length} Punya
                </Badge>
              </CardHeader>
              <CardContent className="p-5 space-y-2.5 max-h-[380px] overflow-y-auto">
                {bhaktiHistory.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border p-6 text-center space-y-2">
                    <p className="text-sm text-muted-foreground">
                      Perform Jal Abhishek, Belpatra Arpan, or Aarti in the first tab to build your Bhakti History!
                    </p>
                    <Button
                      size="sm"
                      onClick={() => setActiveTab("darshan")}
                      className="bg-gradient-saffron text-primary-foreground"
                    >
                      Open Aaj Ke Darshan &amp; Abhishek
                    </Button>
                  </div>
                ) : (
                  bhaktiHistory.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl border border-border/60 bg-muted/25 p-3 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-lg shrink-0">{SEVA_LABELS[item.seva_type]?.icon || "🙏"}</span>
                        <div className="min-w-0">
                          <p className="font-semibold text-foreground truncate">
                            {SEVA_LABELS[item.seva_type]?.title || item.seva_type}
                          </p>
                          <p className="text-muted-foreground">
                            {formatBookingDate(item.created_at)}
                          </p>
                        </div>
                      </div>
                      <Badge variant="outline" className="text-[10px] shrink-0">
                        Completed
                      </Badge>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="yatra" className="space-y-6 mt-0">
          <AgraYatraGuideCard />
        </TabsContent>
      </Tabs>

      <InDashboardBookingDrawer
        open={bookingDrawerOpen}
        onOpenChange={setBookingDrawerOpen}
      />

      {user && (
        <EditProfileDialog
          open={editProfileOpen}
          onOpenChange={setEditProfileOpen}
          profile={profile}
          userId={user.id}
          onProfileUpdate={(updated) => {
            if (updated) {
              setProfile((prev) => ({ ...(prev || {}), ...updated }));
            }
            void fetchData();
          }}
        />
      )}
    </div>
  );
};

export default UserDashboardHome;
