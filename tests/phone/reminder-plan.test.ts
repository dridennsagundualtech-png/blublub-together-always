// Which reminders the phone plans. Run with: bun test
import { describe, expect, test } from "bun:test";
import { NOTIFY_DEFAULTS, type NotifySettings } from "../../src/lib/notify-settings";
import {
  PLAN_DAYS,
  buildReminderPlan,
  localISO,
  nextYearly,
  type PlanInput,
} from "../../src/lib/reminder-plan";

// Thursday 26 Nov 2026, 10:00 on the phone's clock.
const NOW = new Date(2026, 10, 26, 10, 0);
const input = (
  patch: Partial<PlanInput> = {},
  settings: Partial<NotifySettings> = {},
): PlanInput => ({
  now: NOW,
  settings: { ...NOTIFY_DEFAULTS, ...settings },
  me: { name: "Den", birthday: null },
  partner: { name: "Angel", birthday: null },
  anniversary: null,
  question: { iAnswered: false, partnerAnswered: false },
  commitments: [],
  events: [],
  bills: [],
  ...patch,
});
const keys = (p: ReturnType<typeof buildReminderPlan>) => p.map((n) => n.key);
const hhmm = (d: Date) =>
  `${localISO(d)} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

describe("today's question", () => {
  test("every evening for a week, at the chosen time", () => {
    const plan = buildReminderPlan(input());
    expect(plan).toHaveLength(PLAN_DAYS);
    expect(plan.map((n) => hhmm(n.at))[0]).toBe("2026-11-26 20:00");
    expect(plan.map((n) => hhmm(n.at))[6]).toBe("2026-12-02 20:00");
    expect(plan.every((n) => n.kind === "question" && n.route === "/questions")).toBe(true);
    const at21 = buildReminderPlan(input({}, { questionTime: "21:30" }));
    expect(hhmm(at21[0]!.at)).toBe("2026-11-26 21:30");
  });

  test("skips today once you've answered; nudges when your partner already has", () => {
    const answered = buildReminderPlan(
      input({ question: { iAnswered: true, partnerAnswered: true } }),
    );
    expect(keys(answered)).not.toContain("question:2026-11-26");
    expect(answered).toHaveLength(PLAN_DAYS - 1);
    const theirTurn = buildReminderPlan(
      input({ question: { iAnswered: false, partnerAnswered: true } }),
    );
    expect(theirTurn[0]!.body).toBe("Angel already answered — your turn!");
    expect(theirTurn[1]!.body).not.toContain("Angel");
  });

  test("today's reminder is left out once its time has passed", () => {
    const late = buildReminderPlan(input({ now: new Date(2026, 10, 26, 20, 30) }));
    expect(keys(late)[0]).toBe("question:2026-11-27");
  });
});

describe("commitments, plans and bills", () => {
  test("commitments ring at their reminder time on the days they're due", () => {
    const plan = buildReminderPlan(
      input({
        question: null,
        commitments: [
          {
            id: "c1",
            title: "Walk",
            reminderTime: "07:30:00",
            dueDays: ["2026-11-26", "2026-11-27", "2026-11-28"],
          },
        ],
      }),
    );
    // 07:30 today has already passed (it's 10:00), so two remain.
    expect(plan.map((n) => hhmm(n.at))).toEqual(["2026-11-27 07:30", "2026-11-28 07:30"]);
    expect(plan[0]!.body).toBe("Time for “Walk”.");
  });

  test("timed plans an hour before, all-day plans at 9 that morning, far-off plans not yet", () => {
    const plan = buildReminderPlan(
      input({
        question: null,
        events: [
          { id: "e1", title: "Dinner", date: "2026-11-27", time: "19:30:00" },
          { id: "e2", title: "Beach day", date: "2026-11-29", time: null },
          { id: "e3", title: "Too far", date: "2027-02-01", time: null },
          { id: "e4", title: "Earlier today", date: "2026-11-26", time: "09:00" },
        ],
      }),
    );
    expect(plan.map((n) => `${hhmm(n.at)} ${n.title}`)).toEqual([
      "2026-11-27 18:30 Dinner in an hour 📅",
      "2026-11-29 09:00 Today: Beach day 📅",
    ]);
    expect(plan[0]!.body).toBe("At 7:30 pm · on your shared calendar.");
  });

  test("bills ring the morning they're due, unless already paid", () => {
    const plan = buildReminderPlan(
      input({
        question: null,
        bills: [
          {
            id: "b1",
            title: "Rent",
            amount: 1200,
            nextDue: "2026-12-01",
            dueDay: 1,
            lastPaidOn: null,
          },
          {
            id: "b2",
            title: "Paid",
            amount: 10,
            nextDue: "2026-12-03",
            dueDay: 3,
            lastPaidOn: "2026-12-03",
          },
          { id: "b3", title: "Phone", amount: 30, nextDue: null, dueDay: 28, lastPaidOn: null },
        ],
      }),
    );
    expect(plan.map((n) => `${hhmm(n.at)} ${n.title}`)).toEqual([
      "2026-11-28 09:00 Phone is due today 💸",
      "2026-12-01 09:00 Rent is due today 💸",
    ]);
    expect(plan[1]!.body).toContain("1,200");
  });
});

describe("special days", () => {
  test("anniversary countdown inside the next month, with the day itself", () => {
    const plan = buildReminderPlan(input({ question: null, anniversary: "2020-12-03" }));
    expect(plan.map((n) => `${hhmm(n.at)} ${n.title}`)).toEqual([
      "2026-11-30 09:00 Anniversary coming up 🩷",
      "2026-12-02 09:00 Anniversary coming up 🩷",
      "2026-12-03 09:00 Happy 6th anniversary! 🩷",
    ]);
    // (7 days before was today at 9:00, already past.)
    // 6 years from 3 Dec 2020, with one leap day (2024): 6 × 365 + 1.
    expect(plan[2]!.body).toBe(`${(2191).toLocaleString()} days together today.`);
    expect(plan[0]!.body).toBe("Only 3 days to go — plan something sweet.");
  });

  test("partner's birthday: the day before and the day; yours: the day", () => {
    const plan = buildReminderPlan(
      input({
        question: null,
        me: { name: "Den", birthday: "1995-12-10" },
        partner: { name: "Angel", birthday: "1996-11-30" },
      }),
    );
    expect(plan.map((n) => `${hhmm(n.at)} ${n.title}`)).toEqual([
      "2026-11-29 09:00 Angel's birthday is tomorrow 🎂",
      "2026-11-30 08:00 It's Angel's birthday! 🎂",
      "2026-12-10 08:00 Happy birthday, Den! 🎂",
    ]);
    expect(plan[1]!.route).toBe("/chat");
  });

  test("a yearly date that already passed this year comes round next year", () => {
    expect(nextYearly("2001-01-15", "2026-11-26")).toEqual({ date: "2027-01-15", years: 26 });
    expect(nextYearly("2001-11-26", "2026-11-26")).toEqual({ date: "2026-11-26", years: 25 });
  });
});

describe("the whole plan", () => {
  const busy = input({
    anniversary: "2020-12-03",
    partner: { name: "Angel", birthday: "1996-11-30" },
    commitments: [{ id: "c1", title: "Walk", reminderTime: "07:30", dueDays: ["2026-11-27"] }],
    events: [{ id: "e1", title: "Dinner", date: "2026-11-27", time: "19:30" }],
    bills: [
      { id: "b1", title: "Rent", amount: 1200, nextDue: "2026-12-01", dueDay: 1, lastPaidOn: null },
    ],
  });

  test("is in time order, in the future, with unique names", () => {
    const plan = buildReminderPlan(busy);
    const times = plan.map((n) => n.at.getTime());
    expect([...times].sort((a, b) => a - b)).toEqual(times);
    expect(times.every((t) => t > NOW.getTime())).toBe(true);
    expect(new Set(keys(plan)).size).toBe(plan.length);
    expect(plan.length).toBe(7 + 1 + 1 + 1 + 3 + 2);
  });

  test("each switch turns its kind off", () => {
    const none = buildReminderPlan({
      ...busy,
      settings: {
        ...NOTIFY_DEFAULTS,
        question: false,
        commitments: false,
        plans: false,
        bills: false,
        specialDays: false,
      },
    });
    expect(none).toEqual([]);
  });
});
