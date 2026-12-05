import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import PujaDetailPage from "@/pages/PujaDetailPage";

const mockPujaRow = {
  id: "puja-101",
  name: "Maha Rudrabhishekam",
  description: "Sacred Vedic Rudrabhishekam at Kailash Mahadev Temple.",
  price: 5100,
  duration_minutes: 90,
  category: "abhishekam",
  is_active: true,
  image_url: "https://cdn.example.com/primary.jpg",
  puja_categories: { id: "cat-1", name: "Abhishekam", slug: "abhishekam" },
  puja_details: {
    subtitle: "Vedic Panchamrit & Bilva Archana",
    slug: "maha-rudrabhishekam",
    short_description: "Complete Shiva Abhishek for peace and prosperity.",
    description: "Sacred Vedic Rudrabhishekam at Kailash Mahadev Temple.",
    long_description: "Performed with 11 Vedic Pandits using pure Gangajal and Panchamrit.",
    icon_url: null,
  },
  puja_booking_settings: {
    price: 5100,
    discount_price: 6100,
    duration_minutes: 90,
    estimated_completion: "90 mins",
    booking_enabled: true,
    donation_enabled: true,
    online_puja: true,
    offline_puja: true,
    home_puja: true,
    temple_puja: true,
    featured: true,
    popular: true,
    trending: false,
    recommended: true,
    additional_charges: [
      { label: "Basic Panchamrit", amount: 0, included: true, description: "Included by temple" },
      { label: "108 Belpatra Kit", amount: 500, included: false, description: "Fresh Bilva leaves" },
      { label: "Vedic Prasad Box", amount: 300, included: false, description: "Blessed prasad" },
    ],
  },
  puja_seo: {
    seo_title: "Maha Rudrabhishekam Agra",
    seo_description: "Book Maha Rudrabhishekam at Kailash Mahadev Temple.",
    seo_keywords: "rudrabhishekam, agra",
  },
  puja_media: [
    { role: "image", url: "https://cdn.example.com/primary.jpg", media_type: "image", alt_text: "Primary", is_primary: true, sort_order: 0 },
    { role: "banner", url: "https://cdn.example.com/banner.jpg", media_type: "image", alt_text: "Banner", is_primary: false, sort_order: 1 },
  ],
  puja_benefits: [
    { benefit: "Removes negativity and restores peace" },
    { benefit: "Brings health and family harmony" },
  ],
};

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      if (table === "pujas") {
        return {
          select: () => ({
            eq: () => Promise.resolve({ data: [mockPujaRow], error: null }),
          }),
        };
      }
      return {
        select: () => ({
          eq: () => ({
            eq: () => ({
              maybeSingle: () => Promise.resolve({ data: null, error: null }),
            }),
          }),
        }),
      };
    },
  },
}));

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ user: { id: "user-1", email: "test@example.com" }, loading: false }),
}));

vi.mock("@/contexts/LanguageContext", () => ({
  useLanguage: () => ({ t: (k: string) => k, language: "en" }),
}));

vi.mock("@/components/Header", () => ({ default: () => <header /> }));
vi.mock("@/components/Footer", () => ({ default: () => <footer /> }));
vi.mock("@/components/SEOHead", () => ({ default: () => null }));

vi.mock("@/components/PujaBookingDialog", () => ({
  PujaBookingDialog: ({ open, initialSelectedCharges }: any) =>
    open ? (
      <div data-testid="booking-dialog">
        Selected: {JSON.stringify(initialSelectedCharges)}
      </div>
    ) : null,
}));

describe("PujaDetailPage", () => {
  it("renders all CMS details and updates total payable price when optional samagri is selected", async () => {
    render(
      <MemoryRouter initialEntries={["/puja/maha-rudrabhishekam"]}>
        <Routes>
          <Route path="/puja/:slug" element={<PujaDetailPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Maha Rudrabhishekam" })).toBeTruthy();
    });

    // Dynamic details from Supabase
    expect(screen.getByText("Vedic Panchamrit & Bilva Archana")).toBeTruthy();
    expect(screen.getByText(/Performed with 11 Vedic Pandits/i)).toBeTruthy();
    expect(screen.getByText("Removes negativity and restores peace")).toBeTruthy();
    expect(screen.getAllByText("Home Puja").length).toBeGreaterThan(0);
    expect(screen.getByText("Featured")).toBeTruthy();
    expect(screen.getByText("Basic Panchamrit")).toBeTruthy();

    // Base payable is ₹5,100
    expect(screen.getByRole("button", { name: /Book & Pay ₹5,100/i })).toBeTruthy();

    // Select 108 Belpatra Kit (+₹500)
    const belpatraLabel = screen.getByText("108 Belpatra Kit").closest("label")!;
    const belpatraCheckbox = belpatraLabel.querySelector("button")!;
    fireEvent.click(belpatraCheckbox);

    // Total updates to ₹5,600
    expect(screen.getByRole("button", { name: /Book & Pay ₹5,600/i })).toBeTruthy();

    // Clicking Book & Pay passes selected charges to PujaBookingDialog
    fireEvent.click(screen.getByRole("button", { name: /Book & Pay ₹5,600/i }));
    const dialog = screen.getByTestId("booking-dialog");
    expect(dialog.textContent).toContain('"1":true');
  });
});
