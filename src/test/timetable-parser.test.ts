import { describe, expect, it } from "vitest";
import { parseTimetableText, parseTimetableWords } from "@/lib/timetable-parser";

describe("Timetable text parser", () => {
  it("reads subject, teacher, room, time and day from a list line", () => {
    expect(parseTimetableText("Monday 9:00 - 10:00 Applied Physics Prof. Mehta B-103")).toEqual([
      {
        subject: "Applied Physics",
        teacher: "Prof. Mehta",
        room: "B-103",
        day: 1,
        startTime: "09:00",
        endTime: "10:00",
      },
    ]);
  });
  it("carries a day heading down to the timed lines below it", () => {
    const drafts = parseTimetableText(
      ["TUESDAY", "10.00-11.00 Engineering Mathematics", "Wed", "11:15 to 12:15 Chemistry"].join(
        "\n",
      ),
    );
    expect(drafts.map((item) => [item.day, item.subject, item.startTime, item.endTime])).toEqual([
      [2, "Engineering Mathematics", "10:00", "11:00"],
      [3, "Chemistry", "11:15", "12:15"],
    ]);
  });
  it("treats afternoon hours and am/pm correctly", () => {
    const drafts = parseTimetableText("Fri 2:00-3:00 Electronics\nFri 11 - 12:30 pm Workshop");
    expect(drafts.map((item) => `${item.startTime}-${item.endTime}`)).toEqual([
      "14:00-15:00",
      "11:00-12:30",
    ]);
  });
  it("reads a grid with times in the header row and skips breaks", () => {
    const drafts = parseTimetableText(
      [
        "Day | 9:00-10:00 | 10:00-11:00 | 11:15-12:15",
        "Mon | Maths | Physics | Lunch",
        "Tue | Chemistry | - | Programming",
      ].join("\n"),
    );
    expect(drafts.map((item) => [item.day, item.subject, item.startTime])).toEqual([
      [1, "Maths", "09:00"],
      [1, "Physics", "10:00"],
      [2, "Chemistry", "09:00"],
      [2, "Programming", "11:15"],
    ]);
  });
  it("returns nothing when the text has no lecture times", () => {
    expect(parseTimetableText("Department of Engineering\nSemester 3, Room 9-10")).toEqual([]);
  });

  it("reads a transposed grid with days in the header row", () => {
    const drafts = parseTimetableText(
      [
        "Time | Mon | Tue | Wed",
        "09:00-10:00 | Maths Prof. Rao C-101 | Physics B-103 | Break",
        "10:15-11:15 | Chemistry | OS Lab-2 | DBMS",
      ].join("\n"),
    );
    expect(drafts.map((item) => [item.day, item.subject, item.startTime, item.room])).toEqual([
      [1, "Maths", "09:00", "C-101"],
      [2, "Physics", "09:00", "B-103"],
      [1, "Chemistry", "10:15", ""],
      [2, "OS", "10:15", "Lab-2"],
      [3, "DBMS", "10:15", ""],
    ]);
  });

  it("reconstructs multi-line table cells from word bounding boxes", () => {
    const words = [
      // Header row: 9:00-10:00 (x: 150..300), 10:00-11:00 (x: 350..500)
      { text: "Day", bbox: { x0: 20, y0: 10, x1: 60, y1: 30 } },
      { text: "9:00-10:00", bbox: { x0: 150, y0: 10, x1: 280, y1: 30 } },
      { text: "10:00-11:00", bbox: { x0: 360, y0: 10, x1: 495, y1: 30 } },
      // Mon row, multi-line cell 1 (Applied Physics / Prof. Mehta / B-103) and cell 2 (Maths)
      { text: "Mon", bbox: { x0: 20, y0: 60, x1: 65, y1: 80 } },
      { text: "Applied", bbox: { x0: 155, y0: 60, x1: 225, y1: 80 } },
      { text: "Physics", bbox: { x0: 230, y0: 60, x1: 295, y1: 80 } },
      { text: "Maths", bbox: { x0: 365, y0: 60, x1: 430, y1: 80 } },
      { text: "Prof.", bbox: { x0: 155, y0: 84, x1: 200, y1: 104 } },
      { text: "Mehta", bbox: { x0: 205, y0: 84, x1: 265, y1: 104 } },
      { text: "B-103", bbox: { x0: 155, y0: 108, x1: 215, y1: 128 } },
    ];
    expect(parseTimetableWords(words, "")).toEqual([
      {
        subject: "Applied Physics",
        teacher: "Prof. Mehta",
        room: "B-103",
        day: 1,
        startTime: "09:00",
        endTime: "10:00",
      },
      {
        subject: "Maths",
        teacher: "",
        room: "",
        day: 1,
        startTime: "10:00",
        endTime: "11:00",
      },
    ]);
  });
});
