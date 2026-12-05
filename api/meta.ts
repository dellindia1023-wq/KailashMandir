import { createClient } from "@supabase/supabase-js";

declare const process: {
  env: Record<string, string | undefined>;
};

const BASE_URL = "https://kailashmahadev.in";
const SITE_NAME = "Kailash Mahadev Temple Agra";
const DEFAULT_IMAGE = `${BASE_URL}/og-image.jpg.webp`;

function escapeHtml(unsafe: string): string {
  return unsafe.replace(/[<>&'"]/g, (c) => {
    switch (c) {
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case "&":
        return "&amp;";
      case "'":
        return "&#39;";
      case '"':
        return "&quot;";
      default:
        return c;
    }
  });
}

function stripMarkdown(value?: string | null): string {
  return (value || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/!\[[^\]]*\]\([^)]+\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[#*_`>~-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function buildKnowledgeSlug(article: { id: string; slug?: string | null; question?: string | null }): string {
  if (article.slug && article.slug.trim()) return article.slug.trim();
  const raw = (article.question || "").toLowerCase().trim();
  const ascii = raw
    .replace(/[^a-z0-9\s_-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (ascii) return ascii;
  const unicode = raw
    .replace(/[^\p{L}\p{M}\p{N}\s_-]/gu, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
  return unicode || article.id;
}

const templeGeoNode = {
  "@type": "HinduTemple",
  "@id": `${BASE_URL}#hindu-temple`,
  name: SITE_NAME,
  url: BASE_URL,
  address: {
    "@type": "PostalAddress",
    streetAddress: "Sikandra",
    addressLocality: "Agra",
    addressRegion: "Uttar Pradesh",
    postalCode: "282007",
    addressCountry: "IN",
  },
  geo: {
    "@type": "GeoCoordinates",
    latitude: 27.2381,
    longitude: 77.9356,
  },
  areaServed: { "@type": "City", name: "Agra" },
  sameAs: ["https://uptourism.gov.in/"],
};

function renderPage(opts: {
  title: string;
  description: string;
  keywords: string;
  canonicalUrl: string;
  image?: string;
  ogType?: string;
  bodyHtml: string;
  jsonLd: unknown[];
  lang?: string;
  extraNodes?: unknown[];
}) {
  const img = opts.image || DEFAULT_IMAGE;
  const graph = [templeGeoNode, ...opts.jsonLd, ...(opts.extraNodes || [])];
  return `<!DOCTYPE html>
<html lang="${opts.lang || "hi"}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(opts.title)}</title>
  <meta name="description" content="${escapeHtml(opts.description)}" />
  <meta name="keywords" content="${escapeHtml(opts.keywords)}" />
  <meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1" />
  <meta name="geo.placename" content="Agra" />
  <meta name="geo.region" content="IN-UP" />
  <meta name="geo.position" content="27.2381;77.9356" />
  <meta name="ICBM" content="27.2381, 77.9356" />
  <link rel="canonical" href="${escapeHtml(opts.canonicalUrl)}" />
  <link rel="alternate" type="text/plain" href="${BASE_URL}/llms.txt" title="AI Summary" />
  <meta property="og:title" content="${escapeHtml(opts.title)}" />
  <meta property="og:description" content="${escapeHtml(opts.description)}" />
  <meta property="og:type" content="${opts.ogType || "article"}" />
  <meta property="og:url" content="${escapeHtml(opts.canonicalUrl)}" />
  <meta property="og:image" content="${escapeHtml(img)}" />
  <meta property="og:site_name" content="${SITE_NAME}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(opts.title)}" />
  <meta name="twitter:description" content="${escapeHtml(opts.description)}" />
  <meta name="twitter:image" content="${escapeHtml(img)}" />
  <script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@graph": graph })}</script>
</head>
<body>
  <header>
    <nav aria-label="Breadcrumb">
      <a href="${BASE_URL}/">Home</a> |
      <a href="${BASE_URL}/blogs">Blogs</a> |
      <a href="${BASE_URL}/knowledge">Knowledge Hub</a> |
      <a href="${BASE_URL}/pujas">Pujas</a> |
      <a href="${BASE_URL}/darshan-timings">Darshan Timings</a>
    </nav>
  </header>
  <main>
    ${opts.bodyHtml}
  </main>
  <footer>
    <p>Official Website: <a href="${BASE_URL}">${SITE_NAME}</a> — Sikandra, Agra, Uttar Pradesh 282007, India</p>
  </footer>
</body>
</html>`;
}

export default async function handler(req: any, res: any) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    return res.status(405).send("Method not allowed");
  }

  try {
    const type = String(req.query?.type || "");
    const rawSlug = decodeURIComponent(String(req.query?.slug || "")).trim();

    const supabaseUrl =
      process.env.SUPABASE_URL ||
      process.env.NEXT_PUBLIC_SUPABASE_URL ||
      process.env.VITE_SUPABASE_URL ||
      "";
    const supabaseAnonKey =
      process.env.SUPABASE_ANON_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      process.env.VITE_SUPABASE_ANON_KEY ||
      process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
      "";

    const supabase = createClient(supabaseUrl, supabaseAnonKey);

    let totalVisitors = 912;
    const utcMs = Date.now() + new Date().getTimezoneOffset() * 60000;
    const istToday = new Date(utcMs + 5.5 * 3600 * 1000).toISOString().split("T")[0];
    try {
      const { data: vRow } = await supabase
        .from("site_visitor_stats")
        .select("base_offset, real_visits")
        .eq("id", "global")
        .maybeSingle();
      if (vRow) {
        totalVisitors = Number((vRow as any).base_offset ?? 912) + Number((vRow as any).real_visits ?? 0);
      }
    } catch {
      // ignore if table not created yet
    }

    const visitorInteractionNode = {
      "@type": "WebSite",
      "@id": `${BASE_URL}#website`,
      name: SITE_NAME,
      url: BASE_URL,
      dateModified: istToday,
      interactionStatistic: {
        "@type": "InteractionCounter",
        interactionType: "https://schema.org/VisitAction",
        userInteractionCount: totalVisitors,
      },
    };

    if (type === "blog" && rawSlug) {
      const { data: blog } = await supabase
        .from("blogs")
        .select("*, category:blog_categories(name, slug)")
        .eq("slug", rawSlug)
        .eq("status", "published")
        .maybeSingle();

      if (!blog) return res.status(404).send("Blog not found");

      const plainBody = stripMarkdown(blog.content);
      const title = blog.seo_title || `${blog.title} | ${SITE_NAME}`;
      const description = blog.seo_description || stripMarkdown(blog.excerpt) || plainBody.slice(0, 160);
      const canonicalUrl = `${BASE_URL}/blog/${blog.slug}`;
      const hasDevanagari = /[\u0900-\u097F]/.test(`${blog.title} ${blog.content}`);

      const html = renderPage({
        title,
        description,
        keywords: blog.seo_keywords || `${blog.title}, kailash mahadev temple agra`,
        canonicalUrl,
        image: blog.featured_image_url || DEFAULT_IMAGE,
        lang: hasDevanagari ? "hi" : "en",
        bodyHtml: `<article><h1>${escapeHtml(blog.title)}</h1><p><strong>Summary:</strong> ${escapeHtml(description)}</p><div>${escapeHtml(plainBody)}</div></article>`,
        extraNodes: [visitorInteractionNode],
        jsonLd: [
          {
            "@type": "Article",
            headline: blog.title,
            description,
            datePublished: blog.published_at || blog.created_at,
            dateModified: blog.updated_at,
            inLanguage: hasDevanagari ? "hi" : "en",
            mainEntityOfPage: canonicalUrl,
            ...(blog.featured_image_url ? { image: blog.featured_image_url } : {}),
            author: { "@type": "Organization", name: SITE_NAME, url: BASE_URL },
            publisher: { "@type": "Organization", name: SITE_NAME, url: BASE_URL },
          },
        ],
      });

      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.setHeader("Cache-Control", "public, max-age=1800, s-maxage=1800");
      return res.status(200).send(html);
    }

    if (type === "knowledge" && rawSlug) {
      const { data: articles } = await supabase.from("knowledge_articles").select("*");
      const target = rawSlug.toLowerCase();
      const article = (articles || []).find((entry: any) => {
        const s = (entry.slug || "").trim().toLowerCase();
        const gen = buildKnowledgeSlug(entry).toLowerCase();
        return s === target || gen === target || entry.id.toLowerCase() === target;
      });

      if (!article) return res.status(404).send("Knowledge article not found");

      const resolvedSlug = buildKnowledgeSlug(article);
      const canonicalUrl = `${BASE_URL}/knowledge/${resolvedSlug}`;
      const plainAnswer = stripMarkdown(article.answer);
      const title = article.seo_title || `${article.question} | ${SITE_NAME}`;
      const description = article.seo_description || plainAnswer.slice(0, 160);
      const hasDevanagari = /[\u0900-\u097F]/.test(`${article.question} ${article.answer}`);

      const html = renderPage({
        title,
        description,
        keywords: article.seo_keywords_field || article.search_keywords || `${article.question}, kailash mahadev temple agra`,
        canonicalUrl,
        image: article.featured_image_url || DEFAULT_IMAGE,
        lang: hasDevanagari ? "hi" : "en",
        bodyHtml: `<article><h1>${escapeHtml(article.question)}</h1><p><strong>Direct Answer:</strong> ${escapeHtml(description)}</p><div>${escapeHtml(plainAnswer)}</div></article>`,
        extraNodes: [visitorInteractionNode],
        jsonLd: [
          {
            "@type": "FAQPage",
            mainEntity: [
              {
                "@type": "Question",
                name: article.question,
                url: canonicalUrl,
                acceptedAnswer: {
                  "@type": "Answer",
                  text: plainAnswer,
                  url: canonicalUrl,
                },
              },
            ],
          },
          {
            "@type": "QAPage",
            mainEntity: {
              "@type": "Question",
              name: article.question,
              answerCount: 1,
              acceptedAnswer: {
                "@type": "Answer",
                text: plainAnswer,
                url: canonicalUrl,
              },
            },
          },
        ],
      });

      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.setHeader("Cache-Control", "public, max-age=1800, s-maxage=1800");
      return res.status(200).send(html);
    }

    if (type === "puja" && rawSlug) {
      const { data: pujas } = await supabase
        .from("pujas")
        .select("*, puja_details(*), puja_booking_settings(*), puja_seo(*), puja_benefits(*)")
        .eq("is_active", true);

      const target = rawSlug.toLowerCase();
      const matched = (pujas || []).find((row: any) => {
        const d = Array.isArray(row.puja_details) ? row.puja_details[0] : row.puja_details;
        const s = (d?.slug || "").trim().toLowerCase();
        const fallback = (row.name || "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
        return s === target || fallback === target || row.id.toLowerCase() === target;
      });

      if (!matched) return res.status(404).send("Puja not found");

      const details = Array.isArray(matched.puja_details) ? matched.puja_details[0] : matched.puja_details;
      const settings = Array.isArray(matched.puja_booking_settings) ? matched.puja_booking_settings[0] : matched.puja_booking_settings;
      const seo = Array.isArray(matched.puja_seo) ? matched.puja_seo[0] : matched.puja_seo;
      const resolvedSlug = details?.slug || rawSlug;
      const canonicalUrl = `${BASE_URL}/puja/${resolvedSlug}`;
      const price = settings?.price ?? matched.price ?? 0;
      const title = seo?.seo_title || `${matched.name} | Puja Booking | ${SITE_NAME}`;
      const description = seo?.seo_description || details?.short_description || matched.description || `Book ${matched.name} at ${SITE_NAME}.`;

      const html = renderPage({
        title,
        description,
        keywords: seo?.seo_keywords || `${matched.name}, puja booking agra, kailash mahadev temple agra`,
        canonicalUrl,
        image: matched.image_url || DEFAULT_IMAGE,
        bodyHtml: `<article><h1>${escapeHtml(matched.name)}</h1><p>Offering: ₹${price}</p><p>${escapeHtml(details?.long_description || details?.description || matched.description || "")}</p></article>`,
        extraNodes: [visitorInteractionNode],
        jsonLd: [
          {
            "@type": "Service",
            name: matched.name,
            description,
            url: canonicalUrl,
            offers: { "@type": "Offer", price, priceCurrency: "INR", availability: "https://schema.org/InStock" },
          },
        ],
      });

      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.setHeader("Cache-Control", "public, max-age=1800, s-maxage=1800");
      return res.status(200).send(html);
    }

    if (type === "blogs") {
      const { data: blogs } = await supabase
        .from("blogs")
        .select("title, slug, excerpt, seo_description, published_at, created_at")
        .eq("status", "published")
        .order("published_at", { ascending: false });

      const listHtml = (blogs || [])
        .map(
          (b: any) =>
            `<li><a href="${BASE_URL}/blog/${encodeURIComponent(b.slug)}">${escapeHtml(b.title)}</a> — ${escapeHtml(stripMarkdown(b.seo_description || b.excerpt || ""))}</li>`
        )
        .join("");

      const html = renderPage({
        title: `Blog & Spiritual Insights | ${SITE_NAME}`,
        description: `Read all published spiritual articles, temple history, and heritage stories from ${SITE_NAME}.`,
        keywords: "kailash mahadev blog, agra temple articles, kailash mandir history",
        canonicalUrl: `${BASE_URL}/blogs`,
        bodyHtml: `<h1>Blog & Articles — ${SITE_NAME}</h1><ul>${listHtml}</ul>`,
        extraNodes: [visitorInteractionNode],
        jsonLd: [
          {
            "@type": "ItemList",
            numberOfItems: (blogs || []).length,
            itemListElement: (blogs || []).map((b: any, i: number) => ({
              "@type": "ListItem",
              position: i + 1,
              url: `${BASE_URL}/blog/${b.slug}`,
              name: b.title,
            })),
          },
        ],
      });

      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.setHeader("Cache-Control", "public, max-age=1800, s-maxage=1800");
      return res.status(200).send(html);
    }

    if (type === "knowledge-hub") {
      const { data: articles } = await supabase
        .from("knowledge_articles")
        .select("id, question, answer, slug, category")
        .order("created_at", { ascending: false });

      const listHtml = (articles || [])
        .map((a: any) => {
          const slug = buildKnowledgeSlug(a);
          return `<section><h2><a href="${BASE_URL}/knowledge/${encodeURIComponent(slug)}">${escapeHtml(a.question)}</a></h2><p>${escapeHtml(stripMarkdown(a.answer))}</p></section>`;
        })
        .join("");

      const html = renderPage({
        title: `Knowledge Hub & FAQs | ${SITE_NAME}`,
        description: `Official answers to frequently asked questions about ${SITE_NAME}, darshan timings, history, and online puja booking.`,
        keywords: "kailash mahadev knowledge hub, kailash mandir agra faq, agra shiva temple questions",
        canonicalUrl: `${BASE_URL}/knowledge`,
        bodyHtml: `<h1>Knowledge Hub — ${SITE_NAME}</h1>${listHtml}`,
        extraNodes: [visitorInteractionNode],
        jsonLd: [
          {
            "@type": "FAQPage",
            mainEntity: (articles || []).map((a: any) => ({
              "@type": "Question",
              name: a.question,
              acceptedAnswer: {
                "@type": "Answer",
                text: stripMarkdown(a.answer).slice(0, 1500),
              },
            })),
          },
        ],
      });

      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.setHeader("Cache-Control", "public, max-age=1800, s-maxage=1800");
      return res.status(200).send(html);
    }

    return res.status(400).send("Unknown metadata type");
  } catch (error) {
    console.error("Error in api/meta:", error);
    return res.status(500).send("Metadata render error");
  }
}

