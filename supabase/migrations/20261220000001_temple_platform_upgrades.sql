-- Phase 2 Upgrades: Sanctum Virtual Seva, Festival QR Darshan Passes, and Extended Sankalp Fields

-- 1. Extend profiles with optional Nakshatra, Family Members, and Default Sankalp Wish
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS nakshatra TEXT,
  ADD COLUMN IF NOT EXISTS family_members TEXT,
  ADD COLUMN IF NOT EXISTS sankalp_wish TEXT;

-- 2. Extend puja_bookings with Sankalp ritual metadata (Nakshatra, Rashi, Family Members, Sankalp Wish)
ALTER TABLE public.puja_bookings
  ADD COLUMN IF NOT EXISTS nakshatra TEXT,
  ADD COLUMN IF NOT EXISTS rashi TEXT,
  ADD COLUMN IF NOT EXISTS family_members TEXT,
  ADD COLUMN IF NOT EXISTS sankalp_wish TEXT;

-- 3. Virtual Garbhagriha Seva Offerings (Jal Abhishek, Belpatra, Deepdan, Ghanti)
CREATE TABLE IF NOT EXISTS public.virtual_seva_offerings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  devotee_name TEXT NOT NULL DEFAULT 'Shiva Bhakt',
  devotee_city TEXT DEFAULT 'Agra',
  seva_type TEXT NOT NULL CHECK (seva_type IN ('jal_abhishek', 'belpatra', 'deepdan', 'ghanti')),
  sankalp_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_virtual_seva_created_at
  ON public.virtual_seva_offerings (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_virtual_seva_user_id
  ON public.virtual_seva_offerings (user_id, created_at DESC);

ALTER TABLE public.virtual_seva_offerings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view recent virtual seva offerings" ON public.virtual_seva_offerings;
CREATE POLICY "Public can view recent virtual seva offerings"
  ON public.virtual_seva_offerings
  FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Anyone can record a virtual seva offering" ON public.virtual_seva_offerings;
CREATE POLICY "Anyone can record a virtual seva offering"
  ON public.virtual_seva_offerings
  FOR INSERT
  WITH CHECK (
    user_id IS NULL OR auth.uid() = user_id
  );

-- 4. Festival QR Darshan Passes (peak crowd free entry time-slot passes)
CREATE TABLE IF NOT EXISTS public.festival_darshan_passes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pass_code TEXT NOT NULL UNIQUE,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  devotee_name TEXT NOT NULL,
  phone TEXT,
  festival_name TEXT NOT NULL,
  visit_date DATE NOT NULL,
  time_slot TEXT NOT NULL,
  devotee_count INTEGER NOT NULL DEFAULT 1 CHECK (devotee_count >= 1 AND devotee_count <= 10),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'checked_in', 'cancelled')),
  checked_in_at TIMESTAMPTZ,
  verified_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_festival_passes_user_date
  ON public.festival_darshan_passes (user_id, visit_date DESC);

CREATE INDEX IF NOT EXISTS idx_festival_passes_code
  ON public.festival_darshan_passes (pass_code);

ALTER TABLE public.festival_darshan_passes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own darshan passes" ON public.festival_darshan_passes;
CREATE POLICY "Users can view own darshan passes"
  ON public.festival_darshan_passes
  FOR SELECT
  USING (
    auth.uid() = user_id
    OR public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'super_admin'::public.app_role)
  );

DROP POLICY IF EXISTS "Authenticated users can create own darshan passes" ON public.festival_darshan_passes;
CREATE POLICY "Authenticated users can create own darshan passes"
  ON public.festival_darshan_passes
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins and owners can update darshan passes" ON public.festival_darshan_passes;
CREATE POLICY "Admins and owners can update darshan passes"
  ON public.festival_darshan_passes
  FOR UPDATE
  USING (
    auth.uid() = user_id
    OR public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'super_admin'::public.app_role)
  );
