-- 🔧 COMPLETE SYSTEM RESET WITH FORCE DELETE

-- Step 1: Complete data and user cleanup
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

-- Force complete cleanup of auth and profiles
DELETE FROM profiles;

-- Use TRUNCATE to completely reset auth.users (more aggressive)
TRUNCATE auth.users CASCADE;

-- Reset any sequences that might cause ID conflicts
SELECT setval(pg_get_serial_sequence('profiles', 'id'), 1, false);

-- Step 2: Create complete hierarchical system
DO $$
DECLARE
    admin_id uuid := gen_random_uuid();
    subadmin_id uuid := gen_random_uuid();
    dean_id uuid := gen_random_uuid();
    hod_id uuid := gen_random_uuid();
    fa_id uuid := gen_random_uuid();
    faculty_id uuid := gen_random_uuid();
    warden_id uuid := gen_random_uuid();
    attender_id uuid := gen_random_uuid();
    staff_id uuid := gen_random_uuid();
    student_id uuid := gen_random_uuid();
    block_id uuid := gen_random_uuid();
    room_id uuid := gen_random_uuid();
BEGIN
    -- Create Admin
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
        now(), now(), '', now(), '', now(), '', '', now(), now(), 
        '{"provider":"email","providers":["email"]}',
        '{"full_name":"System Administrator","role":"admin","user_id_custom":"ADMIN"}',
        false, now(), now(), null, null, '', '', now(), '', 0, null, '', now(), false, null
    );
    
    INSERT INTO profiles (id, user_id_custom, email, full_name, role)
    VALUES (admin_id, 'ADMIN', 'admin@iiitr.ac.in', 'System Administrator', 'admin');
    
    INSERT INTO user_role_assignments (user_id, role, assigned_by)
    VALUES (admin_id, 'admin', admin_id);
    
    -- Create Hostel Infrastructure
    INSERT INTO hostel_blocks (id, name, total_floors, rooms_per_floor, gender_type, created_by) 
    VALUES (block_id, 'Block A', 3, 20, 'mixed', admin_id);
    
    INSERT INTO hostel_rooms (id, hostel_block_id, room_number, floor_number, capacity, current_occupancy)
    VALUES (room_id, block_id, '101', 1, 2, 1);
    
    -- Create all other users
    INSERT INTO auth.users (
        id, instance_id, aud, role, email, encrypted_password, 
        email_confirmed_at, invited_at, confirmation_token, confirmation_sent_at,
        recovery_token, recovery_sent_at, email_change_token_new, email_change,
        email_change_sent_at, last_sign_in_at, raw_app_meta_data, raw_user_meta_data,
        is_super_admin, created_at, updated_at, phone, phone_confirmed_at,
        phone_change, phone_change_token, phone_change_sent_at, email_change_token_current,
        email_change_confirm_status, banned_until, reauthentication_token,
        reauthentication_sent_at, is_sso_user, deleted_at
    ) VALUES 
    (subadmin_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'subadmin@iiitr.ac.in', crypt('Password@123', gen_salt('bf')), now(), now(), '', now(), '', now(), '', '', now(), now(), 
     '{"provider":"email","providers":["email"]}', '{"full_name":"Sub Administrator","role":"sub_admin","user_id_custom":"SUBADMIN001"}',
     false, now(), now(), null, null, '', '', now(), '', 0, null, '', now(), false, null),
    (dean_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'dean@iiitr.ac.in', crypt('Password@123', gen_salt('bf')), now(), now(), '', now(), '', now(), '', '', now(), now(), 
     '{"provider":"email","providers":["email"]}', '{"full_name":"Academic Dean","role":"dean","user_id_custom":"DEAN001"}',
     false, now(), now(), null, null, '', '', now(), '', 0, null, '', now(), false, null),
    (hod_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'hod.cs@iiitr.ac.in', crypt('Password@123', gen_salt('bf')), now(), now(), '', now(), '', now(), '', '', now(), now(), 
     '{"provider":"email","providers":["email"]}', '{"full_name":"Head of Computer Science","role":"hod","user_id_custom":"HOD.CS001","branch":"cs"}',
     false, now(), now(), null, null, '', '', now(), '', 0, null, '', now(), false, null),
    (fa_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'fa.cs2022@iiitr.ac.in', crypt('Password@123', gen_salt('bf')), now(), now(), '', now(), '', now(), '', '', now(), now(), 
     '{"provider":"email","providers":["email"]}', '{"full_name":"Faculty Advisor CS 2022","role":"faculty","user_id_custom":"FA.CS2022.001","branch":"cs"}',
     false, now(), now(), null, null, '', '', now(), '', 0, null, '', now(), false, null),
    (faculty_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'faculty.cs@iiitr.ac.in', crypt('Password@123', gen_salt('bf')), now(), now(), '', now(), '', now(), '', '', now(), now(), 
     '{"provider":"email","providers":["email"]}', '{"full_name":"Computer Science Faculty","role":"faculty","user_id_custom":"FACULTY.CS001","branch":"cs"}',
     false, now(), now(), null, null, '', '', now(), '', 0, null, '', now(), false, null),
    (warden_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'warden.blocka@iiitr.ac.in', crypt('Password@123', gen_salt('bf')), now(), now(), '', now(), '', now(), '', '', now(), now(), 
     '{"provider":"email","providers":["email"]}', '{"full_name":"Hostel Block A Warden","role":"hostel_warden","user_id_custom":"WARDEN.A001"}',
     false, now(), now(), null, null, '', '', now(), '', 0, null, '', now(), false, null),
    (attender_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'attender@iiitr.ac.in', crypt('Password@123', gen_salt('bf')), now(), now(), '', now(), '', now(), '', '', now(), now(), 
     '{"provider":"email","providers":["email"]}', '{"full_name":"Hostel Attender","role":"attender","user_id_custom":"ATTENDER001"}',
     false, now(), now(), null, null, '', '', now(), '', 0, null, '', now(), false, null),
    (staff_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'staff@iiitr.ac.in', crypt('Password@123', gen_salt('bf')), now(), now(), '', now(), '', now(), '', '', now(), now(), 
     '{"provider":"email","providers":["email"]}', '{"full_name":"Administrative Staff","role":"staff","user_id_custom":"STAFF001"}',
     false, now(), now(), null, null, '', '', now(), '', 0, null, '', now(), false, null),
    (student_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'cs22b1001@iiitr.ac.in', crypt('Password@123', gen_salt('bf')), now(), now(), '', now(), '', now(), '', '', now(), now(), 
     '{"provider":"email","providers":["email"]}', '{"full_name":"Student Computer Science","role":"student","user_id_custom":"CS22B1001","branch":"cs","joining_year":2022}',
     false, now(), now(), null, null, '', '', now(), '', 0, null, '', now(), false, null);
    
    -- Create profiles
    INSERT INTO profiles (id, user_id_custom, email, full_name, role, branch, joining_year) VALUES
    (subadmin_id, 'SUBADMIN001', 'subadmin@iiitr.ac.in', 'Sub Administrator', 'sub_admin', null, null),
    (dean_id, 'DEAN001', 'dean@iiitr.ac.in', 'Academic Dean', 'dean', null, null),
    (hod_id, 'HOD.CS001', 'hod.cs@iiitr.ac.in', 'Head of Computer Science', 'hod', 'cs', null),
    (fa_id, 'FA.CS2022.001', 'fa.cs2022@iiitr.ac.in', 'Faculty Advisor CS 2022', 'faculty', 'cs', null),
    (faculty_id, 'FACULTY.CS001', 'faculty.cs@iiitr.ac.in', 'Computer Science Faculty', 'faculty', 'cs', null),
    (warden_id, 'WARDEN.A001', 'warden.blocka@iiitr.ac.in', 'Hostel Block A Warden', 'hostel_warden', null, null),
    (attender_id, 'ATTENDER001', 'attender@iiitr.ac.in', 'Hostel Attender', 'attender', null, null),
    (staff_id, 'STAFF001', 'staff@iiitr.ac.in', 'Administrative Staff', 'staff', null, null),
    (student_id, 'CS22B1001', 'cs22b1001@iiitr.ac.in', 'Student Computer Science', 'student', 'cs', 2022);
    
    -- Create role assignments
    INSERT INTO user_role_assignments (user_id, role, assigned_by) VALUES
    (subadmin_id, 'sub_admin', admin_id),
    (dean_id, 'dean', admin_id),
    (hod_id, 'hod', admin_id),
    (fa_id, 'faculty', admin_id),
    (faculty_id, 'faculty', admin_id),
    (warden_id, 'hostel_warden', admin_id),
    (attender_id, 'attender', admin_id),
    (staff_id, 'staff', admin_id),
    (student_id, 'student', admin_id);
    
    -- Create relationships
    INSERT INTO faculty_advisor_assignments (faculty_id, branch, joining_year, assigned_by)
    VALUES (fa_id, 'cs', 2022, admin_id);
    
    INSERT INTO hostel_staff_assignments (staff_id, hostel_block_id, role_type, is_head_warden, assigned_by) VALUES
    (warden_id, block_id, 'warden', true, admin_id),
    (attender_id, block_id, 'attender', false, admin_id);
    
    RAISE NOTICE '🎉 SUCCESS: Created complete hierarchical user system!';
    RAISE NOTICE '📊 Total: 10 users with proper relationships and mappings';
    RAISE NOTICE '🔑 All passwords: Password@123';
END $$;