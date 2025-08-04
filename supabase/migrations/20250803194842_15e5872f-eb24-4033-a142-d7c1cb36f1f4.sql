-- Add policy to allow anonymous users to read profiles for demo purposes
CREATE POLICY "Allow anonymous users to read profiles for demo" 
ON public.profiles 
FOR SELECT 
TO anon 
USING (true);

-- Update the existing admin user to use the correct email
UPDATE public.profiles 
SET email = 'admin@iiitr.ac.in', user_id_custom = 'ADMIN'
WHERE email = 'admin@iiitr.ac.in';

-- Add the remaining demo users to profiles table with proper role mapping
INSERT INTO public.profiles (
  id,
  user_id_custom,
  email,
  full_name,
  role
) VALUES 
  (gen_random_uuid(), 'SUB_ADMIN001', 'subadmin@iiitr.ac.in', 'Test Sub Admin', 'sub_admin'),
  (gen_random_uuid(), 'DEAN001', 'dean@iiitr.ac.in', 'Test Dean', 'dean'),
  (gen_random_uuid(), 'HOD001', 'hod@iiitr.ac.in', 'Test HOD', 'hod'),
  (gen_random_uuid(), 'FA001', 'faculty.advisor@iiitr.ac.in', 'Test Faculty Advisor', 'faculty'),
  (gen_random_uuid(), 'FACULTY001', 'faculty@iiitr.ac.in', 'Test Faculty', 'faculty'),
  (gen_random_uuid(), 'STUDENT001', 'student@iiitr.ac.in', 'Test Student', 'student'),
  (gen_random_uuid(), 'STAFF001', 'staff@iiitr.ac.in', 'Test Staff', 'staff'),
  (gen_random_uuid(), 'WARDEN001', 'warden@iiitr.ac.in', 'Test Warden', 'hostel_warden'),
  (gen_random_uuid(), 'ATTENDER001', 'attender@iiitr.ac.in', 'Test Attender', 'attender')
ON CONFLICT (email) DO UPDATE SET
  user_id_custom = EXCLUDED.user_id_custom,
  full_name = EXCLUDED.full_name,
  role = EXCLUDED.role;