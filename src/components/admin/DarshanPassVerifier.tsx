import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { QrCode, Search, CheckCircle2, Loader2, Users, Calendar, Clock } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import {
  checkInDarshanPass,
  isDarshanPassExpired,
  verifyDarshanPassByCode,
  type FestivalDarshanPass,
} from "@/lib/sevaPlatform";

export const DarshanPassVerifier = () => {
  const { user } = useAuth();
  const [code, setCode] = useState("");
  const [searching, setSearching] = useState(false);
  const [checkingIn, setCheckingIn] = useState(false);
  const [result, setResult] = useState<FestivalDarshanPass | null>(null);
  const [notFound, setNotFound] = useState(false);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    setSearching(true);
    setNotFound(false);
    try {
      const found = await verifyDarshanPassByCode(code);
      setResult(found);
      setNotFound(!found);
    } catch {
      setResult(null);
      setNotFound(true);
    } finally {
      setSearching(false);
    }
  };

  const handleCheckIn = async () => {
    if (!result || !user) return;
    setCheckingIn(true);
    try {
      const updated = await checkInDarshanPass(result.id, user.id);
      if (updated) setResult(updated);
      toast.success(`Devotee ${result.devotee_name} checked in at Temple Gate.`);
    } catch (err: any) {
      toast.error(err?.message || "Could not check in Darshan pass.");
    } finally {
      setCheckingIn(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-heading flex items-center gap-2">
          <QrCode className="h-5 w-5 text-primary" />
          Festival QR Darshan Pass Verifier
        </CardTitle>
        <CardDescription>
          Enter a Pass Code (or scanned QR code ID like KM-26-XXXXX) at the temple gate to verify and check in devotees.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <form onSubmit={handleLookup} className="flex flex-col sm:flex-row gap-2.5">
          <Input
            placeholder="Enter Pass Code (e.g. KM-26-A7F3K)"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            className="uppercase font-mono min-h-[44px]"
          />
          <Button type="submit" disabled={searching || !code.trim()} className="min-h-[44px] px-5 shrink-0">
            {searching ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Search className="h-4 w-4 mr-2" />}
            Verify Pass
          </Button>
        </form>

        {notFound && (
          <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-3.5 text-sm text-destructive">
            No Darshan Pass found matching <span className="font-mono font-bold">{code}</span>.
          </div>
        )}

        {result && (() => {
          const expired = isDarshanPassExpired(result.visit_date);
          return (
          <div className="rounded-2xl border border-amber-500/35 bg-amber-500/5 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge className="font-mono">{result.pass_code}</Badge>
                {expired ? (
                  <Badge variant="destructive">Expired (Valid only on {result.visit_date})</Badge>
                ) : (
                  <Badge
                    className={
                      result.status === "checked_in"
                        ? "bg-emerald-600 text-white"
                        : "bg-amber-600 text-white"
                    }
                  >
                    {result.status === "checked_in" ? "Checked In" : "Valid Entry Pass"}
                  </Badge>
                )}
              </div>
              <p className="font-heading font-bold text-base text-foreground">{result.festival_name}</p>
              <p className="text-sm text-foreground">
                Devotee: <span className="font-semibold">{result.devotee_name}</span>
                {result.phone ? ` · ${result.phone}` : ""}
              </p>
              <div className="flex flex-wrap gap-3 text-xs text-muted-foreground pt-0.5">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 text-primary" /> {result.visit_date}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-primary" /> {result.time_slot}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Users className="h-3.5 w-3.5 text-primary" /> {result.devotee_count} devotees
                </span>
              </div>
            </div>

            {expired ? (
              <Badge variant="outline" className="border-destructive text-destructive py-2 px-3">
                Pass Expired
              </Badge>
            ) : result.status !== "checked_in" ? (
              <Button
                type="button"
                onClick={handleCheckIn}
                disabled={checkingIn}
                className="min-h-[44px] bg-emerald-600 hover:bg-emerald-700 text-white shrink-0"
              >
                {checkingIn ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 mr-2" />
                )}
                Approve &amp; Check In
              </Button>
            ) : (
              <Badge variant="outline" className="border-emerald-500 text-emerald-600 py-2 px-3">
                Verified at Gate
              </Badge>
            )}
          </div>
          );
        })()}
      </CardContent>
    </Card>
  );
};

export default DarshanPassVerifier;
