-- Fix missing database relationships and foreign keys

-- Fix student_fee_assignments -> profiles relationship (Issue #6)
ALTER TABLE student_fee_assignments 
ADD COLUMN IF NOT EXISTS profile_id UUID REFERENCES profiles(id);

-- Update existing records if needed (set profile_id = student_id for existing data)
UPDATE student_fee_assignments 
SET profile_id = student_id 
WHERE profile_id IS NULL;

-- Fix grievances -> profiles relationship (Issue #10)
ALTER TABLE grievances 
ADD COLUMN IF NOT EXISTS profile_id UUID REFERENCES profiles(id);

-- Update existing records
UPDATE grievances 
SET profile_id = user_id 
WHERE profile_id IS NULL;

-- Fix exams -> courses relationship (Issue #11)
-- This should already exist, but let's ensure it
DO $$
BEGIN
    -- Check if the foreign key exists, if not add it
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'exams_course_id_fkey' 
        AND table_name = 'exams'
    ) THEN
        ALTER TABLE exams 
        ADD CONSTRAINT exams_course_id_fkey 
        FOREIGN KEY (course_id) REFERENCES courses(id);
    END IF;
END $$;

-- Create role_permissions table if it doesn't exist (for PermissionMatrix page)
CREATE TABLE IF NOT EXISTS role_permissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    role TEXT NOT NULL,
    feature TEXT NOT NULL,
    can_view BOOLEAN DEFAULT false,
    can_edit BOOLEAN DEFAULT false,
    can_export BOOLEAN DEFAULT false,
    can_delete BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
    UNIQUE(role, feature)
);

-- Enable RLS on role_permissions
ALTER TABLE role_permissions ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for role_permissions
CREATE POLICY "Admins can manage role permissions" ON role_permissions
FOR ALL USING (
    has_role(auth.uid(), 'admin') OR 
    has_role(auth.uid(), 'sub_admin')
);

-- Create session_credit_limits table if it doesn't exist (for course registration)
CREATE TABLE IF NOT EXISTS session_credit_limits (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID REFERENCES registration_sessions(id),
    min_total_credits INTEGER DEFAULT 18,
    max_total_credits INTEGER DEFAULT 25,
    min_branch_credits INTEGER DEFAULT 12,
    min_free_elective_credits INTEGER DEFAULT 3,
    min_liberal_arts_credits INTEGER DEFAULT 3,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS on session_credit_limits
ALTER TABLE session_credit_limits ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for session_credit_limits
CREATE POLICY "Students can view session credit limits" ON session_credit_limits
FOR SELECT USING (true);

CREATE POLICY "Admins can manage session credit limits" ON session_credit_limits
FOR ALL USING (
    has_role(auth.uid(), 'admin') OR 
    has_role(auth.uid(), 'sub_admin')
);

-- Create seat_allocations table if it doesn't exist (for hall tickets)
CREATE TABLE IF NOT EXISTS seat_allocations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    exam_id UUID REFERENCES exams(id),
    student_id UUID REFERENCES profiles(id),
    venue_id UUID REFERENCES exam_venues(id),
    room_number TEXT NOT NULL,
    seat_number TEXT NOT NULL,
    row_number TEXT,
    column_number TEXT,
    allocated_by UUID REFERENCES profiles(id),
    allocated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS on seat_allocations
ALTER TABLE seat_allocations ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for seat_allocations
CREATE POLICY "Students can view their seat allocations" ON seat_allocations
FOR SELECT USING (
    student_id = auth.uid() OR 
    has_role(auth.uid(), 'admin') OR 
    has_role(auth.uid(), 'sub_admin') OR
    has_role(auth.uid(), 'faculty')
);

CREATE POLICY "Admins can manage seat allocations" ON seat_allocations
FOR ALL USING (
    has_role(auth.uid(), 'admin') OR 
    has_role(auth.uid(), 'sub_admin')
);

-- Insert some default role permissions data
INSERT INTO role_permissions (role, feature, can_view, can_edit, can_export, can_delete) 
VALUES 
    ('admin', 'user_management', true, true, true, true),
    ('admin', 'course_management', true, true, true, true),
    ('admin', 'grade_management', true, true, true, false),
    ('admin', 'leave_management', true, true, true, false),
    ('admin', 'system_settings', true, true, false, false),
    ('sub_admin', 'user_management', true, true, true, false),
    ('sub_admin', 'course_management', true, true, true, false),
    ('faculty', 'course_management', true, true, false, false),
    ('faculty', 'grade_management', true, true, false, false),
    ('student', 'course_registration', true, false, false, false),
    ('student', 'grade_viewing', true, false, false, false)
ON CONFLICT (role, feature) DO NOTHING;