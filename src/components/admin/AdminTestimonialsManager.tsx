import { useCallback, useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { Loader2, MessageSquareQuote, Pencil, Plus, RefreshCw, Star, Trash2 } from "lucide-react";
import {
  createTestimonialAdmin,
  deleteTestimonial,
  fetchAllTestimonialsAdmin,
  updateTestimonialAdmin,
  type DevoteeTestimonial,
  type TestimonialSourceType,
} from "@/lib/devoteeTestimonials";

interface ReviewFormState {
  devotee_name: string;
  location: string;
  source_type: TestimonialSourceType;
  rating: number;
  review_text: string;
  admin_reply: string;
  is_approved: boolean;
  is_featured: boolean;
}

const DEFAULT_FORM: ReviewFormState = {
  devotee_name: "",
  location: "Agra",
  source_type: "general",
  rating: 5,
  review_text: "",
  admin_reply: "",
  is_approved: true,
  is_featured: true,
};

export default function AdminTestimonialsManager() {
  const [items, setItems] = useState<DevoteeTestimonial[]>([]);
  const [loading, setLoading] = useState(true);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<DevoteeTestimonial | null>(null);
  const [formState, setFormState] = useState<ReviewFormState>(DEFAULT_FORM);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchAllTestimonialsAdmin();
      setItems(list);
      const nextDrafts: Record<string, string> = {};
      list.forEach((item) => {
        nextDrafts[item.id] = item.admin_reply || "";
      });
      setReplyDrafts(nextDrafts);
    } catch (err: any) {
      toast.error(err?.message || "Failed to load devotee experiences");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleToggle = async (item: DevoteeTestimonial, field: "is_approved" | "is_featured", value: boolean) => {
    try {
      await updateTestimonialAdmin(item, { [field]: value });
      toast.success(
        field === "is_approved"
          ? value
            ? "Testimonial approved & live on Home Page"
            : "Testimonial hidden from public view"
          : value
            ? "Marked as featured"
            : "Removed from featured"
      );
      await load();
    } catch (err: any) {
      toast.error(err?.message || "Failed to update testimonial");
    }
  };

  const handleSaveReply = async (item: DevoteeTestimonial) => {
    try {
      await updateTestimonialAdmin(item, { admin_reply: replyDrafts[item.id]?.trim() || null });
      toast.success("Temple response saved!");
      await load();
    } catch (err: any) {
      toast.error(err?.message || "Failed to save response");
    }
  };

  const handleDelete = async (item: DevoteeTestimonial) => {
    try {
      await deleteTestimonial(item);
      toast.success("Testimonial deleted");
      await load();
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete testimonial");
    }
  };

  const openCreateDialog = () => {
    setEditingItem(null);
    setFormState(DEFAULT_FORM);
    setDialogOpen(true);
  };

  const openEditDialog = (item: DevoteeTestimonial) => {
    setEditingItem(item);
    setFormState({
      devotee_name: item.devotee_name || "",
      location: item.location || "Agra",
      source_type: item.source_type || "general",
      rating: item.rating || 5,
      review_text: item.review_text || "",
      admin_reply: item.admin_reply || "",
      is_approved: Boolean(item.is_approved),
      is_featured: Boolean(item.is_featured),
    });
    setDialogOpen(true);
  };

  const handleSaveDialog = async () => {
    if (!formState.devotee_name.trim() || !formState.review_text.trim()) {
      toast.error("Please fill Devotee Name and Review Experience.");
      return;
    }
    setSubmitting(true);
    try {
      if (editingItem) {
        await updateTestimonialAdmin(editingItem, {
          devotee_name: formState.devotee_name.trim(),
          location: formState.location.trim() || "Agra",
          source_type: formState.source_type,
          rating: formState.rating,
          review_text: formState.review_text.trim(),
          admin_reply: formState.admin_reply.trim() || null,
          is_approved: formState.is_approved,
          is_featured: formState.is_featured,
        });
        toast.success("Devotee review updated!");
      } else {
        await createTestimonialAdmin({
          devotee_name: formState.devotee_name.trim(),
          location: formState.location.trim() || "Agra",
          source_type: formState.source_type,
          rating: formState.rating,
          review_text: formState.review_text.trim(),
          admin_reply: formState.admin_reply.trim() || null,
          is_approved: formState.is_approved,
          is_featured: formState.is_featured,
        });
        toast.success("Devotee review added and published!");
      }
      setDialogOpen(false);
      await load();
    } catch (err: any) {
      toast.error(err?.message || "Failed to save devotee review");
    } finally {
      setSubmitting(false);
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
            <MessageSquareQuote className="h-7 w-7 text-primary" />
            Voices of Devotion (Reviews)
          </h1>
          <p className="text-muted-foreground mt-1">
            Add temple devotee reviews directly or approve, feature, reply to, and moderate submitted experiences.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={openCreateDialog} className="bg-gradient-saffron text-primary-foreground">
            <Plus className="h-4 w-4 mr-2" /> Add Review
          </Button>
          <Button variant="outline" onClick={() => void load()}>
            <RefreshCw className="h-4 w-4 mr-2" /> Refresh
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="font-heading text-lg">Submitted Experiences ({items.length})</CardTitle>
          <CardDescription>
            Approved entries appear dynamically inside the Voices of Devotion section on the Home Page.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {items.length === 0 ? (
            <p className="text-sm text-muted-foreground py-8 text-center">
              No devotee reviews submitted yet.
            </p>
          ) : (
            <div className="rounded-xl border border-border overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Devotee</TableHead>
                    <TableHead>Source &amp; Rating</TableHead>
                    <TableHead>Experience &amp; Temple Reply</TableHead>
                    <TableHead>Approve</TableHead>
                    <TableHead>Feature</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="align-top">
                        <p className="font-medium text-sm">{item.devotee_name}</p>
                        <p className="text-xs text-muted-foreground">{item.location || "Agra"}</p>
                      </TableCell>
                      <TableCell className="align-top whitespace-nowrap">
                        <Badge variant="outline" className="mb-1 capitalize">
                          {item.source_type}
                        </Badge>
                        <div className="flex items-center gap-0.5">
                          {Array.from({ length: item.rating }).map((_, idx) => (
                            <Star key={idx} className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                          ))}
                        </div>
                      </TableCell>
                      <TableCell className="max-w-sm space-y-2">
                        <p className="text-xs text-foreground leading-relaxed">{item.review_text}</p>
                        <div className="flex gap-1.5">
                          <Input
                            value={replyDrafts[item.id] ?? ""}
                            onChange={(e) =>
                              setReplyDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                            }
                            placeholder="Optional temple blessing / reply..."
                            className="h-8 text-xs"
                          />
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 px-2 text-xs"
                            onClick={() => void handleSaveReply(item)}
                          >
                            Save
                          </Button>
                        </div>
                      </TableCell>
                      <TableCell className="align-top">
                        <Switch
                          checked={item.is_approved}
                          onCheckedChange={(val) => void handleToggle(item, "is_approved", val)}
                        />
                      </TableCell>
                      <TableCell className="align-top">
                        <Switch
                          checked={item.is_featured}
                          onCheckedChange={(val) => void handleToggle(item, "is_featured", val)}
                        />
                      </TableCell>
                      <TableCell className="text-right align-top">
                        <div className="inline-flex items-center justify-end gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label="Edit review"
                            onClick={() => openEditDialog(item)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-destructive"
                            aria-label="Delete review"
                            onClick={() => void handleDelete(item)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-heading">
              {editingItem ? "Edit Devotee Review" : "Add Voices of Devotion Review"}
            </DialogTitle>
            <DialogDescription>
              {editingItem
                ? "Update devotee review details shown on the Home Page."
                : "Add a genuine devotee testimonial so Voices of Devotion stays vibrant on the Home Page."}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="admin-rev-name">Devotee Name</Label>
                <Input
                  id="admin-rev-name"
                  placeholder="e.g. Rajeshwar Sharma"
                  value={formState.devotee_name}
                  onChange={(e) => setFormState((prev) => ({ ...prev, devotee_name: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="admin-rev-location">City / Location</Label>
                <Input
                  id="admin-rev-location"
                  placeholder="e.g. Agra, Uttar Pradesh"
                  value={formState.location}
                  onChange={(e) => setFormState((prev) => ({ ...prev, location: e.target.value }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Category / Source</Label>
                <Select
                  value={formState.source_type}
                  onValueChange={(val: TestimonialSourceType) =>
                    setFormState((prev) => ({ ...prev, source_type: val }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="general">Darshan / Temple Visit</SelectItem>
                    <SelectItem value="puja">Puja Sankalp</SelectItem>
                    <SelectItem value="donation">Sacred Donation</SelectItem>
                    <SelectItem value="tour">Agra Temple Tour</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Rating</Label>
                <div className="flex items-center gap-1 h-10">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setFormState((prev) => ({ ...prev, rating: star }))}
                      className="p-1 rounded hover:bg-muted"
                      aria-label={`Rate ${star} star${star > 1 ? "s" : ""}`}
                    >
                      <Star
                        className={`h-5 w-5 ${
                          star <= formState.rating ? "fill-amber-400 text-amber-500" : "text-muted-foreground/40"
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="admin-rev-text">Devotee Experience / Review</Label>
              <Textarea
                id="admin-rev-text"
                rows={4}
                placeholder="Write the devotee's blessings and temple experience..."
                value={formState.review_text}
                onChange={(e) => setFormState((prev) => ({ ...prev, review_text: e.target.value }))}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="admin-rev-reply">Temple Blessing / Reply (Optional)</Label>
              <Input
                id="admin-rev-reply"
                placeholder="Har Har Mahadev 🙏 Thank you for sharing your devotion."
                value={formState.admin_reply}
                onChange={(e) => setFormState((prev) => ({ ...prev, admin_reply: e.target.value }))}
              />
            </div>

            <div className="flex flex-wrap gap-6 pt-1">
              <div className="flex items-center gap-2">
                <Switch
                  id="admin-rev-approved"
                  checked={formState.is_approved}
                  onCheckedChange={(val) => setFormState((prev) => ({ ...prev, is_approved: val }))}
                />
                <Label htmlFor="admin-rev-approved">Show Live on Home Page</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  id="admin-rev-featured"
                  checked={formState.is_featured}
                  onCheckedChange={(val) => setFormState((prev) => ({ ...prev, is_featured: val }))}
                />
                <Label htmlFor="admin-rev-featured">Featured</Label>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={submitting}>
              Cancel
            </Button>
            <Button onClick={() => void handleSaveDialog()} disabled={submitting} className="bg-gradient-saffron text-primary-foreground">
              {submitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {editingItem ? "Save Changes" : "Publish Review"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
