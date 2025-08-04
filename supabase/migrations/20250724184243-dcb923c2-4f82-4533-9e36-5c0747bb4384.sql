-- Fix security warnings by updating functions with proper search_path
CREATE OR REPLACE FUNCTION public.bulk_create_rooms(
  p_hostel_block_id UUID,
  p_floors INTEGER,
  p_rooms_per_floor INTEGER,
  p_capacity INTEGER DEFAULT 2
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  room_count INTEGER := 0;
  floor_num INTEGER;
  room_num INTEGER;
  room_number TEXT;
BEGIN
  FOR floor_num IN 1..p_floors LOOP
    FOR room_num IN 1..p_rooms_per_floor LOOP
      room_number := floor_num || LPAD(room_num::TEXT, 2, '0');
      
      INSERT INTO public.hostel_rooms (
        hostel_block_id,
        room_number,
        floor_number,
        capacity
      ) VALUES (
        p_hostel_block_id,
        room_number,
        floor_num,
        p_capacity
      );
      
      room_count := room_count + 1;
    END LOOP;
  END LOOP;
  
  RETURN room_count;
END;
$$;

CREATE OR REPLACE FUNCTION public.check_maintenance_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  -- Check if issue should be escalated to warden (3 days)
  IF NEW.status = 'resolved' AND OLD.status != 'resolved' THEN
    -- Set a reminder to check for student confirmation
    -- This would typically be handled by a cron job
    NULL;
  END IF;
  
  RETURN NEW;
END;
$$;