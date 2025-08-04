-- Add new approval columns to track FA, HOD, Admin actions
ALTER TABLE public.course_registrations 
ADD COLUMN IF NOT EXISTS fa_approved_by uuid REFERENCES auth.users(id),
ADD COLUMN IF NOT EXISTS fa_approved_at timestamp with time zone,
ADD COLUMN IF NOT EXISTS hod_approved_by uuid REFERENCES auth.users(id),
ADD COLUMN IF NOT EXISTS hod_approved_at timestamp with time zone,
ADD COLUMN IF NOT EXISTS admin_approved_by uuid REFERENCES auth.users(id),
ADD COLUMN IF NOT EXISTS admin_approved_at timestamp with time zone,
ADD COLUMN IF NOT EXISTS rejection_reason text;

-- Create enum type if not exists
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'registration_status') THEN
        CREATE TYPE registration_status AS ENUM (
            'pending', 
            'fa_approved', 
            'hod_approved', 
            'admin_approved', 
            'rejected', 
            'withdrawn'
        );
    END IF;
END $$;

-- Alter the status column to use the enum, handling the default value properly
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'course_registrations' 
          AND column_name = 'status' 
          AND data_type = 'text'
    ) THEN
        -- First remove the default
        ALTER TABLE public.course_registrations 
        ALTER COLUMN status DROP DEFAULT;
        
        -- Then change the type
        ALTER TABLE public.course_registrations 
        ALTER COLUMN status TYPE registration_status 
        USING status::registration_status;
        
        -- Finally set the new default
        ALTER TABLE public.course_registrations 
        ALTER COLUMN status SET DEFAULT 'pending'::registration_status;
    END IF;
END $$;