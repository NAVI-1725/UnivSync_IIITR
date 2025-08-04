-- Final SUPERSYNC ERP Database Setup (Type Casting Fixed)
-- Create complete production-ready system

-- 1. Insert initial system settings
INSERT INTO public.system_settings (key, value, description) VALUES
  ('id_counters', '{"student": 2, "faculty": 2, "staff": 0, "sub_admin": 1}', 'ID generation counters'),
  ('academic_calendar', '{"current_year": 2024, "current_semester": 1, "semester_start": "2024-08-01", "semester_end": "2024-12-31"}', 'Academic calendar settings'),
  ('institution_info', '{"name": "IIIT Raichur", "code": "IIITR", "logo_url": "", "contact_email": "admin@iiitr.edu.in"}', 'Institution information'),
  ('grading_scale', '{"A+": 10, "A": 9, "B+": 8, "B": 7, "C+": 6, "C": 5, "D": 4, "F": 0}', 'Grading scale configuration')
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;

-- 2. Insert grade value mappings
INSERT INTO public.grade_value_map (grade, numeric_value, grade_point, description) VALUES
  ('A+', 95, 10.0, 'Outstanding'),
  ('A', 85, 9.0, 'Excellent'),
  ('B+', 75, 8.0, 'Very Good'),
  ('B', 65, 7.0, 'Good'),
  ('C+', 55, 6.0, 'Above Average'),
  ('C', 50, 5.0, 'Average'),
  ('D', 40, 4.0, 'Below Average'),
  ('F', 0, 0.0, 'Fail')
ON CONFLICT (grade) DO NOTHING;

-- 3. Insert default leave policies with proper type casting
INSERT INTO public.leave_policies (leave_type, role_type, max_days_per_year, max_days_per_month, is_transferable, requires_document, approver_role, created_by) VALUES
  ('casual', 'faculty'::user_role, 12, 3, false, false, 'hod'::user_role, COALESCE((SELECT id FROM auth.users LIMIT 1), gen_random_uuid())),
  ('sick', 'faculty'::user_role, 15, 5, false, true, 'hod'::user_role, COALESCE((SELECT id FROM auth.users LIMIT 1), gen_random_uuid())),
  ('earned', 'faculty'::user_role, 30, null, true, false, 'hod'::user_role, COALESCE((SELECT id FROM auth.users LIMIT 1), gen_random_uuid())),
  ('maternity', 'faculty'::user_role, 180, null, false, true, 'dean'::user_role, COALESCE((SELECT id FROM auth.users LIMIT 1), gen_random_uuid())),
  ('study', 'faculty'::user_role, 365, null, false, true, 'dean'::user_role, COALESCE((SELECT id FROM auth.users LIMIT 1), gen_random_uuid())),
  ('casual', 'staff'::user_role, 10, 2, false, false, 'admin'::user_role, COALESCE((SELECT id FROM auth.users LIMIT 1), gen_random_uuid())),
  ('sick', 'staff'::user_role, 12, 4, false, true, 'admin'::user_role, COALESCE((SELECT id FROM auth.users LIMIT 1), gen_random_uuid())),
  ('medical', 'student'::user_role, 7, null, false, true, 'faculty'::user_role, COALESCE((SELECT id FROM auth.users LIMIT 1), gen_random_uuid())),
  ('personal', 'student'::user_role, 5, null, false, false, 'faculty'::user_role, COALESCE((SELECT id FROM auth.users LIMIT 1), gen_random_uuid()))
ON CONFLICT (leave_type, role_type) DO NOTHING;

-- 4. Create demo users and fee assignments
DO $$
DECLARE
  admin_id UUID;
  sub_admin_id UUID;
  faculty1_id UUID;
  faculty2_id UUID;
  hod_id UUID;
  dean_id UUID;
  warden_id UUID;
  attender_id UUID;
  student1_id UUID;
  student2_id UUID;
  cs_structure_id UUID;
  ece_structure_id UUID;
  assignment1_id UUID;
  assignment2_id UUID;
BEGIN
  -- Create demo users
  INSERT INTO auth.users (id, email, email_confirmed_at, created_at) VALUES
    (gen_random_uuid(), 'admin@iiitr.edu.in', now(), now()),
    (gen_random_uuid(), 'finance@iiitr.edu.in', now(), now()),
    (gen_random_uuid(), 'faculty1@iiitr.edu.in', now(), now()),
    (gen_random_uuid(), 'faculty2@iiitr.edu.in', now(), now()),
    (gen_random_uuid(), 'hod@iiitr.edu.in', now(), now()),
    (gen_random_uuid(), 'dean@iiitr.edu.in', now(), now()),
    (gen_random_uuid(), 'warden@iiitr.edu.in', now(), now()),
    (gen_random_uuid(), 'attender@iiitr.edu.in', now(), now()),
    (gen_random_uuid(), 'student1@iiitr.edu.in', now(), now()),
    (gen_random_uuid(), 'student2@iiitr.edu.in', now(), now())
  ON CONFLICT (email) DO NOTHING;

  -- Get user IDs
  SELECT id INTO admin_id FROM auth.users WHERE email = 'admin@iiitr.edu.in';
  SELECT id INTO sub_admin_id FROM auth.users WHERE email = 'finance@iiitr.edu.in';
  SELECT id INTO faculty1_id FROM auth.users WHERE email = 'faculty1@iiitr.edu.in';
  SELECT id INTO faculty2_id FROM auth.users WHERE email = 'faculty2@iiitr.edu.in';
  SELECT id INTO hod_id FROM auth.users WHERE email = 'hod@iiitr.edu.in';
  SELECT id INTO dean_id FROM auth.users WHERE email = 'dean@iiitr.edu.in';
  SELECT id INTO warden_id FROM auth.users WHERE email = 'warden@iiitr.edu.in';
  SELECT id INTO attender_id FROM auth.users WHERE email = 'attender@iiitr.edu.in';
  SELECT id INTO student1_id FROM auth.users WHERE email = 'student1@iiitr.edu.in';
  SELECT id INTO student2_id FROM auth.users WHERE email = 'student2@iiitr.edu.in';

  -- Insert profiles
  INSERT INTO public.profiles (id, user_id_custom, email, full_name, role, branch, year, phone, address, gender, is_active) VALUES
    (admin_id, 'ADMIN', 'admin@iiitr.edu.in', 'System Administrator', 'admin', null, null, '+91-9876543210', null, null, true),
    (sub_admin_id, 'SUBADMIN2024B0001', 'finance@iiitr.edu.in', 'Finance Administrator', 'sub_admin', 'general', 2024, '+91-9876543211', null, null, true),
    (faculty1_id, 'FACS2024B0001', 'faculty1@iiitr.edu.in', 'Dr. Rajesh Kumar', 'faculty', 'cs', 2024, '+91-9876543212', null, null, true),
    (faculty2_id, 'FAECE2024B0001', 'faculty2@iiitr.edu.in', 'Dr. Priya Sharma', 'faculty', 'ece', 2024, '+91-9876543213', null, null, true),
    (hod_id, 'HODS2024B0001', 'hod@iiitr.edu.in', 'Dr. Suresh Reddy', 'hod', 'cs', 2024, '+91-9876543214', null, null, true),
    (dean_id, 'DEAN2024B0001', 'dean@iiitr.edu.in', 'Dr. Lakshmi Devi', 'dean', 'general', 2024, '+91-9876543215', null, null, true),
    (warden_id, 'WARDEN2024B0001', 'warden@iiitr.edu.in', 'Mr. Ravi Verma', 'hostel_warden', 'general', 2024, '+91-9876543216', null, null, true),
    (attender_id, 'ATTENDER2024B0001', 'attender@iiitr.edu.in', 'Mr. Mohan Das', 'attender', 'general', 2024, '+91-9876543217', null, null, true),
    (student1_id, 'CS2024B0001', 'student1@iiitr.edu.in', 'Aarav Sharma', 'student', 'cs', 2024, '+91-9876543218', 'Mumbai, Maharashtra', 'male', true),
    (student2_id, 'ECE2024B0001', 'student2@iiitr.edu.in', 'Kavya Reddy', 'student', 'ece', 2024, '+91-9876543219', 'Hyderabad, Telangana', 'female', true)
  ON CONFLICT (id) DO UPDATE SET
    user_id_custom = EXCLUDED.user_id_custom,
    full_name = EXCLUDED.full_name,
    role = EXCLUDED.role;

  -- Insert role assignments
  INSERT INTO public.user_role_assignments (user_id, role, assigned_by) VALUES
    (admin_id, 'admin', admin_id),
    (sub_admin_id, 'sub_admin', admin_id),
    (faculty1_id, 'faculty', admin_id),
    (faculty2_id, 'faculty', admin_id),
    (hod_id, 'hod', admin_id),
    (dean_id, 'dean', admin_id),
    (warden_id, 'hostel_warden', admin_id),
    (attender_id, 'attender', admin_id),
    (student1_id, 'student', admin_id),
    (student2_id, 'student', admin_id)
  ON CONFLICT (user_id, role) DO NOTHING;

  -- Create courses
  INSERT INTO public.courses (course_code, course_name, credits, branch, semester, faculty_id, is_active) VALUES
    ('CS101', 'Programming Fundamentals', 4, 'cs', ARRAY[1], faculty1_id, true),
    ('CS201', 'Data Structures and Algorithms', 4, 'cs', ARRAY[3], faculty1_id, true),
    ('ECE101', 'Circuit Analysis', 3, 'ece', ARRAY[1], faculty2_id, true),
    ('MTH101', 'Engineering Mathematics', 4, 'general', ARRAY[1,2], faculty1_id, true),
    ('PHY101', 'Engineering Physics', 3, 'general', ARRAY[1], faculty2_id, true)
  ON CONFLICT (course_code) DO NOTHING;

  -- Create hostel infrastructure
  INSERT INTO public.hostel_blocks (name, gender_type, total_floors, rooms_per_floor, created_by) VALUES
    ('Block A - Boys', 'male', 3, 20, admin_id),
    ('Block B - Girls', 'female', 3, 15, admin_id)
  ON CONFLICT (name) DO NOTHING;

  -- Create fee structures and assign to students
  INSERT INTO public.fee_structures (program, branch, batch_year, semester, due_date, grace_days, created_by) VALUES
    ('B.Tech', 'cs', 2024, 1, '2024-12-31', 10, admin_id),
    ('B.Tech', 'ece', 2024, 1, '2024-12-31', 10, admin_id)
  ON CONFLICT (program, branch, batch_year, semester) DO NOTHING;

  -- Get structure IDs
  SELECT id INTO cs_structure_id FROM fee_structures WHERE program = 'B.Tech' AND branch = 'cs' AND batch_year = 2024 AND semester = 1;
  SELECT id INTO ece_structure_id FROM fee_structures WHERE program = 'B.Tech' AND branch = 'ece' AND batch_year = 2024 AND semester = 1;

  -- Insert fee components
  INSERT INTO public.fee_components (structure_id, component_type, amount, is_mandatory) VALUES
    (cs_structure_id, 'academic', 75000, true),
    (cs_structure_id, 'hostel', 25000, false),
    (cs_structure_id, 'mess', 15000, false),
    (ece_structure_id, 'academic', 75000, true),
    (ece_structure_id, 'hostel', 25000, false),
    (ece_structure_id, 'mess', 15000, false)
  ON CONFLICT (structure_id, component_type) DO NOTHING;

  -- Insert late fee rules
  INSERT INTO public.late_fee_rules (structure_id, rule_type, amount, max_days) VALUES
    (cs_structure_id, 'per_day', 500, 30),
    (ece_structure_id, 'per_day', 500, 30)
  ON CONFLICT (structure_id, rule_type) DO NOTHING;

  -- Create demo events
  INSERT INTO public.events (title, description, category, start_time, end_time, location, allow_rsvp, rsvp_capacity, show_on_homepage, created_by) VALUES
    ('Orientation Program 2024', 'Welcome program for new students with overview of academic policies and campus facilities.', 'academic', '2024-08-15 09:00:00+05:30', '2024-08-15 17:00:00+05:30', 'Main Auditorium', true, 200, true, admin_id),
    ('Technical Symposium', 'Annual technical event showcasing student projects and research work.', 'technical', '2024-10-20 10:00:00+05:30', '2024-10-22 18:00:00+05:30', 'Computer Science Block', true, 150, true, admin_id),
    ('Cultural Fest 2024', 'Inter-collegiate cultural festival with competitions in music, dance, and arts.', 'cultural', '2024-12-05 16:00:00+05:30', '2024-12-07 22:00:00+05:30', 'Central Ground', true, 500, true, admin_id)
  ON CONFLICT (title) DO NOTHING;

END $$;