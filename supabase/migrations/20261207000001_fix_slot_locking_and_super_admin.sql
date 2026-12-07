-- ============================================================
-- Migration: Exact Slot Locking (no multi-slot auto-fill) +
--            Super Admin-only slot deletion / release RLS
-- ============================================================

-- 1. Restrict DELETE on puja_slot_reservations STRICTLY to super_admin
DROP POLICY IF EXISTS "puja_slot_reservations_admin_manage" ON public.puja_slot_reservations;
DROP POLICY IF EXISTS "puja_slot_reservations_admin_read_write" ON public.puja_slot_reservations;
DROP POLICY IF EXISTS "puja_slot_reservations_admin_update" ON public.puja_slot_reservations;
DROP POLICY IF EXISTS "puja_slot_reservations_super_admin_delete" ON public.puja_slot_reservations;

CREATE POLICY "puja_slot_reservations_admin_read_write"
  ON public.puja_slot_reservations
  FOR SELECT
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

DROP POLICY IF EXISTS "puja_slot_reservations_admin_insert" ON public.puja_slot_reservations;
CREATE POLICY "puja_slot_reservations_admin_insert"
  ON public.puja_slot_reservations
  FOR INSERT
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

CREATE POLICY "puja_slot_reservations_admin_update"
  ON public.puja_slot_reservations
  FOR UPDATE
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

CREATE POLICY "puja_slot_reservations_super_admin_delete"
  ON public.puja_slot_reservations
  FOR DELETE
  USING (public.has_role(auth.uid(), 'super_admin'));

-- 2. Replace get_puja_slot_availability to match EXACT normalized slot times
--    (so booking 1 slot never locks 5-6 neighboring slots) & exclude OFFLINE-* duplicates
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
  v_dow INTEGER := EXTRACT(DOW FROM p_date)::INTEGER;
  v_weekday_blocked BOOLEAN := false;
  v_full_day_blocked BOOLEAN := false;
  v_day_blocked BOOLEAN := false;
  v_day_reason TEXT := NULL;
  v_slot TEXT;
  v_online_count INTEGER;
  v_offline_count INTEGER;
  v_blocked_count INTEGER;
  v_used INTEGER;
BEGIN
  -- Resolve puja-specific config first, then global default
  SELECT c.available_slots, c.max_bookings_per_slot, c.blocked_weekdays
  INTO v_slots, v_max_cap, v_blocked_weekdays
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
    -- Count confirmed/paid online bookings across ALL pujas on this exact slot (exclude OFFLINE-* mirrored entries)
    SELECT count(*)
    INTO v_online_count
    FROM public.puja_bookings b
    WHERE b.booking_date = p_date
      AND lower(b.payment_status) = 'paid'
      AND coalesce(lower(b.booking_status), 'confirmed') <> 'cancelled'
      AND coalesce(b.payment_id, '') NOT LIKE 'OFFLINE-%'
      AND to_char(b.booking_time, 'HH24:MI') = v_slot;

    -- Count offline reservations across ALL pujas on this exact slot (temple-wide exclusivity until released by Super Admin)
    SELECT coalesce(sum(r.slots_taken), 0)
    INTO v_offline_count
    FROM public.puja_slot_reservations r
    WHERE r.booking_date = p_date
      AND r.slot_time = v_slot
      AND r.reservation_type = 'offline_booking';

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
      reason := CASE WHEN v_offline_count > 0 AND v_online_count = 0 THEN 'Reserved via offline booking' ELSE 'Slot already booked' END;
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
