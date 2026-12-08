import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { QrCode, Copy, Check } from "lucide-react";
import { toast } from "sonner";

interface DonationQRCodeProps {
  upiId?: string;
  payeeName?: string;
}

const DonationQRCode = ({
  upiId = "kailashmahadeva@nyes",
  payeeName = "Shri Kailash Mahadev Temple",
}: DonationQRCodeProps) => {
  const [copied, setCopied] = useState(false);
  const upiUrl = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(payeeName)}&cu=INR`;

  const handleCopyUpi = async () => {
    try {
      await navigator.clipboard.writeText(upiId);
      setCopied(true);
      toast.success(`UPI ID copied: ${upiId}`);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy UPI ID");
    }
  };

  return (
    <Card className="text-center border-2 border-dashed border-primary/30 bg-gradient-to-br from-primary/5 to-saffron/5 rounded-2xl">
      <CardHeader className="pb-2">
        <Badge className="mx-auto mb-2 bg-primary/10 text-primary border-primary/20">
          <QrCode className="h-3 w-3 mr-1" /> Quick Donate
        </Badge>
        <CardTitle className="font-heading text-lg">Scan &amp; Donate via UPI</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col items-center gap-4">
        <div className="bg-white p-4 rounded-xl shadow-sm border border-border/50">
          <QRCodeSVG
            value={upiUrl}
            size={180}
            bgColor="#ffffff"
            fgColor="#1a1a1a"
            level="H"
            includeMargin={false}
          />
        </div>
        <div className="space-y-2">
          <p className="text-sm font-semibold text-foreground">{payeeName}</p>
          <div className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-background/80 px-3 py-1">
            <span className="text-xs font-mono font-medium text-foreground">
              UPI: {upiId}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Copy UPI ID"
              onClick={() => void handleCopyUpi()}
              className="h-6 w-6 rounded-full hover:bg-primary/10"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-primary" />
              )}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Scan with any UPI app (Google Pay, PhonePe, Paytm, BHIM)
          </p>
        </div>
      </CardContent>
    </Card>
  );
};

export default DonationQRCode;
