import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { fetchMyDealerProfile, updateMyDealerProfile } from "@/lib/inventoryPlatform";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Building2, Loader2, Save } from "lucide-react";

const DealerProfile = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    firm_name: "",
    contact_name: "",
    phone: "",
    whatsapp: "",
    city: "Agra",
    address: "",
    categories: "samagri, flowers",
    gst_number: "",
    pan_number: "",
    upi_id: "",
    bank_details: "",
  });

  useEffect(() => {
    if (!user?.id) return;
    setLoading(true);
    void fetchMyDealerProfile(user.id).then((d) => {
      if (d) {
        setForm({
          firm_name: d.firm_name || "",
          contact_name: d.contact_name || "",
          phone: d.phone || "",
          whatsapp: d.whatsapp || "",
          city: d.city || "Agra",
          address: d.address || "",
          categories: (d.categories || ["samagri"]).join(", "),
          gst_number: d.gst_number || "",
          pan_number: d.pan_number || "",
          upi_id: d.upi_id || "",
          bank_details: d.bank_details || "",
        });
      }
      setLoading(false);
    });
  }, [user?.id]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id) return;
    setSaving(true);
    try {
      await updateMyDealerProfile(user.id, {
        firm_name: form.firm_name.trim(),
        contact_name: form.contact_name.trim() || null,
        phone: form.phone.trim() || null,
        whatsapp: form.whatsapp.trim() || null,
        city: form.city.trim() || "Agra",
        address: form.address.trim() || null,
        categories: form.categories
          .split(",")
          .map((c) => c.trim().toLowerCase())
          .filter(Boolean),
        gst_number: form.gst_number.trim() || null,
        pan_number: form.pan_number.trim() || null,
        upi_id: form.upi_id.trim() || null,
        bank_details: form.bank_details.trim() || null,
      });
      toast.success("Dealer firm profile updated!");
    } catch (err: any) {
      toast.error(err?.message || "Failed to update firm profile");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-16"><Loader2 className="h-7 w-7 animate-spin text-primary" /></div>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-heading flex items-center gap-2">
          <Building2 className="h-5 w-5 text-emerald-600" />
          Dealer Firm &amp; Settlement Profile
        </CardTitle>
        <CardDescription>Keep your GST, UPI/Bank, and contact details updated for temple purchase orders</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label>Firm / Business Name *</Label>
              <Input value={form.firm_name} onChange={(e) => setForm({ ...form, firm_name: e.target.value })} required />
            </div>
            <div>
              <Label>Authorized Contact Name</Label>
              <Input value={form.contact_name} onChange={(e) => setForm({ ...form, contact_name: e.target.value })} />
            </div>
            <div>
              <Label>Phone</Label>
              <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div>
              <Label>WhatsApp Number</Label>
              <Input value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} />
            </div>
            <div>
              <Label>City</Label>
              <Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
            </div>
            <div>
              <Label>Supply Categories</Label>
              <Input value={form.categories} onChange={(e) => setForm({ ...form, categories: e.target.value })} />
            </div>
            <div>
              <Label>GSTIN</Label>
              <Input value={form.gst_number} onChange={(e) => setForm({ ...form, gst_number: e.target.value })} />
            </div>
            <div>
              <Label>Settlement UPI ID</Label>
              <Input value={form.upi_id} onChange={(e) => setForm({ ...form, upi_id: e.target.value })} placeholder="name@upi" />
            </div>
          </div>
          <div>
            <Label>Warehouse / Shop Address</Label>
            <Textarea rows={2} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          </div>
          <div>
            <Label>Bank Account Details (A/C No, IFSC, Bank Name)</Label>
            <Textarea rows={2} value={form.bank_details} onChange={(e) => setForm({ ...form, bank_details: e.target.value })} />
          </div>
          <Button type="submit" disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
            Save Firm Profile
          </Button>
        </form>
      </CardContent>
    </Card>
  );
};

export default DealerProfile;
