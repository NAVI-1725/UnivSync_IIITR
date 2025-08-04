-- Fix foreign key relationships and create missing tables

-- First, let's add the missing foreign key for user_role_assignments to profiles
-- We need to check if the foreign key exists and add it if it doesn't
DO $$
BEGIN
    -- Add foreign key from user_role_assignments to profiles if it doesn't exist
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'user_role_assignments_user_id_fkey'
        AND table_name = 'user_role_assignments'
    ) THEN
        ALTER TABLE public.user_role_assignments 
        ADD CONSTRAINT user_role_assignments_user_id_fkey 
        FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;
    END IF;
END $$;

-- Add foreign key from courses to profiles for faculty_id if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'courses_faculty_id_fkey'
        AND table_name = 'courses'
    ) THEN
        ALTER TABLE public.courses 
        ADD CONSTRAINT courses_faculty_id_fkey 
        FOREIGN KEY (faculty_id) REFERENCES public.profiles(id) ON DELETE SET NULL;
    END IF;
END $$;

-- Create hostel_warden_assignments table if it doesn't exist
CREATE TABLE IF NOT EXISTS public.hostel_warden_assignments (
    id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    warden_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    hostel_block_id uuid NOT NULL REFERENCES public.hostel_blocks(id) ON DELETE CASCADE,
    assigned_by uuid NOT NULL REFERENCES public.profiles(id),
    assigned_at timestamp with time zone NOT NULL DEFAULT now(),
    is_active boolean NOT NULL DEFAULT true,
    UNIQUE(hostel_block_id, is_active) -- Only one active warden per hostel block
);

-- Create hod_assignments table if it doesn't exist
CREATE TABLE IF NOT EXISTS public.hod_assignments (
    id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    hod_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    branch branch_type NOT NULL,
    assigned_by uuid NOT NULL REFERENCES public.profiles(id),
    assigned_at timestamp with time zone NOT NULL DEFAULT now(),
    is_active boolean NOT NULL DEFAULT true,
    UNIQUE(branch, is_active) -- Only one active HOD per branch
);

-- Enable RLS on new tables
ALTER TABLE public.hostel_warden_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hod_assignments ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for hostel_warden_assignments
CREATE POLICY "Admins can manage warden assignments" ON public.hostel_warden_assignments
FOR ALL USING (
    has_role(auth.uid(), 'admin') OR 
    has_role(auth.uid(), 'sub_admin')
);

CREATE POLICY "Wardens can view their assignments" ON public.hostel_warden_assignments
FOR SELECT USING (
    warden_id = auth.uid() OR 
    has_role(auth.uid(), 'admin') OR 
    has_role(auth.uid(), 'sub_admin')
);

-- Create RLS policies for hod_assignments
CREATE POLICY "Admins can manage HOD assignments" ON public.hod_assignments
FOR ALL USING (
    has_role(auth.uid(), 'admin') OR 
    has_role(auth.uid(), 'sub_admin')
);

CREATE POLICY "HODs can view their assignments" ON public.hod_assignments
FOR SELECT USING (
    hod_id = auth.uid() OR 
    has_role(auth.uid(), 'admin') OR 
    has_role(auth.uid(), 'sub_admin')
);

-- Add indexes for better performance
CREATE INDEX IF NOT EXISTS idx_hostel_warden_assignments_warden_id ON public.hostel_warden_assignments(warden_id);
CREATE INDEX IF NOT EXISTS idx_hostel_warden_assignments_hostel_block_id ON public.hostel_warden_assignments(hostel_block_id);
CREATE INDEX IF NOT EXISTS idx_hod_assignments_hod_id ON public.hod_assignments(hod_id);
CREATE INDEX IF NOT EXISTS idx_hod_assignments_branch ON public.hod_assignments(branch);

-- Fix the user_role_assignments table to ensure proper constraints
-- Add unique constraint to prevent duplicate active role assignments
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'user_role_assignments_user_role_unique'
        AND table_name = 'user_role_assignments'
    ) THEN
        ALTER TABLE public.user_role_assignments 
        ADD CONSTRAINT user_role_assignments_user_role_unique 
        UNIQUE (user_id, role) DEFERRABLE INITIALLY DEFERRED;
    END IF;
END $$;

-- Update RLS policies to fix the relationship issues
DROP POLICY IF EXISTS "Faculty and admins can manage courses" ON public.courses;
CREATE POLICY "Faculty and admins can manage courses" ON public.courses
FOR ALL USING (
    has_role(auth.uid(), 'admin') OR 
    has_role(auth.uid(), 'sub_admin') OR 
    has_role(auth.uid(), 'faculty') OR 
    has_role(auth.uid(), 'hod') OR
    faculty_id = auth.uid()
);

-- Create a function to check if a user has a specific additional role assignment
CREATE OR REPLACE FUNCTION public.has_additional_role(user_id_param uuid, role_type text)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
AS $$
    SELECT CASE role_type
        WHEN 'faculty_advisor' THEN EXISTS (
            SELECT 1 FROM public.faculty_advisor_assignments 
            WHERE faculty_id = user_id_param AND is_active = true
        )
        WHEN 'hostel_warden' THEN EXISTS (
            SELECT 1 FROM public.hostel_warden_assignments 
            WHERE warden_id = user_id_param AND is_active = true
        )
        WHEN 'hod_dept' THEN EXISTS (
            SELECT 1 FROM public.hod_assignments 
            WHERE hod_id = user_id_param AND is_active = true
        )
        ELSE false
    END;
$$;