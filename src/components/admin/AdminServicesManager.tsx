import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import VolunteerIdCard from "@/components/services/VolunteerIdCard";
import { toast } from "sonner";
import { BadgeCheck, HandHeart, IdCard, Loader2, Plus, RefreshCw, ShieldCheck, Trash2 } from "lucide-react";
import {
  DEFAULT_VOLUNTEER_CARD_SETTINGS,
  deleteServiceOffering,
  deleteServiceRequest,
  fetchServiceOfferings,
  fetchServiceRequests,
  fetchVolunteerCardSettings,
  generateVolunteerCardNumber,
  saveServiceOffering,
  saveVolunteerCardSettings,
  updateServiceRequestStatus,
  updateVolunteerCardAdmin,
  type ServiceRequestStatus,
  type TempleServiceOffering,
  type TempleServiceRequest,
  type TempleServiceType,
  type VolunteerCardAccent,
  type VolunteerCardSettings,
} from "@/lib/templeServices";

const SERVICE_LABELS: Record<TempleServiceType, string> = {
  prasad_delivery: "Prasad Delivery",
  temple_tour: "Temple Tours",
  volunteer: "Volunteer Seva",
};

const STATUS_BADGES: Record<ServiceRequestStatus, string> = {
  pending: "bg-amber-500/15 text-amber-700 border-amber-500/30",
  confirmed: "bg-blue-500/15 text-blue-700 border-blue-500/30",
  approved: "bg-emerald-500/15 text-emerald-700 border-emerald-500/30",
  completed: "bg-emerald-600/20 text-emerald-800 border-emerald-600/30",
  cancelled: "bg-destructive/15 text-destructive border-destructive/30",
};

export const AdminServicesManager = () => {
  const { user } = useAuth();
  const [requests, setRequests] = useState<TempleServiceRequest[]>([]);
  const [offerings, setOfferings] = useState<TempleServiceOffering[]>([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState<string>("all");

  // New catalog offering form
  const [newType, setNewType] = useState<TempleServiceType>("volunteer");
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newPrice, setNewPrice] = useState("0");
  const [newSchedule, setNewSchedule] = useState("");
  const [newBadge, setNewBadge] = useState("");
  const [newItinerary, setNewItinerary] = useState("");
  const [newGuideName, setNewGuideName] = useState("Verified Agra Heritage Guide");
  const [newPickupPoint, setNewPickupPoint] = useState("Kailash Mahadev Temple Gate, Sikandra, Agra");
  const [savingOffering, setSavingOffering] = useState(false);

  // Volunteer ID Card settings & per-volunteer manager modal
  const [cardSettings, setCardSettings] = useState<VolunteerCardSettings>(DEFAULT_VOLUNTEER_CARD_SETTINGS);
  const [savingCardSettings, setSavingCardSettings] = useState(false);
  const [editingVolunteer, setEditingVolunteer] = useState<TempleServiceRequest | null>(null);
  const [cardDraft, setCardDraft] = useState({
    status: "approved" as ServiceRequestStatus,
    card_enabled: true,
    card_number: "",
    assigned_seva_role: "",
    valid_from: "",
    valid_until: "",
    photo_url: "",
    admin_notes: "",
  });
  const [savingVolunteerCard, setSavingVolunteerCard] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [reqs, offs, vSettings] = await Promise.all([
        fetchServiceRequests(),
        fetchServiceOfferings(undefined, true),
        fetchVolunteerCardSettings(),
      ]);
      setRequests(reqs);
      setOfferings(offs);
      setCardSettings(vSettings);
    } catch (err: any) {
      console.error("Failed to load temple services:", err);
      toast.error(err?.message || "Failed to load temple services");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredRequests = useMemo(() => {
    if (typeFilter === "all") return requests;
    return requests.filter((r) => r.service_type === typeFilter);
  }, [requests, typeFilter]);

  const volunteerRequests = useMemo(
    () => requests.filter((r) => r.service_type === "volunteer"),
    [requests]
  );

  const openVolunteerCardModal = (req: TempleServiceRequest) => {
    const today = new Date().toISOString().slice(0, 10);
    const validEnd = new Date(
      Date.now() + Math.max(1, cardSettings.default_validity_days) * 86400 * 1000
    )
      .toISOString()
      .slice(0, 10);

    setEditingVolunteer(req);
    setCardDraft({
      status: req.status === "pending" ? "approved" : req.status,
      card_enabled: req.status === "approved" ? Boolean(req.card_enabled) : true,
      card_number: req.card_number || generateVolunteerCardNumber(cardSettings.card_prefix),
      assigned_seva_role: req.assigned_seva_role || req.offering_title || "Temple Seva Volunteer",
      valid_from: req.valid_from || today,
      valid_until: req.valid_until || validEnd,
      photo_url: req.photo_url || req.details?.photo_url || "",
      admin_notes: req.admin_notes || "",
    });
  };

  const handleSaveVolunteerCard = async () => {
    if (!editingVolunteer) return;
    if (!cardDraft.card_number.trim()) {
      toast.error("Card Number is required");
      return;
    }

    setSavingVolunteerCard(true);
    try {
      await updateVolunteerCardAdmin(editingVolunteer, {
        status: cardDraft.status,
        card_enabled: cardDraft.card_enabled,
        card_number: cardDraft.card_number.trim().toUpperCase(),
        assigned_seva_role: cardDraft.assigned_seva_role,
        valid_from: cardDraft.valid_from || null,
        valid_until: cardDraft.valid_until || null,
        photo_url: cardDraft.photo_url || null,
        admin_notes: cardDraft.admin_notes || null,
      });
      toast.success("Volunteer ID Card saved & updated in Supabase!");
      setEditingVolunteer(null);
      await loadData();
    } catch (err: any) {
      toast.error(err?.message || "Failed to update Volunteer ID Card");
    } finally {
      setSavingVolunteerCard(false);
    }
  };

  const handleSaveCardSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCardSettings(true);
    try {
      await saveVolunteerCardSettings(cardSettings, user?.id || null);
      toast.success("Volunteer ID Card template & authority saved to Supabase!");
      await loadData();
    } catch (err: any) {
      toast.error(err?.message || "Failed to save card template");
    } finally {
      setSavingCardSettings(false);
    }
  };

  const handleStatusChange = async (req: TempleServiceRequest, nextStatus: ServiceRequestStatus) => {
    try {
      await updateServiceRequestStatus(req, nextStatus);
      toast.success(`Updated status to ${nextStatus}`);
      await loadData();
    } catch (err: any) {
      toast.error(err?.message || "Failed to update status");
    }
  };

  const handleDeleteReq = async (req: TempleServiceRequest) => {
    try {
      await deleteServiceRequest(req);
      toast.success("Service request removed");
      await loadData();
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete request");
    }
  };

  const handleCreateOffering = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) {
      toast.error("Please enter an offering title");
      return;
    }

    setSavingOffering(true);
    try {
      await saveServiceOffering(
        {
          service_type: newType,
          title: newTitle.trim(),
          description: newDescription.trim() || null,
          price: Number(newPrice || 0),
          duration_or_schedule: newSchedule.trim() || null,
          badge: newBadge.trim() || null,
          ...(newType === "temple_tour"
            ? {
                tour_itinerary: newItinerary.trim() || null,
                guide_included: true,
                guide_name: newGuideName.trim() || "Verified Agra Guide",
                pickup_point: newPickupPoint.trim() || "Sikandra, Agra",
              }
            : {}),
          is_active: true,
          sort_order: offerings.length + 1,
        },
        user?.id || null
      );
      toast.success("Service offering added to Supabase!");
      setNewTitle("");
      setNewDescription("");
      setNewPrice("0");
      setNewSchedule("");
      setNewBadge("");
      setNewItinerary("");
      await loadData();
    } catch (err: any) {
      toast.error(err?.message || "Failed to save offering");
    } finally {
      setSavingOffering(false);
    }
  };

  const handleToggleOffering = async (item: TempleServiceOffering) => {
    try {
      await saveServiceOffering({ ...item, is_active: !item.is_active }, user?.id || null);
      toast.success(item.is_active ? "Offering hidden" : "Offering activated");
      await loadData();
    } catch (err: any) {
      toast.error(err?.message || "Failed to update offering");
    }
  };

  const handleDeleteOffering = async (item: TempleServiceOffering) => {
    try {
      await deleteServiceOffering(item);
      toast.success("Offering deleted");
      await loadData();
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete offering");
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold font-heading flex items-center gap-2">
            <HandHeart className="h-7 w-7 text-primary" />
            Temple Services &amp; Volunteers
          </h1>
          <p className="text-muted-foreground mt-1">
            Manage Prasad Delivery orders, Guided Temple Tours, and Volunteer Seva registrations directly from Supabase.
          </p>
        </div>
        <Button variant="outline" onClick={() => void loadData()}>
          <RefreshCw className="h-4 w-4 mr-2" />
          Refresh
        </Button>
      </div>

      <Tabs defaultValue="requests" className="space-y-6">
        <TabsList className="flex flex-wrap h-auto">
          <TabsTrigger value="requests">Devotee Requests ({requests.length})</TabsTrigger>
          <TabsTrigger value="cards">Volunteer ID Cards ({volunteerRequests.length})</TabsTrigger>
          <TabsTrigger value="catalog">Manage Service Offerings ({offerings.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="requests" className="space-y-4">
          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <CardTitle className="font-heading text-lg">Submitted Requests</CardTitle>
                <CardDescription>
                  Update status or review devotee details for Prasad Delivery, Tours, and Volunteers.
                </CardDescription>
              </div>
              <div className="w-52">
                <Select value={typeFilter} onValueChange={setTypeFilter}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Services</SelectItem>
                    <SelectItem value="prasad_delivery">Prasad Delivery</SelectItem>
                    <SelectItem value="temple_tour">Temple Tours</SelectItem>
                    <SelectItem value="volunteer">Volunteer Registration</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>
            <CardContent>
              {filteredRequests.length === 0 ? (
                <p className="text-sm text-muted-foreground py-8 text-center">
                  No service requests found yet.
                </p>
              ) : (
                <div className="rounded-xl border border-border overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Service</TableHead>
                        <TableHead>Devotee</TableHead>
                        <TableHead>Option</TableHead>
                        <TableHead>Details</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredRequests.map((req) => (
                        <TableRow key={req.id}>
                          <TableCell className="whitespace-nowrap">
                            <Badge variant="outline">{SERVICE_LABELS[req.service_type]}</Badge>
                          </TableCell>
                          <TableCell>
                            <div className="font-medium text-sm">{req.full_name}</div>
                            <div className="text-xs text-muted-foreground">{req.phone}</div>
                          </TableCell>
                          <TableCell className="text-xs max-w-[180px]">
                            <div>{req.offering_title || "Standard"}</div>
                            {req.preferred_date && (
                              <div className="text-muted-foreground">
                                {req.preferred_date} {req.preferred_time ? `· ${req.preferred_time}` : ""}
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground max-w-[220px]">
                            {req.details?.address
                              ? `${req.details.address} (${req.details.pincode || ""})`
                              : req.details?.availability
                                ? `${req.details.availability}${req.details.seva_skills ? ` · ${req.details.seva_skills}` : ""}`
                                : req.details?.group_size
                                  ? `Group: ${req.details.group_size} · ${req.details.guide_language || ""}`
                                  : "—"}
                          </TableCell>
                          <TableCell>
                            <Select
                              value={req.status}
                              onValueChange={(val) => void handleStatusChange(req, val as ServiceRequestStatus)}
                            >
                              <SelectTrigger className={`h-8 w-32 text-xs ${STATUS_BADGES[req.status] || ""}`}>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="pending">Pending</SelectItem>
                                <SelectItem value="confirmed">Confirmed</SelectItem>
                                <SelectItem value="approved">Approved</SelectItem>
                                <SelectItem value="completed">Completed</SelectItem>
                                <SelectItem value="cancelled">Cancelled</SelectItem>
                              </SelectContent>
                            </Select>
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-destructive"
                              onClick={() => void handleDeleteReq(req)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="catalog" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="font-heading text-lg">Add Service Package / Seva Role</CardTitle>
              <CardDescription>
                Create dynamic offerings shown to devotees on Prasad Delivery, Temple Tours, and Volunteer Registration pages.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreateOffering} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <Label>Service Type</Label>
                    <Select value={newType} onValueChange={(v) => setNewType(v as TempleServiceType)}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="prasad_delivery">Prasad Delivery</SelectItem>
                        <SelectItem value="temple_tour">Temple Tours</SelectItem>
                        <SelectItem value="volunteer">Volunteer Seva</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Offering Title *</Label>
                    <Input
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      placeholder="e.g. Panchamrit Mahaprasad Box"
                      required
                    />
                  </div>
                  <div>
                    <Label>Suggested Dakshina / Fee (₹)</Label>
                    <Input
                      type="number"
                      min={0}
                      value={newPrice}
                      onChange={(e) => setNewPrice(e.target.value)}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label>Timing / Delivery Schedule</Label>
                    <Input
                      value={newSchedule}
                      onChange={(e) => setNewSchedule(e.target.value)}
                      placeholder="e.g. Dispatched within 48 hrs / Daily 9:00 AM"
                    />
                  </div>
                  <div>
                    <Label>Highlight Badge (Optional)</Label>
                    <Input
                      value={newBadge}
                      onChange={(e) => setNewBadge(e.target.value)}
                      placeholder="e.g. Popular / Free Seva"
                    />
                  </div>
                </div>
                <div>
                  <Label>Description</Label>
                  <Textarea
                    rows={2}
                    value={newDescription}
                    onChange={(e) => setNewDescription(e.target.value)}
                    placeholder="Brief details shown to devotees"
                  />
                </div>
                {newType === "temple_tour" && (
                  <div className="rounded-xl border border-gold/30 bg-gold/5 p-4 space-y-3">
                    <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                      Agra Temple Tour Package Details (2.5% Razorpay Gateway Charge Auto-Applied)
                    </p>
                    <div>
                      <Label>Agra Temples / Places Itinerary</Label>
                      <Textarea
                        rows={2}
                        value={newItinerary}
                        onChange={(e) => setNewItinerary(e.target.value)}
                        placeholder="e.g. Kailash Mahadev Twin Shivling -> Mankameshwar Mandir -> Balkeshwar Mandir -> Yamuna Aarti"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <Label>Agra Local Guide Name / Note</Label>
                        <Input
                          value={newGuideName}
                          onChange={(e) => setNewGuideName(e.target.value)}
                          placeholder="Verified Agra Heritage Guide"
                        />
                      </div>
                      <div>
                        <Label>Agra Pickup / Meeting Point</Label>
                        <Input
                          value={newPickupPoint}
                          onChange={(e) => setNewPickupPoint(e.target.value)}
                          placeholder="Sikandra / Agra Cantt / Temple Gate"
                        />
                      </div>
                    </div>
                  </div>
                )}
                <Button type="submit" disabled={savingOffering} className="bg-gradient-saffron text-primary-foreground">
                  {savingOffering ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Plus className="h-4 w-4 mr-2" />}
                  Add Offering
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="font-heading text-lg">Active Catalog Offerings</CardTitle>
            </CardHeader>
            <CardContent>
              {offerings.length === 0 ? (
                <p className="text-sm text-muted-foreground py-6 text-center">
                  No custom offerings added yet. Add your first Prasad box, Temple Tour, or Volunteer Seva above.
                </p>
              ) : (
                <div className="rounded-xl border border-border overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Service</TableHead>
                        <TableHead>Title</TableHead>
                        <TableHead>Price</TableHead>
                        <TableHead>Schedule</TableHead>
                        <TableHead>Active</TableHead>
                        <TableHead className="text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {offerings.map((item) => (
                        <TableRow key={item.id}>
                          <TableCell>
                            <Badge variant="outline">{SERVICE_LABELS[item.service_type]}</Badge>
                          </TableCell>
                          <TableCell className="font-medium">{item.title}</TableCell>
                          <TableCell>{item.price > 0 ? `₹${item.price}` : "Free"}</TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {item.duration_or_schedule || "—"}
                          </TableCell>
                          <TableCell>
                            <Switch
                              checked={item.is_active}
                              onCheckedChange={() => void handleToggleOffering(item)}
                            />
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-destructive"
                              onClick={() => void handleDeleteOffering(item)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 2: ADMIN VOLUNTEER ID CARD ISSUANCE & TEMPLATE CONFIG */}
        <TabsContent value="cards" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="font-heading text-lg flex items-center gap-2">
                <IdCard className="h-5 w-5 text-primary" />
                Volunteer ID Cards &amp; Verification Registry
              </CardTitle>
              <CardDescription>
                Approve volunteers, assign official Seva Card numbers &amp; departments, toggle card access, and preview/download QR-verifiable cards.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {volunteerRequests.length === 0 ? (
                <p className="text-sm text-muted-foreground py-8 text-center">
                  No Volunteer Seva applications received yet.
                </p>
              ) : (
                <div className="rounded-xl border border-border overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Volunteer</TableHead>
                        <TableHead>Card ID</TableHead>
                        <TableHead>Assigned Seva Role</TableHead>
                        <TableHead>Validity</TableHead>
                        <TableHead>Card Status</TableHead>
                        <TableHead className="text-right">Manage Card</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {volunteerRequests.map((vol) => {
                        const isActive = vol.status === "approved" && Boolean(vol.card_enabled);
                        return (
                          <TableRow key={vol.id}>
                            <TableCell>
                              <div className="font-medium text-sm">{vol.full_name}</div>
                              <div className="text-xs text-muted-foreground">{vol.phone}</div>
                            </TableCell>
                            <TableCell className="font-mono text-xs">
                              {vol.card_number || "Not Issued"}
                            </TableCell>
                            <TableCell className="text-xs">
                              {vol.assigned_seva_role || vol.offering_title || "Volunteer"}
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">
                              {vol.valid_until ? `Until ${vol.valid_until}` : "Unset"}
                            </TableCell>
                            <TableCell>
                              <Badge variant={isActive ? "default" : "secondary"}>
                                {isActive ? "Active & Verifiable" : vol.status.toUpperCase()}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => openVolunteerCardModal(vol)}
                              >
                                <BadgeCheck className="h-4 w-4 mr-1.5 text-primary" />
                                Issue / Edit Card
                              </Button>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="font-heading text-lg flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-primary" />
                Dynamic ID Card Authority &amp; Design Settings
              </CardTitle>
              <CardDescription>
                Customize every field printed on downloadable Volunteer ID Cards and shown during QR code verification.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveCardSettings} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label>Temple Heading</Label>
                    <Input
                      value={cardSettings.temple_name}
                      onChange={(e) => setCardSettings({ ...cardSettings, temple_name: e.target.value })}
                      required
                    />
                  </div>
                  <div>
                    <Label>Temple Subtitle / Location</Label>
                    <Input
                      value={cardSettings.temple_subtitle}
                      onChange={(e) => setCardSettings({ ...cardSettings, temple_subtitle: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label>Issuing Authority</Label>
                    <Input
                      value={cardSettings.issuing_authority}
                      onChange={(e) => setCardSettings({ ...cardSettings, issuing_authority: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label>Authorized Signatory Name</Label>
                    <Input
                      value={cardSettings.signatory_name}
                      onChange={(e) => setCardSettings({ ...cardSettings, signatory_name: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label>Signatory Title</Label>
                    <Input
                      value={cardSettings.signatory_title}
                      onChange={(e) => setCardSettings({ ...cardSettings, signatory_title: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label>Helpline Printed on Card</Label>
                    <Input
                      value={cardSettings.helpline_phone}
                      onChange={(e) => setCardSettings({ ...cardSettings, helpline_phone: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label>Card ID Prefix</Label>
                    <Input
                      value={cardSettings.card_prefix}
                      onChange={(e) => setCardSettings({ ...cardSettings, card_prefix: e.target.value.toUpperCase() })}
                    />
                  </div>
                  <div>
                    <Label>Default Validity (Days)</Label>
                    <Input
                      type="number"
                      min={1}
                      value={cardSettings.default_validity_days}
                      onChange={(e) =>
                        setCardSettings({
                          ...cardSettings,
                          default_validity_days: Math.max(1, Number(e.target.value || 365)),
                        })
                      }
                    />
                  </div>
                  <div>
                    <Label>Card Color Theme</Label>
                    <Select
                      value={cardSettings.card_accent}
                      onValueChange={(v) =>
                        setCardSettings({ ...cardSettings, card_accent: v as VolunteerCardAccent })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="maroon_gold">Sacred Maroon &amp; Gold</SelectItem>
                        <SelectItem value="saffron_sacred">Divine Saffron Crest</SelectItem>
                        <SelectItem value="emerald_seva">Emerald Seva Pass</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div>
                  <Label>Footer Terms Note</Label>
                  <Textarea
                    rows={2}
                    value={cardSettings.terms_note}
                    onChange={(e) => setCardSettings({ ...cardSettings, terms_note: e.target.value })}
                  />
                </div>
                <Button type="submit" disabled={savingCardSettings} className="bg-gradient-saffron text-primary-foreground">
                  {savingCardSettings && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  Save Card Template Settings
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Admin Manage & Preview Volunteer ID Card Dialog */}
      <Dialog open={!!editingVolunteer} onOpenChange={(open) => !open && setEditingVolunteer(null)}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-heading">
              Manage Volunteer ID Card — {editingVolunteer?.full_name}
            </DialogTitle>
            <DialogDescription>
              Assign card number, role, validity dates, and enable live QR verification &amp; download.
            </DialogDescription>
          </DialogHeader>
          {editingVolunteer && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
              <div className="space-y-3">
                <div>
                  <Label>Approval Status</Label>
                  <Select
                    value={cardDraft.status}
                    onValueChange={(v) => setCardDraft({ ...cardDraft, status: v as ServiceRequestStatus })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="pending">Pending Review</SelectItem>
                      <SelectItem value="approved">Approved</SelectItem>
                      <SelectItem value="completed">Completed</SelectItem>
                      <SelectItem value="cancelled">Revoked / Cancelled</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-center justify-between rounded-lg border border-border p-3">
                  <div>
                    <Label>Enable Download &amp; QR Verification</Label>
                    <p className="text-xs text-muted-foreground">Allows volunteer to download card</p>
                  </div>
                  <Switch
                    checked={cardDraft.card_enabled}
                    onCheckedChange={(checked) => setCardDraft({ ...cardDraft, card_enabled: checked })}
                  />
                </div>
                <div>
                  <Label>Card Number *</Label>
                  <div className="flex gap-2">
                    <Input
                      value={cardDraft.card_number}
                      onChange={(e) => setCardDraft({ ...cardDraft, card_number: e.target.value.toUpperCase() })}
                      className="font-mono"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setCardDraft({
                          ...cardDraft,
                          card_number: generateVolunteerCardNumber(cardSettings.card_prefix),
                        })
                      }
                    >
                      Generate
                    </Button>
                  </div>
                </div>
                <div>
                  <Label>Assigned Seva Department / Role</Label>
                  <Input
                    value={cardDraft.assigned_seva_role}
                    onChange={(e) => setCardDraft({ ...cardDraft, assigned_seva_role: e.target.value })}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <Label>Valid From</Label>
                    <Input
                      type="date"
                      value={cardDraft.valid_from}
                      onChange={(e) => setCardDraft({ ...cardDraft, valid_from: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label>Valid Until</Label>
                    <Input
                      type="date"
                      value={cardDraft.valid_until}
                      onChange={(e) => setCardDraft({ ...cardDraft, valid_until: e.target.value })}
                    />
                  </div>
                </div>
                <div>
                  <Label>Volunteer Photo URL (Optional)</Label>
                  <Input
                    value={cardDraft.photo_url}
                    onChange={(e) => setCardDraft({ ...cardDraft, photo_url: e.target.value })}
                    placeholder="https://..."
                  />
                </div>
                <Button
                  type="button"
                  disabled={savingVolunteerCard}
                  onClick={() => void handleSaveVolunteerCard()}
                  className="w-full bg-gradient-saffron text-primary-foreground"
                >
                  {savingVolunteerCard && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  Save &amp; Issue Volunteer Card
                </Button>
              </div>

              <div>
                <VolunteerIdCard
                  volunteer={{
                    ...editingVolunteer,
                    status: cardDraft.status,
                    card_enabled: cardDraft.card_enabled,
                    card_number: cardDraft.card_number,
                    assigned_seva_role: cardDraft.assigned_seva_role,
                    valid_from: cardDraft.valid_from,
                    valid_until: cardDraft.valid_until,
                    photo_url: cardDraft.photo_url || null,
                  }}
                  settings={cardSettings}
                />
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminServicesManager;
