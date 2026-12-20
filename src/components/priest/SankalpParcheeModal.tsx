import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, Printer, Flame, Loader2, Copy } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";

export interface SankalpParcheeBooking {
  id: string;
  devotee_name: string;
  devotee_gotra: string | null;
  booking_date: string;
  booking_time: string;
  booking_status: string;
  special_instructions: string | null;
  nakshatra?: string | null;
  rashi?: string | null;
  family_members?: string | null;
  sankalp_wish?: string | null;
  pujas: { name: string; category: string } | null;
}

interface SankalpParcheeModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  booking: SankalpParcheeBooking | null;
  onMarkCompleted: (bookingId: string, proofMediaUrl?: string) => Promise<void>;
}

const parseStructuredInstruction = (text?: string | null) => {
  const parts: Record<string, string> = {};
  if (!text) return parts;
  text.split("|").forEach((segment) => {
    const idx = segment.indexOf(":");
    if (idx > 0) {
      const k = segment.slice(0, idx).trim().toLowerCase();
      const v = segment.slice(idx + 1).trim();
      if (k && v) parts[k] = v;
    }
  });
  return parts;
};

export const SankalpParcheeModal = ({
  open,
  onOpenChange,
  booking,
  onMarkCompleted,
}: SankalpParcheeModalProps) => {
  const [proofUrl, setProofUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!booking) return null;

  const parsed = parseStructuredInstruction(booking.special_instructions);
  const nakshatra = booking.nakshatra || parsed["nakshatra"] || "—";
  const rashi = booking.rashi || parsed["rashi"] || "—";
  const familyMembers = booking.family_members || parsed["family"] || "All Family Members";
  const sankalpWish =
    booking.sankalp_wish ||
    parsed["sankalp wish"] ||
    booking.special_instructions ||
    "Sukha, Shanti & Samriddhi (Peace & Well-being)";

  const formatSlotTime = (t: string) => {
    if (!t || !t.includes(":")) return t || "";
    const [h, m] = t.split(":");
    const hour = parseInt(h, 10);
    if (Number.isNaN(hour)) return t;
    return `${hour % 12 || 12}:${m} ${hour >= 12 ? "PM" : "AM"}`;
  };

  const sankalpChantPreview = `ॐ विष्णुर्विष्णुर्विष्णुः ... अद्य श्री कैलाश महादेव मंदिर, सिकंदरा, आगरा क्षेत्रे ${booking.devotee_gotra || "काश्यप"} गोत्रोत्पन्नः ${booking.devotee_name} सपरिवारस्य कल्याणार्थं ${booking.pujas?.name || "रुद्राभिषेक"} संकल्पं करिष्ये।`;

  const handleComplete = async () => {
    setSubmitting(true);
    try {
      await onMarkCompleted(booking.id, proofUrl.trim() || undefined);
      setProofUrl("");
      onOpenChange(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl flex items-center gap-2">
            <Flame className="h-5 w-5 text-primary" />
            Digital Sankalp Parchee (संकल्प पर्ची)
          </DialogTitle>
          <DialogDescription>
            High-contrast ritual slip for Pandit Ji during Garbhagriha Sankalp recitation.
          </DialogDescription>
        </DialogHeader>

        <div className="rounded-2xl border-2 border-amber-500/40 bg-amber-50/50 dark:bg-amber-950/20 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/20 pb-3">
            <div>
              <p className="text-xs uppercase tracking-wider font-semibold text-primary">
                श्री कैलाश महादेव मंदिर, आगरा
              </p>
              <h3 className="font-heading text-xl sm:text-2xl font-bold text-foreground mt-0.5">
                {booking.pujas?.name || "Sacred Vedic Puja"}
              </h3>
            </div>
            <Badge className="text-xs bg-primary text-primary-foreground">
              {format(new Date(booking.booking_date), "dd MMM yyyy")} · {formatSlotTime(booking.booking_time)}
            </Badge>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-base">
            <div className="rounded-xl bg-background/90 border border-border p-3">
              <p className="text-xs uppercase text-muted-foreground font-semibold">यजमान / Devotee Name</p>
              <p className="font-heading font-bold text-lg text-foreground">{booking.devotee_name}</p>
            </div>
            <div className="rounded-xl bg-background/90 border border-border p-3">
              <p className="text-xs uppercase text-muted-foreground font-semibold">गोत्र / Gotra</p>
              <p className="font-heading font-bold text-lg text-primary">{booking.devotee_gotra || "Kashyap (Default)"}</p>
            </div>
            <div className="rounded-xl bg-background/90 border border-border p-3">
              <p className="text-xs uppercase text-muted-foreground font-semibold">नक्षत्र / Nakshatra</p>
              <p className="font-semibold text-foreground">{nakshatra}</p>
            </div>
            <div className="rounded-xl bg-background/90 border border-border p-3">
              <p className="text-xs uppercase text-muted-foreground font-semibold">राशि / Rashi</p>
              <p className="font-semibold text-foreground">{rashi}</p>
            </div>
          </div>

          <div className="rounded-xl bg-background/90 border border-border p-3.5 space-y-1.5">
            <p className="text-xs uppercase text-muted-foreground font-semibold">परिवार के सदस्य / Family Members</p>
            <p className="text-sm sm:text-base font-medium text-foreground">{familyMembers}</p>
          </div>

          <div className="rounded-xl bg-background/90 border border-border p-3.5 space-y-1.5">
            <p className="text-xs uppercase text-muted-foreground font-semibold">संकल्प कामना / Sankalp Wish</p>
            <p className="text-sm sm:text-base font-medium text-foreground">{sankalpWish}</p>
          </div>

          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 space-y-1">
            <p className="text-xs font-semibold text-amber-800 dark:text-amber-200">
              संस्कृत संकल्प पाठ (Chant Reference)
            </p>
            <p className="text-sm leading-relaxed font-medium text-foreground">
              {sankalpChantPreview}
            </p>
          </div>
        </div>

        {booking.booking_status !== "completed" && (
          <div className="rounded-xl border border-border p-4 space-y-3 bg-muted/30">
            <Label htmlFor="sankalp-proof-url" className="text-sm font-semibold">
              Optional Completion Photo / Video Link
            </Label>
            <Input
              id="sankalp-proof-url"
              placeholder="Paste ritual photo/video URL (optional)"
              value={proofUrl}
              onChange={(e) => setProofUrl(e.target.value)}
              className="min-h-[44px]"
            />
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2.5">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              void navigator.clipboard.writeText(sankalpChantPreview);
              toast.success("Sankalp mantra slip copied");
            }}
            className="min-h-[44px]"
          >
            <Copy className="h-4 w-4 mr-1.5" /> Copy
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => window.print()}
            className="min-h-[44px]"
          >
            <Printer className="h-4 w-4 mr-1.5" /> Print Slip
          </Button>
          {booking.booking_status !== "completed" && (
            <Button
              type="button"
              onClick={handleComplete}
              disabled={submitting}
              className="flex-1 min-h-[44px] bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" /> Updating...
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4 mr-2" /> Mark Sankalp Completed
                </>
              )}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default SankalpParcheeModal;
