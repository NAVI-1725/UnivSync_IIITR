-- Create enum for user roles
CREATE TYPE public.user_role AS ENUM (
  'student', 'faculty', 'staff', 'hostel_warden', 'mess_warden', 
  'hod', 'dean', 'sub_admin', 'admin'
);

-- Create enum for branch/department
CREATE TYPE public.branch_type AS ENUM (
  'cs', 'ece', 'ee', 'me', 'ce', 'it', 'bt', 'ch'
);

-- Create profiles table for all users
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  user_id_custom TEXT UNIQUE NOT NULL, -- CS22B1001, FA_CS22B1001, etc.
  email TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  role user_role NOT NULL DEFAULT 'student',
  branch branch_type,
  year INTEGER,
  phone TEXT,
  address TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Create user_role_assignments for multiple roles per user
CREATE TABLE public.user_role_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  role user_role NOT NULL,
  assigned_by UUID REFERENCES auth.users(id),
  assigned_at TIMESTAMPTZ DEFAULT now(),
  is_active BOOLEAN DEFAULT true,
  UNIQUE(user_id, role)
);

-- Create audit_logs table
CREATE TABLE public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id),
  action TEXT NOT NULL,
  table_name TEXT,
  record_id TEXT,
  old_values JSONB,
  new_values JSONB,
  ip_address INET,
  user_agent TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Create courses table
CREATE TABLE public.courses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_code TEXT UNIQUE NOT NULL,
  course_name TEXT NOT NULL,
  credits INTEGER NOT NULL DEFAULT 3,
  branch branch_type,
  semester INTEGER,
  faculty_id UUID REFERENCES auth.users(id),
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Create course_registrations table
CREATE TABLE public.course_registrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  course_id UUID REFERENCES public.courses(id) ON DELETE CASCADE,
  registration_date TIMESTAMPTZ DEFAULT now(),
  status TEXT DEFAULT 'pending', -- pending, fa_approved, hod_approved, rejected
  fa_approved_by UUID REFERENCES auth.users(id),
  fa_approved_at TIMESTAMPTZ,
  hod_approved_by UUID REFERENCES auth.users(id),
  hod_approved_at TIMESTAMPTZ,
  rejection_reason TEXT,
  UNIQUE(student_id, course_id)
);

-- Create leave_requests table
CREATE TABLE public.leave_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  leave_type TEXT NOT NULL, -- sick, casual, emergency, etc.
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  reason TEXT NOT NULL,
  status TEXT DEFAULT 'pending', -- pending, fa_approved, hod_approved, dean_approved, rejected
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Create leave_request_history table
CREATE TABLE public.leave_request_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  leave_request_id UUID REFERENCES public.leave_requests(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  approved_by UUID REFERENCES auth.users(id),
  comments TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Create grievances table
CREATE TABLE public.grievances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL, -- academic, financial, hostel, mess, other
  priority TEXT DEFAULT 'medium', -- low, medium, high, urgent
  status TEXT DEFAULT 'submitted', -- submitted, under_review, resolved, escalated
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Create system_settings table
CREATE TABLE public.system_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT UNIQUE NOT NULL,
  value JSONB NOT NULL,
  description TEXT,
  updated_by UUID REFERENCES auth.users(id),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_role_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leave_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leave_request_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.grievances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;

-- Create security definer function to check user roles
CREATE OR REPLACE FUNCTION public.get_user_roles(check_user_id UUID DEFAULT auth.uid())
RETURNS TEXT[]
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT ARRAY_AGG(role::TEXT)
  FROM public.user_role_assignments 
  WHERE user_id = check_user_id AND is_active = true;
$$;

-- Create function to check if user has specific role
CREATE OR REPLACE FUNCTION public.has_role(check_user_id UUID, required_role TEXT)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 
    FROM public.user_role_assignments 
    WHERE user_id = check_user_id 
    AND role::TEXT = required_role 
    AND is_active = true
  );
$$;

-- RLS Policies for profiles
CREATE POLICY "Users can view their own profile" ON public.profiles
  FOR SELECT USING (id = auth.uid());

CREATE POLICY "Admins can view all profiles" ON public.profiles
  FOR ALL USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'sub_admin'));

-- RLS Policies for user_role_assignments
CREATE POLICY "Users can view their own roles" ON public.user_role_assignments
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "Admins can manage roles" ON public.user_role_assignments
  FOR ALL USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'sub_admin'));

-- RLS Policies for courses
CREATE POLICY "Everyone can view active courses" ON public.courses
  FOR SELECT USING (is_active = true);

CREATE POLICY "Faculty and admins can manage courses" ON public.courses
  FOR ALL USING (
    public.has_role(auth.uid(), 'admin') OR 
    public.has_role(auth.uid(), 'sub_admin') OR 
    public.has_role(auth.uid(), 'faculty') OR 
    public.has_role(auth.uid(), 'hod')
  );

-- RLS Policies for course_registrations
CREATE POLICY "Students can view/create their registrations" ON public.course_registrations
  FOR ALL USING (
    student_id = auth.uid() OR 
    public.has_role(auth.uid(), 'faculty') OR 
    public.has_role(auth.uid(), 'hod') OR 
    public.has_role(auth.uid(), 'admin')
  );

-- RLS Policies for leave_requests
CREATE POLICY "Users can manage their leave requests" ON public.leave_requests
  FOR ALL USING (
    user_id = auth.uid() OR 
    public.has_role(auth.uid(), 'faculty') OR 
    public.has_role(auth.uid(), 'hod') OR 
    public.has_role(auth.uid(), 'dean') OR 
    public.has_role(auth.uid(), 'admin')
  );

-- RLS Policies for audit_logs
CREATE POLICY "Admins can view audit logs" ON public.audit_logs
  FOR SELECT USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'sub_admin'));

-- Insert system settings
INSERT INTO public.system_settings (key, value, description) VALUES 
('id_counters', '{"student": 1000, "faculty": 1000, "staff": 1000, "sub_admin": 1000}', 'Auto-increment counters for ID generation'),
('academic_year', '"2024-2025"', 'Current academic year'),
('system_announcements', '[]', 'System-wide announcements'),
('default_passwords', '{"use_id_as_password": true}', 'Default password settings');

-- Create function to generate custom user IDs
CREATE OR REPLACE FUNCTION public.generate_user_id(
  p_role user_role,
  p_branch branch_type DEFAULT NULL,
  p_year INTEGER DEFAULT NULL
) RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  counter_key TEXT;
  current_counter INTEGER;
  new_id TEXT;
  settings JSONB;
BEGIN
  -- Get current counters
  SELECT value INTO settings FROM public.system_settings WHERE key = 'id_counters';
  
  CASE p_role
    WHEN 'student' THEN
      counter_key := 'student';
      current_counter := (settings->>counter_key)::INTEGER + 1;
      new_id := UPPER(p_branch::TEXT) || COALESCE(p_year, EXTRACT(YEAR FROM NOW())::INTEGER) || 'B' || LPAD(current_counter::TEXT, 4, '0');
    
    WHEN 'faculty' THEN
      counter_key := 'faculty';
      current_counter := (settings->>counter_key)::INTEGER + 1;
      new_id := 'FA' || UPPER(COALESCE(p_branch::TEXT, 'GEN')) || COALESCE(p_year, EXTRACT(YEAR FROM NOW())::INTEGER) || 'B' || LPAD(current_counter::TEXT, 4, '0');
    
    WHEN 'staff' THEN
      counter_key := 'staff';
      current_counter := (settings->>counter_key)::INTEGER + 1;
      new_id := 'SF' || UPPER(COALESCE(p_branch::TEXT, 'GEN')) || COALESCE(p_year, EXTRACT(YEAR FROM NOW())::INTEGER) || 'B' || LPAD(current_counter::TEXT, 4, '0');
    
    WHEN 'sub_admin' THEN
      counter_key := 'sub_admin';
      current_counter := (settings->>counter_key)::INTEGER + 1;
      new_id := 'SUBADMIN' || COALESCE(p_year, EXTRACT(YEAR FROM NOW())::INTEGER) || 'B' || LPAD(current_counter::TEXT, 4, '0');
    
    ELSE
      counter_key := 'staff';
      current_counter := (settings->>counter_key)::INTEGER + 1;
      new_id := 'USR' || COALESCE(p_year, EXTRACT(YEAR FROM NOW())::INTEGER) || 'B' || LPAD(current_counter::TEXT, 4, '0');
  END CASE;
  
  -- Update counter
  settings := jsonb_set(settings, ARRAY[counter_key], (current_counter)::TEXT::jsonb);
  UPDATE public.system_settings SET value = settings WHERE key = 'id_counters';
  
  RETURN new_id;
END;
$$;

-- Create function to handle new user creation
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  user_role_val user_role;
  branch_val branch_type;
  year_val INTEGER;
  custom_id TEXT;
BEGIN
  -- Extract metadata
  user_role_val := COALESCE((NEW.raw_user_meta_data ->> 'role')::user_role, 'student');
  branch_val := (NEW.raw_user_meta_data ->> 'branch')::branch_type;
  year_val := (NEW.raw_user_meta_data ->> 'year')::INTEGER;
  
  -- Generate custom ID
  custom_id := public.generate_user_id(user_role_val, branch_val, year_val);
  
  -- Insert into profiles
  INSERT INTO public.profiles (
    id, 
    user_id_custom, 
    email, 
    full_name, 
    role, 
    branch, 
    year,
    phone
  ) VALUES (
    NEW.id,
    custom_id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    user_role_val,
    branch_val,
    year_val,
    NEW.raw_user_meta_data ->> 'phone'
  );
  
  -- Assign role
  INSERT INTO public.user_role_assignments (user_id, role, assigned_by)
  VALUES (NEW.id, user_role_val, NEW.id);
  
  RETURN NEW;
END;
$$;

-- Create trigger for new user creation
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Create function to log actions
CREATE OR REPLACE FUNCTION public.log_action(
  p_action TEXT,
  p_table_name TEXT DEFAULT NULL,
  p_record_id TEXT DEFAULT NULL,
  p_old_values JSONB DEFAULT NULL,
  p_new_values JSONB DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  INSERT INTO public.audit_logs (
    user_id, action, table_name, record_id, old_values, new_values
  ) VALUES (
    auth.uid(), p_action, p_table_name, p_record_id, p_old_values, p_new_values
  );
END;
$$;