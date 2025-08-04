-- Create role_permissions table for Permission Matrix UI
CREATE TABLE public.role_permissions (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  role user_role NOT NULL,
  feature text NOT NULL,
  can_view boolean NOT NULL DEFAULT false,
  can_edit boolean NOT NULL DEFAULT false,
  can_export boolean NOT NULL DEFAULT false,
  can_delete boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users(id),
  UNIQUE(role, feature)
);

-- Enable RLS
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;

-- Create policies for role_permissions
CREATE POLICY "Admins can manage role permissions" 
ON public.role_permissions 
FOR ALL 
USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'sub_admin'));

CREATE POLICY "All authenticated users can view permissions" 
ON public.role_permissions 
FOR SELECT 
USING (auth.role() = 'authenticated');

-- Create updated_at trigger for role_permissions
CREATE TRIGGER update_role_permissions_updated_at
  BEFORE UPDATE ON public.role_permissions
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Insert default permission data
INSERT INTO public.role_permissions (role, feature, can_view, can_edit, can_export, can_delete) VALUES
-- Student permissions
('student', 'Dashboard', true, false, false, false),
('student', 'Profile', true, true, false, false),
('student', 'Courses', true, false, false, false),
('student', 'Grades', true, false, true, false),
('student', 'Attendance', true, false, false, false),
('student', 'Leave Management', true, true, false, false),
('student', 'Fee Management', true, false, true, false),
('student', 'Hostel Management', true, true, false, false),
('student', 'Grievances', true, true, false, false),

-- Faculty permissions
('faculty', 'Dashboard', true, false, false, false),
('faculty', 'Profile', true, true, false, false),
('faculty', 'Course Management', true, true, true, false),
('faculty', 'Grade Management', true, true, true, false),
('faculty', 'Attendance Management', true, true, true, false),
('faculty', 'Leave Management', true, true, false, false),
('faculty', 'Leave Approval', true, true, false, false),
('faculty', 'Student Management', true, false, true, false),

-- HOD permissions
('hod', 'Dashboard', true, false, false, false),
('hod', 'Profile', true, true, false, false),
('hod', 'Course Management', true, true, true, true),
('hod', 'Grade Management', true, true, true, false),
('hod', 'Attendance Management', true, true, true, false),
('hod', 'Leave Management', true, true, true, false),
('hod', 'Leave Approval', true, true, false, false),
('hod', 'Faculty Management', true, true, true, false),
('hod', 'Student Management', true, true, true, false),
('hod', 'Reports', true, false, true, false),

-- Dean permissions
('dean', 'Dashboard', true, false, false, false),
('dean', 'Profile', true, true, false, false),
('dean', 'Leave Approval', true, true, false, false),
('dean', 'Academic Reports', true, false, true, false),
('dean', 'Policy Management', true, true, false, false),

-- Hostel Warden permissions
('hostel_warden', 'Dashboard', true, false, false, false),
('hostel_warden', 'Profile', true, true, false, false),
('hostel_warden', 'Hostel Management', true, true, true, false),
('hostel_warden', 'Room Management', true, true, true, true),
('hostel_warden', 'Maintenance Issues', true, true, false, false),
('hostel_warden', 'Student Allocations', true, true, true, false),

-- Attender permissions
('attender', 'Dashboard', true, false, false, false),
('attender', 'Profile', true, true, false, false),
('attender', 'Maintenance Issues', true, true, false, false),

-- Sub Admin permissions
('sub_admin', 'Dashboard', true, false, false, false),
('sub_admin', 'Profile', true, true, false, false),
('sub_admin', 'User Management', true, true, true, true),
('sub_admin', 'Course Management', true, true, true, true),
('sub_admin', 'Grade Management', true, true, true, false),
('sub_admin', 'Fee Management', true, true, true, false),
('sub_admin', 'Leave Management', true, true, true, false),
('sub_admin', 'Hostel Management', true, true, true, false),
('sub_admin', 'Reports', true, false, true, false),

-- Admin permissions (full access)
('admin', 'Dashboard', true, false, false, false),
('admin', 'Profile', true, true, false, false),
('admin', 'User Management', true, true, true, true),
('admin', 'Role Management', true, true, true, true),
('admin', 'Permission Matrix', true, true, true, false),
('admin', 'Course Management', true, true, true, true),
('admin', 'Grade Management', true, true, true, true),
('admin', 'Grade Card Generator', true, true, true, false),
('admin', 'Attendance Management', true, true, true, false),
('admin', 'Leave Management', true, true, true, true),
('admin', 'Fee Management', true, true, true, true),
('admin', 'Hostel Management', true, true, true, true),
('admin', 'Grievance Management', true, true, true, true),
('admin', 'System Settings', true, true, false, false),
('admin', 'Reports', true, false, true, false),
('admin', 'Audit Logs', true, false, true, false);