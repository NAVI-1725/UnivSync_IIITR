-- RLS Policies for hostel_allocation_sessions
CREATE POLICY "Admins can manage allocation sessions" 
ON public.hostel_allocation_sessions 
FOR ALL 
USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'sub_admin') OR has_role(auth.uid(), 'hostel_warden'));

CREATE POLICY "Students can view published sessions for their profile" 
ON public.hostel_allocation_sessions 
FOR SELECT 
USING (
  status = 'published' AND 
  EXISTS (
    SELECT 1 FROM public.profiles p 
    WHERE p.id = auth.uid() 
    AND p.branch = target_branch 
    AND p.year = target_year 
    AND (target_gender = 'mixed' OR p.gender = target_gender OR target_gender IS NULL)
  )
);

-- RLS Policies for hostel_allocation_notifications
CREATE POLICY "Users can view their own notifications" 
ON public.hostel_allocation_notifications 
FOR SELECT 
USING (user_id = auth.uid() OR has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'sub_admin'));

CREATE POLICY "System can create notifications" 
ON public.hostel_allocation_notifications 
FOR INSERT 
WITH CHECK (true);

CREATE POLICY "Users can update their own notifications" 
ON public.hostel_allocation_notifications 
FOR UPDATE 
USING (user_id = auth.uid()) 
WITH CHECK (user_id = auth.uid());

-- RLS Policies for session_hostel_blocks
CREATE POLICY "Admins can manage session hostels" 
ON public.session_hostel_blocks 
FOR ALL 
USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'sub_admin') OR has_role(auth.uid(), 'hostel_warden'));

CREATE POLICY "Students can view session hostels" 
ON public.session_hostel_blocks 
FOR SELECT 
USING (true);

-- RLS Policies for hostel_bulk_upload_logs
CREATE POLICY "Admins can manage upload logs" 
ON public.hostel_bulk_upload_logs 
FOR ALL 
USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'sub_admin') OR has_role(auth.uid(), 'hostel_warden'));