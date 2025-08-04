-- First, let's ensure we have the handle_new_user function that properly creates profiles
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'auth'
AS $function$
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
$function$

-- Create the trigger to automatically handle new users
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Ensure we have proper ID counter settings
INSERT INTO public.system_settings (key, value, description)
VALUES ('id_counters', '{"student": 1000, "faculty": 100, "staff": 100, "sub_admin": 10}', 'ID generation counters for different user types')
ON CONFLICT (key) DO NOTHING;