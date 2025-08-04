-- 🔧 COMPLETE SYSTEM RESET & HIERARCHICAL USER SEEDING

-- Step 1: Nuclear cleanup - remove ALL users and data
DELETE FROM grades;
DELETE FROM attendance_records;
DELETE FROM course_registrations;
DELETE FROM exam_registrations;
DELETE FROM hall_tickets;
DELETE FROM leave_requests;
DELETE FROM leave_documents;
DELETE FROM leave_balances;
DELETE FROM fee_payments;
DELETE FROM student_fee_assignments;
DELETE FROM grievances;
DELETE FROM event_rsvps;
DELETE FROM maintenance_issues;
DELETE FROM room_allocations;
DELETE FROM audit_logs;
DELETE FROM grade_audit_log;
DELETE FROM auto_attendance_log;
DELETE FROM leave_request_history;
DELETE FROM user_role_assignments;
DELETE FROM faculty_advisor_assignments;
DELETE FROM course_faculty_assignments;
DELETE FROM hostel_staff_assignments;
UPDATE courses SET faculty_id = NULL, created_by = NULL;
DELETE FROM events;
DELETE FROM hostel_rooms;
DELETE FROM hostel_blocks;

-- Force delete all profiles and auth users
DELETE FROM profiles;

-- Use function to get all auth users and delete them
DO $$
DECLARE
    user_record RECORD;
BEGIN
    -- Delete all users from auth.users table
    FOR user_record IN SELECT id FROM auth.users LOOP
        DELETE FROM auth.users WHERE id = user_record.id;
    END LOOP;
END $$;

-- Step 2: Create Admin User First (to satisfy all foreign key constraints)
DO $$
DECLARE
    admin_id uuid := gen_random_uuid();
BEGIN
    INSERT INTO auth.users (
        id, instance_id, aud, role, email, encrypted_password, 
        email_confirmed_at, invited_at, confirmation_token, confirmation_sent_at,
        recovery_token, recovery_sent_at, email_change_token_new, email_change,
        email_change_sent_at, last_sign_in_at, raw_app_meta_data, raw_user_meta_data,
        is_super_admin, created_at, updated_at, phone, phone_confirmed_at,
        phone_change, phone_change_token, phone_change_sent_at, email_change_token_current,
        email_change_confirm_status, banned_until, reauthentication_token,
        reauthentication_sent_at, is_sso_user, deleted_at
    ) VALUES (
        admin_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
        'admin@iiitr.ac.in', crypt('Password@123', gen_salt('bf')),
        now(), now(), '', now(),
        '', now(), '', '',
        now(), now(), '{"provider":"email","providers":["email"]}',
        '{"full_name":"System Administrator","role":"admin","user_id_custom":"ADMIN"}',
        false, now(), now(), null, null,
        '', '', now(), '',
        0, null, '',
        now(), false, null
    );
    
    INSERT INTO profiles (id, user_id_custom, email, full_name, role)
    VALUES (admin_id, 'ADMIN', 'admin@iiitr.ac.in', 'System Administrator', 'admin');
    
    INSERT INTO user_role_assignments (user_id, role, assigned_by)
    VALUES (admin_id, 'admin', admin_id);
    
    RAISE NOTICE 'Created Admin with ID: %', admin_id;
END $$;

-- Step 3: Create Hostel Infrastructure (now that admin exists)
DO $$
DECLARE
    admin_id uuid;
    block_id uuid := gen_random_uuid();
    room_id uuid := gen_random_uuid();
BEGIN
    SELECT id INTO admin_id FROM profiles WHERE user_id_custom = 'ADMIN';
    
    INSERT INTO hostel_blocks (id, name, total_floors, rooms_per_floor, gender_type, created_by) 
    VALUES (block_id, 'Block A', 3, 20, 'mixed', admin_id);
    
    INSERT INTO hostel_rooms (id, hostel_block_id, room_number, floor_number, capacity, current_occupancy)
    VALUES (room_id, block_id, '101', 1, 2, 1);
    
    RAISE NOTICE 'Created hostel infrastructure';
END $$;

-- Step 4: Create Hierarchical Users
DO $$
DECLARE
    admin_id uuid;
    user_id uuid;
    block_id uuid;
BEGIN
    SELECT id INTO admin_id FROM profiles WHERE user_id_custom = 'ADMIN';
    SELECT id INTO block_id FROM hostel_blocks WHERE name = 'Block A';
    
    -- Sub Admin
    user_id := gen_random_uuid();
    INSERT INTO auth.users (
        id, instance_id, aud, role, email, encrypted_password, 
        email_confirmed_at, invited_at, confirmation_token, confirmation_sent_at,
        recovery_token, recovery_sent_at, email_change_token_new, email_change,
        email_change_sent_at, last_sign_in_at, raw_app_meta_data, raw_user_meta_data,
        is_super_admin, created_at, updated_at, phone, phone_confirmed_at,
        phone_change, phone_change_token, phone_change_sent_at, email_change_token_current,
        email_change_confirm_status, banned_until, reauthentication_token,
        reauthentication_sent_at, is_sso_user, deleted_at
    ) VALUES (
        user_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
        'subadmin@iiitr.ac.in', crypt('Password@123', gen_salt('bf')),
        now(), now(), '', now(), '', now(), '', '', now(), now(), 
        '{"provider":"email","providers":["email"]}',
        '{"full_name":"Sub Administrator","role":"sub_admin","user_id_custom":"SUBADMIN001"}',
        false, now(), now(), null, null, '', '', now(), '', 0, null, '', now(), false, null
    );
    INSERT INTO profiles (id, user_id_custom, email, full_name, role)
    VALUES (user_id, 'SUBADMIN001', 'subadmin@iiitr.ac.in', 'Sub Administrator', 'sub_admin');
    INSERT INTO user_role_assignments (user_id, role, assigned_by) VALUES (user_id, 'sub_admin', admin_id);
    
    -- Dean
    user_id := gen_random_uuid();
    INSERT INTO auth.users (
        id, instance_id, aud, role, email, encrypted_password, 
        email_confirmed_at, invited_at, confirmation_token, confirmation_sent_at,
        recovery_token, recovery_sent_at, email_change_token_new, email_change,
        email_change_sent_at, last_sign_in_at, raw_app_meta_data, raw_user_meta_data,
        is_super_admin, created_at, updated_at, phone, phone_confirmed_at,
        phone_change, phone_change_token, phone_change_sent_at, email_change_token_current,
        email_change_confirm_status, banned_until, reauthentication_token,
        reauthentication_sent_at, is_sso_user, deleted_at
    ) VALUES (
        user_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
        'dean@iiitr.ac.in', crypt('Password@123', gen_salt('bf')),
        now(), now(), '', now(), '', now(), '', '', now(), now(), 
        '{"provider":"email","providers":["email"]}',
        '{"full_name":"Academic Dean","role":"dean","user_id_custom":"DEAN001"}',
        false, now(), now(), null, null, '', '', now(), '', 0, null, '', now(), false, null
    );
    INSERT INTO profiles (id, user_id_custom, email, full_name, role)
    VALUES (user_id, 'DEAN001', 'dean@iiitr.ac.in', 'Academic Dean', 'dean');
    INSERT INTO user_role_assignments (user_id, role, assigned_by) VALUES (user_id, 'dean', admin_id);
    
    -- HOD CS
    user_id := gen_random_uuid();
    INSERT INTO auth.users (
        id, instance_id, aud, role, email, encrypted_password, 
        email_confirmed_at, invited_at, confirmation_token, confirmation_sent_at,
        recovery_token, recovery_sent_at, email_change_token_new, email_change,
        email_change_sent_at, last_sign_in_at, raw_app_meta_data, raw_user_meta_data,
        is_super_admin, created_at, updated_at, phone, phone_confirmed_at,
        phone_change, phone_change_token, phone_change_sent_at, email_change_token_current,
        email_change_confirm_status, banned_until, reauthentication_token,
        reauthentication_sent_at, is_sso_user, deleted_at
    ) VALUES (
        user_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
        'hod.cs@iiitr.ac.in', crypt('Password@123', gen_salt('bf')),
        now(), now(), '', now(), '', now(), '', '', now(), now(), 
        '{"provider":"email","providers":["email"]}',
        '{"full_name":"Head of Computer Science","role":"hod","user_id_custom":"HOD.CS001","branch":"cs"}',
        false, now(), now(), null, null, '', '', now(), '', 0, null, '', now(), false, null
    );
    INSERT INTO profiles (id, user_id_custom, email, full_name, role, branch)
    VALUES (user_id, 'HOD.CS001', 'hod.cs@iiitr.ac.in', 'Head of Computer Science', 'hod', 'cs');
    INSERT INTO user_role_assignments (user_id, role, assigned_by) VALUES (user_id, 'hod', admin_id);
    
    -- Faculty Advisor
    user_id := gen_random_uuid();
    INSERT INTO auth.users (
        id, instance_id, aud, role, email, encrypted_password, 
        email_confirmed_at, invited_at, confirmation_token, confirmation_sent_at,
        recovery_token, recovery_sent_at, email_change_token_new, email_change,
        email_change_sent_at, last_sign_in_at, raw_app_meta_data, raw_user_meta_data,
        is_super_admin, created_at, updated_at, phone, phone_confirmed_at,
        phone_change, phone_change_token, phone_change_sent_at, email_change_token_current,
        email_change_confirm_status, banned_until, reauthentication_token,
        reauthentication_sent_at, is_sso_user, deleted_at
    ) VALUES (
        user_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
        'fa.cs2022@iiitr.ac.in', crypt('Password@123', gen_salt('bf')),
        now(), now(), '', now(), '', now(), '', '', now(), now(), 
        '{"provider":"email","providers":["email"]}',
        '{"full_name":"Faculty Advisor CS 2022","role":"faculty","user_id_custom":"FA.CS2022.001","branch":"cs"}',
        false, now(), now(), null, null, '', '', now(), '', 0, null, '', now(), false, null
    );
    INSERT INTO profiles (id, user_id_custom, email, full_name, role, branch)
    VALUES (user_id, 'FA.CS2022.001', 'fa.cs2022@iiitr.ac.in', 'Faculty Advisor CS 2022', 'faculty', 'cs');
    INSERT INTO user_role_assignments (user_id, role, assigned_by) VALUES (user_id, 'faculty', admin_id);
    INSERT INTO faculty_advisor_assignments (faculty_id, branch, joining_year, assigned_by)
    VALUES (user_id, 'cs', 2022, admin_id);
    
    -- Regular Faculty
    user_id := gen_random_uuid();
    INSERT INTO auth.users (
        id, instance_id, aud, role, email, encrypted_password, 
        email_confirmed_at, invited_at, confirmation_token, confirmation_sent_at,
        recovery_token, recovery_sent_at, email_change_token_new, email_change,
        email_change_sent_at, last_sign_in_at, raw_app_meta_data, raw_user_meta_data,
        is_super_admin, created_at, updated_at, phone, phone_confirmed_at,
        phone_change, phone_change_token, phone_change_sent_at, email_change_token_current,
        email_change_confirm_status, banned_until, reauthentication_token,
        reauthentication_sent_at, is_sso_user, deleted_at
    ) VALUES (
        user_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
        'faculty.cs@iiitr.ac.in', crypt('Password@123', gen_salt('bf')),
        now(), now(), '', now(), '', now(), '', '', now(), now(), 
        '{"provider":"email","providers":["email"]}',
        '{"full_name":"Computer Science Faculty","role":"faculty","user_id_custom":"FACULTY.CS001","branch":"cs"}',
        false, now(), now(), null, null, '', '', now(), '', 0, null, '', now(), false, null
    );
    INSERT INTO profiles (id, user_id_custom, email, full_name, role, branch)
    VALUES (user_id, 'FACULTY.CS001', 'faculty.cs@iiitr.ac.in', 'Computer Science Faculty', 'faculty', 'cs');
    INSERT INTO user_role_assignments (user_id, role, assigned_by) VALUES (user_id, 'faculty', admin_id);
    
    -- Hostel Warden
    user_id := gen_random_uuid();
    INSERT INTO auth.users (
        id, instance_id, aud, role, email, encrypted_password, 
        email_confirmed_at, invited_at, confirmation_token, confirmation_sent_at,
        recovery_token, recovery_sent_at, email_change_token_new, email_change,
        email_change_sent_at, last_sign_in_at, raw_app_meta_data, raw_user_meta_data,
        is_super_admin, created_at, updated_at, phone, phone_confirmed_at,
        phone_change, phone_change_token, phone_change_sent_at, email_change_token_current,
        email_change_confirm_status, banned_until, reauthentication_token,
        reauthentication_sent_at, is_sso_user, deleted_at
    ) VALUES (
        user_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
        'warden.blocka@iiitr.ac.in', crypt('Password@123', gen_salt('bf')),
        now(), now(), '', now(), '', now(), '', '', now(), now(), 
        '{"provider":"email","providers":["email"]}',
        '{"full_name":"Hostel Block A Warden","role":"hostel_warden","user_id_custom":"WARDEN.A001"}',
        false, now(), now(), null, null, '', '', now(), '', 0, null, '', now(), false, null
    );
    INSERT INTO profiles (id, user_id_custom, email, full_name, role)
    VALUES (user_id, 'WARDEN.A001', 'warden.blocka@iiitr.ac.in', 'Hostel Block A Warden', 'hostel_warden');
    INSERT INTO user_role_assignments (user_id, role, assigned_by) VALUES (user_id, 'hostel_warden', admin_id);
    INSERT INTO hostel_staff_assignments (staff_id, hostel_block_id, role_type, is_head_warden, assigned_by)
    VALUES (user_id, block_id, 'warden', true, admin_id);
    
    -- Attender
    user_id := gen_random_uuid();
    INSERT INTO auth.users (
        id, instance_id, aud, role, email, encrypted_password, 
        email_confirmed_at, invited_at, confirmation_token, confirmation_sent_at,
        recovery_token, recovery_sent_at, email_change_token_new, email_change,
        email_change_sent_at, last_sign_in_at, raw_app_meta_data, raw_user_meta_data,
        is_super_admin, created_at, updated_at, phone, phone_confirmed_at,
        phone_change, phone_change_token, phone_change_sent_at, email_change_token_current,
        email_change_confirm_status, banned_until, reauthentication_token,
        reauthentication_sent_at, is_sso_user, deleted_at
    ) VALUES (
        user_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
        'attender@iiitr.ac.in', crypt('Password@123', gen_salt('bf')),
        now(), now(), '', now(), '', now(), '', '', now(), now(), 
        '{"provider":"email","providers":["email"]}',
        '{"full_name":"Hostel Attender","role":"attender","user_id_custom":"ATTENDER001"}',
        false, now(), now(), null, null, '', '', now(), '', 0, null, '', now(), false, null
    );
    INSERT INTO profiles (id, user_id_custom, email, full_name, role)
    VALUES (user_id, 'ATTENDER001', 'attender@iiitr.ac.in', 'Hostel Attender', 'attender');
    INSERT INTO user_role_assignments (user_id, role, assigned_by) VALUES (user_id, 'attender', admin_id);
    INSERT INTO hostel_staff_assignments (staff_id, hostel_block_id, role_type, is_head_warden, assigned_by)
    VALUES (user_id, block_id, 'attender', false, admin_id);
    
    -- Staff
    user_id := gen_random_uuid();
    INSERT INTO auth.users (
        id, instance_id, aud, role, email, encrypted_password, 
        email_confirmed_at, invited_at, confirmation_token, confirmation_sent_at,
        recovery_token, recovery_sent_at, email_change_token_new, email_change,
        email_change_sent_at, last_sign_in_at, raw_app_meta_data, raw_user_meta_data,
        is_super_admin, created_at, updated_at, phone, phone_confirmed_at,
        phone_change, phone_change_token, phone_change_sent_at, email_change_token_current,
        email_change_confirm_status, banned_until, reauthentication_token,
        reauthentication_sent_at, is_sso_user, deleted_at
    ) VALUES (
        user_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
        'staff@iiitr.ac.in', crypt('Password@123', gen_salt('bf')),
        now(), now(), '', now(), '', now(), '', '', now(), now(), 
        '{"provider":"email","providers":["email"]}',
        '{"full_name":"Administrative Staff","role":"staff","user_id_custom":"STAFF001"}',
        false, now(), now(), null, null, '', '', now(), '', 0, null, '', now(), false, null
    );
    INSERT INTO profiles (id, user_id_custom, email, full_name, role)
    VALUES (user_id, 'STAFF001', 'staff@iiitr.ac.in', 'Administrative Staff', 'staff');
    INSERT INTO user_role_assignments (user_id, role, assigned_by) VALUES (user_id, 'staff', admin_id);
    
    -- Student
    user_id := gen_random_uuid();
    INSERT INTO auth.users (
        id, instance_id, aud, role, email, encrypted_password, 
        email_confirmed_at, invited_at, confirmation_token, confirmation_sent_at,
        recovery_token, recovery_sent_at, email_change_token_new, email_change,
        email_change_sent_at, last_sign_in_at, raw_app_meta_data, raw_user_meta_data,
        is_super_admin, created_at, updated_at, phone, phone_confirmed_at,
        phone_change, phone_change_token, phone_change_sent_at, email_change_token_current,
        email_change_confirm_status, banned_until, reauthentication_token,
        reauthentication_sent_at, is_sso_user, deleted_at
    ) VALUES (
        user_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
        'cs22b1001@iiitr.ac.in', crypt('Password@123', gen_salt('bf')),
        now(), now(), '', now(), '', now(), '', '', now(), now(), 
        '{"provider":"email","providers":["email"]}',
        '{"full_name":"Student Computer Science","role":"student","user_id_custom":"CS22B1001","branch":"cs","joining_year":2022}',
        false, now(), now(), null, null, '', '', now(), '', 0, null, '', now(), false, null
    );
    INSERT INTO profiles (id, user_id_custom, email, full_name, role, branch, joining_year)
    VALUES (user_id, 'CS22B1001', 'cs22b1001@iiitr.ac.in', 'Student Computer Science', 'student', 'cs', 2022);
    INSERT INTO user_role_assignments (user_id, role, assigned_by) VALUES (user_id, 'student', admin_id);
    
    RAISE NOTICE '🎉 SUCCESS: Created complete hierarchical user system!';
    RAISE NOTICE '📊 Total: 10 users with proper relationships and mappings';
    RAISE NOTICE '🔑 All passwords: Password@123';
END $$;