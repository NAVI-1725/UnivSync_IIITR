CREATE OR REPLACE FUNCTION public.escalate_maintenance_issues()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  UPDATE public.maintenance_issues 
  SET status = 'escalated_warden',
      escalated_at = now(),
      updated_at = now()
  WHERE status = 'resolved' 
    AND student_confirmed_at IS NULL 
    AND resolved_at < (now() - interval '3 days');
    
  UPDATE public.maintenance_issues 
  SET status = 'escalated_head',
      updated_at = now()
  WHERE status = 'escalated_warden'
    AND escalated_at < (now() - interval '7 days');
END;
$function$