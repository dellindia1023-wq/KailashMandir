-- ============================================================
-- Migration: Dynamic Temple Services (Prasad Delivery, Temple Tours, Volunteer Seva)
-- ============================================================

CREATE TABLE IF NOT EXISTS public.temple_service_offerings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_type TEXT NOT NULL CHECK (service_type IN ('prasad_delivery', 'temple_tour', 'volunteer')),
  title TEXT NOT NULL,
  description TEXT,
  price NUMERIC(10, 2) NOT NULL DEFAULT 0,
  duration_or_schedule TEXT,
  badge TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 100,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_temple_service_offerings_type ON public.temple_service_offerings(service_type, is_active);

ALTER TABLE public.temple_service_offerings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "service_offerings_public_read" ON public.temple_service_offerings;
CREATE POLICY "service_offerings_public_read"
  ON public.temple_service_offerings
  FOR SELECT
  USING (is_active = true);

DROP POLICY IF EXISTS "service_offerings_admin_manage" ON public.temple_service_offerings;
CREATE POLICY "service_offerings_admin_manage"
  ON public.temple_service_offerings
  FOR ALL
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

CREATE TABLE IF NOT EXISTS public.temple_service_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_type TEXT NOT NULL CHECK (service_type IN ('prasad_delivery', 'temple_tour', 'volunteer')),
  offering_id UUID REFERENCES public.temple_service_offerings(id) ON DELETE SET NULL,
  offering_title TEXT,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  preferred_date DATE,
  preferred_time TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'approved', 'completed', 'cancelled')),
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  admin_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_temple_service_requests_type_status ON public.temple_service_requests(service_type, status, created_at DESC);

ALTER TABLE public.temple_service_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "service_requests_public_insert" ON public.temple_service_requests;
CREATE POLICY "service_requests_public_insert"
  ON public.temple_service_requests
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "service_requests_own_read" ON public.temple_service_requests;
CREATE POLICY "service_requests_own_read"
  ON public.temple_service_requests
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "service_requests_admin_manage" ON public.temple_service_requests;
CREATE POLICY "service_requests_admin_manage"
  ON public.temple_service_requests
  FOR ALL
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

INSERT INTO public.temple_service_offerings (service_type, title, description, price, duration_or_schedule, badge, sort_order)
SELECT v.service_type, v.title, v.description, v.price, v.duration_or_schedule, v.badge, v.sort_order
FROM (VALUES
  ('prasad_delivery', 'Panchamrit & Rudraksha Mahaprasad Box', 'Consecrated Kailash Mahadev temple prasad with Bilva leaves, Panchamrit dry mix, Bhasma tilak, and sacred thread.', 251, 'Dispatched within 24–48 hrs across India', 'Most Requested', 1),
  ('prasad_delivery', 'Shravan Special Bhasma & Bhog Prasad', 'Sanctum-blessed Shiva Bhog, dry fruits, vibhuti, and rudraksha bead blessed during daily Shringar Aarti.', 501, 'Express Speed Post / Courier', 'Festival Special', 2),
  ('temple_tour', 'Twin Shivling Heritage & Architecture Walk', 'Guided spiritual tour exploring the Parashurama Twin Shivling sanctum, ancient mythology, and Yamuna bank architecture.', 0, 'Daily 9:00 AM & 4:30 PM (45 mins)', 'Free Guided Darshan', 1),
  ('temple_tour', 'Morning Shringar & Yamuna Ghat Darshan Tour', 'Early morning guided darshan experience including Shringar darshan briefing and sacred Yamuna ghat history.', 101, 'Daily 6:00 AM (60 mins)', 'Morning Experience', 2),
  ('volunteer', 'Darshan & Queue Seva', 'Assist devotees gracefully during Aarti timings, Mondays, and major Shiva festivals.', 0, 'Morning or Evening Shifts (2–4 hrs)', 'Temple Seva', 1),
  ('volunteer', 'Bhandara & Prasad Distribution Seva', 'Serve sanctified Mahaprasad and coordinate annadan distribution for visiting devotees.', 0, 'Festivals & Mondays', 'Anna Seva', 2),
  ('volunteer', 'Heritage Cleanliness & Digital Seva', 'Support sanctum courtyard upkeep, plantation along Yamuna bank, or photography/social documentation.', 0, 'Flexible Weekend / Weekday Shifts', 'Youth & Community', 3)
) AS v(service_type, title, description, price, duration_or_schedule, badge, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM public.temple_service_offerings);
