import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import i18n from "@/i18n";
import LandingPage from "./LandingPage";

const originalScrollTo = HTMLElement.prototype.scrollTo;

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ user: null }),
}));

vi.mock("@/layouts/shell/PreferenceControls", () => ({
  PreferenceControls: () => <div aria-label="Theme and language controls" />,
}));

function renderLandingPage() {
  return render(
    <MemoryRouter>
      <LandingPage />
    </MemoryRouter>,
  );
}

describe("LandingPage", () => {
  beforeEach(() => i18n.changeLanguage("en"));
  afterEach(() => {
    if (originalScrollTo) {
      Object.defineProperty(HTMLElement.prototype, "scrollTo", {
        configurable: true,
        value: originalScrollTo,
      });
    } else {
      delete HTMLElement.prototype.scrollTo;
    }
    i18n.changeLanguage("en");
  });

  it("shows implemented academic tools without fabricated course-load data", () => {
    renderLandingPage();

    expect(
      screen.getByRole("heading", {
        name: "Course offerings and student progress, clearly organized.",
      }),
    ).not.toBeNull();
    expect(screen.getByText("Course catalog")).not.toBeNull();
    expect(screen.getByText("Academic standing")).not.toBeNull();
    expect(screen.getByRole("heading", { name: "Academic administration" })).not.toBeNull();
    expect(
      screen.getByText(/Coordinators can review course decisions for an academic term/),
    ).not.toBeNull();
    expect(screen.queryByText("roles.admin.title")).toBeNull();
    expect(screen.queryByText(/Fall 2026|CS 101|Term Draft v3/)).toBeNull();
  });

  it("keeps section navigation and account routes available", () => {
    renderLandingPage();

    const navigation = screen.getByRole("navigation", { name: "Main navigation" });
    expect(screen.getByRole("navigation", { name: "Page sections" })).not.toBeNull();
    expect(document.querySelector(".overflow-y-auto").classList.contains("scrollbar-none")).toBe(
      true,
    );
    expect(navigation.textContent).toContain("Overview");
    expect(navigation.textContent).toContain("Planning");
    expect(
      screen
        .getAllByRole("link", { name: "Sign in" })
        .some((link) => link.getAttribute("href") === "/login"),
    ).toBe(true);
    expect(
      screen
        .getAllByRole("link", { name: "Student sign in" })
        .some((link) => link.getAttribute("href") === "/login?as=student"),
    ).toBe(true);
  });

  it("scrolls navigation targets inside the landing frame", () => {
    const scrollTo = vi.fn();
    Object.defineProperty(HTMLElement.prototype, "scrollTo", {
      configurable: true,
      value(options) {
        scrollTo({ element: this, options });
      },
    });

    renderLandingPage();
    fireEvent.click(screen.getByRole("link", { name: "Planning", exact: true }));

    const [{ element, options }] = scrollTo.mock.calls[0];
    expect(element.className).toContain("overflow-y-auto");
    expect(options.behavior).toBe("smooth");
    expect(
      screen.getByRole("link", { name: "Planning", exact: true }).getAttribute("aria-current"),
    ).toBe("location");
  });
});
