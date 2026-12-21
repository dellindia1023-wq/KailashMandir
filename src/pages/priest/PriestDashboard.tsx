import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { format } from "date-fns";
import PriestCompletionPanel from "@/components/priest/PriestCompletionPanel";
import SankalpParcheeModal, { type SankalpParcheeBooking } from "@/components/priest/SankalpParcheeModal";
import { fetchCompletionForBooking, saveCompletionRecord } from "@/lib/pujaCompletion";
import { triggerRuleNotification } from "@/lib/templeNotifications";
import ProfileCompletionCard from "@/components/ProfileCompletionCard";
import { EditProfileDialog } from "@/components/EditProfileDialog";
import { PushNotificationToggle } from "@/components/PushNotificationToggle";
import { mergeProfileWithAuthDefaults, type DevoteeProfile } from "@/lib/devoteeProfile";
import { formatTime as formatAartiTime, getNextAarti, type AartiTiming } from "@/hooks/useAartiTimings";
import {
  Loader2,
  Calendar,
  Clock,
  User,
  CheckCircle2,
  Circle,
  RefreshCw,
  BookOpen,
  AlertCircle,
  Pencil,
  Flame,
  BellRing,
  Search,
  Copy,
  Sparkles,
  Megaphone,
  ArrowRight,
  Phone,
} from "lucide-react";

interface AssignedBooking {
  id: string;
  user_id?: string | null;
  devotee_name: string;
  devotee_gotra: string | null;
  booking_date: string;
  booking_time: string;
  amount: number;
  booking_status: string;
  special_instructions: string | null;
  pujas: { name: string; category: string } | null;
}

type StatusFilter = "all" | "today" | "pending" | "in_progress" | "completed";

const BOOKING_STATUSES = [
  { value: "pending", label: "Pending", icon: Circle },
  { value: "in_progress", label: "In Progress", icon: AlertCircle },
  { value: "completed", label: "Completed", icon: CheckCircle2 },
];

const formatSlotTime = (t: string) => {
  if (!t || !t.includes(":")) return t || "";
  const [h, m] = t.split(":");
  const hour = parseInt(h, 10);
  if (Number.isNaN(hour)) return t;
  return `${hour % 12 || 12}:${m} ${hour >= 12 ? "PM" : "AM"}`;
};

const getDateLabel = (d: string) => {
  const date = new Date(d);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  date.setHours(0, 0, 0, 0);
  if (date < today) return "past";
  if (date.getTime() === today.getTime()) return "today";
  return "upcoming";
};

const PriestDashboard = () => {
  const { user } = useAuth();
  const [profile, setProfile] = useState<DevoteeProfile | null>(null);
  const [bookings, setBookings] = useState<AssignedBooking[]>([]);
  const [nextAarti, setNextAarti] = useState<AartiTiming | null>(null);
  const [unreadAlerts, setUnreadAlerts] = useState(0);
  const [loading, setLoading] = useState(true);
  const [updatingStatus, setUpdatingStatus] = useState<string | null>(null);
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null);
  const [parcheeBooking, setParcheeBooking] = useState<SankalpParcheeBooking | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");
  const [editProfileOpen, setEditProfileOpen] = useState(false);

  const fetchData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [bookingsRes, profileRes, aartiRes, unreadRes] = await Promise.allSettled([
        supabase
          .from("puja_bookings")
          .select("id, user_id, devotee_name, devotee_gotra, booking_date, booking_time, amount, booking_status, special_instructions, pujas (name, category)")
          .eq("assigned_priest_id", user.id)
          .eq("payment_status", "paid")
          .order("booking_date", { ascending: true }),
        supabase.from("profiles").select("*").eq("user_id", user.id).maybeSingle(),
        supabase
          .from("aarti_schedule")
          .select("id, name, start_time, end_time, description, is_special, order, is_active")
          .eq("is_active", true)
          .order("order", { ascending: true }),
        supabase
          .from("notifications")
          .select("id", { count: "exact", head: true })
          .eq("user_id", user.id)
          .eq("is_read", false),
      ]);

      if (bookingsRes.status === "fulfilled" && bookingsRes.value.data) {
        setBookings((bookingsRes.value.data as unknown as AssignedBooking[]) || []);
      }
      const rawProfile =
        profileRes.status === "fulfilled"
          ? (profileRes.value.data as Partial<DevoteeProfile> | null)
          : null;
      setProfile(mergeProfileWithAuthDefaults(rawProfile, user));

      const aartiRows =
        aartiRes.status === "fulfilled" ? ((aartiRes.value.data as AartiTiming[]) || []) : [];
      setNextAarti(getNextAarti(aartiRows));

      setUnreadAlerts(
        unreadRes.status === "fulfilled" ? unreadRes.value.count || 0 : 0
      );
    } catch (error) {
      console.error("Error fetching priest dashboard data:", error);
      toast.error("Failed to load priest dashboard");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (user) void fetchData();
  }, [user, fetchData]);

  // Real-time listener for newly assigned pujas & alerts
  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel(`priest-realtime-${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "puja_bookings",
          filter: `assigned_priest_id=eq.${user.id}`,
        },
        (payload) => {
          if (payload.eventType === "UPDATE" || payload.eventType === "INSERT") {
            toast.success("Puja assignment updated! Refreshing schedule... 🙏");
          }
          void fetchData();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          const title = (payload.new as any)?.title || "New Temple Notification";
          toast.info(title);
          void fetchData();
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [user, fetchData]);

  const updateBookingStatus = async (bookingId: string, newStatus: string) => {
    setUpdatingStatus(bookingId);
    try {
      if (newStatus === "completed") {
        const { record } = await fetchCompletionForBooking(bookingId);
        if (!record || !record.completed_at) {
          toast.error("Please save the completion workflow before marking this booking as Completed.");
          setUpdatingStatus(null);
          return;
        }
      }

      const { data, error } = await supabase
        .from("puja_bookings")
        .update({ booking_status: newStatus, updated_at: new Date().toISOString() })
        .eq("id", bookingId)
        .select();
      if (error) throw error;
      if (!data || (Array.isArray(data) && data.length === 0)) {
        throw new Error("No booking was updated. Please refresh and try again.");
      }
      setBookings((prev) =>
        prev.map((b) => (b.id === bookingId ? { ...b, booking_status: newStatus } : b))
      );
      toast.success("Puja status updated");
    } catch (error) {
      console.error("Error:", error);
      toast.error("Failed to update status");
    } finally {
      setUpdatingStatus(null);
    }
  };

  const copySankalp = async (booking: AssignedBooking) => {
    const summary = [
      `Puja: ${booking.pujas?.name || "Sacred Puja"}`,
      `Devotee: ${booking.devotee_name}`,
      booking.devotee_gotra ? `Gotra: ${booking.devotee_gotra}` : null,
      `Date: ${format(new Date(booking.booking_date), "dd MMM yyyy")} at ${formatSlotTime(booking.booking_time)}`,
      booking.special_instructions ? `Notes: ${booking.special_instructions}` : null,
    ]
      .filter(Boolean)
      .join(" | ");
    try {
      await navigator.clipboard.writeText(summary);
      toast.success("Sankalp details copied");
    } catch {
      toast.error("Could not copy details");
    }
  };

  const handleQuickCompleteSankalp = async (bookingId: string, proofMediaUrl?: string) => {
    setUpdatingStatus(bookingId);
    try {
      const targetBooking = bookings.find((b) => b.id === bookingId);
      try {
        await saveCompletionRecord(bookingId, {
          completion_notes: proofMediaUrl
            ? `Sankalp & Puja completed by Acharya. Ritual media: ${proofMediaUrl}`
            : `Sankalp & Vedic Puja completed gracefully for ${targetBooking?.devotee_name || "Devotee"}.`,
          completed_at: new Date().toISOString(),
          approval_status: "pending",
        });
      } catch {
        // Proceed with status update even if completion record upsert skips
      }

      const { error } = await supabase
        .from("puja_bookings")
        .update({ booking_status: "completed", updated_at: new Date().toISOString() })
        .eq("id", bookingId);
      if (error) throw error;

      setBookings((prev) =>
        prev.map((b) => (b.id === bookingId ? { ...b, booking_status: "completed" } : b))
      );
      if (targetBooking?.user_id) {
        void triggerRuleNotification({
          ruleKey: "puja_completed_devotee",
          userIds: [targetBooking.user_id],
          type: "booking",
          vars: {
            puja_name: targetBooking.pujas?.name || "Vedic Puja",
            devotee_name: targetBooking.devotee_name,
          },
          metadata: { booking_id: bookingId },
        });
      }
      toast.success("🙏 Sankalp marked Completed! Devotee dashboard updated.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to complete Sankalp.");
    } finally {
      setUpdatingStatus(null);
    }
  };

  const todayCount = bookings.filter((b) => getDateLabel(b.booking_date) === "today").length;
  const completedCount = bookings.filter((b) => b.booking_status === "completed").length;
  const inProgressCount = bookings.filter((b) => b.booking_status === "in_progress").length;
  const pendingCount = bookings.filter((b) => b.booking_status === "pending").length;

  const filteredBookings = useMemo(() => {
    return bookings.filter((b) => {
      const matchesFilter =
        statusFilter === "all"
          ? true
          : statusFilter === "today"
            ? getDateLabel(b.booking_date) === "today"
            : b.booking_status === statusFilter;

      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        b.devotee_name.toLowerCase().includes(q) ||
        (b.devotee_gotra || "").toLowerCase().includes(q) ||
        (b.pujas?.name || "").toLowerCase().includes(q);

      return matchesFilter && matchesSearch;
    });
  }, [bookings, statusFilter, search]);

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
        <Skeleton className="h-[420px] rounded-2xl" />
      </div>
    );
  }

  const displayName = profile?.full_name?.trim() || "Acharya";

  return (
    <div className="space-y-6">
      {/* Sacred Acharya Welcome Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-gold/30 bg-gradient-to-br from-[#2a0e18] via-[#4a1626] to-[#732a12] text-white shadow-xl">
        <div className="pointer-events-none absolute -top-20 -right-16 h-64 w-64 rounded-full bg-amber-400/15 blur-3xl" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-6 bottom-2 text-[110px] leading-none font-heading font-bold text-white/[0.05] select-none hidden md:block"
        >
          ॐ
        </div>

        <div className="relative z-10 p-4 sm:p-7 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-5 sm:gap-6">
          <div className="space-y-4 min-w-0 flex-1">
            {/* Photo Left + Acharya Sanctuary, Duty Status & Sankalp Punya Badges Beside Photo */}
            <div className="flex flex-row items-start sm:items-center gap-3.5 sm:gap-5">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-saffron flex items-center justify-center text-white text-2xl sm:text-3xl font-heading font-bold overflow-hidden shadow-lg ring-2 ring-gold/60 shrink-0">
                {profile?.avatar_url ? (
                  <img src={profile.avatar_url} alt={displayName} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                ) : (
                  displayName[0]?.toUpperCase() || "A"
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  <Badge className="bg-white/15 text-amber-100 border border-white/20 backdrop-blur-xs text-[11px] px-2 py-0.5">
                    <Sparkles className="h-3 w-3 mr-1 text-gold shrink-0" />
                    Acharya Sanctuary
                  </Badge>
                  <Badge
                    className={`text-[11px] px-2 py-0.5 ${
                      profile?.is_available !== false
                        ? "bg-emerald-500/25 text-emerald-100 border border-emerald-400/30"
                        : "bg-amber-500/25 text-amber-100 border border-amber-400/30"
                    }`}
                  >
                    {profile?.is_available !== false ? "On Duty" : "Away"}
                  </Badge>
                  <Badge className="bg-amber-500/25 text-amber-100 border border-amber-400/30 text-[11px] px-2 py-0.5">
                    🙏 {completedCount} Sankalp Done
                  </Badge>
                </div>
                <h1 className="font-heading text-xl sm:text-3xl font-bold tracking-tight text-white leading-tight break-words">
                  Namaste, {displayName}
                </h1>
                <p className="text-xs sm:text-sm text-amber-100/85 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span>{profile?.specialization || "Vedic Puja & Rituals Acharya"}</span>
                  {profile?.phone && (
                    <span className="inline-flex items-center gap-1">
                      · <Phone className="h-3 w-3" /> {profile.phone}
                    </span>
                  )}
                </p>
              </div>
            </div>

            {/* Clean Balanced 2x2 Action Row */}
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-stretch sm:items-center gap-2 sm:gap-2.5">
              <Button
                size="sm"
                className="min-w-0 w-full sm:w-auto min-h-[42px] h-auto py-2 px-2.5 sm:px-3.5 bg-gradient-saffron hover:opacity-95 text-white border border-amber-300/30 shadow-md whitespace-normal sm:whitespace-nowrap text-center leading-tight text-xs sm:text-sm"
                onClick={() => setEditProfileOpen(true)}
              >
                <Pencil className="h-3.5 w-3.5 mr-1.5 shrink-0" />
                <span>Complete / Edit Profile</span>
              </Button>
              <Link to="/priest/notifications" className="min-w-0">
                <Button
                  size="sm"
                  variant="secondary"
                  className="min-w-0 w-full sm:w-auto min-h-[42px] h-auto py-2 px-2.5 sm:px-3.5 bg-white/15 hover:bg-white/25 text-white border border-white/20 backdrop-blur-xs whitespace-normal sm:whitespace-nowrap text-center leading-tight text-xs sm:text-sm"
                >
                  <BellRing className="h-3.5 w-3.5 sm:h-4 sm:w-4 mr-1.5 text-amber-300 shrink-0" />
                  <span>Alerts {unreadAlerts > 0 ? `(${unreadAlerts})` : ""}</span>
                </Button>
              </Link>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setStatusFilter("pending")}
                className="min-w-0 w-full sm:w-auto min-h-[42px] h-auto py-2 px-2.5 sm:px-3.5 text-amber-100 hover:bg-white/15 hover:text-white border border-white/15 whitespace-normal sm:whitespace-nowrap text-center leading-tight text-xs sm:text-sm"
              >
                <BookOpen className="h-3.5 w-3.5 mr-1.5 shrink-0" />
                <span>Sankalp Queue ({pendingCount + inProgressCount})</span>
              </Button>
              <Link to="/priest/profile" className="min-w-0">
                <Button
                  size="sm"
                  variant="ghost"
                  className="min-w-0 w-full sm:w-auto min-h-[42px] h-auto py-2 px-2.5 sm:px-3.5 text-amber-100 hover:bg-white/15 hover:text-white border border-white/15 whitespace-normal sm:whitespace-nowrap text-center leading-tight text-xs sm:text-sm"
                >
                  <User className="h-3.5 w-3.5 mr-1.5 shrink-0" />
                  <span>View Profile</span>
                </Button>
              </Link>
            </div>
          </div>

          {/* Right Live Aarti Highlight Box */}
          <div className="rounded-2xl bg-black/25 backdrop-blur-md border border-white/15 p-4 sm:p-5 xl:min-w-[260px] space-y-2.5">
            <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-wider font-semibold text-amber-300">
              <Flame className="h-3.5 w-3.5" />
              Next Temple Ceremony
            </span>
            {nextAarti ? (
              <div>
                <p className="font-heading text-lg font-bold text-white leading-snug">
                  {nextAarti.name}
                </p>
                <p className="text-xs text-amber-100/85 flex items-center gap-1.5 mt-1">
                  <Clock className="h-3.5 w-3.5 text-gold" />
                  {formatAartiTime(nextAarti.start_time)} – {formatAartiTime(nextAarti.end_time)}
                </p>
              </div>
            ) : (
              <div>
                <p className="font-heading text-lg font-bold text-white">Daily Darshan Schedule</p>
                <p className="text-xs text-amber-100/80 mt-1">Kailash Mahadev Temple</p>
              </div>
            )}
            <div className="pt-1 flex items-center justify-between border-t border-white/10">
              <Link
                to="/priest/darshan-timings"
                className="text-xs font-medium text-amber-200 hover:text-white inline-flex items-center gap-1"
              >
                Full Schedule <ArrowRight className="h-3 w-3" />
              </Link>
              <Link
                to="/priest/notices"
                className="text-xs font-medium text-white/90 hover:text-white inline-flex items-center gap-1"
              >
                <Megaphone className="h-3 w-3" /> Notices
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Priest Profile Completion & Phone Alert Toggle */}
      {user && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <div className="xl:col-span-8">
            <ProfileCompletionCard
              userId={user.id}
              mode="priest"
              profile={profile}
              fallbackSocials={user.user_metadata?.official_socials_followed}
              onEditProfileClick={() => setEditProfileOpen(true)}
              onUpdated={(nextSocials) =>
                setProfile((curr) =>
                  curr ? { ...curr, official_socials_followed: nextSocials } : curr
                )
              }
            />
          </div>
          <div className="xl:col-span-4">
            <PushNotificationToggle />
          </div>
        </div>
      )}

      {/* Interactive Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <button type="button" onClick={() => setStatusFilter("all")} className="text-left group">
          <Card className={`h-full rounded-2xl border transition-all hover:shadow-md ${statusFilter === "all" ? "border-primary/50 bg-primary/5" : "border-border/70"}`}>
            <CardContent className="p-3 sm:p-5 flex items-center gap-2.5 sm:gap-4">
              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-primary/15 text-primary flex items-center justify-center shrink-0">
                <BookOpen className="h-5 w-5 sm:h-6 sm:w-6" />
              </div>
              <div className="min-w-0">
                <p className="text-xl sm:text-2xl font-heading font-bold text-foreground">{bookings.length}</p>
                <p className="text-xs sm:text-sm font-medium text-foreground/90 leading-tight">Total Assigned</p>
              </div>
            </CardContent>
          </Card>
        </button>

        <button type="button" onClick={() => setStatusFilter("today")} className="text-left group">
          <Card className={`h-full rounded-2xl border transition-all hover:shadow-md ${statusFilter === "today" ? "border-sky-500/50 bg-sky-500/5" : "border-border/70"}`}>
            <CardContent className="p-3 sm:p-5 flex items-center gap-2.5 sm:gap-4">
              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                <Calendar className="h-5 w-5 sm:h-6 sm:w-6" />
              </div>
              <div className="min-w-0">
                <p className="text-xl sm:text-2xl font-heading font-bold text-foreground">{todayCount}</p>
                <p className="text-xs sm:text-sm font-medium text-foreground/90 leading-tight">Today&apos;s Pujas</p>
              </div>
            </CardContent>
          </Card>
        </button>

        <button type="button" onClick={() => setStatusFilter("pending")} className="text-left group">
          <Card className={`h-full rounded-2xl border transition-all hover:shadow-md ${statusFilter === "pending" ? "border-amber-500/50 bg-amber-500/5" : "border-border/70"}`}>
            <CardContent className="p-3 sm:p-5 flex items-center gap-2.5 sm:gap-4">
              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <Circle className="h-5 w-5 sm:h-6 sm:w-6" />
              </div>
              <div className="min-w-0">
                <p className="text-xl sm:text-2xl font-heading font-bold text-foreground">{pendingCount + inProgressCount}</p>
                <p className="text-xs sm:text-sm font-medium text-foreground/90 leading-tight">Pending / Active</p>
              </div>
            </CardContent>
          </Card>
        </button>

        <button type="button" onClick={() => setStatusFilter("completed")} className="text-left group">
          <Card className={`h-full rounded-2xl border transition-all hover:shadow-md ${statusFilter === "completed" ? "border-emerald-500/50 bg-emerald-500/5" : "border-border/70"}`}>
            <CardContent className="p-3 sm:p-5 flex items-center gap-2.5 sm:gap-4">
              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <CheckCircle2 className="h-5 w-5 sm:h-6 sm:w-6" />
              </div>
              <div className="min-w-0">
                <p className="text-xl sm:text-2xl font-heading font-bold text-foreground">{completedCount}</p>
                <p className="text-xs sm:text-sm font-medium text-foreground/90 leading-tight">Completed</p>
              </div>
            </CardContent>
          </Card>
        </button>
      </div>

      {/* Assigned Pujas Workspace */}
      <Card className="rounded-2xl border border-border/70 shadow-sm">
        <CardHeader className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between pb-4">
          <div>
            <CardTitle className="font-heading text-xl flex items-center gap-2">
              <Calendar className="h-5 w-5 text-primary" />
              My Assigned Pujas &amp; Sankalp Desk
            </CardTitle>
            <CardDescription>
              Review devotee Gotra &amp; instructions, copy Sankalp details, update live ritual status, and record completion media.
            </CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={() => void fetchData()}>
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <Tabs value={statusFilter} onValueChange={(v) => setStatusFilter(v as StatusFilter)}>
              <TabsList className="flex-wrap h-auto">
                <TabsTrigger value="all">All ({bookings.length})</TabsTrigger>
                <TabsTrigger value="today">Today ({todayCount})</TabsTrigger>
                <TabsTrigger value="pending">Pending ({pendingCount})</TabsTrigger>
                <TabsTrigger value="in_progress">In Progress ({inProgressCount})</TabsTrigger>
                <TabsTrigger value="completed">Completed ({completedCount})</TabsTrigger>
              </TabsList>
            </Tabs>

            <div className="relative w-full lg:w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search devotee, gotra, or puja..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>

          {filteredBookings.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-muted/30 p-10 text-center">
              <BookOpen className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
              <h3 className="font-heading text-lg font-semibold mb-1">
                {bookings.length === 0 ? "No Pujas Assigned Yet" : "No Matching Pujas Found"}
              </h3>
              <p className="text-sm text-muted-foreground max-w-md mx-auto">
                {bookings.length === 0
                  ? "When Temple Administration assigns a puja to you, you will receive an in-app & phone notification and see it here immediately."
                  : "Try switching filter tabs or clearing your search query."}
              </p>
            </div>
          ) : (
            <>
              {/* Mobile-First High-Contrast Sankalp Queue Cards */}
              <div className="lg:hidden space-y-3">
                {filteredBookings.map((booking) => {
                  const dateLabel = getDateLabel(booking.booking_date);
                  return (
                    <div
                      key={`mob-${booking.id}`}
                      className={`rounded-2xl border p-4 space-y-3 ${
                        dateLabel === "today" ? "border-primary/40 bg-primary/5" : "border-border/70 bg-background"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-heading font-bold text-base text-foreground">
                            {booking.pujas?.name || "Sacred Puja"}
                          </p>
                          <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-2">
                            <span>{format(new Date(booking.booking_date), "dd MMM yyyy")}</span>
                            <span>· {formatSlotTime(booking.booking_time)}</span>
                          </p>
                        </div>
                        <Badge className="text-xs capitalize shrink-0">
                          {booking.booking_status.replace("_", " ")}
                        </Badge>
                      </div>

                      <div className="rounded-xl bg-muted/40 p-3 text-sm space-y-1">
                        <p className="font-semibold text-foreground">{booking.devotee_name}</p>
                        <p className="text-xs text-primary font-medium">
                          Gotra: {booking.devotee_gotra || "Kashyap (Default)"}
                        </p>
                        {booking.special_instructions && (
                          <p className="text-xs text-muted-foreground">{booking.special_instructions}</p>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setParcheeBooking(booking as SankalpParcheeBooking)}
                          className="min-h-[44px] text-xs font-semibold"
                        >
                          <Flame className="h-3.5 w-3.5 mr-1.5 text-primary" /> Sankalp Slip
                        </Button>
                        {booking.booking_status !== "completed" ? (
                          <Button
                            type="button"
                            disabled={updatingStatus === booking.id}
                            onClick={() => void handleQuickCompleteSankalp(booking.id)}
                            className="min-h-[44px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5 mr-1.5" /> Mark Completed
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            variant="secondary"
                            onClick={() => setSelectedBookingId(booking.id)}
                            className="min-h-[44px] text-xs"
                          >
                            Media Details
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Sankalp Table */}
              <div className="hidden lg:block overflow-x-auto rounded-2xl border border-border/70 bg-background">
                <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date &amp; Time</TableHead>
                    <TableHead>Puja</TableHead>
                    <TableHead>Devotee &amp; Gotra</TableHead>
                    <TableHead>Instructions</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredBookings.map((booking) => {
                    const dateLabel = getDateLabel(booking.booking_date);
                    return (
                      <TableRow key={booking.id} className={dateLabel === "today" ? "bg-primary/5" : ""}>
                        <TableCell>
                          <div>
                            <div className="flex items-center gap-2">
                              <div className="rounded-full bg-primary/10 p-2 text-primary">
                                <Calendar className="h-4 w-4" />
                              </div>
                              <div>
                                <p className={dateLabel === "today" ? "font-semibold text-primary" : "font-medium text-foreground"}>
                                  {format(new Date(booking.booking_date), "dd MMM yyyy")}
                                </p>
                                <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
                                  <Clock className="h-3 w-3" />
                                  {formatSlotTime(booking.booking_time)}
                                </p>
                              </div>
                            </div>
                            {dateLabel === "today" && (
                              <Badge className="mt-1.5 inline-flex bg-primary/10 text-primary text-[11px]">Today</Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <p className="font-medium text-foreground">{booking.pujas?.name || "Puja"}</p>
                          {booking.pujas?.category && (
                            <Badge variant="secondary" className="text-xs mt-1">
                              {booking.pujas.category}
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <User className="h-4 w-4 text-muted-foreground shrink-0" />
                            <div>
                              <p className="font-medium text-foreground">{booking.devotee_name}</p>
                              {booking.devotee_gotra && (
                                <p className="text-xs text-primary/90 font-medium">
                                  Gotra: {booking.devotee_gotra}
                                </p>
                              )}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          {booking.special_instructions ? (
                            <p className="text-sm text-muted-foreground max-w-[200px] truncate" title={booking.special_instructions}>
                              {booking.special_instructions}
                            </p>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <Select
                            value={booking.booking_status}
                            onValueChange={(value) => void updateBookingStatus(booking.id, value)}
                            disabled={updatingStatus === booking.id}
                          >
                            <SelectTrigger className="w-[140px]">
                              {updatingStatus === booking.id ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <SelectValue />
                              )}
                            </SelectTrigger>
                            <SelectContent>
                              {BOOKING_STATUSES.map((status) => (
                                <SelectItem key={status.value} value={status.value}>
                                  <span className="flex items-center gap-2">
                                    <status.icon className="h-3.5 w-3.5" />
                                    {status.label}
                                  </span>
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setParcheeBooking(booking as SankalpParcheeBooking)}
                              className="text-xs border-amber-500/40 text-amber-700 dark:text-amber-300"
                            >
                              <Flame className="h-3.5 w-3.5 mr-1" /> Sankalp Slip
                            </Button>
                            {booking.booking_status !== "completed" && (
                              <Button
                                size="sm"
                                disabled={updatingStatus === booking.id}
                                onClick={() => void handleQuickCompleteSankalp(booking.id)}
                                className="text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Complete
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Copy Sankalp Details"
                              onClick={() => void copySankalp(booking)}
                              className="h-8 w-8"
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant={selectedBookingId === booking.id ? "default" : "outline"}
                              size="sm"
                              onClick={() => setSelectedBookingId(booking.id)}
                            >
                              Media
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
            </>
          )}
        </CardContent>
      </Card>

      {selectedBookingId && (
        <PriestCompletionPanel
          bookingId={selectedBookingId}
          bookingLabel={selectedBookingId.slice(0, 8).toUpperCase()}
          onSaved={() => void fetchData()}
        />
      )}

      <SankalpParcheeModal
        open={!!parcheeBooking}
        onOpenChange={(open) => !open && setParcheeBooking(null)}
        booking={parcheeBooking}
        onMarkCompleted={handleQuickCompleteSankalp}
      />

      {user && (
        <EditProfileDialog
          open={editProfileOpen}
          onOpenChange={setEditProfileOpen}
          profile={profile}
          userId={user.id}
          isPriest={true}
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

export default PriestDashboard;
