-- Add dynamic 14-step Vedic ritual mantras, custom titles, and per-step timer overrides to temple_sanctum_settings
ALTER TABLE IF EXISTS public.temple_sanctum_settings
  ADD COLUMN IF NOT EXISTS show_abhishek_kalash BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS step_audio_urls JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS default_step_duration_seconds INTEGER NOT NULL DEFAULT 15,
  ADD COLUMN IF NOT EXISTS step_overrides JSONB NOT NULL DEFAULT '{}'::jsonb;
