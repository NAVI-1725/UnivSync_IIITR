-- 🔐 CREATE SUPER ADMIN AND ALL DEMO USERS
DO $$
DECLARE
  admin_user_id UUID;
  student_user_id UUID;
  faculty_user_id UUID;
  subadmin_user_id UUID;
  hod_user_id UUID;
  dean_user_id UUID;
BEGIN
  -- ===== SUPER ADMIN =====
  admin_user_id := gen_random_uuid();
  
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
  ) ON CONFLICT (email) DO NOTHING;
  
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
  ) ON CONFLICT (id) DO UPDATE SET
    user_id_custom = 'ADMIN',
    full_name = 'Super Administrator',
    role = 'admin',
    is_active = true;
  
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
  ) ON CONFLICT (user_id, role) DO UPDATE SET is_active = true;
  
  -- ===== DEMO STUDENT =====
  student_user_id := gen_random_uuid();
  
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
    student_user_id,
    'authenticated',
    'authenticated',
    'student@univsync.com',
    crypt('Student@123', gen_salt('bf')),
    now(),
    '{"provider": "email", "providers": ["email"]}',
    '{"full_name": "Test Student", "role": "student"}',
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
  ) ON CONFLICT (email) DO NOTHING;
  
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
    student_user_id,
    'CS22B1001',
    'student@univsync.com',
    'Test Student',
    'student',
    'cs',
    2022,
    true
  ) ON CONFLICT (id) DO UPDATE SET
    user_id_custom = 'CS22B1001',
    full_name = 'Test Student',
    role = 'student',
    branch = 'cs',
    year = 2022,
    is_active = true;
  
  INSERT INTO public.user_role_assignments (
    user_id,
    role,
    assigned_by,
    is_active
  ) VALUES (
    student_user_id,
    'student',
    admin_user_id,
    true
  ) ON CONFLICT (user_id, role) DO UPDATE SET is_active = true;
  
  -- ===== DEMO FACULTY =====
  faculty_user_id := gen_random_uuid();
  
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
    faculty_user_id,
    'authenticated',
    'authenticated',
    'faculty@univsync.com',
    crypt('Faculty@123', gen_salt('bf')),
    now(),
    '{"provider": "email", "providers": ["email"]}',
    '{"full_name": "Test Faculty", "role": "faculty"}',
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
  ) ON CONFLICT (email) DO NOTHING;
  
  INSERT INTO public.profiles (
    id,
    user_id_custom,
    email,
    full_name,
    role,
    branch,
    is_active
  ) VALUES (
    faculty_user_id,
    'FAC001',
    'faculty@univsync.com',
    'Test Faculty',
    'faculty',
    'cs',
    true
  ) ON CONFLICT (id) DO UPDATE SET
    user_id_custom = 'FAC001',
    full_name = 'Test Faculty',
    role = 'faculty',
    branch = 'cs',
    is_active = true;
  
  INSERT INTO public.user_role_assignments (
    user_id,
    role,
    assigned_by,
    is_active
  ) VALUES (
    faculty_user_id,
    'faculty',
    admin_user_id,
    true
  ) ON CONFLICT (user_id, role) DO UPDATE SET is_active = true;
  
  -- ===== DEMO SUB ADMIN =====
  subadmin_user_id := gen_random_uuid();
  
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
    subadmin_user_id,
    'authenticated',
    'authenticated',
    'subadmin@univsync.com',
    crypt('SubAdmin@123', gen_salt('bf')),
    now(),
    '{"provider": "email", "providers": ["email"]}',
    '{"full_name": "Test Sub Admin", "role": "sub_admin"}',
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
  ) ON CONFLICT (email) DO NOTHING;
  
  INSERT INTO public.profiles (
    id,
    user_id_custom,
    email,
    full_name,
    role,
    is_active
  ) VALUES (
    subadmin_user_id,
    'SUBADMIN001',
    'subadmin@univsync.com',
    'Test Sub Admin',
    'sub_admin',
    true
  ) ON CONFLICT (id) DO UPDATE SET
    user_id_custom = 'SUBADMIN001',
    full_name = 'Test Sub Admin',
    role = 'sub_admin',
    is_active = true;
  
  INSERT INTO public.user_role_assignments (
    user_id,
    role,
    assigned_by,
    is_active
  ) VALUES (
    subadmin_user_id,
    'sub_admin',
    admin_user_id,
    true
  ) ON CONFLICT (user_id, role) DO UPDATE SET is_active = true;
  
  -- ===== DEMO HOD =====
  hod_user_id := gen_random_uuid();
  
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
    hod_user_id,
    'authenticated',
    'authenticated',
    'hod@univsync.com',
    crypt('Hod@123', gen_salt('bf')),
    now(),
    '{"provider": "email", "providers": ["email"]}',
    '{"full_name": "Test HoD", "role": "hod"}',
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
  ) ON CONFLICT (email) DO NOTHING;
  
  INSERT INTO public.profiles (
    id,
    user_id_custom,
    email,
    full_name,
    role,
    branch,
    is_active
  ) VALUES (
    hod_user_id,
    'HOD001',
    'hod@univsync.com',
    'Test HoD',
    'hod',
    'cs',
    true
  ) ON CONFLICT (id) DO UPDATE SET
    user_id_custom = 'HOD001',
    full_name = 'Test HoD',
    role = 'hod',
    branch = 'cs',
    is_active = true;
  
  INSERT INTO public.user_role_assignments (
    user_id,
    role,
    assigned_by,
    is_active
  ) VALUES (
    hod_user_id,
    'hod',
    admin_user_id,
    true
  ) ON CONFLICT (user_id, role) DO UPDATE SET is_active = true;
  
  -- ===== DEMO DEAN =====
  dean_user_id := gen_random_uuid();
  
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
    dean_user_id,
    'authenticated',
    'authenticated',
    'dean@univsync.com',
    crypt('Dean@123', gen_salt('bf')),
    now(),
    '{"provider": "email", "providers": ["email"]}',
    '{"full_name": "Test Dean", "role": "dean"}',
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
  ) ON CONFLICT (email) DO NOTHING;
  
  INSERT INTO public.profiles (
    id,
    user_id_custom,
    email,
    full_name,
    role,
    is_active
  ) VALUES (
    dean_user_id,
    'DEAN001',
    'dean@univsync.com',
    'Test Dean',
    'dean',
    true
  ) ON CONFLICT (id) DO UPDATE SET
    user_id_custom = 'DEAN001',
    full_name = 'Test Dean',
    role = 'dean',
    is_active = true;
  
  INSERT INTO public.user_role_assignments (
    user_id,
    role,
    assigned_by,
    is_active
  ) VALUES (
    dean_user_id,
    'dean',
    admin_user_id,
    true
  ) ON CONFLICT (user_id, role) DO UPDATE SET is_active = true;
  
  RAISE NOTICE 'All demo users created successfully!';
END $$;