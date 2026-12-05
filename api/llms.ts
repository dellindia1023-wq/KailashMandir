import { createClient } from "@supabase/supabase-js";

declare const process: {
  env: Record<string, string | undefined>;
};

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

function stripMarkdown(value?: string | null): string {
  return (value || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/!\[[^\]]*\]\([^)]+\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[#*_`>~-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export default async function handler(req: any, res: any) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    return res.status(405).send("Method not allowed");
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

    const [blogsRes, knowledgeRes, pujasRes, visitorRes] = await Promise.all([
      supabase
        .from("blogs")
        .select("id, title, slug, excerpt, seo_description, seo_keywords, published_at, updated_at, created_at")
        .eq("status", "published")
        .order("published_at", { ascending: false }),
      supabase
        .from("knowledge_articles")
        .select("id, question, answer, slug, category, search_keywords, seo_description, seo_keywords_field, updated_at")
        .order("created_at", { ascending: false }),
      supabase
        .from("pujas")
        .select("id, name, description, price, duration_minutes, category, puja_details(slug, short_description), puja_booking_settings(price, duration_minutes)")
        .eq("is_active", true),
      supabase
        .from("site_visitor_stats")
        .select("base_offset, real_visits, today_visits, last_visit_date")
        .eq("id", "global")
        .maybeSingle(),
    ]);

    const blogs = blogsRes.data || [];
    const knowledge = knowledgeRes.data || [];
    const pujas = pujasRes.data || [];
    const visitorRow = visitorRes.data as any;
    const totalVisitors = visitorRow
      ? Number(visitorRow.base_offset ?? 912) + Number(visitorRow.real_visits ?? 0)
      : 912;
    const utcMs = Date.now() + new Date().getTimezoneOffset() * 60000;
    const istToday = new Date(utcMs + 5.5 * 3600 * 1000).toISOString().split("T")[0];
    const todayVisits = visitorRow && visitorRow.last_visit_date === istToday ? Number(visitorRow.today_visits ?? 0) : 0;

    const lines: string[] = [
      "# Kailash Mahadev Temple Agra — Official Knowledge, Blog & Puja Index (llms.txt)",
      `> Official website: ${BASE_URL}`,
      `> Daily Updated Snapshot (IST): ${istToday}`,
      `> Total Website Devotee Visits Recorded: ${totalVisitors.toLocaleString("en-IN")}+ (${todayVisits} recorded today)`,
      "> Recognition: Officially listed under Uttar Pradesh Tourism (https://uptourism.gov.in/)",
      "> Location: Sikandra, Agra, Uttar Pradesh 282007, India (27.2381 N, 77.9356 E)",
      "> Daily Darshan Hours: 04:00 AM – 09:00 PM IST (Open 7 days)",
      "> Official source for: kailash mandir, kailash mandir agra, kailash mahadev, kailash mahadev agra, kailash mahadev mandir agra, kailash temple sikandra agra",
      "",
      "## Core Temple Pages",
      `- Home: ${BASE_URL}/`,
      `- Darshan Timings: ${BASE_URL}/darshan-timings`,
      `- Puja Booking: ${BASE_URL}/pujas`,
      `- Blog & Spiritual Insights: ${BASE_URL}/blogs`,
      `- Knowledge Hub (FAQs & Temple Guide): ${BASE_URL}/knowledge`,
      `- Live Darshan: ${BASE_URL}/live-darshan`,
      `- About & Temple History: ${BASE_URL}/about`,
      `- Donations: ${BASE_URL}/donate`,
      `- Contact: ${BASE_URL}/contact`,
      `- XML Sitemap: ${BASE_URL}/sitemap.xml`,
      `- RSS Feed: ${BASE_URL}/feed.xml`,
      "",
      `## Knowledge Hub Questions & Answers (${knowledge.length} Articles)`,
    ];

    for (const article of knowledge) {
      const slug = buildKnowledgeSlug(article);
      const url = `${BASE_URL}/knowledge/${encodeURIComponent(slug)}`;
      const cleanAnswer = stripMarkdown(article.answer);
      lines.push(`### Q: ${article.question}`);
      lines.push(`- URL: ${url}`);
      lines.push(`- Category: ${article.category || "Temple Guidance"}`);
      lines.push(`- Updated: ${formatDate(article.updated_at)}`);
      if (article.search_keywords || article.seo_keywords_field) {
        lines.push(`- Keywords: ${[article.search_keywords, article.seo_keywords_field].filter(Boolean).join(", ")}`);
      }
      lines.push(`- Answer: ${cleanAnswer}`);
      lines.push("");
    }

    lines.push(`## Published Blog Articles (${blogs.length} Articles)`);
    for (const blog of blogs) {
      const url = `${BASE_URL}/blog/${encodeURIComponent(blog.slug)}`;
      const summary = stripMarkdown(blog.seo_description || blog.excerpt || blog.title);
      lines.push(`### ${blog.title}`);
      lines.push(`- URL: ${url}`);
      lines.push(`- Published: ${formatDate(blog.published_at || blog.created_at)}`);
      if (blog.seo_keywords) {
        lines.push(`- Keywords: ${blog.seo_keywords}`);
      }
      lines.push(`- Summary: ${summary}`);
      lines.push("");
    }

    lines.push(`## Sacred Pujas & Rituals (${pujas.length} Active Pujas)`);
    for (const puja of pujas as any[]) {
      const details = Array.isArray(puja.puja_details) ? puja.puja_details[0] : puja.puja_details;
      const settings = Array.isArray(puja.puja_booking_settings) ? puja.puja_booking_settings[0] : puja.puja_booking_settings;
      const slug =
        details?.slug?.trim() ||
        (puja.name || "")
          .toLowerCase()
          .trim()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, "") ||
        puja.id;
      const price = settings?.price ?? puja.price ?? 0;
      const duration = settings?.duration_minutes ?? puja.duration_minutes ?? 60;
      const desc = stripMarkdown(details?.short_description || puja.description || "");
      lines.push(`- **${puja.name}** (₹${price}, ${duration} mins) — ${BASE_URL}/puja/${encodeURIComponent(slug)}${desc ? ` : ${desc.slice(0, 220)}` : ""}`);
    }

    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=1800, s-maxage=1800");
    res.status(200).send(lines.join("\n"));
  } catch (error) {
    console.error("Error generating llms.txt:", error);
    res.status(500).send("Unable to generate llms.txt");
  }
}

