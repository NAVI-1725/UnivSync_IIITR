-- Create the admin user manually
-- First insert the admin user in the profiles table
INSERT INTO public.profiles (
  id, 
  user_id_custom, 
  email, 
  full_name, 
  role, 
  branch, 
  year,
  phone,
  is_active
) VALUES (
  '00000000-0000-0000-0000-000000000001'::uuid,
  'ADMIN2025B0001',
  'navi@gmail.com',
  'Navi',
  'admin',
  NULL,
  NULL,
  '9999999999',
  true
);

-- Insert role assignment for the admin user
INSERT INTO public.user_role_assignments (
  user_id, 
  role, 
  assigned_by,
  is_active
) VALUES (
  '00000000-0000-0000-0000-000000000001'::uuid,
  'admin',
  '00000000-0000-0000-0000-000000000001'::uuid,
  true
);

-- Add loading states and UI improvements
-- Update system settings for better UX
INSERT INTO public.system_settings (key, value, description) VALUES 
('ui_settings', '{"loading_timeout": 5000, "animation_duration": 300, "toast_duration": 4000}', 'UI/UX configuration settings'),
('notification_settings', '{"email_enabled": true, "push_enabled": false, "sms_enabled": false}', 'Notification configuration')
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;