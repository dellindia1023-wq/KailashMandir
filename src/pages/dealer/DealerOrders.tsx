import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { fetchPurchaseOrders, updatePurchaseOrderAsDealer, type PurchaseOrder } from "@/lib/inventoryPlatform";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { Loader2, Printer, Truck } from "lucide-react";

const DealerOrders = () => {
  const { user } = useAuth();
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [dispatchPo, setDispatchPo] = useState<PurchaseOrder | null>(null);
  const [invoiceNo, setInvoiceNo] = useState("");
  const [challanNote, setChallanNote] = useState("");
  const [dealerNotes, setDealerNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const loadOrders = async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const list = await fetchPurchaseOrders(user.id);
      setOrders(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadOrders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const filtered = orders.filter((o) => filter === "all" || o.status === filter);

  const handleAccept = async (po: PurchaseOrder) => {
    setSaving(true);
    try {
      await updatePurchaseOrderAsDealer(po, { status: "accepted" });
      toast.success(`PO ${po.po_number} accepted`);
      void loadOrders();
    } catch (err: any) {
      toast.error(err?.message || "Could not accept PO");
    } finally {
      setSaving(false);
    }
  };

  const handleDispatch = async () => {
    if (!dispatchPo) return;
    setSaving(true);
    try {
      await updatePurchaseOrderAsDealer(dispatchPo, {
        status: "dispatched",
        invoice_number: invoiceNo,
        challan_note: challanNote,
        dealer_notes: dealerNotes,
      });
      toast.success(`PO ${dispatchPo.po_number} dispatched`);
      setDispatchPo(null);
      void loadOrders();
    } catch (err: any) {
      toast.error(err?.message || "Failed to update PO");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <CardTitle className="font-heading">Purchase Orders &amp; Dispatches</CardTitle>
            <CardDescription>Full history of Kailash Mahadev Mandir supply requests</CardDescription>
          </div>
          <Tabs value={filter} onValueChange={setFilter}>
            <TabsList>
              <TabsTrigger value="all">All</TabsTrigger>
              <TabsTrigger value="requested">Requested</TabsTrigger>
              <TabsTrigger value="accepted">Accepted</TabsTrigger>
              <TabsTrigger value="dispatched">Dispatched</TabsTrigger>
              <TabsTrigger value="delivered">Delivered</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {loading ? (
          <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
        ) : filtered.length === 0 ? (
          <p className="text-center py-10 text-sm text-muted-foreground">No purchase orders in this filter.</p>
        ) : (
          filtered.map((po) => (
            <div key={po.id} className="rounded-2xl border p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-sm">{po.po_number}</span>
                    <Badge>{po.status.toUpperCase()}</Badge>
                    <Badge variant="outline">{po.payment_status.toUpperCase()}</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    Created {new Date(po.created_at).toLocaleDateString("en-IN")}
                    {po.expected_delivery_date ? ` · Expected Delivery: ${po.expected_delivery_date}` : ""}
                    {po.invoice_number ? ` · Invoice: ${po.invoice_number}` : ""}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {po.status === "requested" && (
                    <Button size="sm" variant="outline" disabled={saving} onClick={() => void handleAccept(po)}>
                      Accept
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
                        setDealerNotes(po.dealer_notes || "");
                      }}
                    >
                      <Truck className="h-3.5 w-3.5 mr-1" /> Dispatch
                    </Button>
                  )}
                  <Button size="sm" variant="ghost" onClick={() => window.print()}>
                    <Printer className="h-3.5 w-3.5 mr-1" /> Print Slip
                  </Button>
                </div>
              </div>

              <div className="rounded-xl bg-muted/40 p-3 text-xs space-y-1">
                {po.items.map((item, idx) => (
                  <div key={idx} className="flex justify-between">
                    <span>{item.item_name} — {item.quantity} {item.unit} @ ₹{item.unit_price}</span>
                    <span className="font-semibold">₹{Number(item.line_total).toLocaleString("en-IN")}</span>
                  </div>
                ))}
                <div className="flex justify-between font-bold text-sm pt-2 border-t">
                  <span>Order Total</span>
                  <span>₹{Number(po.total_amount).toLocaleString("en-IN")}</span>
                </div>
              </div>
            </div>
          ))
        )}
      </CardContent>

      <Dialog open={Boolean(dispatchPo)} onOpenChange={(o) => !o && setDispatchPo(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Update Dispatch — {dispatchPo?.po_number}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <Label>Invoice / Bill Number</Label>
              <Input value={invoiceNo} onChange={(e) => setInvoiceNo(e.target.value)} />
            </div>
            <div>
              <Label>Challan / Vehicle Details</Label>
              <Input value={challanNote} onChange={(e) => setChallanNote(e.target.value)} />
            </div>
            <div>
              <Label>Notes for Temple Store</Label>
              <Input value={dealerNotes} onChange={(e) => setDealerNotes(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDispatchPo(null)}>Cancel</Button>
            <Button onClick={handleDispatch} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Save Dispatch
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
};

export default DealerOrders;
