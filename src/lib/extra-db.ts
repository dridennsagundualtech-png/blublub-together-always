/**
 * Tables added after Lovable last generated the database types (src/integrations/supabase/
 * types.ts, which must not be edited by hand): "Open when…" letters and the weekly check-in
 * (supabase/migrations/20270101120000_letters_and_checkins.sql). Their rows are typed here, and
 * `extra` is the same Supabase client without the generated table list, used only for them.
 * When Lovable regenerates the types, these can move to the typed client.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const extra = supabase as unknown as SupabaseClient<any, "public", any>;

export type LetterRow = {
  id: string;
  couple_id: string;
  created_by: string;
  recipient_id: string;
  title: string;
  unlock_kind: "date" | "moment";
  unlock_on: string | null;
  opened_at: string | null;
  created_at: string;
  updated_at: string;
};

export type LetterBodyRow = { letter_id: string; couple_id: string; body: string };

export type CheckinRow = {
  id: string;
  couple_id: string;
  created_by: string;
  week_start: string;
  closeness: number;
  went_well: string;
  need: string;
  created_at: string;
  updated_at: string;
};
