import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import Header from "@/components/Header";
import VolunteerIdCard from "@/components/services/VolunteerIdCard";
import TempleServicePage from "@/pages/TempleServicePage";
import {
  DEFAULT_VOLUNTEER_CARD_SETTINGS,
  submitServiceRequest,
  verifyVolunteerCardByCode,
} from "@/lib/templeServices";

const { authState, rpcMock } = vi.hoisted(() => ({
  authState: { user: null as any, loading: false },
  rpcMock: vi.fn(),
}));

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => authState,
}));

vi.mock("@/contexts/LanguageContext", () => ({
  useLanguage: () => ({ t: (k: string) => k }),
}));

vi.mock("@/hooks/useUserRole", () => ({
  useUserRole: () => ({ role: "user", isAdmin: false, isPriest: false, loading: false }),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: () => ({
          order: () => ({ order: async () => ({ data: [], error: null }) }),
          maybeSingle: async () => ({ data: null, error: null }),
        }),
        order: async () => ({ data: [], error: null }),
      }),
    }),
    rpc: rpcMock,
    storage: {
      from: () => ({ upload: async () => ({ error: null }), getPublicUrl: () => ({ data: { publicUrl: "" } }) }),
    },
  },
}));

describe("Volunteer Login Gate, ID Card Download/Verify & Header Mega Menu", () => {
  afterEach(() => {
    authState.user = null;
    cleanup();
    vi.clearAllMocks();
  });

  it("requires login for Volunteer Registration both on UI and service submit guard", async () => {
    authState.user = null;

    render(
      <MemoryRouter initialEntries={["/services/volunteer-registration"]}>
        <TempleServicePage serviceType="volunteer" />
      </MemoryRouter>
    );

    expect(await screen.findByText(/Login Required for Volunteer Registration/i)).toBeTruthy();
    const loginLink = screen.getByRole("link", { name: /Sign In \/ Create Account to Apply/i });
    expect(loginLink.getAttribute("href")).toBe("/auth?redirect=/services/volunteer-registration");

    await expect(
      submitServiceRequest({
        service_type: "volunteer",
        user_id: null,
        full_name: "Anon User",
        phone: "9999999999",
        details: {},
      })
    ).rejects.toThrow(/Sign in is required/i);
  });

  it("renders Admin-managed VolunteerIdCard with QR verify link & unlocks Download only when approved + enabled", () => {
    render(
      <MemoryRouter>
        <VolunteerIdCard
          volunteer={{
            id: "v-1",
            service_type: "volunteer",
            full_name: "Arjun Verma",
            phone: "9876543210",
            status: "approved",
            card_enabled: true,
            card_number: "KMT-SEVA-2026-AB12",
            assigned_seva_role: "Darshan & Queue Seva",
            valid_from: "2026-12-01",
            valid_until: "2027-12-01",
            details: { availability: "Weekends & Mondays" },
          }}
          settings={{
            ...DEFAULT_VOLUNTEER_CARD_SETTINGS,
            signatory_name: "Mahant Shri Ram Giri",
          }}
        />
      </MemoryRouter>
    );

    expect(screen.getByText("Arjun Verma")).toBeTruthy();
    expect(screen.getByText("ID: KMT-SEVA-2026-AB12")).toBeTruthy();
    expect(screen.getByText("Mahant Shri Ram Giri")).toBeTruthy();
    expect((screen.getByRole("button", { name: /Download PNG/i }) as HTMLButtonElement).disabled).toBe(false);
    expect((screen.getByRole("button", { name: /Download PDF/i }) as HTMLButtonElement).disabled).toBe(false);
    expect(screen.getByRole("link", { name: /Verify Live/i }).getAttribute("href")).toBe(
      "/verify-volunteer/KMT-SEVA-2026-AB12"
    );
  });

  it("verifies Volunteer ID Card via live verify_volunteer_card RPC", async () => {
    rpcMock.mockResolvedValueOnce({
      data: [
        {
          found: true,
          valid: true,
          verification_status: "active",
          card_number: "KMT-SEVA-2026-AB12",
          full_name: "Arjun Verma",
          seva_role: "Darshan & Queue Seva",
          temple_name: "Kailash Mahadev Mandir",
          temple_subtitle: "Sikandra, Agra",
          issuing_authority: "Shri Kailash Mahadev Temple Trust",
          signatory_name: "Mahant Shri Ram Giri",
          signatory_title: "Authorized Signatory",
        },
      ],
      error: null,
    });

    const result = await verifyVolunteerCardByCode("kmt-seva-2026-ab12");
    expect(rpcMock).toHaveBeenCalledWith("verify_volunteer_card", { p_card_code: "KMT-SEVA-2026-AB12" });
    expect(result.valid).toBe(true);
    expect(result.full_name).toBe("Arjun Verma");
  });

  it("opens Services Mega Menu in Navbar with Prasad Delivery, Temple Tours, Volunteer & Verify links", async () => {
    render(
      <MemoryRouter>
        <Header />
      </MemoryRouter>
    );

    const megaTrigger = screen.getByRole("button", { name: /footer\.ourServices/i });
    fireEvent.click(megaTrigger);

    expect(await screen.findByText(/Devotee Services & Seva/i)).toBeTruthy();
    expect(screen.getByRole("link", { name: /Verify Volunteer ID Card/i }).getAttribute("href")).toBe(
      "/verify-volunteer"
    );
  });
});
