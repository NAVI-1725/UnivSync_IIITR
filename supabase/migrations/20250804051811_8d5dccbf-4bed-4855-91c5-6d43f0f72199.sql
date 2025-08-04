-- Fix security warning for function search path
CREATE OR REPLACE FUNCTION public.has_additional_role(user_id_param uuid, role_type text)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = 'public'
AS $$
    SELECT CASE role_type
        WHEN 'faculty_advisor' THEN EXISTS (
            SELECT 1 FROM public.faculty_advisor_assignments 
            WHERE faculty_id = user_id_param AND is_active = true
        )
        WHEN 'hostel_warden' THEN EXISTS (
            SELECT 1 FROM public.hostel_warden_assignments 
            WHERE warden_id = user_id_param AND is_active = true
        )
        WHEN 'hod_dept' THEN EXISTS (
            SELECT 1 FROM public.hod_assignments 
            WHERE hod_id = user_id_param AND is_active = true
        )
        ELSE false
    END;
$$;