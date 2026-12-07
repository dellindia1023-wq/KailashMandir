import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useUserRole } from "@/hooks/useUserRole";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import {
  CalendarClock,
  CalendarX,
  CheckCircle2,
  Clock,
  CreditCard,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  Settings2,
  Trash2,
  UserCheck,
} from "lucide-react";
import { cleanPujaDisplayText } from "@/lib/pujaCms";
import {
  DEFAULT_PUJA_SLOTS,
  createOfflineBookingOrBlock,
  deleteSlotReservation,
  fetchAllSlotConfigs,
  fetchPujaSlotAvailability,
  fetchSlotReservations,
  formatSlotTime12h,
  normalizeSlotTime,
  releaseOnlineBookingSlot,
  saveSlotConfig,
  type PujaSlotConfig,
  type PujaSlotReservation,
  type SlotAvailabilityItem,
} from "@/lib/pujaSlots";

interface PujaOption {
  id: string;
  name: string;
  price: number;
  duration_minutes: number | null;
}

interface OnlinePaidBooking {
  id: string;
  puja_id: string | null;
  devotee_name: string;
  booking_date: string;
  booking_time: string;
  amount: number;
  payment_status: string;
  booking_status: string | null;
  payment_id?: string | null;
  pujas?: { name?: string | null } | null;
}

const WEEKDAYS = [
  { value: 0, label: "Sun" },
  { value: 1, label: "Mon" },
  { value: 2, label: "Tue" },
  { value: 3, label: "Wed" },
  { value: 4, label: "Thu" },
  { value: 5, label: "Fri" },
  { value: 6, label: "Sat" },
];

const QUICK_SLOT_PRESETS = [
  "05:00", "05:30", "06:00", "06:30", "07:00", "07:30",
  "08:00", "08:30", "09:00", "09:30", "10:00", "10:30",
  "11:00", "11:30", "12:00", "16:00", "16:30", "17:00",
  "17:30", "18:00", "18:30", "19:00", "19:30", "20:00",
];

function getTomorrowIso(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
}

export const AdminSlotManagement = () => {
  const { user } = useAuth();
  const { isSuperAdmin } = useUserRole();
  const [pujas, setPujas] = useState<PujaOption[]>([]);
  const [configs, setConfigs] = useState<PujaSlotConfig[]>([]);
  const [reservations, setReservations] = useState<PujaSlotReservation[]>([]);
  const [onlineBookings, setOnlineBookings] = useState<OnlinePaidBooking[]>([]);
  const [onlineDateFilter, setOnlineDateFilter] = useState<string>("");
  const [onlinePujaFilter, setOnlinePujaFilter] = useState<string>("all");
  const [loading, setLoading] = useState(true);

  // Tab 1: Offline Booking state
  const [offlinePujaId, setOfflinePujaId] = useState<string>("");
  const [offlineDate, setOfflineDate] = useState<string>(getTomorrowIso());
  const [offlineSlot, setOfflineSlot] = useState<string>("");
  const [offlineLockAllPujas, setOfflineLockAllPujas] = useState(true);
  const [offlineAvailability, setOfflineAvailability] = useState<SlotAvailabilityItem[]>([]);
  const [availabilityLoading, setAvailabilityLoading] = useState(false);
  const [devoteeName, setDevoteeName] = useState("");
  const [devoteePhone, setDevoteePhone] = useState("");
  const [devoteeGotra, setDevoteeGotra] = useState("");
  const [includeOfflinePayment, setIncludeOfflinePayment] = useState(false);
  const [amountPaid, setAmountPaid] = useState("");
  const [paymentMode, setPaymentMode] = useState("cash");
  const [offlineNotes, setOfflineNotes] = useState("");
  const [submittingOffline, setSubmittingOffline] = useState(false);

  // Tab 2: Block Slot / Date state
  const [blockPujaId, setBlockPujaId] = useState<string>("all");
  const [blockDate, setBlockDate] = useState<string>(getTomorrowIso());
  const [blockSlotTime, setBlockSlotTime] = useState<string>("full_day");
  const [blockReason, setBlockReason] = useState("");
  const [submittingBlock, setSubmittingBlock] = useState(false);

  // Tab 3: Config state
  const [configScope, setConfigScope] = useState<string>("global");
  const [configSlots, setConfigSlots] = useState<string[]>(DEFAULT_PUJA_SLOTS);
  const [customSlotInput, setCustomSlotInput] = useState("");
  const [maxBookingsPerSlot, setMaxBookingsPerSlot] = useState<number>(1);
  const [blockedWeekdays, setBlockedWeekdays] = useState<number[]>([]);
  const [savingConfig, setSavingConfig] = useState(false);
  const [configSource, setConfigSource] = useState<string>("database");

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [pujasRes, configsRes, reservationsRes, onlineRes] = await Promise.all([
        supabase.from("pujas").select("id, name, price, duration_minutes").eq("is_active", true).order("name"),
        fetchAllSlotConfigs(),
        fetchSlotReservations(),
        supabase
          .from("puja_bookings")
          .select("id, puja_id, devotee_name, booking_date, booking_time, amount, payment_status, booking_status, payment_id, pujas(name)")
          .eq("payment_status", "paid")
          .order("booking_date", { ascending: false })
          .limit(100),
      ]);

      if (pujasRes.error) throw pujasRes.error;
      const pujaList = (pujasRes.data || []) as PujaOption[];
      setPujas(pujaList);
      setConfigs(configsRes.configs);
      setConfigSource(configsRes.source);
      setReservations(reservationsRes);
      if (!onlineRes.error) {
        const strictlyOnline = ((onlineRes.data || []) as unknown as OnlinePaidBooking[]).filter(
          (b) =>
            !String(b.payment_id || "").startsWith("OFFLINE-") &&
            String(b.booking_status || "confirmed").toLowerCase() !== "cancelled"
        );
        setOnlineBookings(strictlyOnline);
      }

      if (!offlinePujaId && pujaList.length > 0) {
        setOfflinePujaId(pujaList[0].id);
      }
    } catch (err: any) {
      console.error("Failed to load slot management data:", err);
      toast.error(err?.message || "Failed to load slot settings");
    } finally {
      setLoading(false);
    }
  }, [offlinePujaId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const loadOfflineAvailability = useCallback(async () => {
    if (!offlinePujaId || !offlineDate) return;
    setAvailabilityLoading(true);
    const puja = pujas.find((p) => p.id === offlinePujaId);
    const list = await fetchPujaSlotAvailability(offlinePujaId, offlineDate, puja?.duration_minutes ?? 60);
    setOfflineAvailability(list);
    setAvailabilityLoading(false);
  }, [offlinePujaId, offlineDate, pujas]);

  useEffect(() => {
    void loadOfflineAvailability();
  }, [loadOfflineAvailability]);

  // Sync config editor when scope changes
  useEffect(() => {
    const targetId = configScope === "global" ? null : configScope;
    const match =
      configs.find((c) => c.puja_id === targetId) ||
      configs.find((c) => c.puja_id === null);

    setConfigSlots(match?.available_slots?.length ? match.available_slots : DEFAULT_PUJA_SLOTS);
    setMaxBookingsPerSlot(match?.max_bookings_per_slot ?? 1);
    setBlockedWeekdays(match?.blocked_weekdays || []);
  }, [configScope, configs]);

  const pujaNameMap = useMemo(() => {
    const map = new Map<string, string>();
    pujas.forEach((p) => map.set(p.id, cleanPujaDisplayText(p.name)));
    return map;
  }, [pujas]);

  const allBlockableSlotTimes = useMemo(() => {
    const merged = new Set<string>(QUICK_SLOT_PRESETS);
    configs.forEach((c) => (c.available_slots || []).forEach((s) => merged.add(normalizeSlotTime(s))));
    return Array.from(merged).filter((s) => /^\d{2}:\d{2}$/.test(s)).sort();
  }, [configs]);

  const filteredOnlineBookings = useMemo(() => {
    return onlineBookings.filter((b) => {
      if (onlineDateFilter && b.booking_date !== onlineDateFilter) return false;
      if (onlinePujaFilter !== "all" && b.puja_id !== onlinePujaFilter) return false;
      return true;
    });
  }, [onlineBookings, onlineDateFilter, onlinePujaFilter]);

  const handleOfflineSubmit = async () => {
    if (!offlinePujaId || !offlineDate || !offlineSlot || !devoteeName.trim()) {
      toast.error("Please select Puja, Date, Time Slot, and enter Devotee Name");
      return;
    }

    const activeSlotInfo = offlineAvailability.find((s) => s.slotTime === offlineSlot);
    const lockSeats = Math.max(1, Number(activeSlotInfo?.maxCapacity || 1));

    setSubmittingOffline(true);
    try {
      await createOfflineBookingOrBlock(
        {
          puja_id: offlineLockAllPujas ? null : offlinePujaId,
          booking_date: offlineDate,
          slot_time: offlineSlot,
          reservation_type: "offline_booking",
          slots_taken: lockSeats,
          devotee_name: devoteeName.trim(),
          devotee_phone: devoteePhone.trim() || null,
          devotee_gotra: devoteeGotra.trim() || null,
          amount_paid: includeOfflinePayment ? Math.max(0, Number(amountPaid || 0)) : 0,
          payment_mode: includeOfflinePayment ? paymentMode : null,
          notes: offlineNotes.trim() || null,
          syncToBookingsTable: includeOfflinePayment,
        },
        user?.id || null
      );

      toast.success(`Offline booking saved! Slot ${formatSlotTime12h(offlineSlot)} on ${offlineDate} is now locked.`);
      setOfflineSlot("");
      setDevoteeName("");
      setDevoteePhone("");
      setDevoteeGotra("");
      setAmountPaid("");
      setIncludeOfflinePayment(false);
      setOfflineNotes("");
      await loadAll();
      await loadOfflineAvailability();
    } catch (err: any) {
      console.error(err);
      toast.error(err?.message || "Failed to record offline booking");
    } finally {
      setSubmittingOffline(false);
    }
  };

  const handleBlockSubmit = async () => {
    if (!blockDate) {
      toast.error("Please select a date");
      return;
    }

    setSubmittingBlock(true);
    try {
      await createOfflineBookingOrBlock(
        {
          puja_id: blockPujaId === "all" ? null : blockPujaId,
          booking_date: blockDate,
          slot_time: blockSlotTime === "full_day" ? null : blockSlotTime,
          reservation_type: "blocked",
          slots_taken: 1,
          notes: blockReason.trim() || "Blocked by temple administration",
          syncToBookingsTable: false,
        },
        user?.id || null
      );

      toast.success(
        blockSlotTime === "full_day"
          ? `Closed entire date ${blockDate}`
          : `Blocked slot ${formatSlotTime12h(blockSlotTime)} on ${blockDate}`
      );
      setBlockReason("");
      await loadAll();
      await loadOfflineAvailability();
    } catch (err: any) {
      console.error(err);
      toast.error(err?.message || "Failed to block slot");
    } finally {
      setSubmittingBlock(false);
    }
  };

  const handleDeleteReservation = async (res: PujaSlotReservation) => {
    if (!isSuperAdmin) {
      toast.error("Only Super Admin can release or remove a booked/blocked slot.");
      return;
    }
    try {
      await deleteSlotReservation(res);
      toast.success("Slot released / unblocked");
      await loadAll();
      await loadOfflineAvailability();
    } catch (err: any) {
      toast.error(err?.message || "Failed to remove reservation");
    }
  };

  const handleReleaseOnlineSlot = async (booking: OnlinePaidBooking) => {
    if (!isSuperAdmin) {
      toast.error("Only Super Admin can release an online booked slot.");
      return;
    }
    try {
      await releaseOnlineBookingSlot(booking.id);
      toast.success(`Released online slot ${formatSlotTime12h(booking.booking_time)} on ${booking.booking_date}`);
      await loadAll();
      await loadOfflineAvailability();
    } catch (err: any) {
      toast.error(err?.message || "Failed to release online slot");
    }
  };

  const handleSaveConfig = async () => {
    if (configSlots.length === 0) {
      toast.error("Select at least one time slot");
      return;
    }

    setSavingConfig(true);
    try {
      await saveSlotConfig(
        {
          puja_id: configScope === "global" ? null : configScope,
          available_slots: configSlots,
          max_bookings_per_slot: Math.max(1, Number(maxBookingsPerSlot || 1)),
          blocked_weekdays: blockedWeekdays,
          is_active: true,
        },
        user?.id || null
      );
      toast.success("Slot configuration saved");
      await loadAll();
      await loadOfflineAvailability();
    } catch (err: any) {
      toast.error(err?.message || "Failed to save slot configuration");
    } finally {
      setSavingConfig(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold font-heading flex items-center gap-2">
            <CalendarClock className="h-7 w-7 text-primary" />
            Puja Date &amp; Slot Management
          </h1>
          <p className="text-muted-foreground mt-1">
            Manage Aadhaar-style live Puja slots, record offline temple desk bookings (Rudrabhishek, Laghu Rudra, Shiv Chalisa, Maha Mrityunjaya, etc.), and block unavailable dates/timings.
          </p>
        </div>
        <Button variant="outline" onClick={() => void loadAll()}>
          <RefreshCw className="h-4 w-4 mr-2" />
          Refresh
        </Button>
      </div>

      <Tabs defaultValue="offline" className="space-y-6">
        <TabsList className="grid w-full max-w-3xl grid-cols-2 sm:grid-cols-4 h-auto">
          <TabsTrigger value="offline" className="gap-1.5">
            <UserCheck className="h-4 w-4" />
            Offline Booking
          </TabsTrigger>
          <TabsTrigger value="online" className="gap-1.5">
            <CreditCard className="h-4 w-4" />
            Online Paid ({onlineBookings.length})
          </TabsTrigger>
          <TabsTrigger value="blocks" className="gap-1.5">
            <CalendarX className="h-4 w-4" />
            Block Slots / Dates
          </TabsTrigger>
          <TabsTrigger value="config" className="gap-1.5">
            <Settings2 className="h-4 w-4" />
            Slot Timings &amp; Capacity
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: RECORD OFFLINE BOOKING */}
        <TabsContent value="offline" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="font-heading">Record Offline Temple Desk Booking</CardTitle>
              <CardDescription>
                Lock a slot immediately for an offline devotee so online users cannot double-book that timing.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label>Select Puja *</Label>
                  <Select
                    value={offlinePujaId}
                    onValueChange={(v) => {
                      setOfflinePujaId(v);
                      setOfflineSlot("");
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Choose Puja" />
                    </SelectTrigger>
                    <SelectContent>
                      {pujas.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {cleanPujaDisplayText(p.name)} (₹{Number(p.price || 0).toLocaleString("en-IN")})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Booking Date *</Label>
                  <Input
                    type="date"
                    value={offlineDate}
                    onChange={(e) => {
                      setOfflineDate(e.target.value);
                      setOfflineSlot("");
                    }}
                  />
                </div>
              </div>

              {/* Aadhaar-Style Live Slot Picker */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label className="flex items-center gap-1.5">
                    <Clock className="h-4 w-4 text-primary" />
                    Select Available Time Slot *
                  </Label>
                  <div className="flex flex-wrap gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Available
                    </span>
                    <span className="inline-flex items-center gap-1 text-muted-foreground">
                      <span className="h-2.5 w-2.5 rounded-full bg-zinc-400" /> Booked / Offline
                    </span>
                    <span className="inline-flex items-center gap-1 text-destructive">
                      <span className="h-2.5 w-2.5 rounded-full bg-destructive" /> Blocked
                    </span>
                  </div>
                </div>

                {availabilityLoading ? (
                  <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" /> Loading live slots...
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2">
                    {offlineAvailability.map((slot) => {
                      const isAvailable = slot.status === "available";
                      const isSelected = offlineSlot === slot.slotTime;
                      return (
                        <button
                          key={slot.slotTime}
                          type="button"
                          disabled={!isAvailable}
                          onClick={() => setOfflineSlot(slot.slotTime)}
                          className={`rounded-xl border p-2.5 text-left transition ${
                            isSelected
                              ? "border-primary bg-primary text-primary-foreground shadow-sm"
                              : isAvailable
                              ? "border-emerald-500/40 bg-emerald-500/5 hover:border-emerald-600 text-foreground"
                              : slot.status === "blocked"
                              ? "border-destructive/30 bg-destructive/5 text-muted-foreground opacity-60 cursor-not-allowed"
                              : "border-border bg-muted text-muted-foreground opacity-65 cursor-not-allowed"
                          }`}
                        >
                          <p className="text-xs font-bold">{slot.label}</p>
                          <p className="text-[10px] mt-0.5 truncate">
                            {isSelected
                              ? "Selected"
                              : isAvailable
                              ? `${slot.availableSeats} slot${slot.availableSeats > 1 ? "s" : ""} open`
                              : slot.status === "offline_booked"
                              ? "Offline Booked"
                              : slot.status === "blocked"
                              ? "Blocked"
                              : "Booked"}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Offline Devotee Details */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <Label>Devotee Name *</Label>
                  <Input
                    value={devoteeName}
                    onChange={(e) => setDevoteeName(e.target.value)}
                    placeholder="e.g. Ramesh Sharma"
                  />
                </div>
                <div>
                  <Label>Phone Number</Label>
                  <Input
                    value={devoteePhone}
                    onChange={(e) => setDevoteePhone(e.target.value)}
                    placeholder="+91 98XXXXXXXX"
                  />
                </div>
                <div>
                  <Label>Gotra (Optional)</Label>
                  <Input
                    value={devoteeGotra}
                    onChange={(e) => setDevoteeGotra(e.target.value)}
                    placeholder="e.g. Bharadwaj"
                  />
                </div>
              </div>

              <div className="space-y-4 rounded-xl border border-border/70 bg-muted/30 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <Label htmlFor="include-offline-amt" className="text-sm font-semibold cursor-pointer">
                      Add Offline Amount to Website Records (Optional)
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      Off by default — locks the selected slot without adding cash/offline revenue into website totals. Turn ON only if you want to record an amount.
                    </p>
                  </div>
                  <Switch
                    id="include-offline-amt"
                    checked={includeOfflinePayment}
                    onCheckedChange={(checked) => {
                      setIncludeOfflinePayment(checked);
                      if (!checked) setAmountPaid("");
                    }}
                  />
                </div>

                {includeOfflinePayment && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                    <div>
                      <Label htmlFor="offline-amt-input">Amount Received (₹ Optional)</Label>
                      <Input
                        id="offline-amt-input"
                        type="number"
                        min={0}
                        placeholder="Enter ₹ amount (optional)"
                        value={amountPaid}
                        onChange={(e) => setAmountPaid(e.target.value)}
                      />
                    </div>
                    <div>
                      <Label>Payment Mode</Label>
                      <Select value={paymentMode} onValueChange={setPaymentMode}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="cash">Cash (Temple Desk)</SelectItem>
                          <SelectItem value="upi">Temple Counter UPI</SelectItem>
                          <SelectItem value="bank">Bank Transfer</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-3">
                  <div>
                    <Label htmlFor="lock-all-pujas" className="text-sm font-medium cursor-pointer">
                      Lock Slot Across All Pujas (Sanctum Exclusivity)
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      When ON, no other Puja can book this exact slot time either. Only Super Admin can remove a booked slot.
                    </p>
                  </div>
                  <Switch
                    id="lock-all-pujas"
                    checked={offlineLockAllPujas}
                    onCheckedChange={setOfflineLockAllPujas}
                  />
                </div>

                <div>
                  <Label>Notes (Optional)</Label>
                  <Input
                    value={offlineNotes}
                    onChange={(e) => setOfflineNotes(e.target.value)}
                    placeholder="Receipt # / Priest name"
                  />
                </div>
              </div>

              <Button
                onClick={() => void handleOfflineSubmit()}
                disabled={submittingOffline || !offlineSlot || !devoteeName.trim()}
                className="bg-gradient-saffron text-primary-foreground"
              >
                {submittingOffline ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <CheckCircle2 className="h-4 w-4 mr-2" />}
                Confirm Offline Booking &amp; Lock Slot
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 2: ONLINE PAID BOOKINGS (PAYMENT RECEIVED) */}
        <TabsContent value="online" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="font-heading">Online Paid Puja Slots (Payment Received)</CardTitle>
              <CardDescription>
                Live view of all confirmed online Razorpay bookings. These date &amp; time slots automatically lock capacity for devotees and prevent double-booking.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <Label>Filter by Date</Label>
                  <Input
                    type="date"
                    value={onlineDateFilter}
                    onChange={(e) => setOnlineDateFilter(e.target.value)}
                  />
                </div>
                <div>
                  <Label>Filter by Puja</Label>
                  <Select value={onlinePujaFilter} onValueChange={setOnlinePujaFilter}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Pujas</SelectItem>
                      {pujas.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {cleanPujaDisplayText(p.name)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-end">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setOnlineDateFilter("");
                      setOnlinePujaFilter("all");
                    }}
                  >
                    Clear Filters
                  </Button>
                </div>
              </div>

              {filteredOnlineBookings.length === 0 ? (
                <p className="text-sm text-muted-foreground py-8 text-center">
                  No matching online paid bookings found.
                </p>
              ) : (
                <div className="rounded-xl border border-border overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Slot</TableHead>
                        <TableHead>Puja</TableHead>
                        <TableHead>Devotee</TableHead>
                        <TableHead>Amount Paid</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredOnlineBookings.map((b) => (
                        <TableRow key={b.id}>
                          <TableCell className="font-medium whitespace-nowrap">{b.booking_date}</TableCell>
                          <TableCell className="whitespace-nowrap">
                            {formatSlotTime12h(b.booking_time)}
                          </TableCell>
                          <TableCell>
                            {b.pujas?.name
                              ? cleanPujaDisplayText(b.pujas.name)
                              : b.puja_id
                                ? pujaNameMap.get(b.puja_id) || "Puja"
                                : "Puja"}
                          </TableCell>
                          <TableCell className="font-medium">{b.devotee_name}</TableCell>
                          <TableCell className="whitespace-nowrap">₹{Number(b.amount || 0).toLocaleString("en-IN")}</TableCell>
                          <TableCell>
                            <Badge className="bg-emerald-600/15 text-emerald-700 border-emerald-500/30">
                              Payment Received{b.booking_status ? ` · ${b.booking_status}` : ""}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            {isSuperAdmin ? (
                              <Button
                                size="sm"
                                variant="ghost"
                                className="text-destructive"
                                onClick={() => void handleReleaseOnlineSlot(b)}
                                title="Super Admin: Release / Cancel online slot lock"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            ) : (
                              <Badge variant="outline" className="gap-1 text-[11px]">
                                <Lock className="h-3 w-3" /> Super Admin Only
                              </Badge>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 3: BLOCK SLOTS / CLOSE DATES */}
        <TabsContent value="blocks" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="font-heading">Block a Slot or Close Entire Date</CardTitle>
              <CardDescription>
                Prevent online bookings for specific dates (festivals, Grahan, maintenance) or specific time slots.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <Label>Applies To</Label>
                  <Select value={blockPujaId} onValueChange={setBlockPujaId}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Pujas (Temple-wide)</SelectItem>
                      {pujas.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {cleanPujaDisplayText(p.name)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Date *</Label>
                  <Input type="date" value={blockDate} onChange={(e) => setBlockDate(e.target.value)} />
                </div>
                <div>
                  <Label>Slot to Block</Label>
                  <Select value={blockSlotTime} onValueChange={setBlockSlotTime}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="full_day">Entire Day (All Slots Closed)</SelectItem>
                      {allBlockableSlotTimes.map((s) => (
                        <SelectItem key={s} value={s}>
                          {formatSlotTime12h(s)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <Label>Reason / Note shown to Devotees</Label>
                <Textarea
                  rows={2}
                  value={blockReason}
                  onChange={(e) => setBlockReason(e.target.value)}
                  placeholder="e.g. Temple Special Rudrabhishek / Shravan Festival Closure"
                />
              </div>

              <Button variant="destructive" onClick={() => void handleBlockSubmit()} disabled={submittingBlock}>
                {submittingBlock ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Lock className="h-4 w-4 mr-2" />}
                Block Selected {blockSlotTime === "full_day" ? "Date" : "Slot"}
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="font-heading text-lg">Active Offline Reservations &amp; Slot Blocks</CardTitle>
            </CardHeader>
            <CardContent>
              {reservations.length === 0 ? (
                <p className="text-sm text-muted-foreground py-6 text-center">
                  No offline reservations or blocked dates recorded yet.
                </p>
              ) : (
                <div className="rounded-xl border border-border overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Slot</TableHead>
                        <TableHead>Puja</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Details</TableHead>
                        <TableHead className="text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {reservations.map((r) => (
                        <TableRow key={r.id}>
                          <TableCell className="font-medium whitespace-nowrap">{r.booking_date}</TableCell>
                          <TableCell className="whitespace-nowrap">
                            {r.slot_time ? formatSlotTime12h(r.slot_time) : "Full Day"}
                          </TableCell>
                          <TableCell>{r.puja_id ? pujaNameMap.get(r.puja_id) || "Specific Puja" : "All Pujas"}</TableCell>
                          <TableCell>
                            <Badge variant={r.reservation_type === "blocked" ? "destructive" : "secondary"}>
                              {r.reservation_type === "blocked" ? "Blocked" : "Offline Booked"}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground max-w-[240px] truncate">
                            {r.devotee_name ? `${r.devotee_name}${r.devotee_phone ? ` (${r.devotee_phone})` : ""} · ` : ""}
                            {r.notes || "—"}
                          </TableCell>
                          <TableCell className="text-right">
                            {isSuperAdmin ? (
                              <Button
                                size="sm"
                                variant="ghost"
                                className="text-destructive"
                                onClick={() => void handleDeleteReservation(r)}
                                title="Super Admin: Release / Unblock slot"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            ) : (
                              <Badge variant="outline" className="gap-1 text-[11px]">
                                <Lock className="h-3 w-3" /> Super Admin Only
                              </Badge>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 3: CONFIGURE SLOT TIMINGS & CAPACITY */}
        <TabsContent value="config">
          <Card>
            <CardHeader>
              <CardTitle className="font-heading">Configure Available Time Slots &amp; Capacity</CardTitle>
              <CardDescription>
                Customize default temple timings or set dedicated slots &amp; capacity for specific rituals like Laghu Rudra, Rudrabhishek, or Maha Mrityunjaya.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label>Configuration Scope</Label>
                  <Select value={configScope} onValueChange={setConfigScope}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="global">Global Temple Default (All Pujas)</SelectItem>
                      {pujas.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {cleanPujaDisplayText(p.name)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Max Bookings Allowed Per Slot</Label>
                  <Input
                    type="number"
                    min={1}
                    max={50}
                    value={maxBookingsPerSlot}
                    onChange={(e) => setMaxBookingsPerSlot(Math.max(1, Number(e.target.value) || 1))}
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    Set to <strong>1</strong> for exclusive 1-devotee/family rituals (like Laghu Rudra or Rudrabhishek).
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label>Active Time Slots ({configSlots.length} selected)</Label>
                  <div className="flex items-center gap-2 text-xs">
                    <Badge variant="outline" className="font-normal">
                      Synced: {configSource === "puja_slot_configs" ? "Supabase Slots Table" : "Supabase Live Config"}
                    </Badge>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-xs"
                      onClick={() => setConfigSlots(DEFAULT_PUJA_SLOTS)}
                    >
                      Reset Presets
                    </Button>
                  </div>
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {Array.from(
                    new Set([...QUICK_SLOT_PRESETS, ...configSlots.map(normalizeSlotTime)])
                  )
                    .filter((s) => /^\d{2}:\d{2}$/.test(s))
                    .sort()
                    .map((slot) => {
                      const active = configSlots.includes(slot);
                      const isCustom = !QUICK_SLOT_PRESETS.includes(slot);
                      return (
                        <button
                          key={slot}
                          type="button"
                          onClick={() =>
                            setConfigSlots((curr) =>
                              curr.includes(slot) ? curr.filter((x) => x !== slot) : [...curr, slot].sort()
                            )
                          }
                          className={`rounded-lg border px-2.5 py-2 text-xs font-medium transition ${
                            active
                              ? "bg-primary text-primary-foreground border-primary"
                              : "bg-background text-muted-foreground border-border hover:border-primary/40"
                          }`}
                        >
                          {formatSlotTime12h(slot)}
                          {isCustom ? " ★" : ""}
                        </button>
                      );
                    })}
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-2">
                  <Input
                    type="time"
                    value={customSlotInput}
                    onChange={(e) => setCustomSlotInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        const norm = normalizeSlotTime(customSlotInput);
                        if (!/^\d{2}:\d{2}$/.test(norm)) {
                          toast.error("Please select a valid custom time first");
                          return;
                        }
                        if (!configSlots.includes(norm)) {
                          setConfigSlots((curr) => [...curr, norm].sort());
                          toast.success(`Added ${formatSlotTime12h(norm)} — click Save Slot Configuration below`);
                        } else {
                          toast.info(`${formatSlotTime12h(norm)} is already active`);
                        }
                        setCustomSlotInput("");
                      }
                    }}
                    className="w-40"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      const norm = normalizeSlotTime(customSlotInput);
                      if (!/^\d{2}:\d{2}$/.test(norm)) {
                        toast.error("Please pick a time first using the time box");
                        return;
                      }
                      if (!configSlots.includes(norm)) {
                        setConfigSlots((curr) => [...curr, norm].sort());
                        toast.success(`Added ${formatSlotTime12h(norm)} — click Save Slot Configuration below`);
                      } else {
                        toast.info(`${formatSlotTime12h(norm)} is already selected`);
                      }
                      setCustomSlotInput("");
                    }}
                  >
                    <Plus className="h-4 w-4 mr-1" /> Add Custom Slot
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Weekly Closed Days (Optional)</Label>
                <div className="flex flex-wrap gap-2">
                  {WEEKDAYS.map((day) => {
                    const closed = blockedWeekdays.includes(day.value);
                    return (
                      <button
                        key={day.value}
                        type="button"
                        onClick={() =>
                          setBlockedWeekdays((curr) =>
                            curr.includes(day.value) ? curr.filter((d) => d !== day.value) : [...curr, day.value]
                          )
                        }
                        className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                          closed
                            ? "bg-destructive text-destructive-foreground border-destructive"
                            : "bg-background text-muted-foreground border-border"
                        }`}
                      >
                        {day.label} {closed ? "(Closed)" : ""}
                      </button>
                    );
                  })}
                </div>
              </div>

              <Button onClick={() => void handleSaveConfig()} disabled={savingConfig} className="bg-gradient-saffron text-primary-foreground">
                {savingConfig && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Save Slot Configuration
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default AdminSlotManagement;
