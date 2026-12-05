import { createClient } from "@supabase/supabase-js";

declare const process: {
  env: Record<string, string | undefined>;
};

const BASE_URL = "https://kailashmahadev.in";
const SITE_TITLE = "Kailash Mahadev Temple Agra";
const SITE_DESCRIPTION =
  "Discover the spiritual wisdom of Kailash Mahadev Temple Agra through our blog and knowledge base.";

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

function formatRssDate(date: string | Date): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return Number.isNaN(d.getTime()) ? new Date().toUTCString() : d.toUTCString();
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

    const { data: blogs, error: blogsError } = await supabase
      .from("blogs")
      .select("id, title, slug, excerpt, content, featured_image_url, category_id, published_at, updated_at, created_at")
      .eq("status", "published")
      .order("published_at", { ascending: false })
      .limit(100);

    if (blogsError) {
      console.error("Error fetching blogs for RSS:", blogsError);
      throw blogsError;
    }

    const { data: knowledge, error: knowledgeError } = await supabase
      .from("knowledge_articles")
      .select("id, question, answer, slug, category, updated_at, created_at")
      .order("updated_at", { ascending: false })
      .limit(100);

    if (knowledgeError) {
      console.error("Error fetching knowledge articles for RSS:", knowledgeError);
    }

    const rssItems = (blogs || [])
      .map((blog) => {
        const link = `${BASE_URL}/blog/${encodeURIComponent(blog.slug)}`;
        const pubDate = blog.published_at || blog.created_at;
        const description = blog.excerpt || blog.content?.substring(0, 220) || "";

        return `
    <item>
      <title>${escapeXml(blog.title)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <pubDate>${formatRssDate(pubDate)}</pubDate>
      <lastBuildDate>${formatRssDate(blog.updated_at || pubDate)}</lastBuildDate>
      <description>${escapeXml(description)}</description>
      <content:encoded><![CDATA[${blog.content || ""}]]></content:encoded>
      ${
        blog.featured_image_url
          ? `<image>
        <url>${escapeXml(blog.featured_image_url)}</url>
        <title>${escapeXml(blog.title)}</title>
        <link>${escapeXml(link)}</link>
      </image>`
          : ""
      }
      <author>Kailash Mahadev Temple Agra</author>
      <category>${blog.category_id ? "Temple Blog" : "General"}</category>
    </item>`;
      })
      .join("");

    const knowledgeRssItems = (knowledge || [])
      .map((article) => {
        const link = `${BASE_URL}/knowledge/${encodeURIComponent(buildKnowledgeSlug(article))}`;
        return `
    <item>
      <title>${escapeXml(article.question || "Knowledge article")}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <pubDate>${formatRssDate(article.created_at || article.updated_at || new Date())}</pubDate>
      <lastBuildDate>${formatRssDate(article.updated_at || article.created_at || new Date())}</lastBuildDate>
      <description>${escapeXml(article.answer?.replace(/<[^>]*>/g, "").slice(0, 260) || "Temple knowledge article")}</description>
      <content:encoded><![CDATA[${article.answer || ""}]]></content:encoded>
      <category>${escapeXml(article.category || "Knowledge")}</category>
    </item>`;
      })
      .join("");

    const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(SITE_TITLE)}</title>
    <link>${escapeXml(BASE_URL)}</link>
    <description>${escapeXml(SITE_DESCRIPTION)}</description>
    <language>en-us</language>
    <copyright>© 2026 Kailash Mahadev Temple Agra. All rights reserved.</copyright>
    <lastBuildDate>${formatRssDate(new Date())}</lastBuildDate>
    <atom:link href="${escapeXml(BASE_URL)}/feed.xml" rel="self" type="application/rss+xml" />
    <image>
      <url>${escapeXml(BASE_URL)}/logo.png</url>
      <title>${escapeXml(SITE_TITLE)}</title>
      <link>${escapeXml(BASE_URL)}</link>
    </image>
    ${rssItems}
    ${knowledgeRssItems}
  </channel>
</rss>`;

    res.setHeader("Content-Type", "application/rss+xml; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=1800, s-maxage=1800");
    res.status(200).send(rss);
  } catch (error) {
    console.error("Error generating RSS feed:", error);
    res.status(500).json({
      error: "Failed to generate RSS feed",
      details: error instanceof Error ? error.message : String(error),
    });
  }
}
