-- Enhanced Leave Management Schema

-- Add leave_documents table for file uploads
CREATE TABLE public.leave_documents (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  leave_request_id UUID NOT NULL,
  document_type TEXT NOT NULL, -- 'medical_certificate', 'academic_proof', 'other'
  file_url TEXT NOT NULL,
  file_name TEXT NOT NULL,
  uploaded_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  uploaded_by UUID NOT NULL,
  is_verified BOOLEAN DEFAULT false,
  verified_by UUID,
  verified_at TIMESTAMP WITH TIME ZONE
);

-- Add leave_policies table for admin configuration
CREATE TABLE public.leave_policies (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  role_type user_role NOT NULL,
  leave_type TEXT NOT NULL,
  max_days_per_year INTEGER NOT NULL DEFAULT 0,
  max_days_per_month INTEGER,
  is_transferable BOOLEAN DEFAULT false,
  requires_document BOOLEAN DEFAULT false,
  approver_role user_role NOT NULL,
  is_active BOOLEAN DEFAULT true,
  created_by UUID NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Add leave_balances table to track remaining leave days
CREATE TABLE public.leave_balances (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  leave_type TEXT NOT NULL,
  total_allocated INTEGER NOT NULL DEFAULT 0,
  used_days INTEGER NOT NULL DEFAULT 0,
  remaining_days INTEGER NOT NULL DEFAULT 0,
  academic_year INTEGER NOT NULL DEFAULT EXTRACT(year FROM now()),
  last_updated TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(user_id, leave_type, academic_year)
);

-- Add auto_attendance_log table to track attendance marking
CREATE TABLE public.auto_attendance_log (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  leave_request_id UUID NOT NULL,
  student_id UUID NOT NULL,
  course_id UUID NOT NULL,
  class_date DATE NOT NULL,
  faculty_notified_at TIMESTAMP WITH TIME ZONE,
  attendance_marked_at TIMESTAMP WITH TIME ZONE,
  marked_by UUID,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enhance leave_requests table with new columns
ALTER TABLE public.leave_requests 
ADD COLUMN IF NOT EXISTS leave_category TEXT DEFAULT 'general', -- 'general', 'medical', 'academic'
ADD COLUMN IF NOT EXISTS document_required BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS document_uploaded BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS document_due_date DATE,
ADD COLUMN IF NOT EXISTS auto_attendance_applied BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS hostel_warden_notified BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS attender_notified BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS approver_level INTEGER DEFAULT 1, -- 1=FA, 2=HoD, 3=Dean
ADD COLUMN IF NOT EXISTS current_approver_role user_role,
ADD COLUMN IF NOT EXISTS leave_balance_updated BOOLEAN DEFAULT false;

-- Enable RLS on new tables
ALTER TABLE public.leave_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leave_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leave_balances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.auto_attendance_log ENABLE ROW LEVEL SECURITY;

-- RLS Policies for leave_documents
CREATE POLICY "Users can view their leave documents" 
ON public.leave_documents 
FOR SELECT 
USING (
  EXISTS (
    SELECT 1 FROM public.leave_requests lr 
    WHERE lr.id = leave_request_id AND lr.user_id = auth.uid()
  ) OR 
  has_role(auth.uid(), 'admin') OR 
  has_role(auth.uid(), 'sub_admin') OR 
  has_role(auth.uid(), 'faculty') OR 
  has_role(auth.uid(), 'hod')
);

CREATE POLICY "Users can upload their leave documents" 
ON public.leave_documents 
FOR INSERT 
WITH CHECK (
  uploaded_by = auth.uid() AND
  EXISTS (
    SELECT 1 FROM public.leave_requests lr 
    WHERE lr.id = leave_request_id AND lr.user_id = auth.uid()
  )
);

CREATE POLICY "Admins and faculty can verify documents" 
ON public.leave_documents 
FOR UPDATE 
USING (
  has_role(auth.uid(), 'admin') OR 
  has_role(auth.uid(), 'sub_admin') OR 
  has_role(auth.uid(), 'faculty') OR 
  has_role(auth.uid(), 'hod')
);

-- RLS Policies for leave_policies
CREATE POLICY "All authenticated users can view leave policies" 
ON public.leave_policies 
FOR SELECT 
USING (auth.role() = 'authenticated');

CREATE POLICY "Admins can manage leave policies" 
ON public.leave_policies 
FOR ALL 
USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'sub_admin'));

-- RLS Policies for leave_balances
CREATE POLICY "Users can view their leave balances" 
ON public.leave_balances 
FOR SELECT 
USING (
  user_id = auth.uid() OR 
  has_role(auth.uid(), 'admin') OR 
  has_role(auth.uid(), 'sub_admin') OR 
  has_role(auth.uid(), 'hod')
);

CREATE POLICY "System can manage leave balances" 
ON public.leave_balances 
FOR ALL 
USING (
  has_role(auth.uid(), 'admin') OR 
  has_role(auth.uid(), 'sub_admin')
);

-- RLS Policies for auto_attendance_log
CREATE POLICY "Students can view their attendance logs" 
ON public.auto_attendance_log 
FOR SELECT 
USING (
  student_id = auth.uid() OR 
  has_role(auth.uid(), 'admin') OR 
  has_role(auth.uid(), 'sub_admin') OR 
  has_role(auth.uid(), 'faculty')
);

CREATE POLICY "System can create attendance logs" 
ON public.auto_attendance_log 
FOR INSERT 
WITH CHECK (true); -- Will be managed by edge functions

-- Insert default leave policies
INSERT INTO public.leave_policies (role_type, leave_type, max_days_per_year, is_transferable, requires_document, approver_role, created_by) VALUES
-- Student policies
('student', 'general', 10, false, false, 'faculty', (SELECT id FROM public.profiles WHERE role = 'admin' LIMIT 1)),
('student', 'medical', 15, false, true, 'faculty', (SELECT id FROM public.profiles WHERE role = 'admin' LIMIT 1)),
('student', 'academic', 20, false, true, 'faculty', (SELECT id FROM public.profiles WHERE role = 'admin' LIMIT 1)),

-- Faculty policies
('faculty', 'casual', 12, false, false, 'hod', (SELECT id FROM public.profiles WHERE role = 'admin' LIMIT 1)),
('faculty', 'medical', 20, true, true, 'hod', (SELECT id FROM public.profiles WHERE role = 'admin' LIMIT 1)),
('faculty', 'earned', 30, true, false, 'hod', (SELECT id FROM public.profiles WHERE role = 'admin' LIMIT 1)),
('faculty', 'duty', 0, false, false, 'admin', (SELECT id FROM public.profiles WHERE role = 'admin' LIMIT 1)),

-- Staff policies
('staff', 'casual', 12, false, false, 'sub_admin', (SELECT id FROM public.profiles WHERE role = 'admin' LIMIT 1)),
('staff', 'medical', 15, false, true, 'sub_admin', (SELECT id FROM public.profiles WHERE role = 'admin' LIMIT 1));

-- Create triggers for updated_at
CREATE TRIGGER update_leave_policies_updated_at
BEFORE UPDATE ON public.leave_policies
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_leave_balances_updated_at
BEFORE UPDATE ON public.leave_balances
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Function to initialize leave balances for users
CREATE OR REPLACE FUNCTION public.initialize_leave_balances(p_user_id UUID, p_role user_role)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  policy_record RECORD;
  current_year INTEGER := EXTRACT(year FROM now());
BEGIN
  FOR policy_record IN 
    SELECT * FROM public.leave_policies 
    WHERE role_type = p_role AND is_active = true
  LOOP
    INSERT INTO public.leave_balances (
      user_id, 
      leave_type, 
      total_allocated, 
      remaining_days, 
      academic_year
    ) VALUES (
      p_user_id,
      policy_record.leave_type,
      policy_record.max_days_per_year,
      policy_record.max_days_per_year,
      current_year
    ) ON CONFLICT (user_id, leave_type, academic_year) DO NOTHING;
  END LOOP;
END;
$$;

-- Function to update leave balance after approval
CREATE OR REPLACE FUNCTION public.update_leave_balance(p_leave_request_id UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  leave_record RECORD;
  leave_days INTEGER;
BEGIN
  SELECT lr.*, 
         (lr.end_date - lr.start_date + 1) as days_requested
  INTO leave_record
  FROM public.leave_requests lr
  WHERE lr.id = p_leave_request_id AND lr.status = 'approved';
  
  IF FOUND THEN
    leave_days := leave_record.days_requested;
    
    UPDATE public.leave_balances 
    SET used_days = used_days + leave_days,
        remaining_days = total_allocated - (used_days + leave_days),
        last_updated = now()
    WHERE user_id = leave_record.user_id 
      AND leave_type = leave_record.leave_type 
      AND academic_year = EXTRACT(year FROM leave_record.created_at);
    
    UPDATE public.leave_requests 
    SET leave_balance_updated = true 
    WHERE id = p_leave_request_id;
  END IF;
END;
$$;