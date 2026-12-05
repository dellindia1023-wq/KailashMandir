import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthProvider } from "@/contexts/AuthContext";
import { useAdminCheck } from "@/hooks/useAdminCheck";
import { useUserRole } from "@/hooks/useUserRole";

type AuthCallback = (event: string, session: unknown) => void;

const { authStateCallbacks, rpcMock, getSessionMock } = vi.hoisted(() => ({
  authStateCallbacks: [] as AuthCallback[],
  rpcMock: vi.fn(),
  getSessionMock: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      onAuthStateChange: (cb: AuthCallback) => {
        authStateCallbacks.push(cb);
        return { data: { subscription: { unsubscribe: vi.fn() } } };
      },
      getSession: getSessionMock,
      signOut: vi.fn(async () => ({ error: null })),
    },
    rpc: rpcMock,
  },
}));

const makeSession = (token: string) => ({
  access_token: token,
  refresh_token: "refresh-1",
  user: {
    id: "admin-user-123",
    email: "admin@kailashmahadev.in",
    updated_at: "2026-12-01T00:00:00Z",
    role: "authenticated",
  },
});

const AdminCmsHarness = () => {
  const { isAdmin, loading: adminLoading } = useAdminCheck();
  const { role, loading: roleLoading } = useUserRole();

  if (adminLoading || roleLoading) {
    return <div>Loading Guard...</div>;
  }

  if (!isAdmin) {
    return <div>Redirected To Dashboard</div>;
  }

  return (
    <div>
      <span data-testid="role-badge">{role}</span>
      <input aria-label="Puja Name Draft" placeholder="Enter puja name" />
    </div>
  );
};

describe("Admin Auth & CMS Form Persistence Across Tab Focus / Token Refresh", () => {
  beforeEach(() => {
    authStateCallbacks.length = 0;
    rpcMock.mockReset();
    rpcMock.mockResolvedValue({ data: "admin", error: null });
    getSessionMock.mockResolvedValue({
      data: { session: makeSession("token-initial") },
    });
  });

  afterEach(() => {
    cleanup();
  });

  it("keeps admin state mounted and preserves unsaved CMS input across TOKEN_REFRESHED / SIGNED_IN events", async () => {
    render(
      <MemoryRouter initialEntries={["/admin/pujas"]}>
        <AuthProvider>
          <Routes>
            <Route path="/admin/pujas" element={<AdminCmsHarness />} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    const input = await screen.findByLabelText("Puja Name Draft");
    expect(screen.getByTestId("role-badge").textContent).toBe("admin");

    // Simulate user typing into an Add/Edit Puja modal or CMS form before switching browser tabs
    fireEvent.change(input, { target: { value: "Maha Rudrabhishek Unsaved Draft" } });
    expect((input as HTMLInputElement).value).toBe("Maha Rudrabhishek Unsaved Draft");

    const initialRpcCalls = rpcMock.mock.calls.length;

    // Simulate returning from another website/tab triggering Supabase TOKEN_REFRESHED & SIGNED_IN
    // with fresh session & cloned user objects for the same user.id
    await act(async () => {
      for (const cb of authStateCallbacks) {
        cb("TOKEN_REFRESHED", makeSession("token-refreshed-on-focus"));
        cb("SIGNED_IN", makeSession("token-refreshed-on-focus-2"));
      }
    });

    await waitFor(() => {
      expect(screen.queryByText("Loading Guard...")).toBeNull();
      expect(screen.queryByText("Redirected To Dashboard")).toBeNull();
    });

    const inputAfterFocus = screen.getByLabelText("Puja Name Draft") as HTMLInputElement;
    expect(inputAfterFocus).toBe(input);
    expect(inputAfterFocus.value).toBe("Maha Rudrabhishek Unsaved Draft");
    expect(rpcMock.mock.calls.length).toBe(initialRpcCalls);
  });
});
