-- ============================================================
-- Migration: Devotee Testimonials, Subscribers, Social Posts,
--            Dynamic About CMS Sections & Profile Social Follows
-- ============================================================

-- 1. Devotee Testimonials / Voices of Devotion
CREATE TABLE IF NOT EXISTS public.devotee_testimonials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  booking_id UUID REFERENCES public.puja_bookings(id) ON DELETE SET NULL,
  donation_id UUID REFERENCES public.donations(id) ON DELETE SET NULL,
  source_type TEXT NOT NULL DEFAULT 'general' CHECK (source_type IN ('puja', 'donation', 'tour', 'general')),
  devotee_name TEXT NOT NULL,
  location TEXT,
  rating INTEGER NOT NULL DEFAULT 5 CHECK (rating >= 1 AND rating <= 5),
  review_text TEXT NOT NULL,
  is_approved BOOLEAN NOT NULL DEFAULT false,
  is_featured BOOLEAN NOT NULL DEFAULT false,
  admin_reply TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_devotee_testimonials_approved ON public.devotee_testimonials(is_approved, is_featured, created_at DESC);

ALTER TABLE public.devotee_testimonials ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "testimonials_public_read" ON public.devotee_testimonials;
CREATE POLICY "testimonials_public_read"
  ON public.devotee_testimonials
  FOR SELECT
  USING (is_approved = true);

DROP POLICY IF EXISTS "testimonials_own_read" ON public.devotee_testimonials;
CREATE POLICY "testimonials_own_read"
  ON public.devotee_testimonials
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "testimonials_user_insert" ON public.devotee_testimonials;
CREATE POLICY "testimonials_user_insert"
  ON public.devotee_testimonials
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "testimonials_admin_manage" ON public.devotee_testimonials;
CREATE POLICY "testimonials_admin_manage"
  ON public.devotee_testimonials
  FOR ALL
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

-- 2. Newsletter & Notice Email Subscribers
CREATE TABLE IF NOT EXISTS public.newsletter_subscribers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  name TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  subscribed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_newsletter_subscribers_active ON public.newsletter_subscribers(is_active, email);

ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "newsletter_public_insert" ON public.newsletter_subscribers;
CREATE POLICY "newsletter_public_insert"
  ON public.newsletter_subscribers
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "newsletter_admin_manage" ON public.newsletter_subscribers;
CREATE POLICY "newsletter_admin_manage"
  ON public.newsletter_subscribers
  FOR ALL
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

-- 3. Website-Native Official Social Feed & Engagement
CREATE TABLE IF NOT EXISTS public.social_posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  platform TEXT NOT NULL DEFAULT 'temple' CHECK (platform IN ('instagram', 'facebook', 'youtube', 'x', 'temple')),
  title TEXT NOT NULL,
  caption TEXT,
  media_url TEXT,
  embed_url TEXT,
  post_url TEXT,
  category TEXT DEFAULT 'Darshan Update',
  likes_count INTEGER NOT NULL DEFAULT 0,
  shares_count INTEGER NOT NULL DEFAULT 0,
  is_featured BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  published_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_social_posts_active ON public.social_posts(is_active, platform, published_at DESC);

ALTER TABLE public.social_posts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "social_posts_public_read" ON public.social_posts;
CREATE POLICY "social_posts_public_read"
  ON public.social_posts
  FOR SELECT
  USING (is_active = true);

DROP POLICY IF EXISTS "social_posts_admin_manage" ON public.social_posts;
CREATE POLICY "social_posts_admin_manage"
  ON public.social_posts
  FOR ALL
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

CREATE OR REPLACE FUNCTION public.increment_social_post_engagement(p_post_id UUID, p_action TEXT)
RETURNS TABLE (likes_count INTEGER, shares_count INTEGER)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.social_posts s
  SET
    likes_count = s.likes_count + CASE WHEN LOWER(p_action) = 'like' THEN 1 ELSE 0 END,
    shares_count = s.shares_count + CASE WHEN LOWER(p_action) = 'share' THEN 1 ELSE 0 END,
    updated_at = now()
  WHERE s.id = p_post_id;

  RETURN QUERY
  SELECT s.likes_count, s.shares_count FROM public.social_posts s WHERE s.id = p_post_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.increment_social_post_engagement(UUID, TEXT) TO anon, authenticated;

-- 4. Dynamic About Page Extensions (Religious Importance & Nearby Attractions)
ALTER TABLE public.about_settings
  ADD COLUMN IF NOT EXISTS religious_importance JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS nearby_attractions JSONB NOT NULL DEFAULT '[]'::jsonb;

-- 5. User Profile Social Follow Tracking
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS official_socials_followed JSONB NOT NULL DEFAULT '{}'::jsonb;

-- 6. Agra Temple Tour Package Fields on Service Offerings
ALTER TABLE public.temple_service_offerings
  ADD COLUMN IF NOT EXISTS tour_itinerary TEXT,
  ADD COLUMN IF NOT EXISTS guide_included BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS guide_name TEXT,
  ADD COLUMN IF NOT EXISTS pickup_point TEXT DEFAULT 'Kailash Mahadev Temple Gate, Sikandra, Agra';
