import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { lectureStore } from "@/data/lectures";
import { clearOfflineCopies, lecturesQuery } from "@/lib/queries";

describe("saved offline timetable", () => {
  let client: QueryClient;
  beforeEach(() => {
    client = new QueryClient({ defaultOptions: { queries: { retry: false, networkMode: "always" } } });
    localStorage.clear();
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
  });
  afterEach(() => { client.clear(); vi.restoreAllMocks(); });
  it("opens the last saved timetable offline without a network request", async () => {
    const rows = [{ id: "physics", subject: "Physics", teacher: "", room: "", day: 2 as const, startTime: "09:00", endTime: "10:00", color: "amber" as const }];
    const list = vi.spyOn(lectureStore, "list").mockResolvedValue(rows);
    await client.fetchQuery(lecturesQuery("our-class"));
    client.clear();
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    list.mockRejectedValue(new Error("No internet"));
    expect(await client.fetchQuery(lecturesQuery("our-class"))).toEqual(rows);
    expect(list).toHaveBeenCalledTimes(1);
  });
  it("does not disguise an online access error using an old device copy", async () => {
    localStorage.setItem("aaj-kya-hai.offline.lectures.our-class", "[]");
    vi.spyOn(lectureStore, "list").mockRejectedValue(new Error("Access denied"));
    await expect(client.fetchQuery(lecturesQuery("our-class"))).rejects.toThrow("Access denied");
  });
  it("sign-out removes saved timetables but keeps appearance preferences", () => {
    localStorage.setItem("aaj-kya-hai.offline.lectures.our-class", "[]");
    localStorage.setItem("aaj-kya-hai.theme", "dark");
    clearOfflineCopies();
    expect(localStorage.getItem("aaj-kya-hai.offline.lectures.our-class")).toBeNull();
    expect(localStorage.getItem("aaj-kya-hai.theme")).toBe("dark");
  });
});