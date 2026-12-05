import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import i18n from "@/i18n";
import { StudentStatusDialog } from "./StudentStatusDialog";

const user = {
  id: 8,
  full_name: "Test Student",
  student_status: "active",
};

beforeEach(() => {
  Object.defineProperties(HTMLDialogElement.prototype, {
    showModal: {
      configurable: true,
      value() {
        this.open = true;
      },
    },
    close: {
      configurable: true,
      value() {
        this.open = false;
      },
    },
  });
});

afterEach(async () => {
  cleanup();
  await i18n.changeLanguage("en");
});

describe("StudentStatusDialog", () => {
  it("requires official evidence before submitting a status change", () => {
    const onSubmit = vi.fn();
    render(
      <StudentStatusDialog
        user={user}
        open
        onClose={vi.fn()}
        onSubmit={onSubmit}
        submitting={false}
      />,
    );

    fireEvent.change(screen.getByLabelText("Student status"), {
      target: { value: "graduated" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save status" }));
    expect(screen.getByText("This field is required.")).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/Official record reference/), {
      target: { value: "REG-2026-77" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save status" }));
    expect(onSubmit).toHaveBeenCalledWith({
      status: "graduated",
      evidence_reference: "REG-2026-77",
    });
  });

  it("shows the approval notice when reactivating a non-active student", () => {
    render(
      <StudentStatusDialog
        user={{ ...user, student_status: "transferred" }}
        open
        onClose={vi.fn()}
        onSubmit={vi.fn()}
        submitting={false}
      />,
    );
    fireEvent.change(screen.getByLabelText("Student status"), {
      target: { value: "active" },
    });
    expect(screen.getByText("Reactivation needs approval")).toBeTruthy();
    expect(
      screen.getByText("Get written confirmation from the Registrar or the Student Affairs Office."),
    ).toBeTruthy();
  });
});
