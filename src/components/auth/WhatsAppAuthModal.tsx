import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { Loader2, MessageCircle, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

interface WhatsAppAuthModalProps {
  open: boolean;
  onClose: () => void;
  onAuthenticated?: () => void;
  mode?: "signin" | "signup";
  initialFullName?: string;
}

const COUNTRY_CODES = [
  { code: "+91", label: "🇮🇳 +91 (India)" },
  { code: "+1", label: "🇺🇸 +1 (USA)" },
  { code: "+44", label: "🇬🇧 +44 (UK)" },
  { code: "+971", label: "🇦🇪 +971 (UAE)" },
];

export const WhatsAppAuthModal = ({
  open,
  onClose,
  onAuthenticated,
  mode = "signin",
  initialFullName = "",
}: WhatsAppAuthModalProps) => {
  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [countryCode, setCountryCode] = useState("+91");
  const [phone, setPhone] = useState("");
  const [fullName, setFullName] = useState(initialFullName);
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [resendInSec, setResendInSec] = useState(0);
  const [challengeState, setChallengeState] = useState<{
    phoneE164: string;
    challengeHash: string;
    expiresAtMs: number;
    devOtp?: string;
  } | null>(null);

  useEffect(() => {
    if (open && initialFullName) setFullName(initialFullName);
  }, [open, initialFullName]);

  useEffect(() => {
    if (resendInSec <= 0) return;
    const t = window.setTimeout(() => setResendInSec((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [resendInSec]);

  const resetModal = () => {
    setStep("phone");
    setOtp("");
    setChallengeState(null);
    onClose();
  };

  const handleSendOtp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const digits = phone.replace(/\D/g, "");
    if (digits.length < 8 || digits.length > 12) {
      toast.error("Please enter a valid 10-digit WhatsApp number");
      return;
    }

    if (mode === "signup" && fullName.trim().length < 2) {
      toast.error("Please enter your full name to Sign Up");
      return;
    }

    setLoading(true);
    try {
      const resp = await fetch("/api/auth/whatsapp/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          countryCode,
          phone: digits,
          mode,
          fullName: fullName.trim(),
        }),
      });

      const ct = resp.headers.get("content-type") || "";
      if (!ct.includes("application/json")) {
        throw new Error("WhatsApp OTP server endpoint is unavailable. Please use Email Sign Up / Sign In.");
      }

      const data = await resp.json();
      if (!resp.ok || !data?.ok) {
        throw new Error(data?.error || "Could not dispatch WhatsApp OTP");
      }

      setChallengeState({
        phoneE164: data.phoneE164,
        challengeHash: data.challengeHash,
        expiresAtMs: data.expiresAtMs,
        devOtp: data.devOtp,
      });
      setStep("otp");
      setResendInSec(30);
      if (data.devOtp) {
        toast.info(`WhatsApp OTP (Console/Dev): ${data.devOtp}`);
      } else {
        toast.success(`6-digit OTP sent to WhatsApp ${data.phoneE164}`);
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to send WhatsApp OTP");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!challengeState || otp.length !== 6) {
      toast.error("Please enter the 6-digit WhatsApp OTP");
      return;
    }

    setLoading(true);
    try {
      const resp = await fetch("/api/auth/whatsapp/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phoneE164: challengeState.phoneE164,
          otp,
          challengeHash: challengeState.challengeHash,
          expiresAtMs: challengeState.expiresAtMs,
          mode,
          fullName: fullName.trim(),
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.ok) {
        throw new Error(data?.error || "Invalid WhatsApp OTP");
      }

      if (!data.tokenHash) {
        throw new Error("Session verification failed. Please retry.");
      }
      const { error: sessErr } = await supabase.auth.verifyOtp({
        token_hash: data.tokenHash,
        type: "email",
      });
      if (sessErr) throw sessErr;

      toast.success(mode === "signup" ? "Account created via WhatsApp! Har Har Mahadev 🙏" : "Signed in via WhatsApp OTP! Har Har Mahadev 🙏");
      resetModal();
      onAuthenticated?.();
    } catch (err: any) {
      toast.error(err?.message || "Verification failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && resetModal()}>
      <DialogContent className="sm:max-w-md border-2 border-emerald-500/35">
        <DialogHeader>
          <DialogTitle className="font-heading flex items-center gap-2 text-lg">
            <span className="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center">
              <MessageCircle className="h-4 w-4" />
            </span>
            {mode === "signup" ? "WhatsApp OTP Sign Up" : "WhatsApp OTP Sign In"}
          </DialogTitle>
          <DialogDescription>
            {step === "phone"
              ? mode === "signup"
                ? "Enter your full name and WhatsApp number to create your new devotee account."
                : "Enter your registered WhatsApp number. New users must Sign Up first."
              : `Enter the 6-digit verification code sent on WhatsApp to ${challengeState?.phoneE164}.`}
          </DialogDescription>
        </DialogHeader>

        {step === "phone" ? (
          <form onSubmit={handleSendOtp} className="space-y-4 pt-2">
            {mode === "signup" && (
              <div className="space-y-1.5">
                <Label>Full Name *</Label>
                <Input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter your full name"
                  required
                />
              </div>
            )}
            <div className="space-y-1.5">
              <Label>WhatsApp Number</Label>
              <div className="flex gap-2">
                <Select value={countryCode} onValueChange={setCountryCode}>
                  <SelectTrigger className="w-[145px] h-11">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {COUNTRY_CODES.map((c) => (
                      <SelectItem key={c.code} value={c.code}>
                        {c.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  type="tel"
                  inputMode="numeric"
                  maxLength={12}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
                  placeholder="9876543210"
                  className="flex-1 h-11 text-base tracking-wider"
                  required
                />
              </div>
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="w-full h-11 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" /> Sending on WhatsApp...
                </>
              ) : (
                <>
                  <MessageCircle className="h-4 w-4 mr-2" /> Send WhatsApp OTP
                </>
              )}
            </Button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="space-y-4 pt-2">
            <div className="flex flex-col items-center gap-3">
              <InputOTP maxLength={6} value={otp} onChange={setOtp}>
                <InputOTPGroup>
                  <InputOTPSlot index={0} />
                  <InputOTPSlot index={1} />
                  <InputOTPSlot index={2} />
                  <InputOTPSlot index={3} />
                  <InputOTPSlot index={4} />
                  <InputOTPSlot index={5} />
                </InputOTPGroup>
              </InputOTP>
              {challengeState?.devOtp && (
                <p className="text-xs text-amber-600 dark:text-amber-300 font-medium">
                  Console/Dev Mode OTP: <span className="font-mono font-bold">{challengeState.devOtp}</span>
                </p>
              )}
            </div>

            <Button
              type="submit"
              disabled={loading || otp.length !== 6}
              className="w-full h-11 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" /> Verifying...
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4 mr-2" /> Verify &amp; Sign In
                </>
              )}
            </Button>

            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <button
                type="button"
                onClick={() => setStep("phone")}
                className="hover:text-foreground underline"
              >
                Change Number
              </button>
              <button
                type="button"
                disabled={resendInSec > 0 || loading}
                onClick={() => void handleSendOtp()}
                className="hover:text-foreground disabled:opacity-50"
              >
                {resendInSec > 0 ? `Resend in ${resendInSec}s` : "Resend WhatsApp OTP"}
              </button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default WhatsAppAuthModal;
