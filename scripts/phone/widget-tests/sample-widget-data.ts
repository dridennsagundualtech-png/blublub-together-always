// The widget data the app hands to Android, for WidgetFlowTest (printed as JSON).
import { buildWidgetData } from "../../../src/lib/widget-data";
const now = new Date();
const iso = (d: Date) => d.toISOString().slice(0, 10);
const data = buildWidgetData({
  now,
  signedIn: true,
  me: { name: "Ken", birthday: "1998-03-14" },
  partner: { name: "Angel", birthday: "1999-12-02" },
  anniversary: "2020-11-27",
  questionDay: iso(now),
  questionFor: (day) => `Question for ${day}`,
  answered: { me: false, partner: true },
  events: [{ title: "Dinner", date: iso(new Date(now.getTime() + 3 * 864e5)), time: "19:30:00" }],
  theme: {
    skin: "cyberpunk",
    background: "#FF070B1D",
    card: "#FF0D1330",
    ink: "#FFEAF6FF",
    muted: "#FFA9B8E6",
    primary: "#FF6EE8FF",
    onPrimary: "#FF06102A",
    soft: "#FF241D55",
    accent: "#FFC59CFF",
    sky: "#FF6EE8FF",
    border: "#4D6DE8FF",
    radius: 20,
    shadows: true,
    shadowStrength: 0.32,
    paper: "#FFF8EFDF",
    scrapInk: "#FF3B2A1A",
    brass: "#FFB08D57",
    brassDark: "#FF7A5A2B",
    brassLight: "#FFE9D29A",
    leaf: "#FF6F9A6A",
    neonBlue: "#FF6EE8FF",
    neonPurple: "#FFC59CFF",
  },
});
console.log(JSON.stringify(data));
