import { useCallback, useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Phone,
  Save,
  Loader2,
  Plus,
  Trash2,
  Mail,
  MessageSquare,
  MapPin,
  HelpCircle,
  CheckCircle2,
  ExternalLink,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import {
  DEFAULT_CONTACT_SETTINGS,
  fetchContactMessagesAdmin,
  fetchContactPageSettings,
  saveContactPageSettings,
  updateContactMessageStatus,
  type ContactDeskCard,
  type ContactFaqItem,
  type ContactMessageRecord,
  type ContactPageSettings,
} from "@/lib/contactPageContent";
import { fetchSubscribersAdmin, removeSubscriberAdmin, type NewsletterSubscriber } from "@/lib/newsletter";

export default function AdminContactPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState<ContactPageSettings>(DEFAULT_CONTACT_SETTINGS);
  const [messages, setMessages] = useState<ContactMessageRecord[]>([]);
  const [subscribers, setSubscribers] = useState<NewsletterSubscriber[]>([]);
  const [updatingMsgId, setUpdatingMsgId] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [cfg, msgs, subs] = await Promise.all([
        fetchContactPageSettings(),
        fetchContactMessagesAdmin().catch(() => []),
        fetchSubscribersAdmin().catch(() => []),
      ]);
      setSettings(cfg);
      setMessages(msgs);
      setSubscribers(subs);
    } catch {
      toast.error("Failed to load Contact CMS configuration");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSaveSettings = async () => {
    setSaving(true);
    try {
      const saved = await saveContactPageSettings(settings, user?.id);
      setSettings(saved);
      toast.success("Contact Page CMS updated live!");
    } catch (err: any) {
      toast.error(err?.message || "Failed to save Contact CMS settings");
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateDeskCard = (idx: number, patch: Partial<ContactDeskCard>) => {
    setSettings((prev) => ({
      ...prev,
      desk_cards: prev.desk_cards.map((c, i) => (i === idx ? { ...c, ...patch } : c)),
    }));
  };

  const handleUpdateFaq = (idx: number, patch: Partial<ContactFaqItem>) => {
    setSettings((prev) => ({
      ...prev,
      faqs: prev.faqs.map((f, i) => (i === idx ? { ...f, ...patch } : f)),
    }));
  };

  const handleMessageStatus = async (
    msg: ContactMessageRecord,
    status: "new" | "replied" | "resolved"
  ) => {
    setUpdatingMsgId(msg.id);
    try {
      await updateContactMessageStatus(msg, status);
      setMessages((prev) => prev.map((m) => (m.id === msg.id ? { ...m, status } : m)));
      toast.success(`Inquiry marked as ${status}`);
    } catch {
      toast.error("Failed to update inquiry status");
    } finally {
      setUpdatingMsgId(null);
    }
  };

  const handleRemoveSubscriber = async (sub: NewsletterSubscriber) => {
    try {
      await removeSubscriberAdmin(sub);
      setSubscribers((prev) => prev.filter((s) => s.id !== sub.id));
      toast.success("Subscriber removed");
    } catch {
      toast.error("Could not remove subscriber");
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl bg-primary/10 flex items-center justify-center">
            <Phone className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl md:text-3xl font-bold font-heading">
              Contact Page CMS &amp; Inquiries
            </h1>
            <p className="text-sm text-muted-foreground">
              Manage Contact page details, Pilgrim helpdesk cards, FAQs, Devotee messages &amp; Temple Update email subscribers.
            </p>
          </div>
        </div>
        <a href="/contact" target="_blank" rel="noreferrer noopener">
          <Button variant="outline" size="sm">
            <ExternalLink className="h-4 w-4 mr-1.5" />
            Preview Contact Page
          </Button>
        </a>
      </div>

      <Tabs defaultValue="cms" className="space-y-6">
        <TabsList className="grid grid-cols-3 w-full max-w-lg">
          <TabsTrigger value="cms">Page CMS</TabsTrigger>
          <TabsTrigger value="messages">
            Inquiries ({messages.filter((m) => m.status === "new").length} New)
          </TabsTrigger>
          <TabsTrigger value="subscribers">
            Subscribers ({subscribers.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="cms" className="space-y-6">
          {/* Hero & Temple Details */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <MapPin className="h-5 w-5 text-primary" />
                Hero Banner, Temple Address &amp; Helpline
              </CardTitle>
              <CardDescription>
                Every field below renders dynamically on the Contact Page.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label>Hero Title</Label>
                  <Input
                    value={settings.hero_title}
                    onChange={(e) => setSettings({ ...settings, hero_title: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Hero Highlight</Label>
                  <Input
                    value={settings.hero_highlight}
                    onChange={(e) => setSettings({ ...settings, hero_highlight: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Hero Mantra</Label>
                  <Input
                    value={settings.hero_mantra}
                    onChange={(e) => setSettings({ ...settings, hero_mantra: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>Hero Badge</Label>
                  <Input
                    value={settings.hero_badge}
                    onChange={(e) => setSettings({ ...settings, hero_badge: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Sacred Banner Quote</Label>
                  <Input
                    value={settings.sacred_quote}
                    onChange={(e) => setSettings({ ...settings, sacred_quote: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Hero Subtitle</Label>
                <Textarea
                  rows={2}
                  value={settings.hero_subtitle}
                  onChange={(e) => setSettings({ ...settings, hero_subtitle: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>Address Lines (one per line)</Label>
                  <Textarea
                    rows={3}
                    value={settings.address_lines.join("\n")}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        address_lines: e.target.value.split("\n"),
                      })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Temple Hours Lines (one per line)</Label>
                  <Textarea
                    rows={3}
                    value={settings.timings_lines.join("\n")}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        timings_lines: e.target.value.split("\n"),
                      })
                    }
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label>Phone Numbers (one per line)</Label>
                  <Textarea
                    rows={2}
                    value={settings.phone_numbers.join("\n")}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        phone_numbers: e.target.value.split("\n"),
                      })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Email Addresses (one per line)</Label>
                  <Textarea
                    rows={2}
                    value={settings.email_addresses.join("\n")}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        email_addresses: e.target.value.split("\n"),
                      })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>WhatsApp Number (digits with country code)</Label>
                  <Input
                    value={settings.whatsapp_number}
                    onChange={(e) => setSettings({ ...settings, whatsapp_number: e.target.value })}
                    placeholder="918859692841"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>Google Maps Directions URL</Label>
                  <Input
                    value={settings.maps_directions_url}
                    onChange={(e) =>
                      setSettings({ ...settings, maps_directions_url: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Google Maps Embed Iframe URL</Label>
                  <Input
                    value={settings.maps_embed_url}
                    onChange={(e) => setSettings({ ...settings, maps_embed_url: e.target.value })}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Pilgrim Helpdesk Cards */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-lg">Devotional Helpdesk Cards</CardTitle>
                  <CardDescription>Quick-action cards displayed above the contact form.</CardDescription>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setSettings((prev) => ({
                      ...prev,
                      desk_cards: [
                        ...prev.desk_cards,
                        {
                          title: "New Seva Desk",
                          desc: "Describe support available at this temple desk.",
                          icon: "Flame",
                          actionLabel: "Explore",
                          actionUrl: "/pujas",
                        },
                      ],
                    }))
                  }
                >
                  <Plus className="h-4 w-4 mr-1" /> Add Desk
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {settings.desk_cards.map((desk, idx) => (
                <div key={idx} className="rounded-xl border p-3.5 grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                  <div className="md:col-span-3 space-y-1">
                    <Label className="text-xs">Title</Label>
                    <Input
                      value={desk.title}
                      onChange={(e) => handleUpdateDeskCard(idx, { title: e.target.value })}
                    />
                  </div>
                  <div className="md:col-span-4 space-y-1">
                    <Label className="text-xs">Description</Label>
                    <Input
                      value={desk.desc}
                      onChange={(e) => handleUpdateDeskCard(idx, { desc: e.target.value })}
                    />
                  </div>
                  <div className="md:col-span-2 space-y-1">
                    <Label className="text-xs">Button Label</Label>
                    <Input
                      value={desk.actionLabel}
                      onChange={(e) => handleUpdateDeskCard(idx, { actionLabel: e.target.value })}
                    />
                  </div>
                  <div className="md:col-span-2 space-y-1">
                    <Label className="text-xs">Route URL</Label>
                    <Input
                      value={desk.actionUrl}
                      onChange={(e) => handleUpdateDeskCard(idx, { actionUrl: e.target.value })}
                    />
                  </div>
                  <div className="md:col-span-1 flex justify-end">
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="text-destructive"
                      onClick={() =>
                        setSettings((prev) => ({
                          ...prev,
                          desk_cards: prev.desk_cards.filter((_, i) => i !== idx),
                        }))
                      }
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* FAQs CMS */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <HelpCircle className="h-5 w-5 text-primary" />
                    Contact Page FAQs ({settings.faqs.length})
                  </CardTitle>
                  <CardDescription>Feeds both the FAQ Accordion and Google FAQPage Schema.</CardDescription>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setSettings((prev) => ({
                      ...prev,
                      faqs: [...prev.faqs, { q: "", a: "" }],
                    }))
                  }
                >
                  <Plus className="h-4 w-4 mr-1" /> Add FAQ
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {settings.faqs.map((faq, idx) => (
                <div key={idx} className="rounded-xl border p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <Label className="text-xs font-semibold">FAQ #{idx + 1}</Label>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-7 text-destructive"
                      onClick={() =>
                        setSettings((prev) => ({
                          ...prev,
                          faqs: prev.faqs.filter((_, i) => i !== idx),
                        }))
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5 mr-1" /> Remove
                    </Button>
                  </div>
                  <Input
                    placeholder="Question"
                    value={faq.q}
                    onChange={(e) => handleUpdateFaq(idx, { q: e.target.value })}
                  />
                  <Textarea
                    rows={2}
                    placeholder="Answer"
                    value={faq.a}
                    onChange={(e) => handleUpdateFaq(idx, { a: e.target.value })}
                  />
                </div>
              ))}
            </CardContent>
          </Card>

          <Button
            onClick={handleSaveSettings}
            disabled={saving}
            size="lg"
            className="bg-gradient-saffron text-primary-foreground"
          >
            {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
            Save Contact Page CMS
          </Button>
        </TabsContent>

        <TabsContent value="messages" className="space-y-4">
          {messages.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                <MessageSquare className="h-10 w-10 mx-auto mb-2 opacity-40" />
                No devotee contact inquiries recorded yet.
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {messages.map((msg) => (
                <Card key={msg.id}>
                  <CardContent className="p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-base">{msg.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {msg.email} {msg.phone ? `· ${msg.phone}` : ""} ·{" "}
                          <Badge variant="outline" className="ml-1 text-[10px]">
                            {msg.inquiry_type}
                          </Badge>
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Select
                          value={msg.status}
                          disabled={updatingMsgId === msg.id}
                          onValueChange={(v) =>
                            void handleMessageStatus(msg, v as "new" | "replied" | "resolved")
                          }
                        >
                          <SelectTrigger className="w-32 h-8 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="new">New</SelectItem>
                            <SelectItem value="replied">Replied</SelectItem>
                            <SelectItem value="resolved">Resolved</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    {msg.subject && (
                      <p className="text-xs font-semibold text-primary">Subject: {msg.subject}</p>
                    )}
                    <p className="text-sm text-foreground/90 whitespace-pre-wrap rounded-lg bg-muted/40 p-3">
                      {msg.message}
                    </p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <a href={`mailto:${msg.email}?subject=${encodeURIComponent(`Re: ${msg.subject || "Kailash Mahadev Mandir Inquiry"}`)}`}>
                        <Button size="sm" variant="outline" className="h-7 text-xs">
                          <Mail className="h-3.5 w-3.5 mr-1" /> Reply via Email
                        </Button>
                      </a>
                      {msg.phone && (
                        <a
                          href={`https://wa.me/${msg.phone.replace(/\D/g, "")}`}
                          target="_blank"
                          rel="noreferrer noopener"
                        >
                          <Button size="sm" variant="outline" className="h-7 text-xs">
                            WhatsApp Devotee
                          </Button>
                        </a>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="subscribers" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                Temple Updates Email Subscribers ({subscribers.length})
              </CardTitle>
              <CardDescription>
                Subscribers registered from Footer and Notice Board receive automatic welcome emails and notice broadcasts.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {subscribers.length === 0 ? (
                <p className="text-sm text-muted-foreground py-6 text-center">
                  No active email subscribers yet.
                </p>
              ) : (
                <div className="space-y-2 max-h-[520px] overflow-y-auto">
                  {subscribers.map((sub) => (
                    <div
                      key={sub.id}
                      className="flex items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="font-medium truncate">{sub.email}</p>
                        <p className="text-[11px] text-muted-foreground">
                          Source: {sub.storage_source || "newsletter_subscribers"}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-destructive h-8"
                        onClick={() => void handleRemoveSubscriber(sub)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
