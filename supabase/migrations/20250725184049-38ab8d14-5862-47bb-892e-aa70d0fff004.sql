-- Fix user_role enum by adding missing roles
DO $$
BEGIN
    -- Check if the enum already has the new values
    IF NOT EXISTS (
        SELECT 1 FROM pg_type t 
        JOIN pg_enum e ON t.oid = e.enumtypid 
        WHERE t.typname = 'user_role' 
        AND e.enumlabel = 'attender'
    ) THEN
        ALTER TYPE user_role ADD VALUE 'attender';
    END IF;
    
    IF NOT EXISTS (
        SELECT 1 FROM pg_type t 
        JOIN pg_enum e ON t.oid = e.enumtypid 
        WHERE t.typname = 'user_role' 
        AND e.enumlabel = 'hostel_warden'
    ) THEN
        ALTER TYPE user_role ADD VALUE 'hostel_warden';
    END IF;
    
    IF NOT EXISTS (
        SELECT 1 FROM pg_type t 
        JOIN pg_enum e ON t.oid = e.enumtypid 
        WHERE t.typname = 'user_role' 
        AND e.enumlabel = 'mess_warden'
    ) THEN
        ALTER TYPE user_role ADD VALUE 'mess_warden';
    END IF;
END $$;

-- Add gender column to profiles table
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'profiles' 
        AND column_name = 'gender'
    ) THEN
        ALTER TABLE public.profiles 
        ADD COLUMN gender TEXT CHECK (gender IN ('Male', 'Female', 'Other'));
    END IF;
END $$;

-- Add missing foreign key constraints for better data integrity
DO $$
BEGIN
    -- Add foreign key for courses.faculty_id if it doesn't exist
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'courses_faculty_id_fkey'
    ) THEN
        ALTER TABLE public.courses 
        ADD CONSTRAINT courses_faculty_id_fkey 
        FOREIGN KEY (faculty_id) REFERENCES public.profiles(id);
    END IF;
END $$;

-- Create index for better performance on user_role_assignments
CREATE INDEX IF NOT EXISTS idx_user_role_assignments_user_id_active 
ON public.user_role_assignments(user_id, is_active) WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_profiles_role_active 
ON public.profiles(role, is_active) WHERE is_active = true;