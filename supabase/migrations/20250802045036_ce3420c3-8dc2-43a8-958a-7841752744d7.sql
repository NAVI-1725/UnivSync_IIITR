-- Create course workflow and fix the course registration system

-- First, add missing course_type column to courses table if it doesn't exist
ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS course_type TEXT DEFAULT 'branch';

-- Add status column to courses to track approval workflow
ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'draft';

-- Add more workflow columns to courses table
ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS created_by UUID;
ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS fa_approved_by UUID;
ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS fa_approved_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS is_published BOOLEAN DEFAULT false;

-- Update existing courses to have proper course types
UPDATE public.courses SET course_type = 'branch' WHERE course_type IS NULL;

-- Create session_course_proposals table to manage the workflow between Admin -> FA -> Students
CREATE TABLE IF NOT EXISTS public.session_course_proposals (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  session_id UUID NOT NULL,
  course_id UUID NOT NULL,
  course_type TEXT NOT NULL DEFAULT 'branch',
  max_enrollment INTEGER,
  assigned_faculty UUID[],
  proposed_by UUID NOT NULL,
  fa_approved_by UUID,
  fa_approved_at TIMESTAMP WITH TIME ZONE,
  status TEXT NOT NULL DEFAULT 'pending', -- pending, fa_approved, published, rejected
  rejection_reason TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(session_id, course_id)
);

-- Enable RLS on session_course_proposals
ALTER TABLE public.session_course_proposals ENABLE ROW LEVEL SECURITY;

-- Create policies for session_course_proposals
CREATE POLICY "Admins can manage course proposals" 
ON public.session_course_proposals 
FOR ALL 
USING (has_role(auth.uid(), 'admin'::text) OR has_role(auth.uid(), 'sub_admin'::text));

CREATE POLICY "Faculty can view and approve proposals for their branch" 
ON public.session_course_proposals 
FOR SELECT 
USING (
  has_role(auth.uid(), 'faculty'::text) OR 
  has_role(auth.uid(), 'hod'::text) OR 
  has_role(auth.uid(), 'admin'::text) OR 
  has_role(auth.uid(), 'sub_admin'::text)
);

CREATE POLICY "Faculty can update their course proposals" 
ON public.session_course_proposals 
FOR UPDATE 
USING (
  has_role(auth.uid(), 'faculty'::text) OR 
  has_role(auth.uid(), 'hod'::text) OR 
  has_role(auth.uid(), 'admin'::text) OR 
  has_role(auth.uid(), 'sub_admin'::text)
);

-- Students can view published proposals
CREATE POLICY "Students can view published course proposals" 
ON public.session_course_proposals 
FOR SELECT 
USING (status = 'published');

-- Update session_courses to reference proposals
ALTER TABLE public.session_courses ADD COLUMN IF NOT EXISTS proposal_id UUID;

-- Create trigger to update updated_at
CREATE TRIGGER update_session_course_proposals_updated_at
  BEFORE UPDATE ON public.session_course_proposals
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Add foreign key constraints
ALTER TABLE public.session_course_proposals 
ADD CONSTRAINT session_course_proposals_session_id_fkey 
FOREIGN KEY (session_id) REFERENCES public.registration_sessions(id) ON DELETE CASCADE;

ALTER TABLE public.session_course_proposals 
ADD CONSTRAINT session_course_proposals_course_id_fkey 
FOREIGN KEY (course_id) REFERENCES public.courses(id) ON DELETE CASCADE;