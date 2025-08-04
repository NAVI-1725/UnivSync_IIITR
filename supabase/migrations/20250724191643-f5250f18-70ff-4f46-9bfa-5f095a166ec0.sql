-- Create room occupancy batch update function
CREATE OR REPLACE FUNCTION public.update_room_occupancy_batch(allocation_data jsonb[])
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  allocation jsonb;
BEGIN
  FOREACH allocation IN ARRAY allocation_data
  LOOP
    UPDATE public.hostel_rooms 
    SET current_occupancy = current_occupancy + 1,
        updated_at = now()
    WHERE id = (allocation->>'room_id')::uuid;
  END LOOP;
END;
$function$