-- ERP-WIDE MIGRATION: From Semester-Based to Joining Year-Based System
-- This migration removes semester dependencies and establishes robust joining_year logic

-- =================================================================
-- STEP 1: Update courses table - Remove semester dependencies
-- =================================================================
-- Courses should target joining years, not semesters
ALTER TABLE public.courses 
DROP COLUMN IF EXISTS semester CASCADE;

-- Ensure target_years covers all undergraduate years (1-4)
UPDATE public.courses 
SET target_years = ARRAY[1, 2, 3, 4] 
WHERE target_years IS NULL OR array_length(target_years, 1) IS NULL;

-- =================================================================
-- STEP 2: Update exam_sessions table
-- =================================================================
-- Remove semester column from exam_sessions, keep academic_year
ALTER TABLE public.exam_sessions 
DROP COLUMN IF EXISTS semester CASCADE;

-- =================================================================
-- STEP 3: Update fee_structures table
-- =================================================================
-- Remove semester from fee structures - fees are annual, not semester-based
ALTER TABLE public.fee_structures 
DROP COLUMN IF EXISTS semester CASCADE;

-- =================================================================
-- STEP 4: Update registration_sessions table
-- =================================================================
-- Remove semester array and use target_joining_years instead
ALTER TABLE public.registration_sessions 
DROP COLUMN IF EXISTS semester CASCADE;

-- Add target_joining_years if not exists (for year-based registration)
ALTER TABLE public.registration_sessions 
ADD COLUMN IF NOT EXISTS target_joining_years INTEGER[] DEFAULT ARRAY[2025];

-- =================================================================
-- STEP 5: Update grades table - Keep semester ONLY for transcript grouping
-- =================================================================
-- Semester in grades table is kept for academic transcript requirements
-- but we'll add joining_year for better filtering and batch management
ALTER TABLE public.grades 
ADD COLUMN IF NOT EXISTS joining_year INTEGER;

-- Update existing grades with joining_year from profiles
UPDATE public.grades 
SET joining_year = p.joining_year
FROM public.profiles p
WHERE public.grades.student_id = p.id
AND public.grades.joining_year IS NULL;

-- =================================================================
-- STEP 6: Add system setting for current academic year management
-- =================================================================
-- Insert or update current academic year setting
INSERT INTO public.system_settings (key, value, description)
VALUES (
  'current_academic_year',
  '2025',
  'Current academic year for student year calculation'
) ON CONFLICT (key) DO UPDATE SET
  value = EXCLUDED.value,
  description = EXCLUDED.description;

-- =================================================================
-- STEP 7: Create helper function for year calculation
-- =================================================================
CREATE OR REPLACE FUNCTION public.get_student_year_display(p_joining_year INTEGER, p_branch branch_type, p_current_academic_year INTEGER DEFAULT NULL)
RETURNS TEXT
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  current_year INTEGER;
  year_suffix TEXT;
BEGIN
  current_year := public.get_student_current_year(p_joining_year, p_current_academic_year);
  
  year_suffix := CASE current_year
    WHEN 1 THEN '1st Year'
    WHEN 2 THEN '2nd Year' 
    WHEN 3 THEN '3rd Year'
    WHEN 4 THEN '4th Year'
    ELSE current_year || 'th Year'
  END CASE;
  
  RETURN year_suffix || ' - ' || UPPER(p_branch::TEXT);
END;
$$;

-- =================================================================
-- STEP 8: Update existing data to use joining_year logic
-- =================================================================
-- Update course registrations to use joining_year
UPDATE public.course_registrations 
SET joining_year = p.joining_year
FROM public.profiles p
WHERE public.course_registrations.student_id = p.id
AND public.course_registrations.joining_year IS NULL;

-- =================================================================
-- STEP 9: Clean up old semester-based indexes (if any)
-- =================================================================
-- Drop any semester-based indexes that might exist
DROP INDEX IF EXISTS idx_courses_semester;
DROP INDEX IF EXISTS idx_exam_sessions_semester;
DROP INDEX IF EXISTS idx_fee_structures_semester;

-- Create new year-based indexes for better performance
CREATE INDEX IF NOT EXISTS idx_courses_target_years ON public.courses USING GIN(target_years);
CREATE INDEX IF NOT EXISTS idx_registration_sessions_target_years ON public.registration_sessions USING GIN(target_joining_years);
CREATE INDEX IF NOT EXISTS idx_grades_joining_year ON public.grades(joining_year);
CREATE INDEX IF NOT EXISTS idx_profiles_joining_year ON public.profiles(joining_year);

-- =================================================================
-- STEP 10: Update triggers to ensure joining_year consistency
-- =================================================================
-- Ensure joining_year is set for new students
CREATE OR REPLACE FUNCTION public.set_student_joining_year()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  current_academic_year INTEGER;
BEGIN
  -- Only process for students
  IF NEW.role = 'student' AND NEW.joining_year IS NULL THEN
    -- Get current academic year
    SELECT (value::text)::INTEGER INTO current_academic_year
    FROM public.system_settings 
    WHERE key = 'current_academic_year';
    
    NEW.joining_year := current_academic_year;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Apply trigger to profiles table
DROP TRIGGER IF EXISTS set_joining_year_trigger ON public.profiles;
CREATE TRIGGER set_joining_year_trigger
    BEFORE INSERT OR UPDATE ON public.profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.set_student_joining_year();

-- =================================================================
-- MIGRATION COMPLETE
-- =================================================================
-- Summary of changes:
-- 1. Removed semester columns from courses, exam_sessions, fee_structures
-- 2. Added target_joining_years to registration_sessions
-- 3. Added joining_year to grades for better filtering (kept semester for transcripts)
-- 4. Created helper functions for year calculations
-- 5. Added proper indexes for performance
-- 6. Ensured data consistency with triggers