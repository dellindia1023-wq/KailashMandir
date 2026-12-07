import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { SidebarProvider } from "@/components/ui/sidebar";
import { AdminSidebar } from "@/components/layouts/AdminSidebar";
import { AdminDonationsTable } from "@/components/admin/AdminDonationsTable";
import AdminDonationPermissionsPanel from "@/components/admin/AdminDonationPermissionsPanel";
import AdminDashboard from "@/pages/admin/AdminDashboard";
import AdminAnalytics from "@/pages/admin/AdminAnalytics";

const {
  useUserRoleMock,
  useAdminCheckMock,
  useOutletContextMock,
  fetchCanViewMock,
  fetchAllAdminsMock,
  setPermMock,
  fromMock,
} = vi.hoisted(() => ({
  useUserRoleMock: vi.fn(),
  useAdminCheckMock: vi.fn(),
  useOutletContextMock: vi.fn(),
  fetchCanViewMock: vi.fn(async () => false),
  fetchAllAdminsMock: vi.fn(async () => [
    {
      user_id: "adm-2",
      full_name: "Deshraj Temple Admin",
      phone: "9999999999",
      role: "admin",
      can_view_donations: false,
    },
  ]),
  setPermMock: vi.fn(async () => {}),
  fromMock: vi.fn(),
}));

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => false,
}));

const mockAuthValue = { user: { id: "usr-1", email: "user@kailashmahadev.in" } };

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => mockAuthValue,
}));

vi.mock("@/hooks/useUserRole", () => ({
  useUserRole: useUserRoleMock,
}));

vi.mock("@/hooks/useAdminCheck", () => ({
  useAdminCheck: useAdminCheckMock,
}));

vi.mock("@/lib/adminPermissions", async () => {
  const actual = await vi.importActual<typeof import("@/lib/adminPermissions")>("@/lib/adminPermissions");
  return {
    ...actual,
    fetchCanUserViewDonations: fetchCanViewMock,
    fetchAllAdminsWithDonationPermission: fetchAllAdminsMock,
    setAdminDonationViewPermission: setPermMock,
  };
});

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual<typeof import("react-router-dom")>("react-router-dom");
  return {
    ...actual,
    useOutletContext: useOutletContextMock,
  };
});

vi.mock("recharts", () => ({
  ResponsiveContainer: ({ children }: any) => <div>{children}</div>,
  BarChart: ({ children }: any) => <div>{children}</div>,
  LineChart: ({ children }: any) => <div>{children}</div>,
  AreaChart: ({ children }: any) => <div>{children}</div>,
  PieChart: ({ children }: any) => <div>{children}</div>,
  Bar: () => null,
  Line: () => null,
  Area: () => null,
  Pie: () => null,
  Cell: () => null,
  XAxis: () => null,
  YAxis: () => null,
  CartesianGrid: () => null,
  Tooltip: () => null,
  Legend: () => null,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: fromMock,
  },
}));

describe("Super Admin Donation & Analytics Permission Controls", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("hides Donations nav from AdminSidebar by default and shows it only when permitted or Super Admin", () => {
    const { rerender } = render(
      <MemoryRouter>
        <SidebarProvider>
          <AdminSidebar isSuperAdmin={false} canViewDonations={false} />
        </SidebarProvider>
      </MemoryRouter>
    );

    expect(screen.queryByRole("link", { name: /^Donations$/i })).toBeNull();
    expect(screen.queryByRole("link", { name: /^Settings$/i })).toBeNull();

    rerender(
      <MemoryRouter>
        <SidebarProvider>
          <AdminSidebar isSuperAdmin={false} canViewDonations={true} />
        </SidebarProvider>
      </MemoryRouter>
    );
    expect(screen.getByRole("link", { name: /^Donations$/i })).toBeTruthy();

    rerender(
      <MemoryRouter>
        <SidebarProvider>
          <AdminSidebar isSuperAdmin={true} canViewDonations={true} />
        </SidebarProvider>
      </MemoryRouter>
    );
    expect(screen.getByRole("link", { name: /^Donations$/i })).toBeTruthy();
    expect(screen.getByRole("link", { name: /^Settings$/i })).toBeTruthy();
  });

  it("allows Super Admin to toggle read-only donation permission per admin user", async () => {
    useAdminCheckMock.mockReturnValue({ isAdmin: true, isSuperAdmin: true, loading: false });

    render(<AdminDonationPermissionsPanel />);

    const toggle = await screen.findByRole("switch", {
      name: /Allow view donations for Deshraj Temple Admin/i,
    });
    fireEvent.click(toggle);

    await waitFor(() => {
      expect(setPermMock).toHaveBeenCalledWith("adm-2", true, "usr-1");
    });
  });

  it("enforces strict read-only view for permitted admins and denies unpermitted admins in AdminDonationsTable", async () => {
    fromMock.mockImplementation((table: string) => {
      if (table === "donations") {
        return {
          select: vi.fn(() => ({
            order: vi.fn(async () => ({
              data: [
                {
                  id: "don-1",
                  user_id: "dev-1",
                  amount: 1100,
                  tier: "seva",
                  status: "pending",
                  payment_method: "razorpay",
                  transaction_id: "tx-1",
                  created_at: "2026-12-06T10:00:00Z",
                },
              ],
              error: null,
            })),
          })),
        };
      }
      return {
        select: vi.fn(() => ({
          in: vi.fn(async () => ({
            data: [{ user_id: "dev-1", full_name: "Priya Devotee" }],
            error: null,
          })),
        })),
      };
    });

    // 1. Unpermitted regular admin sees restriction
    useUserRoleMock.mockReturnValue({ role: "admin", isSuperAdmin: false, loading: false });
    fetchCanViewMock.mockResolvedValue(false);
    render(<AdminDonationsTable />);
    expect(await screen.findByText(/Donations Restricted to Super Admin/i)).toBeTruthy();

    // 2. Permitted admin sees data strictly in Read-Only mode (no Mark as Paid / Delete buttons!)
    cleanup();
    fetchCanViewMock.mockResolvedValue(true);
    render(<AdminDonationsTable />);
    expect(await screen.findByText(/Read-Only View/i)).toBeTruthy();
    expect(screen.getByText(/Priya Devotee/i)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Mark as Paid/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /Delete/i })).toBeNull();

    // 3. Super Admin sees full edit & delete controls
    cleanup();
    useUserRoleMock.mockReturnValue({ role: "super_admin", isSuperAdmin: true, loading: false });
    render(<AdminDonationsTable />);
    expect(await screen.findByRole("button", { name: /Mark as Paid/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Delete/i })).toBeTruthy();
  });

  it("hides Donation analytics cards/charts from AdminDashboard & AdminAnalytics unless permitted", async () => {
    const emptyChain: any = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      gte: vi.fn().mockReturnThis(),
      order: vi.fn(async () => ({ data: [], error: null })),
    };
    fromMock.mockImplementation((table: string) => {
      if (table === "pujas" || table === "user_roles") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(async () => ({ count: 2, error: null })),
            count: 2,
            error: null,
          })),
        };
      }
      if (table === "puja_bookings" || table === "pooja_samagri") {
        return {
          select: vi.fn(() => ({
            gte: vi.fn(() => ({
              order: vi.fn(async () => ({ data: [], error: null })),
            })),
            then: (resolve: any) => Promise.resolve({ data: [], error: null }).then(resolve),
          })),
        };
      }
      return emptyChain;
    });

    useOutletContextMock.mockReturnValue({ isSuperAdmin: false, canViewDonations: false });
    render(<AdminDashboard />);
    expect(await screen.findByText(/Booking Revenue/i)).toBeTruthy();
    expect(screen.queryByText(/Donations by Tier/i)).toBeNull();

    cleanup();
    render(<AdminAnalytics />);
    expect(await screen.findByText(/Analytics Dashboard/i)).toBeTruthy();
    expect(screen.queryByText(/Donation Revenue/i)).toBeNull();

    cleanup();
    useOutletContextMock.mockReturnValue({ isSuperAdmin: false, canViewDonations: true });
    render(<AdminAnalytics />);
    expect((await screen.findAllByText(/Donation Revenue/i)).length).toBeGreaterThanOrEqual(2);
  });
});
