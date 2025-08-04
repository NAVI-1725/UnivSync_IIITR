-- Fix the user creation trigger to properly handle user_id_custom for all users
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
$function$;

-- Add foreign key constraints to course_registrations table if they don't exist
DO $$
BEGIN
  -- Add foreign key for student_id if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'fk_course_registrations_student' 
    AND table_name = 'course_registrations'
  ) THEN
    ALTER TABLE public.course_registrations 
    ADD CONSTRAINT fk_course_registrations_student 
    FOREIGN KEY (student_id) REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
  
  -- Add foreign key for course_id if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'fk_course_registrations_course' 
    AND table_name = 'course_registrations'
  ) THEN
    ALTER TABLE public.course_registrations 
    ADD CONSTRAINT fk_course_registrations_course 
    FOREIGN KEY (course_id) REFERENCES public.courses(id) ON DELETE CASCADE;
  END IF;
  
  -- Add foreign key for fa_approved_by if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'fk_course_registrations_fa_approved_by' 
    AND table_name = 'course_registrations'
  ) THEN
    ALTER TABLE public.course_registrations 
    ADD CONSTRAINT fk_course_registrations_fa_approved_by 
    FOREIGN KEY (fa_approved_by) REFERENCES auth.users(id) ON DELETE SET NULL;
  END IF;
  
  -- Add foreign key for hod_approved_by if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'fk_course_registrations_hod_approved_by' 
    AND table_name = 'course_registrations'
  ) THEN
    ALTER TABLE public.course_registrations 
    ADD CONSTRAINT fk_course_registrations_hod_approved_by 
    FOREIGN KEY (hod_approved_by) REFERENCES auth.users(id) ON DELETE SET NULL;
  END IF;
END $$;