import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  Plus,
  Pencil,
  Trash2,
  Loader2,
  Copy,
  Ticket,
  RefreshCw,
} from "lucide-react";
import {
  buildCampaignCouponPayload,
  formatCouponBenefit,
  fromCampaignCouponRow,
  isMissingRelationError,
  normalizeCouponCode,
  type CouponDiscountType,
  type CouponRecord,
  type CouponScope,
} from "@/lib/coupons";

interface CouponFormState {
  code: string;
  title: string;
  description: string;
  discount_type: CouponDiscountType;
  discount_value: string;
  max_discount_amount: string;
  min_order_amount: string;
  applies_to: CouponScope;
  usage_limit: string;
  valid_from: string;
  valid_until: string;
  is_active: boolean;
}

const emptyForm: CouponFormState = {
  code: "",
  title: "",
  description: "",
  discount_type: "percentage",
  discount_value: "10",
  max_discount_amount: "",
  min_order_amount: "0",
  applies_to: "all",
  usage_limit: "",
  valid_from: "",
  valid_until: "",
  is_active: true,
};

function getCouponLifecycleStatus(coupon: CouponRecord): { label: string; variant: "default" | "secondary" | "destructive" | "outline" } {
  if (!coupon.is_active) return { label: "Inactive", variant: "secondary" };
  const now = new Date();
  if (coupon.valid_from && now < new Date(coupon.valid_from)) return { label: "Scheduled", variant: "outline" };
  if (coupon.valid_until && now > new Date(coupon.valid_until)) return { label: "Expired", variant: "destructive" };
  if (typeof coupon.usage_limit === "number" && coupon.usage_limit > 0 && coupon.used_count >= coupon.usage_limit) {
    return { label: "Limit Reached", variant: "destructive" };
  }
  return { label: "Active", variant: "default" };
}

export const AdminCouponsTable = () => {
  const { user } = useAuth();
  const [coupons, setCoupons] = useState<CouponRecord[]>([]);
  const [storageBackend, setStorageBackend] = useState<"coupons" | "campaigns">("coupons");
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState<CouponRecord | null>(null);
  const [form, setForm] = useState<CouponFormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [scopeFilter, setScopeFilter] = useState<string>("all");

  const loadCoupons = async () => {
    setLoading(true);
    try {
      const { data, error } = await (supabase.from("coupons" as any) as any)
        .select("*")
        .order("created_at", { ascending: false });

      if (!error) {
        setStorageBackend("coupons");
        setCoupons(((data || []) as CouponRecord[]).map((c) => ({ ...c, storage_source: "coupons" })));
        setLoading(false);
        return;
      }

      if (!isMissingRelationError(error)) {
        throw error;
      }

      // Dedicated `coupons` table hasn't been created yet — persist dynamically in existing `campaigns` table (`type = 'coupon_code'`)
      const { data: campData, error: campError } = await supabase
        .from("campaigns")
        .select("*")
        .eq("type", "coupon_code")
        .order("created_at", { ascending: false });

      if (campError) throw campError;
      setStorageBackend("campaigns");
      setCoupons(((campData || []) as any[]).map((row) => fromCampaignCouponRow(row)));
    } catch (error: any) {
      console.error("Load coupons error:", error);
      toast.error(error?.message || "Unable to load coupons");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadCoupons();
  }, []);

  const resetForm = () => {
    setEditingCoupon(null);
    setForm(emptyForm);
  };

  const openCreate = () => {
    resetForm();
    setDialogOpen(true);
  };

  const openEdit = (coupon: CouponRecord) => {
    setEditingCoupon(coupon);
    setForm({
      code: coupon.code || "",
      title: coupon.title || "",
      description: coupon.description || "",
      discount_type: coupon.discount_type || "percentage",
      discount_value: String(coupon.discount_value ?? 10),
      max_discount_amount: coupon.max_discount_amount ? String(coupon.max_discount_amount) : "",
      min_order_amount: coupon.min_order_amount ? String(coupon.min_order_amount) : "0",
      applies_to: coupon.applies_to || "all",
      usage_limit: coupon.usage_limit ? String(coupon.usage_limit) : "",
      valid_from: coupon.valid_from ? String(coupon.valid_from).slice(0, 10) : "",
      valid_until: coupon.valid_until ? String(coupon.valid_until).slice(0, 10) : "",
      is_active: coupon.is_active ?? true,
    });
    setDialogOpen(true);
  };

  const handleSave = async () => {
    const cleanCode = normalizeCouponCode(form.code);
    if (!cleanCode || cleanCode.length < 3) {
      toast.error("Coupon code must be at least 3 characters (letters/numbers)");
      return;
    }

    const duplicate = coupons.find((c) => c.id !== editingCoupon?.id && normalizeCouponCode(c.code) === cleanCode);
    if (duplicate) {
      toast.error(`Coupon code ${cleanCode} already exists`);
      return;
    }

    const discountValue = Number(form.discount_value);
    if (!Number.isFinite(discountValue) || discountValue <= 0) {
      toast.error("Discount value must be greater than 0");
      return;
    }
    if (form.discount_type === "percentage" && discountValue > 100) {
      toast.error("Percentage discount cannot exceed 100%");
      return;
    }

    if (form.valid_from && form.valid_until && new Date(form.valid_until) < new Date(form.valid_from)) {
      toast.error("End date cannot be earlier than start date");
      return;
    }

    setSaving(true);
    try {
      const normalizedInput = {
        code: cleanCode,
        title: form.title.trim() || null,
        description: form.description.trim() || null,
        discount_type: form.discount_type,
        discount_value: discountValue,
        max_discount_amount: form.max_discount_amount.trim() ? Number(form.max_discount_amount) : null,
        min_order_amount: form.min_order_amount.trim() ? Math.max(0, Number(form.min_order_amount)) : 0,
        applies_to: form.applies_to,
        usage_limit: form.usage_limit.trim() ? Math.max(1, parseInt(form.usage_limit, 10)) : null,
        valid_from: form.valid_from ? new Date(`${form.valid_from}T00:00:00+05:30`).toISOString() : null,
        valid_until: form.valid_until ? new Date(`${form.valid_until}T23:59:59+05:30`).toISOString() : null,
        is_active: form.is_active,
      };

      const useCampaignsStore =
        editingCoupon?.storage_source === "campaigns" || storageBackend === "campaigns";

      if (useCampaignsStore) {
        const campaignPayload = buildCampaignCouponPayload(normalizedInput, {
          ...(editingCoupon ? {} : { created_by: user?.id || null, used_count: 0 }),
        });

        if (editingCoupon) {
          const { error } = await supabase
            .from("campaigns")
            .update(campaignPayload as any)
            .eq("id", editingCoupon.id);
          if (error) throw error;
          toast.success(`Coupon ${cleanCode} updated`);
        } else {
          const { error } = await supabase
            .from("campaigns")
            .insert(campaignPayload as any);
          if (error) throw error;
          toast.success(`Coupon ${cleanCode} created`);
        }
      } else {
        const payload = {
          ...normalizedInput,
          updated_at: new Date().toISOString(),
        };

        if (editingCoupon) {
          const { error } = await (supabase.from("coupons" as any) as any)
            .update(payload)
            .eq("id", editingCoupon.id);
          if (error) throw error;
          toast.success(`Coupon ${cleanCode} updated`);
        } else {
          const { error } = await (supabase.from("coupons" as any) as any).insert({
            ...payload,
            created_by: user?.id || null,
          });
          if (error) throw error;
          toast.success(`Coupon ${cleanCode} created`);
        }
      }

      setDialogOpen(false);
      resetForm();
      void loadCoupons();
    } catch (error: any) {
      console.error("Save coupon error:", error);
      toast.error(error?.message || "Failed to save coupon");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (coupon: CouponRecord) => {
    const nextActive = !coupon.is_active;
    if (coupon.storage_source === "campaigns" || storageBackend === "campaigns") {
      const { error } = await supabase
        .from("campaigns")
        .update({
          is_active: nextActive,
          status: nextActive ? "running" : "paused",
          updated_at: new Date().toISOString(),
        })
        .eq("id", coupon.id);
      if (error) {
        toast.error("Unable to update coupon status");
        return;
      }
    } else {
      const { error } = await (supabase.from("coupons" as any) as any)
        .update({ is_active: nextActive, updated_at: new Date().toISOString() })
        .eq("id", coupon.id);
      if (error) {
        toast.error("Unable to update coupon status");
        return;
      }
    }
    toast.success(`Coupon ${coupon.code} ${nextActive ? "activated" : "deactivated"}`);
    void loadCoupons();
  };

  const handleDelete = async (coupon: CouponRecord) => {
    if (coupon.storage_source === "campaigns" || storageBackend === "campaigns") {
      const { error } = await supabase.from("campaigns").delete().eq("id", coupon.id);
      if (error) {
        toast.error("Failed to delete coupon");
        return;
      }
    } else {
      const { error } = await (supabase.from("coupons" as any) as any).delete().eq("id", coupon.id);
      if (error) {
        toast.error("Failed to delete coupon");
        return;
      }
    }
    toast.success(`Coupon ${coupon.code} deleted`);
    void loadCoupons();
  };

  const filteredCoupons = useMemo(() => {
    return coupons.filter((c) => {
      const matchesSearch =
        !searchTerm.trim() ||
        [c.code, c.title || "", c.description || ""].join(" ").toLowerCase().includes(searchTerm.toLowerCase());
      const matchesScope = scopeFilter === "all" || c.applies_to === scopeFilter;
      return matchesSearch && matchesScope;
    });
  }, [coupons, searchTerm, scopeFilter]);

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold font-heading flex items-center gap-2">
            <Ticket className="h-7 w-7 text-primary" />
            Coupon Codes
          </h1>
          <p className="text-muted-foreground mt-1">
            Create e-commerce style promo & discount codes for Puja bookings and Temple donations.
          </p>
        </div>

        <div className="flex gap-2">
          <Button variant="outline" onClick={() => void loadCoupons()}>
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
          <Dialog
            open={dialogOpen}
            onOpenChange={(open) => {
              setDialogOpen(open);
              if (!open) resetForm();
            }}
          >
            <DialogTrigger asChild>
              <Button onClick={openCreate} className="bg-gradient-saffron text-primary-foreground">
                <Plus className="h-4 w-4 mr-2" />
                New Coupon
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-xl max-h-[85vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle className="font-heading text-xl">
                  {editingCoupon ? `Edit Coupon (${editingCoupon.code})` : "Create Coupon Code"}
                </DialogTitle>
                <DialogDescription>
                  Devotees can apply this code during Puja Booking or Donation checkout.
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 mt-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label>Coupon Code *</Label>
                    <Input
                      value={form.code}
                      onChange={(e) => setForm({ ...form, code: normalizeCouponCode(e.target.value) })}
                      placeholder="e.g. SHIVRATRI15"
                      className="uppercase font-mono"
                    />
                  </div>
                  <div>
                    <Label>Display Title</Label>
                    <Input
                      value={form.title}
                      onChange={(e) => setForm({ ...form, title: e.target.value })}
                      placeholder="Mahashivratri Special Offer"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <Label>Discount Type</Label>
                    <Select
                      value={form.discount_type}
                      onValueChange={(v) => setForm({ ...form, discount_type: v as CouponDiscountType })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="percentage">Percentage (%)</SelectItem>
                        <SelectItem value="fixed">Flat Amount (₹)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>{form.discount_type === "percentage" ? "Discount % *" : "Flat Discount (₹) *"}</Label>
                    <Input
                      type="number"
                      min={1}
                      max={form.discount_type === "percentage" ? 100 : undefined}
                      value={form.discount_value}
                      onChange={(e) => setForm({ ...form, discount_value: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label>Max Cap (₹, optional)</Label>
                    <Input
                      type="number"
                      min={0}
                      disabled={form.discount_type === "fixed"}
                      value={form.max_discount_amount}
                      onChange={(e) => setForm({ ...form, max_discount_amount: e.target.value })}
                      placeholder="e.g. 500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <Label>Applies To</Label>
                    <Select
                      value={form.applies_to}
                      onValueChange={(v) => setForm({ ...form, applies_to: v as CouponScope })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All (Puja & Donation)</SelectItem>
                        <SelectItem value="puja">Puja Bookings Only</SelectItem>
                        <SelectItem value="donation">Donations Only</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Min Order (₹)</Label>
                    <Input
                      type="number"
                      min={0}
                      value={form.min_order_amount}
                      onChange={(e) => setForm({ ...form, min_order_amount: e.target.value })}
                      placeholder="0"
                    />
                  </div>
                  <div>
                    <Label>Total Usage Limit</Label>
                    <Input
                      type="number"
                      min={1}
                      value={form.usage_limit}
                      onChange={(e) => setForm({ ...form, usage_limit: e.target.value })}
                      placeholder="Unlimited"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label>Valid From (Optional)</Label>
                    <Input
                      type="date"
                      value={form.valid_from}
                      onChange={(e) => setForm({ ...form, valid_from: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label>Valid Until (Optional)</Label>
                    <Input
                      type="date"
                      value={form.valid_until}
                      onChange={(e) => setForm({ ...form, valid_until: e.target.value })}
                    />
                  </div>
                </div>

                <div>
                  <Label>Description / Terms (Optional)</Label>
                  <Textarea
                    rows={2}
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    placeholder="Valid on online puja bookings above ₹1,100"
                  />
                </div>

                <div className="flex items-center justify-between rounded-xl border border-border p-3 bg-muted/20">
                  <div>
                    <Label className="text-sm font-medium">Coupon Active</Label>
                    <p className="text-xs text-muted-foreground">Disable anytime without deleting usage history.</p>
                  </div>
                  <Switch checked={form.is_active} onCheckedChange={(val) => setForm({ ...form, is_active: val })} />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <Button variant="outline" onClick={() => setDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button onClick={handleSave} disabled={saving} className="bg-gradient-saffron text-primary-foreground">
                    {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
                    {editingCoupon ? "Update Coupon" : "Create Coupon"}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Search & Filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        <Input
          placeholder="Search coupon code or title..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="sm:max-w-xs"
        />
        <Select value={scopeFilter} onValueChange={setScopeFilter}>
          <SelectTrigger className="sm:w-52">
            <SelectValue placeholder="Filter scope" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Scopes</SelectItem>
            <SelectItem value="puja">Puja Bookings Only</SelectItem>
            <SelectItem value="donation">Donations Only</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {filteredCoupons.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-12 text-center text-muted-foreground">
          No coupons found. Click <strong>New Coupon</strong> to create your first discount code.
        </div>
      ) : (
        <div className="rounded-2xl border border-border overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Benefit</TableHead>
                <TableHead>Scope</TableHead>
                <TableHead>Min Order</TableHead>
                <TableHead>Usage</TableHead>
                <TableHead>Validity</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredCoupons.map((coupon) => {
                const status = getCouponLifecycleStatus(coupon);
                return (
                  <TableRow key={coupon.id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-primary">{coupon.code}</span>
                        <button
                          type="button"
                          onClick={() => {
                            void navigator.clipboard?.writeText(coupon.code);
                            toast.success(`Copied ${coupon.code}`);
                          }}
                          className="text-muted-foreground hover:text-foreground"
                          title="Copy code"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      {coupon.title && <p className="text-xs text-muted-foreground">{coupon.title}</p>}
                    </TableCell>
                    <TableCell className="font-semibold">{formatCouponBenefit(coupon)}</TableCell>
                    <TableCell className="capitalize text-xs">
                      <Badge variant="outline">{coupon.applies_to === "all" ? "Puja & Donation" : coupon.applies_to}</Badge>
                    </TableCell>
                    <TableCell>
                      {coupon.min_order_amount ? `₹${Number(coupon.min_order_amount).toLocaleString("en-IN")}` : "None"}
                    </TableCell>
                    <TableCell>
                      {coupon.used_count} / {coupon.usage_limit ?? "∞"}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {coupon.valid_until ? `Until ${String(coupon.valid_until).slice(0, 10)}` : "No expiry"}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Badge variant={status.variant}>{status.label}</Badge>
                        <Switch checked={coupon.is_active} onCheckedChange={() => void handleToggleActive(coupon)} />
                      </div>
                    </TableCell>
                    <TableCell className="text-right space-x-1">
                      <Button size="sm" variant="ghost" onClick={() => openEdit(coupon)} title="Edit coupon">
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button size="sm" variant="ghost" className="text-destructive" onClick={() => void handleDelete(coupon)} title="Delete coupon">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
};

export default AdminCouponsTable;
