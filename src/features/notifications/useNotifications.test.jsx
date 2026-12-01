import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";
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
  it("does not poll while notifications have no backend", async () => {
    mocks.list.mockResolvedValue({ unread_count: 3 });

    const { result } = renderHook(() => useUnreadNotifications(), {
      wrapper: createWrapper(),
    });

    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(result.current.data).toBeUndefined();
    expect(result.current.fetchStatus).toBe("idle");
    expect(mocks.list).not.toHaveBeenCalled();
  });
});
