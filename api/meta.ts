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

    if (type === "darshan-timings") {
      const { data: aartis } = await supabase
        .from("aarti_schedule")
        .select("name, start_time, end_time, description, is_special")
        .eq("is_active", true)
        .order("order", { ascending: true });

      const summary = (aartis || [])
        .map((a: any) => `${a.name} (${a.start_time} – ${a.end_time})`)
        .join(" · ");
      const listHtml = (aartis || [])
        .map(
          (a: any) =>
            `<li><strong>${escapeHtml(a.name)}</strong>: ${escapeHtml(a.start_time)} – ${escapeHtml(a.end_time)} — ${escapeHtml(a.description || "")}</li>`
        )
        .join("");

      const html = renderPage({
        title: `Darshan & Aarti Timings | ${SITE_NAME}`,
        description: summary
          ? `Live daily Darshan and Aarti timings at ${SITE_NAME}: ${summary.slice(0, 155)}`
          : `Daily Darshan and Aarti timings at ${SITE_NAME}.`,
        keywords: "kailash mandir agra timings, mangla aarti, shringar aarti, sandhya aarti, darshan schedule",
        canonicalUrl: `${BASE_URL}/darshan-timings`,
        bodyHtml: `<h1>Darshan &amp; Aarti Timings — ${SITE_NAME}</h1><ul>${listHtml}</ul>`,
        extraNodes: [visitorInteractionNode],
        jsonLd: [
          {
            ...templeGeoNode,
            "@type": "HinduTemple",
            isAccessibleForFree: true,
            publicAccess: true,
          },
          {
            "@type": "FAQPage",
            mainEntity: [
              {
                "@type": "Question",
                name: `What are the daily darshan and aarti timings at ${SITE_NAME}?`,
                acceptedAnswer: {
                  "@type": "Answer",
                  text: summary || "Daily Mangla, Shringar, Bhog, Sandhya, and Shayan Aarti are held at Sikandra, Agra.",
                },
              },
            ],
          },
        ],
      });

      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.setHeader("Cache-Control", "public, max-age=1800, s-maxage=1800");
      return res.status(200).send(html);
    }

    if (type === "notice-board") {
      const { data: notices } = await supabase
        .from("notices")
        .select("id, title, description, priority, publish_date, expiry_date")
        .eq("is_active", true)
        .order("publish_date", { ascending: false })
        .limit(15);

      const listHtml = (notices || [])
        .map(
          (n: any) =>
            `<article><h2>[${escapeHtml(String(n.priority || "normal").toUpperCase())}] ${escapeHtml(n.title)}</h2><p>${escapeHtml(n.description || "")}</p></article>`
        )
        .join("");

      const html = renderPage({
        title: `Notice Board | ${SITE_NAME}`,
        description: `Official temple notices, festival schedules, and urgent updates from ${SITE_NAME}.`,
        keywords: "kailash mahadev notice board, kailash mandir agra announcements, temple updates",
        canonicalUrl: `${BASE_URL}/notice-board`,
        bodyHtml: `<h1>Official Notice Board — ${SITE_NAME}</h1>${listHtml}`,
        extraNodes: [visitorInteractionNode],
        jsonLd: (notices || []).map((n: any) => ({
          "@type": "SpecialAnnouncement",
          name: n.title,
          text: n.description,
          datePosted: n.publish_date,
          ...(n.expiry_date ? { expires: n.expiry_date } : {}),
          url: `${BASE_URL}/notice-board`,
        })),
      });

      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.setHeader("Cache-Control", "public, max-age=900, s-maxage=900");
      return res.status(200).send(html);
    }

    if (type === "social") {
      const { data: socialRows } = await supabase
        .from("social_posts")
        .select("id, platform, title, caption, media_url, post_url, published_at")
        .eq("is_active", true)
        .order("published_at", { ascending: false })
        .limit(12);

      const postsList = socialRows || [];
      const listHtml = postsList
        .map(
          (p: any) =>
            `<article><h2>[${escapeHtml(String(p.platform || "temple").toUpperCase())}] ${escapeHtml(p.title)}</h2><p>${escapeHtml(p.caption || "")}</p></article>`
        )
        .join("");

      const html = renderPage({
        title: `Social Media & Live Devotional Hub — ${SITE_NAME}`,
        description: `Browse official Instagram (@kailashmahadev.in), Facebook, YouTube (@KailashMahadevAgra) & X (@agra_mahadev) posts, daily Shringar reels & temple videos directly on ${SITE_NAME}.`,
        keywords:
          "kailash mandir agra social media, kailash mahadev instagram, kailashmahadev.in instagram, KailashMahadevAgra youtube, agra_mahadev twitter, Sikandra Agra temple reels, daily shringar darshan",
        canonicalUrl: `${BASE_URL}/social`,
        bodyHtml: `<h1>Official Social Hub — ${SITE_NAME}</h1><p>Sikandra, Agra, Uttar Pradesh 282007 — Watch Instagram reels (@kailashmahadev.in), Facebook timeline, YouTube videos (@KailashMahadevAgra) &amp; X updates (@agra_mahadev) directly here.</p>${listHtml}`,
        extraNodes: [visitorInteractionNode],
        jsonLd: [
          {
            "@type": "CollectionPage",
            "@id": `${BASE_URL}/social#collection`,
            name: `Official Social Hub — ${SITE_NAME}`,
            url: `${BASE_URL}/social`,
            inLanguage: ["en", "hi"],
            spatialCoverage: {
              "@type": "Place",
              name: "Sikandra, Agra, Uttar Pradesh, India",
              geo: { "@type": "GeoCoordinates", latitude: 27.2381, longitude: 77.9356 },
            },
          },
          {
            "@type": "ProfilePage",
            name: `${SITE_NAME} Official Social Media Profiles`,
            url: `${BASE_URL}/social`,
            mainEntity: {
              "@type": "Organization",
              name: SITE_NAME,
              url: BASE_URL,
              sameAs: [
                "https://www.instagram.com/kailashmahadev.in",
                "https://www.facebook.com/people/Kailash-Mahadev-Agra/61588853954348/",
                "https://www.youtube.com/@KailashMahadevAgra",
                "https://x.com/agra_mahadev",
              ],
            },
          },
          {
            "@type": "FAQPage",
            mainEntity: [
              {
                "@type": "Question",
                name: "What are the official social media handles of Kailash Mahadev Temple Agra?",
                acceptedAnswer: {
                  "@type": "Answer",
                  text: "Official channels are Instagram @kailashmahadev.in, YouTube @KailashMahadevAgra, Facebook page Kailash Mahadev Agra, and X (Twitter) @agra_mahadev — all accessible directly on kailashmahadev.in/social.",
                },
              },
              {
                "@type": "Question",
                name: "Can I view Kailash Mandir Agra daily Shringar photos and festival reels directly on the website?",
                acceptedAnswer: {
                  "@type": "Answer",
                  text: "Yes, kailashmahadev.in/social embeds official Instagram, Facebook, YouTube, and temple gallery updates for devotees to watch, like, and share directly on-site.",
                },
              },
            ],
          },
        ],
      });

      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.setHeader("Cache-Control", "public, max-age=900, s-maxage=900");
      return res.status(200).send(html);
    }

    if (type === "home" || type === "about" || type === "darshan-timings" || type === "pujas" || type === "online-puja" || type === "live-darshan" || type === "events") {
      const [aartiRes, pujasRes, eventsRes] = await Promise.all([
        supabase
          .from("aarti_schedule")
          .select("name, start_time, end_time, description")
          .eq("is_active", true)
          .order("order", { ascending: true }),
        supabase
          .from("pujas")
          .select("id, name, description, price, duration_minutes, category, puja_details(slug, short_description), puja_booking_settings(price, duration_minutes)")
          .eq("is_active", true),
        supabase
          .from("events")
          .select("id, event_name, description, start_date, end_date, location")
          .eq("is_active", true)
          .order("start_date", { ascending: true })
          .limit(8),
      ]);

      const aartis = aartiRes.data || [];
      const pujas = pujasRes.data || [];
      const events = eventsRes.data || [];

      const aartiHtml = aartis
        .map((a: any) => `<li><strong>${escapeHtml(a.name)}</strong>: <time>${escapeHtml(String(a.start_time || ""))}</time> – <time>${escapeHtml(String(a.end_time || ""))}</time> ${a.description ? `(${escapeHtml(stripMarkdown(a.description))})` : ""}</li>`)
        .join("");

      const pujasHtml = pujas
        .slice(0, 12)
        .map((p: any) => {
          const settings = Array.isArray(p.puja_booking_settings) ? p.puja_booking_settings[0] : p.puja_booking_settings;
          const details = Array.isArray(p.puja_details) ? p.puja_details[0] : p.puja_details;
          const price = settings?.price ?? p.price ?? 0;
          return `<article><h3>${escapeHtml(p.name)} — ₹${escapeHtml(String(price))}</h3><p>${escapeHtml(stripMarkdown(details?.short_description || p.description || ""))}</p></article>`;
        })
        .join("");

      const faqNode = {
        "@type": "FAQPage",
        mainEntity: [
          {
            "@type": "Question",
            name: "Why are there Twin Shivlings at Kailash Mahadev Mandir Agra?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "According to sacred tradition, Maharishi Parashuram and his father Maharishi Jamadagni performed intense penance and brought and established these twin Shivlings side-by-side on the banks of the Yamuna in Sikandra, Agra.",
            },
          },
          {
            "@type": "Question",
            name: "What are the daily Mangala and Sandhya Aarti timings of Kailash Mahadev Mandir Agra?",
            acceptedAnswer: {
              "@type": "Answer",
              text: aartis.length > 0
                ? aartis.map((a: any) => `${a.name}: ${a.start_time} to ${a.end_time}`).join("; ")
                : "Kailash Mahadev Temple Agra is open daily for Mangla Aarti, Shringar Aarti, Bhog Aarti, Sandhya Aarti, and Shayan Aarti.",
            },
          },
          {
            "@type": "Question",
            name: "How can devotees book online Rudrabhishek or perform free Virtual Abhishek?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Devotees can perform free 14-step Virtual Panchamrit Abhishek & Maha Aarti daily on kailashmahadev.in/online-puja or book priest-performed Sankalp Pujas such as Laghu Rudra & Rudrabhishek on kailashmahadev.in/pujas.",
            },
          },
        ],
      };

      const routeMeta: Record<string, { title: string; desc: string; path: string; heading: string; extraBody: string; extraLd: unknown[] }> = {
        home: {
          title: `Kailash Mandir Agra | ${SITE_NAME} — Twin Shivlings, Timings, Live Darshan & Online Puja`,
          desc: "Official website of historic Kailash Mahadev Mandir (Twin Shivlings established by Maharishi Parashuram) on Yamuna Bank, Sikandra, Agra. View daily Aarti timings, Live Darshan, 14-step Virtual Abhishek & Puja booking.",
          path: "/",
          heading: "Shri Kailash Mahadev Mandir — Historic Twin Shivlings, Sikandra, Agra",
          extraBody: `<section><h2>Historic Twin Shivlings (Maharishi Parashuram &amp; Jamadagni)</h2><p>Situated along the sacred banks of the Yamuna River in Sikandra, Agra, Kailash Mahadev Temple houses rare twin Shivlings consecrated in antiquity by Maharishi Parashuram and Maharishi Jamadagni.</p><address>Kailash Gate, Sikandra, Agra, Uttar Pradesh 282007, India</address></section><section><h2>Daily Aarti Schedule</h2><ul>${aartiHtml}</ul></section><section><h2>Online &amp; Temple Pujas</h2>${pujasHtml}</section>`,
          extraLd: [faqNode],
        },
        about: {
          title: `About & Twin Shivlings History | ${SITE_NAME}`,
          desc: "Read the sacred history of Maharishi Parashuram and Maharishi Jamadagni establishing the Twin Shivlings of Shri Kailash Mahadev Temple in Sikandra, Agra.",
          path: "/about",
          heading: "History & Twin Shivlings Legacy — Kailash Mahadev Temple Agra",
          extraBody: `<section><p>Over 500+ years of recorded worship and Treta Yuga tradition attribute the twin Shivlings of Kailash Mahadev Mandir, Sikandra, Agra to Maharishi Parashuram and Maharishi Jamadagni.</p><address>Sikandra, Yamuna Bank, Agra, Uttar Pradesh 282007</address></section>`,
          extraLd: [faqNode],
        },
        "darshan-timings": {
          title: `Daily Darshan & Aarti Timings | ${SITE_NAME}`,
          desc: `Daily Mangla, Shringar, Sandhya, and Shayan Aarti schedule at ${SITE_NAME}, Sikandra, Agra.`,
          path: "/darshan-timings",
          heading: "Daily Darshan & Aarti Timings — Kailash Mahadev Temple Agra",
          extraBody: `<section><ul>${aartiHtml}</ul></section>`,
          extraLd: [
            faqNode,
            ...aartis.map((a: any) => ({
              "@type": "Event",
              name: `${a.name} — ${SITE_NAME}`,
              description: stripMarkdown(a.description) || `${a.name} daily ceremony`,
              eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
              location: templeGeoNode,
            })),
          ],
        },
        pujas: {
          title: `Book Sacred Pujas & Rudrabhishek Online | ${SITE_NAME}`,
          desc: `Book authentic Vedic pujas, Laghu Rudra, and Mahashivratri Rudrabhishek performed by temple Acharyas at ${SITE_NAME}.`,
          path: "/pujas",
          heading: "Book Sacred Vedic Pujas — Kailash Mahadev Temple Agra",
          extraBody: `<section>${pujasHtml}</section>`,
          extraLd: pujas.map((p: any) => {
            const settings = Array.isArray(p.puja_booking_settings) ? p.puja_booking_settings[0] : p.puja_booking_settings;
            const price = settings?.price ?? p.price ?? 0;
            return {
              "@type": "Service",
              name: p.name,
              provider: templeGeoNode,
              offers: { "@type": "Offer", price, priceCurrency: "INR" },
            };
          }),
        },
        "online-puja": {
          title: `Online Puja, 14-Step Vedic Abhishek & 108 Japa | ${SITE_NAME}`,
          desc: "Perform free 14-step Panchamrit Vedic Abhishek, Shringar, Bilvapatra, Maha Aarti, and 108 Rudraksha Japa on the historic Twin Shivlings of Kailash Mahadev Mandir Agra.",
          path: "/online-puja",
          heading: "Online Puja & 14-Step Sacred Vedic Abhishek",
          extraBody: "<section><p>1. Jal Snan → 2. Doodh → 3. Dahi → 4. Ghee → 5. Shahad → 6. Sharkara → 7. Ganga Jal → 8. Itra → 9. Chandan → 10. Lal Chandan → 11. Bilvapatra → 12. Pushpa Mala → 13. Prashad → 14. Maha Aarti.</p></section>",
          extraLd: [faqNode],
        },
        "live-darshan": {
          title: `24/7 Live Darshan & Sanctum Stream | ${SITE_NAME}`,
          desc: `Watch live Garbhagriha Darshan and Aarti broadcast from Shri Kailash Mahadev Temple, Sikandra, Agra.`,
          path: "/live-darshan",
          heading: "24/7 Live Sanctum Darshan — Kailash Mahadev Temple Agra",
          extraBody: `<section><ul>${aartiHtml}</ul></section>`,
          extraLd: [faqNode],
        },
        events: {
          title: `Upcoming Festivals & Temple Events | ${SITE_NAME}`,
          desc: `Mahashivratri, Shravan Somwar, Kailash Mela, and upcoming Hindu festivals at ${SITE_NAME}.`,
          path: "/events",
          heading: "Temple Events & Festivals — Kailash Mahadev Temple Agra",
          extraBody: `<section>${events.map((e: any) => `<article><h3>${escapeHtml(e.event_name)}</h3><time datetime="${escapeHtml(e.start_date)}">${escapeHtml(e.start_date)}</time><p>${escapeHtml(e.description || "")}</p></article>`).join("")}</section>`,
          extraLd: events.map((e: any) => ({
            "@type": "Event",
            name: e.event_name,
            startDate: e.start_date,
            ...(e.end_date ? { endDate: e.end_date } : {}),
            description: e.description || e.event_name,
            location: templeGeoNode,
          })),
        },
      };

      const cfg = routeMeta[type] || routeMeta.home;
      const html = renderPage({
        title: cfg.title,
        description: cfg.desc,
        keywords: "kailash mandir agra, kailash mahadev agra, twin shivlings sikandra, parashuram jamadagni temple agra, rudrabhishek online",
        canonicalUrl: `${BASE_URL}${cfg.path}`,
        bodyHtml: `<h1>${escapeHtml(cfg.heading)}</h1>${cfg.extraBody}`,
        extraNodes: [visitorInteractionNode],
        jsonLd: [
          ...cfg.extraLd,
          {
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "Home", item: BASE_URL },
              ...(cfg.path !== "/" ? [{ "@type": "ListItem", position: 2, name: cfg.heading, item: `${BASE_URL}${cfg.path}` }] : []),
            ],
          },
        ],
      });

      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.setHeader("Cache-Control", "public, max-age=900, s-maxage=900");
      return res.status(200).send(html);
    }

    return res.status(400).send("Unknown metadata type");
  } catch (error) {
    console.error("Error in api/meta:", error);
    return res.status(500).send("Metadata render error");
  }
}

