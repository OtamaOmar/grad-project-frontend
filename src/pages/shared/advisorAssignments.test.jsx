// The advisor assignment page on the mock transport, signed in as a coordinator.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  cleanup,
  configure,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider, createMemoryRouter } from "react-router";
import { ToastProvider } from "@/components/ui";
import { advisorAssignments, appUsers } from "@/test/mockApi/data/people";
import { setSessionUser } from "@/test/mockApi/session";
import AdvisorAssignmentsPage from "./AdvisorAssignmentsPage";

// The fake API answers after 150-450 ms per call; a save plus its refetch can pass 1 s.
configure({ asyncUtilTimeout: 5000 });

const saved = JSON.stringify(advisorAssignments);

function open() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter([{ path: "/x", element: <AdvisorAssignmentsPage /> }], {
    initialEntries: ["/x?view=7"],
  });
  render(
    <ToastProvider>
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </ToastProvider>,
  );
}

beforeEach(() => setSessionUser(appUsers.find((u) => u.username === "coordinator")));
afterEach(() => {
  cleanup();
  const original = JSON.parse(saved);
  for (const key of Object.keys(advisorAssignments)) delete advisorAssignments[key];
  Object.assign(advisorAssignments, original);
});

describe("advisor assignments", { timeout: 16000 }, () => {
  it("moves a selected student to another advisor", async () => {
    open();
    const table = await screen.findByRole("table");
    const boxes = await within(table).findAllByRole("checkbox", { name: /^Select (?!every)/ });
    const label = boxes[0].getAttribute("aria-label").replace("Select ", "");
    fireEvent.click(boxes[0]);
    expect(screen.getByText("1 selected")).toBeTruthy();
    // The advisors list loads on its own; pick advisor 9 only once its option exists.
    await screen.findByRole("option", { name: "Dr. Noha Ezzat" });
    fireEvent.change(screen.getByLabelText("Assign to"), { target: { value: "9" } });
    fireEvent.click(screen.getByRole("button", { name: "Assign selected" }));
    expect(await screen.findByText("Done: 0 added, 1 moved.")).toBeTruthy();
    // The list shows advisor 7's students, so the moved student leaves it.
    await waitFor(() => expect(within(table).queryByText(label)).toBeNull());
    expect(advisorAssignments[9].length).toBe(JSON.parse(saved)[9].length + 1);
    expect(advisorAssignments[7].length).toBe(JSON.parse(saved)[7].length - 1);
  });
});
