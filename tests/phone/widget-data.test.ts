import { describe, expect, test } from "bun:test";
import { buildWidgetData, QUESTION_DAYS, type WidgetInput } from "../../src/lib/widget-data";

const NOW = new Date(2026, 10, 26, 10, 0); // 26 Nov 2026, 10:00 phone time

function input(over: Partial<WidgetInput> = {}): WidgetInput {
  return {
    now: NOW,
    signedIn: true,
    me: { name: "Ken", birthday: "1998-03-14" },
    partner: { name: "Angel", birthday: "1999-12-02" },
    anniversary: "2020-11-27",
    questionDay: "2026-11-26",
    questionFor: (day) => `Question for ${day}`,
    answered: { me: false, partner: true },
    events: [],
    ...over,
  };
}

describe("home-screen widget data", () => {
  test("signed out: only says so", () => {
    const data = buildWidgetData(input({ signedIn: false }));
    expect(data.signedIn).toBe(false);
    expect(data.questions).toEqual([]);
    expect(data.specials).toEqual([]);
  });

  test("names, pairing and the day you got together", () => {
    const data = buildWidgetData(input());
    expect(data).toMatchObject({
      v: 1,
      me: "Ken",
      partner: "Angel",
      paired: true,
      together: "2020-11-27",
    });
    expect(data.updated).toBe(NOW.getTime());
    expect(buildWidgetData(input({ partner: null })).paired).toBe(false);
  });

  test("two weeks of questions, by question day", () => {
    const data = buildWidgetData(input());
    expect(data.questions).toHaveLength(QUESTION_DAYS);
    expect(data.questions[0]).toEqual({ day: "2026-11-26", text: "Question for 2026-11-26" });
    expect(data.questions[13]!.day).toBe("2026-12-09");
    expect(data.answered).toEqual({ day: "2026-11-26", me: false, partner: true });
  });

  test("days without a question are left out", () => {
    const data = buildWidgetData(
      input({ questionFor: (d) => (d.endsWith("26") ? "Only today" : null) }),
    );
    expect(data.questions).toEqual([{ day: "2026-11-26", text: "Only today" }]);
  });

  test("special days: anniversary and birthdays twice (this and next time), soonest first", () => {
    const data = buildWidgetData(input());
    expect(data.specials.map((s) => [s.date, s.title, s.kind])).toEqual([
      ["2026-11-27", "Our 6th anniversary", "anniversary"],
      ["2026-12-02", "Angel's birthday", "birthday"],
      ["2027-03-14", "Your birthday", "birthday"],
      ["2027-11-27", "Our 7th anniversary", "anniversary"],
      ["2027-12-02", "Angel's birthday", "birthday"],
      ["2028-03-14", "Your birthday", "birthday"],
    ]);
  });

  test("a special day that is today still shows today", () => {
    const data = buildWidgetData(input({ anniversary: "2020-11-26" }));
    expect(data.specials[0]).toMatchObject({ date: "2026-11-26", title: "Our 6th anniversary" });
  });

  test("calendar plans from today to 60 days ahead, with their times", () => {
    const data = buildWidgetData(
      input({
        anniversary: null,
        me: { name: "Ken", birthday: null },
        partner: { name: "Angel", birthday: null },
        events: [
          { title: "Yesterday", date: "2026-11-25", time: null },
          { title: "Dinner", date: "2026-11-28", time: "19:30:00" },
          { title: "Brunch", date: "2026-11-28", time: "10:00:00" },
          { title: "Trip", date: "2027-01-24", time: null },
          { title: "Too far", date: "2027-01-26", time: null },
        ],
      }),
    );
    expect(data.specials).toEqual([
      { date: "2026-11-28", time: "10:00", title: "Brunch", kind: "plan" },
      { date: "2026-11-28", time: "19:30", title: "Dinner", kind: "plan" },
      { date: "2027-01-24", time: null, title: "Trip", kind: "plan" },
    ]);
  });

  test("not paired: no partner birthday", () => {
    const data = buildWidgetData(input({ partner: null }));
    expect(data.specials.some((s) => s.title.includes("Angel"))).toBe(false);
  });

  test("the partner's feeling is handed over (not when signed out)", () => {
    const feeling = { label: "Worried", note: "Needs: a hug", at: 1, art: "iVBOR" };
    expect(buildWidgetData(input({ feeling })).feeling).toEqual(feeling);
    expect(buildWidgetData(input({ signedIn: false, feeling })).feeling).toBeNull();
    expect(buildWidgetData(input()).feeling).toBeNull();
  });
});
