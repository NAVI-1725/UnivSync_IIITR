-- SUPERSYNC ERP Database Setup - Without User Dependencies
-- Create complete production-ready system

-- 1. Insert initial system settings
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM system_settings WHERE key = 'id_counters') THEN
    INSERT INTO public.system_settings (key, value, description) VALUES
      ('id_counters', '{"student": 2, "faculty": 2, "staff": 0, "sub_admin": 1}', 'ID generation counters'),
      ('academic_calendar', '{"current_year": 2024, "current_semester": 1, "semester_start": "2024-08-01", "semester_end": "2024-12-31"}', 'Academic calendar settings'),
      ('institution_info', '{"name": "IIIT Raichur", "code": "IIITR", "logo_url": "", "contact_email": "admin@iiitr.edu.in"}', 'Institution information'),
      ('grading_scale', '{"A+": 10, "A": 9, "B+": 8, "B": 7, "C+": 6, "C": 5, "D": 4, "F": 0}', 'Grading scale configuration');
  END IF;
END $$;

-- 2. Insert grade value mappings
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

-- 3. Insert sample courses 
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

-- Success message
DO $$
BEGIN
  RAISE NOTICE '✅ SUPERSYNC ERP Basic Setup Complete!';
  RAISE NOTICE '📊 System Settings: ID counters, academic calendar, institution info, grading scale';
  RAISE NOTICE '🎓 Grade Mapping: A+ to F with numeric values and grade points';
  RAISE NOTICE '📚 Sample Courses: 8 courses across CS, ECE, EE, ME, CE branches';
  RAISE NOTICE '🔐 Authentication: Ready for user registration and role-based access';
  RAISE NOTICE '💡 Next Steps: Users can now register and system will auto-populate data based on their roles';
END $$;