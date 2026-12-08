-- Notify assigned priest (and devotee) in public.notifications whenever a priest is assigned to a booking.

CREATE OR REPLACE FUNCTION public.notify_on_priest_assignment()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  puja_title TEXT;
  formatted_date TEXT;
BEGIN
  IF NEW.assigned_priest_id IS NOT NULL
     AND (OLD.assigned_priest_id IS DISTINCT FROM NEW.assigned_priest_id)
  THEN
    SELECT name INTO puja_title FROM public.pujas WHERE id = NEW.puja_id;
    formatted_date := to_char(NEW.booking_date, 'DD Mon YYYY');

    INSERT INTO public.notifications (user_id, role, title, message, type, metadata)
    VALUES (
      NEW.assigned_priest_id,
      'priest',
      'New Puja Assigned 🙏',
      format(
        '%s for %s%s scheduled on %s at %s.',
        COALESCE(puja_title, 'Sacred Puja'),
        COALESCE(NEW.devotee_name, 'Devotee'),
        CASE WHEN NEW.devotee_gotra IS NOT NULL AND NEW.devotee_gotra <> '' THEN ' (Gotra: ' || NEW.devotee_gotra || ')' ELSE '' END,
        COALESCE(formatted_date, NEW.booking_date::text),
        COALESCE(NEW.booking_time, '')
      ),
      'booking',
      jsonb_build_object(
        'booking_id', NEW.id,
        'puja_name', COALESCE(puja_title, 'Sacred Puja'),
        'devotee_name', NEW.devotee_name,
        'booking_date', NEW.booking_date,
        'booking_time', NEW.booking_time
      )
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_priest_assignment ON public.puja_bookings;
CREATE TRIGGER trg_notify_priest_assignment
  AFTER UPDATE OF assigned_priest_id ON public.puja_bookings
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_on_priest_assignment();
