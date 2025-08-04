-- Create registration sessions table for course registration windows
CREATE TABLE public.registration_sessions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  session_name TEXT NOT NULL,
  academic_year INTEGER NOT NULL DEFAULT EXTRACT(year FROM now()),
  semester INTEGER[] NOT NULL,
  branches branch_type[] NOT NULL,
  deadline TIMESTAMP WITH TIME ZONE NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'fa_pending', 'active', 'closed')),
  created_by UUID NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  is_active BOOLEAN NOT NULL DEFAULT true
);

-- Create session courses table to link courses to sessions
CREATE TABLE public.session_courses (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  session_id UUID NOT NULL REFERENCES public.registration_sessions(id) ON DELETE CASCADE,
  course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  max_enrollment INTEGER,
  course_type TEXT NOT NULL DEFAULT 'branch' CHECK (course_type IN ('branch', 'free_elective', 'liberal_arts')),
  assigned_faculty UUID[] NOT NULL DEFAULT ARRAY[]::UUID[],
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(session_id, course_id)
);

-- Create credit limits table for FA-set constraints
CREATE TABLE public.session_credit_limits (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  session_id UUID NOT NULL REFERENCES public.registration_sessions(id) ON DELETE CASCADE,
  min_total_credits INTEGER NOT NULL DEFAULT 18,
  max_total_credits INTEGER NOT NULL DEFAULT 24,
  min_branch_credits INTEGER NOT NULL DEFAULT 12,
  min_free_elective_credits INTEGER NOT NULL DEFAULT 3,
  min_liberal_arts_credits INTEGER NOT NULL DEFAULT 3,
  set_by UUID NOT NULL,
  set_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  is_active BOOLEAN NOT NULL DEFAULT true,
  UNIQUE(session_id)
);

-- Update course_registrations to link to sessions
ALTER TABLE public.course_registrations ADD COLUMN session_id UUID REFERENCES public.registration_sessions(id);

-- Enable RLS
ALTER TABLE public.registration_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.session_courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.session_credit_limits ENABLE ROW LEVEL SECURITY;

-- RLS Policies for registration_sessions
CREATE POLICY "Admins can manage registration sessions"
ON public.registration_sessions FOR ALL
USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'sub_admin'));

CREATE POLICY "Faculty and students can view active sessions"
ON public.registration_sessions FOR SELECT
USING (is_active = true OR has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'sub_admin'));

-- RLS Policies for session_courses  
CREATE POLICY "Admins can manage session courses"
ON public.session_courses FOR ALL
USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'sub_admin'));

CREATE POLICY "Faculty and students can view session courses"
ON public.session_courses FOR SELECT
USING (true);

-- RLS Policies for session_credit_limits
CREATE POLICY "FA and admins can set credit limits"
ON public.session_credit_limits FOR ALL
USING (has_role(auth.uid(), 'faculty') OR has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'sub_admin'));

CREATE POLICY "Students can view credit limits"
ON public.session_credit_limits FOR SELECT
USING (true);

-- Add trigger for updated_at
CREATE TRIGGER update_registration_sessions_updated_at
BEFORE UPDATE ON public.registration_sessions
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();