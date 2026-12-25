import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import {
  fetchMyDealerProfile,
  fetchPurchaseOrders,
  updatePurchaseOrderAsDealer,
  type PurchaseOrder,
  type TempleDealer,
} from "@/lib/inventoryPlatform";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  IndianRupee,
  Loader2,
  Package,
  Truck,
} from "lucide-react";

const DealerDashboard = () => {
  const { user } = useAuth();
  const [dealer, setDealer] = useState<TempleDealer | null>(null);
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [dispatchPo, setDispatchPo] = useState<PurchaseOrder | null>(null);
  const [invoiceNo, setInvoiceNo] = useState("");
  const [challanNote, setChallanNote] = useState("");
  const [expectedDate, setExpectedDate] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const [profile, poList] = await Promise.all([
        fetchMyDealerProfile(user.id),
        fetchPurchaseOrders(user.id),
      ]);
      setDealer(profile);
      setOrders(poList);
    } catch (err) {
      console.error(err);
      toast.error("Failed to load dealer workspace");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const stats = useMemo(() => {
    const requested = orders.filter((o) => o.status === "requested").length;
    const active = orders.filter((o) => o.status === "accepted" || o.status === "dispatched").length;
    const delivered = orders.filter((o) => o.status === "delivered").length;
    const totalSupplied = orders
      .filter((o) => o.status !== "cancelled")
      .reduce((sum, o) => sum + Number(o.total_amount || 0), 0);
    return { requested, active, delivered, totalSupplied };
  }, [orders]);

  const profileIncomplete = !dealer?.address || !dealer?.upi_id || !dealer?.phone;

  const handleQuickAccept = async (po: PurchaseOrder) => {
    setSubmitting(true);
    try {
      await updatePurchaseOrderAsDealer(po, { status: "accepted" });
      toast.success(`PO ${po.po_number} accepted`);
      void loadData();
    } catch (err: any) {
      toast.error(err?.message || "Failed to accept PO");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDispatchSubmit = async () => {
    if (!dispatchPo) return;
    setSubmitting(true);
    try {
      await updatePurchaseOrderAsDealer(dispatchPo, {
        status: "dispatched",
        invoice_number: invoiceNo,
        challan_note: challanNote,
        expected_delivery_date: expectedDate || dispatchPo.expected_delivery_date || undefined,
      });
      toast.success(`PO ${dispatchPo.po_number} marked Dispatched!`);
      setDispatchPo(null);
      setInvoiceNo("");
      setChallanNote("");
      void loadData();
    } catch (err: any) {
      toast.error(err?.message || "Failed to update dispatch");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Executive Welcome Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-900 via-[#154233] to-amber-900 text-white p-6 sm:p-8 shadow-xl border border-emerald-400/20">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="space-y-1.5">
            <Badge className="bg-amber-400/20 text-amber-200 border-amber-300/35">
              Official Temple Vendor Portal
            </Badge>
            <h1 className="font-heading text-2xl sm:text-3xl font-bold">
              {dealer?.firm_name || "Approved Temple Dealer"}
            </h1>
            <p className="text-sm text-emerald-100/85 max-w-xl">
              Manage Kailash Mahadev Mandir supply requests, dispatch challans, rate cards, and settlements directly in real time.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to="/dealer/orders">
              <Button className="bg-amber-400 hover:bg-amber-300 text-stone-950 font-semibold">
                <Truck className="h-4 w-4 mr-1.5" /> View All Orders
              </Button>
            </Link>
            <Link to="/dealer/catalog">
              <Button variant="outline" className="border-white/30 bg-white/10 text-white hover:bg-white/20">
                <Package className="h-4 w-4 mr-1.5" /> Supply Rate Card
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {profileIncomplete && (
        <Card className="border-amber-500/40 bg-amber-500/10">
          <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold">Complete your Dealer Firm &amp; Settlement Details</p>
                <p className="text-xs text-muted-foreground">
                  Add your store address, contact WhatsApp, and settlement UPI / bank details for faster temple payments.
                </p>
              </div>
            </div>
            <Link to="/dealer/profile">
              <Button size="sm" variant="outline" className="shrink-0">
                Complete Profile <ArrowRight className="h-3.5 w-3.5 ml-1" />
              </Button>
            </Link>
          </CardContent>
        </Card>
      )}

      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs text-muted-foreground font-medium">New PO Requests</p>
              <Clock className="h-4 w-4 text-amber-500" />
            </div>
            <p className="text-2xl font-bold font-heading mt-1">{stats.requested}</p>
            <p className="text-[11px] text-muted-foreground">Awaiting your acceptance</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs text-muted-foreground font-medium">Active / Dispatched</p>
              <Truck className="h-4 w-4 text-blue-500" />
            </div>
            <p className="text-2xl font-bold font-heading mt-1">{stats.active}</p>
            <p className="text-[11px] text-muted-foreground">In preparation or transit</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs text-muted-foreground font-medium">Delivered to Mandir</p>
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            </div>
            <p className="text-2xl font-bold font-heading mt-1">{stats.delivered}</p>
            <p className="text-[11px] text-muted-foreground">Verified by Temple Store</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs text-muted-foreground font-medium">Total Supply Value</p>
              <IndianRupee className="h-4 w-4 text-primary" />
            </div>
            <p className="text-2xl font-bold font-heading mt-1">
              ₹{Math.round(stats.totalSupplied).toLocaleString("en-IN")}
            </p>
            <p className="text-[11px] text-muted-foreground">{orders.length} Purchase Orders</p>
          </CardContent>
        </Card>
      </div>

      {/* Recent Purchase Orders Queue */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <div>
            <CardTitle className="font-heading">Active Temple Supply Requests</CardTitle>
            <CardDescription>Accept incoming POs and update dispatch invoice details</CardDescription>
          </div>
          <Link to="/dealer/orders">
            <Button variant="ghost" size="sm">View All</Button>
          </Link>
        </CardHeader>
        <CardContent className="space-y-3">
          {orders.length === 0 ? (
            <div className="text-center py-10 text-sm text-muted-foreground space-y-2">
              <Building2 className="h-8 w-8 mx-auto text-muted-foreground/60" />
              <p>No purchase orders assigned yet. Your approved categories: {(dealer?.categories || ["samagri"]).join(", ")}</p>
            </div>
          ) : (
            orders.slice(0, 6).map((po) => (
              <div key={po.id} className="rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-sm">{po.po_number}</span>
                    <Badge variant={po.status === "delivered" ? "default" : "secondary"}>
                      {po.status.toUpperCase()}
                    </Badge>
                    <Badge variant="outline" className="text-[10px]">
                      Payment: {po.payment_status.toUpperCase()}
                    </Badge>
                  </div>
                  <p className="text-sm font-medium">
                    {po.items.length} item(s) · ₹{Number(po.total_amount).toLocaleString("en-IN")}
                    {po.expected_delivery_date ? ` · Due ${po.expected_delivery_date}` : ""}
                  </p>
                  {po.admin_notes && (
                    <p className="text-xs text-muted-foreground">Temple Note: {po.admin_notes}</p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {po.status === "requested" && (
                    <Button size="sm" variant="outline" disabled={submitting} onClick={() => void handleQuickAccept(po)}>
                      Accept Order
                    </Button>
                  )}
                  {(po.status === "requested" || po.status === "accepted") && (
                    <Button
                      size="sm"
                      className="bg-emerald-600 hover:bg-emerald-700 text-white"
                      onClick={() => {
                        setDispatchPo(po);
                        setInvoiceNo(po.invoice_number || "");
                        setChallanNote(po.challan_note || "");
                        setExpectedDate(po.expected_delivery_date || "");
                      }}
                    >
                      <Truck className="h-3.5 w-3.5 mr-1" /> Mark Dispatched
                    </Button>
                  )}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Dialog open={Boolean(dispatchPo)} onOpenChange={(o) => !o && setDispatchPo(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Dispatch Order {dispatchPo?.po_number}</DialogTitle>
            <DialogDescription>Enter bill/invoice number and delivery note for Temple Store verification.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <Label>Invoice / Challan Number</Label>
              <Input value={invoiceNo} onChange={(e) => setInvoiceNo(e.target.value)} placeholder="e.g., INV-2026-441" />
            </div>
            <div>
              <Label>Delivery ETA / Driver / Vehicle Info</Label>
              <Input value={challanNote} onChange={(e) => setChallanNote(e.target.value)} placeholder="e.g., Gate 2 delivery by 9:30 AM" />
            </div>
            <div>
              <Label>Delivery Date</Label>
              <Input type="date" value={expectedDate} onChange={(e) => setExpectedDate(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDispatchPo(null)}>Cancel</Button>
            <Button onClick={handleDispatchSubmit} disabled={submitting}>
              {submitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Confirm Dispatch
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default DealerDashboard;
