import { useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Calendar } from "@/components/ui/calendar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Loader2,
  CalendarIcon,
  Clock,
  User,
  Sparkles,
  Ticket,
  X,
  Lock,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { lookupAndValidateCoupon, type AppliedCouponResult } from "@/lib/coupons";
import { triggerRuleNotification } from "@/lib/templeNotifications";
import {
  fetchPujaSlotAvailability,
  formatSlotTime12h,
  slotToMinutes,
  type SlotAvailabilityItem,
} from "@/lib/pujaSlots";
import { mergeProfileWithAuthDefaults, RASHI_OPTIONS, type DevoteeProfile } from "@/lib/devoteeProfile";
import { NAKSHATRA_OPTIONS } from "@/lib/panchang";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface Puja {
  id: string;
  name: string;
  description?: string;
  price: number;
  durationMinutes?: number;
  duration_minutes?: number;
  category?: string;
  additionalCharges?: Array<{ label: string; amount: number; description?: string; included?: boolean }>;
}

interface PujaBookingDialogProps {
  puja: Puja | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialSelectedCharges?: Record<number, boolean>;
  initialCouponCode?: string;
  initialDate?: Date;
  initialTime?: string;
}

declare global {
  interface Window {
    Razorpay: any;
  }
}

export const PujaBookingDialog = ({
  puja,
  open,
  onOpenChange,
  initialSelectedCharges,
  initialCouponCode,
  initialDate,
  initialTime,
}: PujaBookingDialogProps) => {
  const { user } = useAuth();
  const [date, setDate] = useState<Date | undefined>(initialDate);
  const [time, setTime] = useState<string>(initialTime || "");
  const [slots, setSlots] = useState<SlotAvailabilityItem[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);

  const [devoteeName, setDevoteeName] = useState("");
  const [devoteeGotra, setDevoteeGotra] = useState("");
  const [nakshatra, setNakshatra] = useState("");
  const [rashi, setRashi] = useState("");
  const [familyMembers, setFamilyMembers] = useState("");
  const [sankalpWish, setSankalpWish] = useState("");
  const [specialInstructions, setSpecialInstructions] = useState("");
  const [selectedChargeStates, setSelectedChargeStates] = useState<Record<number, boolean>>(initialSelectedCharges || {});
  const [couponInput, setCouponInput] = useState(initialCouponCode || "");
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCouponResult | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [couponLoading, setCouponLoading] = useState(false);
  const [loading, setLoading] = useState(false);

  const resetForm = () => {
    setDate(undefined);
    setTime("");
    setSlots([]);
    setDevoteeName("");
    setDevoteeGotra("");
    setNakshatra("");
    setRashi("");
    setFamilyMembers("");
    setSankalpWish("");
    setSpecialInstructions("");
    setSelectedChargeStates({});
    setCouponInput("");
    setAppliedCoupon(null);
    setCouponError(null);
  };

  const selectedAdditionalCharges =
    puja?.additionalCharges?.filter((item, index) => selectedChargeStates[index] && !item.included && item.amount > 0) || [];
  const additionalTotal = selectedAdditionalCharges.reduce((sum, item) => sum + Math.max(0, Number(item.amount || 0)), 0);
  const subtotalAmount = Math.max(0, Number(puja?.price || 0)) + additionalTotal;
  const discountAmount = appliedCoupon?.valid ? Math.min(appliedCoupon.discountAmount, Math.max(0, subtotalAmount - 1)) : 0;
  const finalAmount = Math.max(subtotalAmount > 0 ? 1 : 0, subtotalAmount - discountAmount);

  useEffect(() => {
    setSelectedChargeStates(initialSelectedCharges ? { ...initialSelectedCharges } : {});
  }, [puja, open, initialSelectedCharges]);

  useEffect(() => {
    if (!open) return;
    if (initialDate) setDate(initialDate);
    if (initialTime) setTime(initialTime);
  }, [open, initialDate, initialTime]);

  // Pre-fill Devotee Name & Gotra automatically from saved Devotee Profile / Auth metadata
  useEffect(() => {
    if (!open || !user) return;
    const defaults = mergeProfileWithAuthDefaults(null, user);
    if (defaults.full_name) setDevoteeName((curr) => curr || defaults.full_name || "");
    if (defaults.gotra) setDevoteeGotra((curr) => curr || defaults.gotra || "");
    if (defaults.nakshatra) setNakshatra((curr) => curr || defaults.nakshatra || "");
    if (defaults.rashi) setRashi((curr) => curr || defaults.rashi || "");
    if (defaults.family_members) setFamilyMembers((curr) => curr || defaults.family_members || "");
    if (defaults.sankalp_wish) setSankalpWish((curr) => curr || defaults.sankalp_wish || "");

    if (typeof supabase?.from === "function") {
      let active = true;
      try {
        const resPromise = supabase
          .from("profiles")
          .select("*")
          .eq("user_id", user.id)
          .maybeSingle();
        if (resPromise && typeof resPromise.then === "function") {
          void resPromise.then(({ data }: { data?: Partial<DevoteeProfile> | null }) => {
            if (!active || !data) return;
            const merged = mergeProfileWithAuthDefaults(data, user);
            if (merged.full_name) setDevoteeName((curr) => curr || merged.full_name || "");
            if (merged.gotra) setDevoteeGotra((curr) => curr || merged.gotra || "");
            if (merged.nakshatra) setNakshatra((curr) => curr || merged.nakshatra || "");
            if (merged.rashi) setRashi((curr) => curr || merged.rashi || "");
            if (merged.family_members) setFamilyMembers((curr) => curr || merged.family_members || "");
            if (merged.sankalp_wish) setSankalpWish((curr) => curr || merged.sankalp_wish || "");
          });
        }
      } catch {
        // Ignore in bare test mocks
      }
      return () => {
        active = false;
      };
    }
  }, [open, user]);

  useEffect(() => {
    if (!open || !puja) return;
    if (initialCouponCode) {
      setCouponInput(initialCouponCode);
      void lookupAndValidateCoupon(initialCouponCode, subtotalAmount, "puja").then((res) => {
        if (res.valid) {
          setAppliedCoupon(res);
          setCouponError(null);
        } else {
          setAppliedCoupon(null);
          setCouponError(res.error || null);
        }
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, puja?.id, initialCouponCode]);

  useEffect(() => {
    if (!appliedCoupon?.code || subtotalAmount <= 0) return;
    let active = true;
    void lookupAndValidateCoupon(appliedCoupon.code, subtotalAmount, "puja").then((res) => {
      if (!active) return;
      if (res.valid) {
        setAppliedCoupon(res);
        setCouponError(null);
      } else {
        setAppliedCoupon(null);
        setCouponError(res.error || "Coupon is not valid for this amount");
      }
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subtotalAmount]);

  // Fetch live Aadhaar-style slot availability whenever date or puja changes
  useEffect(() => {
    if (!open || !puja?.id || !date) {
      setSlots([]);
      return;
    }

    let active = true;
    const dateIso = format(date, "yyyy-MM-dd");
    const duration = puja.durationMinutes ?? puja.duration_minutes ?? 60;
    setSlotsLoading(true);

    void fetchPujaSlotAvailability(puja.id, dateIso, duration).then((list) => {
      if (!active) return;
      setSlots(list);
      setSlotsLoading(false);

      // Clear selected time if it's no longer available on this date
      setTime((current) => {
        if (!current) return "";
        const match = list.find((s) => s.slotTime === current);
        return match && match.status === "available" ? current : "";
      });
    });

    return () => {
      active = false;
    };
  }, [open, puja?.id, puja?.durationMinutes, puja?.duration_minutes, date]);

  const morningSlots = useMemo(() => slots.filter((s) => slotToMinutes(s.slotTime) < 12 * 60), [slots]);
  const afternoonEveningSlots = useMemo(() => slots.filter((s) => slotToMinutes(s.slotTime) >= 12 * 60), [slots]);
  const isDayBlocked = slots.length > 0 && slots.every((s) => s.isDayBlocked);
  const dayBlockReason = slots.find((s) => s.isDayBlocked)?.reason;
  const availableCount = slots.filter((s) => s.status === "available").length;

  const handleApplyCoupon = async () => {
    const code = couponInput.trim();
    if (!code) {
      setCouponError("Please enter a coupon code");
      return;
    }
    setCouponLoading(true);
    setCouponError(null);
    const res = await lookupAndValidateCoupon(code, subtotalAmount, "puja");
    setCouponLoading(false);
    if (res.valid) {
      setAppliedCoupon(res);
      toast.success(`Coupon ${res.code} applied! Saved ₹${res.discountAmount.toLocaleString("en-IN")}`);
    } else {
      setAppliedCoupon(null);
      setCouponError(res.error || "Invalid coupon code");
    }
  };

  const loadRazorpayScript = (): Promise<boolean> => {
    return new Promise((resolve) => {
      if (window.Razorpay) {
        resolve(true);
        return;
      }
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const handleBooking = async () => {
    if (!puja || !date || !time || !devoteeName.trim()) {
      toast.error("Please select an available Date, Time Slot, and enter Devotee Name");
      return;
    }

    if (!user) {
      toast.error("Please sign in to book a puja");
      return;
    }

    const formattedDate = format(date, "yyyy-MM-dd");

    // Verify selected slot is still available right before payment order creation
    setLoading(true);
    try {
      const freshSlots = await fetchPujaSlotAvailability(
        puja.id,
        formattedDate,
        puja.durationMinutes ?? puja.duration_minutes ?? 60
      );
      const pickedSlot = freshSlots.find((s) => s.slotTime === time);
      if (pickedSlot && pickedSlot.status !== "available") {
        setSlots(freshSlots);
        setTime("");
        toast.error(pickedSlot.reason || "This slot was just booked. Please select another available slot.");
        setLoading(false);
        return;
      }

      onOpenChange(false);

      const scriptLoaded = await loadRazorpayScript();
      if (!scriptLoaded) {
        throw new Error("Failed to load payment gateway");
      }

      const chargesPayload =
        puja.additionalCharges
          ?.map((item, index) => ({
            ...item,
            selected: Boolean(selectedChargeStates[index]),
          }))
          ?.filter((item) => item.selected && !item.included && item.amount > 0)
          .map(({ selected, ...charge }) => charge) || [];

      const activeCouponCode = appliedCoupon?.valid ? appliedCoupon.code : undefined;

      const sankalpParts = [
        nakshatra.trim() ? `Nakshatra: ${nakshatra.trim()}` : null,
        rashi.trim() ? `Rashi: ${rashi.trim()}` : null,
        familyMembers.trim() ? `Family: ${familyMembers.trim()}` : null,
        sankalpWish.trim() ? `Sankalp Wish: ${sankalpWish.trim()}` : null,
        specialInstructions.trim() || null,
      ].filter(Boolean);

      const { data: orderData, error: orderError } = await supabase.functions.invoke(
        "create-razorpay-order",
        {
          body: {
            pujaId: puja.id,
            amount: finalAmount,
            bookingDate: formattedDate,
            bookingTime: time,
            devoteeName: devoteeName.trim(),
            devoteeGotra: devoteeGotra || undefined,
            nakshatra: nakshatra.trim() || undefined,
            rashi: rashi.trim() || undefined,
            familyMembers: familyMembers.trim() || undefined,
            sankalpWish: sankalpWish.trim() || undefined,
            specialInstructions: sankalpParts.length > 0 ? sankalpParts.join(" | ") : undefined,
            additionalCharges: chargesPayload.length > 0 ? chargesPayload : undefined,
            ...(activeCouponCode ? { couponCode: activeCouponCode } : {}),
          },
        }
      );

      if (orderError || orderData?.error) {
        throw new Error(orderData?.error || orderError?.message || "Failed to create order");
      }

      const options = {
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency,
        name: "Shri Kailash Mahadev Temple",
        description: `${puja.name} Booking (${formatSlotTime12h(time)})`,
        order_id: orderData.orderId,
        handler: async (response: any) => {
          try {
            const { data: verifyData, error: verifyError } = await supabase.functions.invoke(
              "verify-razorpay-payment",
              {
                body: {
                  bookingId: orderData.bookingId,
                  pujaId: puja.id,
                  amount: finalAmount,
                  bookingDate: formattedDate,
                  bookingTime: time,
                  devoteeName: devoteeName.trim(),
                  devoteeGotra: devoteeGotra || undefined,
                  specialInstructions: specialInstructions || undefined,
                  additionalCharges: chargesPayload.length > 0 ? chargesPayload : undefined,
                  ...(activeCouponCode ? { couponCode: activeCouponCode } : {}),
                  razorpayOrderId: response.razorpay_order_id,
                  razorpayPaymentId: response.razorpay_payment_id,
                  razorpaySignature: response.razorpay_signature,
                },
              }
            );

            if (verifyError) {
              throw new Error(verifyError.message || "Payment verification failed");
            }

            if (!verifyData?.success) {
              const backendMessage = (verifyData as any)?.error || "Payment verification failed";
              throw new Error(backendMessage);
            }

            void triggerRuleNotification({
              ruleKey: "puja_booked_devotee",
              userIds: [user.id],
              type: "booking",
              vars: {
                puja_name: puja?.name || "Vedic Puja",
                booking_date: formattedDate,
                devotee_name: devoteeName.trim(),
              },
            });

            toast.success("Puja booked successfully! 🙏 Confirmation email sent.");
            resetForm();
            onOpenChange(false);
            window.location.href = "/dashboard/bookings";
          } catch (error: any) {
            console.error("Verification error:", error);
            toast.error("Payment verification failed. Please contact support.");
          }
        },
        prefill: {
          email: user.email,
        },
        theme: {
          color: "#ea580c",
        },
        modal: {
          ondismiss: () => {
            setLoading(false);
            toast.info("Payment cancelled");
          },
        },
      };

      const razorpay = new window.Razorpay(options);
      razorpay.open();
    } catch (error: any) {
      console.error("Booking error:", error);
      toast.error(error.message || "Failed to initiate booking");
    } finally {
      setLoading(false);
    }
  };

  if (!puja) return null;

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(0, 0, 0, 0);

  const renderSlotButton = (slot: SlotAvailabilityItem) => {
    const isAvailable = slot.status === "available";
    const isSelected = time === slot.slotTime;
    return (
      <button
        key={slot.slotTime}
        type="button"
        disabled={!isAvailable}
        onClick={() => setTime(slot.slotTime)}
        className={`rounded-xl border p-2.5 text-left transition ${
          isSelected
            ? "border-primary bg-gradient-saffron text-primary-foreground shadow-sm"
            : isAvailable
            ? "border-emerald-500/40 bg-emerald-500/5 hover:border-emerald-600 text-foreground"
            : slot.status === "blocked"
            ? "border-destructive/30 bg-destructive/5 text-muted-foreground opacity-60 cursor-not-allowed"
            : "border-border bg-muted text-muted-foreground opacity-65 cursor-not-allowed"
        }`}
      >
        <div className="flex items-center justify-between gap-1">
          <span className="text-xs font-bold">{slot.label}</span>
          {!isAvailable ? <Lock className="h-3 w-3 shrink-0" /> : isSelected ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0" /> : null}
        </div>
        <p className={`text-[10px] mt-0.5 truncate ${isSelected ? "text-primary-foreground/90" : ""}`}>
          {isSelected
            ? "Selected"
            : isAvailable
            ? `${slot.availableSeats} ${slot.availableSeats === 1 ? "slot" : "slots"} open`
            : slot.status === "offline_booked"
            ? "Offline Booked"
            : slot.status === "blocked"
            ? "Blocked"
            : "Booked"}
        </p>
      </button>
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[540px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            Book {puja.name}
          </DialogTitle>
          <DialogDescription>
            Select an available date &amp; time slot to book this sacred puja securely via Razorpay.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-3">
          {/* Puja Details & Samagri */}
          <div className="rounded-lg bg-muted/50 p-4 space-y-4">
            <div className="flex justify-between items-center">
              <div>
                <p className="text-sm text-muted-foreground">Duration</p>
                <p className="font-medium">{puja.durationMinutes ?? puja.duration_minutes ?? 60} minutes</p>
              </div>
              <div className="text-right">
                <p className="text-sm text-muted-foreground">Base Offering</p>
                <p className="font-heading text-xl font-bold text-primary">
                  ₹{puja.price.toLocaleString("en-IN")}
                </p>
              </div>
            </div>

            {puja.additionalCharges?.length ? (
              <div className="rounded-xl border border-border/60 bg-background p-4 space-y-3">
                <p className="text-sm font-semibold">Optional Puja Samagri & Offerings</p>
                <div className="space-y-2">
                  {puja.additionalCharges.map((item, index) => (
                    <label key={`${item.label}-${index}`} className="flex items-start justify-between gap-3 rounded-lg border border-border/40 p-3 hover:bg-muted/30 transition-colors cursor-pointer">
                      <div className="flex items-start gap-3">
                        <Checkbox
                          checked={item.included ? true : Boolean(selectedChargeStates[index])}
                          disabled={Boolean(item.included)}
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
                            <p className="text-xs text-muted-foreground mt-0.5">{item.description}</p>
                          )}
                          <p className="text-xs font-semibold text-primary mt-1">
                            {item.included || item.amount === 0 ? "Included in Puja" : `+₹${Number(item.amount || 0).toLocaleString("en-IN")}`}
                          </p>
                        </div>
                      </div>
                    </label>
                  ))}
                </div>
              </div>
            ) : null}

            {/* Coupon Code Input */}
            <div className="rounded-xl border border-dashed border-primary/35 bg-background p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold flex items-center gap-1.5">
                  <Ticket className="h-3.5 w-3.5 text-primary" />
                  Coupon Code
                </span>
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
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                )}
              </div>
              <div className="flex gap-2">
                <Input
                  value={couponInput}
                  onChange={(e) => {
                    setCouponInput(e.target.value.toUpperCase());
                    if (couponError) setCouponError(null);
                  }}
                  placeholder="Enter coupon code"
                  className="uppercase h-9 text-sm"
                  disabled={couponLoading}
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleApplyCoupon}
                  disabled={couponLoading || !couponInput.trim()}
                  className="h-9 px-3 shrink-0"
                >
                  {couponLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Apply"}
                </Button>
              </div>
              {couponError && <p className="text-xs text-destructive">{couponError}</p>}
            </div>

            <div className="rounded-xl border border-border/60 bg-background p-4 space-y-1.5">
              {discountAmount > 0 && (
                <div className="flex justify-between text-xs text-emerald-600 font-medium">
                  <span>Coupon Discount ({appliedCoupon?.code})</span>
                  <span>-₹{discountAmount.toLocaleString("en-IN")}</span>
                </div>
              )}
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Total Payable</span>
                <span className="font-heading text-xl font-bold text-primary">₹{finalAmount.toLocaleString("en-IN")}</span>
              </div>
              {additionalTotal > 0 ? (
                <p className="text-xs text-muted-foreground">Includes ₹{additionalTotal.toLocaleString("en-IN")} in selected add-ons.</p>
              ) : null}
            </div>
          </div>

          {/* Step 1: Date Selection */}
          <div className="space-y-2">
            <Label className="flex items-center gap-2 font-semibold">
              <CalendarIcon className="h-4 w-4 text-primary" />
              1. Select Puja Date *
            </Label>
            <Calendar
              mode="single"
              selected={date}
              onSelect={(d) => {
                setDate(d);
                setTime("");
              }}
              disabled={(d) => d < tomorrow}
              className="rounded-md border"
            />
          </div>

          {/* Step 2: Aadhaar-Style Live Slot Selector */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label className="flex items-center gap-2 font-semibold">
                <Clock className="h-4 w-4 text-primary" />
                2. Select Available Time Slot *
              </Label>
              {date && !slotsLoading && (
                <Badge variant="outline" className="text-xs">
                  {availableCount} slot{availableCount === 1 ? "" : "s"} available
                </Badge>
              )}
            </div>

            {/* Slot Status Legend */}
            <div className="flex flex-wrap gap-3 text-[11px] text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Available
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-primary" /> Selected
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-zinc-400" /> Booked / Offline
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-destructive" /> Blocked
              </span>
            </div>

            {!date ? (
              <div className="rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                Please pick a date above to check real-time temple slot availability.
              </div>
            ) : slotsLoading ? (
              <div className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin text-primary" /> Checking available slots...
              </div>
            ) : isDayBlocked ? (
              <div className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 flex items-start gap-2.5 text-sm text-destructive">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Selected date is closed for bookings</p>
                  <p className="text-xs mt-0.5">{dayBlockReason || "Please choose another date from the calendar."}</p>
                </div>
              </div>
            ) : (
              <div className="space-y-3 rounded-xl border border-border/70 p-3 bg-muted/15">
                {morningSlots.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                      Morning Slots
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {morningSlots.map(renderSlotButton)}
                    </div>
                  </div>
                )}

                {afternoonEveningSlots.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                      Afternoon &amp; Evening Slots
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {afternoonEveningSlots.map(renderSlotButton)}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Step 3: Devotee Details */}
          <div className="space-y-4">
            <div className="space-y-2">
              <Label className="flex items-center gap-2">
                <User className="h-4 w-4" />
                Devotee Name *
              </Label>
              <Input
                placeholder="Enter devotee's name"
                value={devoteeName}
                onChange={(e) => setDevoteeName(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Gotra (Optional)</Label>
                <Input
                  placeholder="Enter gotra if known"
                  value={devoteeGotra}
                  onChange={(e) => setDevoteeGotra(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label>Nakshatra (Optional)</Label>
                <Select value={nakshatra} onValueChange={setNakshatra}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select Nakshatra" />
                  </SelectTrigger>
                  <SelectContent>
                    {NAKSHATRA_OPTIONS.map((nak) => (
                      <SelectItem key={nak} value={nak}>{nak}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Rashi (Optional)</Label>
                <Select value={rashi} onValueChange={setRashi}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select Rashi" />
                  </SelectTrigger>
                  <SelectContent>
                    {RASHI_OPTIONS.map((item) => (
                      <SelectItem key={item} value={item}>{item}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Family Members (Optional)</Label>
                <Input
                  placeholder="e.g. Parents, Spouse, Children"
                  value={familyMembers}
                  onChange={(e) => setFamilyMembers(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Sankalp Wish (Optional)</Label>
              <Input
                placeholder="e.g. Peace, Health & Spiritual Prosperity"
                value={sankalpWish}
                onChange={(e) => setSankalpWish(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label>Special Instructions (Optional)</Label>
              <Textarea
                placeholder="Any specific prayers or requests..."
                value={specialInstructions}
                onChange={(e) => setSpecialInstructions(e.target.value)}
                rows={3}
              />
            </div>
          </div>
        </div>

        <div className="flex gap-3">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="flex-1"
            disabled={loading}
          >
            Cancel
          </Button>
          <Button
            onClick={handleBooking}
            disabled={loading || !date || !time || !devoteeName.trim() || isDayBlocked}
            className="flex-1 bg-gradient-saffron hover:opacity-90"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                Processing...
              </>
            ) : (
              <>Pay ₹{finalAmount.toLocaleString("en-IN")}</>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
