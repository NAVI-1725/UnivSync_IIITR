-- Update user_role enum to include all required roles
ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'hod';
ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'dean';
ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'hw';

-- Create occupation_type enum (branch_type already exists)
CREATE TYPE occupation_type AS ENUM (
  'office_staff', 'electrician', 'attender', 'security', 'other'
);

-- Alter profiles table to add new columns
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS occupation occupation_type,
ADD COLUMN IF NOT EXISTS year_joined INTEGER,
ADD COLUMN IF NOT EXISTS faculty_advisor_id UUID REFERENCES public.profiles(id),
ADD COLUMN IF NOT EXISTS module_access TEXT[],
ADD COLUMN IF NOT EXISTS password_temp TEXT,
ADD COLUMN IF NOT EXISTS last_login TIMESTAMP WITH TIME ZONE;

-- Create faculty_advisor_mappings table
CREATE TABLE IF NOT EXISTS public.faculty_advisor_mappings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  faculty_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  branch branch_type NOT NULL,
  year INTEGER NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  created_by UUID REFERENCES public.profiles(id),
  UNIQUE(branch, year)
);

-- Create user_deletions table for undo functionality
CREATE TABLE IF NOT EXISTS public.user_deletions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  deleted_user_data JSONB NOT NULL,
  deleted_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  deleted_by UUID REFERENCES public.profiles(id),
  can_undo_until TIMESTAMP WITH TIME ZONE DEFAULT (now() + INTERVAL '10 minutes'),
  is_restored BOOLEAN DEFAULT false
);

-- Enable RLS on new tables
ALTER TABLE public.faculty_advisor_mappings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_deletions ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for faculty_advisor_mappings
CREATE POLICY "Admins can manage faculty advisor mappings"
ON public.faculty_advisor_mappings
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = auth.uid() 
    AND (role = 'admin' OR 'user_management' = ANY(module_access))
  )
);

-- Create RLS policies for user_deletions
CREATE POLICY "Admins can manage user deletions"
ON public.user_deletions
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = auth.uid() 
    AND (role = 'admin' OR 'user_management' = ANY(module_access))
  )
);

-- Insert ID counters in system_settings
INSERT INTO public.system_settings (key, value, description) 
VALUES (
  'id_counters',
  '{
    "student": 0,
    "faculty": 0,
    "staff": 0,
    "sub_admin": 0,
    "cs2022": 1000,
    "cs2023": 1000,
    "cs2024": 1000,
    "ece2022": 1000,
    "ece2023": 1000,
    "ece2024": 1000,
    "me2022": 1000,
    "me2023": 1000,
    "me2024": 1000,
    "ce2022": 1000,
    "ce2023": 1000,
    "ce2024": 1000
  }'::jsonb,
  'Counters for generating unique user IDs'
) ON CONFLICT (key) DO NOTHING;

-- Update generate_user_id function for new ID formats
CREATE OR REPLACE FUNCTION public.generate_user_id(
  p_role user_role, 
  p_branch branch_type DEFAULT NULL, 
  p_year integer DEFAULT NULL,
  p_occupation occupation_type DEFAULT NULL
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  counter_key TEXT;
  current_counter INTEGER;
  new_id TEXT;
  settings JSONB;
  occupation_abbrev TEXT;
BEGIN
  -- Get current counters
  SELECT value INTO settings FROM public.system_settings WHERE key = 'id_counters';
  
  CASE p_role
    WHEN 'student' THEN
      counter_key := LOWER(p_branch::TEXT) || COALESCE(p_year, EXTRACT(YEAR FROM NOW())::INTEGER)::TEXT;
      current_counter := COALESCE((settings->>counter_key)::INTEGER, 1000) + 1;
      new_id := UPPER(p_branch::TEXT) || COALESCE(p_year, EXTRACT(YEAR FROM NOW())::INTEGER) || 'B' || LPAD(current_counter::TEXT, 4, '0');
    
    WHEN 'faculty' THEN
      counter_key := 'faculty_' || LOWER(p_branch::TEXT) || COALESCE(p_year, EXTRACT(YEAR FROM NOW())::INTEGER)::TEXT;
      current_counter := COALESCE((settings->>counter_key)::INTEGER, 0) + 1;
      new_id := 'FA' || UPPER(p_branch::TEXT) || COALESCE(p_year, EXTRACT(YEAR FROM NOW())::INTEGER) || 'B' || LPAD(current_counter::TEXT, 4, '0');
    
    WHEN 'staff' THEN
      -- Map occupation to abbreviation
      occupation_abbrev := CASE p_occupation
        WHEN 'office_staff' THEN 'OF'
        WHEN 'electrician' THEN 'EL'
        WHEN 'attender' THEN 'AT'
        WHEN 'security' THEN 'SE'
        ELSE 'OT'
      END;
      
      counter_key := 'staff_' || LOWER(occupation_abbrev) || COALESCE(p_year, EXTRACT(YEAR FROM NOW())::INTEGER)::TEXT;
      current_counter := COALESCE((settings->>counter_key)::INTEGER, 0) + 1;
      new_id := 'SF' || occupation_abbrev || COALESCE(p_year, EXTRACT(YEAR FROM NOW())::INTEGER) || 'B' || LPAD(current_counter::TEXT, 4, '0');
    
    WHEN 'sub_admin' THEN
      counter_key := 'sub_admin_' || COALESCE(p_year, EXTRACT(YEAR FROM NOW())::INTEGER)::TEXT;
      current_counter := COALESCE((settings->>counter_key)::INTEGER, 0) + 1;
      new_id := 'SUBADMIN' || COALESCE(p_year, EXTRACT(YEAR FROM NOW())::INTEGER) || 'B' || LPAD(current_counter::TEXT, 4, '0');
    
    ELSE
      counter_key := 'other';
      current_counter := COALESCE((settings->>counter_key)::INTEGER, 0) + 1;
      new_id := 'USR' || COALESCE(p_year, EXTRACT(YEAR FROM NOW())::INTEGER) || 'B' || LPAD(current_counter::TEXT, 4, '0');
  END CASE;
  
  -- Update counter
  settings := jsonb_set(settings, ARRAY[counter_key], current_counter::TEXT::jsonb);
  UPDATE public.system_settings SET value = settings WHERE key = 'id_counters';
  
  RETURN new_id;
END;
$function$;

-- Create function to check if user is admin
CREATE OR REPLACE FUNCTION public.is_admin(check_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = check_user_id 
    AND (role = 'admin' OR user_id_custom = 'ADMIN')
  );
$function$;

-- Create the ADMIN user
INSERT INTO auth.users (
  id,
  instance_id,
  email,
  encrypted_password,
  email_confirmed_at,
  created_at,
  updated_at,
  raw_app_meta_data,
  raw_user_meta_data,
  is_super_admin,
  role
) VALUES (
  gen_random_uuid(),
  '00000000-0000-0000-0000-000000000000',
  'admin@iiitr.ac.in',
  crypt('NK007G2FAL420SIC', gen_salt('bf')),
  now(),
  now(),
  now(),
  '{"provider": "email", "providers": ["email"]}',
  '{"full_name": "System Administrator", "role": "admin"}',
  false,
  'authenticated'
) ON CONFLICT (email) DO NOTHING;

-- Create admin profile
INSERT INTO public.profiles (
  id,
  user_id_custom,
  email,
  full_name,
  role,
  is_active,
  created_at,
  updated_at
) 
SELECT 
  au.id,
  'ADMIN',
  'admin@iiitr.ac.in',
  'System Administrator',
  'admin'::user_role,
  true,
  now(),
  now()
FROM auth.users au 
WHERE au.email = 'admin@iiitr.ac.in'
ON CONFLICT (id) DO NOTHING;

-- Assign admin role
INSERT INTO public.user_role_assignments (user_id, role, assigned_by, is_active)
SELECT 
  au.id,
  'admin'::user_role,
  au.id,
  true
FROM auth.users au 
WHERE au.email = 'admin@iiitr.ac.in'
ON CONFLICT DO NOTHING;