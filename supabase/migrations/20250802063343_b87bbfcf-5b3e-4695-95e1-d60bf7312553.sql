-- Create withdrawal_requests table for course withdrawal workflow
CREATE TABLE public.withdrawal_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  course_id UUID NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  requested_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  reviewed_by UUID REFERENCES auth.users(id),
  reviewed_at TIMESTAMP WITH TIME ZONE,
  remarks TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  
  -- Prevent duplicate withdrawal requests for same course
  UNIQUE(student_id, course_id, status) DEFERRABLE INITIALLY DEFERRED
);

-- Add indexes for performance
CREATE INDEX idx_withdrawal_requests_student_id ON public.withdrawal_requests(student_id);
CREATE INDEX idx_withdrawal_requests_course_id ON public.withdrawal_requests(course_id);
CREATE INDEX idx_withdrawal_requests_status ON public.withdrawal_requests(status);
CREATE INDEX idx_withdrawal_requests_reviewed_by ON public.withdrawal_requests(reviewed_by);

-- Enable RLS
ALTER TABLE public.withdrawal_requests ENABLE ROW LEVEL SECURITY;

-- RLS Policies for withdrawal_requests
CREATE POLICY "Students can view their own withdrawal requests"
ON public.withdrawal_requests
FOR SELECT
USING (student_id = auth.uid());

CREATE POLICY "Students can create withdrawal requests"
ON public.withdrawal_requests
FOR INSERT
WITH CHECK (student_id = auth.uid());

CREATE POLICY "Faculty can view withdrawal requests for their branch"
ON public.withdrawal_requests
FOR SELECT
USING (
  has_role(auth.uid(), 'admin'::text) OR 
  has_role(auth.uid(), 'sub_admin'::text) OR
  has_role(auth.uid(), 'faculty'::text) OR
  has_role(auth.uid(), 'hod'::text)
);

CREATE POLICY "Faculty can update withdrawal requests"
ON public.withdrawal_requests
FOR UPDATE
USING (
  has_role(auth.uid(), 'admin'::text) OR 
  has_role(auth.uid(), 'sub_admin'::text) OR
  has_role(auth.uid(), 'faculty'::text) OR
  has_role(auth.uid(), 'hod'::text)
);

-- Add trigger for updated_at
CREATE TRIGGER update_withdrawal_requests_updated_at
  BEFORE UPDATE ON public.withdrawal_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Add withdrawal_deadline to registration_sessions table if not exists
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'registration_sessions' 
    AND column_name = 'withdrawal_deadline'
  ) THEN
    ALTER TABLE public.registration_sessions 
    ADD COLUMN withdrawal_deadline TIMESTAMP WITH TIME ZONE;
  END IF;
END $$;