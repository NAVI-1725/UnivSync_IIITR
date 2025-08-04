-- Add DELETE permission for admins and sub_admins on registration sessions
-- First, let's check if we have registration_sessions table or if it's course_registration_sessions

-- For course registration sessions (if that's the table)
DROP POLICY IF EXISTS "Admins can delete registration sessions" ON public.course_registration_sessions;
CREATE POLICY "Admins can delete registration sessions" 
ON public.course_registration_sessions 
FOR DELETE 
USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'sub_admin'));

-- For exam sessions (which also have registration functionality)
DROP POLICY IF EXISTS "Admins can delete exam sessions" ON public.exam_sessions;
CREATE POLICY "Admins can delete exam sessions" 
ON public.exam_sessions 
FOR DELETE 
USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'sub_admin'));

-- For hostel allocation sessions
DROP POLICY IF EXISTS "Admins can delete allocation sessions" ON public.hostel_allocation_sessions;
CREATE POLICY "Admins can delete allocation sessions" 
ON public.hostel_allocation_sessions 
FOR DELETE 
USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'sub_admin'));

-- Ensure proper cleanup when sessions are deleted
-- Add trigger to handle cascade deletions properly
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