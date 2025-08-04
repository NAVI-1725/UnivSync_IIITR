-- Create unique constraint for leave policies
ALTER TABLE public.leave_policies 
ADD CONSTRAINT unique_leave_policy_type_role 
UNIQUE (leave_type, role_type);

-- Now insert leave policies for faculty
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
  ('casual', 'faculty', 8, NULL, false, false, 'hod', true, (SELECT id FROM auth.users LIMIT 1)),
  ('medical', 'faculty', 10, NULL, false, false, 'hod', true, (SELECT id FROM auth.users LIMIT 1)),
  ('academic', 'faculty', 5, NULL, false, true, 'hod', true, (SELECT id FROM auth.users LIMIT 1)),
  ('earned', 'faculty', 15, NULL, true, false, 'hod', true, (SELECT id FROM auth.users LIMIT 1)),
  ('casual', 'hod', 8, NULL, false, false, 'dean', true, (SELECT id FROM auth.users LIMIT 1)),
  ('medical', 'hod', 10, NULL, false, false, 'dean', true, (SELECT id FROM auth.users LIMIT 1)),
  ('academic', 'hod', 5, NULL, false, true, 'dean', true, (SELECT id FROM auth.users LIMIT 1)),
  ('earned', 'hod', 15, NULL, true, false, 'dean', true, (SELECT id FROM auth.users LIMIT 1))
ON CONFLICT (leave_type, role_type) DO UPDATE SET
  max_days_per_year = EXCLUDED.max_days_per_year,
  max_days_per_month = EXCLUDED.max_days_per_month,
  is_transferable = EXCLUDED.is_transferable,
  requires_document = EXCLUDED.requires_document,
  approver_role = EXCLUDED.approver_role,
  is_active = EXCLUDED.is_active;