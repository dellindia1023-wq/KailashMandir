import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { fetchMyDealerProfile, updateMyDealerProfile, type DealerRateEntry } from "@/lib/inventoryPlatform";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Loader2, Save } from "lucide-react";

const DealerCatalog = () => {
  const { user } = useAuth();
  const [skus, setSkus] = useState<Array<{ id: string; item_name: string; category: string; unit: string; price_per_unit: number }>>([]);
  const [rates, setRates] = useState<Record<string, { price: string; leadDays: string }>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    setLoading(true);
    void Promise.all([
      supabase.from("pooja_samagri").select("id, item_name, category, unit, price_per_unit").order("item_name"),
      fetchMyDealerProfile(user.id),
    ]).then(([skuRes, dealer]) => {
      if (!active) return;
      const list = skuRes.data || [];
      setSkus(list);
      const map: Record<string, { price: string; leadDays: string }> = {};
      (dealer?.rate_card || []).forEach((r) => {
        map[r.item_id] = { price: String(r.quoted_price), leadDays: String(r.lead_time_days) };
      });
      setRates(map);
      setLoading(false);
    });
    return () => { active = false; };
  }, [user?.id]);

  const handleSaveRates = async () => {
    if (!user?.id) return;
    setSaving(true);
    try {
      const rateCard: DealerRateEntry[] = skus
        .filter((s) => rates[s.id]?.price)
        .map((s) => ({
          item_id: s.id,
          item_name: s.item_name,
          unit: s.unit,
          quoted_price: Number(rates[s.id].price || s.price_per_unit),
          lead_time_days: Math.max(0, Number(rates[s.id].leadDays || 1)),
        }));
      await updateMyDealerProfile(user.id, { rate_card: rateCard });
      toast.success("Dealer supply rate card saved!");
    } catch (err: any) {
      toast.error(err?.message || "Failed to save rate card");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <CardTitle className="font-heading">Supply Rate Card &amp; Temple Catalog</CardTitle>
          <CardDescription>Quote your wholesale rates &amp; delivery lead times for Kailash Mandir inventory SKUs</CardDescription>
        </div>
        <Button onClick={handleSaveRates} disabled={saving || loading}>
          {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
          Save Quoted Rates
        </Button>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {skus.map((sku) => {
              const entry = rates[sku.id] || { price: "", leadDays: "1" };
              return (
                <div key={sku.id} className="rounded-xl border p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-sm">{sku.item_name}</p>
                      <p className="text-xs text-muted-foreground">Unit: {sku.unit} · Ref Price: ₹{sku.price_per_unit}</p>
                    </div>
                    <Badge variant="secondary">{sku.category}</Badge>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] text-muted-foreground">Your Rate (₹/{sku.unit})</label>
                      <Input
                        type="number"
                        placeholder={String(sku.price_per_unit)}
                        value={entry.price}
                        onChange={(e) =>
                          setRates((p) => ({
                            ...p,
                            [sku.id]: { ...entry, price: e.target.value },
                          }))
                        }
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-muted-foreground">Lead Time (Days)</label>
                      <Input
                        type="number"
                        value={entry.leadDays}
                        onChange={(e) =>
                          setRates((p) => ({
                            ...p,
                            [sku.id]: { ...entry, leadDays: e.target.value },
                          }))
                        }
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default DealerCatalog;
