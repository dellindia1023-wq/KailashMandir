import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  Plus,
  Pencil,
  Trash2,
  Loader2,
  Copy,
  Pause,
  Play,
  Eye,
  Archive,
  Image as ImageIcon,
  Monitor,
  Smartphone,
  RefreshCw,
} from "lucide-react";
import {
  Campaign,
  CampaignContent,
  CampaignCTA,
  DEFAULT_CAMPAIGN_ANALYTICS,
  buildSupabaseCampaignInsertPayload,
  buildSupabaseCampaignUpdatePayload,
  fromSupabaseCampaignRow,
  getCampaignValidationIssues,
  getEffectiveCampaignStatus,
  getLocationLabel,
  normalizeCampaignLocation,
  type CampaignStatus,
} from "@/lib/campaigns";
import CampaignRenderer from "@/components/campaigns/CampaignRenderer";

const ACTIVE_PLACEMENTS: Array<{ value: string; label: string; pageType: string; hint: string }> = [
  { value: "global.popup", label: "Global Website Pop-Up (Timed)", pageType: "*", hint: "Opens as a timed 15s popup across site" },
  { value: "homepage.top", label: "Homepage Top Banner", pageType: "home", hint: "Displayed on / below countdown" },
  { value: "pujas.hero", label: "Pujas Page Hero", pageType: "pujas", hint: "Displayed on /pujas" },
  { value: "donate.top", label: "Donations Page Top", pageType: "donate", hint: "Displayed on /donate" },
  { value: "events.top", label: "Events Page Top", pageType: "events", hint: "Displayed on /events" },
  { value: "blog.top", label: "Blogs Page Top", pageType: "blog", hint: "Displayed on /blogs" },
  { value: "knowledge.top", label: "Knowledge Hub Top", pageType: "knowledge", hint: "Displayed on /knowledge" },
  { value: "live-darshan.after-player", label: "Live Darshan Below Player", pageType: "live-darshan", hint: "Displayed on /live-darshan" },
];

const PLACEMENT_TO_PAGE_TYPE: Record<string, string> = Object.fromEntries(
  ACTIVE_PLACEMENTS.map((p) => [p.value, p.pageType])
);

const statusOptions: Array<{ value: CampaignStatus; label: string }> = [
  { value: "draft", label: "Draft" },
  { value: "scheduled", label: "Scheduled" },
  { value: "running", label: "Running" },
  { value: "paused", label: "Paused" },
  { value: "archived", label: "Archived" },
];

const typeOptions = ["Festival", "Donation", "Puja Promotion", "Announcement"];

function slugifyCampaignName(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function toDateInputValue(isoOrDate?: string | null): string {
  if (!isoOrDate) return "";
  const str = String(isoOrDate).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.slice(0, 10);
  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime()) ? "" : parsed.toISOString().slice(0, 10);
}

const defaultTargeting = {
  page_types: ["home"],
  url_contains: "",
  logged_in: "any",
  device: "any",
};

const defaultContent: CampaignContent = {
  headline: "",
  message: "",
  image_url: "",
  mobile_image_url: "",
  background_color: "",
  badge: "",
};

const defaultCTA: CampaignCTA = {
  id: "cta-1",
  label: "Learn More",
  url: "/pujas",
  type: "link",
  icon: "",
  open_new_tab: false,
  is_popup: false,
};

const STATUS_BADGE_CLASS: Record<string, string> = {
  running: "bg-emerald-600 text-white",
  scheduled: "bg-blue-600 text-white",
  draft: "bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30",
  paused: "bg-muted text-muted-foreground",
  expired: "bg-destructive/15 text-destructive border border-destructive/30",
  archived: "bg-muted text-muted-foreground opacity-75",
};

const AdminCampaignsTable = () => {
  const { user } = useAuth();
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [previewCampaign, setPreviewCampaign] = useState<Campaign | null>(null);
  const [editingCampaign, setEditingCampaign] = useState<Campaign | null>(null);
  const [slugTouched, setSlugTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [previewViewport, setPreviewViewport] = useState<"desktop" | "mobile">("desktop");

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [placementFilter, setPlacementFilter] = useState("all");
  const [selectedCampaignIds, setSelectedCampaignIds] = useState<string[]>([]);

  const [form, setForm] = useState<Partial<Campaign>>({
    name: "",
    slug: "",
    description: "",
    type: "Announcement",
    status: "draft",
    priority: 50,
    start_date: "",
    end_date: "",
    is_active: true,
    locations: ["homepage.top"],
    targeting_rules: defaultTargeting,
    content: defaultContent,
    ctas: [defaultCTA],
    analytics: DEFAULT_CAMPAIGN_ANALYTICS,
  });

  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const [imageUploading, setImageUploading] = useState(false);

  const loadCampaigns = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("campaigns")
      .select("*")
      .order("priority", { ascending: true });

    if (error) {
      toast.error("Unable to load campaigns");
    } else {
      const visibleRows = (data || []).filter((row: any) => !["coupon_code", "puja_slot_config", "puja_slot_lock"].includes(String(row.type || "").toLowerCase()));
      setCampaigns(visibleRows.map((row) => fromSupabaseCampaignRow(row as any)) as Campaign[]);
    }
    setLoading(false);
  };

  useEffect(() => {
    void loadCampaigns();
  }, []);

  const uploadCampaignImage = async (file: File | undefined) => {
    if (!file) return;
    setImageUploading(true);
    try {
      const fileExt = file.name.split(".").pop() || "jpg";
      const filePath = `campaigns/images/${Date.now()}.${fileExt}`;
      const { error: uploadError } = await supabase.storage.from("content").upload(filePath, file, { upsert: true });
      if (uploadError) throw uploadError;

      const { data } = supabase.storage.from("content").getPublicUrl(filePath);
      if (!data?.publicUrl) throw new Error("Unable to get uploaded image URL");

      setForm((prev) => ({
        ...prev,
        content: { ...((prev.content as CampaignContent) || {}), image_url: data.publicUrl },
      }));
      toast.success("Image uploaded successfully");
    } catch (error) {
      console.error(error);
      toast.error("Image upload failed");
    } finally {
      setImageUploading(false);
    }
  };

  const resetForm = () => {
    setForm({
      name: "",
      slug: "",
      description: "",
      type: "Announcement",
      status: "draft",
      priority: 50,
      start_date: "",
      end_date: "",
      is_active: true,
      locations: ["homepage.top"],
      targeting_rules: defaultTargeting,
      content: defaultContent,
      ctas: [defaultCTA],
      analytics: DEFAULT_CAMPAIGN_ANALYTICS,
    });
    setEditingCampaign(null);
    setSlugTouched(false);
  };

  const openNewCampaign = () => {
    resetForm();
    setDialogOpen(true);
  };

  const openNewDonationCard = () => {
    setEditingCampaign(null);
    setSlugTouched(false);
    setForm({
      name: "Temple Donation Campaign",
      slug: `donation-campaign-${Date.now()}`,
      description: "Support temple seva and daily rituals with flexible or fixed contributions.",
      type: "Donation",
      status: "running",
      priority: 50,
      start_date: new Date().toISOString().slice(0, 10),
      end_date: new Date(Date.now() + 1000 * 60 * 60 * 24 * 30).toISOString().slice(0, 10),
      is_active: true,
      locations: ["donate.top"],
      targeting_rules: {
        ...defaultTargeting,
        page_types: ["donate"],
      },
      content: {
        ...defaultContent,
        headline: "Support Shri Kailash Mahadev Seva",
        message: "Contribute towards daily Rudrabhishek, Annadanam, and temple upkeep.",
        badge: "Temple Seva",
        target_amount: 51000,
        default_full_amount: 2100,
      },
      ctas: [
        {
          id: "cta-full-amount",
          label: "Donate ₹2,100",
          url: "/donate?amount=2100",
          type: "payment",
          open_new_tab: false,
        },
        {
          id: "cta-custom-amount",
          label: "Custom Amount",
          url: "/donate",
          type: "payment",
          open_new_tab: false,
        },
      ],
      analytics: DEFAULT_CAMPAIGN_ANALYTICS,
    });
    setDialogOpen(true);
  };

  const openEdit = (campaign: Campaign) => {
    setEditingCampaign(campaign);
    setSlugTouched(true);
    setForm({
      ...campaign,
      start_date: toDateInputValue(campaign.start_date),
      end_date: toDateInputValue(campaign.end_date),
      locations: (campaign.locations || []).map((l) => normalizeCampaignLocation(l)),
      targeting_rules: campaign.targeting_rules || defaultTargeting,
      content: campaign.content || defaultContent,
      ctas: campaign.ctas?.length ? campaign.ctas : [defaultCTA],
      analytics: campaign.analytics || DEFAULT_CAMPAIGN_ANALYTICS,
    });
    setDialogOpen(true);
  };

  const toggleLocation = (loc: string) => {
    const current = Array.isArray(form.locations) ? form.locations : [];
    const nextLocations = current.includes(loc) ? current.filter((item) => item !== loc) : [...current, loc];
    const derivedPageTypes = nextLocations.includes("global.popup")
      ? []
      : Array.from(new Set(nextLocations.map((l) => PLACEMENT_TO_PAGE_TYPE[l]).filter((pt) => Boolean(pt) && pt !== "*")));
    setForm((prev) => ({
      ...prev,
      locations: nextLocations,
      content: {
        ...((prev.content as CampaignContent) || {}),
        ...(nextLocations.includes("global.popup") ? { display_mode: "popup" as const, popup_duration_seconds: (prev.content as any)?.popup_duration_seconds ?? 15, popup_dismiss_after_seconds: (prev.content as any)?.popup_dismiss_after_seconds ?? 5 } : {}),
      },
      targeting_rules: {
        ...((prev.targeting_rules as Record<string, unknown>) || {}),
        page_types: derivedPageTypes,
      },
    }));
  };

  const saveCampaign = async (overrideStatus?: CampaignStatus) => {
    const targetStatus = overrideStatus || (form.status as CampaignStatus) || "draft";
    const resolvedName = (form.name || "").trim();
    const resolvedSlug = (form.slug || slugifyCampaignName(resolvedName)).trim();

    const draftCheckCampaign: Campaign = {
      id: editingCampaign?.id || "draft",
      name: resolvedName,
      slug: resolvedSlug,
      description: form.description || null,
      type: form.type || "Announcement",
      status: targetStatus,
      priority: typeof form.priority === "number" ? form.priority : 50,
      start_date: form.start_date?.trim() || null,
      end_date: form.end_date?.trim() || null,
      is_active: targetStatus === "archived" ? false : (form.is_active ?? true),
      locations: Array.isArray(form.locations) ? form.locations : [],
      targeting_rules: (form.targeting_rules as Record<string, unknown>) || {},
      content: form.content || defaultContent,
      ctas: Array.isArray(form.ctas) ? form.ctas : [],
      analytics: form.analytics || DEFAULT_CAMPAIGN_ANALYTICS,
      created_by: user?.id || null,
      updated_by: user?.id || null,
      created_at: null,
      updated_at: null,
    };

    const issues = getCampaignValidationIssues(draftCheckCampaign, campaigns);
    if (issues.length > 0) {
      toast.error(issues[0]);
      return;
    }

    setSaving(true);
    try {
      const cleanedRules: Record<string, unknown> = {
        ...((form.targeting_rules as Record<string, unknown>) || {}),
        url_contains: typeof (form.targeting_rules as any)?.url_contains === "string"
          ? (form.targeting_rules as any).url_contains.trim()
          : "",
      };

      const payload: Partial<Campaign> = {
        name: resolvedName,
        slug: resolvedSlug,
        description: (form.description || "").trim(),
        type: (form.type || "Announcement").trim(),
        status: targetStatus,
        priority: typeof form.priority === "number" && Number.isFinite(form.priority) ? form.priority : 50,
        start_date: form.start_date?.trim() ? new Date(`${form.start_date.trim()}T00:00:00+05:30`).toISOString() : null,
        end_date: form.end_date?.trim() ? new Date(`${form.end_date.trim()}T23:59:59+05:30`).toISOString() : null,
        is_active: targetStatus === "archived" ? false : (form.is_active ?? true),
        locations: Array.isArray(form.locations) ? form.locations : [],
        targeting_rules: cleanedRules,
        content: form.content || defaultContent,
        ctas: Array.isArray(form.ctas) && form.ctas.length > 0 ? form.ctas : [defaultCTA],
        analytics: form.analytics || DEFAULT_CAMPAIGN_ANALYTICS,
        updated_by: user?.id || null,
      };

      if (editingCampaign) {
        const updatePayload = buildSupabaseCampaignUpdatePayload(payload);
        const { error } = await supabase.from("campaigns").update(updatePayload).eq("id", editingCampaign.id);
        if (error) throw error;
        toast.success(`Campaign "${resolvedName}" updated`);
      } else {
        const insertPayload = buildSupabaseCampaignInsertPayload(payload, {
          created_by: user?.id || null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        });
        const { error } = await supabase.from("campaigns").insert(insertPayload);
        if (error) throw error;
        toast.success(`Campaign "${resolvedName}" saved as ${targetStatus}`);
      }

      setDialogOpen(false);
      resetForm();
      void loadCampaigns();
    } catch (error: any) {
      console.error(error);
      toast.error(error?.message || "Unable to save campaign");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (campaign: Campaign, pause: boolean) => {
    const nextStatus: CampaignStatus = pause ? "paused" : "running";
    const { error } = await supabase
      .from("campaigns")
      .update({ status: nextStatus, is_active: true, updated_at: new Date().toISOString() })
      .eq("id", campaign.id);
    if (error) {
      toast.error("Unable to update campaign status");
      return;
    }
    toast.success(`Campaign ${pause ? "paused" : "resumed"}`);
    void loadCampaigns();
  };

  const handleArchive = async (campaign: Campaign) => {
    const { error } = await supabase
      .from("campaigns")
      .update({ status: "archived", is_active: false, updated_at: new Date().toISOString() })
      .eq("id", campaign.id);
    if (error) {
      toast.error("Unable to archive campaign");
      return;
    }
    toast.success(`Campaign "${campaign.name}" archived`);
    void loadCampaigns();
  };

  const handleDuplicate = async (campaign: Campaign) => {
    const insertPayload = buildSupabaseCampaignInsertPayload(
      {
        ...campaign,
        id: undefined as never,
        name: `${campaign.name} Copy`,
        slug: `${campaign.slug}-copy-${Date.now()}`,
        status: "draft",
        is_active: true,
        analytics: DEFAULT_CAMPAIGN_ANALYTICS,
      },
      {
        created_by: user?.id || null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }
    );
    const { error } = await supabase.from("campaigns").insert(insertPayload);
    if (error) {
      toast.error("Failed to duplicate campaign");
      return;
    }
    toast.success("Campaign duplicated as Draft");
    void loadCampaigns();
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from("campaigns").delete().eq("id", id);
    if (error) {
      toast.error("Failed to delete campaign");
      return;
    }
    toast.success("Campaign deleted");
    void loadCampaigns();
  };

  const applyBulkAction = async (action: "pause" | "resume" | "archive" | "delete") => {
    if (!selectedCampaignIds.length) {
      toast.info("Select one or more campaigns first");
      return;
    }

    if (action === "delete") {
      const { error } = await supabase.from("campaigns").delete().in("id", selectedCampaignIds);
      if (error) {
        toast.error("Failed to delete selected campaigns");
        return;
      }
      toast.success(`Deleted ${selectedCampaignIds.length} campaign(s)`);
    } else {
      const status: CampaignStatus = action === "pause" ? "paused" : action === "archive" ? "archived" : "running";
      const is_active = action !== "archive";
      const { error } = await supabase
        .from("campaigns")
        .update({ status, is_active, updated_at: new Date().toISOString() })
        .in("id", selectedCampaignIds);
      if (error) {
        toast.error(`Failed to ${action} selected campaigns`);
        return;
      }
      toast.success(`Updated ${selectedCampaignIds.length} campaign(s)`);
    }

    setSelectedCampaignIds([]);
    void loadCampaigns();
  };

  const stats = useMemo(() => {
    const counts = { total: campaigns.length, running: 0, scheduled: 0, draft: 0, inactive: 0 };
    for (const c of campaigns) {
      const eff = getEffectiveCampaignStatus(c);
      if (eff === "running") counts.running += 1;
      else if (eff === "scheduled") counts.scheduled += 1;
      else if (eff === "draft") counts.draft += 1;
      else counts.inactive += 1;
    }
    return counts;
  }, [campaigns]);

  const filteredCampaigns = useMemo(() => {
    return campaigns.filter((campaign) => {
      const effectiveStatus = getEffectiveCampaignStatus(campaign);
      const matchesSearch =
        !searchTerm.trim() ||
        [campaign.name, campaign.type || "", campaign.slug, (campaign.locations || []).join(" ")]
          .join(" ")
          .toLowerCase()
          .includes(searchTerm.toLowerCase());
      const matchesStatus = statusFilter === "all" || effectiveStatus === statusFilter;
      const matchesPlacement =
        placementFilter === "all" ||
        (campaign.locations || []).some((l) => normalizeCampaignLocation(l) === placementFilter);
      return matchesSearch && matchesStatus && matchesPlacement;
    });
  }, [campaigns, placementFilter, searchTerm, statusFilter]);

  const previewCampaignObject = useMemo<Campaign>(
    () => ({
      id: editingCampaign?.id || "preview",
      name: form.name || "Campaign Headline",
      slug: form.slug || "campaign-preview",
      description: form.description || null,
      type: form.type || "Announcement",
      status: "running",
      priority: form.priority ?? 50,
      start_date: form.start_date || null,
      end_date: form.end_date || null,
      is_active: true,
      locations: Array.isArray(form.locations) ? form.locations : [],
      targeting_rules: (form.targeting_rules as Record<string, unknown>) || defaultTargeting,
      content: form.content || defaultContent,
      ctas: Array.isArray(form.ctas) && form.ctas.length > 0 ? form.ctas : [defaultCTA],
      analytics: form.analytics || DEFAULT_CAMPAIGN_ANALYTICS,
      created_by: user?.id || null,
      updated_by: user?.id || null,
      created_at: null,
      updated_at: null,
    }),
    [editingCampaign?.id, form, user?.id]
  );

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold font-heading">Campaign Manager</h1>
          <p className="text-muted-foreground mt-1">
            Create and manage temple banners, festival promotions, and donation campaigns across active website slots.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => void loadCampaigns()}>
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
          <Button variant="outline" onClick={openNewDonationCard}>
            New Donation Campaign
          </Button>
          <Button onClick={openNewCampaign} className="bg-gradient-saffron text-primary-foreground">
            <Plus className="h-4 w-4 mr-2" /> New Campaign
          </Button>
        </div>
      </div>

      {/* Interactive Status Summary KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[
          { key: "all", label: "All Campaigns", value: stats.total },
          { key: "running", label: "Running Live", value: stats.running },
          { key: "scheduled", label: "Scheduled", value: stats.scheduled },
          { key: "draft", label: "Drafts", value: stats.draft },
          { key: "archived", label: "Archived / Ended", value: stats.inactive },
        ].map((card) => (
          <Card
            key={card.key}
            onClick={() => setStatusFilter(card.key === "archived" && statusFilter === "archived" ? "all" : card.key)}
            className={`cursor-pointer transition-all hover:border-primary/50 ${
              statusFilter === card.key ? "border-primary bg-primary/5 shadow-sm" : "border-border"
            }`}
          >
            <CardContent className="p-4">
              <p className="text-2xl font-heading font-bold">{card.value}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{card.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Filters & Bulk Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row gap-3 flex-1">
          <Input
            placeholder="Search by name, slug or type..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="sm:max-w-xs"
          />
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="sm:w-44">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="running">Running</SelectItem>
              <SelectItem value="scheduled">Scheduled</SelectItem>
              <SelectItem value="draft">Draft</SelectItem>
              <SelectItem value="paused">Paused</SelectItem>
              <SelectItem value="expired">Expired</SelectItem>
              <SelectItem value="archived">Archived</SelectItem>
            </SelectContent>
          </Select>
          <Select value={placementFilter} onValueChange={setPlacementFilter}>
            <SelectTrigger className="sm:w-52">
              <SelectValue placeholder="Placement" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Placements</SelectItem>
              {ACTIVE_PLACEMENTS.map((p) => (
                <SelectItem key={p.value} value={p.value}>
                  {p.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {selectedCampaignIds.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-muted-foreground">{selectedCampaignIds.length} selected:</span>
            <Button size="sm" variant="outline" onClick={() => void applyBulkAction("resume")}>
              Resume
            </Button>
            <Button size="sm" variant="outline" onClick={() => void applyBulkAction("pause")}>
              Pause
            </Button>
            <Button size="sm" variant="outline" onClick={() => void applyBulkAction("archive")}>
              Archive
            </Button>
            <Button size="sm" variant="outline" className="text-destructive" onClick={() => void applyBulkAction("delete")}>
              Delete
            </Button>
          </div>
        )}
      </div>

      {/* Campaigns Table */}
      {filteredCampaigns.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-12 text-center text-muted-foreground">
          No campaigns match the current filter.
        </div>
      ) : (
        <div className="rounded-2xl border border-border overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">
                  <input
                    type="checkbox"
                    aria-label="Select all campaigns"
                    checked={selectedCampaignIds.length > 0 && selectedCampaignIds.length === filteredCampaigns.length}
                    onChange={() =>
                      setSelectedCampaignIds(
                        selectedCampaignIds.length === filteredCampaigns.length ? [] : filteredCampaigns.map((c) => c.id)
                      )
                    }
                  />
                </TableHead>
                <TableHead>Campaign</TableHead>
                <TableHead>Placements</TableHead>
                <TableHead>Schedule</TableHead>
                <TableHead>Reach</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredCampaigns.map((campaign) => {
                const effectiveStatus = getEffectiveCampaignStatus(campaign);
                return (
                  <TableRow key={campaign.id}>
                    <TableCell>
                      <input
                        type="checkbox"
                        aria-label={`Select ${campaign.name}`}
                        checked={selectedCampaignIds.includes(campaign.id)}
                        onChange={() =>
                          setSelectedCampaignIds((curr) =>
                            curr.includes(campaign.id) ? curr.filter((x) => x !== campaign.id) : [...curr, campaign.id]
                          )
                        }
                      />
                    </TableCell>
                    <TableCell>
                      <p className="font-semibold text-foreground">{campaign.name}</p>
                      <div className="flex items-center gap-2 mt-0.5 text-xs text-muted-foreground">
                        <span>{campaign.type || "Announcement"}</span>
                        <span>·</span>
                        <span className="font-mono">{campaign.slug}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1 max-w-[220px]">
                        {(campaign.locations || []).length > 0 ? (
                          campaign.locations.map((loc) => (
                            <Badge key={loc} variant="outline" className="text-[11px]">
                              {getLocationLabel(loc)}
                            </Badge>
                          ))
                        ) : (
                          <span className="text-xs text-muted-foreground">No placement</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                      {campaign.start_date || campaign.end_date ? (
                        <div>
                          <span>{toDateInputValue(campaign.start_date) || "Now"}</span>
                          <span className="mx-1">→</span>
                          <span>{toDateInputValue(campaign.end_date) || "Open"}</span>
                        </div>
                      ) : (
                        "Always on"
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                      {campaign.analytics?.impressions ?? 0} views · {campaign.analytics?.clicks ?? 0} clicks
                    </TableCell>
                    <TableCell>
                      <Badge className={`capitalize ${STATUS_BADGE_CLASS[effectiveStatus] || ""}`}>
                        {effectiveStatus}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right space-x-1 whitespace-nowrap">
                      <Button size="sm" variant="ghost" title="Preview" onClick={() => setPreviewCampaign(campaign)}>
                        <Eye className="h-4 w-4" />
                      </Button>
                      <Button size="sm" variant="ghost" title="Edit" onClick={() => openEdit(campaign)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        title={effectiveStatus === "paused" ? "Resume" : "Pause"}
                        onClick={() => void handleToggleStatus(campaign, effectiveStatus !== "paused")}
                      >
                        {effectiveStatus === "paused" ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
                      </Button>
                      <Button size="sm" variant="ghost" title="Archive" onClick={() => void handleArchive(campaign)}>
                        <Archive className="h-4 w-4" />
                      </Button>
                      <Button size="sm" variant="ghost" title="Duplicate" onClick={() => void handleDuplicate(campaign)}>
                        <Copy className="h-4 w-4" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        title="Delete"
                        className="text-destructive"
                        onClick={() => void handleDelete(campaign.id)}
                      >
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

      {/* Create / Edit Campaign Modal */}
      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) resetForm();
        }}
      >
        <DialogContent className="max-w-4xl max-h-[88vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-heading text-xl">
              {editingCampaign ? `Edit Campaign — ${editingCampaign.name}` : "Create Campaign"}
            </DialogTitle>
            <DialogDescription>
              Configure where and when your campaign banner appears across the temple website.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-5 mt-2">
            {/* Core Identity */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label>Campaign Name *</Label>
                <Input
                  value={form.name || ""}
                  onChange={(e) => {
                    const nextName = e.target.value;
                    setForm((prev) => ({
                      ...prev,
                      name: nextName,
                      slug: slugTouched ? prev.slug : slugifyCampaignName(nextName),
                    }));
                  }}
                  placeholder="Mahashivratri Seva Campaign"
                />
              </div>
              <div>
                <Label>URL Slug *</Label>
                <Input
                  value={form.slug || ""}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setForm({ ...form, slug: e.target.value });
                  }}
                  placeholder="mahashivratri-seva-campaign"
                />
              </div>
            </div>

            {/* Type, Status, Priority, Schedule */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div>
                <Label>Type</Label>
                <Select value={form.type || "Announcement"} onValueChange={(v) => setForm({ ...form, type: v })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {typeOptions.map((opt) => (
                      <SelectItem key={opt} value={opt}>
                        {opt}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Status</Label>
                <Select
                  value={form.status || "draft"}
                  onValueChange={(v) => setForm({ ...form, status: v as CampaignStatus })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {statusOptions.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Priority</Label>
                <Input
                  type="number"
                  min={1}
                  max={999}
                  value={form.priority ?? 50}
                  onChange={(e) => setForm({ ...form, priority: Number(e.target.value) })}
                />
              </div>
              <div>
                <Label>Start Date</Label>
                <Input
                  type="date"
                  value={form.start_date || ""}
                  onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                />
              </div>
              <div>
                <Label>End Date</Label>
                <Input
                  type="date"
                  value={form.end_date || ""}
                  onChange={(e) => setForm({ ...form, end_date: e.target.value })}
                />
              </div>
            </div>

            {/* Real Website Placements */}
            <div className="rounded-xl border border-border p-4 space-y-3 bg-muted/20">
              <div>
                <Label className="font-semibold">Display Placements (Website Pages)</Label>
                <p className="text-xs text-muted-foreground">
                  Choose the live website slots where this campaign will be displayed when active.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {ACTIVE_PLACEMENTS.map((loc) => {
                  const selected = (form.locations || []).includes(loc.value);
                  return (
                    <button
                      type="button"
                      key={loc.value}
                      onClick={() => toggleLocation(loc.value)}
                      className={`rounded-xl border p-2.5 text-left transition ${
                        selected
                          ? "bg-primary/10 border-primary text-foreground"
                          : "bg-background border-border text-muted-foreground hover:border-primary/40"
                      }`}
                    >
                      <p className="text-xs font-semibold text-foreground">{loc.label}</p>
                      <p className="text-[11px] text-muted-foreground">{loc.hint}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Display Mode (Inline vs Timed Pop-Up) */}
            <div className="rounded-xl border border-border p-4 bg-muted/15 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                <div>
                  <Label>Display Format</Label>
                  <Select
                    value={form.content?.display_mode || "inline"}
                    onValueChange={(v) =>
                      setForm((prev) => ({
                        ...prev,
                        content: {
                          ...((prev.content as CampaignContent) || {}),
                          display_mode: v as "inline" | "popup",
                          popup_duration_seconds: prev.content?.popup_duration_seconds ?? 15,
                          popup_dismiss_after_seconds: prev.content?.popup_dismiss_after_seconds ?? 5,
                        },
                      }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="inline">Inline Banner / Card</SelectItem>
                      <SelectItem value="popup">Timed Pop-Up Modal</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {(form.content?.display_mode === "popup" || (form.locations || []).includes("global.popup")) && (
                  <>
                    <div>
                      <Label>Auto-Close Duration (sec)</Label>
                      <Input
                        type="number"
                        min={5}
                        max={120}
                        value={form.content?.popup_duration_seconds ?? 15}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            content: {
                              ...((form.content as CampaignContent) || {}),
                              popup_duration_seconds: Math.max(5, Number(e.target.value) || 15),
                            },
                          })
                        }
                      />
                    </div>
                    <div>
                      <Label>Allow Skip / Close After (sec)</Label>
                      <Input
                        type="number"
                        min={0}
                        max={60}
                        value={form.content?.popup_dismiss_after_seconds ?? 5}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            content: {
                              ...((form.content as CampaignContent) || {}),
                              popup_dismiss_after_seconds: Math.max(0, Number(e.target.value) || 5),
                            },
                          })
                        }
                      />
                    </div>
                  </>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                Timed Pop-Ups stay open for 15 seconds by default and allow devotees to close/skip after 5 seconds.
              </p>
            </div>

            {/* Banner Content */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label>Headline</Label>
                <Input
                  value={form.content?.headline || ""}
                  onChange={(e) =>
                    setForm({ ...form, content: { ...((form.content as CampaignContent) || {}), headline: e.target.value } })
                  }
                  placeholder="Sacred Rudrabhishek Seva"
                />
              </div>
              <div>
                <Label>Badge Label</Label>
                <Input
                  value={form.content?.badge || ""}
                  onChange={(e) =>
                    setForm({ ...form, content: { ...((form.content as CampaignContent) || {}), badge: e.target.value } })
                  }
                  placeholder="Festival Special"
                />
              </div>
            </div>

            <div>
              <Label>Message / Description</Label>
              <Textarea
                rows={2}
                value={form.content?.message || ""}
                onChange={(e) =>
                  setForm({ ...form, content: { ...((form.content as CampaignContent) || {}), message: e.target.value } })
                }
                placeholder="Share brief details shown inside the campaign banner..."
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label>Desktop Image URL</Label>
                <Input
                  value={form.content?.image_url || ""}
                  onChange={(e) =>
                    setForm({ ...form, content: { ...((form.content as CampaignContent) || {}), image_url: e.target.value } })
                  }
                  placeholder="https://..."
                />
                <div className="mt-2 flex items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-border px-3 py-1.5 text-xs text-muted-foreground hover:bg-muted">
                    <ImageIcon className="h-3.5 w-3.5" />
                    Upload Banner Image
                    <input
                      ref={imageInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => void uploadCampaignImage(e.target.files?.[0])}
                    />
                  </label>
                  {imageUploading && <span className="text-xs text-muted-foreground">Uploading…</span>}
                </div>
              </div>
              <div>
                <Label>Mobile Image URL (Optional)</Label>
                <Input
                  value={form.content?.mobile_image_url || ""}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      content: { ...((form.content as CampaignContent) || {}), mobile_image_url: e.target.value },
                    })
                  }
                  placeholder="Defaults to Desktop Image"
                />
              </div>
            </div>

            {/* Donation Settings (only shown when Type is Donation) */}
            {(form.type || "").toLowerCase() === "donation" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl border border-primary/25 bg-primary/5 p-4">
                <div>
                  <Label>Fundraising Goal Amount (₹)</Label>
                  <Input
                    type="number"
                    min={0}
                    value={form.content?.target_amount ?? ""}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        content: {
                          ...((form.content as CampaignContent) || {}),
                          target_amount: e.target.value ? Number(e.target.value) : undefined,
                        },
                      })
                    }
                    placeholder="e.g. 51000"
                  />
                </div>
                <div>
                  <Label>Default Quick Donation Amount (₹)</Label>
                  <Input
                    type="number"
                    min={0}
                    value={form.content?.default_full_amount ?? ""}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        content: {
                          ...((form.content as CampaignContent) || {}),
                          default_full_amount: e.target.value ? Number(e.target.value) : undefined,
                        },
                      })
                    }
                    placeholder="e.g. 2100"
                  />
                </div>
              </div>
            )}

            {/* CTA Buttons */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label className="font-semibold">Call To Action Buttons</Label>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const current = Array.isArray(form.ctas) ? form.ctas : [];
                    setForm({ ...form, ctas: [...current, { ...defaultCTA, id: `cta-${Date.now()}` }] });
                  }}
                >
                  Add CTA
                </Button>
              </div>
              {(Array.isArray(form.ctas) ? form.ctas : []).map((cta, index) => (
                <div key={cta.id} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end rounded-xl border border-border p-3">
                  <div className="sm:col-span-4">
                    <Label className="text-xs">Label</Label>
                    <Input
                      value={cta.label}
                      onChange={(e) => {
                        const next = [...(form.ctas || [])];
                        next[index] = { ...next[index], label: e.target.value };
                        setForm({ ...form, ctas: next });
                      }}
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <Label className="text-xs">Destination URL</Label>
                    <Input
                      value={cta.url}
                      onChange={(e) => {
                        const next = [...(form.ctas || [])];
                        next[index] = { ...next[index], url: e.target.value };
                        setForm({ ...form, ctas: next });
                      }}
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <Label className="text-xs">Type</Label>
                    <Select
                      value={cta.type}
                      onValueChange={(value) => {
                        const next = [...(form.ctas || [])];
                        next[index] = { ...next[index], type: value as CampaignCTA["type"] };
                        setForm({ ...form, ctas: next });
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="link">Link</SelectItem>
                        <SelectItem value="payment">Payment</SelectItem>
                        <SelectItem value="whatsapp">WhatsApp</SelectItem>
                        <SelectItem value="email">Email</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="sm:col-span-1 flex justify-end">
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="text-destructive"
                      onClick={() => {
                        const next = [...(form.ctas || [])];
                        next.splice(index, 1);
                        setForm({ ...form, ctas: next });
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>

            {/* Single Unified Live Preview with Desktop / Mobile Switch */}
            <div className="rounded-2xl border border-border p-4 bg-muted/20 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <Label className="font-semibold">Live Preview</Label>
                <div className="flex gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant={previewViewport === "desktop" ? "default" : "outline"}
                    onClick={() => setPreviewViewport("desktop")}
                  >
                    <Monitor className="h-3.5 w-3.5 mr-1.5" /> Desktop
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={previewViewport === "mobile" ? "default" : "outline"}
                    onClick={() => setPreviewViewport("mobile")}
                  >
                    <Smartphone className="h-3.5 w-3.5 mr-1.5" /> Mobile
                  </Button>
                </div>
              </div>
              <div className={`mx-auto transition-all ${previewViewport === "mobile" ? "max-w-sm" : "w-full"}`}>
                <CampaignRenderer campaign={previewCampaignObject} />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border">
              <div className="flex items-center gap-2">
                <Switch checked={form.is_active ?? true} onCheckedChange={(value) => setForm({ ...form, is_active: value })} />
                <Label>Enabled on site</Label>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setDialogOpen(false)}>
                  Cancel
                </Button>
                <Button variant="secondary" disabled={saving} onClick={() => void saveCampaign("draft")}>
                  Save Draft
                </Button>
                <Button disabled={saving} onClick={() => void saveCampaign()} className="bg-gradient-saffron text-primary-foreground">
                  {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  {editingCampaign ? "Update Campaign" : "Save Campaign"}
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Row Preview Dialog */}
      {previewCampaign && (
        <Dialog open={Boolean(previewCampaign)} onOpenChange={(open) => { if (!open) setPreviewCampaign(null); }}>
          <DialogContent className="max-w-3xl">
            <DialogHeader>
              <DialogTitle>Campaign Preview — {previewCampaign.name}</DialogTitle>
            </DialogHeader>
            <div className="mt-2">
              <CampaignRenderer campaign={previewCampaign} />
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};

export default AdminCampaignsTable;
