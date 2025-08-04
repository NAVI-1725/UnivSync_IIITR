-- Add alumni tracking fields to profiles table
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS is_alumni BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS graduation_year INTEGER,
ADD COLUMN IF NOT EXISTS academic_status TEXT DEFAULT 'active' CHECK (academic_status IN ('active', 'graduated', 'suspended', 'withdrawn'));

-- Create batch lifecycle tracking table
CREATE TABLE IF NOT EXISTS public.batch_lifecycle (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  branch branch_type NOT NULL,
  joining_year INTEGER NOT NULL,
  graduation_year INTEGER,
  total_students INTEGER DEFAULT 0,
  graduated_students INTEGER DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'graduated', 'archived')),
  finalized_by UUID,
  finalized_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(branch, joining_year)
);

-- Enable RLS on batch_lifecycle
ALTER TABLE public.batch_lifecycle ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for batch_lifecycle
CREATE POLICY "Admins can manage batch lifecycle" 
ON public.batch_lifecycle 
FOR ALL 
USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'sub_admin'));

CREATE POLICY "Staff can view batch lifecycle" 
ON public.batch_lifecycle 
FOR SELECT 
USING (
  has_role(auth.uid(), 'admin') OR 
  has_role(auth.uid(), 'sub_admin') OR 
  has_role(auth.uid(), 'faculty') OR 
  has_role(auth.uid(), 'hod')
);

-- Create function to check if student should be graduated
CREATE OR REPLACE FUNCTION public.should_graduate_student(p_joining_year INTEGER, p_current_academic_year INTEGER DEFAULT NULL)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  current_year INTEGER;
  student_year INTEGER;
BEGIN
  -- Get current academic year from system settings if not provided
  IF p_current_academic_year IS NULL THEN
    SELECT (value::text)::INTEGER INTO current_year
    FROM public.system_settings 
    WHERE key = 'current_academic_year';
  ELSE
    current_year := p_current_academic_year;
  END IF;
  
  -- Calculate student year
  student_year := current_year - p_joining_year + 1;
  
  -- Students should graduate after 4 years
  RETURN student_year > 4;
END;
$function$;

-- Create function to mark batch as graduated
CREATE OR REPLACE FUNCTION public.mark_batch_graduated(
  p_branch branch_type,
  p_joining_year INTEGER,
  p_graduation_year INTEGER DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  grad_year INTEGER;
  student_count INTEGER;
  updated_count INTEGER;
  result JSONB;
BEGIN
  -- Set graduation year to current academic year if not provided
  IF p_graduation_year IS NULL THEN
    SELECT (value::text)::INTEGER INTO grad_year
    FROM public.system_settings 
    WHERE key = 'current_academic_year';
  ELSE
    grad_year := p_graduation_year;
  END IF;
  
  -- Count students in this batch
  SELECT COUNT(*) INTO student_count
  FROM public.profiles 
  WHERE branch = p_branch AND joining_year = p_joining_year AND role = 'student';
  
  -- Update students to alumni status
  UPDATE public.profiles 
  SET 
    is_alumni = true,
    graduation_year = grad_year,
    academic_status = 'graduated',
    updated_at = now()
  WHERE branch = p_branch 
    AND joining_year = p_joining_year 
    AND role = 'student'
    AND is_alumni = false;
  
  GET DIAGNOSTICS updated_count = ROW_COUNT;
  
  -- Insert or update batch lifecycle record
  INSERT INTO public.batch_lifecycle (
    branch, joining_year, graduation_year, total_students, 
    graduated_students, status, finalized_by, finalized_at
  ) VALUES (
    p_branch, p_joining_year, grad_year, student_count,
    updated_count, 'graduated', auth.uid(), now()
  )
  ON CONFLICT (branch, joining_year) 
  DO UPDATE SET
    graduation_year = grad_year,
    graduated_students = updated_count,
    status = 'graduated',
    finalized_by = auth.uid(),
    finalized_at = now(),
    updated_at = now();
  
  -- Log the action
  PERFORM public.log_action(
    'batch_graduated',
    'batch_lifecycle',
    p_branch::TEXT || '_' || p_joining_year::TEXT,
    NULL,
    jsonb_build_object(
      'branch', p_branch,
      'joining_year', p_joining_year,
      'graduation_year', grad_year,
      'students_graduated', updated_count
    )
  );
  
  result := jsonb_build_object(
    'success', true,
    'branch', p_branch,
    'joining_year', p_joining_year,
    'graduation_year', grad_year,
    'total_students', student_count,
    'graduated_students', updated_count
  );
  
  RETURN result;
END;
$function$;

-- Create function to get graduation eligibility
CREATE OR REPLACE FUNCTION public.get_graduation_eligible_batches()
RETURNS TABLE(
  branch branch_type,
  joining_year INTEGER,
  student_count INTEGER,
  should_graduate BOOLEAN,
  current_year INTEGER
)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  current_academic_year INTEGER;
BEGIN
  -- Get current academic year
  SELECT (value::text)::INTEGER INTO current_academic_year
  FROM public.system_settings 
  WHERE key = 'current_academic_year';
  
  RETURN QUERY
  SELECT 
    p.branch,
    p.joining_year,
    COUNT(*)::INTEGER as student_count,
    public.should_graduate_student(p.joining_year, current_academic_year) as should_graduate,
    (current_academic_year - p.joining_year + 1) as current_year
  FROM public.profiles p
  WHERE p.role = 'student' 
    AND p.is_alumni = false
    AND p.joining_year IS NOT NULL
    AND p.branch IS NOT NULL
  GROUP BY p.branch, p.joining_year
  ORDER BY p.joining_year ASC, p.branch ASC;
END;
$function$;

-- Update RLS policies to restrict alumni access
CREATE POLICY "Alumni cannot modify course registrations" 
ON public.course_registrations 
FOR INSERT 
WITH CHECK (
  NOT EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = auth.uid() AND is_alumni = true
  )
);

CREATE POLICY "Alumni cannot modify leave requests" 
ON public.leave_requests 
FOR INSERT 
WITH CHECK (
  NOT EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = auth.uid() AND is_alumni = true
  )
);

CREATE POLICY "Alumni cannot modify exam registrations" 
ON public.exam_registrations 
FOR INSERT 
WITH CHECK (
  NOT EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = auth.uid() AND is_alumni = true
  )
);

CREATE POLICY "Alumni cannot modify grievances" 
ON public.grievances 
FOR INSERT 
WITH CHECK (
  NOT EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = auth.uid() AND is_alumni = true
  )
);

-- Create trigger to automatically update batch lifecycle when profiles change
CREATE OR REPLACE FUNCTION public.update_batch_lifecycle_trigger()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  -- Update batch lifecycle stats when student status changes
  IF (TG_OP = 'UPDATE' AND OLD.is_alumni != NEW.is_alumni) OR TG_OP = 'INSERT' THEN
    INSERT INTO public.batch_lifecycle (
      branch, joining_year, total_students, graduated_students, status
    )
    SELECT 
      NEW.branch,
      NEW.joining_year,
      COUNT(*) as total_students,
      COUNT(*) FILTER (WHERE is_alumni = true) as graduated_students,
      CASE 
        WHEN COUNT(*) FILTER (WHERE is_alumni = true) = COUNT(*) THEN 'graduated'
        ELSE 'active'
      END as status
    FROM public.profiles 
    WHERE branch = NEW.branch 
      AND joining_year = NEW.joining_year 
      AND role = 'student'
    GROUP BY branch, joining_year
    ON CONFLICT (branch, joining_year)
    DO UPDATE SET
      total_students = EXCLUDED.total_students,
      graduated_students = EXCLUDED.graduated_students,
      status = EXCLUDED.status,
      updated_at = now();
  END IF;
  
  RETURN COALESCE(NEW, OLD);
END;
$function$;

CREATE TRIGGER update_batch_lifecycle_on_profile_change
  AFTER INSERT OR UPDATE OF is_alumni, academic_status ON public.profiles
  FOR EACH ROW
  WHEN (NEW.role = 'student' AND NEW.joining_year IS NOT NULL AND NEW.branch IS NOT NULL)
  EXECUTE FUNCTION public.update_batch_lifecycle_trigger();