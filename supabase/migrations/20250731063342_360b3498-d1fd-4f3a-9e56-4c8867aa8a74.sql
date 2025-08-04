-- Fix security warnings by setting search_path for all functions

-- Update get_grade_numeric_value function
CREATE OR REPLACE FUNCTION public.get_grade_numeric_value(grade_input grade_type)
RETURNS DECIMAL(4,2)
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT numeric_value FROM public.grade_value_map WHERE grade = grade_input;
$$;

-- Update get_student_final_grade function
CREATE OR REPLACE FUNCTION public.get_student_final_grade(p_student_id UUID, p_course_id UUID)
RETURNS TABLE(
  final_grade grade_type,
  final_numeric DECIMAL(4,2),
  grade_count INTEGER,
  faculty_grades JSONB
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  grade_record RECORD;
  total_weighted_score DECIMAL(10,4) := 0;
  total_weight DECIMAL(4,2) := 0;
  calculated_numeric DECIMAL(4,2);
  result_grade grade_type;
BEGIN
  -- Get all grades for this student-course combination
  SELECT 
    COUNT(*) as grade_count,
    JSONB_AGG(
      JSONB_BUILD_OBJECT(
        'faculty_id', faculty_id,
        'grade', grade,
        'numeric_value', grade_numeric,
        'component_type', component_type,
        'weightage', weightage,
        'is_final', is_final
      )
    ) as faculty_grades
  INTO grade_count, faculty_grades
  FROM public.grades 
  WHERE student_id = p_student_id AND course_id = p_course_id;
  
  IF grade_count = 0 THEN
    RETURN;
  END IF;
  
  -- Calculate weighted average
  FOR grade_record IN 
    SELECT grade_numeric, weightage 
    FROM public.grades 
    WHERE student_id = p_student_id AND course_id = p_course_id
  LOOP
    total_weighted_score := total_weighted_score + (grade_record.grade_numeric * grade_record.weightage);
    total_weight := total_weight + grade_record.weightage;
  END LOOP;
  
  -- Calculate final numeric grade
  IF total_weight > 0 THEN
    calculated_numeric := total_weighted_score / total_weight;
  ELSE
    calculated_numeric := 0;
  END IF;
  
  -- Convert numeric back to grade
  SELECT grade INTO result_grade
  FROM public.grade_value_map
  WHERE numeric_value <= calculated_numeric
  ORDER BY numeric_value DESC
  LIMIT 1;
  
  RETURN QUERY SELECT result_grade, calculated_numeric, grade_count, faculty_grades;
END;
$$;

-- Update audit_grade_change function
CREATE OR REPLACE FUNCTION public.audit_grade_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.grade_audit_log (
      grade_id, changed_by, new_grade, new_grade_numeric, change_type, change_reason
    ) VALUES (
      NEW.id, auth.uid(), NEW.grade, NEW.grade_numeric, 'insert', 'Grade created'
    );
    RETURN NEW;
  ELSIF TG_OP = 'UPDATE' THEN
    INSERT INTO public.grade_audit_log (
      grade_id, changed_by, previous_grade, new_grade, 
      previous_grade_numeric, new_grade_numeric, change_type, change_reason
    ) VALUES (
      NEW.id, auth.uid(), OLD.grade, NEW.grade, 
      OLD.grade_numeric, NEW.grade_numeric, 'update', 
      CASE WHEN NEW.is_final != OLD.is_final THEN 'Grade finalized' ELSE 'Grade updated' END
    );
    RETURN NEW;
  END IF;
  RETURN NULL;
END;
$$;

-- Update set_grade_numeric_value function
CREATE OR REPLACE FUNCTION public.set_grade_numeric_value()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.grade_numeric := public.get_grade_numeric_value(NEW.grade);
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;