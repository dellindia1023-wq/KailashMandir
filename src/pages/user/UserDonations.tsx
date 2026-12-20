import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { capitalize } from "@/lib/text";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { generateReceipt } from "@/lib/generateReceipt";
import { CreditCard, Calendar, IndianRupee, Heart, ArrowRight, Loader2, Download, MessageSquarePlus } from "lucide-react";
import { DevoteeExperienceDialog } from "@/components/DevoteeExperienceDialog";
import { fetchUserTestimonials } from "@/lib/devoteeTestimonials";
import { isConfirmedDonationStatus } from "@/pages/user/UserDashboardHome";

interface Donation {
  id: string; amount: number; tier: string; status: string; created_at: string; transaction_id: string | null; payment_method: string | null;
}

const UserDonations = () => {
  const { user } = useAuth();
  const [donations, setDonations] = useState<Donation[]>([]);
  const [loading, setLoading] = useState(true);
  const [reviewDonation, setReviewDonation] = useState<Donation | null>(null);
  const [reviewedDonationIds, setReviewedDonationIds] = useState<Set<string>>(new Set());

  const loadDonations = async () => {
    if (!user) return;
    const [donRes, userReviews] = await Promise.all([
      supabase.from("donations").select("id, amount, tier, status, transaction_id, payment_method, created_at").eq("user_id", user.id).order("created_at", { ascending: false }),
      fetchUserTestimonials(user.id).catch(() => []),
    ]);
    setDonations(donRes.data || []);
    setReviewedDonationIds(new Set(userReviews.map((r) => r.donation_id).filter(Boolean) as string[]));
    setLoading(false);
  };

  useEffect(() => {
    void loadDonations();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const formatDate = (d: string) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  const getTierColor = (t: string) => { switch(t) { case "seva": return "bg-green-100 text-green-700"; case "archana": return "bg-blue-100 text-blue-700"; case "abhishekam": return "bg-purple-100 text-purple-700"; case "mahadan": return "bg-gold/20 text-gold"; default: return "bg-muted text-muted-foreground"; } };
  const getStatusColor = (s: string) => { switch(s) { case "completed": return "bg-green-100 text-green-700"; case "pending": return "bg-yellow-100 text-yellow-700"; case "failed": return "bg-red-100 text-red-700"; default: return "bg-muted text-muted-foreground"; } };

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;

  if (donations.length === 0) {
    return (
      <Card className="rounded-3xl border border-border/70 text-center py-14 shadow-sm">
        <CardContent>
          <div className="w-14 h-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto mb-4">
            <CreditCard className="h-7 w-7" />
          </div>
          <h3 className="font-heading text-xl font-semibold mb-2">No Donations Yet</h3>
          <p className="text-muted-foreground max-w-md mx-auto mb-5">Support daily Annadan, temple maintenance, and sacred festivals.</p>
          <Link to="/dashboard/donate"><Button className="bg-gradient-saffron hover:opacity-90 text-primary-foreground">Make a Donation <ArrowRight className="ml-2 h-4 w-4" /></Button></Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-border/70 bg-card/80 p-5 shadow-xs">
        <div>
          <h2 className="font-heading text-2xl font-bold text-foreground">Donation & Seva History</h2>
          <p className="text-sm text-muted-foreground">Download official donation receipts and share your experience with the temple.</p>
        </div>
        <Link to="/dashboard/donate">
          <Button className="bg-gradient-saffron hover:opacity-90 text-primary-foreground">
            <Heart className="h-4 w-4 mr-2" />
            Make a Donation
          </Button>
        </Link>
      </div>

      {/* Summary */}
      {(() => {
        const confirmedList = donations.filter((d) => isConfirmedDonationStatus(d.status));
        const pendingList = donations.filter((d) => d.status === "pending");
        const confirmedTotal = confirmedList.reduce((s, d) => s + (Number(d.amount) || 0), 0);
        const pendingTotal = pendingList.reduce((s, d) => s + (Number(d.amount) || 0), 0);

        return (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card className="bg-gradient-to-br from-green-500/10 to-green-600/5 border-green-500/20">
              <CardContent className="p-4 text-center">
                <p className="text-sm text-muted-foreground mb-1">Completed</p>
                <p className="text-xl font-heading font-bold text-green-700">₹{confirmedTotal.toLocaleString("en-IN")}</p>
                <p className="text-xs text-muted-foreground">{confirmedList.length} confirmed</p>
              </CardContent>
            </Card>
            <Card className="bg-gradient-to-br from-yellow-500/10 to-yellow-600/5 border-yellow-500/20">
              <CardContent className="p-4 text-center">
                <p className="text-sm text-muted-foreground mb-1">Pending (Not Counted)</p>
                <p className="text-xl font-heading font-bold text-yellow-700">₹{pendingTotal.toLocaleString("en-IN")}</p>
                <p className="text-xs text-muted-foreground">{pendingList.length} awaiting payment</p>
              </CardContent>
            </Card>
            <Card className="bg-gradient-to-br from-gold/10 to-accent/5 border-gold/20">
              <CardContent className="p-4 text-center">
                <p className="text-sm text-muted-foreground mb-1">Total Contributed</p>
                <p className="text-xl font-heading font-bold text-gold">₹{confirmedTotal.toLocaleString("en-IN")}</p>
                <p className="text-xs text-muted-foreground">{confirmedList.length} paid offerings</p>
              </CardContent>
            </Card>
          </div>
        );
      })()}

      {/* List */}
      <div className="space-y-3">
        {donations.map((donation) => (
          <Card key={donation.id} className="hover:shadow-md transition-shadow">
            <CardContent className="p-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-4">
                  <div className="w-11 h-11 rounded-full bg-gold/20 flex items-center justify-center flex-shrink-0"><IndianRupee className="h-5 w-5 text-gold" /></div>
                  <div className="space-y-1">
                    <p className="font-heading font-semibold text-lg">₹{donation.amount.toLocaleString("en-IN")}</p>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1"><Calendar className="h-3 w-3" />{formatDate(donation.created_at)}</span>
                      {donation.transaction_id && <span className="font-mono">TXN: {donation.transaction_id.slice(0, 16)}…</span>}
                      {donation.payment_method && <span className="capitalize">{donation.payment_method}</span>}
                    </div>
                    <p className="text-xs text-muted-foreground">Receipt #{donation.id.slice(0, 8).toUpperCase()}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 sm:flex-col sm:items-end">
                  <Badge className={getTierColor(donation.tier)}>{capitalize(donation.tier)}</Badge>
                  <Badge className={getStatusColor(donation.status)}>{capitalize(donation.status)}</Badge>
                  {donation.status === "completed" && (
                    <div className="flex flex-wrap gap-1.5 justify-end">
                      <Button variant="ghost" size="sm" className="text-xs" onClick={async () => await generateReceipt({
                        type: "donation", id: donation.id, name: `${capitalize(donation.tier)} Donation`, date: formatDate(donation.created_at), amount: donation.amount,
                        details: { Tier: capitalize(donation.tier), "Transaction ID": donation.transaction_id || "—", "Payment Method": donation.payment_method || "—", Date: formatDate(donation.created_at) },
                      })}>
                        <Download className="h-3 w-3 mr-1" /> Receipt
                      </Button>
                      {reviewedDonationIds.has(donation.id) ? (
                        <Badge variant="outline" className="text-[11px] text-emerald-700 border-emerald-400">
                          Experience Shared ✓
                        </Badge>
                      ) : (
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-xs border-gold/50 text-primary hover:bg-gold/10"
                          onClick={() => setReviewDonation(donation)}
                        >
                          <MessageSquarePlus className="h-3 w-3 mr-1" /> Share Experience
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="text-center pt-2">
        <Link to="/dashboard/donate"><Button variant="outline" className="border-primary/30 text-primary hover:bg-primary/5"><Heart className="h-4 w-4 mr-2" />Make Another Donation</Button></Link>
      </div>

      <DevoteeExperienceDialog
        open={!!reviewDonation}
        onOpenChange={(open) => !open && setReviewDonation(null)}
        sourceType="donation"
        donationId={reviewDonation?.id || null}
        contextLabel={reviewDonation ? `${capitalize(reviewDonation.tier)} Donation (₹${reviewDonation.amount})` : undefined}
        onSubmitted={() => void loadDonations()}
      />
    </div>
  );
};

export default UserDonations;
