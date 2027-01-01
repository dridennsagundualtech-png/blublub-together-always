/**
 * Diary moods. Entries store the mood as the character they always have (so older entries keep
 * working), but the app shows a cat sticker and a word instead of an emoji (the owner doesn't
 * want emojis in the app).
 */
import { FEELING_BY_KEY } from "@/lib/feelings";

export type Mood = { value: string; label: string; feeling: string };

export const MOODS: Mood[] = [
  { value: "🩷", label: "Loved", feeling: "in-love" },
  { value: "😊", label: "Happy", feeling: "happy" },
  { value: "🥹", label: "Touched", feeling: "grateful" },
  { value: "😴", label: "Sleepy", feeling: "sleepy" },
  { value: "🔥", label: "Fired up", feeling: "excited" },
  { value: "😤", label: "Grumpy", feeling: "grumpy" },
  { value: "🌧️", label: "Gloomy", feeling: "sad" },
  { value: "✨", label: "Sparkly", feeling: "celebrating" },
];

const BY_VALUE = new Map(MOODS.map((m) => [m.value, m]));

export const moodOf = (value: string | null | undefined) =>
  value ? (BY_VALUE.get(value) ?? null) : null;

/** The mood as a word (for Look Back and the memory book); unknown moods give "". */
export const moodLabel = (value: string | null | undefined) => moodOf(value)?.label ?? "";

export const moodPicture = (m: Mood) => FEELING_BY_KEY.get(m.feeling)?.url ?? "";
