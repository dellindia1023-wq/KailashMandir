import { useEffect, useMemo, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { capitalize } from "@/lib/text";
import { exportToCsv } from "@/lib/exportCsv";
import {
  fetchAllDealers,
  fetchInventoryLedger,
  fetchPurchaseOrders,
  createPurchaseOrder,
  receivePurchaseOrderAsAdmin,
  recordInventoryMovement,
  type InventoryTransaction,
  type InventoryTxType,
  type PurchaseOrder,
  type PurchaseOrderLineItem,
  type TempleDealer,
} from "@/lib/inventoryPlatform";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  ClipboardList,
  Download,
  IndianRupee,
  Loader2,
  Package,
  PackageCheck,
  Pencil,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
  Truck,
} from "lucide-react";

interface SamagriItem {
  id: string;
  item_name: string;
  description: string | null;
  category: string;
  unit: string;
  current_stock: number;
  min_stock_level: number;
  price_per_unit: number;
  supplier: string | null;
  is_active: boolean;
  last_restocked_at: string | null;
  created_at: string;
}

const categories = ["general", "flowers", "incense", "oils", "grains", "cloth", "utensils", "other"];
const units = ["pcs", "kg", "gm", "litre", "ml", "packet", "bundle", "box"];
const departments = ["Garbhagriha / Sanctum", "Bhogshala / Prasad", "Shringar & Vastra", "Mandir Maintenance", "Store Room"];

const emptyForm = {
  item_name: "",
  description: "",
  category: "general",
  unit: "pcs",
  current_stock: 0,
  min_stock_level: 5,
  price_per_unit: 0,
  supplier: "",
};

const AdminInventory = () => {
  const { user } = useAuth();
  const outletCtx = useOutletContext<{ isSuperAdmin?: boolean }>() || {};
  const isSuperAdmin = Boolean(outletCtx.isSuperAdmin);

  const [items, setItems] = useState<SamagriItem[]>([]);
  const [ledger, setLedger] = useState<InventoryTransaction[]>([]);
  const [dealers, setDealers] = useState<TempleDealer[]>([]);
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState("all");

  // Add/Edit SKU dialog
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<SamagriItem | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  // Stock Movement (Inward / Issue / Wastage) Dialog
  const [moveDialog, setMoveDialog] = useState<{
    open: boolean;
    item: SamagriItem | null;
    txType: InventoryTxType;
    quantity: string;
    department: string;
    referenceNo: string;
    notes: string;
  }>({
    open: false,
    item: null,
    txType: "inward",
    quantity: "",
    department: departments[0],
    referenceNo: "",
    notes: "",
  });
  const [movingStock, setMovingStock] = useState(false);

  // Purchase Order Dialog
  const [poDialogOpen, setPoDialogOpen] = useState(false);
  const [poDealerId, setPoDealerId] = useState("");
  const [poExpectedDate, setPoExpectedDate] = useState("");
  const [poNotes, setPoNotes] = useState("");
  const [poLines, setPoLines] = useState<PurchaseOrderLineItem[]>([]);
  const [poSelectedItemId, setPoSelectedItemId] = useState("");
  const [poSelectedQty, setPoSelectedQty] = useState("10");
  const [poSelectedPrice, setPoSelectedPrice] = useState("");
  const [creatingPo, setCreatingPo] = useState(false);
  const [receivingPoId, setReceivingPoId] = useState<string | null>(null);

  const loadAllInventoryData = async () => {
    setLoading(true);
    try {
      const [itemsRes, txList, dealerList, poList] = await Promise.all([
        supabase.from("pooja_samagri").select("*").order("item_name"),
        fetchInventoryLedger().catch(() => []),
        fetchAllDealers().catch(() => []),
        fetchPurchaseOrders().catch(() => []),
      ]);
      if (itemsRes.error) throw itemsRes.error;
      setItems((itemsRes.data || []) as SamagriItem[]);
      setLedger(txList);
      setDealers(dealerList);
      setOrders(poList);
    } catch (err) {
      console.error(err);
      toast.error("Failed to load enterprise inventory");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAllInventoryData();
  }, []);

  const handleSave = async () => {
    if (!form.item_name.trim()) {
      toast.error("Item name is required");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        item_name: form.item_name.trim(),
        description: form.description.trim() || null,
        category: form.category,
        unit: form.unit,
        current_stock: Number(form.current_stock),
        min_stock_level: Number(form.min_stock_level),
        price_per_unit: Number(form.price_per_unit),
        supplier: form.supplier.trim() || null,
      };

      if (editingItem) {
        const { error } = await supabase.from("pooja_samagri").update(payload).eq("id", editingItem.id);
        if (error) throw error;
        toast.success("Inventory SKU updated");
      } else {
        const { data: inserted, error } = await supabase
          .from("pooja_samagri")
          .insert(payload)
          .select()
          .single();
        if (error) throw error;
        if (inserted && Number(payload.current_stock) > 0) {
          await recordInventoryMovement({
            item: inserted,
            tx_type: "adjust",
            quantity: Number(payload.current_stock),
            department: "Opening Stock",
            notes: "Initial SKU opening balance",
            performed_by: user?.id || null,
          }).catch(() => null);
        }
        toast.success("Inventory SKU added");
      }

      setDialogOpen(false);
      setEditingItem(null);
      setForm(emptyForm);
      void loadAllInventoryData();
    } catch (error) {
      console.error(error);
      toast.error("Failed to save item");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: SamagriItem) => {
    if (!confirm(`Delete "${item.item_name}"?`)) return;
    const { error } = await supabase.from("pooja_samagri").delete().eq("id", item.id);
    if (error) {
      toast.error("Failed to delete SKU");
      return;
    }
    toast.success("SKU deleted");
    void loadAllInventoryData();
  };

  const openMovementDialog = (item: SamagriItem, txType: InventoryTxType) => {
    setMoveDialog({
      open: true,
      item,
      txType,
      quantity: "",
      department: txType === "inward" ? "Main Temple Store" : departments[0],
      referenceNo: "",
      notes: "",
    });
  };

  const handleSubmitMovement = async () => {
    if (!moveDialog.item) return;
    const qty = parseFloat(moveDialog.quantity);
    if (isNaN(qty) || qty <= 0 || qty > 50000) {
      toast.error("Enter a valid positive quantity");
      return;
    }
    if ((moveDialog.txType === "issue" || moveDialog.txType === "wastage") && qty > moveDialog.item.current_stock) {
      toast.error(`Cannot deduct more than available stock (${moveDialog.item.current_stock} ${moveDialog.item.unit})`);
      return;
    }
    setMovingStock(true);
    try {
      await recordInventoryMovement({
        item: moveDialog.item,
        tx_type: moveDialog.txType,
        quantity: qty,
        department: moveDialog.department,
        reference_no: moveDialog.referenceNo,
        notes: moveDialog.notes,
        performed_by: user?.id || null,
      });
      toast.success(
        `${moveDialog.txType === "inward" ? "Stock Inward" : moveDialog.txType === "issue" ? "Issued to Temple" : "Wastage Logged"} (${qty} ${moveDialog.item.unit})`
      );
      setMoveDialog((prev) => ({ ...prev, open: false }));
      void loadAllInventoryData();
    } catch (err: any) {
      toast.error(err?.message || "Failed to update inventory stock");
    } finally {
      setMovingStock(false);
    }
  };

  const handleAddPoLine = () => {
    const sku = items.find((i) => i.id === poSelectedItemId);
    const qty = Number(poSelectedQty);
    if (!sku || !qty || qty <= 0) {
      toast.error("Select an inventory item and quantity");
      return;
    }
    const unitPrice = poSelectedPrice !== "" ? Number(poSelectedPrice) : Number(sku.price_per_unit || 0);
    setPoLines((prev) => [
      ...prev,
      {
        item_id: sku.id,
        item_name: sku.item_name,
        unit: sku.unit,
        quantity: qty,
        unit_price: unitPrice,
        line_total: Number((qty * unitPrice).toFixed(2)),
      },
    ]);
    setPoSelectedItemId("");
    setPoSelectedQty("10");
    setPoSelectedPrice("");
  };

  const handleCreatePo = async () => {
    const dealer = activeDealers.find((d) => d.user_id === poDealerId);
    if (!dealer) {
      toast.error("Select an approved temple dealer");
      return;
    }
    if (poLines.length === 0) {
      toast.error("Add at least one item to the Purchase Order");
      return;
    }
    setCreatingPo(true);
    try {
      const po = await createPurchaseOrder({
        dealer_user_id: dealer.user_id,
        dealer_name: dealer.firm_name,
        items: poLines,
        expected_delivery_date: poExpectedDate || null,
        admin_notes: poNotes,
        created_by: user?.id || null,
      });
      toast.success(`PO ${po.po_number} issued to ${dealer.firm_name}`);
      setPoDialogOpen(false);
      setPoDealerId("");
      setPoExpectedDate("");
      setPoNotes("");
      setPoLines([]);
      void loadAllInventoryData();
    } catch (err: any) {
      toast.error(err?.message || "Failed to create Purchase Order");
    } finally {
      setCreatingPo(false);
    }
  };

  const handleReceivePo = async (po: PurchaseOrder, markPaid: boolean) => {
    setReceivingPoId(po.id);
    try {
      await receivePurchaseOrderAsAdmin(po, user?.id || null, markPaid);
      toast.success(`PO ${po.po_number} received & stock updated!`);
      void loadAllInventoryData();
    } catch (err: any) {
      toast.error(err?.message || "Failed to receive Purchase Order");
    } finally {
      setReceivingPoId(null);
    }
  };

  const filtered = useMemo(
    () =>
      items.filter((i) => {
        const q = search.toLowerCase();
        const matchSearch =
          i.item_name.toLowerCase().includes(q) ||
          (i.supplier?.toLowerCase().includes(q) ?? false) ||
          (i.description?.toLowerCase().includes(q) ?? false);
        const matchCat = filterCategory === "all" || i.category === filterCategory;
        return matchSearch && matchCat;
      }),
    [items, search, filterCategory]
  );

  const activeDealers = useMemo(() => dealers.filter((d) => d.is_active), [dealers]);
  const lowStockCount = useMemo(
    () => items.filter((i) => i.current_stock <= i.min_stock_level).length,
    [items]
  );
  const totalValuation = useMemo(
    () => items.reduce((sum, i) => sum + Number(i.current_stock || 0) * Number(i.price_per_unit || 0), 0),
    [items]
  );
  const openPoCount = useMemo(
    () => orders.filter((o) => o.status !== "delivered" && o.status !== "cancelled").length,
    [orders]
  );

  return (
    <div className="space-y-6">
      {/* Executive Inventory KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card className="border-primary/20">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground font-medium">Total Stock Valuation</p>
              <p className="text-xl sm:text-2xl font-bold font-heading flex items-center mt-0.5">
                <IndianRupee className="h-4 w-4 mr-0.5 text-primary" />
                {Math.round(totalValuation).toLocaleString("en-IN")}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">{items.length} Active SKUs</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
              <Package className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className={lowStockCount > 0 ? "border-destructive/40 bg-destructive/5" : "border-border"}>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground font-medium">Low Stock Alerts</p>
              <p className={`text-xl sm:text-2xl font-bold font-heading mt-0.5 ${lowStockCount > 0 ? "text-destructive" : ""}`}>
                {lowStockCount}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">Reorder threshold items</p>
            </div>
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${lowStockCount > 0 ? "bg-destructive/15 text-destructive" : "bg-muted text-muted-foreground"}`}>
              <AlertTriangle className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground font-medium">Open Purchase Orders</p>
              <p className="text-xl sm:text-2xl font-bold font-heading mt-0.5">{openPoCount}</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">{orders.length} total POs</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-600 flex items-center justify-center">
              <ShoppingCart className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground font-medium">Approved Dealers</p>
              <p className="text-xl sm:text-2xl font-bold font-heading mt-0.5">{activeDealers.length}</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">Super Admin verified</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-600 flex items-center justify-center">
              <Building2 className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="stock" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <TabsList className="w-full sm:w-auto overflow-x-auto justify-start">
            <TabsTrigger value="stock" className="gap-1.5">
              <Package className="h-4 w-4" /> Stock &amp; SKUs
            </TabsTrigger>
            <TabsTrigger value="orders" className="gap-1.5">
              <Truck className="h-4 w-4" /> Purchase Orders
              {openPoCount > 0 && <Badge variant="secondary" className="ml-1 px-1.5 h-5">{openPoCount}</Badge>}
            </TabsTrigger>
            <TabsTrigger value="ledger" className="gap-1.5">
              <ClipboardList className="h-4 w-4" /> Stock Ledger
            </TabsTrigger>
            <TabsTrigger value="dealers" className="gap-1.5">
              <Building2 className="h-4 w-4" /> Dealers ({activeDealers.length})
            </TabsTrigger>
          </TabsList>

          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => setPoDialogOpen(true)}>
              <ShoppingCart className="h-4 w-4 mr-1.5" /> Issue PO to Dealer
            </Button>
            <Button
              size="sm"
              onClick={() => {
                setEditingItem(null);
                setForm(emptyForm);
                setDialogOpen(true);
              }}
            >
              <Plus className="h-4 w-4 mr-1.5" /> Add SKU
            </Button>
          </div>
        </div>

        {/* TAB 1: STOCK & SKUS */}
        <TabsContent value="stock">
          <Card>
            <CardHeader>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <CardTitle className="font-heading">Temple Store &amp; Samagri Stock</CardTitle>
                  <CardDescription>
                    Track inward receipts, daily sanctum/bhogshala issues, wastage &amp; minimum reorder alerts
                  </CardDescription>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={filtered.length === 0}
                  onClick={() => {
                    exportToCsv(
                      `temple-inventory-${new Date().toISOString().slice(0, 10)}.csv`,
                      ["Item Name", "Category", "Current Stock", "Unit", "Min Level", "Rate (INR)", "Valuation (INR)", "Supplier"],
                      filtered.map((i) => [
                        i.item_name,
                        i.category,
                        String(i.current_stock),
                        i.unit,
                        String(i.min_stock_level),
                        String(i.price_per_unit),
                        String((Number(i.current_stock) * Number(i.price_per_unit)).toFixed(2)),
                        i.supplier || "",
                      ])
                    );
                  }}
                >
                  <Download className="h-4 w-4 mr-1.5" /> Export CSV
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 mb-4">
                <div className="relative flex-1 max-w-sm w-full">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search SKU, supplier, location..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-9"
                  />
                </div>
                <Select value={filterCategory} onValueChange={setFilterCategory}>
                  <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Categories</SelectItem>
                    {categories.map((c) => (
                      <SelectItem key={c} value={c}>{capitalize(c)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Badge variant="outline">{filtered.length} items</Badge>
              </div>

              {loading ? (
                <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
              ) : (
                <div className="border rounded-lg overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Item / Location</TableHead>
                        <TableHead>Category</TableHead>
                        <TableHead>Stock</TableHead>
                        <TableHead>Min</TableHead>
                        <TableHead>Value (₹)</TableHead>
                        <TableHead>Supplier</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filtered.map((item) => {
                        const isLow = item.current_stock <= item.min_stock_level;
                        const val = Number(item.current_stock) * Number(item.price_per_unit || 0);
                        return (
                          <TableRow key={item.id} className={isLow ? "bg-destructive/5" : ""}>
                            <TableCell className="font-medium">
                              <div>{item.item_name}</div>
                              {item.description && (
                                <p className="text-xs text-muted-foreground">{item.description}</p>
                              )}
                            </TableCell>
                            <TableCell><Badge variant="secondary">{item.category}</Badge></TableCell>
                            <TableCell>
                              <span className={isLow ? "text-destructive font-semibold" : "font-medium"}>
                                {item.current_stock} {item.unit}
                              </span>
                              {isLow && <AlertTriangle className="inline h-3.5 w-3.5 ml-1 text-destructive" />}
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">
                              {item.min_stock_level} {item.unit}
                            </TableCell>
                            <TableCell className="font-medium text-sm">
                              ₹{Math.round(val).toLocaleString("en-IN")}
                              <p className="text-[10px] text-muted-foreground">@ ₹{Number(item.price_per_unit).toFixed(2)}</p>
                            </TableCell>
                            <TableCell className="text-sm">{item.supplier || "—"}</TableCell>
                            <TableCell>
                              <div className="flex items-center justify-end gap-1">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="h-7 px-2 text-xs text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
                                  onClick={() => openMovementDialog(item, "inward")}
                                >
                                  <ArrowDownLeft className="h-3.5 w-3.5 mr-0.5" /> Inward
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="h-7 px-2 text-xs text-amber-700 dark:text-amber-300 border-amber-500/30"
                                  onClick={() => openMovementDialog(item, "issue")}
                                >
                                  <ArrowUpRight className="h-3.5 w-3.5 mr-0.5" /> Issue
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7"
                                  onClick={() => {
                                    setEditingItem(item);
                                    setForm({
                                      item_name: item.item_name,
                                      description: item.description || "",
                                      category: item.category,
                                      unit: item.unit,
                                      current_stock: item.current_stock,
                                      min_stock_level: item.min_stock_level,
                                      price_per_unit: item.price_per_unit,
                                      supplier: item.supplier || "",
                                    });
                                    setDialogOpen(true);
                                  }}
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7 text-destructive"
                                  onClick={() => handleDelete(item)}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                      {filtered.length === 0 && (
                        <TableRow>
                          <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                            No items found
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 2: PURCHASE ORDERS */}
        <TabsContent value="orders">
          <Card>
            <CardHeader>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <CardTitle className="font-heading">Dealer Purchase Orders</CardTitle>
                  <CardDescription>
                    Issue supply orders to Super-Admin-verified dealers and receive dispatches directly into temple stock
                  </CardDescription>
                </div>
                <Button size="sm" onClick={() => setPoDialogOpen(true)}>
                  <Plus className="h-4 w-4 mr-1.5" /> New Purchase Order
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {orders.length === 0 ? (
                <div className="text-center py-10 text-sm text-muted-foreground">
                  No purchase orders yet. Assign an approved dealer first or issue a new PO above.
                </div>
              ) : (
                orders.map((po) => (
                  <div key={po.id} className="rounded-xl border p-4 space-y-3 bg-card">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-sm">{po.po_number}</span>
                          <Badge
                            variant={
                              po.status === "delivered"
                                ? "default"
                                : po.status === "dispatched"
                                ? "secondary"
                                : "outline"
                            }
                          >
                            {po.status.toUpperCase()}
                          </Badge>
                          <Badge variant={po.payment_status === "paid" ? "default" : "outline"} className="text-[10px]">
                            {po.payment_status.toUpperCase()}
                          </Badge>
                        </div>
                        <p className="text-sm font-medium mt-1">
                          Supplier: {po.dealer_name} · Total: ₹{Number(po.total_amount).toLocaleString("en-IN")}
                        </p>
                        {po.invoice_number && (
                          <p className="text-xs text-muted-foreground">
                            Invoice: {po.invoice_number} {po.challan_note ? `· ${po.challan_note}` : ""}
                          </p>
                        )}
                      </div>

                      {po.status !== "delivered" && po.status !== "cancelled" && (
                        <div className="flex flex-wrap gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={receivingPoId === po.id}
                            onClick={() => void handleReceivePo(po, false)}
                          >
                            {receivingPoId === po.id ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : <PackageCheck className="h-3.5 w-3.5 mr-1" />}
                            Receive Goods
                          </Button>
                          <Button
                            size="sm"
                            disabled={receivingPoId === po.id}
                            onClick={() => void handleReceivePo(po, true)}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                            Receive &amp; Mark Paid
                          </Button>
                        </div>
                      )}
                    </div>

                    <div className="rounded-lg bg-muted/40 p-2.5 text-xs space-y-1">
                      {po.items.map((line, idx) => (
                        <div key={idx} className="flex justify-between">
                          <span>{line.item_name} ({line.quantity} {line.unit})</span>
                          <span className="font-semibold">₹{Number(line.line_total).toLocaleString("en-IN")}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 3: STOCK MOVEMENT LEDGER */}
        <TabsContent value="ledger">
          <Card>
            <CardHeader>
              <CardTitle className="font-heading">Stock Movement &amp; Consumption Ledger</CardTitle>
              <CardDescription>Complete audit trail of inward receipts, sanctum issues, and wastage</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="border rounded-lg overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Item</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Qty Delta</TableHead>
                      <TableHead>Balance</TableHead>
                      <TableHead>Department / Ref</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {ledger.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                          No stock movements logged yet
                        </TableCell>
                      </TableRow>
                    ) : (
                      ledger.map((tx) => (
                        <TableRow key={tx.id}>
                          <TableCell className="text-xs text-muted-foreground">
                            {new Date(tx.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                          </TableCell>
                          <TableCell className="font-medium text-sm">{tx.item_name}</TableCell>
                          <TableCell>
                            <Badge variant={tx.quantity_delta >= 0 ? "default" : "secondary"} className="text-[10px]">
                              {tx.tx_type.toUpperCase()}
                            </Badge>
                          </TableCell>
                          <TableCell className={tx.quantity_delta >= 0 ? "text-emerald-600 font-semibold" : "text-amber-600 font-semibold"}>
                            {tx.quantity_delta >= 0 ? `+${tx.quantity_delta}` : tx.quantity_delta} {tx.unit}
                          </TableCell>
                          <TableCell className="text-sm">{tx.balance_after} {tx.unit}</TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {[tx.department, tx.reference_no, tx.notes].filter(Boolean).join(" · ") || "—"}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 4: APPROVED DEALERS */}
        <TabsContent value="dealers">
          <Card>
            <CardHeader>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <CardTitle className="font-heading">Approved Temple Dealers &amp; Vendors</CardTitle>
                  <CardDescription>
                    Dealers register as normal users and are promoted strictly by Super Admin in User Management
                  </CardDescription>
                </div>
                {isSuperAdmin && (
                  <Link to="/admin/users">
                    <Button size="sm" variant="outline">Manage / Promote Dealers</Button>
                  </Link>
                )}
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {dealers.map((d) => (
                  <div key={d.id} className="rounded-xl border p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="font-semibold text-base">{d.firm_name}</h4>
                        <p className="text-xs text-muted-foreground">
                          Contact: {d.contact_name || "—"} · {d.phone || "No phone"} · {d.city || "Agra"}
                        </p>
                      </div>
                      <Badge variant={d.is_active ? "default" : "secondary"}>
                        {d.is_active ? "Active" : "Paused"}
                      </Badge>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {d.categories.map((cat) => (
                        <Badge key={cat} variant="outline" className="text-[10px]">
                          {cat}
                        </Badge>
                      ))}
                    </div>
                    {(d.gst_number || d.upi_id) && (
                      <p className="text-xs text-muted-foreground">
                        {d.gst_number ? `GST: ${d.gst_number}` : ""} {d.upi_id ? `· UPI: ${d.upi_id}` : ""}
                      </p>
                    )}
                  </div>
                ))}
                {dealers.length === 0 && (
                  <p className="text-sm text-muted-foreground col-span-2 py-8 text-center">
                    No dealers onboarded yet. Super Admin can promote any registered devotee user to Dealer under User Management.
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Stock Movement Dialog */}
      <Dialog open={moveDialog.open} onOpenChange={(open) => !open && setMoveDialog((p) => ({ ...p, open: false }))}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {moveDialog.txType === "inward" ? "Stock Inward" : moveDialog.txType === "issue" ? "Issue Stock to Temple" : "Record Wastage"}: {moveDialog.item?.item_name}
            </DialogTitle>
            <DialogDescription>
              Current stock: {moveDialog.item?.current_stock} {moveDialog.item?.unit}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <Label>Action Type</Label>
              <Select
                value={moveDialog.txType}
                onValueChange={(v) => setMoveDialog((p) => ({ ...p, txType: v as InventoryTxType }))}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="inward">Inward / Restock (+)</SelectItem>
                  <SelectItem value="issue">Issue to Sanctum / Bhogshala (-)</SelectItem>
                  <SelectItem value="wastage">Spoilage / Wastage (-)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Quantity ({moveDialog.item?.unit}) *</Label>
              <Input
                type="number"
                min="0.01"
                step={moveDialog.item?.unit === "pcs" ? "1" : "0.01"}
                value={moveDialog.quantity}
                onChange={(e) => setMoveDialog((p) => ({ ...p, quantity: e.target.value }))}
                placeholder="Enter quantity"
                autoFocus
              />
            </div>
            <div>
              <Label>Department / Purpose</Label>
              <Select
                value={moveDialog.department}
                onValueChange={(v) => setMoveDialog((p) => ({ ...p, department: v }))}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Main Temple Store">Main Temple Store</SelectItem>
                  {departments.map((d) => (
                    <SelectItem key={d} value={d}>{d}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Challan / Slip Reference (Optional)</Label>
              <Input
                value={moveDialog.referenceNo}
                onChange={(e) => setMoveDialog((p) => ({ ...p, referenceNo: e.target.value }))}
                placeholder="e.g., CH-1042"
              />
            </div>
            <div>
              <Label>Notes (Optional)</Label>
              <Input
                value={moveDialog.notes}
                onChange={(e) => setMoveDialog((p) => ({ ...p, notes: e.target.value }))}
                placeholder="e.g., Morning Shringar Aarti requirement"
              />
            </div>
            <Button onClick={handleSubmitMovement} disabled={movingStock} className="w-full">
              {movingStock && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Confirm Stock Update
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Create Purchase Order Dialog */}
      <Dialog open={poDialogOpen} onOpenChange={setPoDialogOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Issue Purchase Order to Dealer</DialogTitle>
            <DialogDescription>Select a Super-Admin-verified dealer and add inventory line items.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label>Approved Dealer *</Label>
                <Select value={poDealerId} onValueChange={setPoDealerId}>
                  <SelectTrigger><SelectValue placeholder="Choose dealer..." /></SelectTrigger>
                  <SelectContent>
                    {activeDealers.map((d) => (
                      <SelectItem key={d.user_id} value={d.user_id}>{d.firm_name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Expected Delivery Date</Label>
                <Input type="date" value={poExpectedDate} onChange={(e) => setPoExpectedDate(e.target.value)} />
              </div>
            </div>

            <div className="rounded-lg border p-3 space-y-2 bg-muted/30">
              <Label className="text-xs font-semibold">Add Item to Order</Label>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <div className="sm:col-span-5">
                  <Select
                    value={poSelectedItemId}
                    onValueChange={(id) => {
                      setPoSelectedItemId(id);
                      const found = items.find((x) => x.id === id);
                      if (found) setPoSelectedPrice(String(found.price_per_unit || 0));
                    }}
                  >
                    <SelectTrigger><SelectValue placeholder="Select SKU" /></SelectTrigger>
                    <SelectContent>
                      {items.map((i) => (
                        <SelectItem key={i.id} value={i.id}>
                          {i.item_name} ({i.unit})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Input
                  type="number"
                  placeholder="Qty"
                  value={poSelectedQty}
                  onChange={(e) => setPoSelectedQty(e.target.value)}
                  className="sm:col-span-3"
                />
                <Input
                  type="number"
                  placeholder="Rate ₹"
                  value={poSelectedPrice}
                  onChange={(e) => setPoSelectedPrice(e.target.value)}
                  className="sm:col-span-2"
                />
                <Button type="button" size="sm" onClick={handleAddPoLine} className="sm:col-span-2">
                  Add
                </Button>
              </div>

              {poLines.length > 0 && (
                <div className="space-y-1 pt-2 border-t text-xs">
                  {poLines.map((l, idx) => (
                    <div key={idx} className="flex items-center justify-between gap-2">
                      <span>{l.item_name} × {l.quantity} {l.unit} @ ₹{l.unit_price}</span>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">₹{l.line_total.toLocaleString("en-IN")}</span>
                        <button
                          type="button"
                          className="text-destructive text-xs hover:underline"
                          onClick={() => setPoLines((p) => p.filter((_, i) => i !== idx))}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                  <div className="flex justify-between font-bold text-sm pt-1 border-t">
                    <span>Order Total</span>
                    <span>₹{poLines.reduce((s, l) => s + l.line_total, 0).toLocaleString("en-IN")}</span>
                  </div>
                </div>
              )}
            </div>

            <div>
              <Label>Instructions for Dealer (Optional)</Label>
              <Textarea
                rows={2}
                value={poNotes}
                onChange={(e) => setPoNotes(e.target.value)}
                placeholder="e.g., Deliver at Gate 2 Bhandar Griha before 10 AM"
              />
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setPoDialogOpen(false)}>Cancel</Button>
              <Button onClick={handleCreatePo} disabled={creatingPo || !poDealerId || poLines.length === 0}>
                {creatingPo && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Send Purchase Order
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      {/* Add/Edit SKU Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingItem ? "Edit Inventory SKU" : "Add New Inventory SKU"}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div>
              <Label>Item Name *</Label>
              <Input value={form.item_name} onChange={(e) => setForm({ ...form, item_name: e.target.value })} />
            </div>
            <div>
              <Label>SKU / Storage Location / Notes</Label>
              <Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="e.g., SKU-102 · Bhandar Shelf A" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Category</Label>
                <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {categories.map((c) => <SelectItem key={c} value={c}>{capitalize(c)}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Unit</Label>
                <Select value={form.unit} onValueChange={(v) => setForm({ ...form, unit: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {units.map((u) => <SelectItem key={u} value={u}>{u}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label>Current Stock</Label>
                <Input type="number" value={form.current_stock} onChange={(e) => setForm({ ...form, current_stock: Number(e.target.value) })} />
              </div>
              <div>
                <Label>Min Stock Level</Label>
                <Input type="number" value={form.min_stock_level} onChange={(e) => setForm({ ...form, min_stock_level: Number(e.target.value) })} />
              </div>
              <div>
                <Label>Price/Unit (₹)</Label>
                <Input type="number" value={form.price_per_unit} onChange={(e) => setForm({ ...form, price_per_unit: Number(e.target.value) })} />
              </div>
            </div>
            <div>
              <Label>Primary Supplier</Label>
              <Input value={form.supplier} onChange={(e) => setForm({ ...form, supplier: e.target.value })} />
            </div>
            <Button onClick={handleSave} disabled={saving} className="w-full">
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {editingItem ? "Update SKU" : "Add SKU"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminInventory;
