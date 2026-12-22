import { createClient } from "@supabase/supabase-js";

declare const process: {
  env: Record<string, string | undefined>;
};

const STATIC_URLS = [
  { loc: "https://kailashmahadev.in/", lastmod: "2026-12-06", changefreq: "daily", priority: "1.0" },
  { loc: "https://kailashmahadev.in/about", lastmod: "2026-12-22", changefreq: "monthly", priority: "0.95" },
  { loc: "https://kailashmahadev.in/online-puja", lastmod: "2026-12-22", changefreq: "daily", priority: "0.95" },
  { loc: "https://kailashmahadev.in/darshan-timings", lastmod: "2026-12-22", changefreq: "daily", priority: "0.95" },
  { loc: "https://kailashmahadev.in/pujas", lastmod: "2026-12-06", changefreq: "weekly", priority: "0.95" },
  { loc: "https://kailashmahadev.in/donate", lastmod: "2026-12-06", changefreq: "weekly", priority: "0.90" },
  { loc: "https://kailashmahadev.in/live-darshan", lastmod: "2026-12-06", changefreq: "daily", priority: "0.90" },
  { loc: "https://kailashmahadev.in/social", lastmod: "2026-12-06", changefreq: "daily", priority: "0.90" },
  { loc: "https://kailashmahadev.in/notice-board", lastmod: "2026-12-06", changefreq: "daily", priority: "0.85" },
  { loc: "https://kailashmahadev.in/services/prasad-delivery", lastmod: "2026-12-06", changefreq: "weekly", priority: "0.85" },
  { loc: "https://kailashmahadev.in/services/temple-tours", lastmod: "2026-12-06", changefreq: "weekly", priority: "0.85" },
  { loc: "https://kailashmahadev.in/services/volunteer-registration", lastmod: "2026-12-06", changefreq: "weekly", priority: "0.85" },
  { loc: "https://kailashmahadev.in/verify-volunteer", lastmod: "2026-12-06", changefreq: "weekly", priority: "0.75" },
  { loc: "https://kailashmahadev.in/events", lastmod: "2026-12-06", changefreq: "weekly", priority: "0.85" },
  { loc: "https://kailashmahadev.in/gallery", lastmod: "2026-12-06", changefreq: "weekly", priority: "0.85" },
  { loc: "https://kailashmahadev.in/contact", lastmod: "2026-12-06", changefreq: "monthly", priority: "0.85" },
  { loc: "https://kailashmahadev.in/terms-and-conditions", lastmod: "2026-05-24", changefreq: "yearly", priority: "0.30" },
  { loc: "https://kailashmahadev.in/privacy-policy", lastmod: "2026-05-24", changefreq: "yearly", priority: "0.30" },
  { loc: "https://kailashmahadev.in/refund-policy", lastmod: "2026-05-24", changefreq: "yearly", priority: "0.30" },
];

const BASE_URL = "https://kailashmahadev.in";

function escapeXml(unsafe: string): string {
  return unsafe.replace(/[<>&'"]/g, (c) => {
    switch (c) {
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case "&":
        return "&amp;";
      case "'":
        return "&apos;";
      case '"':
        return "&quot;";
      default:
        return c;
    }
  });
}

function formatDate(date?: Date | string | null): string {
  if (!date) return new Date().toISOString().split("T")[0];
  const d = typeof date === "string" ? new Date(date) : date;
  return Number.isNaN(d.getTime()) ? new Date().toISOString().split("T")[0] : d.toISOString().split("T")[0];
}

function buildKnowledgeSlug(article: { id: string; slug?: string | null; question?: string | null }): string {
  if (article.slug && article.slug.trim()) {
    return article.slug.trim();
  }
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

function normalizePujaSlug(name?: string | null, details?: { slug?: string | null } | Array<{ slug?: string | null }> | null, id?: string): string {
  const detailObj = Array.isArray(details) ? details[0] : details;
  if (detailObj?.slug && detailObj.slug.trim()) return detailObj.slug.trim();
  const ascii = (name || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  return ascii || id || "puja";
}

export default async function handler(req: any, res: any) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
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

    const [blogsRes, knowledgeRes, categoriesRes, pujasRes] = await Promise.all([
      supabase
        .from("blogs")
        .select("id, slug, updated_at, published_at")
        .eq("status", "published")
        .order("updated_at", { ascending: false }),
      supabase
        .from("knowledge_articles")
        .select("id, slug, question, category, updated_at")
        .order("updated_at", { ascending: false }),
      supabase
        .from("blog_categories")
        .select("slug, updated_at")
        .order("updated_at", { ascending: false }),
      supabase
        .from("pujas")
        .select("id, name, created_at, puja_details(slug, updated_at)")
        .eq("is_active", true),
    ]);

    if (blogsRes.error) {
      console.error("Error fetching blogs:", blogsRes.error);
      throw blogsRes.error;
    }

    const blogs = blogsRes.data || [];
    const knowledge = knowledgeRes.data || [];
    const categories = categoriesRes.data || [];
    const pujas = pujasRes.data || [];

    const blogEntries = blogs.map((blog) => ({
      loc: `${BASE_URL}/blog/${encodeURIComponent(blog.slug)}`,
      lastmod: formatDate(blog.updated_at || blog.published_at),
      changefreq: "weekly" as const,
      priority: "0.85",
    }));

    const knowledgeArticleEntries = knowledge.map((article) => ({
      loc: `${BASE_URL}/knowledge/${encodeURIComponent(buildKnowledgeSlug(article))}`,
      lastmod: formatDate(article.updated_at),
      changefreq: "weekly" as const,
      priority: "0.85",
    }));

    const pujaEntries = pujas.map((puja: any) => {
      const detailObj = Array.isArray(puja.puja_details) ? puja.puja_details[0] : puja.puja_details;
      const slug = normalizePujaSlug(puja.name, puja.puja_details, puja.id);
      return {
        loc: `${BASE_URL}/puja/${encodeURIComponent(slug)}`,
        lastmod: formatDate(detailObj?.updated_at || puja.created_at),
        changefreq: "weekly" as const,
        priority: "0.85",
      };
    });

    const blogListEntry = {
      loc: `${BASE_URL}/blogs`,
      lastmod: formatDate(new Date()),
      changefreq: "daily" as const,
      priority: "0.90",
    };

    const knowledgeHubEntry = {
      loc: `${BASE_URL}/knowledge`,
      lastmod: formatDate(new Date()),
      changefreq: "daily" as const,
      priority: "0.90",
    };

    const categoryEntries = categories.map((category) => ({
      loc: `${BASE_URL}/blog/category/${encodeURIComponent(category.slug)}`,
      lastmod: formatDate(category.updated_at),
      changefreq: "weekly" as const,
      priority: "0.75",
    }));

    const knowledgeCategoryEntries = knowledge
      .map((article) => (article.category || "").trim())
      .filter(Boolean)
      .filter((value, index, arr) => arr.indexOf(value) === index)
      .map((category) => ({
        loc: `${BASE_URL}/knowledge/category/${encodeURIComponent(category.toLowerCase().replace(/\s+/g, "-"))}`,
        lastmod: formatDate(new Date()),
        changefreq: "weekly" as const,
        priority: "0.75",
      }));

    const allUrls = [
      ...STATIC_URLS,
      blogListEntry,
      knowledgeHubEntry,
      ...categoryEntries,
      ...knowledgeCategoryEntries,
      ...pujaEntries,
      ...blogEntries,
      ...knowledgeArticleEntries,
    ];

    const xmlHeader = '<?xml version="1.0" encoding="UTF-8"?>';
    const xmlStart = '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">';
    const xmlEnd = "</urlset>";

    const urlEntries = allUrls
      .map(
        (url) => `
  <url>
    <loc>${escapeXml(url.loc)}</loc>
    <lastmod>${url.lastmod}</lastmod>
    <changefreq>${url.changefreq}</changefreq>
    <priority>${url.priority}</priority>
  </url>`
      )
      .join("");

    const xml = `${xmlHeader}\n${xmlStart}${urlEntries}\n${xmlEnd}`;

    res.setHeader("Content-Type", "application/xml; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=1800, s-maxage=1800");
    res.status(200).send(xml);
  } catch (error) {
    console.error("Error generating sitemap:", error);
    res.status(500).json({
      error: "Failed to generate sitemap",
      details: error instanceof Error ? error.message : String(error),
    });
  }
}
