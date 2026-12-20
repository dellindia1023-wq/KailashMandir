import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  MapPin,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Save,
  Sun,
  Loader2,
  Pencil,
  Navigation,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import {
  fetchYatraGuideItems,
  seedDefaultYatraGuideItems,
  upsertYatraGuideItem,
  deleteYatraGuideItem,
  YATRA_CATEGORIES,
  type YatraCategory,
  type YatraGuideItem,
} from "@/lib/yatraGuide";
import {
  fetchPanchangOverride,
  getAgraDailyPanchang,
  upsertPanchangOverride,
} from "@/lib/panchang";

export const AdminYatraAndPanchangManager = () => {
  const { user } = useAuth();
  const todayPanchang = getAgraDailyPanchang();

  // Agra Yatra Guide CRUD State
  const [items, setItems] = useState<YatraGuideItem[]>([]);
  const [yatraLoading, setYatraLoading] = useState(true);
  const [savingItem, setSavingItem] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<YatraCategory>("Route & Distance");
  const [description, setDescription] = useState("");
  const [distanceKm, setDistanceKm] = useState("");
  const [travelTime, setTravelTime] = useState("");
  const [mapUrl, setMapUrl] = useState("");
  const [isActive, setIsActive] = useState(true);

  // Panchang Override State
  const [overrideDate, setOverrideDate] = useState(todayPanchang.dateIso);
  const [festivalNote, setFestivalNote] = useState("");
  const [specialMuhurat, setSpecialMuhurat] = useState("");
  const [overrideActive, setOverrideActive] = useState(true);
  const [savingOverride, setSavingOverride] = useState(false);

  const loadData = async () => {
    setYatraLoading(true);
    try {
      const [yatraRows, existingOvr] = await Promise.all([
        fetchYatraGuideItems(true),
        fetchPanchangOverride(overrideDate),
      ]);
      setItems(yatraRows);
      if (existingOvr) {
        setFestivalNote(existingOvr.festival_note || "");
        setSpecialMuhurat(existingOvr.special_muhurat || "");
        setOverrideActive(existingOvr.is_active !== false);
      }
    } finally {
      setYatraLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    void fetchPanchangOverride(overrideDate).then((ovr) => {
      if (ovr) {
        setFestivalNote(ovr.festival_note || "");
        setSpecialMuhurat(ovr.special_muhurat || "");
        setOverrideActive(ovr.is_active !== false);
      } else {
        setFestivalNote("");
        setSpecialMuhurat("");
        setOverrideActive(true);
      }
    });
  }, [overrideDate]);

  const resetForm = () => {
    setEditingId(null);
    setTitle("");
    setCategory("Route & Distance");
    setDescription("");
    setDistanceKm("");
    setTravelTime("");
    setMapUrl("");
    setIsActive(true);
  };

  const handleSaveYatraItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) {
      toast.error("Please enter Title and Description for the Yatra Guide item.");
      return;
    }

    setSavingItem(true);
    try {
      const order =
        editingId
          ? items.find((i) => i.id === editingId)?.sort_order || items.length + 1
          : items.length + 1;

      await upsertYatraGuideItem({
        id: editingId || undefined,
        title,
        category,
        description,
        distance_km: distanceKm,
        travel_time: travelTime,
        map_url: mapUrl,
        sort_order: order,
        is_active: isActive,
      });

      toast.success(editingId ? "Yatra Guide item updated!" : "Yatra Guide item added!");
      resetForm();
      await loadData();
    } catch (err: any) {
      toast.error(err?.message || "Failed to save Yatra Guide item.");
    } finally {
      setSavingItem(false);
    }
  };

  const handleEdit = (item: YatraGuideItem) => {
    setEditingId(item.id);
    setTitle(item.title);
    setCategory(item.category);
    setDescription(item.description);
    setDistanceKm(item.distance_km || "");
    setTravelTime(item.travel_time || "");
    setMapUrl(item.map_url || "");
    setIsActive(item.is_active);
  };

  const handleReorder = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= items.length) return;
    const currentItem = items[index];
    const swapItem = items[targetIdx];

    try {
      await Promise.all([
        upsertYatraGuideItem({ ...currentItem, sort_order: swapItem.sort_order }),
        upsertYatraGuideItem({ ...swapItem, sort_order: currentItem.sort_order }),
      ]);
      await loadData();
      toast.success("Order updated.");
    } catch (err: any) {
      toast.error(err?.message || "Could not reorder items.");
    }
  };

  const handleToggleActive = async (item: YatraGuideItem) => {
    try {
      await upsertYatraGuideItem({ ...item, is_active: !item.is_active });
      await loadData();
      toast.success(`Item ${!item.is_active ? "enabled" : "hidden"} on website.`);
    } catch (err: any) {
      toast.error(err?.message || "Could not update status.");
    }
  };

  const handleDelete = async (id: string) => {
    if (id.startsWith("seed-")) {
      toast.info("Click 'Seed Defaults into Database' first to customize seeded items.");
      return;
    }
    if (!confirm("Delete this Agra Yatra Guide item?")) return;
    try {
      await deleteYatraGuideItem(id);
      await loadData();
      toast.success("Item deleted.");
    } catch (err: any) {
      toast.error(err?.message || "Delete failed.");
    }
  };

  const handleSavePanchangOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!festivalNote.trim()) {
      toast.error("Enter a special festival or Panchang note (e.g. Shravan Somwar Special).");
      return;
    }
    setSavingOverride(true);
    try {
      await upsertPanchangOverride({
        override_date: overrideDate,
        festival_note: festivalNote,
        special_muhurat: specialMuhurat,
        is_active: overrideActive,
        updated_by: user?.id || null,
      });
      toast.success(`Admin Panchang Festival Note saved for ${overrideDate}!`);
    } catch (err: any) {
      toast.error(err?.message || "Could not save Panchang override.");
    } finally {
      setSavingOverride(false);
    }
  };

  const computedForSelectedDate = getAgraDailyPanchang(new Date(`${overrideDate}T10:00:00+05:30`));

  return (
    <div className="space-y-6">
      {/* 1. Dynamic Agra Panchang + Admin Festival Override */}
      <Card>
        <CardHeader>
          <CardTitle className="font-heading flex items-center gap-2">
            <Sun className="h-5 w-5 text-amber-500" />
            Agra Dynamic Panchang &amp; Festival Override
          </CardTitle>
          <CardDescription>
            Auto-calculated for Agra (27.1767° N, 78.0081° E, IST): {computedForSelectedDate.hinduMaas}, Vikram Samvat {computedForSelectedDate.vikramSamvat}, {computedForSelectedDate.tithi}, {computedForSelectedDate.nakshatra}, Sunrise {computedForSelectedDate.sunrise} / Sunset {computedForSelectedDate.sunset}.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSavePanchangOverride} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Target Date</Label>
              <Input
                type="date"
                value={overrideDate}
                onChange={(e) => setOverrideDate(e.target.value)}
                className="min-h-[44px]"
              />
            </div>

            <div className="space-y-1.5">
              <Label>Special Festival / Vrat Note *</Label>
              <Input
                placeholder="e.g. Shravan Somwar Special · Pradosh Vrat"
                value={festivalNote}
                onChange={(e) => setFestivalNote(e.target.value)}
                className="min-h-[44px]"
              />
            </div>

            <div className="space-y-1.5">
              <Label>Special Muhurat / Temple Note (Optional)</Label>
              <Input
                placeholder="e.g. Rudrabhishek Mahasankalp at 6:30 PM"
                value={specialMuhurat}
                onChange={(e) => setSpecialMuhurat(e.target.value)}
                className="min-h-[44px]"
              />
            </div>

            <div className="flex items-center justify-between rounded-xl border border-border px-4 py-2.5">
              <Label className="cursor-pointer">Display Festival Override on Website</Label>
              <Switch checked={overrideActive} onCheckedChange={setOverrideActive} />
            </div>

            <div className="md:col-span-2">
              <Button type="submit" disabled={savingOverride} className="min-h-[44px]">
                {savingOverride ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
                Save Panchang Override
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* 2. Dynamic Agra Yatra & Visitor Guide CMS Manager */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle className="font-heading flex items-center gap-2">
              <Navigation className="h-5 w-5 text-primary" />
              Agra Yatra Guide CMS Manager
            </CardTitle>
            <CardDescription>
              Add, edit, reorder, or toggle Agra Yatra routes, distances, parking &amp; etiquette shown in Devotee Dashboard and About/Visitor Info.
            </CardDescription>
          </div>
          {items.some((i) => i.id.startsWith("seed-")) && (
            <Button
              type="button"
              variant="outline"
              onClick={async () => {
                await seedDefaultYatraGuideItems();
                await loadData();
                toast.success("Default Agra Yatra items seeded into DB!");
              }}
            >
              Seed Defaults to Database
            </Button>
          )}
        </CardHeader>

        <CardContent className="space-y-6">
          {/* Add / Edit Form */}
          <form onSubmit={handleSaveYatraItem} className="rounded-2xl border border-border bg-muted/25 p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Title *</Label>
              <Input
                placeholder="e.g. Sikandra Tomb (Akbar Tomb)"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="min-h-[44px]"
              />
            </div>

            <div className="space-y-1.5">
              <Label>Category *</Label>
              <Select value={category} onValueChange={(v) => setCategory(v as YatraCategory)}>
                <SelectTrigger className="min-h-[44px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {YATRA_CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Distance (e.g. 3.5 km)</Label>
              <Input
                placeholder="e.g. 3.5 km"
                value={distanceKm}
                onChange={(e) => setDistanceKm(e.target.value)}
                className="min-h-[44px]"
              />
            </div>

            <div className="space-y-1.5">
              <Label>Travel Time (e.g. 10 mins)</Label>
              <Input
                placeholder="e.g. 10 mins"
                value={travelTime}
                onChange={(e) => setTravelTime(e.target.value)}
                className="min-h-[44px]"
              />
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <Label>Google Maps Direction URL (Optional)</Label>
              <Input
                placeholder="https://www.google.com/maps/..."
                value={mapUrl}
                onChange={(e) => setMapUrl(e.target.value)}
                className="min-h-[44px]"
              />
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <Label>Description *</Label>
              <Textarea
                rows={2}
                placeholder="Route details, landmarks, or pilgrim instructions..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div className="flex items-center gap-3">
              <Switch checked={isActive} onCheckedChange={setIsActive} />
              <Label>Visible to Devotees</Label>
            </div>

            <div className="flex flex-wrap gap-2 justify-end">
              {editingId && (
                <Button type="button" variant="outline" onClick={resetForm}>
                  Cancel Edit
                </Button>
              )}
              <Button type="submit" disabled={savingItem} className="min-h-[44px]">
                {savingItem ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4 mr-2" />
                )}
                {editingId ? "Update Item" : "Add Yatra Item"}
              </Button>
            </div>
          </form>

          {/* Items List */}
          {yatraLoading ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground py-4">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading guide items...
            </div>
          ) : (
            <div className="space-y-2.5">
              {items.map((item, idx) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-border bg-card p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline" className="text-[10px]">#{item.sort_order}</Badge>
                      <span className="font-heading font-semibold text-sm text-foreground">{item.title}</span>
                      <Badge className="text-[10px] bg-primary/10 text-primary border-primary/20">{item.category}</Badge>
                      {!item.is_active && <Badge variant="secondary" className="text-[10px]">Hidden</Badge>}
                    </div>
                    <p className="text-xs text-muted-foreground">{item.description}</p>
                    {(item.distance_km || item.travel_time) && (
                      <p className="text-[11px] font-medium text-primary">
                        <MapPin className="h-3 w-3 inline mr-1" />
                        {item.distance_km} {item.travel_time ? `· ${item.travel_time}` : ""}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      disabled={idx === 0}
                      onClick={() => void handleReorder(idx, -1)}
                      title="Move Up"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      disabled={idx === items.length - 1}
                      onClick={() => void handleReorder(idx, 1)}
                      title="Move Down"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </Button>
                    <Switch
                      checked={item.is_active}
                      onCheckedChange={() => void handleToggleActive(item)}
                      aria-label="Toggle visibility"
                    />
                    <Button type="button" size="icon" variant="ghost" onClick={() => handleEdit(item)} title="Edit">
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="text-destructive"
                      onClick={() => void handleDelete(item.id)}
                      title="Delete"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default AdminYatraAndPanchangManager;
