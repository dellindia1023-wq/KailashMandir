import { useEffect, useRef } from "react";
import { Link, useParams } from "react-router-dom";
import { useKnowledgeArticles } from "@/hooks/useBlog";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Loader2, ArrowLeft, BookOpen, Compass, HeartHandshake, PhoneCall } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEOHead from "@/components/SEOHead";
import { BASE_URL, TEMPLE_ADDRESS, TEMPLE_GEO } from "@/constants/seo";
import {
  buildContentAutomationMetadata,
  buildKnowledgeContentMetadata,
  buildKnowledgeArticleSlug,
} from "@/lib/contentSeo";
import { MarkdownContent } from "@/components/MarkdownContent";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";

const stripMarkdown = (value?: string) =>
  (value || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/!\[[^\]]*\]\([^)]+\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[#*_`>~-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

export default function KnowledgeDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { data: articles = [], isLoading } = useKnowledgeArticles();
  const incrementedIdRef = useRef<string | null>(null);

  const normalizedParam = decodeURIComponent(slug || "").trim().toLowerCase();

  const article = articles.find((entry) => {
    const rawSlug = (entry.slug || "").trim().toLowerCase();
    const generatedSlug = buildKnowledgeArticleSlug(entry.slug?.trim() || entry.question || entry.id).toLowerCase();
    return rawSlug === normalizedParam || generatedSlug === normalizedParam || entry.id.toLowerCase() === normalizedParam;
  });

  useEffect(() => {
    if (!article?.id || incrementedIdRef.current === article.id) return;
    incrementedIdRef.current = article.id;
    void (async () => {
      try {
        await supabase
          .from("knowledge_articles")
          .update({ view_count: (article.view_count || 0) + 1 })
          .eq("id", article.id);
      } catch {
        // Silent fail if anon RLS blocks update
      }
    })();
  }, [article?.id, article?.view_count]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (!article) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
        <p className="text-lg text-muted-foreground">Knowledge article not found.</p>
        <Link to="/knowledge" className="text-primary hover:underline">
          Back to the Knowledge Hub
        </Link>
      </div>
    );
  }

  const generatedSlug = article.slug?.trim() || buildKnowledgeArticleSlug(article.question || article.id);
  const canonicalUrl = `${BASE_URL}/knowledge/${generatedSlug}`;
  const plainAnswer = stripMarkdown(article.answer);
  const hasDevanagari = /[\u0900-\u097F]/.test(`${article.question} ${article.answer}`);

  const knowledgeMetadata = buildKnowledgeContentMetadata({
    question: article.question,
    answer: article.answer,
    category: article.category,
    slug: generatedSlug,
    baseUrl: BASE_URL,
  });

  const automationMetadata = buildContentAutomationMetadata({
    question: article.question,
    answer: article.answer,
    content: article.answer,
    category: article.category,
    slug: generatedSlug,
    baseUrl: BASE_URL,
    type: "knowledge",
  });

  const relatedTopicLinks = automationMetadata.smart_linking?.contextual_links || [];

  // Use actual related Knowledge Hub articles from Supabase (never fake broken links)
  const sameCategoryArticles = articles.filter(
    (entry) =>
      entry.id !== article.id &&
      (entry.category || "").toLowerCase() === (article.category || "").toLowerCase()
  );
  const otherArticles = articles.filter(
    (entry) =>
      entry.id !== article.id &&
      (entry.category || "").toLowerCase() !== (article.category || "").toLowerCase()
  );
  const relatedDbArticles = [...sameCategoryArticles, ...otherArticles].slice(0, 4);

  const seoTitle = article.seo_title || `${article.question} | Kailash Mahadev Temple Agra`;
  const seoDescription =
    article.seo_description ||
    plainAnswer.slice(0, 160) ||
    `Find answers about ${article.question} at Kailash Mahadev Temple Agra.`;
  const seoKeywords =
    article.seo_keywords_field ||
    article.search_keywords ||
    `${article.question}, ${article.category || "Temple Guidance"}, kailash mahadev temple agra, kailash mandir agra, faq`;

  // Full AEO: FAQPage + QAPage + Speakable + GEO HinduTemple schemas
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: article.question,
        url: canonicalUrl,
        acceptedAnswer: {
          "@type": "Answer",
          text: plainAnswer.slice(0, 2000),
          url: canonicalUrl,
        },
      },
      ...relatedDbArticles.slice(0, 3).map((rel) => {
        const relSlug = rel.slug?.trim() || buildKnowledgeArticleSlug(rel.question || rel.id);
        return {
          "@type": "Question",
          name: rel.question,
          url: `${BASE_URL}/knowledge/${relSlug}`,
          acceptedAnswer: {
            "@type": "Answer",
            text: stripMarkdown(rel.answer).slice(0, 600),
            url: `${BASE_URL}/knowledge/${relSlug}`,
          },
        };
      }),
    ],
  };

  const qaPageSchema = {
    "@context": "https://schema.org",
    "@type": "QAPage",
    mainEntity: {
      "@type": "Question",
      name: article.question,
      text: article.question,
      answerCount: 1,
      dateCreated: article.created_at,
      author: {
        "@type": "Organization",
        name: "Kailash Mahadev Temple Agra",
        url: BASE_URL,
      },
      acceptedAnswer: {
        "@type": "Answer",
        text: plainAnswer.slice(0, 2000),
        dateCreated: article.updated_at || article.created_at,
        url: canonicalUrl,
        author: {
          "@type": "Organization",
          name: "Kailash Mahadev Temple Agra",
          url: BASE_URL,
        },
      },
    },
  };

  const articleSchema = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: article.question,
    description: seoDescription,
    datePublished: article.created_at,
    dateModified: article.updated_at || article.created_at,
    inLanguage: hasDevanagari ? "hi" : "en",
    keywords: seoKeywords,
    articleSection: article.category || "Temple Guidance",
    mainEntityOfPage: canonicalUrl,
    ...(article.featured_image_url ? { image: article.featured_image_url } : {}),
    author: {
      "@type": "Organization",
      name: "Kailash Mahadev Temple Agra",
      url: BASE_URL,
    },
    publisher: {
      "@type": "Organization",
      name: "Kailash Mahadev Temple Agra",
      url: BASE_URL,
      logo: {
        "@type": "ImageObject",
        url: `${BASE_URL}/icons/icon-512x512.png`,
      },
    },
    speakable: {
      "@type": "SpeakableSpecification",
      cssSelector: ["h1", "article"],
    },
  };

  const geoTempleSchema = {
    "@context": "https://schema.org",
    "@type": "HinduTemple",
    name: "Kailash Mahadev Temple Agra",
    description: "Ancient Shiva Temple in Sikandra, Agra — official spiritual knowledge hub and devotee guide.",
    url: BASE_URL,
    address: {
      "@type": "PostalAddress",
      ...TEMPLE_ADDRESS,
    },
    geo: {
      "@type": "GeoCoordinates",
      latitude: Number(TEMPLE_GEO.latitude),
      longitude: Number(TEMPLE_GEO.longitude),
    },
    areaServed: {
      "@type": "City",
      name: "Agra",
    },
  };

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: BASE_URL },
      { "@type": "ListItem", position: 2, name: "Knowledge Hub", item: `${BASE_URL}/knowledge` },
      { "@type": "ListItem", position: 3, name: article.question, item: canonicalUrl },
    ],
  };

  const searchActionSchema = {
    "@context": "https://schema.org",
    "@type": "SearchAction",
    target: {
      "@type": "EntryPoint",
      urlTemplate: `${BASE_URL}/knowledge?query={search_term_string}`,
    },
    "query-input": "required name=search_term_string",
  };

  return (
    <>
      <SEOHead
        title={seoTitle}
        description={seoDescription}
        keywords={seoKeywords}
        canonical={`/knowledge/${generatedSlug}`}
        ogImage={article.featured_image_url || undefined}
        ogLocale={hasDevanagari ? "hi_IN" : "en_US"}
        ogType="article"
        articlePublishedTime={article.created_at}
        articleModifiedTime={article.updated_at}
        section={article.category || "Temple Guidance"}
        tags={[article.category || "temple guidance", ...(article.search_keywords ? article.search_keywords.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 4) : [])]}
        breadcrumbLabel={article.question}
        jsonLd={[faqSchema, qaPageSchema, articleSchema, geoTempleSchema, breadcrumbSchema, searchActionSchema]}
      />
      <div className="min-h-screen bg-background text-foreground">
        <Header />
        <main className="pt-24">
          <div className="container mx-auto px-4 py-10 md:px-6 lg:py-16">
            <div className="mx-auto max-w-4xl">
              <Breadcrumb className="mb-6">
                <BreadcrumbList>
                  <BreadcrumbItem>
                    <BreadcrumbLink asChild>
                      <Link to="/">Home</Link>
                    </BreadcrumbLink>
                  </BreadcrumbItem>
                  <BreadcrumbSeparator />
                  <BreadcrumbItem>
                    <BreadcrumbLink asChild>
                      <Link to="/knowledge">Knowledge Hub</Link>
                    </BreadcrumbLink>
                  </BreadcrumbItem>
                  <BreadcrumbSeparator />
                  <BreadcrumbItem>
                    <BreadcrumbPage>{article.question}</BreadcrumbPage>
                  </BreadcrumbItem>
                </BreadcrumbList>
              </Breadcrumb>

              <div className="mb-8 rounded-3xl border border-border/70 bg-card/80 p-8 shadow-sm">
                {article.category && (
                  <Link
                    to={`/knowledge/category/${article.category.toLowerCase().replace(/\s+/g, "-")}`}
                    className="mb-4 inline-flex items-center gap-2 text-sm text-primary hover:underline"
                  >
                    <BookOpen className="h-4 w-4" /> {article.category}
                  </Link>
                )}
                <div className="mb-4 flex flex-wrap gap-2">
                  <Badge>{article.category || "General"}</Badge>
                  <Badge variant="outline">Knowledge Article</Badge>
                  <Badge variant="secondary">Sikandra, Agra</Badge>
                </div>
                <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{article.question}</h1>
                <p className="mt-4 text-lg text-muted-foreground">{seoDescription}</p>
                <div className="mt-6 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
                  <span className="inline-flex items-center gap-2">
                    <BookOpen className="h-4 w-4" />
                    {automationMetadata.reading_time_minutes} min read
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <Compass className="h-4 w-4" />
                    Official Kailash Mahadev Temple Guidance
                  </span>
                </div>
              </div>

              {article.featured_image_url && (
                <div className="mb-8 overflow-hidden rounded-3xl border border-border/70">
                  <img
                    src={article.featured_image_url}
                    alt={article.image_alt || article.question}
                    className="max-h-96 w-full object-cover"
                  />
                </div>
              )}

              {article.featured_video_url && (
                <div className="mb-8 overflow-hidden rounded-3xl border border-border/70 bg-black/5">
                  {article.featured_video_url.includes("youtube") || article.featured_video_url.includes("youtu.be") ? (
                    <iframe
                      src={article.featured_video_url
                        .replace("watch?v=", "embed/")
                        .replace("youtu.be/", "www.youtube.com/embed/")}
                      className="aspect-video w-full"
                      title={article.question}
                      allowFullScreen
                    />
                  ) : (
                    <video src={article.featured_video_url} controls className="aspect-video w-full object-cover" />
                  )}
                </div>
              )}

              <article className="rounded-3xl border border-border/70 bg-card/80 p-6 sm:p-8 shadow-sm">
                {knowledgeMetadata.answer_first_paragraph && (
                  <div className="mb-6 rounded-2xl border border-primary/20 bg-primary/5 p-4 text-sm text-foreground">
                    <strong className="font-semibold text-primary block mb-1">Direct Answer</strong>
                    <p className="leading-relaxed">{knowledgeMetadata.answer_first_paragraph}</p>
                  </div>
                )}
                <div className="prose prose-slate max-w-none dark:prose-invert">
                  <MarkdownContent content={article.answer || ""} />
                </div>
              </article>

              <section className="mt-8 rounded-3xl border border-border/70 bg-card/80 p-6 shadow-sm">
                <h2 className="text-xl font-semibold">Explore related temple guidance</h2>
                <div className="mt-5 flex flex-wrap gap-2">
                  <Link to="/knowledge" className="rounded-full border border-primary/20 px-3 py-2 text-sm text-primary transition hover:bg-primary/10">
                    Knowledge Hub
                  </Link>
                  <Link to="/blogs" className="rounded-full border border-primary/20 px-3 py-2 text-sm text-primary transition hover:bg-primary/10">
                    Blog Archive
                  </Link>
                  <Link to="/darshan-timings" className="rounded-full border border-primary/20 px-3 py-2 text-sm text-primary transition hover:bg-primary/10">
                    Darshan timings
                  </Link>
                  <Link to="/pujas" className="rounded-full border border-primary/20 px-3 py-2 text-sm text-primary transition hover:bg-primary/10">
                    Puja booking
                  </Link>
                  <Link to="/events" className="rounded-full border border-primary/20 px-3 py-2 text-sm text-primary transition hover:bg-primary/10">
                    Temple events
                  </Link>
                  <Link to="/contact" className="rounded-full border border-primary/20 px-3 py-2 text-sm text-primary transition hover:bg-primary/10">
                    Contact temple
                  </Link>
                </div>
              </section>

              {relatedTopicLinks.length > 0 && (
                <section className="mt-8 rounded-3xl border border-border/70 bg-card/80 p-6 shadow-sm">
                  <h2 className="text-xl font-semibold">Related topics</h2>
                  <div className="mt-5 flex flex-wrap gap-2">
                    {relatedTopicLinks.map((link) => (
                      <Link key={link.href} to={link.href} className="rounded-full border border-primary/20 px-3 py-2 text-sm text-primary transition hover:bg-primary/10">
                        {link.label}
                      </Link>
                    ))}
                  </div>
                </section>
              )}

              {relatedDbArticles.length > 0 && (
                <section className="mt-8 rounded-3xl border border-border/70 bg-card/80 p-6 shadow-sm">
                  <h2 className="text-xl font-semibold">Related questions</h2>
                  <div className="mt-5 space-y-3">
                    {relatedDbArticles.map((item) => {
                      const relSlug = item.slug?.trim() || buildKnowledgeArticleSlug(item.question || item.id);
                      return (
                        <Link
                          key={item.id}
                          to={`/knowledge/${relSlug}`}
                          className="block rounded-xl border border-border/60 bg-background/70 p-3.5 transition hover:border-primary hover:text-primary"
                        >
                          <p className="font-medium">{item.question}</p>
                          <p className="mt-1 text-sm text-muted-foreground line-clamp-2">{stripMarkdown(item.answer)}</p>
                        </Link>
                      );
                    })}
                  </div>
                </section>
              )}

              <section className="mt-8 rounded-3xl border border-border/70 bg-card/80 p-6 shadow-sm">
                <h2 className="text-xl font-semibold">Related resources</h2>
                <div className="mt-5 grid gap-3 md:grid-cols-3">
                  <Link to="/darshan-timings" className="rounded-xl border border-border/70 bg-background/80 p-4 transition hover:border-primary hover:text-primary">
                    <div className="flex items-center gap-2">
                      <Compass className="h-4 w-4" /> <span className="font-medium">Darshan Timings</span>
                    </div>
                    <p className="mt-2 text-sm text-muted-foreground">Plan your visit with current timings and guidance.</p>
                  </Link>
                  <Link to="/pujas" className="rounded-xl border border-border/70 bg-background/80 p-4 transition hover:border-primary hover:text-primary">
                    <div className="flex items-center gap-2">
                      <HeartHandshake className="h-4 w-4" /> <span className="font-medium">Puja Booking</span>
                    </div>
                    <p className="mt-2 text-sm text-muted-foreground">Reserve sacred rituals and special ceremonies.</p>
                  </Link>
                  <Link to="/contact" className="rounded-xl border border-border/70 bg-background/80 p-4 transition hover:border-primary hover:text-primary">
                    <div className="flex items-center gap-2">
                      <PhoneCall className="h-4 w-4" /> <span className="font-medium">Contact the temple</span>
                    </div>
                    <p className="mt-2 text-sm text-muted-foreground">Get support, directions, or more information.</p>
                  </Link>
                </div>
              </section>

              <div className="mt-8">
                <Link to="/knowledge" className="inline-flex items-center gap-2 text-primary hover:underline">
                  <ArrowLeft className="h-4 w-4" /> Back to the Knowledge Hub
                </Link>
              </div>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    </>
  );
}
