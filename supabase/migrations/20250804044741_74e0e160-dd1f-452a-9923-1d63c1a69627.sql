-- Create test student for CS 2022 to test Faculty Advisor functionality
INSERT INTO auth.users (
  id, 
  email,
  encrypted_password,
  email_confirmed_at,
  created_at,
  updated_at,
  raw_user_meta_data
) VALUES (
  gen_random_uuid(),
  'cs2022test@iiitr.ac.in',
  crypt('testpassword', gen_salt('bf')),
  now(),
  now(),
  now(),
  '{"role": "student", "branch": "cs", "year": 2022, "full_name": "Test CS 2022 Student", "gender": "Male"}'::jsonb
) ON CONFLICT (email) DO NOTHING
RETURNING id;

-- Get the user ID for the profile creation
DO $$
DECLARE
    test_user_id uuid;
BEGIN
    -- Get the user ID
    SELECT id INTO test_user_id FROM auth.users WHERE email = 'cs2022test@iiitr.ac.in';
    
    -- Create the profile if user exists
    IF test_user_id IS NOT NULL THEN
        INSERT INTO public.profiles (
          id,
          user_id_custom,
          email,
          full_name,
          role,
          branch,
          year,
          joining_year,
          gender,
          is_active
        ) VALUES (
          test_user_id,
          'CS2022B0001',
          'cs2022test@iiitr.ac.in',
          'Test CS 2022 Student',
          'student',
          'cs',
          1, -- current year (1st year based on 2022 joining)
          2022,
          'Male',
          true
        ) ON CONFLICT (id) DO NOTHING;

        -- Assign student role
        INSERT INTO public.user_role_assignments (
          user_id,
          role,
          assigned_by
        ) VALUES (
          test_user_id,
          'student',
          (SELECT id FROM auth.users WHERE email = 'admin@iiitr.ac.in' LIMIT 1)
        ) ON CONFLICT (user_id, role) DO NOTHING;
    END IF;
END $$;