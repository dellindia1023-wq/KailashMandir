import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Heart, Loader2, ShieldCheck, IndianRupee } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import DigitalSevaReceiptModal from "@/components/DigitalSevaReceiptModal";
import type { ReceiptData } from "@/lib/generateReceipt";
import { triggerRuleNotification } from "@/lib/templeNotifications";

const SEVA_CATEGORIES = [
  { key: "gau_seva", tier: "seva", title: "Gau Seva", desc: "Daily fodder & cow care" },
  { key: "annadaan", tier: "archana", title: "Annadaan Seva", desc: "Prasad & meals for devotees" },
  { key: "mandir_vikas", tier: "mahadan", title: "Mandir Vikas", desc: "Sanctum & ghat preservation" },
  { key: "deepdan_seva", tier: "abhishekam", title: "Deepdan Seva", desc: "Akhand Jyoti & oil lamps" },
] as const;

const PRESET_AMOUNTS = [101, 251, 501, 1100, 2100];

interface InDashboardSevaDonationProps {
  defaultName?: string | null;
  onSuccess?: () => void;
}

declare global {
  interface Window {
    Razorpay: any;
  }
}

export const InDashboardSevaDonation = ({
  defaultName,
  onSuccess,
}: InDashboardSevaDonationProps) => {
  const { user } = useAuth();
  const [selectedSeva, setSelectedSeva] = useState<(typeof SEVA_CATEGORIES)[number]>(SEVA_CATEGORIES[0]);
  const [amount, setAmount] = useState<number>(251);
  const [customAmount, setCustomAmount] = useState<string>("");
  const [donorName, setDonorName] = useState(defaultName || user?.user_metadata?.full_name || "");
  const [donorPhone, setDonorPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [receiptModalData, setReceiptModalData] = useState<ReceiptData | null>(null);

  const effectiveAmount = customAmount ? Math.max(0, parseInt(customAmount, 10) || 0) : amount;

  const loadRazorpay = () =>
    new Promise<boolean>((resolve) => {
      if (window.Razorpay) return resolve(true);
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });

  const handleDonate = async () => {
    if (!effectiveAmount || effectiveAmount < 11) {
      toast.error("Please choose a minimum offering of ₹11.");
      return;
    }

    setLoading(true);
    try {
      const ok = await loadRazorpay();
      if (!ok) throw new Error("Unable to load Razorpay checkout.");

      const { data: orderData, error: orderError } = await supabase.functions.invoke(
        "create-donation-order",
        {
          body: {
            amount: effectiveAmount,
            tier: selectedSeva.tier,
            donorName: donorName.trim() || undefined,
            donorEmail: user?.email || undefined,
            donorPhone: donorPhone.trim() || undefined,
            userId: user?.id || null,
            notes: `Seva Category: ${selectedSeva.title}`,
          },
        }
      );

      if (orderError || orderData?.error) {
        throw new Error(orderData?.error || orderError?.message || "Failed to initialize Seva offering.");
      }

      const razorpay = new window.Razorpay({
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency,
        name: "Shri Kailash Mahadev Mandir Trust",
        description: `${selectedSeva.title} Offering`,
        order_id: orderData.orderId,
        handler: async (response: any) => {
          try {
            const { data: verifyData, error: verifyError } = await supabase.functions.invoke(
              "verify-donation-payment",
              {
                body: {
                  razorpay_order_id: response.razorpay_order_id,
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_signature: response.razorpay_signature,
                  donationId: orderData.donationId,
                },
              }
            );
            if (verifyError || !verifyData?.success) {
              throw new Error(verifyError?.message || "Payment verification failed");
            }

            const dateStr = new Date().toLocaleDateString("en-IN", {
              day: "numeric",
              month: "short",
              year: "numeric",
            });

            setReceiptModalData({
              type: "donation",
              id: orderData.donationId || response.razorpay_payment_id,
              name: donorName.trim() || "Shiva Bhakt",
              date: dateStr,
              amount: effectiveAmount,
              details: {
                "Seva Type": selectedSeva.title,
                "Payment Ref": response.razorpay_payment_id,
                Location: "Kailash Mahadev Mandir, Sikandra, Agra",
              },
            });

            if (user?.id) {
              void triggerRuleNotification({
                ruleKey: "donation_confirmed",
                userIds: [user.id],
                type: "payment",
                vars: {
                  amount: effectiveAmount,
                  devotee_name: donorName.trim() || "Shiva Bhakt",
                  seva_type: selectedSeva.title,
                },
              });
            }

            toast.success("🙏 Thank you! Digital Seva Acknowledgment Receipt is ready.");
            onSuccess?.();
          } catch (err: any) {
            toast.error(err?.message || "Could not verify donation.");
          }
        },
        prefill: {
          name: donorName.trim(),
          email: user?.email || "",
          contact: donorPhone.trim(),
        },
        theme: { color: "#ea580c" },
      });

      razorpay.open();
    } catch (err: any) {
      toast.error(err?.message || "Failed to initialize Temple Seva offering.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Card className="rounded-2xl border border-gold/30 shadow-sm">
        <CardHeader className="pb-4 border-b border-border/60 bg-gradient-to-r from-rose-500/10 via-amber-500/5 to-transparent">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="font-heading text-lg sm:text-xl flex items-center gap-2">
                <Heart className="h-5 w-5 text-rose-500" />
                In-Dashboard Temple Seva &amp; Instant Receipt
              </CardTitle>
              <CardDescription>
                Offer Gau Seva, Annadaan, Mandir Vikas, or Deepdan Seva directly and download your verified Digital Seva Receipt immediately.
              </CardDescription>
            </div>
            <Badge variant="outline" className="border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs">
              <ShieldCheck className="h-3.5 w-3.5 mr-1" /> Instant QR Receipt
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="p-4 sm:p-6 space-y-5">
          {/* Seva Categories */}
          <div className="space-y-2">
            <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              1. Choose Seva Purpose
            </Label>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {SEVA_CATEGORIES.map((item) => {
                const active = selectedSeva.key === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setSelectedSeva(item)}
                    className={`text-left rounded-xl border p-3.5 transition-all min-h-[64px] ${
                      active
                        ? "border-primary bg-primary/10 ring-1 ring-primary"
                        : "border-border hover:border-primary/40 bg-background"
                    }`}
                  >
                    <p className="font-heading font-semibold text-sm text-foreground">{item.title}</p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">{item.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Slabs */}
          <div className="space-y-2">
            <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              2. Select Seva Amount (₹)
            </Label>
            <div className="flex flex-wrap gap-2">
              {PRESET_AMOUNTS.map((val) => {
                const isSelected = !customAmount && amount === val;
                return (
                  <Button
                    key={val}
                    type="button"
                    variant={isSelected ? "default" : "outline"}
                    onClick={() => {
                      setAmount(val);
                      setCustomAmount("");
                    }}
                    className={`min-h-[44px] px-4 font-semibold ${
                      isSelected ? "bg-gradient-saffron text-primary-foreground" : ""
                    }`}
                  >
                    ₹{val.toLocaleString("en-IN")}
                  </Button>
                );
              })}
              <div className="relative flex-1 min-w-[140px]">
                <IndianRupee className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  type="number"
                  min={11}
                  placeholder="Custom ₹"
                  value={customAmount}
                  onChange={(e) => setCustomAmount(e.target.value)}
                  className="pl-8 min-h-[44px]"
                />
              </div>
            </div>
          </div>

          {/* Devotee Name & Phone */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Devotee Name (for Receipt)</Label>
              <Input
                placeholder="Enter name on Seva receipt"
                value={donorName}
                onChange={(e) => setDonorName(e.target.value)}
                className="min-h-[44px]"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Mobile Number (Optional)</Label>
              <Input
                placeholder="+91 98XXXXXXXX"
                value={donorPhone}
                onChange={(e) => setDonorPhone(e.target.value)}
                className="min-h-[44px]"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1 border-t border-border/60">
            <p className="text-xs text-muted-foreground">
              Receives official Shri Kailash Mahadev Mandir Trust Digital Seva Acknowledgment Receipt (QR verified).
            </p>
            <Button
              type="button"
              onClick={handleDonate}
              disabled={loading || effectiveAmount < 11}
              className="min-h-[46px] px-6 bg-gradient-saffron text-primary-foreground font-semibold shrink-0"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" /> Processing...
                </>
              ) : (
                <>
                  Offer ₹{effectiveAmount.toLocaleString("en-IN")} Seva
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      <DigitalSevaReceiptModal
        open={Boolean(receiptModalData)}
        onOpenChange={(open) => !open && setReceiptModalData(null)}
        receipt={receiptModalData}
      />
    </>
  );
};

export default InDashboardSevaDonation;
