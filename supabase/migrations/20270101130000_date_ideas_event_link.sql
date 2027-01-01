-- Date night planner (added 2027-01-01): a date idea remembers the calendar plan it became.
-- The plan (public.events) carries the day, time and phone reminder; if the plan is deleted,
-- the idea goes back to the wishlist. Safe to run again.
ALTER TABLE public.date_ideas
  ADD COLUMN IF NOT EXISTS event_id uuid REFERENCES public.events(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS date_ideas_event_idx ON public.date_ideas (event_id);
