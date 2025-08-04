-- STEP 1: Restore missing user role types and enums
DO $$ 
BEGIN
    -- Add missing roles to user_role enum if they don't exist
    IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'admin' AND enumtypid = (SELECT oid FROM pg_type WHERE typname = 'user_role')) THEN
        ALTER TYPE user_role ADD VALUE 'admin';
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'attender' AND enumtypid = (SELECT oid FROM pg_type WHERE typname = 'user_role')) THEN
        ALTER TYPE user_role ADD VALUE 'attender';
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'hostel_warden' AND enumtypid = (SELECT oid FROM pg_type WHERE typname = 'user_role')) THEN
        ALTER TYPE user_role ADD VALUE 'hostel_warden';
    END IF;
EXCEPTION
    WHEN others THEN
        -- If enum doesn't exist, create it
        CREATE TYPE user_role AS ENUM ('student', 'faculty', 'staff', 'sub_admin', 'admin', 'hod', 'dean', 'attender', 'hostel_warden');
END $$;

-- Ensure branch_type enum exists
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'branch_type') THEN
        CREATE TYPE branch_type AS ENUM ('cs', 'ece', 'me', 'ce', 'eee', 'cse', 'it', 'general');
    END IF;
END $$;

-- STEP 2: Create essential utility functions
CREATE OR REPLACE FUNCTION public.get_user_roles(check_user_id uuid DEFAULT auth.uid())
RETURNS text[]
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public', 'auth'
AS $$
  SELECT ARRAY_AGG(role::TEXT)
  FROM public.user_role_assignments 
  WHERE user_id = check_user_id AND is_active = true;
$$;

CREATE OR REPLACE FUNCTION public.has_role(check_user_id uuid, required_role text)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public', 'auth'
AS $$
  SELECT EXISTS (
    SELECT 1 
    FROM public.user_role_assignments 
    WHERE user_id = check_user_id 
    AND role::TEXT = required_role 
    AND is_active = true
  );
$$;

-- STEP 3: Create system settings with ID counters
INSERT INTO public.system_settings (key, value, description) 
VALUES (
  'id_counters',
  '{"student": 1, "faculty": 1, "staff": 1, "sub_admin": 1}',
  'Counters for generating custom user IDs'
) ON CONFLICT (key) DO NOTHING;

-- STEP 4: Create ID generation function
CREATE OR REPLACE FUNCTION public.generate_user_id(p_role user_role, p_branch branch_type DEFAULT NULL::branch_type, p_year integer DEFAULT NULL::integer)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  counter_key TEXT;
  current_counter INTEGER;
  new_id TEXT;
  settings JSONB;
BEGIN
  -- Get current counters
  SELECT value INTO settings FROM public.system_settings WHERE key = 'id_counters';
  
  CASE p_role
    WHEN 'student' THEN
      counter_key := 'student';
      current_counter := (settings->>counter_key)::INTEGER + 1;
      new_id := UPPER(p_branch::TEXT) || COALESCE(p_year, EXTRACT(YEAR FROM NOW())::INTEGER) || 'B' || LPAD(current_counter::TEXT, 4, '0');
    
    WHEN 'faculty' THEN
      counter_key := 'faculty';
      current_counter := (settings->>counter_key)::INTEGER + 1;
      new_id := 'FA' || UPPER(COALESCE(p_branch::TEXT, 'GEN')) || COALESCE(p_year, EXTRACT(YEAR FROM NOW())::INTEGER) || 'B' || LPAD(current_counter::TEXT, 4, '0');
    
    WHEN 'staff' THEN
      counter_key := 'staff';
      current_counter := (settings->>counter_key)::INTEGER + 1;
      new_id := 'SF' || UPPER(COALESCE(p_branch::TEXT, 'GEN')) || COALESCE(p_year, EXTRACT(YEAR FROM NOW())::INTEGER) || 'B' || LPAD(current_counter::TEXT, 4, '0');
    
    WHEN 'sub_admin' THEN
      counter_key := 'sub_admin';
      current_counter := (settings->>counter_key)::INTEGER + 1;
      new_id := 'SUBADMIN' || COALESCE(p_year, EXTRACT(YEAR FROM NOW())::INTEGER) || 'B' || LPAD(current_counter::TEXT, 4, '0');
    
    ELSE
      counter_key := 'staff';
      current_counter := (settings->>counter_key)::INTEGER + 1;
      new_id := 'USR' || COALESCE(p_year, EXTRACT(YEAR FROM NOW())::INTEGER) || 'B' || LPAD(current_counter::TEXT, 4, '0');
  END CASE;
  
  -- Update counter
  settings := jsonb_set(settings, ARRAY[counter_key], (current_counter)::TEXT::jsonb);
  UPDATE public.system_settings SET value = settings WHERE key = 'id_counters';
  
  RETURN new_id;
END;
$$;

-- STEP 5: Create user creation trigger function
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'auth'
AS $$
DECLARE
  user_role_val user_role;
  branch_val branch_type;
  year_val INTEGER;
  custom_id TEXT;
BEGIN
  -- Extract metadata
  user_role_val := COALESCE((NEW.raw_user_meta_data ->> 'role')::user_role, 'student');
  branch_val := (NEW.raw_user_meta_data ->> 'branch')::branch_type;
  year_val := (NEW.raw_user_meta_data ->> 'year')::INTEGER;
  
  -- Generate custom ID only if not provided in metadata
  custom_id := NEW.raw_user_meta_data ->> 'user_id_custom';
  IF custom_id IS NULL THEN
    custom_id := public.generate_user_id(user_role_val, branch_val, year_val);
  END IF;
  
  -- Insert into profiles
  INSERT INTO public.profiles (
    id, 
    user_id_custom, 
    email, 
    full_name, 
    role, 
    branch, 
    year,
    phone
  ) VALUES (
    NEW.id,
    custom_id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', 'User'),
    user_role_val,
    branch_val,
    year_val,
    NEW.raw_user_meta_data ->> 'phone'
  );
  
  -- Assign role
  INSERT INTO public.user_role_assignments (user_id, role, assigned_by)
  VALUES (NEW.id, user_role_val, NEW.id);
  
  RETURN NEW;
END;
$$;

-- STEP 6: Create the trigger
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- STEP 7: Create room management functions
CREATE OR REPLACE FUNCTION public.handle_room_allocation_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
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
$$;

-- Create room allocation trigger
DROP TRIGGER IF EXISTS room_allocation_changes ON public.room_allocations;
CREATE TRIGGER room_allocation_changes
  AFTER INSERT OR UPDATE OR DELETE ON public.room_allocations
  FOR EACH ROW EXECUTE FUNCTION public.handle_room_allocation_changes();

-- STEP 8: Create bulk room creation function
CREATE OR REPLACE FUNCTION public.bulk_create_rooms(p_hostel_block_id uuid, p_floors integer, p_rooms_per_floor integer, p_capacity integer DEFAULT 2)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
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

-- STEP 9: Create audit logging function
CREATE OR REPLACE FUNCTION public.log_action(p_action text, p_table_name text DEFAULT NULL::text, p_record_id text DEFAULT NULL::text, p_old_values jsonb DEFAULT NULL::jsonb, p_new_values jsonb DEFAULT NULL::jsonb)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'auth'
AS $$
BEGIN
  INSERT INTO public.audit_logs (
    user_id, action, table_name, record_id, old_values, new_values
  ) VALUES (
    auth.uid(), p_action, p_table_name, p_record_id, p_old_values, p_new_values
  );
END;
$$;

-- STEP 10: Create maintenance escalation function
CREATE OR REPLACE FUNCTION public.escalate_maintenance_issues()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  UPDATE public.maintenance_issues 
  SET status = 'escalated_warden',
      escalated_at = now(),
      updated_at = now()
  WHERE status = 'resolved' 
    AND student_confirmed_at IS NULL 
    AND resolved_at < (now() - interval '3 days');
    
  UPDATE public.maintenance_issues 
  SET status = 'escalated_head',
      updated_at = now()
  WHERE status = 'escalated_warden'
    AND escalated_at < (now() - interval '7 days');
END;
$$;