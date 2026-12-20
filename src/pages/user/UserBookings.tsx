import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { RescheduleBookingDialog } from "@/components/RescheduleBookingDialog";
import { CancelBookingDialog } from "@/components/CancelBookingDialog";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useBookingEmail } from "@/hooks/useBookingEmail";
import { openRazorpayCheckout } from "@/lib/razorpay";
import { toast } from "sonner";
import { generateReceipt, type ReceiptData } from "@/lib/generateReceipt";
import DigitalSevaReceiptModal from "@/components/DigitalSevaReceiptModal";
import CompletionMediaPreview from "@/components/CompletionMediaPreview";
import {
  Calendar, Clock, ArrowRight, Loader2, Mail, CalendarClock, X, Download, MessageSquarePlus, CheckCircle2, QrCode
} from "lucide-react";
import { fetchCompletionForBooking, getCompletionWorkflowSummary, getVisibleCompletionMedia } from "@/lib/pujaCompletion";
import { DevoteeExperienceDialog } from "@/components/DevoteeExperienceDialog";
import { fetchUserTestimonials } from "@/lib/devoteeTestimonials";

interface PujaBooking {
  id: string;
  puja_id: string;
  devotee_name: string;
  devotee_gotra: string | null;
  booking_date: string;
  booking_time: string;
  amount: number;
  payment_status: string;
  booking_status?: string | null;
  assigned_priest_id?: string | null;
  special_instructions: string | null;
  created_at: string;
  pujas: { id: string; name: string; category: string };
}

const UserBookings = () => {
  const { user } = useAuth();
  const [bookings, setBookings] = useState<PujaBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [sendingReminder, setSendingReminder] = useState<string | null>(null);
  const [completionMap, setCompletionMap] = useState<Record<string, { record: any; media: any[] }>>({});
  const [rescheduleBooking, setRescheduleBooking] = useState<PujaBooking | null>(null);
  const [cancelBooking, setCancelBooking] = useState<PujaBooking | null>(null);
  const [reviewBooking, setReviewBooking] = useState<PujaBooking | null>(null);
  const [reviewedBookingIds, setReviewedBookingIds] = useState<Set<string>>(new Set());
  const [receiptPreview, setReceiptPreview] = useState<ReceiptData | null>(null);
  const { sendReminderEmail } = useBookingEmail();

  const fetchBookings = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const { data } = await supabase
      .from("puja_bookings")
      .select("id, puja_id, devotee_name, devotee_gotra, booking_date, booking_time, amount, payment_status, booking_status, assigned_priest_id, special_instructions, created_at, pujas (id, name, category)")
      .eq("user_id", user.id)
      .order("booking_date", { ascending: false });
    const bookingsData = (data as unknown as PujaBooking[]) || [];
    setBookings(bookingsData);

    const completionEntries = await Promise.all(
      bookingsData.map(async (booking) => {
        try {
          const { record, media } = await fetchCompletionForBooking(booking.id);
          return [booking.id, { record, media }] as const;
        } catch {
          return [booking.id, { record: null, media: [] }] as const;
        }
      })
    );

    setCompletionMap(Object.fromEntries(completionEntries));
    const userReviews = await fetchUserTestimonials(user.id).catch(() => []);
    setReviewedBookingIds(new Set(userReviews.map((r) => r.booking_id).filter(Boolean) as string[]));
    setLoading(false);
  }, [user]);

  useEffect(() => { fetchBookings(); }, [fetchBookings, user]);

  const formatDate = (d: string) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  const formatTime = (t: string) => { const [h, m] = t.split(':'); const hr = parseInt(h); return `${hr % 12 || 12}:${m} ${hr >= 12 ? 'PM' : 'AM'}`; };

  const getBookingStatus = (booking: PujaBooking) => {
    const bookingDate = new Date(booking.booking_date);
    const today = new Date(); today.setHours(0, 0, 0, 0);
    if (booking.payment_status === "cancelled") return { label: "Cancelled", color: "bg-gray-100 text-gray-700", isUpcoming: false, canModify: false };
    if (booking.payment_status !== "completed" && booking.payment_status !== "paid") return { label: "Payment Pending", color: "bg-yellow-100 text-yellow-700", isUpcoming: false, canModify: false };
    if (bookingDate < today) return { label: "Completed", color: "bg-green-100 text-green-700", isUpcoming: false, canModify: false };
    if (bookingDate.getTime() === today.getTime()) return { label: "Today", color: "bg-blue-100 text-blue-700", isUpcoming: true, canModify: false };
    return { label: "Upcoming", color: "bg-purple-100 text-purple-700", isUpcoming: true, canModify: true };
  };

  const getPaymentStatusConfig = (status: string) => {
    switch (status) {
      case "completed": case "paid": return { color: "bg-green-100 text-green-700", label: "Paid" };
      case "pending": return { color: "bg-yellow-100 text-yellow-700", label: "Pending" };
      case "failed": return { color: "bg-red-100 text-red-700", label: "Failed" };
      case "cancelled": return { color: "bg-gray-100 text-gray-700", label: "Cancelled" };
      default: return { color: "bg-muted text-muted-foreground", label: status };
    }
  };

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;

  if (bookings.length === 0) {
    return (
      <Card className="rounded-3xl border border-border/70 text-center py-14 shadow-sm">
        <CardContent>
          <div className="w-14 h-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto mb-4">
            <Calendar className="h-7 w-7" />
          </div>
          <h3 className="font-heading text-xl font-semibold mb-2">No Bookings Yet</h3>
          <p className="text-muted-foreground max-w-md mx-auto mb-5">Book a sacred puja to reserve your sankalp and receive divine blessings.</p>
          <Link to="/dashboard/pujas">
            <Button className="bg-gradient-saffron hover:opacity-90 text-primary-foreground">
              Browse Pujas <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-border/70 bg-card/80 p-5 shadow-xs">
        <div>
          <h2 className="font-heading text-2xl font-bold text-foreground">My Puja Bookings</h2>
          <p className="text-sm text-muted-foreground">
            Download receipts, view completion updates, reschedule upcoming slots, or share your experience.
          </p>
        </div>
        <Link to="/dashboard/pujas">
          <Button className="bg-gradient-saffron hover:opacity-90 text-primary-foreground">
            Book New Puja <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </Link>
      </div>
      {bookings.map((booking) => {
        const status = getBookingStatus(booking);
        const paymentStatus = getPaymentStatusConfig(booking.payment_status);
        const completionData = completionMap[booking.id];
        const completionSummary = getCompletionWorkflowSummary(completionData?.record ?? null, completionData?.media ?? []);
        const visibleMedia = getVisibleCompletionMedia(completionData?.media ?? []);
        return (
          <Card key={booking.id} className="rounded-2xl border border-border/70 hover:border-primary/30 hover:shadow-md transition-all">
            <CardContent className="p-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-full bg-saffron/20 flex items-center justify-center flex-shrink-0">
                    <Calendar className="h-5 w-5 text-saffron" />
                  </div>
                  <div className="space-y-1">
                    <h4 className="font-heading font-semibold text-lg">{booking.pujas.name}</h4>
                    <p className="text-sm text-muted-foreground">
                      For: <span className="text-foreground">{booking.devotee_name}</span>
                      {booking.devotee_gotra && <span className="ml-2">• Gotra: {booking.devotee_gotra}</span>}
                    </p>
                    <div className="flex items-center gap-4 text-sm text-muted-foreground">
                      <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" />{formatDate(booking.booking_date)}</span>
                      <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{formatTime(booking.booking_time)}</span>
                    </div>

                    {/* Visual 3-Step Sankalp Progress Tracker */}
                    {booking.payment_status !== "cancelled" && (
                      <div className="mt-3 rounded-xl border border-border/60 bg-muted/25 p-3 space-y-2 max-w-xl">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                          Live Sankalp Progress
                        </p>
                        <div className="grid grid-cols-3 gap-2 text-[11px]">
                          {(() => {
                            const isPaid = booking.payment_status === "paid" || booking.payment_status === "completed";
                            const isPriestAssigned = Boolean(booking.assigned_priest_id) || booking.booking_status === "in_progress" || booking.booking_status === "completed";
                            const isRitualDone = booking.booking_status === "completed" || status.label === "Completed" || completionSummary.badgeLabel?.toLowerCase().includes("completed");
                            const steps = [
                              { label: "Booking Confirmed", done: isPaid },
                              { label: "Assigned to Pandit Ji", done: isPriestAssigned },
                              { label: "Sankalp & Ritual Completed", done: isRitualDone },
                            ];
                            return steps.map((st, idx) => (
                              <div
                                key={st.label}
                                className={`rounded-lg px-2 py-1.5 border flex items-center gap-1.5 ${
                                  st.done
                                    ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300 font-semibold"
                                    : "bg-background/70 border-border text-muted-foreground"
                                }`}
                              >
                                {st.done ? (
                                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                                ) : (
                                  <span className="w-3.5 h-3.5 rounded-full border border-muted-foreground/40 text-[9px] flex items-center justify-center shrink-0">
                                    {idx + 1}
                                  </span>
                                )}
                                <span className="leading-tight truncate">{st.label}</span>
                              </div>
                            ));
                          })()}
                        </div>
                      </div>
                    )}

                    <div className="mt-2 flex items-center gap-2">
                      <Badge variant={completionSummary.badgeVariant as any}>{completionSummary.badgeLabel}</Badge>
                      <span className="text-xs text-muted-foreground">Completion status</span>
                    </div>
                    {booking.special_instructions && <p className="text-xs text-muted-foreground italic mt-1">"{booking.special_instructions}"</p>}
                    {completionData?.record && (
                      <div className="mt-3 rounded-2xl border border-border/70 bg-muted/40 p-3 text-sm space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant={completionSummary.badgeVariant as any}>{completionSummary.badgeLabel}</Badge>
                        </div>
                        {completionData.record.completion_notes && <p className="text-sm text-foreground">{completionData.record.completion_notes}</p>}
                        {visibleMedia.length > 0 && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                            {visibleMedia.map((item) => (
                              <div key={item.id} className="space-y-1">
                                <CompletionMediaPreview item={item} />
                                {item.url && (
                                  <a
                                    href={item.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-xs text-primary underline inline-block"
                                  >
                                    Open Ritual Photo / Video
                                  </a>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <p className="font-semibold text-lg text-primary">₹{booking.amount.toLocaleString("en-IN")}</p>
                  <div className="flex items-center gap-2">
                    <Badge className={status.color}>{status.label}</Badge>
                    <Badge className={paymentStatus.color}>{paymentStatus.label}</Badge>
                  </div>
                  {(booking.payment_status === "completed" || booking.payment_status === "paid") && (
                    <div className="flex flex-wrap gap-2 justify-end">
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-xs min-h-[38px]"
                        onClick={() =>
                          setReceiptPreview({
                            type: "booking",
                            id: booking.id,
                            name: booking.devotee_name,
                            date: formatDate(booking.booking_date),
                            amount: booking.amount,
                            details: {
                              Puja: booking.pujas.name,
                              Gotra: booking.devotee_gotra || "—",
                              Date: formatDate(booking.booking_date),
                              Time: formatTime(booking.booking_time),
                              Category: booking.pujas.category,
                            },
                          })
                        }
                      >
                        <QrCode className="h-3 w-3 mr-1" /> QR Receipt
                      </Button>
                      <Button variant="ghost" size="sm" className="text-xs min-h-[38px]" onClick={async () => await generateReceipt({
                        type: "booking", id: booking.id, name: booking.devotee_name, date: formatDate(booking.booking_date), amount: booking.amount,
                        details: { Puja: booking.pujas.name, Gotra: booking.devotee_gotra || "—", Date: formatDate(booking.booking_date), Time: formatTime(booking.booking_time), Category: booking.pujas.category },
                      })}>
                        <Download className="h-3 w-3 mr-1" /> PDF
                      </Button>
                      {(status.label === "Completed" || completionSummary.badgeLabel?.toLowerCase().includes("completed")) && (
                        reviewedBookingIds.has(booking.id) ? (
                          <Badge variant="outline" className="text-[11px] text-emerald-700 border-emerald-400">
                            Experience Shared ✓
                          </Badge>
                        ) : (
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-xs border-gold/50 text-primary hover:bg-gold/10"
                            onClick={() => setReviewBooking(booking)}
                          >
                            <MessageSquarePlus className="h-3 w-3 mr-1" /> Share Experience
                          </Button>
                        )
                      )}
                    </div>
                  )}
                  {status.isUpcoming && (booking.payment_status === "completed" || booking.payment_status === "paid") && (
                    <div className="flex flex-wrap gap-2">
                      <Button variant="outline" size="sm" onClick={async () => { setSendingReminder(booking.id); await sendReminderEmail(booking.id); setSendingReminder(null); }} disabled={sendingReminder === booking.id} className="text-xs">
                        {sendingReminder === booking.id ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : <Mail className="h-3 w-3 mr-1" />} Reminder
                      </Button>
                      {status.canModify && (
                        <>
                          <Button variant="outline" size="sm" onClick={() => setRescheduleBooking(booking)} className="text-xs"><CalendarClock className="h-3 w-3 mr-1" /> Reschedule</Button>
                          <Button variant="outline" size="sm" onClick={() => setCancelBooking(booking)} className="text-xs text-destructive hover:text-destructive"><X className="h-3 w-3 mr-1" /> Cancel</Button>
                        </>
                      )}
                    </div>
                  )}
                  {booking.payment_status === "pending" && (
                    <div className="mt-4 rounded-2xl border border-yellow-200 bg-yellow-50 p-3 text-sm text-yellow-900">
                      <p className="font-medium">Payment Pending</p>
                      <p className="mt-1 text-xs text-yellow-900/80">Your booking has been reserved, but payment has not completed yet. If you’ve already paid, please wait a few minutes for confirmation.</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => window.location.href = "mailto:kailashmahadevagra@gmail.com"}
                          className="text-xs"
                        >
                          Contact Support
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={fetchBookings}
                          disabled={loading}
                          className="text-xs"
                        >
                          Refresh Status
                        </Button>
                        <Button
                          variant="default"
                          size="sm"
                          onClick={async () => {
                            try {
                              const { data: orderData, error } = await supabase.functions.invoke("create-razorpay-order", { body: { bookingId: booking.id } });
                              if (error) throw error;
                              await openRazorpayCheckout({ orderId: orderData.orderId, bookingId: orderData.bookingId, amount: orderData.amount, currency: orderData.currency, keyId: orderData.keyId }, `${booking.pujas.name} Booking`, user?.email || "");
                              toast.success("Payment completed — verifying...");
                              fetchBookings();
                            } catch (err: any) {
                              console.error(err);
                              toast.error(err?.message || "Payment failed or cancelled");
                            }
                          }}
                          className="text-xs"
                        >
                          Pay Now
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })}

      <RescheduleBookingDialog booking={rescheduleBooking} open={!!rescheduleBooking} onOpenChange={(open) => !open && setRescheduleBooking(null)} onSuccess={fetchBookings} />
      <CancelBookingDialog booking={cancelBooking} open={!!cancelBooking} onOpenChange={(open) => !open && setCancelBooking(null)} onSuccess={fetchBookings} />
      <DevoteeExperienceDialog
        open={!!reviewBooking}
        onOpenChange={(open) => !open && setReviewBooking(null)}
        sourceType="puja"
        bookingId={reviewBooking?.id || null}
        defaultName={reviewBooking?.devotee_name}
        contextLabel={reviewBooking?.pujas?.name}
        onSubmitted={fetchBookings}
      />
      <DigitalSevaReceiptModal
        open={!!receiptPreview}
        onOpenChange={(open) => !open && setReceiptPreview(null)}
        receipt={receiptPreview}
      />
    </div>
  );
};

export default UserBookings;
