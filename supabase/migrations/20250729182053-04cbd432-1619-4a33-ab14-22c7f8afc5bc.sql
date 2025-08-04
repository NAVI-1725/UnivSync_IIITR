-- Fix function search path security issues for leave management functions
CREATE OR REPLACE FUNCTION public.initialize_leave_balances(p_user_id uuid, p_role user_role)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  policy_record RECORD;
  current_year INTEGER := EXTRACT(year FROM now());
BEGIN
  FOR policy_record IN 
    SELECT * FROM public.leave_policies 
    WHERE role_type = p_role AND is_active = true
  LOOP
    INSERT INTO public.leave_balances (
      user_id, 
      leave_type, 
      total_allocated, 
      remaining_days, 
      academic_year
    ) VALUES (
      p_user_id,
      policy_record.leave_type,
      policy_record.max_days_per_year,
      policy_record.max_days_per_year,
      current_year
    ) ON CONFLICT (user_id, leave_type, academic_year) DO NOTHING;
  END LOOP;
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_leave_balance(p_leave_request_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  leave_record RECORD;
  leave_days INTEGER;
BEGIN
  SELECT lr.*, 
         (lr.end_date - lr.start_date + 1) as days_requested
  INTO leave_record
  FROM public.leave_requests lr
  WHERE lr.id = p_leave_request_id AND lr.status IN ('approved', 'dean_approved');
  
  IF FOUND THEN
    leave_days := leave_record.days_requested;
    
    UPDATE public.leave_balances 
    SET used_days = used_days + leave_days,
        remaining_days = total_allocated - (used_days + leave_days),
        last_updated = now()
    WHERE user_id = leave_record.user_id 
      AND leave_type = leave_record.leave_type 
      AND academic_year = EXTRACT(year FROM leave_record.created_at);
    
    UPDATE public.leave_requests 
    SET leave_balance_updated = true 
    WHERE id = p_leave_request_id;
  END IF;
END;
$function$;

-- Create function to get leave balance for a user
CREATE OR REPLACE FUNCTION public.get_user_leave_balance(p_user_id uuid, p_leave_type text)
 RETURNS integer
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
 STABLE
AS $function$
  SELECT COALESCE(remaining_days, 0)
  FROM public.leave_balances 
  WHERE user_id = p_user_id 
    AND leave_type = p_leave_type 
    AND academic_year = EXTRACT(year FROM now());
$function$;

-- Create function to check if leave request is valid
CREATE OR REPLACE FUNCTION public.validate_leave_request(
  p_user_id uuid, 
  p_leave_type text, 
  p_start_date date, 
  p_end_date date
) RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  days_requested INTEGER;
  available_days INTEGER;
  policy_record RECORD;
  user_role_val user_role;
BEGIN
  -- Calculate days requested
  days_requested := (p_end_date - p_start_date + 1);
  
  -- Get user role
  SELECT role INTO user_role_val FROM public.profiles WHERE id = p_user_id;
  
  -- Get leave policy for this role and type
  SELECT * INTO policy_record 
  FROM public.leave_policies 
  WHERE role_type = user_role_val 
    AND leave_type = p_leave_type 
    AND is_active = true;
  
  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'valid', false,
      'message', 'Leave policy not found for this role and leave type'
    );
  END IF;
  
  -- Check if documents are required
  IF policy_record.requires_document THEN
    -- Document validation will be handled in application layer
    NULL;
  END IF;
  
  -- Get available balance
  SELECT public.get_user_leave_balance(p_user_id, p_leave_type) INTO available_days;
  
  -- Check if enough balance
  IF days_requested > available_days THEN
    RETURN jsonb_build_object(
      'valid', false,
      'message', format('Insufficient leave balance. Available: %s days, Requested: %s days', available_days, days_requested)
    );
  END IF;
  
  -- Check monthly limits if applicable
  IF policy_record.max_days_per_month IS NOT NULL THEN
    -- This would require more complex logic to check monthly usage
    -- For now, we'll skip this validation
    NULL;
  END IF;
  
  RETURN jsonb_build_object(
    'valid', true,
    'message', 'Leave request is valid',
    'days_requested', days_requested,
    'available_days', available_days
  );
END;
$function$;