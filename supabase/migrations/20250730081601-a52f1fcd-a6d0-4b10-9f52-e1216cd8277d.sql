-- Fix function search path mutable security warnings
CREATE OR REPLACE FUNCTION public.auto_initialize_faculty_staff_leave_balances()
RETURNS TRIGGER 
LANGUAGE plpgsql 
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  -- Only initialize for faculty, staff, and hod roles
  IF NEW.role IN ('faculty', 'staff', 'hod') THEN
    PERFORM public.initialize_leave_balances(NEW.id, NEW.role);
  END IF;
  RETURN NEW;
END;
$$;

-- Add missing leave type for faculty/staff
INSERT INTO public.leave_policies (
  leave_type, 
  role_type, 
  max_days_per_year, 
  max_days_per_month,
  is_transferable, 
  requires_document, 
  approver_role,
  is_active,
  created_by
) VALUES 
('on_duty', 'staff', 5, NULL, false, true, 'sub_admin', true, (SELECT id FROM profiles WHERE role = 'admin' LIMIT 1))
ON CONFLICT (role_type, leave_type) DO NOTHING;