-- 1️⃣ SUPER ADMIN SETUP
-- Create the super admin user manually in auth.users table since we need specific ID
DO $$
DECLARE
  admin_user_id UUID;
BEGIN
  -- Check if admin user already exists
  SELECT id INTO admin_user_id 
  FROM auth.users 
  WHERE email = 'admin@iiitr.ac.in';
  
  IF admin_user_id IS NULL THEN
    -- Generate a specific UUID for admin
    admin_user_id := gen_random_uuid();
    
    -- Insert admin user into auth.users
    INSERT INTO auth.users (
      instance_id,
      id,
      aud,
      role,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      confirmation_token,
      recovery_token,
      email_change_token_new,
      email_change,
      phone_change,
      phone_change_token,
      email_change_token_current,
      email_change_confirm_status
    ) VALUES (
      '00000000-0000-0000-0000-000000000000',
      admin_user_id,
      'authenticated',
      'authenticated',
      'admin@iiitr.ac.in',
      crypt('NK007G2FAL420SIC', gen_salt('bf')),
      now(),
      '{"provider": "email", "providers": ["email"]}',
      '{"full_name": "Super Administrator", "role": "admin"}',
      now(),
      now(),
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      0
    );
    
    -- Insert into profiles table with custom ID
    INSERT INTO public.profiles (
      id,
      user_id_custom,
      email,
      full_name,
      role,
      is_active
    ) VALUES (
      admin_user_id,
      'ADMIN',
      'admin@iiitr.ac.in',
      'Super Administrator',
      'admin',
      true
    );
    
    -- Assign admin role
    INSERT INTO public.user_role_assignments (
      user_id,
      role,
      assigned_by,
      is_active
    ) VALUES (
      admin_user_id,
      'admin',
      admin_user_id,
      true
    );
    
    RAISE NOTICE 'Super Admin user created successfully with ID: %', admin_user_id;
  ELSE
    RAISE NOTICE 'Super Admin user already exists with ID: %', admin_user_id;
  END IF;
END $$;

-- 2️⃣ ROOM OCCUPANCY TRIGGERS
-- Function to handle room allocation changes
CREATE OR REPLACE FUNCTION public.handle_room_allocation_changes()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    -- Increase occupancy when new allocation
    UPDATE public.hostel_rooms 
    SET current_occupancy = current_occupancy + 1,
        updated_at = now()
    WHERE id = NEW.room_id;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    -- Decrease occupancy when allocation removed
    UPDATE public.hostel_rooms 
    SET current_occupancy = current_occupancy - 1,
        updated_at = now()
    WHERE id = OLD.room_id;
    RETURN OLD;
  ELSIF TG_OP = 'UPDATE' THEN
    -- Handle room change
    IF OLD.room_id != NEW.room_id THEN
      -- Decrease old room occupancy
      UPDATE public.hostel_rooms 
      SET current_occupancy = current_occupancy - 1,
          updated_at = now()
      WHERE id = OLD.room_id;
      
      -- Increase new room occupancy
      UPDATE public.hostel_rooms 
      SET current_occupancy = current_occupancy + 1,
          updated_at = now()
      WHERE id = NEW.room_id;
    END IF;
    RETURN NEW;
  END IF;
  RETURN NULL;
END;
$$;

-- Create triggers for room allocation changes
DROP TRIGGER IF EXISTS trigger_room_allocation_insert ON public.room_allocations;
DROP TRIGGER IF EXISTS trigger_room_allocation_update ON public.room_allocations;
DROP TRIGGER IF EXISTS trigger_room_allocation_delete ON public.room_allocations;

CREATE TRIGGER trigger_room_allocation_insert
  AFTER INSERT ON public.room_allocations
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_room_allocation_changes();

CREATE TRIGGER trigger_room_allocation_update
  AFTER UPDATE ON public.room_allocations
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_room_allocation_changes();

CREATE TRIGGER trigger_room_allocation_delete
  AFTER DELETE ON public.room_allocations
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_room_allocation_changes();

-- 3️⃣ MAINTENANCE ESCALATION SYSTEM
-- Function to check and escalate maintenance issues
CREATE OR REPLACE FUNCTION public.escalate_maintenance_issues()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  -- Escalate resolved issues to warden if student hasn't confirmed after 3 days
  UPDATE public.maintenance_issues 
  SET status = 'escalated_warden',
      escalated_at = now(),
      updated_at = now()
  WHERE status = 'resolved' 
    AND student_confirmed_at IS NULL 
    AND resolved_at < (now() - interval '3 days');
    
  -- Escalate to head warden if warden escalated issues are older than 7 days
  UPDATE public.maintenance_issues 
  SET status = 'escalated_head',
      updated_at = now()
  WHERE status = 'escalated_warden'
    AND created_at < (now() - interval '7 days');
END;
$$;

-- Trigger for maintenance escalation on status change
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

-- Create trigger for maintenance status changes
DROP TRIGGER IF EXISTS trigger_maintenance_escalation ON public.maintenance_issues;
CREATE TRIGGER trigger_maintenance_escalation
  AFTER UPDATE ON public.maintenance_issues
  FOR EACH ROW
  EXECUTE FUNCTION public.check_maintenance_escalation();

-- 4️⃣ BULK ROOM CREATION FUNCTION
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

-- 5️⃣ BATCH ROOM OCCUPANCY UPDATE FUNCTION
CREATE OR REPLACE FUNCTION public.update_room_occupancy_batch(allocation_data JSONB[])
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  allocation JSONB;
BEGIN
  FOREACH allocation IN ARRAY allocation_data
  LOOP
    UPDATE public.hostel_rooms 
    SET current_occupancy = current_occupancy + 1,
        updated_at = now()
    WHERE id = (allocation->>'room_id')::UUID;
  END LOOP;
END;
$$;