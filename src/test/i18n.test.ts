import { describe, expect, it } from "vitest";
import { translate } from "@/lib/i18n";
import { changeBanner, resolveDay } from "@/lib/day-schedule";
import { freeLabel } from "@/lib/schedule";

describe("Hindi and English labels", () => {
  it("keeps English as written and fills in values", () => {
    expect(translate("en", "Starts in {time}", { time: "24 min" })).toBe("Starts in 24 min");
  });
  it("shows Hindi for known labels and falls back to English for the rest", () => {
    expect(translate("hi", "Today")).toBe("आज");
    expect(translate("hi", "Starts in {time}", { time: "24 मिनट" })).toBe("24 मिनट में शुरू");
    expect(translate("hi", "A label nobody translated")).toBe("A label nobody translated");
  });
  it("translates the home banner and free rows", () => {
    const hi = (text: string, values?: Record<string, string | number>) =>
      translate("hi", text, values);
    const day = resolveDay(
      [
        {
          id: "phy",
          subject: "Physics",
          teacher: "",
          room: "",
          day: 2,
          startTime: "10:00",
          endTime: "11:00",
          color: "amber",
        },
      ],
      new Date(2026, 11, 15),
      [
        {
          id: "c",
          lectureId: "phy",
          date: "2026-12-15",
          kind: "cancelled",
          newStartTime: null,
          newEndTime: null,
          newRoom: null,
          newTeacher: null,
        },
      ],
      [],
    );
    expect(changeBanner(day, "today", hi)).toBe("आज 1 लेक्चर रद्द");
    expect(freeLabel({ start: 690, end: 750 }, hi)).toBe("खाली 11:30 - 12:30 🎉");
  });
});
