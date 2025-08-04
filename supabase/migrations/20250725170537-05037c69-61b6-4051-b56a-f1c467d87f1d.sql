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

-- Create all demo users with proper user_id_custom values
DO $$
DECLARE
  auth_user_id UUID;
  demo_users JSONB := '[
    {"email": "admin@iiitr.ac.in", "password": "NK007G2FAL420SIC", "user_id_custom": "ADMIN", "full_name": "Super Administrator", "role": "admin"},
    {"email": "student@univsync.com", "password": "Student@123", "user_id_custom": "CS25B1001", "full_name": "Test Student", "role": "student", "branch": "cse", "year": 2025},
    {"email": "faculty@univsync.com", "password": "Faculty@123", "user_id_custom": "FACSE25B0001", "full_name": "Test Faculty", "role": "faculty", "branch": "cse", "year": 2025},
    {"email": "subadmin@univsync.com", "password": "SubAdmin@123", "user_id_custom": "SUBADMIN25B0001", "full_name": "Test Sub Admin", "role": "sub_admin"},
    {"email": "hod@univsync.com", "password": "Hod@123", "user_id_custom": "HODCSE25B0001", "full_name": "Test HoD", "role": "hod", "branch": "cse", "year": 2025},
    {"email": "dean@univsync.com", "password": "Dean@123", "user_id_custom": "DEAN25B0001", "full_name": "Test Dean", "role": "dean"}
  ]'::jsonb;
  user_data JSONB;
BEGIN
  FOR user_data IN SELECT * FROM jsonb_array_elements(demo_users)
  LOOP
    -- Check if user already exists
    IF NOT EXISTS (SELECT 1 FROM auth.users WHERE email = user_data->>'email') THEN
      -- Insert into auth.users with proper metadata
      INSERT INTO auth.users (
        instance_id,
        id,
        aud,
        role,
        email,
        encrypted_password,
        email_confirmed_at,
        recovery_sent_at,
        last_sign_in_at,
        raw_app_meta_data,
        raw_user_meta_data,
        created_at,
        updated_at,
        confirmation_token,
        email_change,
        email_change_token_new,
        recovery_token
      ) VALUES (
        '00000000-0000-0000-0000-000000000000'::uuid,
        gen_random_uuid(),
        'authenticated',
        'authenticated',
        user_data->>'email',
        crypt(user_data->>'password', gen_salt('bf')),
        now(),
        now(),
        now(),
        '{"provider":"email","providers":["email"]}'::jsonb,
        jsonb_build_object(
          'user_id_custom', user_data->>'user_id_custom',
          'full_name', user_data->>'full_name',
          'role', user_data->>'role',
          'branch', user_data->>'branch',
          'year', (user_data->>'year')::integer
        ),
        now(),
        now(),
        '',
        '',
        '',
        ''
      ) RETURNING id INTO auth_user_id;
      
      -- Insert profile manually (trigger should handle this, but let's be sure)
      INSERT INTO public.profiles (
        id,
        user_id_custom,
        email,
        full_name,
        role,
        branch,
        year,
        is_active
      ) VALUES (
        auth_user_id,
        user_data->>'user_id_custom',
        user_data->>'email',
        user_data->>'full_name',
        (user_data->>'role')::user_role,
        (user_data->>'branch')::branch_type,
        (user_data->>'year')::integer,
        true
      ) ON CONFLICT (id) DO NOTHING;
      
      -- Insert role assignment
      INSERT INTO public.user_role_assignments (
        user_id,
        role,
        assigned_by,
        is_active
      ) VALUES (
        auth_user_id,
        (user_data->>'role')::user_role,
        auth_user_id,
        true
      ) ON CONFLICT DO NOTHING;
      
      RAISE NOTICE 'Created user: % with ID: %', user_data->>'email', user_data->>'user_id_custom';
    ELSE
      RAISE NOTICE 'User already exists: %', user_data->>'email';
    END IF;
  END LOOP;
END $$;

-- Add foreign key constraints to course_registrations table
ALTER TABLE public.course_registrations 
ADD CONSTRAINT fk_course_registrations_student 
FOREIGN KEY (student_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE public.course_registrations 
ADD CONSTRAINT fk_course_registrations_course 
FOREIGN KEY (course_id) REFERENCES public.courses(id) ON DELETE CASCADE;

ALTER TABLE public.course_registrations 
ADD CONSTRAINT fk_course_registrations_fa_approved_by 
FOREIGN KEY (fa_approved_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.course_registrations 
ADD CONSTRAINT fk_course_registrations_hod_approved_by 
FOREIGN KEY (hod_approved_by) REFERENCES auth.users(id) ON DELETE SET NULL;