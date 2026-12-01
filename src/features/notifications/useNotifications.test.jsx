import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useUnreadNotifications } from "./useNotifications";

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
  it("uses the notifications list response to read the unread count", async () => {
    mocks.list.mockResolvedValue({ unread_count: 3 });

    const { result } = renderHook(() => useUnreadNotifications(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.data?.unread_count).toBe(3));
    expect(mocks.list).toHaveBeenCalledWith({ page: 1, page_size: 1 });
  });
});
