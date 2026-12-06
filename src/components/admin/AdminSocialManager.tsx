import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { ImagePlus, Loader2, Plus, RefreshCw, Share2, Trash2 } from "lucide-react";
import {
  deleteSocialPost,
  fetchSocialPosts,
  saveSocialPost,
  type SocialPlatform,
  type SocialPostItem,
} from "@/lib/socialFeed";

export default function AdminSocialManager() {
  const { user } = useAuth();
  const [posts, setPosts] = useState<SocialPostItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [form, setForm] = useState({
    platform: "temple" as SocialPlatform,
    title: "",
    caption: "",
    media_url: "",
    post_url: "",
    category: "Darshan Highlight",
    is_featured: false,
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchSocialPosts(true);
      setPosts(data);
    } catch (err: any) {
      toast.error(err?.message || "Failed to load social posts");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleUploadMedia = async (file?: File) => {
    if (!file) return;
    setUploading(true);
    try {
      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const path = `social/${Date.now()}.${ext}`;
      const { error } = await supabase.storage.from("content").upload(path, file, { upsert: true });
      if (error) throw error;
      const { data } = supabase.storage.from("content").getPublicUrl(path);
      setForm((prev) => ({ ...prev, media_url: data.publicUrl }));
      toast.success("Media uploaded!");
    } catch (err: any) {
      toast.error(err?.message || "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      toast.error("Post title is required");
      return;
    }

    setSaving(true);
    try {
      await saveSocialPost(
        {
          platform: form.platform,
          title: form.title.trim(),
          caption: form.caption.trim() || null,
          media_url: form.media_url.trim() || null,
          embed_url: null,
          post_url: form.post_url.trim() || null,
          category: form.category.trim() || "Temple Update",
          is_featured: form.is_featured,
          is_active: true,
        },
        user?.id || null
      );
      toast.success("Social post published to /social page!");
      setForm({
        platform: "temple",
        title: "",
        caption: "",
        media_url: "",
        post_url: "",
        category: "Darshan Highlight",
        is_featured: false,
      });
      await load();
    } catch (err: any) {
      toast.error(err?.message || "Failed to publish post");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (post: SocialPostItem) => {
    try {
      await saveSocialPost({ ...post, is_active: !post.is_active }, user?.id || null);
      toast.success(post.is_active ? "Post hidden" : "Post activated");
      await load();
    } catch (err: any) {
      toast.error(err?.message || "Failed to update post");
    }
  };

  const handleDelete = async (post: SocialPostItem) => {
    try {
      await deleteSocialPost(post);
      toast.success("Post deleted");
      await load();
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete post");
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
            <Share2 className="h-7 w-7 text-primary" />
            Social Hub Manager
          </h1>
          <p className="text-muted-foreground mt-1">
            Publish temple posts, YouTube darshan reels, Instagram highlights &amp; announcements visible directly on the website&apos;s Social page.
          </p>
        </div>
        <Button variant="outline" onClick={() => void load()}>
          <RefreshCw className="h-4 w-4 mr-2" /> Refresh
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="font-heading text-lg">Publish Website Social Post</CardTitle>
          <CardDescription>
            Paste any YouTube watch/shorts URL to play directly on-site, or upload a Shringar/Festival image.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <Label>Platform</Label>
                <Select
                  value={form.platform}
                  onValueChange={(v) => setForm({ ...form, platform: v as SocialPlatform })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="temple">Temple Dispatch</SelectItem>
                    <SelectItem value="youtube">YouTube</SelectItem>
                    <SelectItem value="instagram">Instagram</SelectItem>
                    <SelectItem value="facebook">Facebook</SelectItem>
                    <SelectItem value="x">X (Twitter)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Post Title *</Label>
                <Input
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Evening Sandhya Aarti Shringar"
                  required
                />
              </div>
              <div>
                <Label>Category</Label>
                <Input
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label>Image / Thumbnail URL</Label>
                <div className="flex gap-2">
                  <Input
                    value={form.media_url}
                    onChange={(e) => setForm({ ...form, media_url: e.target.value })}
                    placeholder="https://... or upload"
                  />
                  <label className="inline-flex items-center gap-1 rounded-md border border-input px-3 text-xs cursor-pointer hover:bg-accent shrink-0">
                    {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ImagePlus className="h-3.5 w-3.5" />}
                    Upload
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => void handleUploadMedia(e.target.files?.[0])}
                    />
                  </label>
                </div>
              </div>
              <div>
                <Label>Post / YouTube Video URL (Optional)</Label>
                <Input
                  value={form.post_url}
                  onChange={(e) => setForm({ ...form, post_url: e.target.value })}
                  placeholder="https://youtube.com/watch?v=... or Instagram link"
                />
              </div>
            </div>

            <div>
              <Label>Caption / Message</Label>
              <Textarea
                rows={2}
                value={form.caption}
                onChange={(e) => setForm({ ...form, caption: e.target.value })}
                placeholder="Write description shown directly to devotees..."
              />
            </div>

            <div className="flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-2">
                <Switch
                  checked={form.is_featured}
                  onCheckedChange={(val) => setForm({ ...form, is_featured: val })}
                />
                <Label>Feature at top of Social Hub</Label>
              </div>
              <Button type="submit" disabled={saving} className="bg-gradient-saffron text-primary-foreground">
                {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Plus className="h-4 w-4 mr-2" />}
                Publish Social Post
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="font-heading text-lg">Published Social Posts ({posts.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {posts.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">
              No custom social posts yet (Gallery highlights will show automatically until you publish custom posts above).
            </p>
          ) : (
            <div className="rounded-xl border border-border overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Platform</TableHead>
                    <TableHead>Title</TableHead>
                    <TableHead>Engagement</TableHead>
                    <TableHead>Active</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {posts.map((post) => (
                    <TableRow key={post.id}>
                      <TableCell>
                        <Badge variant="outline" className="capitalize">
                          {post.platform}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-medium max-w-xs truncate">{post.title}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {post.likes_count} likes · {post.shares_count} shares
                      </TableCell>
                      <TableCell>
                        <Switch
                          checked={post.is_active}
                          onCheckedChange={() => void handleToggleActive(post)}
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-destructive"
                          onClick={() => void handleDelete(post)}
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
    </div>
  );
}
