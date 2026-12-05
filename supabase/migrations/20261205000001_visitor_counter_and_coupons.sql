-- ============================================================
-- Migration: Site Visitor Counter, Coupon Codes & Campaign Analytics RPC
-- ============================================================

-- 1. Live Site Visitor / Devotee Counter Table & RPCs
CREATE TABLE IF NOT EXISTS public.site_visitor_stats (
  id TEXT PRIMARY KEY DEFAULT 'global',
  real_visits BIGINT NOT NULL DEFAULT 0,
  today_visits INTEGER NOT NULL DEFAULT 0,
  base_offset BIGINT NOT NULL DEFAULT 912,
  last_visit_date DATE NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Kolkata')::date,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.site_visitor_stats (id, real_visits, today_visits, base_offset, last_visit_date)
VALUES ('global', 0, 0, 912, (now() AT TIME ZONE 'Asia/Kolkata')::date)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.site_visitor_stats ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "visitor_stats_public_read" ON public.site_visitor_stats;
CREATE POLICY "visitor_stats_public_read"
  ON public.site_visitor_stats
  FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "visitor_stats_admin_manage" ON public.site_visitor_stats;
CREATE POLICY "visitor_stats_admin_manage"
  ON public.site_visitor_stats
  FOR ALL
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

CREATE OR REPLACE FUNCTION public.get_site_visitor_stats()
RETURNS TABLE (
  total_visitors BIGINT,
  real_visits BIGINT,
  today_visits INTEGER,
  base_offset BIGINT,
  last_visit_date DATE,
  updated_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ist_today DATE := (now() AT TIME ZONE 'Asia/Kolkata')::date;
BEGIN
  INSERT INTO public.site_visitor_stats (id, real_visits, today_visits, base_offset, last_visit_date)
  VALUES ('global', 0, 0, 912, v_ist_today)
  ON CONFLICT (id) DO NOTHING;

  RETURN QUERY
  SELECT
    (s.base_offset + s.real_visits)::BIGINT AS total_visitors,
    s.real_visits,
    CASE WHEN s.last_visit_date = v_ist_today THEN s.today_visits ELSE 0 END AS today_visits,
    s.base_offset,
    v_ist_today AS last_visit_date,
    s.updated_at
  FROM public.site_visitor_stats s
  WHERE s.id = 'global';
END;
$$;

CREATE OR REPLACE FUNCTION public.record_site_visit(p_is_new_visit BOOLEAN DEFAULT true)
RETURNS TABLE (
  total_visitors BIGINT,
  real_visits BIGINT,
  today_visits INTEGER,
  base_offset BIGINT,
  last_visit_date DATE,
  updated_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ist_today DATE := (now() AT TIME ZONE 'Asia/Kolkata')::date;
BEGIN
  INSERT INTO public.site_visitor_stats (id, real_visits, today_visits, base_offset, last_visit_date)
  VALUES ('global', 0, 0, 912, v_ist_today)
  ON CONFLICT (id) DO NOTHING;

  UPDATE public.site_visitor_stats s
  SET
    real_visits = s.real_visits + CASE WHEN p_is_new_visit THEN 1 ELSE 0 END,
    today_visits = CASE
      WHEN s.last_visit_date = v_ist_today THEN s.today_visits + CASE WHEN p_is_new_visit THEN 1 ELSE 0 END
      ELSE CASE WHEN p_is_new_visit THEN 1 ELSE 0 END
    END,
    last_visit_date = v_ist_today,
    updated_at = now()
  WHERE s.id = 'global';

  RETURN QUERY
  SELECT
    (s.base_offset + s.real_visits)::BIGINT AS total_visitors,
    s.real_visits,
    s.today_visits,
    s.base_offset,
    s.last_visit_date,
    s.updated_at
  FROM public.site_visitor_stats s
  WHERE s.id = 'global';
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_site_visitor_stats() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_site_visit(BOOLEAN) TO anon, authenticated;

-- 2. E-Commerce Coupon Codes System
CREATE TABLE IF NOT EXISTS public.coupons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL,
  title TEXT,
  description TEXT,
  discount_type TEXT NOT NULL CHECK (discount_type IN ('percentage', 'fixed')),
  discount_value NUMERIC NOT NULL CHECK (discount_value > 0),
  max_discount_amount NUMERIC,
  min_order_amount NUMERIC NOT NULL DEFAULT 0,
  applies_to TEXT NOT NULL DEFAULT 'all' CHECK (applies_to IN ('all', 'puja', 'donation')),
  usage_limit INTEGER,
  used_count INTEGER NOT NULL DEFAULT 0,
  valid_from TIMESTAMPTZ,
  valid_until TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_coupons_code_upper ON public.coupons (upper(trim(code)));
CREATE INDEX IF NOT EXISTS idx_coupons_active ON public.coupons (is_active);

ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "coupons_public_read_active" ON public.coupons;
CREATE POLICY "coupons_public_read_active"
  ON public.coupons
  FOR SELECT
  USING (is_active = true);

DROP POLICY IF EXISTS "coupons_admin_manage" ON public.coupons;
CREATE POLICY "coupons_admin_manage"
  ON public.coupons
  FOR ALL
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

ALTER TABLE public.puja_bookings
  ADD COLUMN IF NOT EXISTS coupon_code TEXT,
  ADD COLUMN IF NOT EXISTS discount_amount NUMERIC DEFAULT 0;

ALTER TABLE public.donations
  ADD COLUMN IF NOT EXISTS coupon_code TEXT,
  ADD COLUMN IF NOT EXISTS discount_amount NUMERIC DEFAULT 0;

CREATE OR REPLACE FUNCTION public.validate_coupon_code(
  p_code TEXT,
  p_amount NUMERIC,
  p_scope TEXT DEFAULT 'puja'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_coupon public.coupons%ROWTYPE;
  v_discount NUMERIC := 0;
  v_final NUMERIC := p_amount;
BEGIN
  IF p_code IS NULL OR length(trim(p_code)) = 0 THEN
    RETURN jsonb_build_object('valid', false, 'error', 'Please enter a coupon code');
  END IF;

  SELECT *
  INTO v_coupon
  FROM public.coupons
  WHERE upper(trim(code)) = upper(trim(p_code))
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('valid', false, 'error', 'Invalid coupon code');
  END IF;

  IF NOT v_coupon.is_active THEN
    RETURN jsonb_build_object('valid', false, 'error', 'This coupon is currently inactive');
  END IF;

  IF v_coupon.valid_from IS NOT NULL AND now() < v_coupon.valid_from THEN
    RETURN jsonb_build_object('valid', false, 'error', 'This coupon is not active yet');
  END IF;

  IF v_coupon.valid_until IS NOT NULL AND now() > v_coupon.valid_until THEN
    RETURN jsonb_build_object('valid', false, 'error', 'This coupon has expired');
  END IF;

  IF v_coupon.usage_limit IS NOT NULL AND v_coupon.used_count >= v_coupon.usage_limit THEN
    RETURN jsonb_build_object('valid', false, 'error', 'Coupon usage limit reached');
  END IF;

  IF v_coupon.applies_to <> 'all' AND v_coupon.applies_to <> coalesce(p_scope, 'puja') THEN
    RETURN jsonb_build_object('valid', false, 'error', format('Coupon is only valid for %s', v_coupon.applies_to));
  END IF;

  IF p_amount < coalesce(v_coupon.min_order_amount, 0) THEN
    RETURN jsonb_build_object('valid', false, 'error', format('Minimum amount ₹%s required for this coupon', v_coupon.min_order_amount));
  END IF;

  IF v_coupon.discount_type = 'percentage' THEN
    v_discount := round((p_amount * v_coupon.discount_value) / 100.0, 2);
    IF v_coupon.max_discount_amount IS NOT NULL AND v_coupon.max_discount_amount > 0 THEN
      v_discount := least(v_discount, v_coupon.max_discount_amount);
    END IF;
  ELSE
    v_discount := v_coupon.discount_value;
  END IF;

  v_discount := least(v_discount, greatest(0, p_amount - 1));
  v_final := greatest(1, round(p_amount - v_discount, 2));

  RETURN jsonb_build_object(
    'valid', true,
    'coupon_id', v_coupon.id,
    'code', v_coupon.code,
    'title', v_coupon.title,
    'discount_type', v_coupon.discount_type,
    'discount_value', v_coupon.discount_value,
    'max_discount_amount', v_coupon.max_discount_amount,
    'min_order_amount', v_coupon.min_order_amount,
    'applies_to', v_coupon.applies_to,
    'discount_amount', v_discount,
    'final_amount', v_final
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.validate_coupon_code(TEXT, NUMERIC, TEXT) TO anon, authenticated;

-- 3. Safe Campaign Analytics Increment RPC (so anonymous impressions/clicks don't fail RLS)
CREATE OR REPLACE FUNCTION public.track_campaign_event(
  p_campaign_id UUID,
  p_event_type TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_event_type NOT IN ('impressions', 'clicks', 'conversions') THEN
    RETURN;
  END IF;

  UPDATE public.campaigns
  SET analytics = jsonb_set(
    coalesce(analytics, '{}'::jsonb),
    ARRAY[p_event_type],
    to_jsonb(coalesce((analytics ->> p_event_type)::int, 0) + 1),
    true
  )
  WHERE id = p_campaign_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.track_campaign_event(UUID, TEXT) TO anon, authenticated;
