import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { EditProfileDialog } from "@/components/EditProfileDialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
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
  Package,
  Compass,
  HandHeart,
  Megaphone,
  CalendarDays,
  ShieldCheck,
  Sparkles,
  CheckCircle2,
} from "lucide-react";
import ProfileCompletionCard from "@/components/ProfileCompletionCard";
import { formatTime, getNextAarti, type AartiTiming } from "@/hooks/useAartiTimings";
import { fetchUserVolunteerApplications, type TempleServiceRequest } from "@/lib/templeServices";
import { mergeProfileWithAuthDefaults, type DevoteeProfile } from "@/lib/devoteeProfile";

const QUICK_SERVICES = [
  {
    title: "Book a Puja",
    subtitle: "Vedic rituals & sankalp",
    to: "/dashboard/pujas",
    icon: BookOpen,
    accent: "bg-primary/15 text-primary",
  },
  {
    title: "Prasad Delivery",
    subtitle: "Sacred temple prasad",
    to: "/dashboard/services/prasad-delivery",
    icon: Package,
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

interface RecentBooking {
  id: string;
  booking_date: string;
  booking_time: string;
  amount: number;
  payment_status: string;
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
  const [loading, setLoading] = useState(true);
  const [editProfileOpen, setEditProfileOpen] = useState(false);

  const fetchData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const todayStr = new Date().toISOString().slice(0, 10);

      const [
        profileRes,
        bookingsCountRes,
        recentBookingsRes,
        favoritesRes,
        donationsRes,
        aartiRes,
        noticesRes,
        volunteerRes,
      ] = await Promise.allSettled([
        supabase.from("profiles").select("*").eq("user_id", user.id).maybeSingle(),
        supabase.from("puja_bookings").select("id", { count: "exact", head: true }).eq("user_id", user.id),
        supabase
          .from("puja_bookings")
          .select("id, booking_date, booking_time, amount, payment_status, pujas (id, name, category)")
          .eq("user_id", user.id)
          .order("booking_date", { ascending: false })
          .limit(3),
        supabase.from("favorite_pujas").select("id", { count: "exact", head: true }).eq("user_id", user.id),
        supabase.from("donations").select("amount").eq("user_id", user.id),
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
        aartiRes.status === "fulfilled" ? ((aartiRes.value.data as AartiTiming[]) || []) : [];
      const noticeRows =
        noticesRes.status === "fulfilled" ? ((noticesRes.value.data as DashboardNotice[]) || []) : [];
      const volunteerList =
        volunteerRes.status === "fulfilled" ? volunteerRes.value || [] : [];

      const upcomingCount = recentList.filter(
        (b) =>
          b.booking_date >= todayStr &&
          (b.payment_status === "paid" || b.payment_status === "completed")
      ).length;

      setProfile(mergeProfileWithAuthDefaults(profileData, user));
      setRecentBookings(recentList);
      setNextAarti(getNextAarti(aartiRows));
      setNotices(
        noticeRows.filter((n) => !n.expiry_date || n.expiry_date >= todayStr).slice(0, 3)
      );
      setVolunteerApps(volunteerList);
      setStats({
        bookings: bookingsCount,
        upcomingBookings: upcomingCount,
        favorites: favoritesCount,
        donations: donationRows.length,
        totalDonated: donationRows.reduce((sum, d) => sum + (Number(d.amount) || 0), 0),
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

        <div className="relative z-10 p-6 sm:p-8 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-5">
            <div className="w-20 h-20 rounded-2xl bg-gradient-saffron flex items-center justify-center text-white text-3xl font-heading font-bold overflow-hidden shadow-lg ring-2 ring-gold/60 shrink-0">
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

            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge className="bg-white/15 text-amber-100 border border-white/20 hover:bg-white/20 backdrop-blur-xs">
                  <Sparkles className="h-3 w-3 mr-1 text-gold" />
                  Devotee Sanctuary
                </Badge>
                <span className="text-xs font-medium text-amber-200/90">हर हर महादेव</span>
              </div>
              <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight text-white">
                Namaste, {displayName}
              </h1>
              <p className="text-sm text-amber-100/80 flex flex-wrap items-center gap-x-3 gap-y-1">
                <span>{user?.email}</span>
                {profile?.phone && <span>· {profile.phone}</span>}
              </p>

              <div className="flex flex-wrap items-center gap-2.5 pt-2">
                <Link to="/dashboard/pujas">
                  <Button
                    size="sm"
                    className="bg-gradient-saffron hover:opacity-95 text-white border border-amber-300/30 shadow-md"
                  >
                    <BookOpen className="h-4 w-4 mr-1.5" />
                    Book a Puja
                  </Button>
                </Link>
                <Link to="/dashboard/donate">
                  <Button
                    size="sm"
                    variant="secondary"
                    className="bg-white/15 hover:bg-white/25 text-white border border-white/20 backdrop-blur-xs"
                  >
                    <Heart className="h-4 w-4 mr-1.5 text-amber-300" />
                    Offer Donation
                  </Button>
                </Link>
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-amber-100 hover:bg-white/15 hover:text-white border border-white/15"
                  onClick={() => setEditProfileOpen(true)}
                >
                  <Pencil className="h-3.5 w-3.5 mr-1.5" />
                  Edit Profile
                </Button>
                <Link to="/dashboard/profile">
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-amber-100 hover:bg-white/15 hover:text-white border border-white/15"
                  >
                    View My Profile
                  </Button>
                </Link>
              </div>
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
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Link to="/dashboard/bookings" className="group">
          <Card className="h-full rounded-2xl border border-border/70 bg-card hover:border-primary/40 hover:shadow-md transition-all">
            <CardContent className="p-5 flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-primary/15 text-primary flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <Calendar className="h-6 w-6" />
              </div>
              <div className="min-w-0">
                <p className="text-2xl font-heading font-bold text-foreground">{stats.bookings}</p>
                <p className="text-sm font-medium text-foreground/90 truncate">Puja Bookings</p>
                <p className="text-xs text-muted-foreground truncate">
                  {stats.upcomingBookings > 0
                    ? `${stats.upcomingBookings} upcoming`
                    : "View booking history"}
                </p>
              </div>
            </CardContent>
          </Card>
        </Link>

        <Link to="/dashboard/favorites" className="group">
          <Card className="h-full rounded-2xl border border-border/70 bg-card hover:border-saffron/50 hover:shadow-md transition-all">
            <CardContent className="p-5 flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <Heart className="h-6 w-6" />
              </div>
              <div className="min-w-0">
                <p className="text-2xl font-heading font-bold text-foreground">{stats.favorites}</p>
                <p className="text-sm font-medium text-foreground/90 truncate">Favorite Pujas</p>
                <p className="text-xs text-muted-foreground truncate">Saved sacred rituals</p>
              </div>
            </CardContent>
          </Card>
        </Link>

        <Link to="/dashboard/donations" className="group">
          <Card className="h-full rounded-2xl border border-border/70 bg-card hover:border-maroon/40 hover:shadow-md transition-all">
            <CardContent className="p-5 flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <CreditCard className="h-6 w-6" />
              </div>
              <div className="min-w-0">
                <p className="text-2xl font-heading font-bold text-foreground">{stats.donations}</p>
                <p className="text-sm font-medium text-foreground/90 truncate">Offerings Made</p>
                <p className="text-xs text-muted-foreground truncate">Receipts & reviews</p>
              </div>
            </CardContent>
          </Card>
        </Link>

        <Link to="/dashboard/donate" className="group">
          <Card className="h-full rounded-2xl border border-border/70 bg-card hover:border-gold/50 hover:shadow-md transition-all">
            <CardContent className="p-5 flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <IndianRupee className="h-6 w-6" />
              </div>
              <div className="min-w-0">
                <p className="text-2xl font-heading font-bold text-foreground truncate">
                  ₹{stats.totalDonated.toLocaleString("en-IN")}
                </p>
                <p className="text-sm font-medium text-foreground/90 truncate">Total Contributed</p>
                <p className="text-xs text-muted-foreground truncate">Temple Seva & Annadan</p>
              </div>
            </CardContent>
          </Card>
        </Link>
      </section>

      {/* Main Content Two-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Main Rail */}
        <div className="lg:col-span-7 space-y-6">
          {/* Upcoming & Recent Puja Bookings */}
          <Card className="rounded-2xl border border-border/70 shadow-sm">
            <CardHeader className="pb-3 flex flex-row items-center justify-between gap-3">
              <div>
                <CardTitle className="font-heading text-lg flex items-center gap-2">
                  <Calendar className="h-5 w-5 text-primary" />
                  Recent & Upcoming Pujas
                </CardTitle>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Track your scheduled sankalps, payment confirmations & receipts.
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
                  return (
                    <div
                      key={booking.id}
                      className="rounded-xl border border-border/70 bg-muted/20 hover:bg-muted/40 transition-colors p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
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
                          <Button variant="outline" size="sm" className="h-8 text-xs">
                            Manage
                          </Button>
                        </Link>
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
                  <Link to="/dashboard/pujas">
                    <Button className="bg-gradient-saffron hover:opacity-90 text-primary-foreground">
                      Explore Sacred Pujas <ArrowRight className="ml-2 h-4 w-4" />
                    </Button>
                  </Link>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Temple Services & Quick Actions Grid */}
          <Card className="rounded-2xl border border-border/70 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="font-heading text-lg">Explore Temple Seva & Services</CardTitle>
              <p className="text-xs text-muted-foreground">
                Quick access to spiritual offerings, prasad delivery, temple tours, and announcements.
              </p>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {QUICK_SERVICES.map((service) => (
                  <Link key={service.to} to={service.to} className="group">
                    <div className="h-full rounded-xl border border-border/70 bg-background hover:border-primary/40 hover:bg-primary/[0.03] p-4 transition-all flex flex-col justify-between gap-3">
                      <div className="flex items-start justify-between gap-2">
                        <div
                          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${service.accent}`}
                        >
                          <service.icon className="h-5 w-5" />
                        </div>
                        <ArrowRight className="h-4 w-4 text-muted-foreground/60 group-hover:text-primary group-hover:translate-x-0.5 transition-all" />
                      </div>
                      <div>
                        <p className="font-heading font-semibold text-sm text-foreground">
                          {service.title}
                        </p>
                        <p className="text-xs text-muted-foreground mt-0.5">{service.subtitle}</p>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Side Rail */}
        <div className="lg:col-span-5 space-y-6">
          {/* Persistent Profile Completion & Official Social Follow Nudge */}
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
                  Volunteer Seva & Digital ID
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
                      View & Download Seva ID Card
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
                    Join temple festival management, prasad distribution, or crowd seva and receive an official verifiable Temple Volunteer ID Card.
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
