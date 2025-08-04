-- SUPERSYNC ERP Database Setup - Fixed with Correct Branch Types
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
  ('casual', 'faculty'::user_role, 12, 3, false, false, 'hod'::user_role, (SELECT gen_random_uuid())),
  ('sick', 'faculty'::user_role, 15, 5, false, true, 'hod'::user_role, (SELECT gen_random_uuid())),
  ('earned', 'faculty'::user_role, 30, null, true, false, 'hod'::user_role, (SELECT gen_random_uuid())),
  ('maternity', 'faculty'::user_role, 180, null, false, true, 'dean'::user_role, (SELECT gen_random_uuid())),
  ('study', 'faculty'::user_role, 365, null, false, true, 'dean'::user_role, (SELECT gen_random_uuid())),
  ('casual', 'staff'::user_role, 10, 2, false, false, 'admin'::user_role, (SELECT gen_random_uuid())),
  ('sick', 'staff'::user_role, 12, 4, false, true, 'admin'::user_role, (SELECT gen_random_uuid())),
  ('medical', 'student'::user_role, 7, null, false, true, 'faculty'::user_role, (SELECT gen_random_uuid())),
  ('personal', 'student'::user_role, 5, null, false, false, 'faculty'::user_role, (SELECT gen_random_uuid()))
ON CONFLICT (leave_type, role_type) DO NOTHING;

-- 4. Create sample courses with correct branch types
INSERT INTO public.courses (course_code, course_name, credits, branch, semester, is_active) VALUES
  ('CS101', 'Programming Fundamentals', 4, 'cs', ARRAY[1], true),
  ('CS201', 'Data Structures and Algorithms', 4, 'cs', ARRAY[3], true),
  ('ECE101', 'Circuit Analysis', 3, 'ece', ARRAY[1], true),
  ('MTH101', 'Engineering Mathematics', 4, 'cs', ARRAY[1,2], true),
  ('PHY101', 'Engineering Physics', 3, 'ece', ARRAY[1], true),
  ('EE201', 'Electrical Machines', 4, 'ee', ARRAY[3], true),
  ('ME101', 'Engineering Mechanics', 3, 'me', ARRAY[1], true),
  ('CE101', 'Building Materials', 3, 'ce', ARRAY[1], true)
ON CONFLICT (course_code) DO NOTHING;

-- 5. Create hostel infrastructure
INSERT INTO public.hostel_blocks (name, gender_type, total_floors, rooms_per_floor, created_by) VALUES
  ('Block A - Boys', 'male', 3, 20, (SELECT gen_random_uuid())),
  ('Block B - Girls', 'female', 3, 15, (SELECT gen_random_uuid())),
  ('Block C - Mixed', 'mixed', 4, 18, (SELECT gen_random_uuid()))
ON CONFLICT (name) DO NOTHING;

-- 6. Create fee structures for different branches
INSERT INTO public.fee_structures (program, branch, batch_year, semester, due_date, grace_days, created_by) VALUES
  ('B.Tech', 'cs', 2024, 1, '2024-12-31', 10, (SELECT gen_random_uuid())),
  ('B.Tech', 'ece', 2024, 1, '2024-12-31', 10, (SELECT gen_random_uuid())),
  ('B.Tech', 'ee', 2024, 1, '2024-12-31', 10, (SELECT gen_random_uuid())),
  ('B.Tech', 'me', 2024, 1, '2024-12-31', 10, (SELECT gen_random_uuid())),
  ('B.Tech', 'ce', 2024, 1, '2024-12-31', 10, (SELECT gen_random_uuid()))
ON CONFLICT (program, branch, batch_year, semester) DO NOTHING;

-- 7. Add fee components to existing structures
DO $$
DECLARE
  structure_rec RECORD;
BEGIN
  FOR structure_rec IN 
    SELECT id FROM fee_structures WHERE batch_year = 2024 AND semester = 1
  LOOP
    -- Insert fee components for each structure
    INSERT INTO public.fee_components (structure_id, component_type, amount, is_mandatory) VALUES
      (structure_rec.id, 'academic', 75000, true),
      (structure_rec.id, 'hostel', 25000, false),
      (structure_rec.id, 'mess', 15000, false),
      (structure_rec.id, 'library', 2000, true),
      (structure_rec.id, 'development', 5000, true)
    ON CONFLICT (structure_id, component_type) DO NOTHING;

    -- Insert late fee rules
    INSERT INTO public.late_fee_rules (structure_id, rule_type, amount, max_days) VALUES
      (structure_rec.id, 'per_day', 500, 30)
    ON CONFLICT (structure_id, rule_type) DO NOTHING;
  END LOOP;
END $$;

-- 8. Create demo events
INSERT INTO public.events (title, description, category, start_time, end_time, location, allow_rsvp, rsvp_capacity, show_on_homepage, created_by) VALUES
  ('Orientation Program 2024', 'Welcome program for new students with overview of academic policies and campus facilities.', 'academic', '2024-08-15 09:00:00+05:30', '2024-08-15 17:00:00+05:30', 'Main Auditorium', true, 200, true, (SELECT gen_random_uuid())),
  ('Technical Symposium', 'Annual technical event showcasing student projects and research work.', 'technical', '2024-10-20 10:00:00+05:30', '2024-10-22 18:00:00+05:30', 'Computer Science Block', true, 150, true, (SELECT gen_random_uuid())),
  ('Cultural Fest 2024', 'Inter-collegiate cultural festival with competitions in music, dance, and arts.', 'cultural', '2024-12-05 16:00:00+05:30', '2024-12-07 22:00:00+05:30', 'Central Ground', true, 500, true, (SELECT gen_random_uuid())),
  ('Industry Connect 2024', 'Industry experts interaction session for career guidance and internship opportunities.', 'technical', '2024-11-10 14:00:00+05:30', '2024-11-10 18:00:00+05:30', 'Seminar Hall', true, 100, true, (SELECT gen_random_uuid())),
  ('Sports Day 2024', 'Annual sports competition with inter-branch tournaments.', 'sports', '2024-12-15 08:00:00+05:30', '2024-12-16 18:00:00+05:30', 'Sports Complex', true, 300, true, (SELECT gen_random_uuid()))
ON CONFLICT (title) DO NOTHING;

-- 9. Create sample room allocation data
DO $$
DECLARE
  block_a_id UUID;
  block_b_id UUID;
BEGIN
  SELECT id INTO block_a_id FROM hostel_blocks WHERE name = 'Block A - Boys';
  SELECT id INTO block_b_id FROM hostel_blocks WHERE name = 'Block B - Girls';
  
  IF block_a_id IS NOT NULL THEN
    -- Generate rooms for Block A (Boys) - 20 rooms per floor, 3 floors
    INSERT INTO hostel_rooms (hostel_block_id, room_number, floor_number, capacity, room_type, is_available)
    SELECT 
      block_a_id,
      LPAD((generate_series(1, 20) + ((floor_num - 1) * 20))::text, 3, '0'),
      floor_num,
      CASE WHEN random() > 0.8 THEN 1 ELSE 2 END, -- 20% single occupancy
      CASE WHEN random() > 0.9 THEN 'deluxe' ELSE 'standard' END, -- 10% deluxe
      true
    FROM generate_series(1, 3) AS floor_num;
  END IF;
  
  IF block_b_id IS NOT NULL THEN
    -- Generate rooms for Block B (Girls) - 15 rooms per floor, 3 floors  
    INSERT INTO hostel_rooms (hostel_block_id, room_number, floor_number, capacity, room_type, is_available)
    SELECT 
      block_b_id,
      LPAD((generate_series(1, 15) + ((floor_num - 1) * 15))::text, 3, '0'),
      floor_num,
      CASE WHEN random() > 0.8 THEN 1 ELSE 2 END,
      CASE WHEN random() > 0.9 THEN 'deluxe' ELSE 'standard' END,
      true
    FROM generate_series(1, 3) AS floor_num;
  END IF;
END $$;