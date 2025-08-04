-- Initialize default leave policies for Faculty & Staff based on IIT standards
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
-- Faculty Leave Policies
('casual', 'faculty', 8, NULL, false, false, 'hod', true, (SELECT id FROM profiles WHERE role = 'admin' LIMIT 1)),
('earned', 'faculty', 30, NULL, true, false, 'hod', true, (SELECT id FROM profiles WHERE role = 'admin' LIMIT 1)),
('medical', 'faculty', 15, NULL, false, true, 'hod', true, (SELECT id FROM profiles WHERE role = 'admin' LIMIT 1)),
('on_duty', 'faculty', 10, NULL, false, true, 'hod', true, (SELECT id FROM profiles WHERE role = 'admin' LIMIT 1)),

-- Staff Leave Policies  
('casual', 'staff', 8, NULL, false, false, 'sub_admin', true, (SELECT id FROM profiles WHERE role = 'admin' LIMIT 1)),
('earned', 'staff', 30, NULL, true, false, 'sub_admin', true, (SELECT id FROM profiles WHERE role = 'admin' LIMIT 1)),
('medical', 'staff', 15, NULL, false, true, 'sub_admin', true, (SELECT id FROM profiles WHERE role = 'admin' LIMIT 1)),

-- HOD Leave Policies
('casual', 'hod', 8, NULL, false, false, 'dean', true, (SELECT id FROM profiles WHERE role = 'admin' LIMIT 1)),
('earned', 'hod', 30, NULL, true, false, 'dean', true, (SELECT id FROM profiles WHERE role = 'admin' LIMIT 1)),
('medical', 'hod', 15, NULL, false, true, 'dean', true, (SELECT id FROM profiles WHERE role = 'admin' LIMIT 1)),
('on_duty', 'hod', 10, NULL, false, true, 'dean', true, (SELECT id FROM profiles WHERE role = 'admin' LIMIT 1))

ON CONFLICT (role_type, leave_type) DO UPDATE SET
  max_days_per_year = EXCLUDED.max_days_per_year,
  is_transferable = EXCLUDED.is_transferable,
  requires_document = EXCLUDED.requires_document,
  approver_role = EXCLUDED.approver_role,
  is_active = EXCLUDED.is_active;

-- Create function to auto-initialize leave balances for new faculty/staff
CREATE OR REPLACE FUNCTION public.auto_initialize_faculty_staff_leave_balances()
RETURNS TRIGGER AS $$
BEGIN
  -- Only initialize for faculty, staff, and hod roles
  IF NEW.role IN ('faculty', 'staff', 'hod') THEN
    PERFORM public.initialize_leave_balances(NEW.id, NEW.role);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger to auto-initialize leave balances on profile creation
DROP TRIGGER IF EXISTS trigger_auto_initialize_leave_balances ON public.profiles;
CREATE TRIGGER trigger_auto_initialize_leave_balances
  AFTER INSERT ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.auto_initialize_faculty_staff_leave_balances();

-- Initialize leave balances for existing faculty/staff without balances
DO $$
DECLARE
  profile_record RECORD;
BEGIN
  FOR profile_record IN 
    SELECT p.id, p.role 
    FROM public.profiles p
    LEFT JOIN public.leave_balances lb ON p.id = lb.user_id 
      AND lb.academic_year = EXTRACT(year FROM now())
    WHERE p.role IN ('faculty', 'staff', 'hod') 
      AND p.is_active = true
      AND lb.user_id IS NULL
  LOOP
    PERFORM public.initialize_leave_balances(profile_record.id, profile_record.role);
  END LOOP;
END $$;