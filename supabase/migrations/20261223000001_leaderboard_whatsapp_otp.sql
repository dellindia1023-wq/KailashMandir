-- Migration: Regional & Global Sadhana Leaderboard + WhatsApp OTP Authentication

-- 1. Top Sadhaks / Chanters Leaderboard
CREATE TABLE IF NOT EXISTS public.sadhana_leaderboard (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  guest_id TEXT NOT NULL UNIQUE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT 'Agra',
  state TEXT NOT NULL DEFAULT 'Uttar Pradesh',
  country TEXT NOT NULL DEFAULT 'India',
  malas_completed INTEGER NOT NULL DEFAULT 0,
  total_chants INTEGER NOT NULL DEFAULT 0,
  streak_days INTEGER NOT NULL DEFAULT 0,
  last_chant_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sadhana_leaderboard_chants
  ON public.sadhana_leaderboard (total_chants DESC, malas_completed DESC);
CREATE INDEX IF NOT EXISTS idx_sadhana_leaderboard_geo
  ON public.sadhana_leaderboard (city, state, country);

ALTER TABLE public.sadhana_leaderboard ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view sadhana leaderboard" ON public.sadhana_leaderboard;
CREATE POLICY "Public can view sadhana leaderboard"
  ON public.sadhana_leaderboard
  FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Public can join or update sadhana leaderboard" ON public.sadhana_leaderboard;
CREATE POLICY "Public can join or update sadhana leaderboard"
  ON public.sadhana_leaderboard
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "Public can update own guest sadhana row" ON public.sadhana_leaderboard;
CREATE POLICY "Public can update own guest sadhana row"
  ON public.sadhana_leaderboard
  FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

-- Seed Initial Temple Sadhana Mandal Devotees across Agra, UP, India & Global
INSERT INTO public.sadhana_leaderboard (guest_id, name, city, state, country, malas_completed, total_chants, streak_days)
SELECT * FROM (
  VALUES
    ('seed-agra-1', 'Pt. Raghavendra Sharma', 'Agra', 'Uttar Pradesh', 'India', 21, 2268, 28),
    ('seed-agra-2', 'Meera Upadhyay', 'Agra', 'Uttar Pradesh', 'India', 14, 1512, 16),
    ('seed-agra-3', 'Satyendra Chauhan', 'Agra', 'Uttar Pradesh', 'India', 9, 972, 11),
    ('seed-up-1', 'Ananya Tiwari', 'Varanasi', 'Uttar Pradesh', 'India', 18, 1944, 22),
    ('seed-up-2', 'Gaurav Dixit', 'Mathura', 'Uttar Pradesh', 'India', 12, 1296, 14),
    ('seed-in-1', 'Siddharth Kulkarni', 'Pune', 'Maharashtra', 'India', 25, 2700, 31),
    ('seed-in-2', 'Kavita Joshi', 'Haridwar', 'Uttarakhand', 'India', 16, 1728, 19),
    ('seed-gl-1', 'Rohan Malhotra', 'London', 'England', 'United Kingdom', 11, 1188, 13),
    ('seed-gl-2', 'Priya Patel', 'Edison', 'New Jersey', 'United States', 15, 1620, 17)
) AS s(guest_id, name, city, state, country, malas_completed, total_chants, streak_days)
WHERE NOT EXISTS (SELECT 1 FROM public.sadhana_leaderboard);

-- 2. WhatsApp OTP Verification Store
CREATE TABLE IF NOT EXISTS public.whatsapp_otp_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone_e164 TEXT NOT NULL,
  otp_hash TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  verified_at TIMESTAMPTZ,
  attempts INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_whatsapp_otp_phone ON public.whatsapp_otp_codes (phone_e164, created_at DESC);

ALTER TABLE public.whatsapp_otp_codes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role manages whatsapp otps" ON public.whatsapp_otp_codes;
CREATE POLICY "Service role manages whatsapp otps"
  ON public.whatsapp_otp_codes
  FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');
