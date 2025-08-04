-- Fix Security Warning: Set search_path for all functions
-- This addresses the Function Search Path Mutable warning

-- 1. Update existing functions to have proper search_path
ALTER FUNCTION public.update_updated_at_column() SET search_path = public;
ALTER FUNCTION public.auto_initialize_faculty_staff_leave_balances() SET search_path = public;
ALTER FUNCTION public.initialize_leave_balances(uuid, user_role) SET search_path = public;
ALTER FUNCTION public.update_leave_balance(uuid) SET search_path = public;
ALTER FUNCTION public.get_user_leave_balance(uuid, text) SET search_path = public;
ALTER FUNCTION public.validate_leave_request(uuid, text, date, date) SET search_path = public;
ALTER FUNCTION public.check_maintenance_escalation() SET search_path = public;
ALTER FUNCTION public.bulk_create_rooms(uuid, integer, integer, integer) SET search_path = public;
ALTER FUNCTION public.calculate_penalty(uuid) SET search_path = public;
ALTER FUNCTION public.update_assignment_status() SET search_path = public;
ALTER FUNCTION public.get_student_final_grade(uuid, uuid) SET search_path = public;
ALTER FUNCTION public.update_assignment_on_payment() SET search_path = public;
ALTER FUNCTION public.update_room_occupancy_batch(jsonb[]) SET search_path = public;
ALTER FUNCTION public.get_grade_numeric_value(grade_type) SET search_path = public;
ALTER FUNCTION public.audit_grade_change() SET search_path = public;
ALTER FUNCTION public.set_grade_numeric_value() SET search_path = public;
ALTER FUNCTION public.handle_room_allocation_changes() SET search_path = public;
ALTER FUNCTION public.escalate_maintenance_issues() SET search_path = public;
ALTER FUNCTION public.get_user_roles(uuid) SET search_path = public;
ALTER FUNCTION public.has_role(uuid, text) SET search_path = public;
ALTER FUNCTION public.handle_new_user() SET search_path = public;
ALTER FUNCTION public.log_action(text, text, text, jsonb, jsonb) SET search_path = public;
ALTER FUNCTION public.generate_user_id(user_role, branch_type, integer) SET search_path = public;

-- 2. Create missing function for fee assignment (referenced in original setup)
CREATE OR REPLACE FUNCTION public.assign_fee_to_student(
  p_student_id UUID,
  p_structure_id UUID,
  p_include_hostel BOOLEAN DEFAULT false,
  p_include_mess BOOLEAN DEFAULT false,
  p_assigned_by UUID DEFAULT auth.uid()
) RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  assignment_id UUID;
  total_amount NUMERIC := 0;
  component_rec RECORD;
BEGIN
  -- Calculate total amount based on structure and inclusions
  FOR component_rec IN 
    SELECT amount, component_type, is_mandatory 
    FROM fee_components 
    WHERE structure_id = p_structure_id
  LOOP
    IF component_rec.is_mandatory THEN
      total_amount := total_amount + component_rec.amount;
    ELSIF component_rec.component_type = 'hostel' AND p_include_hostel THEN
      total_amount := total_amount + component_rec.amount;
    ELSIF component_rec.component_type = 'mess' AND p_include_mess THEN
      total_amount := total_amount + component_rec.amount;
    END IF;
  END LOOP;
  
  -- Create assignment
  INSERT INTO student_fee_assignments (
    student_id, structure_id, total_amount, include_hostel, include_mess, assigned_by
  ) VALUES (
    p_student_id, p_structure_id, total_amount, p_include_hostel, p_include_mess, p_assigned_by
  ) RETURNING id INTO assignment_id;
  
  RETURN assignment_id;
END;
$$;