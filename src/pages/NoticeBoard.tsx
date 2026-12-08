import { useEffect, useState } from "react";
import SEOHead from "@/components/SEOHead";
import { supabase } from "@/integrations/supabase/client";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import PageHeroBanner from "@/components/PageHeroBanner";
import sanctumOverview from "@/assets/gallery/sanctum-overview.jpg";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Megaphone, AlertTriangle, Info, Search, Share2, BellRing, Check } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { subscribeTempleUpdates } from "@/lib/newsletter";
import { BASE_URL, TEMPLE_GEO } from "@/constants/seo";

interface Notice {
  id: string;
  title: string;
  description: string;
  priority: "normal" | "important" | "urgent";
  publish_date: string;
  expiry_date: string | null;
  created_at: string;
}

const NoticeBoard = ({ embedded = false }: { embedded?: boolean }) => {
  const [notices, setNotices] = useState<Notice[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [subEmail, setSubEmail] = useState("");
  const [subscribing, setSubscribing] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    const fetchNotices = async () => {
      const { data } = await supabase
        .from("notices")
        .select("*")
        .eq("is_active", true)
        .order("priority", { ascending: true })
        .order("publish_date", { ascending: false });

      const todayStr = new Date().toISOString().slice(0, 10);
      const valid = ((data as Notice[]) || []).filter(
        (n) => !n.expiry_date || n.expiry_date >= todayStr
      );
      setNotices(valid);
      setLoading(false);
    };
    void fetchNotices();
  }, []);

  const filtered = notices.filter((n) => {
    const matchSearch =
      n.title.toLowerCase().includes(search.toLowerCase()) ||
      n.description.toLowerCase().includes(search.toLowerCase());
    const matchFilter = filter === "all" || n.priority === filter;
    return matchSearch && matchFilter;
  });

  const urgentNotices = filtered.filter((n) => n.priority === "urgent");
  const otherNotices = filtered.filter((n) => n.priority !== "urgent");

  const priorityConfig = {
    urgent: {
      icon: AlertTriangle,
      label: "Urgent",
      className: "bg-destructive text-destructive-foreground",
      border: "border-destructive/50",
    },
    important: {
      icon: Megaphone,
      label: "Important",
      className: "bg-orange-500 text-white",
      border: "border-orange-500/50",
    },
    normal: {
      icon: Info,
      label: "Normal",
      className: "bg-secondary text-secondary-foreground",
      border: "border-border",
    },
  };

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubscribing(true);
    try {
      const res = await subscribeTempleUpdates(subEmail);
      toast.success(
        res.alreadySubscribed
          ? "You are already subscribed to Temple Notice Alerts! 🙏"
          : res.emailSent
            ? "Subscribed! Confirmation email sent to your inbox. 🙏"
            : "Subscribed! You'll receive instant alerts for new notices. 🙏"
      );
      setSubEmail("");
    } catch (err: any) {
      toast.error(err?.message || "Please enter a valid email address");
    } finally {
      setSubscribing(false);
    }
  };

  const handleShareNotice = async (notice: Notice) => {
    const shareUrl = `${window.location.origin}/notice-board?notice=${encodeURIComponent(notice.id)}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: notice.title, text: notice.description.slice(0, 140), url: shareUrl });
      } else {
        await navigator.clipboard.writeText(`${notice.title} — ${shareUrl}`);
        setCopiedId(notice.id);
        setTimeout(() => setCopiedId(null), 2000);
        toast.success("Notice link copied!");
      }
    } catch {
      // ignore cancel
    }
  };

  const latestSummary = notices
    .slice(0, 3)
    .map((n) => `${n.title}: ${n.description.slice(0, 120)}`)
    .join(" | ");

  return (
    <div className={embedded ? "space-y-6" : "min-h-screen bg-background"}>
      {!embedded && (
        <>
          <SEOHead
        title="Kailash Mandir Agra Notice Board | Live Temple Announcements & Updates"
        description={
          latestSummary
            ? `Latest announcements from Kailash Mahadev Temple, Sikandra, Agra: ${latestSummary.slice(0, 155)}`
            : "Latest official announcements, festival notices, and darshan schedule updates from Kailash Mahadev Temple, Sikandra, Agra."
        }
        canonical="/notice-board"
        breadcrumbLabel="Notice Board"
        jsonLd={[
          {
            "@context": "https://schema.org",
            "@type": "WebPage",
            name: "Notice Board – Kailash Mahadev Temple Agra",
            description:
              "Official announcements, urgent festival alerts, and schedule revisions from Kailash Mahadev Temple, Sikandra, Agra.",
            url: `${BASE_URL}/notice-board`,
            spatialCoverage: {
              "@type": "Place",
              name: "Sikandra, Agra, Uttar Pradesh, India",
              geo: {
                "@type": "GeoCoordinates",
                latitude: TEMPLE_GEO.latitude,
                longitude: TEMPLE_GEO.longitude,
              },
            },
          },
          ...notices.slice(0, 10).map((n) => ({
            "@context": "https://schema.org",
            "@type": "SpecialAnnouncement",
            name: n.title,
            text: n.description,
            datePosted: n.publish_date,
            ...(n.expiry_date ? { expires: n.expiry_date } : {}),
            category: "https://www.wikidata.org/wiki/Q44539",
            url: `${BASE_URL}/notice-board?notice=${encodeURIComponent(n.id)}`,
            announcementLocation: {
              "@type": "HinduTemple",
              name: "Kailash Mahadev Temple Agra",
              address: {
                "@type": "PostalAddress",
                streetAddress: "Sikandra",
                addressLocality: "Agra",
                addressRegion: "Uttar Pradesh",
                postalCode: "282007",
                addressCountry: "IN",
              },
            },
          })),
          {
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: [
              {
                "@type": "Question",
                name: "What are the latest notices and announcements at Kailash Mahadev Temple Agra?",
                acceptedAnswer: {
                  "@type": "Answer",
                  text:
                    latestSummary ||
                    "Check the Kailash Mahadev Temple Agra Notice Board for current festival timings, special pujas, and urgent announcements.",
                },
              },
            ],
          },
        ]}
      />
      <Header />
        </>
      )}
      <main>
        {embedded ? (
          <div className="rounded-2xl border border-border/70 bg-card/80 p-5 shadow-xs mb-4">
            <Badge className="mb-2 bg-primary/10 text-primary border-primary/20 text-xs">
              मंदिर सूचना पट्ट · Live Announcements
            </Badge>
            <h2 className="font-heading text-2xl font-bold text-foreground">
              Official Temple Notice Board
            </h2>
            <p className="text-sm text-muted-foreground mt-1">
              Stay updated with important announcements, festival alerts, and schedule revisions.
            </p>
          </div>
        ) : (
          <PageHeroBanner
            image={sanctumOverview}
            title="Official"
            highlight="Notice Board"
            subtitle="Stay updated with important announcements, festival alerts, and schedule revisions."
            mantra="सूचना एवं महत्वपूर्ण निर्देश"
            badge={
              <Badge className="bg-primary/20 text-gold-light border-gold/30 text-xs px-3 py-1 font-medium">
                मंदिर सूचना पट्ट · Live Announcements
              </Badge>
            }
          />
        )}

        <div className={embedded ? "space-y-6" : "container mx-auto px-4 py-8 md:py-12 space-y-8"}>
          {/* Email Alert Subscription Strip */}
          <Card className="max-w-3xl mx-auto border-primary/25 bg-primary/5">
            <CardContent className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-full bg-gradient-saffron text-primary-foreground flex items-center justify-center shrink-0">
                  <BellRing className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-heading font-semibold text-base text-foreground">
                    Get Instant Notice Alerts by Email
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Receive official temple announcements and festival alerts directly in your inbox.
                  </p>
                </div>
              </div>
              <form onSubmit={handleSubscribe} className="flex gap-2 w-full md:w-auto">
                <Input
                  type="email"
                  required
                  placeholder="Enter your email"
                  value={subEmail}
                  onChange={(e) => setSubEmail(e.target.value)}
                  className="bg-background md:w-56"
                />
                <Button type="submit" disabled={subscribing} className="bg-gradient-saffron text-primary-foreground shrink-0">
                  {subscribing ? <Loader2 className="h-4 w-4 animate-spin" /> : "Subscribe"}
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Search & Filter */}
          <div className="flex flex-col sm:flex-row gap-3 max-w-xl mx-auto">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search notices..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={filter} onValueChange={setFilter}>
              <SelectTrigger className="w-full sm:w-[150px]">
                <SelectValue placeholder="Filter" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="urgent">Urgent</SelectItem>
                <SelectItem value="important">Important</SelectItem>
                <SelectItem value="normal">Normal</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {loading ? (
            <div className="flex justify-center py-16">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : filtered.length === 0 ? (
            <p className="text-center text-muted-foreground py-16">No active notices found.</p>
          ) : (
            <div className="space-y-6 max-w-3xl mx-auto">
              {[...urgentNotices, ...otherNotices].map((notice) => {
                const config = priorityConfig[notice.priority];
                const Icon = config.icon;
                const isUrgent = notice.priority === "urgent";
                return (
                  <Card
                    key={notice.id}
                    className={`${isUrgent ? "border-2 bg-destructive/5" : "border"} ${config.border} hover:shadow-md transition-shadow`}
                  >
                    <CardHeader className="pb-2">
                      <div className="flex items-start justify-between gap-2">
                        <CardTitle className={`font-heading text-lg flex items-center gap-2 ${isUrgent ? "text-destructive" : ""}`}>
                          <Icon className={`h-5 w-5 ${isUrgent ? "" : "text-primary"}`} />
                          {notice.title}
                        </CardTitle>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <Badge className={config.className}>{config.label}</Badge>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7"
                            onClick={() => void handleShareNotice(notice)}
                            title="Share notice"
                          >
                            {copiedId === notice.id ? (
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                            ) : (
                              <Share2 className="h-3.5 w-3.5" />
                            )}
                          </Button>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <p className="text-foreground/90 mb-3 whitespace-pre-wrap">{notice.description}</p>
                      <p className="text-xs text-muted-foreground">
                        Published: {format(new Date(notice.publish_date), "dd MMM yyyy")}
                        {notice.expiry_date && ` • Valid Until: ${format(new Date(notice.expiry_date), "dd MMM yyyy")}`}
                      </p>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </main>
      {!embedded && <Footer />}
    </div>
  );
};

export default NoticeBoard;
