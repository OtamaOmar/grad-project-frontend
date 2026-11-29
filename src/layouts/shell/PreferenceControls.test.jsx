import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@/features/preferences/ThemeProvider";
import i18n from "@/i18n";
import { authApi } from "@/services/api/auth";
import { PreferenceControls } from "./PreferenceControls";

vi.mock("@/services/api/auth", () => ({ authApi: { saveOnboarding: vi.fn() } }));

beforeEach(async () => {
  localStorage.clear();
  await i18n.changeLanguage("en");
  authApi.saveOnboarding.mockResolvedValue({});
});

afterEach(async () => {
  vi.clearAllMocks();
  localStorage.clear();
  document.documentElement.classList.remove("dark");
  await i18n.changeLanguage("en");
});

function renderControls(props) {
  render(
    <ThemeProvider>
      <PreferenceControls {...props} />
    </ThemeProvider>,
  );
}

it("saves each header choice to the signed-in account", async () => {
  renderControls({ saveToAccount: true });
  fireEvent.click(screen.getByRole("button", { name: i18n.t("preferences.toggleLanguage") }));
  expect(authApi.saveOnboarding).toHaveBeenLastCalledWith({ preferred_language: "ar" });
  expect(i18n.language).toBe("ar");

  fireEvent.click(screen.getByRole("button", { name: i18n.t("preferences.toggleTheme") }));
  expect(authApi.saveOnboarding).toHaveBeenLastCalledWith({ preferred_theme: "dark" });
  expect(document.documentElement.classList.contains("dark")).toBe(true);
});

it("keeps the choice when the save fails, and saves nothing on public pages", async () => {
  authApi.saveOnboarding.mockRejectedValue(new Error("offline"));
  renderControls({ saveToAccount: true });
  fireEvent.click(screen.getByRole("button", { name: i18n.t("preferences.toggleTheme") }));
  expect(document.documentElement.classList.contains("dark")).toBe(true);

  vi.clearAllMocks();
  cleanup();
  renderControls({});
  fireEvent.click(screen.getByRole("button", { name: i18n.t("preferences.toggleLanguage") }));
  expect(authApi.saveOnboarding).not.toHaveBeenCalled();
});
