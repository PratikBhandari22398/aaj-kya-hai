import { beforeEach, describe, expect, it } from "vitest";
import { lectureToRow, readLocalLectures, rowToLecture } from "@/data/lectures";
import { canEdit, joinLink, normalizeJoinCode, pickActiveClass } from "@/data/classes";

const KEY = "aaj-kya-hai.lectures.v1";
const local = {
  id: "old",
  subject: "Applied Physics",
  teacher: "Prof. Mehta",
  room: "B-103",
  day: 2,
  startTime: "10:00",
  endTime: "11:00",
  color: "amber",
};

describe("Lectures saved on the device before accounts", () => {
  beforeEach(() => window.localStorage.clear());

  it("are found so they can move into the user's class", () => {
    window.localStorage.setItem(KEY, JSON.stringify([local]));
    expect(readLocalLectures()).toEqual([local]);
  });
  it("skips entries that could not be saved to a class", () => {
    window.localStorage.setItem(
      KEY,
      JSON.stringify([local, { ...local, endTime: "09:00" }, { ...local, subject: " " }]),
    );
    expect(readLocalLectures()).toHaveLength(1);
    window.localStorage.setItem(KEY, "not json");
    expect(readLocalLectures()).toEqual([]);
  });
});

describe("Lecture rows in the database", () => {
  it("convert to and from the app's lecture model", () => {
    const { id: _id, ...input } = { ...local, day: 2 as const, color: "amber" as const };
    const row = lectureToRow("class-1", input);
    expect(row).toMatchObject({ class_id: "class-1", start_time: "10:00", end_time: "11:00" });
    expect(
      rowToLecture({ ...row, id: "new", start_time: "10:00:00", end_time: "11:00:00" }),
    ).toEqual({ ...input, id: "new" });
  });
});

describe("Class access", () => {
  it("lets only the creator and approved admins edit", () => {
    expect(canEdit("owner")).toBe(true);
    expect(canEdit("admin")).toBe(true);
    expect(canEdit("member")).toBe(false);
    expect(canEdit(undefined)).toBe(false);
  });
  it("accepts a join code however it is typed and builds the shareable link", () => {
    expect(normalizeJoinCode(" ab-c2 3x ")).toBe("ABC23X");
    expect(joinLink("https://example.com", "ABC23X")).toBe("https://example.com/join/ABC23X");
  });
  it("opens the last class used on this device, else the first", () => {
    const classes = [
      { id: "a", name: "A", joinCode: "AAAAAA", role: "owner" as const, adminRequested: false },
      { id: "b", name: "B", joinCode: "BBBBBB", role: "member" as const, adminRequested: false },
    ];
    expect(pickActiveClass(classes, "b")?.id).toBe("b");
    expect(pickActiveClass(classes, "gone")?.id).toBe("a");
    expect(pickActiveClass([], "a")).toBeUndefined();
  });
});

describe("Share with your class", () => {
  it("opens WhatsApp with the class name, join link and code", async () => {
    const { shareMessage, whatsappLink } = await import("@/lib/share");
    const message = shareMessage("SY BSc Div A", "K7M2QX", "https://example.com");
    expect(message).toContain("https://example.com/join/K7M2QX");
    expect(message).toContain("Join code: K7M2QX");
    expect(whatsappLink(message)).toBe(`https://wa.me/?text=${encodeURIComponent(message)}`);
  });
});
