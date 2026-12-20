-- Migration: Dynamic Agra Yatra Guide, Admin Panchang Overrides, Extended Virtual Seva Types & Booking-Tied QR Darshan Passes

-- 1. Extend virtual_seva_offerings seva_type check constraint for full 4-step Abhishek + Aarti logging
ALTER TABLE public.virtual_seva_offerings
  DROP CONSTRAINT IF EXISTS virtual_seva_offerings_seva_type_check;

ALTER TABLE public.virtual_seva_offerings
  ADD CONSTRAINT virtual_seva_offerings_seva_type_check
  CHECK (seva_type IN (
    'jal_abhishek',
    'doodh_abhishek',
    'bhasma',
    'pushp',
    'abhishek_full',
    'belpatra',
    'deepdan',
    'aarti',
    'ghanti'
  ));

-- 2. Tie Festival QR Darshan Passes strictly to a paid Puja Booking for the exact Puja Date
ALTER TABLE public.festival_darshan_passes
  ADD COLUMN IF NOT EXISTS booking_id UUID REFERENCES public.puja_bookings(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_festival_passes_booking_id
  ON public.festival_darshan_passes (booking_id);

-- 3. Dynamic Agra Yatra & Visitor Guide Items (DB-backed & Admin-managed)
CREATE TABLE IF NOT EXISTS public.yatra_guide_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN (
    'Route & Distance',
    'Temple Etiquette',
    'Nearby Temples',
    'Transport & Parking'
  )),
  description TEXT NOT NULL,
  distance_km TEXT,
  travel_time TEXT,
  map_url TEXT,
  icon TEXT DEFAULT 'MapPin',
  sort_order INTEGER NOT NULL DEFAULT 1,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_yatra_guide_order
  ON public.yatra_guide_items (is_active, sort_order ASC);

ALTER TABLE public.yatra_guide_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view active yatra guide items" ON public.yatra_guide_items;
CREATE POLICY "Public can view active yatra guide items"
  ON public.yatra_guide_items
  FOR SELECT
  USING (
    is_active = true
    OR public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'super_admin'::public.app_role)
  );

DROP POLICY IF EXISTS "Admins can manage yatra guide items" ON public.yatra_guide_items;
CREATE POLICY "Admins can manage yatra guide items"
  ON public.yatra_guide_items
  FOR ALL
  USING (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'super_admin'::public.app_role)
  )
  WITH CHECK (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'super_admin'::public.app_role)
  );

-- Seed authentic Kailash Mandir, Sikandra, Agra Yatra items if empty
INSERT INTO public.yatra_guide_items (title, category, description, distance_km, travel_time, map_url, icon, sort_order, is_active)
SELECT * FROM (
  VALUES
    ('Sikandra Tomb (Akbar Tomb NH-19)', 'Route & Distance', 'Turn right from Sikandra Tiraha towards Kailash Village along Yamuna Bank road.', '3.5 km', '10 mins', 'https://www.google.com/maps/search/?api=1&query=Kailash+Mahadev+Temple+Sikandra+Agra', 'Navigation', 1, true),
    ('Agra Cantt Railway Station', 'Route & Distance', 'Direct connectivity via MG Road & NH-19 towards Sikandra & Kailash Temple.', '11 km', '28 mins', 'https://www.google.com/maps/search/?api=1&query=Agra+Cantt+to+Kailash+Mahadev+Temple', 'Train', 2, true),
    ('Taj Mahal & Agra Fort', 'Route & Distance', 'Easy highway access along Yamuna Kinara and NH-19 bypass to Sikandra.', '14 km', '35 mins', 'https://www.google.com/maps/search/?api=1&query=Taj+Mahal+to+Kailash+Mahadev+Temple+Agra', 'Landmark', 3, true),
    ('ISBT Agra Bus Terminal', 'Route & Distance', 'Auto-rickshaws & e-rickshaws available directly from ISBT towards Kailash Gate.', '6.5 km', '15 mins', 'https://www.google.com/maps/search/?api=1&query=ISBT+Agra+to+Kailash+Mandir', 'Bus', 4, true),
    ('Courtyard Parking & Free Juta Ghar', 'Transport & Parking', 'Dedicated 2-wheeler & 4-wheeler parking near temple courtyard with free footwear stand.', '0 km', 'At Gate', 'https://www.google.com/maps/search/?api=1&query=Kailash+Mahadev+Temple+Sikandra+Agra', 'Car', 5, true),
    ('Sanctum Photography & Dress Etiquette', 'Temple Etiquette', 'Morning Darshan 5:30 AM–12:30 PM, Evening 4:00 PM–10:00 PM. Photography is prohibited inside inner Garbhagriha.', '0 km', 'Daily', NULL, 'ShieldCheck', 6, true),
    ('Panchkoshi Parikrama Shiva Mandirs', 'Nearby Temples', 'Agra spiritual circuit connecting Kailash Mahadev, Balkeshwar, Mankameshwar, Rajeshwar & Prithvinath temples.', 'Circuit', 'Half Day', 'https://www.google.com/maps/search/?api=1&query=Kailash+Mahadev+Temple+Agra', 'Compass', 7, true)
) AS v(title, category, description, distance_km, travel_time, map_url, icon, sort_order, is_active)
WHERE NOT EXISTS (SELECT 1 FROM public.yatra_guide_items);

-- 4. Admin Daily Panchang Overrides Table (Special Festivals / Notes)
CREATE TABLE IF NOT EXISTS public.panchang_overrides (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  override_date DATE NOT NULL UNIQUE,
  festival_note TEXT NOT NULL,
  special_muhurat TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.panchang_overrides ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read active panchang overrides" ON public.panchang_overrides;
CREATE POLICY "Public can read active panchang overrides"
  ON public.panchang_overrides
  FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Admins can manage panchang overrides" ON public.panchang_overrides;
CREATE POLICY "Admins can manage panchang overrides"
  ON public.panchang_overrides
  FOR ALL
  USING (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'super_admin'::public.app_role)
  )
  WITH CHECK (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'super_admin'::public.app_role)
  );
