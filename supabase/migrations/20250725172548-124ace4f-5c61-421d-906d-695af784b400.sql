-- Create the trigger to automatically handle new users
CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Ensure we have proper ID counter settings
INSERT INTO public.system_settings (key, value, description)
VALUES ('id_counters', '{"student": 1000, "faculty": 100, "staff": 100, "sub_admin": 10}', 'ID generation counters for different user types')
ON CONFLICT (key) DO NOTHING;