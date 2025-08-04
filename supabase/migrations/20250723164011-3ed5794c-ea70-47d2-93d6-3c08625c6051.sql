-- Fix missing RLS policies for tables that need them
CREATE POLICY "System settings readable by authenticated" ON public.system_settings
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "System settings manageable by admins" ON public.system_settings
  FOR ALL USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'sub_admin'));

CREATE POLICY "Leave history readable by relevant users" ON public.leave_request_history
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.leave_requests lr 
      WHERE lr.id = leave_request_id 
      AND (lr.user_id = auth.uid() OR 
           public.has_role(auth.uid(), 'faculty') OR 
           public.has_role(auth.uid(), 'hod') OR 
           public.has_role(auth.uid(), 'dean') OR 
           public.has_role(auth.uid(), 'admin'))
    )
  );

CREATE POLICY "Leave history manageable by approvers" ON public.leave_request_history
  FOR INSERT WITH CHECK (
    public.has_role(auth.uid(), 'faculty') OR 
    public.has_role(auth.uid(), 'hod') OR 
    public.has_role(auth.uid(), 'dean') OR 
    public.has_role(auth.uid(), 'admin')
  );

CREATE POLICY "Grievances viewable by user and admins" ON public.grievances
  FOR SELECT USING (
    user_id = auth.uid() OR 
    public.has_role(auth.uid(), 'admin') OR 
    public.has_role(auth.uid(), 'sub_admin') OR
    public.has_role(auth.uid(), 'dean')
  );

CREATE POLICY "Users can create their own grievances" ON public.grievances
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "Admins can update grievances" ON public.grievances
  FOR UPDATE USING (
    public.has_role(auth.uid(), 'admin') OR 
    public.has_role(auth.uid(), 'sub_admin') OR
    public.has_role(auth.uid(), 'dean')
  );

-- Fix search_path issues in functions
CREATE OR REPLACE FUNCTION public.get_user_roles(check_user_id UUID DEFAULT auth.uid())
RETURNS TEXT[]
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, auth
AS $$
  SELECT ARRAY_AGG(role::TEXT)
  FROM public.user_role_assignments 
  WHERE user_id = check_user_id AND is_active = true;
$$;

CREATE OR REPLACE FUNCTION public.has_role(check_user_id UUID, required_role TEXT)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, auth
AS $$
  SELECT EXISTS (
    SELECT 1 
    FROM public.user_role_assignments 
    WHERE user_id = check_user_id 
    AND role::TEXT = required_role 
    AND is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.generate_user_id(
  p_role user_role,
  p_branch branch_type DEFAULT NULL,
  p_year INTEGER DEFAULT NULL
) RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  counter_key TEXT;
  current_counter INTEGER;
  new_id TEXT;
  settings JSONB;
BEGIN
  -- Get current counters
  SELECT value INTO settings FROM public.system_settings WHERE key = 'id_counters';
  
  CASE p_role
    WHEN 'student' THEN
      counter_key := 'student';
      current_counter := (settings->>counter_key)::INTEGER + 1;
      new_id := UPPER(p_branch::TEXT) || COALESCE(p_year, EXTRACT(YEAR FROM NOW())::INTEGER) || 'B' || LPAD(current_counter::TEXT, 4, '0');
    
    WHEN 'faculty' THEN
      counter_key := 'faculty';
      current_counter := (settings->>counter_key)::INTEGER + 1;
      new_id := 'FA' || UPPER(COALESCE(p_branch::TEXT, 'GEN')) || COALESCE(p_year, EXTRACT(YEAR FROM NOW())::INTEGER) || 'B' || LPAD(current_counter::TEXT, 4, '0');
    
    WHEN 'staff' THEN
      counter_key := 'staff';
      current_counter := (settings->>counter_key)::INTEGER + 1;
      new_id := 'SF' || UPPER(COALESCE(p_branch::TEXT, 'GEN')) || COALESCE(p_year, EXTRACT(YEAR FROM NOW())::INTEGER) || 'B' || LPAD(current_counter::TEXT, 4, '0');
    
    WHEN 'sub_admin' THEN
      counter_key := 'sub_admin';
      current_counter := (settings->>counter_key)::INTEGER + 1;
      new_id := 'SUBADMIN' || COALESCE(p_year, EXTRACT(YEAR FROM NOW())::INTEGER) || 'B' || LPAD(current_counter::TEXT, 4, '0');
    
    ELSE
      counter_key := 'staff';
      current_counter := (settings->>counter_key)::INTEGER + 1;
      new_id := 'USR' || COALESCE(p_year, EXTRACT(YEAR FROM NOW())::INTEGER) || 'B' || LPAD(current_counter::TEXT, 4, '0');
  END CASE;
  
  -- Update counter
  settings := jsonb_set(settings, ARRAY[counter_key], (current_counter)::TEXT::jsonb);
  UPDATE public.system_settings SET value = settings WHERE key = 'id_counters';
  
  RETURN new_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  user_role_val user_role;
  branch_val branch_type;
  year_val INTEGER;
  custom_id TEXT;
BEGIN
  -- Extract metadata
  user_role_val := COALESCE((NEW.raw_user_meta_data ->> 'role')::user_role, 'student');
  branch_val := (NEW.raw_user_meta_data ->> 'branch')::branch_type;
  year_val := (NEW.raw_user_meta_data ->> 'year')::INTEGER;
  
  -- Generate custom ID
  custom_id := public.generate_user_id(user_role_val, branch_val, year_val);
  
  -- Insert into profiles
  INSERT INTO public.profiles (
    id, 
    user_id_custom, 
    email, 
    full_name, 
    role, 
    branch, 
    year,
    phone
  ) VALUES (
    NEW.id,
    custom_id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    user_role_val,
    branch_val,
    year_val,
    NEW.raw_user_meta_data ->> 'phone'
  );
  
  -- Assign role
  INSERT INTO public.user_role_assignments (user_id, role, assigned_by)
  VALUES (NEW.id, user_role_val, NEW.id);
  
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.log_action(
  p_action TEXT,
  p_table_name TEXT DEFAULT NULL,
  p_record_id TEXT DEFAULT NULL,
  p_old_values JSONB DEFAULT NULL,
  p_new_values JSONB DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  INSERT INTO public.audit_logs (
    user_id, action, table_name, record_id, old_values, new_values
  ) VALUES (
    auth.uid(), p_action, p_table_name, p_record_id, p_old_values, p_new_values
  );
END;
$$;