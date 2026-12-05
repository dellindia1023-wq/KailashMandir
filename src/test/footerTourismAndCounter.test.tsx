import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import Footer from "@/components/Footer";
import { selectFeaturedPujas } from "@/hooks/usePujas";
import { cleanPujaDisplayText } from "@/lib/pujaCms";

vi.mock("@/contexts/LanguageContext", () => ({
  useLanguage: () => ({ t: (k: string) => k }),
}));

vi.mock("@/hooks/useVisitorCounter", () => ({
  useVisitorCounter: () => ({
    loading: false,
    stats: {
      totalVisitors: 1245,
      realVisits: 333,
      todayVisits: 18,
      baseOffset: 912,
      lastVisitDate: "2026-12-05",
    },
  }),
}));

describe("Footer UP Tourism Emblem, Clickable Services & Visitor Counter", () => {
  it("renders non-linked UP Tourism logo emblem, clickable service routes, and live Total Devotee Visits counter", () => {
    render(
      <MemoryRouter>
        <Footer />
      </MemoryRouter>
    );

    // UP Tourism logo emblem should be rendered as a visual badge without an external <a> link
    expect(screen.getByRole("img", { name: /UP Tourism/i })).toBeTruthy();
    expect(screen.queryByRole("link", { name: /UP Tourism/i })).toBeNull();

    // All Our Services entries should link to live functional pages
    expect(screen.getByRole("link", { name: "footer.services.prasadDelivery" }).getAttribute("href")).toBe(
      "/services/prasad-delivery"
    );
    expect(screen.getByRole("link", { name: "footer.services.templeTours" }).getAttribute("href")).toBe(
      "/services/temple-tours"
    );
    expect(screen.getByRole("link", { name: "footer.services.volunteerRegistration" }).getAttribute("href")).toBe(
      "/services/volunteer-registration"
    );

    expect(screen.getByText(/Total Devotee Visits/i)).toBeTruthy();
    expect(screen.getByText("1,245")).toBeTruthy();
    expect(screen.getByText(/\+18 today/i)).toBeTruthy();
  });

  it("prioritizes featured pujas dynamically and strips leading bullet artifacts", () => {
    const selected = selectFeaturedPujas(
      [
        { id: "1", name: "• Alpha Puja", featured: false, sortOrder: 1 } as any,
        { id: "2", name: "• Baglamukhi Pujan", featured: true, sortOrder: 3 } as any,
        { id: "3", name: "Maha Rudrabhishek", featured: true, sortOrder: 2 } as any,
      ],
      2
    );

    expect(selected.map((p) => p.id)).toEqual(["3", "2"]);
    expect(cleanPujaDisplayText("• Baglamukhi Anushthan Pujan ")).toBe("Baglamukhi Anushthan Pujan");
  });
});
