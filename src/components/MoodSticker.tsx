/** A diary mood as its cat sticker (lib/moods.ts). */
import { moodOf, moodPicture } from "@/lib/moods";
import { cn } from "@/lib/utils";

export function MoodSticker({
  value,
  className = "size-8",
}: {
  value: string | null | undefined;
  className?: string;
}) {
  const mood = moodOf(value);
  if (!mood) return null;
  return (
    <img
      src={moodPicture(mood)}
      alt={mood.label}
      title={mood.label}
      className={cn("inline-block object-contain", className)}
      style={{ imageRendering: "pixelated" }}
    />
  );
}
