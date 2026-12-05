import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import KnowledgeDetailPage from "@/pages/KnowledgeDetailPage";

const capturedSeoProps: any[] = [];

const mockArticles = [
  {
    id: "k-1",
    question: "क्या कैलाश महादेव मंदिर आगरा में ऑनलाइन पूजा बुक की जा सकती है?",
    answer: "हाँ। कैलाश महादेव मंदिर आगरा की आधिकारिक वेबसाइट के माध्यम से ऑनलाइन पूजा बुक की जा सकती है।",
    category: "Puja & Offerings",
    slug: "kailash-mahade_dairy",
    search_keywords: "online puja booking agra, kailash mahadev",
    seo_title: "क्या कैलाश महादेव मंदिर आगरा में ऑनलाइन पूजा बुकिंग उपलब्ध है?",
    seo_description: "जानिए कैलाश महादेव मंदिर आगरा में ऑनलाइन पूजा बुकिंग कैसे करें।",
    seo_keywords_field: "Online Puja Booking Agra",
    is_featured: false,
    view_count: 5,
    created_at: "2026-06-27T10:00:00Z",
    updated_at: "2026-07-23T16:00:00Z",
  },
  {
    id: "k-2",
    question: "आगरा के कैलाश मंदिर की कहानी क्या है?",
    answer: "आगरा का श्री कैलाश महादेव मंदिर दो शिवलिंगों और भगवान परशुराम की कथा के लिए प्रसिद्ध है।",
    category: "Temple History",
    slug: "agra-kailash-mandir-ki-kahani",
    is_featured: false,
    view_count: 2,
    created_at: "2026-10-21T16:00:00Z",
    updated_at: "2026-10-21T16:00:00Z",
  },
];

vi.mock("@/hooks/useBlog", () => ({
  useKnowledgeArticles: () => ({
    data: mockArticles,
    isLoading: false,
  }),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      update: () => ({
        eq: () => Promise.resolve({ error: null }),
      }),
    }),
  },
}));

vi.mock("@/components/Header", () => ({ default: () => <header /> }));
vi.mock("@/components/Footer", () => ({ default: () => <footer /> }));
vi.mock("@/components/MarkdownContent", () => ({
  MarkdownContent: ({ content }: { content: string }) => <div>{content}</div>,
}));
vi.mock("@/components/SEOHead", () => ({
  default: (props: any) => {
    capturedSeoProps.push(props);
    return null;
  },
}));

describe("KnowledgeDetailPage — SEO, GEO, AEO & Slug Resolution", () => {
  it("resolves exact DB slugs with underscores and emits FAQPage, QAPage, Article & HinduTemple schemas", () => {
    capturedSeoProps.length = 0;

    render(
      <MemoryRouter initialEntries={["/knowledge/kailash-mahade_dairy"]}>
        <Routes>
          <Route path="/knowledge/:slug" element={<KnowledgeDetailPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByRole("heading", { name: /क्या कैलाश महादेव मंदिर आगरा में ऑनलाइन पूजा बुक की जा सकती है\?/i })).toBeTruthy();

    // Related questions link to actual DB knowledge articles
    const relatedLink = screen.getByRole("link", { name: /आगरा के कैलाश मंदिर की कहानी क्या है\?/i });
    expect(relatedLink.getAttribute("href")).toBe("/knowledge/agra-kailash-mandir-ki-kahani");

    // Verify SEO, GEO, and AEO JSON-LD schemas
    const seo = capturedSeoProps[capturedSeoProps.length - 1];
    expect(seo.canonical).toBe("/knowledge/kailash-mahade_dairy");
    expect(seo.ogLocale).toBe("hi_IN");

    const schemaTypes = seo.jsonLd.map((node: any) => node["@type"]);
    expect(schemaTypes).toContain("FAQPage");
    expect(schemaTypes).toContain("QAPage");
    expect(schemaTypes).toContain("Article");
    expect(schemaTypes).toContain("HinduTemple");
    expect(schemaTypes).toContain("BreadcrumbList");
    expect(schemaTypes).toContain("SearchAction");

    const geoNode = seo.jsonLd.find((node: any) => node["@type"] === "HinduTemple");
    expect(geoNode.geo.latitude).toBe(27.2381);
    expect(geoNode.geo.longitude).toBe(77.9356);
  });
});

