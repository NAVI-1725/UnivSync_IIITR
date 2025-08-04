-- Fix room occupancy update function
CREATE OR REPLACE FUNCTION public.update_room_occupancy_batch(allocation_data jsonb[])
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  allocation jsonb;
BEGIN
  -- Update room occupancy for each allocation
  FOREACH allocation IN ARRAY allocation_data
  LOOP
    UPDATE public.hostel_rooms 
    SET current_occupancy = current_occupancy + 1,
        updated_at = now()
    WHERE id = (allocation->>'room_id')::uuid;
  END LOOP;
END;
$function$

-- Create trigger function for room occupancy management
CREATE OR REPLACE FUNCTION public.handle_room_allocation_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF TG_OP = 'INSERT' THEN
    -- Increase occupancy when allocation is added
    UPDATE public.hostel_rooms 
    SET current_occupancy = current_occupancy + 1,
        updated_at = now()
    WHERE id = NEW.room_id;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    -- Decrease occupancy when allocation is removed
    UPDATE public.hostel_rooms 
    SET current_occupancy = current_occupancy - 1,
        updated_at = now()
    WHERE id = OLD.room_id;
    RETURN OLD;
  ELSIF TG_OP = 'UPDATE' THEN
    -- Handle room changes
    IF OLD.room_id != NEW.room_id THEN
      -- Decrease occupancy in old room
      UPDATE public.hostel_rooms 
      SET current_occupancy = current_occupancy - 1,
          updated_at = now()
      WHERE id = OLD.room_id;
      
      -- Increase occupancy in new room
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

-- Create trigger for room allocation changes
DROP TRIGGER IF EXISTS trigger_room_allocation_changes ON public.room_allocations;
CREATE TRIGGER trigger_room_allocation_changes
  AFTER INSERT OR UPDATE OR DELETE ON public.room_allocations
  FOR EACH ROW EXECUTE FUNCTION public.handle_room_allocation_changes();

-- Create maintenance escalation function
CREATE OR REPLACE FUNCTION public.escalate_maintenance_issues()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  -- Escalate to warden after 3 days without student confirmation
  UPDATE public.maintenance_issues 
  SET status = 'escalated_warden',
      escalated_at = now(),
      updated_at = now()
  WHERE status = 'resolved' 
    AND student_confirmed_at IS NULL 
    AND resolved_at < (now() - interval '3 days');
    
  -- Escalate to head warden after 7 days total
  UPDATE public.maintenance_issues 
  SET status = 'escalated_head',
      updated_at = now()
  WHERE status = 'escalated_warden'
    AND escalated_at < (now() - interval '7 days');
END;
$function$

-- Insert Super Admin user data
INSERT INTO public.system_settings (key, value, description)
VALUES (
  'super_admin_created',
  'true'::jsonb,
  'Indicates if super admin account has been created'
) ON CONFLICT (key) DO NOTHING;

-- Create super admin profile (this will be created when auth user is added)
INSERT INTO public.profiles (
  id,
  user_id_custom,
  email,
  full_name,
  role,
  is_active
) VALUES (
  '00000000-0000-0000-0000-000000000001',
  'ADMIN',
  'admin@iiitr.ac.in',
  'Super Administrator',
  'admin',
  true
) ON CONFLICT (id) DO NOTHING;

-- Assign admin role
INSERT INTO public.user_role_assignments (
  user_id,
  role,
  assigned_by,
  is_active
) VALUES (
  '00000000-0000-0000-0000-000000000001',
  'admin',
  '00000000-0000-0000-0000-000000000001',
  true
) ON CONFLICT (user_id, role) DO NOTHING;