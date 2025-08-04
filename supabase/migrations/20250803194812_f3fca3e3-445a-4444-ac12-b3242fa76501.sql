-- First, let's add a policy to allow anonymous users to read profiles for demo purposes
CREATE POLICY "Allow anonymous users to read profiles for demo" 
ON public.profiles 
FOR SELECT 
TO anon 
USING (true);

-- Now let's create the missing demo users to have all 10 roles
-- We need: Admin, Sub Admin, Faculty, Dean, HoD, FA (Faculty Advisor), Student, Staff, Warden, Attender

-- Insert additional demo users to complete the set
INSERT INTO auth.users (
  id,
  instance_id,
  email,
  encrypted_password,
  email_confirmed_at,
  created_at,
  updated_at,
  raw_app_meta_data,
  raw_user_meta_data,
  is_super_admin,
  role,
  aud
) VALUES 
  (
    gen_random_uuid(),
    '00000000-0000-0000-0000-000000000000',
    'faculty.advisor@univsync.com',
    crypt('Password@123', gen_salt('bf')),
    now(),
    now(),
    now(),
    '{"provider": "email", "providers": ["email"]}',
    '{"role": "faculty", "full_name": "Test Faculty Advisor"}',
    false,
    'authenticated',
    'authenticated'
  ),
  (
    gen_random_uuid(),
    '00000000-0000-0000-0000-000000000000',
    'staff@univsync.com',
    crypt('Password@123', gen_salt('bf')),
    now(),
    now(),
    now(),
    '{"provider": "email", "providers": ["email"]}',
    '{"role": "staff", "full_name": "Test Staff"}',
    false,
    'authenticated',
    'authenticated'
  ),
  (
    gen_random_uuid(),
    '00000000-0000-0000-0000-000000000000',
    'warden@univsync.com',
    crypt('Password@123', gen_salt('bf')),
    now(),
    now(),
    now(),
    '{"provider": "email", "providers": ["email"]}',
    '{"role": "hostel_warden", "full_name": "Test Warden"}',
    false,
    'authenticated',
    'authenticated'
  ),
  (
    gen_random_uuid(),
    '00000000-0000-0000-0000-000000000000',
    'attender@univsync.com',
    crypt('Password@123', gen_salt('bf')),
    now(),
    now(),
    now(),
    '{"provider": "email", "providers": ["email"]}',
    '{"role": "attender", "full_name": "Test Attender"}',
    false,
    'authenticated',
    'authenticated'
  )
ON CONFLICT (email) DO NOTHING;

-- Insert corresponding profiles for the new users
INSERT INTO public.profiles (
  id,
  user_id_custom,
  email,
  full_name,
  role
) 
SELECT 
  au.id,
  CASE 
    WHEN au.email = 'faculty.advisor@univsync.com' THEN 'FAGEN2025B1002'
    WHEN au.email = 'staff@univsync.com' THEN 'SFGEN2025B1001'
    WHEN au.email = 'warden@univsync.com' THEN 'USR2025B1005'
    WHEN au.email = 'attender@univsync.com' THEN 'USR2025B1006'
  END,
  au.email,
  au.raw_user_meta_data->>'full_name',
  CASE 
    WHEN au.email = 'faculty.advisor@univsync.com' THEN 'faculty'::user_role
    WHEN au.email = 'staff@univsync.com' THEN 'staff'::user_role
    WHEN au.email = 'warden@univsync.com' THEN 'hostel_warden'::user_role
    WHEN au.email = 'attender@univsync.com' THEN 'attender'::user_role
  END
FROM auth.users au
WHERE au.email IN ('faculty.advisor@univsync.com', 'staff@univsync.com', 'warden@univsync.com', 'attender@univsync.com')
  AND NOT EXISTS (
    SELECT 1 FROM public.profiles p WHERE p.email = au.email
  );

-- Also insert role assignments for the new users
INSERT INTO public.user_role_assignments (user_id, role, assigned_by, is_active)
SELECT 
  au.id,
  CASE 
    WHEN au.email = 'faculty.advisor@univsync.com' THEN 'faculty'::user_role
    WHEN au.email = 'staff@univsync.com' THEN 'staff'::user_role
    WHEN au.email = 'warden@univsync.com' THEN 'hostel_warden'::user_role
    WHEN au.email = 'attender@univsync.com' THEN 'attender'::user_role
  END,
  au.id,
  true
FROM auth.users au
WHERE au.email IN ('faculty.advisor@univsync.com', 'staff@univsync.com', 'warden@univsync.com', 'attender@univsync.com')
  AND NOT EXISTS (
    SELECT 1 FROM public.user_role_assignments ura WHERE ura.user_id = au.id
  );