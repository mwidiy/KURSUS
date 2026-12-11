-- LernRaum A1 (Bab 1: Guten Tag!) Schema
-- Uses lr_ prefix to coexist safely with existing tables in the shared Supabase project.

CREATE TABLE IF NOT EXISTS public.lr_profiles (
  id uuid PRIMARY KEY,
  display_name text NOT NULL DEFAULT 'Basong',
  theme text NOT NULL DEFAULT 'light',
  dev_bypass_cooling boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.lr_chapter_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL REFERENCES public.lr_profiles(id) ON DELETE CASCADE,
  chapter_number int NOT NULL DEFAULT 1,
  stage1_status text NOT NULL DEFAULT 'active',
  stage2_status text NOT NULL DEFAULT 'locked',
  stage3_status text NOT NULL DEFAULT 'locked',
  stage4_status text NOT NULL DEFAULT 'locked',
  stage3_completed_at timestamptz,
  stage4_unlock_at timestamptz,
  chapter_completed boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(profile_id, chapter_number)
);

CREATE TABLE IF NOT EXISTS public.lr_stage1_blocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL REFERENCES public.lr_profiles(id) ON DELETE CASCADE,
  chapter_number int NOT NULL DEFAULT 1,
  block_code text NOT NULL,
  current_streak int NOT NULL DEFAULT 0,
  total_answered int NOT NULL DEFAULT 0,
  correct_count int NOT NULL DEFAULT 0,
  types_completed jsonb NOT NULL DEFAULT '[]'::jsonb,
  completed boolean NOT NULL DEFAULT false,
  completed_at timestamptz,
  UNIQUE(profile_id, chapter_number, block_code)
);

CREATE TABLE IF NOT EXISTS public.lr_stage2_buckets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL REFERENCES public.lr_profiles(id) ON DELETE CASCADE,
  chapter_number int NOT NULL DEFAULT 1,
  frame_id text NOT NULL,
  mastery_score int NOT NULL DEFAULT 0,
  current_tier int NOT NULL DEFAULT 1,
  attempts int NOT NULL DEFAULT 0,
  wrong_count int NOT NULL DEFAULT 0,
  requeue_after_turn int NOT NULL DEFAULT 0,
  last_practiced_at timestamptz,
  UNIQUE(profile_id, chapter_number, frame_id)
);

CREATE TABLE IF NOT EXISTS public.lr_stage2_meta (
  profile_id uuid PRIMARY KEY REFERENCES public.lr_profiles(id) ON DELETE CASCADE,
  chapter_number int NOT NULL DEFAULT 1,
  total_interactions int NOT NULL DEFAULT 0,
  active_tier int NOT NULL DEFAULT 1,
  current_streak int NOT NULL DEFAULT 0,
  tier1_completed boolean NOT NULL DEFAULT false,
  tier2_completed boolean NOT NULL DEFAULT false,
  tier3_completed boolean NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS public.lr_stage3_reps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL REFERENCES public.lr_profiles(id) ON DELETE CASCADE,
  chapter_number int NOT NULL DEFAULT 1,
  item_id text NOT NULL,
  mode text NOT NULL,
  passed boolean NOT NULL DEFAULT false,
  best_score int NOT NULL DEFAULT 0,
  best_response_ms int,
  attempts int NOT NULL DEFAULT 0,
  last_transcript text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(profile_id, chapter_number, item_id, mode)
);

CREATE TABLE IF NOT EXISTS public.lr_stage4_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL REFERENCES public.lr_profiles(id) ON DELETE CASCADE,
  chapter_number int NOT NULL DEFAULT 1,
  scenario text NOT NULL,
  status text NOT NULL DEFAULT 'in_progress',
  turn_count int NOT NULL DEFAULT 0,
  messages jsonb NOT NULL DEFAULT '[]'::jsonb,
  mission_checklist jsonb NOT NULL DEFAULT '{}'::jsonb,
  curveball_triggered boolean NOT NULL DEFAULT false,
  curveball_passed boolean NOT NULL DEFAULT false,
  grammar_accuracy int,
  evaluation jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(profile_id, chapter_number, scenario)
);

CREATE TABLE IF NOT EXISTS public.lr_error_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL REFERENCES public.lr_profiles(id) ON DELETE CASCADE,
  chapter_number int NOT NULL DEFAULT 1,
  stage int NOT NULL,
  pattern_ref text NOT NULL,
  prompt_text text NOT NULL,
  user_answer text NOT NULL,
  expected_answer text,
  ai_feedback text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Seed default single-user profile
INSERT INTO public.lr_profiles (id, display_name, theme, dev_bypass_cooling)
VALUES ('00000000-0000-4000-8000-000000000001', 'Basong', 'light', false)
ON CONFLICT (id) DO NOTHING;
