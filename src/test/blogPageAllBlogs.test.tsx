import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import BlogPage from "@/pages/BlogPage";

const mockBlogs = Array.from({ length: 12 }, (_, idx) => ({
  id: `blog-${idx + 1}`,
  title: `Sacred Blog Article #${idx + 1}`,
  slug: `sacred-blog-article-${idx + 1}`,
  excerpt: `Excerpt for article ${idx + 1}`,
  content: `Full content for article ${idx + 1}`,
  status: "published" as const,
  is_featured: idx === 0,
  view_count: 10 + idx,
  created_at: "2026-10-20T10:00:00Z",
  updated_at: "2026-10-20T10:00:00Z",
  published_at: "2026-10-20T10:00:00Z",
  category: { id: "cat-1", name: "History", slug: "history" },
}));

vi.mock("@/hooks/useBlog", () => ({
  useBlogs: () => ({ data: mockBlogs, isLoading: false }),
  useBlogCategories: () => ({ data: [{ id: "cat-1", name: "History", slug: "history" }] }),
}));

vi.mock("@/contexts/LanguageContext", () => ({
  useLanguage: () => ({ t: (k: string) => k, language: "en" }),
}));

vi.mock("@/hooks/useScrollReveal", () => ({
  default: () => ({ ref: () => undefined, className: "" }),
}));

vi.mock("@/components/Header", () => ({ default: () => <header /> }));
vi.mock("@/components/Footer", () => ({ default: () => <footer /> }));
vi.mock("@/components/PageHeroBanner", () => ({ default: () => <div /> }));
vi.mock("@/components/TempleDivider", () => ({ default: () => <hr /> }));
vi.mock("@/components/SEOHead", () => ({ default: () => null }));
vi.mock("@/components/campaigns/CampaignSlot", () => ({ default: () => null }));

describe("BlogPage", () => {
  it("renders all published blogs instead of truncating at 6", () => {
    render(
      <MemoryRouter>
        <BlogPage />
      </MemoryRouter>
    );

    for (let i = 1; i <= 12; i++) {
      expect(screen.getAllByText(`Sacred Blog Article #${i}`).length).toBeGreaterThan(0);
    }
    expect(screen.getByText(/All articles \(12\)/i)).toBeTruthy();
  });
});

