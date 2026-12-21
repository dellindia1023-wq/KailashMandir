import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import PageHeroBanner from "@/components/PageHeroBanner";
import DarshanTimings from "@/components/DarshanTimings";
import ProfileCompletionCard from "@/components/ProfileCompletionCard";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import AdminTestimonialsManager from "@/components/admin/AdminTestimonialsManager";
import { bookTourPackageWithRazorpay, calculateTourPaymentBreakdown } from "@/lib/templeServices";
import {
  extractFacebookEmbedUrl,
  extractInstagramEmbedUrl,
  extractYouTubeEmbedUrl,
  resolveSocialEmbedUrl,
} from "@/lib/socialFeed";
import { subscribeTempleUpdates } from "@/lib/newsletter";
import { getDefaultNearbyAttractions, getDefaultReligiousImportance } from "@/lib/aboutPageContent";

const { invokeMock, fromMock } = vi.hoisted(() => ({
  invokeMock: vi.fn(async () => ({ data: { ok: true, sent: true }, error: null })),
  fromMock: vi.fn(),
}));

vi.mock("@/contexts/LanguageContext", () => ({
  useLanguage: () => ({ t: (k: string) => k }),
}));

vi.mock("@/hooks/useAartiTimings", async () => {
  const actual = await vi.importActual<typeof import("@/hooks/useAartiTimings")>("@/hooks/useAartiTimings");
  return {
    ...actual,
    useAartiTimings: () => ({
      isLoading: false,
      data: [
        {
          id: "a-1",
          name: "Mangla Aarti",
          start_time: "05:30",
          end_time: "06:15",
          description: "Morning prayers",
          is_special: true,
          order: 1,
          is_active: true,
        },
      ],
    }),
  };
});

vi.mock("@/hooks/useVisitorCounter", () => ({
  useVisitorCounter: () => ({
    stats: { totalVisitors: 912, todayVisitors: 5, lastVisitDate: "2026-12-06" },
    isLoading: false,
  }),
}));

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ user: null, loading: false, signOut: vi.fn() }),
}));

vi.mock("@/hooks/useUserRole", () => ({
  useUserRole: () => ({ role: "user", isAdmin: false, isPriest: false, loading: false }),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: fromMock,
    functions: { invoke: invokeMock },
    auth: {
      updateUser: vi.fn(async () => ({ error: null })),
      getUser: vi.fn(async () => ({ data: { user: { id: "admin-1" } }, error: null })),
      getSession: vi.fn(async () => ({ data: { session: { access_token: "tok-123" } }, error: null })),
    },
  },
}));

describe("Temple Tours 2.5% Fee, Hero Clearance, Darshan Cards, Subscribe & Social Profile", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("adds exact 2.5% Razorpay gateway charge to Agra tour packages", () => {
    expect(calculateTourPaymentBreakdown(2000)).toEqual({
      basePackageAmount: 2000,
      gatewayChargePercent: 2.5,
      gatewayChargeAmount: 50,
      totalPayableAmount: 2050,
    });

    expect(calculateTourPaymentBreakdown(1251)).toEqual({
      basePackageAmount: 1251,
      gatewayChargePercent: 2.5,
      gatewayChargeAmount: 31.28,
      totalPayableAmount: 1282.28,
    });
  });

  it("clears fixed header on mobile in PageHeroBanner and renders dynamic DarshanTimings cards", () => {
    const { container } = render(
      <PageHeroBanner image="/test.jpg" title="Darshan" highlight="Timings" />
    );
    const section = container.querySelector("section");
    expect(section?.className).toContain("pt-28");

    render(<DarshanTimings />);
    expect(screen.getByText("Mangla Aarti")).toBeTruthy();
    expect(screen.getByText(/5:30 AM – 6:15 AM/i)).toBeTruthy();
  });

  it("extracts embeddable YouTube URLs cleanly for on-site Social Hub playback", () => {
    expect(extractYouTubeEmbedUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe(
      "https://www.youtube.com/embed/dQw4w9WgXcQ"
    );
    expect(extractYouTubeEmbedUrl("https://youtu.be/dQw4w9WgXcQ")).toBe(
      "https://www.youtube.com/embed/dQw4w9WgXcQ"
    );
    expect(extractYouTubeEmbedUrl("https://youtube.com/shorts/abcDEF123")).toBe(
      "https://www.youtube.com/embed/abcDEF123"
    );
  });

  it("persists email subscription and dispatches welcome email cleanly", async () => {
    fromMock.mockReturnValue({
      insert: vi.fn(async () => ({ error: null })),
    });

    const res = await subscribeTempleUpdates("Devotee@Example.com");
    expect(fromMock).toHaveBeenCalledWith("newsletter_subscribers");
    expect(invokeMock).toHaveBeenCalledWith("send-newsletter-email", {
      body: { action: "welcome", email: "devotee@example.com", name: null },
    });
    expect(res.emailSent).toBe(true);
  });

  it("tracks profile fields + 4 mandatory official social channel follows in ProfileCompletionCard", () => {
    const { rerender } = render(
      <ProfileCompletionCard
        userId="u-1"
        profile={{ full_name: "Priya", phone: null, avatar_url: null }}
      />
    );

    expect(screen.getByText(/0\/4 Followed/i)).toBeTruthy();
    expect(screen.getByText(/14% Complete/i)).toBeTruthy();

    rerender(
      <ProfileCompletionCard
        userId="u-1"
        profile={{
          full_name: "Priya",
          phone: "9876543210",
          avatar_url: "https://example.com/a.jpg",
          official_socials_followed: { facebook: true, instagram: true, youtube: true, x: true },
        }}
      />
    );

    expect(screen.getByText(/100% Complete/i)).toBeTruthy();
    expect(screen.getByText(/4\/4 Followed/i)).toBeTruthy();
  });

  it("renders cropped UP Tourism image emblem in Footer without any external link", () => {
    render(
      <MemoryRouter>
        <Footer />
      </MemoryRouter>
    );

    const img = screen.getByRole("img", { name: /UP Tourism Recognized Heritage Temple Emblem/i });
    expect(img.closest("a")).toBeNull();
    expect(img.getAttribute("src")).toBe("/images/up-tourism-logo.png");
  });

  it("provides pre-populated Nearby Attractions and Religious Importance defaults for Admin About CMS", () => {
    const nearby = getDefaultNearbyAttractions();
    const importance = getDefaultReligiousImportance();

    expect(nearby.map((n) => n.name)).toContain("Akbar's Tomb, Sikandra");
    expect(nearby.map((n) => n.name)).toContain("Taj Mahal");
    expect(importance.map((i) => i.title)).toContain("Installed by Lord Parashurama");
  });

  it("allows admins to add and publish Voices of Devotion reviews directly", async () => {
    const insertSingleMock = vi.fn(async () => ({
      data: {
        id: "rev-new-1",
        devotee_name: "Anand Tiwari",
        location: "Agra",
        source_type: "general",
        rating: 5,
        review_text: "Peaceful darshan experience at Kailash Mahadev.",
        is_approved: true,
        is_featured: true,
      },
      error: null,
    }));

    fromMock.mockImplementation(() => ({
      select: vi.fn(() => ({
        order: vi.fn(async () => ({ data: [], error: null })),
      })),
      insert: vi.fn(() => ({
        select: vi.fn(() => ({
          single: insertSingleMock,
        })),
      })),
    }));

    render(<AdminTestimonialsManager />);

    const addBtn = await screen.findByRole("button", { name: /Add Review/i });
    fireEvent.click(addBtn);

    fireEvent.change(screen.getByLabelText(/Devotee Name/i), {
      target: { value: "Anand Tiwari" },
    });
    fireEvent.change(screen.getByLabelText(/Devotee Experience/i), {
      target: { value: "Peaceful darshan experience at Kailash Mahadev." },
    });

    fireEvent.click(screen.getByRole("button", { name: /Publish Review/i }));

    await waitFor(() => {
      expect(insertSingleMock).toHaveBeenCalledTimes(1);
    });
  });

  it("extracts embeddable Instagram and Facebook URLs for in-page Social Hub display", () => {
    expect(extractInstagramEmbedUrl("https://www.instagram.com/kailashmahadev.in")).toBe(
      "https://www.instagram.com/kailashmahadev.in/embed"
    );
    expect(extractInstagramEmbedUrl("https://www.instagram.com/reel/ABC123xyz/")).toBe(
      "https://www.instagram.com/reel/ABC123xyz/embed"
    );
    expect(
      extractFacebookEmbedUrl("https://www.facebook.com/people/Kailash-Mahadev-Agra/61588853954348/")
    ).toContain("facebook.com/plugins/page.php");
    expect(
      resolveSocialEmbedUrl({
        embed_url: null,
        post_url: "https://www.instagram.com/p/TestPost1/",
      })
    ).toBe("https://www.instagram.com/p/TestPost1/embed");
  });

  it("includes Online Puja link in Navbar desktop links in place of Social Pages", async () => {
    fromMock.mockImplementation(() => ({
      select: vi.fn(() => ({
        order: vi.fn(() => ({
          order: vi.fn(() => ({
            eq: vi.fn(async () => ({ data: [], error: null })),
          })),
        })),
      })),
    }));

    render(
      <MemoryRouter>
        <Header />
      </MemoryRouter>
    );

    const onlinePujaLink = screen.getByRole("link", { name: /^Online Puja$/i });
    expect(onlinePujaLink.getAttribute("href")).toBe("/online-puja");
  });

  it("falls back seamlessly to deployed create-donation-order for Prasad Delivery & Temple Tours payment initialization", async () => {
    invokeMock.mockImplementation(async (fnName: string) => {
      if (fnName === "create-tour-order") {
        return { data: null, error: { message: "FunctionsHttpError: 404" } };
      }
      if (fnName === "create-donation-order") {
        return {
          data: {
            orderId: "order_live_999",
            donationId: "don_uuid_1",
            amount: 155000,
            currency: "INR",
            keyId: "rzp_live_key",
          },
          error: null,
        };
      }
      if (fnName === "verify-donation-payment") {
        return { data: { success: true }, error: null };
      }
      return { data: null, error: null };
    });

    const insertReqMock = vi.fn(() => ({
      select: vi.fn(() => ({
        single: vi.fn(async () => ({ data: { id: "svc_req_paid_1" }, error: null })),
      })),
    }));
    fromMock.mockImplementation(() => ({
      select: vi.fn(() => ({
        limit: vi.fn(async () => ({ data: [{ id: "1" }], error: null })),
      })),
      insert: insertReqMock,
    }));

    (window as any).Razorpay = vi.fn((opts: any) => ({
      open: () => {
        void opts.handler({
          razorpay_order_id: opts.order_id,
          razorpay_payment_id: "pay_test_777",
          razorpay_signature: "sig_test_777",
        });
      },
    }));

    const res = await bookTourPackageWithRazorpay({
      offeringId: "prasad-1",
      offeringTitle: "Mahaprashad",
      baseAmount: 1512,
      requestPayload: {
        service_type: "prasad_delivery",
        offering_id: "prasad-1",
        offering_title: "Mahaprashad",
        full_name: "Priyanshu Gautam",
        phone: "8859692841",
        details: { address: "Sikandra, Agra", pincode: "282007", quantity: 1 },
      },
    });

    expect(invokeMock).toHaveBeenCalledWith("create-donation-order", {
      body: { amount: 1550, tier: "custom" },
    });
    expect(invokeMock).toHaveBeenCalledWith("verify-donation-payment", {
      body: {
        donationId: "don_uuid_1",
        razorpayOrderId: "order_live_999",
        razorpayPaymentId: "pay_test_777",
        razorpaySignature: "sig_test_777",
      },
    });
    expect(res).toEqual({ id: "svc_req_paid_1", paymentId: "pay_test_777", totalPayable: 1550 });
  });
});
