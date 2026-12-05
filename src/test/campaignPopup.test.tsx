import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CampaignPopupModal from "@/components/campaigns/CampaignPopupModal";

const mockCampaign = {
  id: "popup-1",
  name: "Shravan Special Popup",
  slug: "shravan-popup",
  description: "Special darshan pass",
  type: "Festival",
  status: "running",
  priority: 1,
  start_date: null,
  end_date: null,
  is_active: true,
  locations: ["global.popup"],
  targeting_rules: { logged_in: "any" },
  content: {
    headline: "Maha Rudrabhishek Live",
    message: "Book your sacred Shravan slot online.",
    badge: "Limited Time",
    display_mode: "popup",
    popup_duration_seconds: 15,
    popup_dismiss_after_seconds: 5,
    popup_delay_seconds: 0,
  },
  ctas: [{ id: "cta-1", label: "Book Puja", url: "/pujas", type: "link" }],
  analytics: { impressions: 0, clicks: 0, conversions: 0, donation_amount: 0, booking_count: 0 },
  created_by: null,
  updated_by: null,
  created_at: null,
  updated_at: null,
};

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ user: null }),
}));

vi.mock("@/hooks/useCampaigns", () => ({
  fetchCampaigns: vi.fn(async () => [mockCampaign]),
  incrementCampaignImpression: vi.fn(),
  incrementCampaignClick: vi.fn(),
}));

describe("CampaignPopupModal", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    sessionStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("shows popup, locks close for first 5s, and auto-closes at 15s", async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={["/"]}>
          <CampaignPopupModal />
        </MemoryRouter>
      </QueryClientProvider>
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(50);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(50);
    });

    expect(screen.getByText("Maha Rudrabhishek Live")).toBeTruthy();
    expect(screen.getByText(/Skip in 5s/i)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Close popup/i })).toBeNull();

    // Advance 5 seconds -> Close button becomes enabled
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });

    expect(screen.getByRole("button", { name: /Close popup/i })).toBeTruthy();

    // Advance remaining 10 seconds -> Auto-closes at 15s total
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10000);
    });
    expect(screen.queryByText("Maha Rudrabhishek Live")).toBeNull();
  });

  it("allows user to dismiss the popup by clicking Close after 5 seconds", async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={["/"]}>
          <CampaignPopupModal />
        </MemoryRouter>
      </QueryClientProvider>
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(50);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(50);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });

    fireEvent.click(screen.getByRole("button", { name: /Close popup/i }));
    expect(screen.queryByText("Maha Rudrabhishek Live")).toBeNull();
  });
});
