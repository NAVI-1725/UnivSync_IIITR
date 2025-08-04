-- Create room allocation triggers and maintenance escalation
CREATE OR REPLACE FUNCTION public.handle_room_allocation_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.hostel_rooms 
    SET current_occupancy = current_occupancy + 1,
        updated_at = now()
    WHERE id = NEW.room_id;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.hostel_rooms 
    SET current_occupancy = current_occupancy - 1,
        updated_at = now()
    WHERE id = OLD.room_id;
    RETURN OLD;
  ELSIF TG_OP = 'UPDATE' THEN
    IF OLD.room_id != NEW.room_id THEN
      UPDATE public.hostel_rooms 
      SET current_occupancy = current_occupancy - 1,
          updated_at = now()
      WHERE id = OLD.room_id;
      
      UPDATE public.hostel_rooms 
      SET current_occupancy = current_occupancy + 1,
          updated_at = now()
      WHERE id = NEW.room_id;
    END IF;
    RETURN NEW;
  END IF;
  RETURN NULL;
END;
$function$

-- Create trigger
CREATE TRIGGER trigger_room_allocation_changes
  AFTER INSERT OR UPDATE OR DELETE ON public.room_allocations
  FOR EACH ROW EXECUTE FUNCTION public.handle_room_allocation_changes();