-- 🔁 Step 1: DELETE ALL EXISTING DATA IN CORRECT ORDER
-- Clear all tables that reference users first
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

-- Clear assignment tables
DELETE FROM user_role_assignments;
DELETE FROM faculty_advisor_assignments;
DELETE FROM course_faculty_assignments;
DELETE FROM hostel_staff_assignments;

-- Clear courses that reference faculty
UPDATE courses SET faculty_id = NULL, created_by = NULL;

-- Clear events
DELETE FROM events;

-- Clear hostel rooms and blocks
DELETE FROM hostel_rooms;
DELETE FROM hostel_blocks;

-- Now clear profiles and users
DELETE FROM profiles;
DELETE FROM auth.users;

-- 🧬 Step 2: CREATE FRESH USERS WITH PROPER HIERARCHY

-- Create hostel block first (needed for warden/attender assignments)
INSERT INTO hostel_blocks (id, name, total_floors, rooms_per_floor, gender_type, created_by) 
VALUES ('11111111-1111-1111-1111-111111111111', 'Block A', 3, 20, 'mixed', '10000000-1000-1000-1000-100000000001');

-- Create hostel room for student
INSERT INTO hostel_rooms (id, hostel_block_id, room_number, floor_number, capacity, current_occupancy)
VALUES ('22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', '101', 1, 2, 1);

-- 🧬 CREATE USERS WITH AUTH.USERS (using SQL functions)

-- 1. Admin
DO $$
DECLARE
    admin_id uuid := '10000000-1000-1000-1000-100000000001';
BEGIN
    -- Insert into auth.users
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
    
    -- Insert into profiles
    INSERT INTO profiles (id, user_id_custom, email, full_name, role)
    VALUES (admin_id, 'ADMIN', 'admin@iiitr.ac.in', 'System Administrator', 'admin');
    
    -- Assign role
    INSERT INTO user_role_assignments (user_id, role, assigned_by)
    VALUES (admin_id, 'admin', admin_id);
END $$;

-- 2. Sub Admin
DO $$
DECLARE
    subadmin_id uuid := '10000000-1000-1000-1000-100000000002';
    admin_id uuid := '10000000-1000-1000-1000-100000000001';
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
        subadmin_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
        'subadmin@iiitr.ac.in', crypt('Password@123', gen_salt('bf')),
        now(), now(), '', now(),
        '', now(), '', '',
        now(), now(), '{"provider":"email","providers":["email"]}',
        '{"full_name":"Sub Administrator","role":"sub_admin","user_id_custom":"SUBADMIN001"}',
        false, now(), now(), null, null,
        '', '', now(), '',
        0, null, '',
        now(), false, null
    );
    
    INSERT INTO profiles (id, user_id_custom, email, full_name, role)
    VALUES (subadmin_id, 'SUBADMIN001', 'subadmin@iiitr.ac.in', 'Sub Administrator', 'sub_admin');
    
    INSERT INTO user_role_assignments (user_id, role, assigned_by)
    VALUES (subadmin_id, 'sub_admin', admin_id);
END $$;

-- 3. Dean
DO $$
DECLARE
    dean_id uuid := '10000000-1000-1000-1000-100000000003';
    admin_id uuid := '10000000-1000-1000-1000-100000000001';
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
        dean_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
        'dean.acad@iiitr.ac.in', crypt('Password@123', gen_salt('bf')),
        now(), now(), '', now(),
        '', now(), '', '',
        now(), now(), '{"provider":"email","providers":["email"]}',
        '{"full_name":"Dean of Academics","role":"dean","user_id_custom":"DEAN001"}',
        false, now(), now(), null, null,
        '', '', now(), '',
        0, null, '',
        now(), false, null
    );
    
    INSERT INTO profiles (id, user_id_custom, email, full_name, role)
    VALUES (dean_id, 'DEAN001', 'dean.acad@iiitr.ac.in', 'Dean of Academics', 'dean');
    
    INSERT INTO user_role_assignments (user_id, role, assigned_by)
    VALUES (dean_id, 'dean', admin_id);
END $$;

-- 4. HOD (CSE)
DO $$
DECLARE
    hod_id uuid := '10000000-1000-1000-1000-100000000004';
    admin_id uuid := '10000000-1000-1000-1000-100000000001';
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
        hod_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
        'hod.cse@iiitr.ac.in', crypt('Password@123', gen_salt('bf')),
        now(), now(), '', now(),
        '', now(), '', '',
        now(), now(), '{"provider":"email","providers":["email"]}',
        '{"full_name":"Head of Computer Science","role":"hod","user_id_custom":"HOD.CS001","branch":"cs"}',
        false, now(), now(), null, null,
        '', '', now(), '',
        0, null, '',
        now(), false, null
    );
    
    INSERT INTO profiles (id, user_id_custom, email, full_name, role, branch)
    VALUES (hod_id, 'HOD.CS001', 'hod.cse@iiitr.ac.in', 'Head of Computer Science', 'hod', 'cs');
    
    INSERT INTO user_role_assignments (user_id, role, assigned_by)
    VALUES (hod_id, 'hod', admin_id);
END $$;

-- 5. Faculty Advisor
DO $$
DECLARE
    fa_id uuid := '10000000-1000-1000-1000-100000000005';
    admin_id uuid := '10000000-1000-1000-1000-100000000001';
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
        fa_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
        'fa.cse@iiitr.ac.in', crypt('Password@123', gen_salt('bf')),
        now(), now(), '', now(),
        '', now(), '', '',
        now(), now(), '{"provider":"email","providers":["email"]}',
        '{"full_name":"Faculty Advisor CS 2022","role":"faculty","user_id_custom":"FA.CS2022.001","branch":"cs"}',
        false, now(), now(), null, null,
        '', '', now(), '',
        0, null, '',
        now(), false, null
    );
    
    INSERT INTO profiles (id, user_id_custom, email, full_name, role, branch)
    VALUES (fa_id, 'FA.CS2022.001', 'fa.cse@iiitr.ac.in', 'Faculty Advisor CS 2022', 'faculty', 'cs');
    
    INSERT INTO user_role_assignments (user_id, role, assigned_by)
    VALUES (fa_id, 'faculty', admin_id);
    
    -- Assign as Faculty Advisor for CS 2022 batch
    INSERT INTO faculty_advisor_assignments (faculty_id, branch, joining_year, assigned_by)
    VALUES (fa_id, 'cs', 2022, admin_id);
END $$;

-- 6. Regular Faculty
DO $$
DECLARE
    faculty_id uuid := '10000000-1000-1000-1000-100000000006';
    admin_id uuid := '10000000-1000-1000-1000-100000000001';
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
        faculty_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
        'faculty.cse@iiitr.ac.in', crypt('Password@123', gen_salt('bf')),
        now(), now(), '', now(),
        '', now(), '', '',
        now(), now(), '{"provider":"email","providers":["email"]}',
        '{"full_name":"Computer Science Faculty","role":"faculty","user_id_custom":"FACULTY.CS001","branch":"cs"}',
        false, now(), now(), null, null,
        '', '', now(), '',
        0, null, '',
        now(), false, null
    );
    
    INSERT INTO profiles (id, user_id_custom, email, full_name, role, branch)
    VALUES (faculty_id, 'FACULTY.CS001', 'faculty.cse@iiitr.ac.in', 'Computer Science Faculty', 'faculty', 'cs');
    
    INSERT INTO user_role_assignments (user_id, role, assigned_by)
    VALUES (faculty_id, 'faculty', admin_id);
END $$;

-- 7. Hostel Warden
DO $$
DECLARE
    warden_id uuid := '10000000-1000-1000-1000-100000000007';
    admin_id uuid := '10000000-1000-1000-1000-100000000001';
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
        warden_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
        'warden.blocka@iiitr.ac.in', crypt('Password@123', gen_salt('bf')),
        now(), now(), '', now(),
        '', now(), '', '',
        now(), now(), '{"provider":"email","providers":["email"]}',
        '{"full_name":"Hostel Block A Warden","role":"hostel_warden","user_id_custom":"WARDEN.A001"}',
        false, now(), now(), null, null,
        '', '', now(), '',
        0, null, '',
        now(), false, null
    );
    
    INSERT INTO profiles (id, user_id_custom, email, full_name, role)
    VALUES (warden_id, 'WARDEN.A001', 'warden.blocka@iiitr.ac.in', 'Hostel Block A Warden', 'hostel_warden');
    
    INSERT INTO user_role_assignments (user_id, role, assigned_by)
    VALUES (warden_id, 'hostel_warden', admin_id);
    
    -- Assign warden to hostel block
    INSERT INTO hostel_staff_assignments (staff_id, hostel_block_id, role_type, is_head_warden, assigned_by)
    VALUES (warden_id, '11111111-1111-1111-1111-111111111111', 'warden', true, admin_id);
END $$;

-- 8. Staff
DO $$
DECLARE
    staff_id uuid := '10000000-1000-1000-1000-100000000008';
    admin_id uuid := '10000000-1000-1000-1000-100000000001';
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
        staff_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
        'staff.office@iiitr.ac.in', crypt('Password@123', gen_salt('bf')),
        now(), now(), '', now(),
        '', now(), '', '',
        now(), now(), '{"provider":"email","providers":["email"]}',
        '{"full_name":"Administrative Staff","role":"staff","user_id_custom":"STAFF001"}',
        false, now(), now(), null, null,
        '', '', now(), '',
        0, null, '',
        now(), false, null
    );
    
    INSERT INTO profiles (id, user_id_custom, email, full_name, role)
    VALUES (staff_id, 'STAFF001', 'staff.office@iiitr.ac.in', 'Administrative Staff', 'staff');
    
    INSERT INTO user_role_assignments (user_id, role, assigned_by)
    VALUES (staff_id, 'staff', admin_id);
END $$;

-- 9. Attender
DO $$
DECLARE
    attender_id uuid := '10000000-1000-1000-1000-100000000009';
    admin_id uuid := '10000000-1000-1000-1000-100000000001';
    warden_id uuid := '10000000-1000-1000-1000-100000000007';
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
        attender_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
        'attender.hostel@iiitr.ac.in', crypt('Password@123', gen_salt('bf')),
        now(), now(), '', now(),
        '', now(), '', '',
        now(), now(), '{"provider":"email","providers":["email"]}',
        '{"full_name":"Hostel Attender","role":"attender","user_id_custom":"ATTENDER001"}',
        false, now(), now(), null, null,
        '', '', now(), '',
        0, null, '',
        now(), false, null
    );
    
    INSERT INTO profiles (id, user_id_custom, email, full_name, role)
    VALUES (attender_id, 'ATTENDER001', 'attender.hostel@iiitr.ac.in', 'Hostel Attender', 'attender');
    
    INSERT INTO user_role_assignments (user_id, role, assigned_by)
    VALUES (attender_id, 'attender', admin_id);
    
    -- Assign attender to same hostel as student
    INSERT INTO hostel_staff_assignments (staff_id, hostel_block_id, role_type, is_head_warden, assigned_by)
    VALUES (attender_id, '11111111-1111-1111-1111-111111111111', 'attender', false, warden_id);
END $$;

-- 10. Student (CS 2022 batch)
DO $$
DECLARE
    student_id uuid := '10000000-1000-1000-1000-100000000010';
    admin_id uuid := '10000000-1000-1000-1000-100000000001';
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
        student_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
        'cs22b1001@iiitr.ac.in', crypt('Password@123', gen_salt('bf')),
        now(), now(), '', now(),
        '', now(), '', '',
        now(), now(), '{"provider":"email","providers":["email"]}',
        '{"full_name":"Student Computer Science","role":"student","user_id_custom":"CS22B1001","branch":"cs","joining_year":2022}',
        false, now(), now(), null, null,
        '', '', now(), '',
        0, null, '',
        now(), false, null
    );
    
    INSERT INTO profiles (id, user_id_custom, email, full_name, role, branch, joining_year)
    VALUES (student_id, 'CS22B1001', 'cs22b1001@iiitr.ac.in', 'Student Computer Science', 'student', 'cs', 2022);
    
    INSERT INTO user_role_assignments (user_id, role, assigned_by)
    VALUES (student_id, 'student', admin_id);
END $$;

-- Update hostel block with proper admin reference
UPDATE hostel_blocks SET created_by = '10000000-1000-1000-1000-100000000001' WHERE id = '11111111-1111-1111-1111-111111111111';

-- ✅ FINAL SUCCESS MESSAGE
DO $$
BEGIN
    RAISE NOTICE '🎉 SUCCESS: Created 10 users with full hierarchy mapping!';
    RAISE NOTICE '📧 All users have @iiitr.ac.in emails and Password@123';
    RAISE NOTICE '🔗 Relationships: Student → FA → Hostel → Warden → HOD → Dean → Admin';
END $$;