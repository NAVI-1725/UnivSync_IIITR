-- Update the handle_new_user function to auto-generate IIITR emails
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER 
SET search_path = public
AS $$
DECLARE
  user_role_val user_role;
  branch_val branch_type;
  year_val INTEGER;
  custom_id TEXT;
  auto_email TEXT;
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
  
  -- Generate IIITR email if not admin
  IF custom_id = 'ADMIN' THEN
    auto_email := COALESCE(NEW.email, 'admin@iiitr.ac.in');
  ELSE
    auto_email := COALESCE(NEW.email, LOWER(custom_id) || '@iiitr.ac.in');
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
    phone,
    gender
  ) VALUES (
    NEW.id,
    custom_id,
    auto_email,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', 'User'),
    user_role_val,
    branch_val,
    year_val,
    NEW.raw_user_meta_data ->> 'phone',
    NEW.raw_user_meta_data ->> 'gender'
  );
  
  -- Assign role
  INSERT INTO public.user_role_assignments (user_id, role, assigned_by)
  VALUES (NEW.id, user_role_val, NEW.id);
  
  RETURN NEW;
END;
$$;