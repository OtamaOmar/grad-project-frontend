import { describe, expect, it } from "vitest";
import i18n from "@/i18n";
import { getLocalizedNotification, getVisibleNotificationParams } from "./localizeNotification";

describe("getLocalizedNotification", () => {
  it("localizes role-specific advisor assignment messages", () => {
    const item = {
      type: "advisor_assignment",
      title: "Your academic advisor changed",
      body: "Your assigned academic advisor has changed.",
      params: {
        audience: "student",
        action: "transferred",
        advisor_name: "Dr. Samir",
      },
    };

    expect(getLocalizedNotification(item, i18n.getFixedT("en"))).toEqual({
      title: "Your academic advisor changed",
      body: "Your academic advisor is now Dr. Samir.",
    });
  });

  it("localizes forecast terms in Arabic", () => {
    const item = {
      type: "forecast_ready",
      title: "Forecast run completed",
      body: "The forecast for fall 2026 is ready.",
      params: {
        audience: "coordinator",
        run_id: "run-id",
        term_type: "fall",
        academic_year: 2026,
      },
    };

    const translated = getLocalizedNotification(item, i18n.getFixedT("ar"));
    expect(translated.title).toBe("التوقع جاهز");
    expect(translated.body).toContain("الخريف 2026");
  });

  it("does not display event routing or internal ids as notification metadata", () => {
    expect(
      getVisibleNotificationParams({
        audience: "advisor",
        action: "transferred",
        run_id: "run-id",
        student_id: 7,
        course_code: "CSC 302",
      }),
    ).toEqual({ course_code: "CSC 302" });
  });
});
