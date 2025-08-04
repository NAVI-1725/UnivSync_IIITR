-- ✅ 1. notifications Table + Policies
CREATE TABLE public.notifications (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'info' CHECK (type IN ('info', 'success', 'warning', 'error')),
  read BOOLEAN NOT NULL DEFAULT false,
  action_url TEXT,
  metadata JSONB,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own notifications" 
  ON public.notifications FOR SELECT 
  USING (user_id = auth.uid());

CREATE POLICY "System can insert notifications" 
  ON public.notifications FOR INSERT 
  WITH CHECK (true);

CREATE POLICY "Users can update their own notifications" 
  ON public.notifications FOR UPDATE 
  USING (user_id = auth.uid());

CREATE INDEX idx_notifications_user_id_created_at 
  ON public.notifications(user_id, created_at DESC);

CREATE INDEX idx_notifications_user_id_read 
  ON public.notifications(user_id, read);

-- ✅ 2. Modify courses.semester to support multi-semester floatings
ALTER TABLE public.courses 
  ALTER COLUMN semester TYPE INTEGER[] USING ARRAY[semester];

COMMENT ON COLUMN public.courses.semester 
  IS 'Array of semester numbers this course is offered in';

-- ✅ 3. Create course_faculty_assignments Table (Many-to-Many)
CREATE TABLE public.course_faculty_assignments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  faculty_id UUID NOT NULL,
  role TEXT NOT NULL DEFAULT 'instructor',
  assigned_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  assigned_by UUID NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  UNIQUE(course_id, faculty_id)
);

ALTER TABLE public.course_faculty_assignments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Faculty assignments viewable by relevant users" 
  ON public.course_faculty_assignments FOR SELECT 
  USING (
    faculty_id = auth.uid() OR 
    has_role(auth.uid(), 'admin'::text) OR 
    has_role(auth.uid(), 'sub_admin'::text) OR 
    has_role(auth.uid(), 'hod'::text)
  );

CREATE POLICY "Admins can manage faculty assignments" 
  ON public.course_faculty_assignments FOR ALL 
  USING (
    has_role(auth.uid(), 'admin'::text) OR 
    has_role(auth.uid(), 'sub_admin'::text) OR 
    has_role(auth.uid(), 'hod'::text)
  );

-- ✅ 4. updated_at Trigger for Notifications Table
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_notifications_updated_at
BEFORE UPDATE ON public.notifications
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();