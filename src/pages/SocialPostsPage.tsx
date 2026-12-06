import { useEffect, useMemo, useState } from "react";
import Header from "@/components/Header";
import SEOHead from "@/components/SEOHead";
import Footer from "@/components/Footer";
import PageHeroBanner from "@/components/PageHeroBanner";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { BASE_URL, mergeKeywords, SITE_NAME, SOCIAL_LINKS, TEMPLE_ADDRESS, TEMPLE_GEO } from "@/constants/seo";
import { supabase } from "@/integrations/supabase/client";
import templeHero from "@/assets/gallery/devotees-prayer.jpg";
import {
  Check,
  ExternalLink,
  Facebook,
  Heart,
  Instagram,
  Loader2,
  MapPin,
  Play,
  Share2,
  Sparkles,
  Twitter,
  Youtube,
} from "lucide-react";
import { toast } from "sonner";
import {
  extractFacebookEmbedUrl,
  extractInstagramEmbedUrl,
  extractYouTubeEmbedUrl,
  fetchSocialPosts,
  recordSocialPostEngagement,
  resolveSocialEmbedUrl,
  type SocialPlatform,
  type SocialPostItem,
} from "@/lib/socialFeed";

const PLATFORM_META: Record<SocialPlatform, { label: string; color: string; icon: typeof Sparkles }> = {
  temple: { label: "Temple Dispatch", color: "bg-primary/15 text-primary border-primary/30", icon: Sparkles },
  instagram: { label: "Instagram", color: "bg-pink-500/15 text-pink-600 border-pink-500/30", icon: Instagram },
  facebook: { label: "Facebook", color: "bg-blue-500/15 text-blue-600 border-blue-500/30", icon: Facebook },
  youtube: { label: "YouTube", color: "bg-red-500/15 text-red-600 border-red-500/30", icon: Youtube },
  x: { label: "X (Twitter)", color: "bg-slate-500/15 text-slate-700 dark:text-slate-200 border-slate-500/30", icon: Twitter },
};

const OFFICIAL_CHANNELS = [
  { key: "instagram", label: "Instagram", handle: "@kailashmahadev.in", href: SOCIAL_LINKS.instagram, icon: Instagram },
  { key: "facebook", label: "Facebook", handle: "Kailash Mahadev Agra", href: SOCIAL_LINKS.facebook, icon: Facebook },
  { key: "youtube", label: "YouTube", handle: "@KailashMahadevAgra", href: SOCIAL_LINKS.youtube, icon: Youtube },
  { key: "x", label: "X (Twitter)", handle: "@agra_mahadev", href: SOCIAL_LINKS.twitter, icon: Twitter },
];

const SocialPostsPage = () => {
  const [posts, setPosts] = useState<SocialPostItem[]>([]);
  const [galleryMoments, setGalleryMoments] = useState<SocialPostItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [platformFilter, setPlatformFilter] = useState<string>("all");
  const [activeChannelTab, setActiveChannelTab] = useState<"instagram" | "facebook" | "youtube" | "x">("instagram");
  const [likedIds, setLikedIds] = useState<Set<string>>(new Set());
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [activeModalPost, setActiveModalPost] = useState<SocialPostItem | null>(null);

  const instagramEmbedSrc =
    extractInstagramEmbedUrl(SOCIAL_LINKS.instagram) || "https://www.instagram.com/kailashmahadev.in/embed";
  const facebookEmbedSrc =
    extractFacebookEmbedUrl(SOCIAL_LINKS.facebook) ||
    `https://www.facebook.com/plugins/page.php?href=${encodeURIComponent(SOCIAL_LINKS.facebook)}&tabs=timeline&width=500&height=520&small_header=false&adapt_container_width=true&hide_cover=false&show_facepile=true`;
  const featuredYoutubePost = useMemo(
    () => posts.find((p) => p.platform === "youtube" && (p.embed_url || extractYouTubeEmbedUrl(p.post_url))) || null,
    [posts]
  );

  useEffect(() => {
    let mounted = true;
    (async () => {
      setLoading(true);
      try {
        const [feedPosts, galleryRes] = await Promise.all([
          fetchSocialPosts(false).catch(() => [] as SocialPostItem[]),
          supabase
            .from("gallery_photos")
            .select("id, title, image_url, category, created_at")
            .eq("is_active", true)
            .order("display_order", { ascending: true })
            .limit(6),
        ]);

        if (!mounted) return;
        setPosts(feedPosts);

        const galleryAsPosts: SocialPostItem[] = ((galleryRes.data || []) as any[]).map((g) => ({
          id: `gallery-${g.id}`,
          platform: "temple",
          title: g.title,
          caption: `Shared directly from Kailash Mahadev Temple Agra · ${g.category || "Darshan"}`,
          media_url: g.image_url,
          embed_url: null,
          post_url: null,
          category: g.category || "Sanctum Darshan",
          likes_count: 0,
          shares_count: 0,
          is_featured: false,
          is_active: true,
          published_at: g.created_at || null,
        }));
        setGalleryMoments(galleryAsPosts);
      } finally {
        if (mounted) setLoading(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  const combinedPosts = useMemo(() => {
    const source = posts.length > 0 ? posts : galleryMoments;
    if (platformFilter === "all") return source;
    return source.filter((p) => p.platform === platformFilter);
  }, [posts, galleryMoments, platformFilter]);

  const handleLike = async (post: SocialPostItem) => {
    if (likedIds.has(post.id)) return;
    setLikedIds((prev) => new Set(prev).add(post.id));
    const nextStats = await recordSocialPostEngagement(post, "like");
    setPosts((curr) =>
      curr.map((p) => (p.id === post.id ? { ...p, likes_count: nextStats.likes_count } : p))
    );
    setGalleryMoments((curr) =>
      curr.map((p) => (p.id === post.id ? { ...p, likes_count: nextStats.likes_count } : p))
    );
  };

  const handleShare = async (post: SocialPostItem) => {
    const shareUrl = `${window.location.origin}/social`;
    try {
      if (navigator.share) {
        await navigator.share({ title: post.title, text: post.caption || post.title, url: shareUrl });
      } else {
        await navigator.clipboard.writeText(`${post.title} — ${shareUrl}`);
        setCopiedId(post.id);
        setTimeout(() => setCopiedId(null), 2000);
        toast.success("Post link copied to share!");
      }
      const nextStats = await recordSocialPostEngagement(post, "share");
      setPosts((curr) =>
        curr.map((p) => (p.id === post.id ? { ...p, shares_count: nextStats.shares_count } : p))
      );
    } catch {
      // Ignore user share cancellation
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <SEOHead
        title="Official Social Media Hub — Instagram, Facebook, YouTube & X | Kailash Mahadev Temple Agra"
        description="View Kailash Mahadev Temple Agra's official Instagram (@kailashmahadev.in), Facebook timeline, YouTube darshan videos (@KailashMahadevAgra) & X updates (@agra_mahadev) directly on-site. Sikandra, Agra."
        canonical="/social"
        breadcrumbLabel="Social Pages"
        keywords={mergeKeywords(
          "Kailash mandir social media",
          "Kailash mandir Agra Instagram",
          "Kailash Mahadev Agra Facebook",
          "kailashmahadev.in",
          "KailashMahadevAgra YouTube",
          "agra_mahadev X Twitter",
          "Sikandra Agra temple daily shringar reels",
          "Mahashivratri Agra temple photos videos"
        )}
        jsonLd={[
          {
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            "@id": `${BASE_URL}/social#collection`,
            name: `Official Social Hub — ${SITE_NAME}`,
            url: `${BASE_URL}/social`,
            description:
              "Integrated official Instagram, Facebook, YouTube, and X feed of Kailash Mahadev Temple, Sikandra, Agra.",
            inLanguage: ["en", "hi"],
            isPartOf: { "@id": `${BASE_URL}#website` },
            about: { "@id": `${BASE_URL}#hindu-temple` },
            spatialCoverage: {
              "@type": "Place",
              name: "Kailash Mahadev Temple, Sikandra, Agra, Uttar Pradesh",
              address: { "@type": "PostalAddress", ...TEMPLE_ADDRESS },
              geo: {
                "@type": "GeoCoordinates",
                latitude: TEMPLE_GEO.latitude,
                longitude: TEMPLE_GEO.longitude,
              },
            },
          },
          {
            "@context": "https://schema.org",
            "@type": "ProfilePage",
            name: `${SITE_NAME} Official Social Profiles`,
            url: `${BASE_URL}/social`,
            mainEntity: {
              "@type": "Organization",
              name: SITE_NAME,
              url: BASE_URL,
              sameAs: [
                SOCIAL_LINKS.facebook,
                SOCIAL_LINKS.instagram,
                SOCIAL_LINKS.youtube,
                SOCIAL_LINKS.twitter,
              ],
            },
          },
          ...(combinedPosts.length > 0
            ? [
                {
                  "@context": "https://schema.org",
                  "@type": "ItemList",
                  name: "Latest Kailash Mahadev Temple Social Posts",
                  itemListElement: combinedPosts.slice(0, 10).map((post, idx) => ({
                    "@type": "SocialMediaPosting",
                    position: idx + 1,
                    headline: post.title,
                    articleBody: post.caption || post.title,
                    url: post.post_url || `${BASE_URL}/social`,
                    ...(post.media_url ? { image: post.media_url } : {}),
                    ...(post.published_at ? { datePublished: post.published_at } : {}),
                    author: { "@type": "Organization", name: SITE_NAME },
                  })),
                },
              ]
            : []),
          {
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: [
              {
                "@type": "Question",
                name: "What are the official social media pages of Kailash Mahadev Temple Agra?",
                acceptedAnswer: {
                  "@type": "Answer",
                  text: "Kailash Mahadev Temple Agra is officially on Instagram (@kailashmahadev.in), Facebook (Kailash Mahadev Agra), YouTube (@KailashMahadevAgra), and X (@agra_mahadev). Devotees can browse all embedded feeds directly at https://kailashmahadev.in/social.",
                },
              },
              {
                "@type": "Question",
                name: "Where can I watch daily Shringar reels and festival darshan posts from Sikandra, Agra?",
                acceptedAnswer: {
                  "@type": "Answer",
                  text: "Daily Shringar photos, temple Aarti reels, and Yamuna Ghat celebration clips from Kailash Mahadev Temple, Sikandra, Agra (282007) are embedded directly on the Social Pages section of kailashmahadev.in/social.",
                },
              },
              {
                "@type": "Question",
                name: "How do I follow official Kailash Mandir Agra channels from the website?",
                acceptedAnswer: {
                  "@type": "Answer",
                  text: "Select Instagram, Facebook, YouTube, or X in the Official Channels showcase on /social to preview live posts on-site or open and follow each verified channel.",
                },
              },
            ],
          },
        ]}
      />

      <Header />
      <main>
        <PageHeroBanner
          image={templeHero}
          title="Sacred"
          highlight="Social Hub"
          subtitle="Browse our live Instagram, Facebook, YouTube & X feeds directly on our website, watch temple darshan reels, like & share."
          mantra="भक्ति संवाद · Official Channels"
          badge={
            <Badge className="bg-primary/20 text-gold-light border-gold/30 text-xs px-3 py-1 font-medium">
              Live Embedded Feeds · Sikandra, Agra
            </Badge>
          }
        />

        <section className="container mx-auto px-4 py-10 md:py-14 space-y-10">
          {/* Official Social Channel Quick Selectors */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {OFFICIAL_CHANNELS.map((ch) => {
              const Icon = ch.icon;
              const isSelected = activeChannelTab === ch.key;
              return (
                <button
                  key={ch.key}
                  type="button"
                  onClick={() => {
                    setActiveChannelTab(ch.key as "instagram" | "facebook" | "youtube" | "x");
                    const viewer = document.getElementById("embedded-social-channels");
                    viewer?.scrollIntoView({ behavior: "smooth", block: "nearest" });
                  }}
                  className={`text-left group rounded-2xl border p-4 flex items-center justify-between gap-3 transition-all ${
                    isSelected
                      ? "border-primary bg-primary/5 shadow-md ring-1 ring-primary/30"
                      : "border-border bg-card hover:border-primary/40 hover:shadow-md"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                        isSelected
                          ? "bg-primary text-primary-foreground"
                          : "bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground"
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-heading font-semibold text-sm text-foreground">{ch.label}</p>
                      <p className="text-xs text-muted-foreground truncate">{ch.handle}</p>
                    </div>
                  </div>
                  <Badge variant={isSelected ? "default" : "outline"} className="shrink-0 text-[11px]">
                    {isSelected ? "Viewing Here" : "Open Feed"}
                  </Badge>
                </button>
              );
            })}
          </div>

          {/* Direct On-Site Embedded Channel Context (Instagram, Facebook, YouTube, X) */}
          <Card id="embedded-social-channels" className="border-primary/20 overflow-hidden shadow-md">
            <CardContent className="p-4 sm:p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-4">
                <div>
                  <h2 className="font-heading text-xl md:text-2xl font-bold text-foreground">
                    Access Our Official Social Feeds Right Here
                  </h2>
                  <p className="text-xs sm:text-sm text-muted-foreground flex items-center gap-1.5 mt-1">
                    <MapPin className="h-3.5 w-3.5 text-primary shrink-0" />
                    Kailash Mahadev Temple, Sikandra, Agra — Live embedded Instagram, Facebook, YouTube &amp; X streams
                  </p>
                </div>
                <a
                  href={OFFICIAL_CHANNELS.find((c) => c.key === activeChannelTab)?.href || SOCIAL_LINKS.instagram}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Button size="sm" variant="outline" className="gap-1.5 shrink-0">
                    Open Official Profile <ExternalLink className="h-3.5 w-3.5" />
                  </Button>
                </a>
              </div>

              <Tabs
                value={activeChannelTab}
                onValueChange={(v) => setActiveChannelTab(v as "instagram" | "facebook" | "youtube" | "x")}
              >
                <TabsList className="grid grid-cols-2 sm:grid-cols-4 w-full max-w-2xl">
                  <TabsTrigger value="instagram" className="gap-1.5">
                    <Instagram className="h-4 w-4 text-pink-600" /> Instagram
                  </TabsTrigger>
                  <TabsTrigger value="facebook" className="gap-1.5">
                    <Facebook className="h-4 w-4 text-blue-600" /> Facebook
                  </TabsTrigger>
                  <TabsTrigger value="youtube" className="gap-1.5">
                    <Youtube className="h-4 w-4 text-red-600" /> YouTube
                  </TabsTrigger>
                  <TabsTrigger value="x" className="gap-1.5">
                    <Twitter className="h-4 w-4" /> X (Twitter)
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="instagram" className="mt-5">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                    <div className="lg:col-span-7 rounded-xl border border-border overflow-hidden bg-background">
                      <iframe
                        title="Kailash Mahadev Temple Official Instagram Feed (@kailashmahadev.in)"
                        src={instagramEmbedSrc}
                        className="w-full h-[520px] border-0"
                        loading="lazy"
                      />
                    </div>
                    <div className="lg:col-span-5 space-y-3">
                      <div className="rounded-xl border border-pink-500/20 bg-pink-500/5 p-4 space-y-2">
                        <Badge className="bg-pink-500/15 text-pink-600 border-pink-500/30">
                          <Instagram className="h-3 w-3 mr-1" /> @kailashmahadev.in
                        </Badge>
                        <h3 className="font-heading font-semibold text-base">
                          Daily Shringar &amp; Aarti Reels
                        </h3>
                        <p className="text-xs text-muted-foreground leading-relaxed">
                          View our official Instagram updates &amp; festival photography directly inside this page. Tap any darshan highlight below to expand in HD.
                        </p>
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        {(posts.filter((p) => p.platform === "instagram").length > 0
                          ? posts.filter((p) => p.platform === "instagram")
                          : galleryMoments
                        )
                          .slice(0, 4)
                          .map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => setActiveModalPost(item)}
                              className="group relative aspect-square rounded-lg overflow-hidden border border-border bg-muted text-left"
                            >
                              {item.media_url && (
                                <img
                                  src={item.media_url}
                                  alt={item.title}
                                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                  loading="lazy"
                                />
                              )}
                              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-2">
                                <p className="text-[11px] font-medium text-white line-clamp-1">{item.title}</p>
                              </div>
                            </button>
                          ))}
                      </div>
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="facebook" className="mt-5">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                    <div className="lg:col-span-7 flex justify-center rounded-xl border border-border overflow-hidden bg-background p-2">
                      <iframe
                        title="Kailash Mahadev Agra Official Facebook Page Feed"
                        src={facebookEmbedSrc}
                        width="500"
                        height="520"
                        className="w-full max-w-[500px] h-[520px] border-0 overflow-hidden"
                        scrolling="no"
                        allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
                        loading="lazy"
                      />
                    </div>
                    <div className="lg:col-span-5 space-y-3">
                      <div className="rounded-xl border border-blue-500/20 bg-blue-500/5 p-4 space-y-2">
                        <Badge className="bg-blue-500/15 text-blue-600 border-blue-500/30">
                          <Facebook className="h-3 w-3 mr-1" /> Kailash Mahadev Agra
                        </Badge>
                        <h3 className="font-heading font-semibold text-base">
                          Temple Community &amp; Live Event Posts
                        </h3>
                        <p className="text-xs text-muted-foreground leading-relaxed">
                          Read official temple notices, Shravan Somvar updates, and live celebration streams from our verified Facebook page right here.
                        </p>
                      </div>
                      {posts
                        .filter((p) => p.platform === "facebook")
                        .slice(0, 3)
                        .map((item) => (
                          <Card key={item.id} className="p-3 cursor-pointer hover:border-primary/40" onClick={() => setActiveModalPost(item)}>
                            <p className="font-heading font-semibold text-sm line-clamp-1">{item.title}</p>
                            {item.caption && <p className="text-xs text-muted-foreground line-clamp-2 mt-1">{item.caption}</p>}
                          </Card>
                        ))}
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="youtube" className="mt-5">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                    <div className="lg:col-span-7 rounded-xl border border-border overflow-hidden bg-black aspect-video">
                      {featuredYoutubePost ? (
                        <iframe
                          title={featuredYoutubePost.title}
                          src={featuredYoutubePost.embed_url || extractYouTubeEmbedUrl(featuredYoutubePost.post_url) || ""}
                          className="w-full h-full border-0"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-white bg-gradient-to-br from-maroon-dark to-slate-900 space-y-3">
                          <Youtube className="h-12 w-12 text-red-500" />
                          <h3 className="font-heading font-bold text-lg">
                            Kailash Mahadev Agra YouTube Channel (@KailashMahadevAgra)
                          </h3>
                          <p className="text-xs text-white/80 max-w-md">
                            Watch Mangla Aarti, Rudrabhishek, and Mahashivratri Live streams on-site. Add YouTube links in Admin Social CMS to showcase them directly in this player.
                          </p>
                          <div className="flex flex-wrap gap-2 justify-center">
                            <a href="/live-darshan">
                              <Button size="sm" className="bg-gradient-saffron text-primary-foreground">
                                Watch Live Darshan Here
                              </Button>
                            </a>
                            <a href={SOCIAL_LINKS.youtube} target="_blank" rel="noopener noreferrer">
                              <Button size="sm" variant="secondary">
                                Subscribe @KailashMahadevAgra
                              </Button>
                            </a>
                          </div>
                        </div>
                      )}
                    </div>
                    <div className="lg:col-span-5 space-y-2.5">
                      <Badge className="bg-red-500/15 text-red-600 border-red-500/30">
                        <Youtube className="h-3 w-3 mr-1" /> @KailashMahadevAgra
                      </Badge>
                      <p className="text-xs text-muted-foreground">
                        Every YouTube video published in Admin Social Manager plays directly on our website with zero external redirect required.
                      </p>
                      {posts
                        .filter((p) => p.platform === "youtube")
                        .slice(0, 3)
                        .map((item) => (
                          <Card key={item.id} className="p-3 cursor-pointer hover:border-primary/40" onClick={() => setActiveModalPost(item)}>
                            <p className="font-heading font-semibold text-sm line-clamp-1">{item.title}</p>
                            {item.caption && <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">{item.caption}</p>}
                          </Card>
                        ))}
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="x" className="mt-5">
                  <div className="rounded-xl border border-border bg-muted/30 p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center">
                          <Twitter className="h-5 w-5" />
                        </div>
                        <div>
                          <h3 className="font-heading font-bold text-base">@agra_mahadev on X (Twitter)</h3>
                          <p className="text-xs text-muted-foreground">Official festival alerts, Aarti announcements &amp; Sikandra darshan updates</p>
                        </div>
                      </div>
                      <a href={SOCIAL_LINKS.twitter} target="_blank" rel="noopener noreferrer">
                        <Button size="sm" variant="outline" className="gap-1.5">
                          Follow @agra_mahadev <ExternalLink className="h-3.5 w-3.5" />
                        </Button>
                      </a>
                    </div>
                    {posts.filter((p) => p.platform === "x").length > 0 ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {posts
                          .filter((p) => p.platform === "x")
                          .map((item) => (
                            <Card key={item.id} className="p-4 space-y-2 cursor-pointer hover:border-primary/40" onClick={() => setActiveModalPost(item)}>
                              <p className="font-heading font-semibold text-sm">{item.title}</p>
                              {item.caption && <p className="text-xs text-muted-foreground">{item.caption}</p>}
                            </Card>
                          ))}
                      </div>
                    ) : (
                      <p className="text-xs text-muted-foreground">
                        Latest X announcements posted via Temple Social CMS appear here automatically, alongside direct official X profile access above.
                      </p>
                    )}
                  </div>
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>

          {/* Platform Filter Pills */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {(["all", "temple", "youtube", "instagram", "facebook", "x"] as const).map((plat) => (
                <Button
                  key={plat}
                  size="sm"
                  variant={platformFilter === plat ? "default" : "outline"}
                  className={platformFilter === plat ? "bg-gradient-saffron text-primary-foreground" : ""}
                  onClick={() => setPlatformFilter(plat)}
                >
                  {plat === "all" ? "All Updates" : PLATFORM_META[plat].label}
                </Button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              Showing {combinedPosts.length} on-site temple post{combinedPosts.length === 1 ? "" : "s"}
            </p>
          </div>

          {/* Interactive On-Site Feed */}
          {loading ? (
            <div className="flex justify-center py-16">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : combinedPosts.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="py-12 text-center space-y-2">
                <Sparkles className="h-8 w-8 text-primary mx-auto" />
                <p className="font-heading font-semibold text-base">No posts in this category yet</p>
                <p className="text-sm text-muted-foreground">
                  Try selecting &quot;All Updates&quot; or connect via our official social handles above.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {combinedPosts.map((post) => {
                const meta = PLATFORM_META[post.platform] || PLATFORM_META.temple;
                const Icon = meta.icon;
                const ytEmbed = post.embed_url || extractYouTubeEmbedUrl(post.post_url);
                const isLiked = likedIds.has(post.id);

                return (
                  <Card
                    key={post.id}
                    className="overflow-hidden flex flex-col justify-between hover:shadow-xl transition-shadow border-border/80"
                  >
                    <div>
                      <div className="relative aspect-video bg-muted overflow-hidden">
                        {ytEmbed ? (
                          <button
                            type="button"
                            onClick={() => setActiveModalPost(post)}
                            className="w-full h-full relative group flex items-center justify-center bg-slate-900 text-white"
                          >
                            {post.media_url && (
                              <img
                                src={post.media_url}
                                alt={post.title}
                                className="absolute inset-0 w-full h-full object-cover opacity-75 group-hover:scale-105 transition-transform duration-500"
                              />
                            )}
                            <span className="relative z-10 w-14 h-14 rounded-full bg-red-600/95 flex items-center justify-center shadow-xl group-hover:scale-110 transition-transform">
                              <Play className="h-6 w-6 fill-white text-white ml-0.5" />
                            </span>
                          </button>
                        ) : post.media_url ? (
                          <button
                            type="button"
                            onClick={() => setActiveModalPost(post)}
                            className="w-full h-full block group"
                          >
                            <img
                              src={post.media_url}
                              alt={post.title}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                              loading="lazy"
                            />
                          </button>
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-primary/10 to-gold/10">
                            <Icon className="h-9 w-9 text-primary mb-2" />
                            <p className="text-xs font-medium text-muted-foreground">{meta.label}</p>
                          </div>
                        )}

                        <Badge className={`absolute top-3 left-3 border ${meta.color}`}>
                          <Icon className="h-3 w-3 mr-1" />
                          {meta.label}
                        </Badge>
                      </div>

                      <CardContent className="p-4 space-y-2">
                        <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                          <span>{post.category || "Temple Update"}</span>
                          {post.published_at && (
                            <span>{new Date(post.published_at).toLocaleDateString("en-IN")}</span>
                          )}
                        </div>
                        <h3 className="font-heading font-bold text-base text-foreground line-clamp-2">
                          {post.title}
                        </h3>
                        {post.caption && (
                          <p className="text-xs text-muted-foreground line-clamp-3 leading-relaxed">
                            {post.caption}
                          </p>
                        )}
                      </CardContent>
                    </div>

                    <div className="px-4 pb-4 pt-2 border-t border-border/60 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant={isLiked ? "default" : "ghost"}
                          className={`h-8 px-2.5 text-xs ${isLiked ? "bg-rose-500 text-white hover:bg-rose-600" : ""}`}
                          onClick={() => void handleLike(post)}
                        >
                          <Heart className={`h-3.5 w-3.5 mr-1 ${isLiked ? "fill-white" : ""}`} />
                          {post.likes_count}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="h-8 px-2.5 text-xs"
                          onClick={() => void handleShare(post)}
                        >
                          {copiedId === post.id ? (
                            <Check className="h-3.5 w-3.5 mr-1 text-emerald-600" />
                          ) : (
                            <Share2 className="h-3.5 w-3.5 mr-1" />
                          )}
                          Share
                        </Button>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-8 text-xs"
                          onClick={() => setActiveModalPost(post)}
                        >
                          View Here
                        </Button>
                        {post.post_url && (
                          <a href={post.post_url} target="_blank" rel="noopener noreferrer">
                            <Button type="button" size="icon" variant="ghost" className="h-8 w-8" title="Open original">
                              <ExternalLink className="h-3.5 w-3.5" />
                            </Button>
                          </a>
                        )}
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Interactive On-Site Media / Post Viewer Modal */}
      <Dialog open={!!activeModalPost} onOpenChange={(open) => !open && setActiveModalPost(null)}>
        <DialogContent className="max-w-2xl">
          {activeModalPost && (
            <>
              <DialogHeader>
                <DialogTitle className="font-heading">{activeModalPost.title}</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                {(() => {
                  const embedSrc = resolveSocialEmbedUrl(activeModalPost);
                  if (embedSrc) {
                    const isTallSocial =
                      embedSrc.includes("instagram.com") || embedSrc.includes("facebook.com");
                    return (
                      <div
                        className={`w-full rounded-xl overflow-hidden bg-black/5 border border-border ${
                          isTallSocial ? "h-[480px]" : "aspect-video bg-black"
                        }`}
                      >
                        <iframe
                          title={activeModalPost.title}
                          src={embedSrc}
                          width="100%"
                          height="100%"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                        />
                      </div>
                    );
                  }
                  if (activeModalPost.media_url) {
                    return (
                      <img
                        src={activeModalPost.media_url}
                        alt={activeModalPost.title}
                        className="w-full max-h-[60vh] object-contain rounded-xl bg-muted"
                      />
                    );
                  }
                  return null;
                })()}
                {activeModalPost.caption && (
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap leading-relaxed">
                    {activeModalPost.caption}
                  </p>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Footer />
    </div>
  );
};

export default SocialPostsPage;
