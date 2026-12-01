import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useNotifications, useUnreadNotifications } from "./useNotifications";

const mocks = vi.hoisted(() => ({ list: vi.fn() }));

vi.mock("@/services/api/shared/shared", () => ({
  notificationsApi: { list: mocks.list },
}));

function createWrapper() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return function Wrapper({ children }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}

afterEach(() => {
  vi.clearAllMocks();
});

describe("useUnreadNotifications", () => {
  it("loads the same recent notifications query used by the bell", async () => {
    mocks.list.mockResolvedValue({ unread_count: 3 });

    const { result } = renderHook(() => useUnreadNotifications(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mocks.list).toHaveBeenCalledWith({ page: 1, page_size: 7 });
    expect(result.current.data.unread_count).toBe(3);
  });

  it("sends server-side filters and pagination to the API", async () => {
    mocks.list.mockResolvedValue({ items: [], total: 0 });
    const query = {
      q: "CSC 302",
      is_read: false,
      severity: "warning,action_required",
      page: 2,
      page_size: 10,
    };

    const { result } = renderHook(() => useNotifications(query), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mocks.list).toHaveBeenCalledWith(query);
  });
});
