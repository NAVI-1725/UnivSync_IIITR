-- Create withdrawal_requests table for course withdrawal module
CREATE TABLE public.withdrawal_requests (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  student_id UUID NOT NULL,
  course_id UUID NOT NULL,
  registration_id UUID NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  requested_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  reviewed_by UUID,
  reviewed_at TIMESTAMP WITH TIME ZONE,
  remarks TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.withdrawal_requests ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Students can create their own withdrawal requests" 
ON public.withdrawal_requests 
FOR INSERT 
WITH CHECK (student_id = auth.uid());

CREATE POLICY "Students can view their own withdrawal requests" 
ON public.withdrawal_requests 
FOR SELECT 
USING (
  student_id = auth.uid() OR 
  has_role(auth.uid(), 'faculty'::text) OR 
  has_role(auth.uid(), 'hod'::text) OR 
  has_role(auth.uid(), 'admin'::text) OR 
  has_role(auth.uid(), 'sub_admin'::text)
);

CREATE POLICY "Faculty can review withdrawal requests" 
ON public.withdrawal_requests 
FOR UPDATE 
USING (
  has_role(auth.uid(), 'faculty'::text) OR 
  has_role(auth.uid(), 'hod'::text) OR 
  has_role(auth.uid(), 'admin'::text) OR 
  has_role(auth.uid(), 'sub_admin'::text)
);

-- Create system_settings table for admin settings
CREATE TABLE public.system_settings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  key TEXT NOT NULL UNIQUE,
  value JSONB NOT NULL,
  description TEXT,
  category TEXT NOT NULL DEFAULT 'general',
  updated_by UUID NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Admins can manage system settings" 
ON public.system_settings 
FOR ALL 
USING (has_role(auth.uid(), 'admin'::text) OR has_role(auth.uid(), 'sub_admin'::text));

CREATE POLICY "Authenticated users can view some settings" 
ON public.system_settings 
FOR SELECT 
USING (
  category IN ('public', 'branding') OR 
  has_role(auth.uid(), 'admin'::text) OR 
  has_role(auth.uid(), 'sub_admin'::text)
);

-- Insert default system settings
INSERT INTO public.system_settings (key, value, description, category, updated_by) VALUES
('institution_info', '{"name": "SUPERSYNC University", "address": "", "phone": "", "email": "", "website": ""}', 'Institution basic information', 'institution', '00000000-0000-0000-0000-000000000000'),
('academic_calendar', '{"current_semester": 1, "academic_year": 2024, "semester_start": null, "semester_end": null}', 'Academic calendar settings', 'academic', '00000000-0000-0000-0000-000000000000'),
('email_settings', '{"smtp_host": "", "smtp_port": 587, "smtp_user": "", "smtp_password": "", "from_email": ""}', 'Email/SMTP configuration', 'email', '00000000-0000-0000-0000-000000000000'),
('attendance_threshold', '{"minimum_percentage": 75, "warning_percentage": 70}', 'Attendance threshold settings', 'academic', '00000000-0000-0000-0000-000000000000'),
('branding', '{"primary_color": "#2563eb", "secondary_color": "#64748b", "logo_url": ""}', 'Branding and theme settings', 'branding', '00000000-0000-0000-0000-000000000000'),
('id_counters', '{"student": 1000, "faculty": 100, "staff": 100, "sub_admin": 10}', 'ID generation counters', 'system', '00000000-0000-0000-0000-000000000000');

-- Add trigger for updated_at
CREATE TRIGGER update_withdrawal_requests_updated_at
BEFORE UPDATE ON public.withdrawal_requests
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_system_settings_updated_at
BEFORE UPDATE ON public.system_settings
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Apply security configurations
UPDATE auth.config SET value = '300' WHERE parameter = 'otp_exp_in';
UPDATE auth.config SET value = 'true' WHERE parameter = 'password_min_length';