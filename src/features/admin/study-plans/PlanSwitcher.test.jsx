import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PlanSwitcher } from "./PlanSwitcher";

const row = (id, bylaw_id, track_id, english_path, math_path) => ({
  id,
  bylaw_id,
  bylaw_code: bylaw_id === 1 ? "old_cs" : "bylaw_2025",
  track_id,
  track_code: `track_${track_id}`,
  track_name: `Track ${track_id}`,
  english_path,
  math_path,
  source_sheet: `sheet_${id}`,
});
const templates = [
  row(1, 1, 10, "english_1", "calculus_1"),
  row(2, 1, 10, "intensive", "calculus_1"),
  row(3, 1, 11, "english_1", "calculus_1"),
  row(4, 2, 12, "english_1", "calculus_1"),
];

describe("PlanSwitcher", () => {
  it("opens the sheet that matches the clicked choice", async () => {
    const onSelect = vi.fn();
    render(<PlanSwitcher templates={templates} selectedId={1} onSelect={onSelect} />);
    fireEvent.click(screen.getByRole("tab", { name: /intensive/i }));
    expect(onSelect).toHaveBeenCalledWith(2);
  });

  it("falls back to a real sheet when the new bylaw lacks the current track", async () => {
    const onSelect = vi.fn();
    render(<PlanSwitcher templates={templates} selectedId={3} onSelect={onSelect} />);
    fireEvent.click(screen.getAllByRole("tab")[1]);
    expect(onSelect).toHaveBeenCalledWith(4);
  });
});
