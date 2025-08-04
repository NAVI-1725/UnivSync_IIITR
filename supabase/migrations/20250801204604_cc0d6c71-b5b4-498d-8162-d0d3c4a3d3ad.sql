-- SUPERSYNC ERP Database Setup - Simplified Version
-- Create complete production-ready system without complex conflicts

-- 1. Insert initial system settings (only if not exists)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM system_settings WHERE key = 'id_counters') THEN
    INSERT INTO public.system_settings (key, value, description) VALUES
      ('id_counters', '{"student": 2, "faculty": 2, "staff": 0, "sub_admin": 1}', 'ID generation counters');
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM system_settings WHERE key = 'academic_calendar') THEN
    INSERT INTO public.system_settings (key, value, description) VALUES
      ('academic_calendar', '{"current_year": 2024, "current_semester": 1, "semester_start": "2024-08-01", "semester_end": "2024-12-31"}', 'Academic calendar settings');
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM system_settings WHERE key = 'institution_info') THEN
    INSERT INTO public.system_settings (key, value, description) VALUES
      ('institution_info', '{"name": "IIIT Raichur", "code": "IIITR", "logo_url": "", "contact_email": "admin@iiitr.edu.in"}', 'Institution information');
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM system_settings WHERE key = 'grading_scale') THEN
    INSERT INTO public.system_settings (key, value, description) VALUES
      ('grading_scale', '{"A+": 10, "A": 9, "B+": 8, "B": 7, "C+": 6, "C": 5, "D": 4, "F": 0}', 'Grading scale configuration');
  END IF;
END $$;

-- 2. Insert grade value mappings (only if not exists)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM grade_value_map WHERE grade = 'A+') THEN
    INSERT INTO public.grade_value_map (grade, numeric_value, grade_point, description) VALUES
      ('A+', 95, 10.0, 'Outstanding'),
      ('A', 85, 9.0, 'Excellent'),
      ('B+', 75, 8.0, 'Very Good'),
      ('B', 65, 7.0, 'Good'),
      ('C+', 55, 6.0, 'Above Average'),
      ('C', 50, 5.0, 'Average'),
      ('D', 40, 4.0, 'Below Average'),
      ('F', 0, 0.0, 'Fail');
  END IF;
END $$;

-- 3. Insert default leave policies (only if not exists)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM leave_policies WHERE leave_type = 'casual' AND role_type = 'faculty') THEN
    INSERT INTO public.leave_policies (leave_type, role_type, max_days_per_year, max_days_per_month, is_transferable, requires_document, approver_role, created_by) VALUES
      ('casual', 'faculty'::user_role, 12, 3, false, false, 'hod'::user_role, (SELECT gen_random_uuid())),
      ('sick', 'faculty'::user_role, 15, 5, false, true, 'hod'::user_role, (SELECT gen_random_uuid())),
      ('earned', 'faculty'::user_role, 30, null, true, false, 'hod'::user_role, (SELECT gen_random_uuid())),
      ('maternity', 'faculty'::user_role, 180, null, false, true, 'dean'::user_role, (SELECT gen_random_uuid())),
      ('study', 'faculty'::user_role, 365, null, false, true, 'dean'::user_role, (SELECT gen_random_uuid())),
      ('casual', 'staff'::user_role, 10, 2, false, false, 'admin'::user_role, (SELECT gen_random_uuid())),
      ('sick', 'staff'::user_role, 12, 4, false, true, 'admin'::user_role, (SELECT gen_random_uuid())),
      ('medical', 'student'::user_role, 7, null, false, true, 'faculty'::user_role, (SELECT gen_random_uuid())),
      ('personal', 'student'::user_role, 5, null, false, false, 'faculty'::user_role, (SELECT gen_random_uuid()));
  END IF;
END $$;

-- 4. Create sample courses (only if not exists)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM courses WHERE course_code = 'CS101') THEN
    INSERT INTO public.courses (course_code, course_name, credits, branch, semester, is_active) VALUES
      ('CS101', 'Programming Fundamentals', 4, 'cs', ARRAY[1], true),
      ('CS201', 'Data Structures and Algorithms', 4, 'cs', ARRAY[3], true),
      ('ECE101', 'Circuit Analysis', 3, 'ece', ARRAY[1], true),
      ('MTH101', 'Engineering Mathematics', 4, 'cs', ARRAY[1,2], true),
      ('PHY101', 'Engineering Physics', 3, 'ece', ARRAY[1], true),
      ('EE201', 'Electrical Machines', 4, 'ee', ARRAY[3], true),
      ('ME101', 'Engineering Mechanics', 3, 'me', ARRAY[1], true),
      ('CE101', 'Building Materials', 3, 'ce', ARRAY[1], true);
  END IF;
END $$;

-- 5. Create hostel infrastructure (only if not exists)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM hostel_blocks WHERE name = 'Block A - Boys') THEN
    INSERT INTO public.hostel_blocks (name, gender_type, total_floors, rooms_per_floor, created_by) VALUES
      ('Block A - Boys', 'male', 3, 20, (SELECT gen_random_uuid())),
      ('Block B - Girls', 'female', 3, 15, (SELECT gen_random_uuid())),
      ('Block C - Mixed', 'mixed', 4, 18, (SELECT gen_random_uuid()));
  END IF;
END $$;

-- 6. Create fee structures (only if not exists)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM fee_structures WHERE program = 'B.Tech' AND branch = 'cs' AND batch_year = 2024) THEN
    INSERT INTO public.fee_structures (program, branch, batch_year, semester, due_date, grace_days, created_by) VALUES
      ('B.Tech', 'cs', 2024, 1, '2024-12-31', 10, (SELECT gen_random_uuid())),
      ('B.Tech', 'ece', 2024, 1, '2024-12-31', 10, (SELECT gen_random_uuid())),
      ('B.Tech', 'ee', 2024, 1, '2024-12-31', 10, (SELECT gen_random_uuid())),
      ('B.Tech', 'me', 2024, 1, '2024-12-31', 10, (SELECT gen_random_uuid())),
      ('B.Tech', 'ce', 2024, 1, '2024-12-31', 10, (SELECT gen_random_uuid()));
  END IF;
END $$;

-- 7. Create demo events (only if not exists)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM events WHERE title = 'Orientation Program 2024') THEN
    INSERT INTO public.events (title, description, category, start_time, end_time, location, allow_rsvp, rsvp_capacity, show_on_homepage, created_by) VALUES
      ('Orientation Program 2024', 'Welcome program for new students with overview of academic policies and campus facilities.', 'academic', '2024-08-15 09:00:00+05:30', '2024-08-15 17:00:00+05:30', 'Main Auditorium', true, 200, true, (SELECT gen_random_uuid())),
      ('Technical Symposium', 'Annual technical event showcasing student projects and research work.', 'technical', '2024-10-20 10:00:00+05:30', '2024-10-22 18:00:00+05:30', 'Computer Science Block', true, 150, true, (SELECT gen_random_uuid())),
      ('Cultural Fest 2024', 'Inter-collegiate cultural festival with competitions in music, dance, and arts.', 'cultural', '2024-12-05 16:00:00+05:30', '2024-12-07 22:00:00+05:30', 'Central Ground', true, 500, true, (SELECT gen_random_uuid())),
      ('Industry Connect 2024', 'Industry experts interaction session for career guidance and internship opportunities.', 'technical', '2024-11-10 14:00:00+05:30', '2024-11-10 18:00:00+05:30', 'Seminar Hall', true, 100, true, (SELECT gen_random_uuid())),
      ('Sports Day 2024', 'Annual sports competition with inter-branch tournaments.', 'sports', '2024-12-15 08:00:00+05:30', '2024-12-16 18:00:00+05:30', 'Sports Complex', true, 300, true, (SELECT gen_random_uuid()));
  END IF;
END $$;