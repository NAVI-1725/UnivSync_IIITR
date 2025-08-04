-- First, clear existing users (this will cascade to auth.users due to foreign key)
DELETE FROM profiles WHERE user_id_custom != 'ADMIN';

-- Create fresh users with proper hierarchy and @iiitr.ac.in emails
-- All passwords will be set to Password@123

-- 1. Admin User (keep existing)
UPDATE profiles 
SET email = 'admin@iiitr.ac.in', 
    full_name = 'System Administrator',
    user_id_custom = 'ADMIN'
WHERE user_id_custom = 'USR2025B1001';

-- 2. Sub Admin
INSERT INTO profiles (id, user_id_custom, email, full_name, role, is_active)
VALUES (gen_random_uuid(), 'SUBADMIN', 'subadmin@iiitr.ac.in', 'Sub Administrator', 'admin', true);

-- 3. Dean
INSERT INTO profiles (id, user_id_custom, email, full_name, role, is_active)
VALUES (gen_random_uuid(), 'DEAN001', 'dean@iiitr.ac.in', 'Dean of Academics', 'dean', true);

-- 4. HOD (Computer Science)
INSERT INTO profiles (id, user_id_custom, email, full_name, role, branch, is_active)
VALUES (gen_random_uuid(), 'HOD.CSE', 'hod.cse@iiitr.ac.in', 'HOD Computer Science', 'hod', 'cs', true);

-- 5. Faculty
INSERT INTO profiles (id, user_id_custom, email, full_name, role, branch, is_active)
VALUES (gen_random_uuid(), 'FA.CSE', 'faculty.cse@iiitr.ac.in', 'Faculty CSE', 'faculty', 'cs', true);

-- 6. Faculty Advisor
INSERT INTO profiles (id, user_id_custom, email, full_name, role, branch, year, is_active)
VALUES (gen_random_uuid(), 'FA.CS22', 'fa.cs22@iiitr.ac.in', 'Faculty Advisor CS 2022', 'faculty', 'cs', 2022, true);

-- 7. Hostel Warden
INSERT INTO profiles (id, user_id_custom, email, full_name, role, is_active)
VALUES (gen_random_uuid(), 'WARDEN01', 'warden@iiitr.ac.in', 'Hostel Warden', 'hostel_warden', true);

-- 8. Staff
INSERT INTO profiles (id, user_id_custom, email, full_name, role, is_active)
VALUES (gen_random_uuid(), 'STAFF001', 'staff@iiitr.ac.in', 'Office Staff', 'staff', true);

-- 9. Attender
INSERT INTO profiles (id, user_id_custom, email, full_name, role, is_active)
VALUES (gen_random_uuid(), 'ATT001', 'attender@iiitr.ac.in', 'Hostel Attender', 'attender', true);

-- 10. Student (CS 2022 batch)
INSERT INTO profiles (id, user_id_custom, email, full_name, role, branch, year, joining_year, is_active)
VALUES (gen_random_uuid(), 'CS22B1001', 'cs22b1001@iiitr.ac.in', 'Student CS 2022', 'student', 'cs', 2, 2022, true);

-- Create role assignments for multi-role users
-- Faculty Advisor assignment
INSERT INTO user_role_assignments (user_id, role, is_active)
SELECT id, 'faculty_advisor', true FROM profiles WHERE user_id_custom = 'FA.CS22';

-- Hostel Warden assignment  
INSERT INTO user_role_assignments (user_id, role, is_active)
SELECT id, 'hostel_warden', true FROM profiles WHERE user_id_custom = 'WARDEN01';

-- Faculty Advisor assignment for CS 2022 batch
INSERT INTO faculty_advisor_assignments (faculty_id, branch, joining_year, assigned_by, is_active)
SELECT id, 'cs', 2022, (SELECT id FROM profiles WHERE user_id_custom = 'ADMIN'), true 
FROM profiles WHERE user_id_custom = 'FA.CS22';