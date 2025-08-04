-- Fix missing database relationships and foreign keys (Part 2)

-- Fix student_fee_assignments -> profiles relationship (Issue #6)
ALTER TABLE student_fee_assignments 
ADD COLUMN IF NOT EXISTS profile_id UUID REFERENCES profiles(id);

-- Update existing records if needed (set profile_id = student_id for existing data)
UPDATE student_fee_assignments 
SET profile_id = student_id 
WHERE profile_id IS NULL AND student_id IS NOT NULL;

-- Fix grievances -> profiles relationship (Issue #10)  
ALTER TABLE grievances 
ADD COLUMN IF NOT EXISTS profile_id UUID REFERENCES profiles(id);

-- Update existing records
UPDATE grievances 
SET profile_id = user_id 
WHERE profile_id IS NULL AND user_id IS NOT NULL;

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