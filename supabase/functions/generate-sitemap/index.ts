import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

const STATIC_URLS = [
  { loc: "https://kailashmahadev.in/", lastmod: "2026-06-22", changefreq: "daily", priority: "1.0" },
  { loc: "https://kailashmahadev.in/about", lastmod: "2026-05-24", changefreq: "monthly", priority: "0.95" },
  { loc: "https://kailashmahadev.in/darshan-timings", lastmod: "2026-05-24", changefreq: "weekly", priority: "0.95" },
  { loc: "https://kailashmahadev.in/contact", lastmod: "2026-05-24", changefreq: "monthly", priority: "0.90" },
  { loc: "https://kailashmahadev.in/donate", lastmod: "2026-05-24", changefreq: "weekly", priority: "0.85" },
  { loc: "https://kailashmahadev.in/pujas", lastmod: "2026-05-24", changefreq: "weekly", priority: "0.90" },
  { loc: "https://kailashmahadev.in/gallery", lastmod: "2026-05-24", changefreq: "weekly", priority: "0.85" },
  { loc: "https://kailashmahadev.in/live-darshan", lastmod: "2026-05-24", changefreq: "daily", priority: "0.85" },
  { loc: "https://kailashmahadev.in/events", lastmod: "2026-05-24", changefreq: "weekly", priority: "0.85" },
  { loc: "https://kailashmahadev.in/social", lastmod: "2026-05-24", changefreq: "daily", priority: "0.80" },
  { loc: "https://kailashmahadev.in/notice-board", lastmod: "2026-05-24", changefreq: "daily", priority: "0.75" },
  { loc: "https://kailashmahadev.in/terms-and-conditions", lastmod: "2026-05-24", changefreq: "yearly", priority: "0.30" },
  { loc: "https://kailashmahadev.in/privacy-policy", lastmod: "2026-05-24", changefreq: "yearly", priority: "0.30" },
  { loc: "https://kailashmahadev.in/refund-policy", lastmod: "2026-05-24", changefreq: "yearly", priority: "0.30" },
];

const BASE_URL = "https://kailashmahadev.in";

function formatDate(date?: string | Date | null): string {
  if (!date) return new Date().toISOString().split("T")[0];
  const d = typeof date === "string" ? new Date(date) : date;
  return Number.isNaN(d.getTime()) ? new Date().toISOString().split("T")[0] : d.toISOString().split("T")[0];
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

export default async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response("OK", { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      (globalThis as any).Deno?.env?.get("SUPABASE_URL") || "",
      (globalThis as any).Deno?.env?.get("SUPABASE_ANON_KEY") || ""
    );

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

    if (blogsRes.error) throw blogsRes.error;

    const blogs = blogsRes.data || [];
    const knowledge = knowledgeRes.data || [];
    const categories = categoriesRes.data || [];
    const pujas = pujasRes.data || [];

    const blogEntries = blogs.map((blog) => ({
      loc: `${BASE_URL}/blog/${encodeURIComponent(blog.slug)}`,
      lastmod: formatDate(blog.updated_at || blog.published_at),
      changefreq: "weekly",
      priority: "0.85",
    }));

    const knowledgeEntries = knowledge.map((article) => ({
      loc: `${BASE_URL}/knowledge/${encodeURIComponent(buildKnowledgeSlug(article))}`,
      lastmod: formatDate(article.updated_at),
      changefreq: "weekly",
      priority: "0.85",
    }));

    const pujaEntries = pujas.map((puja: any) => {
      const detailObj = Array.isArray(puja.puja_details) ? puja.puja_details[0] : puja.puja_details;
      const slug =
        detailObj?.slug?.trim() ||
        (puja.name || "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") ||
        puja.id;
      return {
        loc: `${BASE_URL}/puja/${encodeURIComponent(slug)}`,
        lastmod: formatDate(detailObj?.updated_at || puja.created_at),
        changefreq: "weekly",
        priority: "0.85",
      };
    });

    const categoryEntries = categories.map((category) => ({
      loc: `${BASE_URL}/blog/category/${encodeURIComponent(category.slug)}`,
      lastmod: formatDate(category.updated_at),
      changefreq: "weekly",
      priority: "0.75",
    }));

    const knowledgeCategoryEntries = knowledge
      .map((article) => (article.category || "").trim())
      .filter(Boolean)
      .filter((value, index, arr) => arr.indexOf(value) === index)
      .map((category) => ({
        loc: `${BASE_URL}/knowledge/category/${encodeURIComponent(category.toLowerCase().replace(/\s+/g, "-"))}`,
        lastmod: formatDate(new Date()),
        changefreq: "weekly",
        priority: "0.75",
      }));

    const blogListEntry = {
      loc: `${BASE_URL}/blogs`,
      lastmod: formatDate(new Date()),
      changefreq: "daily",
      priority: "0.90",
    };

    const knowledgeHubEntry = {
      loc: `${BASE_URL}/knowledge`,
      lastmod: formatDate(new Date()),
      changefreq: "daily",
      priority: "0.90",
    };

    const allUrls = [
      ...STATIC_URLS,
      blogListEntry,
      knowledgeHubEntry,
      ...categoryEntries,
      ...knowledgeCategoryEntries,
      ...pujaEntries,
      ...blogEntries,
      ...knowledgeEntries,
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

    return new Response(xml, {
      status: 200,
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Cache-Control": "public, max-age=1800",
        ...corsHeaders,
      },
    });
  } catch (error) {
    console.error("Error generating sitemap:", error);
    return new Response(
      JSON.stringify({
        error: "Failed to generate sitemap",
        details: error instanceof Error ? error.message : String(error),
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
};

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
