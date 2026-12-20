import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  QrCode,
  Calendar,
  Clock,
  Printer,
  Sparkles,
  CheckCircle2,
  Loader2,
  BookOpen,
  AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  createFestivalDarshanPass,
  fetchUserDarshanPasses,
  isDarshanPassExpired,
  type FestivalDarshanPass,
} from "@/lib/sevaPlatform";

interface EligibleBooking {
  id: string;
  devotee_name: string;
  booking_date: string;
  booking_time: string;
  payment_status: string;
  pujas: { name: string } | null;
}

interface FestivalDarshanPassCardProps {
  userId: string;
  defaultName?: string | null;
  defaultPhone?: string | null;
  onBookPujaClick?: () => void;
}

const formatSlot12h = (t: string) => {
  if (!t || !t.includes(":")) return t || "";
  const [h, m] = t.split(":");
  const hr = parseInt(h, 10);
  if (Number.isNaN(hr)) return t;
  return `${hr % 12 || 12}:${m} ${hr >= 12 ? "PM" : "AM"}`;
};

export const FestivalDarshanPassCard = ({
  userId,
  defaultName,
  defaultPhone,
  onBookPujaClick,
}: FestivalDarshanPassCardProps) => {
  const [passes, setPasses] = useState<FestivalDarshanPass[]>([]);
  const [eligibleBookings, setEligibleBookings] = useState<EligibleBooking[]>([]);
  const [selectedBookingId, setSelectedBookingId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  const [phone, setPhone] = useState(defaultPhone || "");
  const [devoteeCount, setDevoteeCount] = useState("2");

  useEffect(() => {
    if (defaultPhone) setPhone((prev) => prev || defaultPhone);
  }, [defaultPhone]);

  useEffect(() => {
    let active = true;
    const loadAll = async () => {
      setLoading(true);
      const istNow = new Date(
        Date.now() + new Date().getTimezoneOffset() * 60000 + 5.5 * 3600000
      );
      const todayStr = istNow.toISOString().split("T")[0];

      const [passList, bookingsRes] = await Promise.all([
        fetchUserDarshanPasses(userId),
        supabase
          .from("puja_bookings")
          .select("id, devotee_name, booking_date, booking_time, payment_status, pujas(name)")
          .eq("user_id", userId)
          .in("payment_status", ["paid", "completed"])
          .gte("booking_date", todayStr)
          .order("booking_date", { ascending: true }),
      ]);

      if (!active) return;
      setPasses(passList);
      const bookings = (bookingsRes.data as unknown as EligibleBooking[]) || [];
      setEligibleBookings(bookings);
      if (bookings.length > 0) {
        setSelectedBookingId(bookings[0].id);
      }
      setLoading(false);
    };

    void loadAll();
    return () => {
      active = false;
    };
  }, [userId]);

  const selectedBooking = useMemo(
    () => eligibleBookings.find((b) => b.id === selectedBookingId) || null,
    [eligibleBookings, selectedBookingId]
  );

  const alreadyHasPassForSelected = useMemo(
    () =>
      Boolean(
        selectedBooking &&
          passes.some(
            (p) =>
              (p.booking_id === selectedBooking.id ||
                p.visit_date === selectedBooking.booking_date) &&
              !isDarshanPassExpired(p.visit_date)
          )
      ),
    [selectedBooking, passes]
  );

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBooking) {
      toast.error("Please select a confirmed upcoming Puja Booking first.");
      return;
    }
    if (alreadyHasPassForSelected) {
      toast.info("An active QR Darshan Pass already exists for this Puja Date.");
      return;
    }

    setCreating(true);
    try {
      const created = await createFestivalDarshanPass({
        userId,
        bookingId: selectedBooking.id,
        devoteeName: selectedBooking.devotee_name || defaultName || "Devotee",
        phone: phone.trim() || null,
        festivalName: selectedBooking.pujas?.name || "Puja Darshan Pass",
        visitDate: selectedBooking.booking_date,
        timeSlot: formatSlot12h(selectedBooking.booking_time),
        devoteeCount: parseInt(devoteeCount, 10) || 1,
      });
      setPasses((prev) => [created, ...prev]);
      toast.success(
        `QR Darshan Pass issued strictly for ${selectedBooking.booking_date}! It expires automatically after Puja day.`
      );
    } catch (err: any) {
      toast.error(err?.message || "Could not generate Darshan Pass.");
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card className="rounded-2xl border border-gold/30 shadow-sm">
        <CardHeader className="pb-4 bg-gradient-to-r from-amber-500/10 via-transparent to-transparent border-b border-border/60">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="font-heading text-lg sm:text-xl flex items-center gap-2">
                <QrCode className="h-5 w-5 text-primary" />
                Puja-Linked QR Darshan Pass
              </CardTitle>
              <CardDescription>
                QR Darshan Pass can only be generated when you have a confirmed Puja booking and stays valid strictly for that Puja date (expiring automatically afterwards).
              </CardDescription>
            </div>
            <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30">
              Puja Date Only
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="p-4 sm:p-6">
          {loading ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground py-4">
              <Loader2 className="h-4 w-4 animate-spin" /> Checking confirmed Puja bookings...
            </div>
          ) : eligibleBookings.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-amber-500/40 bg-amber-500/5 p-6 text-center space-y-3">
              <AlertTriangle className="h-8 w-8 text-amber-500 mx-auto" />
              <div className="space-y-1">
                <h4 className="font-heading font-semibold text-base text-foreground">
                  Active Puja Booking Required
                </h4>
                <p className="text-xs sm:text-sm text-muted-foreground max-w-md mx-auto">
                  You can generate a QR Darshan Pass only after booking a confirmed Puja. The pass remains valid solely on your booked Puja date.
                </p>
              </div>
              {onBookPujaClick ? (
                <Button
                  type="button"
                  onClick={onBookPujaClick}
                  className="min-h-[44px] bg-gradient-saffron text-primary-foreground"
                >
                  <BookOpen className="h-4 w-4 mr-2" /> Book a Puja Now
                </Button>
              ) : (
                <Link to="/dashboard/pujas">
                  <Button className="min-h-[44px] bg-gradient-saffron text-primary-foreground">
                    <BookOpen className="h-4 w-4 mr-2" /> Book a Puja Now
                  </Button>
                </Link>
              )}
            </div>
          ) : (
            <form onSubmit={handleGenerate} className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5 md:col-span-2">
                <Label>Select Your Confirmed Puja Booking *</Label>
                <Select value={selectedBookingId} onValueChange={setSelectedBookingId}>
                  <SelectTrigger className="min-h-[44px]">
                    <SelectValue placeholder="Choose booked Puja" />
                  </SelectTrigger>
                  <SelectContent>
                    {eligibleBookings.map((b) => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.pujas?.name || "Puja"} — {b.booking_date} ({formatSlot12h(b.booking_time)})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {selectedBooking && (
                <div className="md:col-span-2 rounded-xl border border-border bg-muted/35 p-3.5 text-xs sm:text-sm flex flex-wrap gap-x-6 gap-y-2">
                  <span>
                    <strong className="text-muted-foreground">Devotee:</strong>{" "}
                    {selectedBooking.devotee_name}
                  </span>
                  <span>
                    <strong className="text-muted-foreground">Valid Date (Only):</strong>{" "}
                    {selectedBooking.booking_date}
                  </span>
                  <span>
                    <strong className="text-muted-foreground">Time Slot:</strong>{" "}
                    {formatSlot12h(selectedBooking.booking_time)}
                  </span>
                </div>
              )}

              <div className="space-y-1.5">
                <Label>Accompanying Devotees</Label>
                <Select value={devoteeCount} onValueChange={setDevoteeCount}>
                  <SelectTrigger className="min-h-[44px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[1, 2, 3, 4, 5, 6].map((cnt) => (
                      <SelectItem key={cnt} value={String(cnt)}>
                        {cnt} {cnt === 1 ? "Devotee" : "Devotees"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Contact Number (Optional)</Label>
                <Input
                  placeholder="e.g. +91 98XXXXXXXX"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="min-h-[44px]"
                />
              </div>

              <div className="md:col-span-2 pt-1">
                <Button
                  type="submit"
                  disabled={creating || alreadyHasPassForSelected}
                  className="w-full sm:w-auto min-h-[46px] px-6 bg-gradient-saffron text-primary-foreground font-semibold"
                >
                  {creating ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" /> Issuing Pass...
                    </>
                  ) : alreadyHasPassForSelected ? (
                    <>
                      <CheckCircle2 className="h-4 w-4 mr-2" /> Pass Already Generated for This Date
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4 mr-2" /> Generate QR Darshan Pass for Puja Day
                    </>
                  )}
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      {/* Issued QR Passes */}
      <div className="space-y-3">
        <h3 className="font-heading font-semibold text-base text-foreground">
          My Puja Darshan QR Passes ({passes.length})
        </h3>

        {passes.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground bg-muted/20">
            No Darshan QR Passes generated yet. Book a Puja to unlock your Puja-day QR Pass.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {passes.map((pass) => {
              const expired = isDarshanPassExpired(pass.visit_date);
              const qrData = JSON.stringify({
                passCode: pass.pass_code,
                bookingId: pass.booking_id,
                devotee: pass.devotee_name,
                puja: pass.festival_name,
                validDateOnly: pass.visit_date,
                slot: pass.time_slot,
                expired,
              });
              return (
                <Card
                  key={pass.id}
                  className={`rounded-2xl border-2 overflow-hidden shadow-sm ${
                    expired
                      ? "border-border/60 bg-muted/40 opacity-75"
                      : "border-amber-500/35 bg-card"
                  }`}
                >
                  <CardContent className="p-4 sm:p-5 flex items-center justify-between gap-4">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge className="font-mono text-xs bg-primary/15 text-primary border-primary/30">
                          {pass.pass_code}
                        </Badge>
                        {expired ? (
                          <Badge variant="destructive" className="text-[10px]">
                            Expired (After {pass.visit_date})
                          </Badge>
                        ) : pass.status === "checked_in" ? (
                          <Badge className="bg-emerald-500/15 text-emerald-700 border-emerald-500/30 text-[10px]">
                            Checked In
                          </Badge>
                        ) : (
                          <Badge className="bg-amber-500/15 text-amber-700 border-amber-500/30 text-[10px]">
                            Valid Only on {pass.visit_date}
                          </Badge>
                        )}
                      </div>
                      <p className="font-heading font-bold text-sm sm:text-base text-foreground truncate">
                        {pass.festival_name}
                      </p>
                      <p className="text-xs font-medium text-foreground">
                        Devotee: {pass.devotee_name} ({pass.devotee_count})
                      </p>
                      <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3 text-primary" /> {pass.visit_date}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3 text-primary" /> {pass.time_slot}
                        </span>
                      </div>
                      {!expired && (
                        <div className="pt-1">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => window.print()}
                            className="h-9 text-xs"
                          >
                            <Printer className="h-3.5 w-3.5 mr-1.5" /> Print / Save Pass
                          </Button>
                        </div>
                      )}
                    </div>

                    <div className={`bg-white p-2 rounded-xl border border-border shrink-0 shadow-xs ${expired ? "grayscale opacity-60" : ""}`}>
                      <QRCodeSVG value={qrData} size={86} level="M" />
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default FestivalDarshanPassCard;
