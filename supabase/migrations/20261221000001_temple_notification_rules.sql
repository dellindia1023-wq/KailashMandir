-- Migration: Dynamic Database-Wired Role-Based Phone & App Notification Rules

CREATE TABLE IF NOT EXISTS public.temple_notification_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rule_key TEXT NOT NULL UNIQUE,
  title_template TEXT NOT NULL,
  body_template TEXT NOT NULL,
  target_role TEXT NOT NULL DEFAULT 'all' CHECK (target_role IN ('all', 'devotee', 'priest', 'admin')),
  target_url TEXT NOT NULL DEFAULT '/dashboard',
  schedule_time_ist TEXT,
  is_enabled BOOLEAN NOT NULL DEFAULT true,
  send_phone_push BOOLEAN NOT NULL DEFAULT true,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_temple_notification_rules_key
  ON public.temple_notification_rules (rule_key);

ALTER TABLE public.temple_notification_rules ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read temple notification rules" ON public.temple_notification_rules;
CREATE POLICY "Public can read temple notification rules"
  ON public.temple_notification_rules
  FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Admins can manage temple notification rules" ON public.temple_notification_rules;
CREATE POLICY "Admins can manage temple notification rules"
  ON public.temple_notification_rules
  FOR ALL
  USING (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'super_admin'::public.app_role)
  )
  WITH CHECK (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'super_admin'::public.app_role)
  );

INSERT INTO public.temple_notification_rules (
  rule_key, title_template, body_template, target_role, target_url, schedule_time_ist, is_enabled, send_phone_push
)
SELECT * FROM (
  VALUES
    (
      'daily_online_puja',
      '🪔 Aaj Ki Online Puja & Jal Abhishek Karein',
      'Har Har Mahadev! Baba Kailash Mahadev par rozana Jal Snan aur 14-Step Vedic Puja arpit karein.',
      'devotee',
      '/online-puja',
      '07:00',
      true,
      true
    ),
    (
      'darshan_live_started',
      '📺 Baba Kailash Mahadev Live Darshan Shuru Ho Gaya Hai!',
      'Garbhagriha se 24x7 Live Darshan aur Aarti ab shuru ho chuki hai. Abhi darshan karein.',
      'all',
      '/live-darshan',
      NULL,
      true,
      true
    ),
    (
      'puja_booked_devotee',
      '✅ Aapki Puja Book Ho Gayi Hai',
      'Aapki {{puja_name}} booking confirm ho gayi hai. Sankalp {{booking_date}} ko hoga.',
      'devotee',
      '/dashboard/bookings',
      NULL,
      true,
      true
    ),
    (
      'puja_booked_admin',
      '🔔 Nayi Puja Booking Prapt Hui',
      '{{devotee_name}} ne {{booking_date}} ke liye {{puja_name}} book ki hai.',
      'admin',
      '/admin/bookings',
      NULL,
      true,
      true
    ),
    (
      'priest_assigned_priest',
      '🙏 Nayi Puja Aapko Assign Hui Hai',
      '{{puja_name}} ({{booking_date}}) ke liye aapko Pandit Ji niyukt kiya gaya hai. Sankalp parchee dekhein.',
      'priest',
      '/priest',
      NULL,
      true,
      true
    ),
    (
      'priest_assigned_devotee',
      '🔱 Pandit Ji Niyukt Ho Gaye Hain',
      'Aapki {{puja_name}} ke liye {{priest_name}} ko niyukt kar diya gaya hai.',
      'devotee',
      '/dashboard/bookings',
      NULL,
      true,
      true
    ),
    (
      'puja_completed_devotee',
      '✨ Aapki Puja & Sankalp Sampann Hua',
      '{{puja_name}} ka Vedic Sankalp poorn ho chuka hai. Dashboard par darshan aur aashirwad dekhein.',
      'devotee',
      '/dashboard/bookings',
      NULL,
      true,
      true
    ),
    (
      'donation_confirmed',
      '🙏 Seva Daan Sweekar Kiya Gaya',
      'Shri Kailash Mahadev Mandir Seva mein ₹{{amount}} sahyog ke liye dhanyavaad. Digital Receipt dekhein.',
      'devotee',
      '/dashboard/donations',
      NULL,
      true,
      true
    )
) AS v(
  rule_key, title_template, body_template, target_role, target_url, schedule_time_ist, is_enabled, send_phone_push
)
WHERE NOT EXISTS (SELECT 1 FROM public.temple_notification_rules);
