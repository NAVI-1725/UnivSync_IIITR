-- Create storage bucket for academic calendar PDFs
INSERT INTO storage.buckets (id, name, public) 
VALUES ('academic-calendars', 'academic-calendars', true);

-- Create policies for academic calendar uploads
CREATE POLICY "Admins can manage academic calendars" 
ON storage.objects 
FOR ALL 
USING (bucket_id = 'academic-calendars' AND (
  EXISTS (
    SELECT 1 FROM public.user_role_assignments 
    WHERE user_id = auth.uid() 
    AND role IN ('admin', 'sub_admin') 
    AND is_active = true
  )
));

CREATE POLICY "Everyone can view academic calendars" 
ON storage.objects 
FOR SELECT 
USING (bucket_id = 'academic-calendars');

-- Create academic calendar files table to track uploaded PDFs
CREATE TABLE public.academic_calendar_files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  academic_year TEXT NOT NULL,
  file_name TEXT NOT NULL,
  file_url TEXT NOT NULL,
  uploaded_by UUID NOT NULL REFERENCES auth.users(id),
  uploaded_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  is_active BOOLEAN DEFAULT true,
  file_size BIGINT,
  description TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS on academic calendar files
ALTER TABLE public.academic_calendar_files ENABLE ROW LEVEL SECURITY;

-- Policies for academic calendar files
CREATE POLICY "Everyone can view active calendar files" 
ON public.academic_calendar_files 
FOR SELECT 
USING (is_active = true);

CREATE POLICY "Admins can manage calendar files" 
ON public.academic_calendar_files 
FOR ALL 
USING (
  EXISTS (
    SELECT 1 FROM public.user_role_assignments 
    WHERE user_id = auth.uid() 
    AND role IN ('admin', 'sub_admin') 
    AND is_active = true
  )
);

-- Add trigger for updated_at
CREATE TRIGGER update_academic_calendar_files_updated_at
  BEFORE UPDATE ON public.academic_calendar_files
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();