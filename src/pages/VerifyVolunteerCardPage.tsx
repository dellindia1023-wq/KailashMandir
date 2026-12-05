import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEOHead from "@/components/SEOHead";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  QrCode,
  Search,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import {
  verifyVolunteerCardByCode,
  type VolunteerVerificationResult,
} from "@/lib/templeServices";

export default function VerifyVolunteerCardPage() {
  const { code } = useParams<{ code?: string }>();
  const navigate = useNavigate();

  const [inputCode, setInputCode] = useState(code || "");
  const [loading, setLoading] = useState(Boolean(code));
  const [result, setResult] = useState<VolunteerVerificationResult | null>(null);

  const runVerification = useCallback(async (lookupCode: string) => {
    const clean = lookupCode.trim();
    if (!clean) return;
    setLoading(true);
    try {
      const res = await verifyVolunteerCardByCode(clean);
      setResult(res);
    } catch (err) {
      console.error("Failed to verify volunteer card:", err);
      setResult(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (code) {
      setInputCode(code);
      void runVerification(code);
    }
  }, [code, runVerification]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = inputCode.trim().toUpperCase();
    if (!clean) return;
    navigate(`/verify-volunteer/${encodeURIComponent(clean)}`);
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <SEOHead
        title="Verify Temple Volunteer Seva ID Card | Kailash Mahadev Temple Agra"
        description="Official live verification portal for Kailash Mahadev Mandir Agra Volunteer Seva ID Cards."
        canonical={code ? `/verify-volunteer/${encodeURIComponent(code)}` : "/verify-volunteer"}
        breadcrumbLabel="Verify Volunteer Card"
      />
      <Header />

      <main className="flex-1 pt-24 pb-16">
        <div className="container mx-auto px-4 max-w-2xl space-y-6">
          <div>
            <Link
              to="/services/volunteer-registration"
              className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary mb-4"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Volunteer Registration
            </Link>
            <Badge className="mb-3 bg-primary/10 text-primary border-primary/20">
              <QrCode className="h-3.5 w-3.5 mr-1.5" />
              Live Registry Verification
            </Badge>
            <h1 className="font-heading text-3xl font-bold text-foreground">
              Verify Volunteer Seva ID Card
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Scan the QR code on a Volunteer ID Card or enter the Card Number below to verify real-time authorization with Kailash Mahadev Mandir.
            </p>
          </div>

          <Card>
            <CardContent className="pt-6">
              <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
                <Input
                  value={inputCode}
                  onChange={(e) => setInputCode(e.target.value)}
                  placeholder="Enter Card ID (e.g. KMT-SEVA-2026-XXXXX)"
                  className="font-mono uppercase"
                />
                <Button
                  type="submit"
                  disabled={loading || !inputCode.trim()}
                  className="bg-gradient-saffron text-primary-foreground shrink-0"
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Search className="h-4 w-4 mr-2" />
                  )}
                  Verify Card
                </Button>
              </form>
            </CardContent>
          </Card>

          {loading ? (
            <Card>
              <CardContent className="py-12 flex flex-col items-center gap-3 text-muted-foreground">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
                <p className="text-sm">Verifying against live temple database...</p>
              </CardContent>
            </Card>
          ) : result ? (
            <Card
              className={
                result.valid
                  ? "border-emerald-500/40 shadow-lg"
                  : result.found
                    ? "border-amber-500/40 shadow-md"
                    : "border-destructive/40"
              }
            >
              <CardHeader className="pb-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    {result.valid ? (
                      <CheckCircle2 className="h-9 w-9 text-emerald-600 shrink-0" />
                    ) : result.found ? (
                      <AlertTriangle className="h-9 w-9 text-amber-600 shrink-0" />
                    ) : (
                      <XCircle className="h-9 w-9 text-destructive shrink-0" />
                    )}
                    <div>
                      <CardTitle className="font-heading text-xl">
                        {result.valid
                          ? "Verified Active Volunteer"
                          : result.verification_status === "pending_approval"
                            ? "Pending Temple Approval"
                            : result.verification_status === "disabled"
                              ? "Card Temporarily Disabled"
                              : result.verification_status === "expired"
                                ? "Card Expired"
                                : result.verification_status === "revoked"
                                  ? "Card Revoked"
                                  : "Card Not Found"}
                      </CardTitle>
                      <CardDescription>
                        {result.temple_name} · {result.issuing_authority}
                      </CardDescription>
                    </div>
                  </div>
                  <Badge variant={result.valid ? "default" : "destructive"}>
                    {result.verification_status.replace("_", " ").toUpperCase()}
                  </Badge>
                </div>
              </CardHeader>

              {result.found ? (
                <CardContent className="space-y-4">
                  <div className="flex items-center gap-4 p-4 rounded-xl bg-muted/50 border border-border">
                    <div className="h-16 w-16 rounded-full border-2 border-primary/30 bg-background overflow-hidden flex items-center justify-center shrink-0">
                      {result.photo_url ? (
                        <img
                          src={result.photo_url}
                          alt={result.full_name || "Volunteer"}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <ShieldCheck className="h-7 w-7 text-primary" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="font-heading text-lg font-bold text-foreground">
                        {result.full_name}
                      </p>
                      <p className="text-sm text-primary font-medium">
                        {result.seva_role || result.offering_title || "Temple Seva Volunteer"}
                      </p>
                      <p className="font-mono text-xs text-muted-foreground mt-0.5">
                        Card ID: {result.card_number}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                    <div className="rounded-lg border border-border p-3">
                      <span className="text-muted-foreground block">Valid From</span>
                      <span className="font-semibold">{result.valid_from || "On Issue"}</span>
                    </div>
                    <div className="rounded-lg border border-border p-3">
                      <span className="text-muted-foreground block">Valid Until</span>
                      <span className="font-semibold">{result.valid_until || "Lifetime Seva"}</span>
                    </div>
                    <div className="rounded-lg border border-border p-3 col-span-2 sm:col-span-1">
                      <span className="text-muted-foreground block">Authorized By</span>
                      <span className="font-semibold">{result.signatory_name}</span>
                    </div>
                  </div>
                </CardContent>
              ) : (
                <CardContent>
                  <div className="rounded-xl bg-destructive/5 border border-destructive/20 p-4 flex items-start gap-3 text-sm text-muted-foreground">
                    <ShieldAlert className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
                    <p>
                      No active or registered Seva Card matched ID{" "}
                      <strong className="font-mono text-foreground">{result.card_number || inputCode}</strong>. Please double-check the number or contact the Kailash Mahadev Temple office.
                    </p>
                  </div>
                </CardContent>
              )}
            </Card>
          ) : null}
        </div>
      </main>

      <Footer />
    </div>
  );
}
