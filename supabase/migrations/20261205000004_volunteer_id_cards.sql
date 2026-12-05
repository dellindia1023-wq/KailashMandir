-- ============================================================
-- Migration: Admin-Managed Volunteer ID Cards & Verification RPC
-- ============================================================

-- 1. Dynamic Admin-Managed Card Template / Issuing Authority Settings
CREATE TABLE IF NOT EXISTS public.volunteer_card_settings (
  id TEXT PRIMARY KEY DEFAULT 'global',
  temple_name TEXT NOT NULL DEFAULT 'Kailash Mahadev Mandir',
  temple_subtitle TEXT NOT NULL DEFAULT 'Ancient Twin Shivling Dham · Sikandra, Agra',
  issuing_authority TEXT NOT NULL DEFAULT 'Shri Kailash Mahadev Temple Trust',
  signatory_name TEXT NOT NULL DEFAULT 'Temple Administration',
  signatory_title TEXT NOT NULL DEFAULT 'Authorized Signatory',
  card_prefix TEXT NOT NULL DEFAULT 'KMT-SEVA',
  default_validity_days INTEGER NOT NULL DEFAULT 365,
  card_accent TEXT NOT NULL DEFAULT 'maroon_gold' CHECK (card_accent IN ('maroon_gold', 'saffron_sacred', 'emerald_seva')),
  helpline_phone TEXT NOT NULL DEFAULT '+91 88596-92841',
  terms_note TEXT NOT NULL DEFAULT 'This Seva ID Card remains the property of Kailash Mahadev Mandir Trust and is valid subject to active verification.',
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.volunteer_card_settings (id)
VALUES ('global')
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.volunteer_card_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "volunteer_card_settings_public_read" ON public.volunteer_card_settings;
CREATE POLICY "volunteer_card_settings_public_read"
  ON public.volunteer_card_settings
  FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "volunteer_card_settings_admin_manage" ON public.volunteer_card_settings;
CREATE POLICY "volunteer_card_settings_admin_manage"
  ON public.volunteer_card_settings
  FOR ALL
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

-- 2. Extend `temple_service_requests` with indexed Volunteer Card fields
ALTER TABLE public.temple_service_requests
  ADD COLUMN IF NOT EXISTS card_number TEXT,
  ADD COLUMN IF NOT EXISTS card_enabled BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS assigned_seva_role TEXT,
  ADD COLUMN IF NOT EXISTS photo_url TEXT,
  ADD COLUMN IF NOT EXISTS valid_from DATE,
  ADD COLUMN IF NOT EXISTS valid_until DATE;

CREATE UNIQUE INDEX IF NOT EXISTS idx_temple_service_requests_card_number
  ON public.temple_service_requests(UPPER(card_number))
  WHERE card_number IS NOT NULL;

-- Enforce login requirement at RLS level specifically for volunteer applications while keeping other public requests open
DROP POLICY IF EXISTS "service_requests_public_insert" ON public.temple_service_requests;
CREATE POLICY "service_requests_public_insert"
  ON public.temple_service_requests
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    service_type <> 'volunteer'
    OR (auth.uid() IS NOT NULL AND user_id = auth.uid())
  );

-- 3. Public SECURITY DEFINER RPC to verify any Volunteer ID Card without exposing private email/phone PII
CREATE OR REPLACE FUNCTION public.verify_volunteer_card(p_card_code TEXT)
RETURNS TABLE (
  found BOOLEAN,
  valid BOOLEAN,
  verification_status TEXT,
  card_number TEXT,
  full_name TEXT,
  seva_role TEXT,
  offering_title TEXT,
  photo_url TEXT,
  status TEXT,
  card_enabled BOOLEAN,
  valid_from DATE,
  valid_until DATE,
  issued_at TIMESTAMPTZ,
  temple_name TEXT,
  temple_subtitle TEXT,
  issuing_authority TEXT,
  signatory_name TEXT,
  signatory_title TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_code TEXT := UPPER(TRIM(COALESCE(p_card_code, '')));
  v_req RECORD;
  v_cfg RECORD;
  v_ist_today DATE := (now() AT TIME ZONE 'Asia/Kolkata')::date;
  v_expired BOOLEAN := false;
BEGIN
  SELECT * INTO v_cfg FROM public.volunteer_card_settings WHERE id = 'global' LIMIT 1;

  IF v_code = '' THEN
    RETURN QUERY SELECT
      false, false, 'invalid_code'::TEXT, NULL::TEXT, NULL::TEXT, NULL::TEXT, NULL::TEXT,
      NULL::TEXT, NULL::TEXT, false, NULL::DATE, NULL::DATE, NULL::TIMESTAMPTZ,
      COALESCE(v_cfg.temple_name, 'Kailash Mahadev Mandir'),
      COALESCE(v_cfg.temple_subtitle, 'Sikandra, Agra'),
      COALESCE(v_cfg.issuing_authority, 'Shri Kailash Mahadev Temple Trust'),
      COALESCE(v_cfg.signatory_name, 'Temple Administration'),
      COALESCE(v_cfg.signatory_title, 'Authorized Signatory');
    RETURN;
  END IF;

  SELECT *
  INTO v_req
  FROM public.temple_service_requests r
  WHERE r.service_type = 'volunteer'
    AND (
      UPPER(COALESCE(r.card_number, '')) = v_code
      OR UPPER(COALESCE(r.details->>'card_number', '')) = v_code
      OR UPPER(r.id::TEXT) = v_code
    )
  ORDER BY r.created_at DESC
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN QUERY SELECT
      false, false, 'not_found'::TEXT, v_code, NULL::TEXT, NULL::TEXT, NULL::TEXT,
      NULL::TEXT, NULL::TEXT, false, NULL::DATE, NULL::DATE, NULL::TIMESTAMPTZ,
      COALESCE(v_cfg.temple_name, 'Kailash Mahadev Mandir'),
      COALESCE(v_cfg.temple_subtitle, 'Sikandra, Agra'),
      COALESCE(v_cfg.issuing_authority, 'Shri Kailash Mahadev Temple Trust'),
      COALESCE(v_cfg.signatory_name, 'Temple Administration'),
      COALESCE(v_cfg.signatory_title, 'Authorized Signatory');
    RETURN;
  END IF;

  v_expired := (
    COALESCE(v_req.valid_until, NULLIF(v_req.details->>'valid_until', '')::DATE) IS NOT NULL
    AND COALESCE(v_req.valid_until, NULLIF(v_req.details->>'valid_until', '')::DATE) < v_ist_today
  );

  RETURN QUERY SELECT
    true,
    (
      v_req.status = 'approved'
      AND (v_req.card_enabled = true OR COALESCE((v_req.details->>'card_enabled')::BOOLEAN, false) = true)
      AND NOT v_expired
    ) AS valid,
    CASE
      WHEN v_req.status = 'cancelled' THEN 'revoked'
      WHEN v_req.status <> 'approved' THEN 'pending_approval'
      WHEN NOT (v_req.card_enabled = true OR COALESCE((v_req.details->>'card_enabled')::BOOLEAN, false) = true) THEN 'disabled'
      WHEN v_expired THEN 'expired'
      ELSE 'active'
    END AS verification_status,
    COALESCE(v_req.card_number, v_req.details->>'card_number', v_req.id::TEXT),
    v_req.full_name,
    COALESCE(v_req.assigned_seva_role, v_req.details->>'assigned_seva_role', v_req.offering_title, 'Temple Volunteer'),
    v_req.offering_title,
    COALESCE(v_req.photo_url, v_req.details->>'photo_url'),
    v_req.status,
    (v_req.card_enabled = true OR COALESCE((v_req.details->>'card_enabled')::BOOLEAN, false) = true),
    COALESCE(v_req.valid_from, NULLIF(v_req.details->>'valid_from', '')::DATE),
    COALESCE(v_req.valid_until, NULLIF(v_req.details->>'valid_until', '')::DATE),
    v_req.created_at,
    COALESCE(v_cfg.temple_name, 'Kailash Mahadev Mandir'),
    COALESCE(v_cfg.temple_subtitle, 'Sikandra, Agra'),
    COALESCE(v_cfg.issuing_authority, 'Shri Kailash Mahadev Temple Trust'),
    COALESCE(v_cfg.signatory_name, 'Temple Administration'),
    COALESCE(v_cfg.signatory_title, 'Authorized Signatory');
END;
$$;

GRANT EXECUTE ON FUNCTION public.verify_volunteer_card(TEXT) TO anon, authenticated;
