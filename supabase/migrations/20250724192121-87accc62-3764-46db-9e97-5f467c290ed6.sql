-- Create maintenance escalation function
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

-- Create super admin profile
INSERT INTO public.profiles (
  id,
  user_id_custom,
  email,
  full_name,
  role,
  is_active
) VALUES (
  '00000000-0000-0000-0000-000000000001',
  'ADMIN',
  'admin@iiitr.ac.in',
  'Super Administrator',
  'admin',
  true
) ON CONFLICT (id) DO UPDATE SET
  user_id_custom = EXCLUDED.user_id_custom,
  email = EXCLUDED.email,
  full_name = EXCLUDED.full_name,
  role = EXCLUDED.role,
  is_active = EXCLUDED.is_active;