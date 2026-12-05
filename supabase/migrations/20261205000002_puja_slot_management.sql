-- ============================================================
-- Migration: Puja Slot Management, Offline Bookings & Availability RPC
-- ============================================================

-- 1. Per-Puja & Global Temple Time Slot Configuration
CREATE TABLE IF NOT EXISTS public.puja_slot_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  puja_id UUID REFERENCES public.pujas(id) ON DELETE CASCADE,
  available_slots JSONB NOT NULL DEFAULT '["06:00","07:00","08:00","09:00","10:00","11:00","12:00","16:00","17:00","18:00","19:00"]'::jsonb,
  max_bookings_per_slot INTEGER NOT NULL DEFAULT 1 CHECK (max_bookings_per_slot >= 1),
  slot_duration_minutes INTEGER,
  blocked_weekdays INTEGER[] NOT NULL DEFAULT '{}',
  is_active BOOLEAN NOT NULL DEFAULT true,
  updated_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_puja_slot_configs_puja_unique
  ON public.puja_slot_configs (coalesce(puja_id, '00000000-0000-0000-0000-000000000000'::uuid));

-- Seed default global temple slot config
INSERT INTO public.puja_slot_configs (puja_id, available_slots, max_bookings_per_slot, is_active)
SELECT
  NULL,
  '["06:00","07:00","08:00","09:00","10:00","11:00","12:00","16:00","17:00","18:00","19:00"]'::jsonb,
  1,
  true
WHERE NOT EXISTS (
  SELECT 1 FROM public.puja_slot_configs WHERE puja_id IS NULL
);

ALTER TABLE public.puja_slot_configs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "puja_slot_configs_public_read" ON public.puja_slot_configs;
CREATE POLICY "puja_slot_configs_public_read"
  ON public.puja_slot_configs
  FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "puja_slot_configs_admin_manage" ON public.puja_slot_configs;
CREATE POLICY "puja_slot_configs_admin_manage"
  ON public.puja_slot_configs
  FOR ALL
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

-- 2. Admin Offline Puja Reservations & Blocked Slots / Dates
CREATE TABLE IF NOT EXISTS public.puja_slot_reservations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  puja_id UUID REFERENCES public.pujas(id) ON DELETE CASCADE,
  booking_date DATE NOT NULL,
  slot_time TEXT,
  reservation_type TEXT NOT NULL CHECK (reservation_type IN ('offline_booking', 'blocked')),
  slots_taken INTEGER NOT NULL DEFAULT 1 CHECK (slots_taken >= 1),
  devotee_name TEXT,
  devotee_phone TEXT,
  devotee_gotra TEXT,
  amount_paid NUMERIC DEFAULT 0,
  payment_mode TEXT DEFAULT 'cash',
  notes TEXT,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_puja_slot_reservations_lookup
  ON public.puja_slot_reservations (booking_date, puja_id);

ALTER TABLE public.puja_slot_reservations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "puja_slot_reservations_admin_manage" ON public.puja_slot_reservations;
CREATE POLICY "puja_slot_reservations_admin_manage"
  ON public.puja_slot_reservations
  FOR ALL
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

-- 3. Public Anonymized Slot Availability RPC (no PII exposed)
CREATE OR REPLACE FUNCTION public.get_puja_slot_availability(
  p_puja_id UUID,
  p_date DATE
)
RETURNS TABLE (
  slot_time TEXT,
  status TEXT,
  booked_count INTEGER,
  max_capacity INTEGER,
  available_seats INTEGER,
  is_day_blocked BOOLEAN,
  reason TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_slots JSONB;
  v_max_cap INTEGER := 1;
  v_blocked_weekdays INTEGER[] := '{}';
  v_duration INTEGER := 60;
  v_dow INTEGER := EXTRACT(DOW FROM p_date)::INTEGER;
  v_weekday_blocked BOOLEAN := false;
  v_full_day_blocked BOOLEAN := false;
  v_day_blocked BOOLEAN := false;
  v_day_reason TEXT := NULL;
  v_slot TEXT;
  v_slot_min INTEGER;
  v_online_count INTEGER;
  v_offline_count INTEGER;
  v_blocked_count INTEGER;
  v_used INTEGER;
BEGIN
  -- Resolve puja duration
  SELECT coalesce(pbs.duration_minutes, p.duration_minutes, 60)
  INTO v_duration
  FROM public.pujas p
  LEFT JOIN public.puja_booking_settings pbs ON pbs.puja_id = p.id
  WHERE p.id = p_puja_id;

  v_duration := greatest(15, coalesce(v_duration, 60));

  -- Resolve puja-specific config first, then global default
  SELECT c.available_slots, c.max_bookings_per_slot, c.blocked_weekdays, coalesce(c.slot_duration_minutes, v_duration)
  INTO v_slots, v_max_cap, v_blocked_weekdays, v_duration
  FROM public.puja_slot_configs c
  WHERE c.puja_id = p_puja_id AND c.is_active = true
  LIMIT 1;

  IF v_slots IS NULL THEN
    SELECT c.available_slots, c.max_bookings_per_slot, c.blocked_weekdays
    INTO v_slots, v_max_cap, v_blocked_weekdays
    FROM public.puja_slot_configs c
    WHERE c.puja_id IS NULL AND c.is_active = true
    LIMIT 1;
  END IF;

  IF v_slots IS NULL THEN
    v_slots := '["06:00","07:00","08:00","09:00","10:00","11:00","12:00","16:00","17:00","18:00","19:00"]'::jsonb;
  END IF;

  v_max_cap := greatest(1, coalesce(v_max_cap, 1));

  -- Check weekday closure or whole-day block
  v_weekday_blocked := v_dow = ANY(coalesce(v_blocked_weekdays, '{}'));

  SELECT count(*) > 0, max(r.notes)
  INTO v_full_day_blocked, v_day_reason
  FROM public.puja_slot_reservations r
  WHERE r.booking_date = p_date
    AND r.slot_time IS NULL
    AND r.reservation_type = 'blocked'
    AND (r.puja_id IS NULL OR r.puja_id = p_puja_id);

  v_day_blocked := v_weekday_blocked OR v_full_day_blocked;
  IF v_day_blocked AND v_day_reason IS NULL THEN
    v_day_reason := CASE WHEN v_weekday_blocked THEN 'Closed on this weekday' ELSE 'Closed on this date' END;
  END IF;

  FOR v_slot IN SELECT jsonb_array_elements_text(v_slots)
  LOOP
    v_slot_min := (split_part(v_slot, ':', 1)::INTEGER * 60) + split_part(v_slot, ':', 2)::INTEGER;

    -- Count confirmed/paid online bookings overlapping this slot for this puja
    SELECT count(*)
    INTO v_online_count
    FROM public.puja_bookings b
    WHERE b.puja_id = p_puja_id
      AND b.booking_date = p_date
      AND lower(b.payment_status) = 'paid'
      AND coalesce(lower(b.booking_status), 'confirmed') <> 'cancelled'
      AND (
        to_char(b.booking_time, 'HH24:MI') = v_slot
        OR (
          ((EXTRACT(HOUR FROM b.booking_time)::INTEGER * 60) + EXTRACT(MINUTE FROM b.booking_time)::INTEGER) < (v_slot_min + v_duration)
          AND (v_slot_min < ((EXTRACT(HOUR FROM b.booking_time)::INTEGER * 60) + EXTRACT(MINUTE FROM b.booking_time)::INTEGER + v_duration))
        )
      );

    -- Count offline reservations for this slot (puja-specific or temple-wide)
    SELECT coalesce(sum(r.slots_taken), 0)
    INTO v_offline_count
    FROM public.puja_slot_reservations r
    WHERE r.booking_date = p_date
      AND r.slot_time = v_slot
      AND r.reservation_type = 'offline_booking'
      AND (r.puja_id IS NULL OR r.puja_id = p_puja_id);

    -- Check explicit admin slot blocks
    SELECT count(*)
    INTO v_blocked_count
    FROM public.puja_slot_reservations r
    WHERE r.booking_date = p_date
      AND r.slot_time = v_slot
      AND r.reservation_type = 'blocked'
      AND (r.puja_id IS NULL OR r.puja_id = p_puja_id);

    v_used := coalesce(v_online_count, 0) + coalesce(v_offline_count, 0);

    IF v_day_blocked OR v_blocked_count > 0 THEN
      slot_time := v_slot;
      status := 'blocked';
      booked_count := v_used;
      max_capacity := v_max_cap;
      available_seats := 0;
      is_day_blocked := v_day_blocked;
      reason := coalesce(v_day_reason, 'Blocked by temple admin');
      RETURN NEXT;
    ELSIF v_used >= v_max_cap THEN
      slot_time := v_slot;
      status := CASE WHEN v_offline_count > 0 AND v_online_count = 0 THEN 'offline_booked' ELSE 'booked' END;
      booked_count := v_used;
      max_capacity := v_max_cap;
      available_seats := 0;
      is_day_blocked := false;
      reason := CASE WHEN v_offline_count > 0 AND v_online_count = 0 THEN 'Reserved via offline booking' ELSE 'Slot fully booked' END;
      RETURN NEXT;
    ELSE
      slot_time := v_slot;
      status := 'available';
      booked_count := v_used;
      max_capacity := v_max_cap;
      available_seats := greatest(0, v_max_cap - v_used);
      is_day_blocked := false;
      reason := NULL;
      RETURN NEXT;
    END IF;
  END LOOP;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_puja_slot_availability(UUID, DATE) TO anon, authenticated;
