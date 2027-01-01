import { createFileRoute } from "@tanstack/react-router";
import { AppLayout } from "@/components/AppLayout";
import { DateNightPlanner } from "@/components/DateNightPlanner";

export const Route = createFileRoute("/_authenticated/dates")({
  head: () => ({
    meta: [
      { title: "Date nights — BLUBLUB" },
      { name: "description", content: "Plan date nights from your ideas, with a reminder." },
    ],
  }),
  component: DatesPage,
});

function DatesPage() {
  return (
    <AppLayout title="Date nights" subtitle="Ideas, plans and how they went">
      <DateNightPlanner />
    </AppLayout>
  );
}
