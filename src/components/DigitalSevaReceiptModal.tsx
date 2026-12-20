import { QRCodeSVG } from "qrcode.react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Download, Printer, ShieldCheck } from "lucide-react";
import TempleLogo from "@/components/TempleLogo";
import { generateReceipt, type ReceiptData } from "@/lib/generateReceipt";

interface DigitalSevaReceiptModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  receipt: ReceiptData | null;
}

export const DigitalSevaReceiptModal = ({
  open,
  onOpenChange,
  receipt,
}: DigitalSevaReceiptModalProps) => {
  if (!receipt) return null;

  const receiptCode = `KM-${receipt.type === "booking" ? "PJ" : "SV"}-${receipt.id.slice(0, 8).toUpperCase()}`;
  const verifyPayload = JSON.stringify({
    receiptId: receiptCode,
    trust: "Shri Kailash Mahadev Mandir Trust, Agra",
    devotee: receipt.name,
    amount: receipt.amount,
    date: receipt.date,
    type: receipt.type,
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-heading flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-600" />
            Digital Seva Acknowledgment Receipt
          </DialogTitle>
          <DialogDescription>
            Official Mandir Trust digital acknowledgment receipt with QR verification code.
          </DialogDescription>
        </DialogHeader>

        <div
          id="digital-seva-receipt-card"
          className="rounded-2xl border-2 border-amber-500/30 bg-gradient-to-b from-amber-50/60 via-background to-background dark:from-amber-950/20 p-5 space-y-4 shadow-sm"
        >
          {/* Trust Banner */}
          <div className="flex items-center justify-between gap-3 border-b border-border pb-4">
            <div className="flex items-center gap-3 min-w-0">
              <TempleLogo sizeClass="w-12 h-12 shrink-0" />
              <div className="min-w-0">
                <p className="font-heading font-bold text-base text-foreground truncate">
                  Shri Kailash Mahadev Mandir Trust
                </p>
                <p className="text-xs text-muted-foreground">
                  Yamuna Bank, Sikandra, Agra — 282007
                </p>
              </div>
            </div>
            <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 shrink-0">
              Verified
            </Badge>
          </div>

          {/* Receipt ID & Date */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs bg-muted/60 rounded-xl px-3.5 py-2.5">
            <div>
              <span className="text-muted-foreground">Receipt ID: </span>
              <span className="font-mono font-bold text-foreground">{receiptCode}</span>
            </div>
            <div>
              <span className="text-muted-foreground">Date: </span>
              <span className="font-medium text-foreground">{receipt.date}</span>
            </div>
          </div>

          {/* Devotee & Details */}
          <div className="space-y-2 text-sm">
            <div className="flex justify-between gap-4 border-b border-border/50 pb-1.5">
              <span className="text-muted-foreground">Devotee Name</span>
              <span className="font-semibold text-foreground text-right">{receipt.name}</span>
            </div>
            {Object.entries(receipt.details).map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4 border-b border-border/50 pb-1.5">
                <span className="text-muted-foreground">{label}</span>
                <span className="font-medium text-foreground text-right">{value || "—"}</span>
              </div>
            ))}
          </div>

          {/* Offering Total + QR Verification */}
          <div className="flex items-center justify-between gap-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5">
            <div>
              <p className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">
                Seva Offering Amount
              </p>
              <p className="text-2xl font-heading font-bold text-primary">
                ₹{Number(receipt.amount || 0).toLocaleString("en-IN")}
              </p>
              <p className="text-[11px] text-muted-foreground mt-1">
                Standard Digital Seva Acknowledgment Receipt
              </p>
            </div>
            <div className="bg-white p-2 rounded-xl border border-border shrink-0 shadow-xs">
              <QRCodeSVG value={verifyPayload} size={76} level="M" />
            </div>
          </div>

          <p className="text-[11px] text-center text-muted-foreground">
            || ॐ नमः शिवाय || May Baba Kailash Mahadev bless you and your family.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
          <Button
            variant="outline"
            className="flex-1 min-h-[44px]"
            onClick={() => window.print()}
          >
            <Printer className="h-4 w-4 mr-2" />
            Print Receipt
          </Button>
          <Button
            className="flex-1 min-h-[44px] bg-gradient-saffron text-primary-foreground"
            onClick={() => void generateReceipt(receipt)}
          >
            <Download className="h-4 w-4 mr-2" />
            Download PDF
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default DigitalSevaReceiptModal;
