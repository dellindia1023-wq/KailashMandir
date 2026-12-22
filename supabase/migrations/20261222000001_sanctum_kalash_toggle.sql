-- Migration: Dynamic DB-wired toggle for Abhishek Kalash overlay in Virtual Sanctum
ALTER TABLE public.temple_sanctum_settings
  ADD COLUMN IF NOT EXISTS show_abhishek_kalash BOOLEAN NOT NULL DEFAULT true;
