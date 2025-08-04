-- Create grade enum type
CREATE TYPE grade_type AS ENUM ('A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D+', 'D', 'F');

-- Create grades table
CREATE TABLE public.grades (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  faculty_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  semester INTEGER NOT NULL DEFAULT EXTRACT(YEAR FROM NOW()),
  grade grade_type NOT NULL,
  grade_numeric DECIMAL(3,2) NOT NULL,
  is_final BOOLEAN DEFAULT false,
  component_type TEXT DEFAULT 'overall', -- overall, midterm, final, assignment, etc.
  weightage DECIMAL(3,2) DEFAULT 1.0,
  remarks TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  -- Ensure one grade per student-course-faculty-component combination
  UNIQUE(student_id, course_id, faculty_id, component_type)
);

-- Create grade audit log table
CREATE TABLE public.grade_audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  grade_id UUID REFERENCES public.grades(id) ON DELETE CASCADE,
  changed_by UUID NOT NULL REFERENCES public.profiles(id),
  previous_grade grade_type,
  new_grade grade_type NOT NULL,
  previous_grade_numeric DECIMAL(3,2),
  new_grade_numeric DECIMAL(3,2) NOT NULL,
  change_reason TEXT,
  change_type TEXT DEFAULT 'update', -- insert, update, delete, finalize
  notified BOOLEAN DEFAULT false,
  timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create grade value mapping table for numeric conversion
CREATE TABLE public.grade_value_map (
  grade grade_type PRIMARY KEY,
  numeric_value DECIMAL(3,2) NOT NULL,
  grade_point DECIMAL(3,2) NOT NULL,
  description TEXT
);

-- Insert grade mappings
INSERT INTO public.grade_value_map (grade, numeric_value, grade_point, description) VALUES
('A+', 10.00, 10.0, 'Outstanding'),
('A', 9.00, 9.0, 'Excellent'),
('A-', 8.50, 8.5, 'Very Good'),
('B+', 8.00, 8.0, 'Good'),
('B', 7.00, 7.0, 'Above Average'),
('B-', 6.50, 6.5, 'Average'),
('C+', 6.00, 6.0, 'Below Average'),
('C', 5.00, 5.0, 'Poor'),
('C-', 4.50, 4.5, 'Very Poor'),
('D+', 4.00, 4.0, 'Fail'),
('D', 3.00, 3.0, 'Fail'),
('F', 0.00, 0.0, 'Fail');

-- Enable RLS
ALTER TABLE public.grades ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.grade_audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.grade_value_map ENABLE ROW LEVEL SECURITY;

-- RLS Policies for grades
CREATE POLICY "Faculty can manage grades for their courses" ON public.grades
FOR ALL USING (
  has_role(auth.uid(), 'admin') OR 
  has_role(auth.uid(), 'sub_admin') OR
  (has_role(auth.uid(), 'faculty') AND faculty_id = auth.uid() AND 
   EXISTS(SELECT 1 FROM public.course_faculty_assignments cfa 
          WHERE cfa.faculty_id = auth.uid() AND cfa.course_id = grades.course_id AND cfa.is_active = true))
);

CREATE POLICY "Students can view their grades" ON public.grades
FOR SELECT USING (
  student_id = auth.uid() OR
  has_role(auth.uid(), 'admin') OR 
  has_role(auth.uid(), 'sub_admin') OR
  has_role(auth.uid(), 'faculty') OR
  has_role(auth.uid(), 'hod')
);

-- RLS Policies for audit log
CREATE POLICY "Grade audit viewable by relevant users" ON public.grade_audit_log
FOR SELECT USING (
  has_role(auth.uid(), 'admin') OR 
  has_role(auth.uid(), 'sub_admin') OR
  changed_by = auth.uid() OR
  EXISTS(SELECT 1 FROM public.grades g WHERE g.id = grade_audit_log.grade_id AND 
         (g.student_id = auth.uid() OR g.faculty_id = auth.uid()))
);

CREATE POLICY "System can insert audit log" ON public.grade_audit_log
FOR INSERT WITH CHECK (true);

-- RLS for grade value map (readable by all authenticated users)
CREATE POLICY "Grade values readable by authenticated" ON public.grade_value_map
FOR SELECT USING (auth.role() = 'authenticated');

-- Function to calculate numeric grade value
CREATE OR REPLACE FUNCTION public.get_grade_numeric_value(grade_input grade_type)
RETURNS DECIMAL(3,2)
LANGUAGE SQL
STABLE
AS $$
  SELECT numeric_value FROM public.grade_value_map WHERE grade = grade_input;
$$;

-- Function to get final grade for a student-course combination
CREATE OR REPLACE FUNCTION public.get_student_final_grade(p_student_id UUID, p_course_id UUID)
RETURNS TABLE(
  final_grade grade_type,
  final_numeric DECIMAL(3,2),
  grade_count INTEGER,
  faculty_grades JSONB
)
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  grade_record RECORD;
  total_weighted_score DECIMAL(10,4) := 0;
  total_weight DECIMAL(3,2) := 0;
  calculated_numeric DECIMAL(3,2);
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

-- Function to audit grade changes
CREATE OR REPLACE FUNCTION public.audit_grade_change()
RETURNS TRIGGER
LANGUAGE plpgsql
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

-- Create trigger for grade auditing
CREATE TRIGGER audit_grade_changes
  AFTER INSERT OR UPDATE ON public.grades
  FOR EACH ROW EXECUTE FUNCTION public.audit_grade_change();

-- Trigger to auto-calculate numeric value on grade insert/update
CREATE OR REPLACE FUNCTION public.set_grade_numeric_value()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.grade_numeric := public.get_grade_numeric_value(NEW.grade);
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

CREATE TRIGGER set_grade_numeric_trigger
  BEFORE INSERT OR UPDATE ON public.grades
  FOR EACH ROW EXECUTE FUNCTION public.set_grade_numeric_value();

-- Update trigger for updated_at
CREATE TRIGGER update_grades_updated_at
  BEFORE UPDATE ON public.grades
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();