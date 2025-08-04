-- Add DELETE permission for admins and sub_admins on registration sessions
-- Based on actual tables in the database

-- For exam sessions (which handle exam registration)
DROP POLICY IF EXISTS "Admins can delete exam sessions" ON public.exam_sessions;
CREATE POLICY "Admins can delete exam sessions" 
ON public.exam_sessions 
FOR DELETE 
USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'sub_admin'));

-- For hostel allocation sessions (which handle hostel registration)
DROP POLICY IF EXISTS "Admins can delete allocation sessions" ON public.hostel_allocation_sessions;
CREATE POLICY "Admins can delete allocation sessions" 
ON public.hostel_allocation_sessions 
FOR DELETE 
USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'sub_admin'));

-- Create table for course registration sessions if it doesn't exist
CREATE TABLE IF NOT EXISTS public.course_registration_sessions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  session_name TEXT NOT NULL,
  description TEXT,
  academic_year INTEGER NOT NULL DEFAULT EXTRACT(year FROM now()),
  start_date TIMESTAMP WITH TIME ZONE NOT NULL,
  end_date TIMESTAMP WITH TIME ZONE NOT NULL,
  target_joining_years INTEGER[] DEFAULT ARRAY[2025],
  status TEXT NOT NULL DEFAULT 'draft',
  instructions TEXT,
  created_by UUID NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on course registration sessions
ALTER TABLE public.course_registration_sessions ENABLE ROW LEVEL SECURITY;

-- Add RLS policies for course registration sessions
CREATE POLICY "Admins can manage course registration sessions" 
ON public.course_registration_sessions 
FOR ALL 
USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'sub_admin'));

CREATE POLICY "Faculty and students can view published sessions" 
ON public.course_registration_sessions 
FOR SELECT 
USING ((status = 'published') OR has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'sub_admin') OR has_role(auth.uid(), 'faculty') OR has_role(auth.uid(), 'hod'));

-- Ensure proper cleanup when sessions are deleted
CREATE OR REPLACE FUNCTION public.cleanup_deleted_sessions()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  -- Log the deletion for audit purposes
  PERFORM public.log_action(
    'session_deleted',
    TG_TABLE_NAME,
    OLD.id::TEXT,
    row_to_json(OLD)::jsonb,
    NULL
  );
  
  RETURN OLD;
END;
$$;

-- Apply cleanup trigger to relevant tables
DROP TRIGGER IF EXISTS cleanup_exam_sessions_on_delete ON public.exam_sessions;
CREATE TRIGGER cleanup_exam_sessions_on_delete
  BEFORE DELETE ON public.exam_sessions
  FOR EACH ROW
  EXECUTE FUNCTION public.cleanup_deleted_sessions();

DROP TRIGGER IF EXISTS cleanup_hostel_sessions_on_delete ON public.hostel_allocation_sessions;
CREATE TRIGGER cleanup_hostel_sessions_on_delete
  BEFORE DELETE ON public.hostel_allocation_sessions
  FOR EACH ROW
  EXECUTE FUNCTION public.cleanup_deleted_sessions();

DROP TRIGGER IF EXISTS cleanup_course_sessions_on_delete ON public.course_registration_sessions;
CREATE TRIGGER cleanup_course_sessions_on_delete
  BEFORE DELETE ON public.course_registration_sessions
  FOR EACH ROW
  EXECUTE FUNCTION public.cleanup_deleted_sessions();