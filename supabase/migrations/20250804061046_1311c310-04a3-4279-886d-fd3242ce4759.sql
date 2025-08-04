-- Create hostel allocation sessions table
CREATE TABLE public.hostel_allocation_sessions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  session_name TEXT NOT NULL,
  description TEXT,
  target_branch branch_type NOT NULL,
  target_year INTEGER NOT NULL,
  target_gender TEXT NOT NULL CHECK (target_gender IN ('male', 'female', 'mixed')),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'closed', 'archived')),
  registration_start_date TIMESTAMP WITH TIME ZONE,
  registration_end_date TIMESTAMP WITH TIME ZONE,
  auto_close_on_full BOOLEAN DEFAULT true,
  max_allocations INTEGER,
  current_allocations INTEGER DEFAULT 0,
  created_by UUID NOT NULL,
  published_by UUID,
  published_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create room allocations table to track student-room assignments
CREATE TABLE public.room_allocations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  session_id UUID NOT NULL REFERENCES public.hostel_allocation_sessions(id) ON DELETE CASCADE,
  student_id UUID NOT NULL,
  room_id UUID NOT NULL REFERENCES public.hostel_rooms(id) ON DELETE CASCADE,
  bed_number INTEGER NOT NULL DEFAULT 1,
  allocation_type TEXT NOT NULL DEFAULT 'self_selected' CHECK (allocation_type IN ('self_selected', 'admin_assigned', 'bulk_upload')),
  allocated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  allocated_by UUID,
  status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled', 'transferred')),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(session_id, student_id), -- One allocation per student per session
  UNIQUE(session_id, room_id, bed_number) -- One bed per room per session
);

-- Create hostel allocation notifications table
CREATE TABLE public.hostel_allocation_notifications (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  session_id UUID NOT NULL REFERENCES public.hostel_allocation_sessions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  notification_type TEXT NOT NULL CHECK (notification_type IN ('registration_open', 'allocation_confirmed', 'waitlisted', 'new_hostel_available')),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  read_at TIMESTAMP WITH TIME ZONE,
  sent_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create allocation session hostels junction table
CREATE TABLE public.session_hostel_blocks (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  session_id UUID NOT NULL REFERENCES public.hostel_allocation_sessions(id) ON DELETE CASCADE,
  hostel_block_id UUID NOT NULL REFERENCES public.hostel_blocks(id) ON DELETE CASCADE,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(session_id, hostel_block_id)
);

-- Create bulk upload logs table
CREATE TABLE public.hostel_bulk_upload_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  session_id UUID NOT NULL REFERENCES public.hostel_allocation_sessions(id) ON DELETE CASCADE,
  uploaded_by UUID NOT NULL,
  file_name TEXT NOT NULL,
  total_rows INTEGER NOT NULL DEFAULT 0,
  successful_allocations INTEGER NOT NULL DEFAULT 0,
  failed_allocations INTEGER NOT NULL DEFAULT 0,
  upload_data JSONB,
  error_details JSONB,
  status TEXT NOT NULL DEFAULT 'processing' CHECK (status IN ('processing', 'completed', 'failed')),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  completed_at TIMESTAMP WITH TIME ZONE
);

-- Enable RLS on all new tables
ALTER TABLE public.hostel_allocation_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hostel_allocation_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.session_hostel_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hostel_bulk_upload_logs ENABLE ROW LEVEL SECURITY;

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

-- RLS Policies for room_allocations
CREATE POLICY "Students can view their own allocations" 
ON public.room_allocations 
FOR SELECT 
USING (student_id = auth.uid() OR has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'sub_admin') OR has_role(auth.uid(), 'hostel_warden'));

CREATE POLICY "Students can create their own allocations" 
ON public.room_allocations 
FOR INSERT 
WITH CHECK (student_id = auth.uid());

CREATE POLICY "Admins can manage all allocations" 
ON public.room_allocations 
FOR ALL 
USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'sub_admin') OR has_role(auth.uid(), 'hostel_warden'));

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

-- Add capacity tracking to hostel_rooms if not exists
ALTER TABLE public.hostel_rooms 
ADD COLUMN IF NOT EXISTS allocated_capacity INTEGER DEFAULT 0;

-- Update room occupancy trigger to handle allocations
CREATE OR REPLACE FUNCTION public.update_room_allocation_capacity()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.hostel_rooms 
    SET allocated_capacity = allocated_capacity + 1,
        current_occupancy = allocated_capacity + 1,
        updated_at = now()
    WHERE id = NEW.room_id;
    
    -- Update session allocation count
    UPDATE public.hostel_allocation_sessions 
    SET current_allocations = current_allocations + 1,
        updated_at = now()
    WHERE id = NEW.session_id;
    
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.hostel_rooms 
    SET allocated_capacity = GREATEST(0, allocated_capacity - 1),
        current_occupancy = GREATEST(0, allocated_capacity - 1),
        updated_at = now()
    WHERE id = OLD.room_id;
    
    -- Update session allocation count
    UPDATE public.hostel_allocation_sessions 
    SET current_allocations = GREATEST(0, current_allocations - 1),
        updated_at = now()
    WHERE id = OLD.session_id;
    
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Create trigger for room allocation capacity
CREATE TRIGGER update_room_allocation_capacity_trigger
  AFTER INSERT OR DELETE ON public.room_allocations
  FOR EACH ROW
  EXECUTE FUNCTION public.update_room_allocation_capacity();

-- Function to check if room is available for allocation
CREATE OR REPLACE FUNCTION public.is_room_available(
  p_room_id UUID,
  p_session_id UUID
) RETURNS BOOLEAN AS $$
DECLARE
  room_capacity INTEGER;
  current_allocated INTEGER;
BEGIN
  SELECT capacity INTO room_capacity
  FROM public.hostel_rooms
  WHERE id = p_room_id;
  
  SELECT COUNT(*) INTO current_allocated
  FROM public.room_allocations
  WHERE room_id = p_room_id AND session_id = p_session_id AND status = 'confirmed';
  
  RETURN current_allocated < room_capacity;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Function to get available rooms for a session
CREATE OR REPLACE FUNCTION public.get_available_rooms_for_session(p_session_id UUID)
RETURNS TABLE(
  room_id UUID,
  room_number TEXT,
  hostel_name TEXT,
  capacity INTEGER,
  allocated INTEGER,
  available INTEGER
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    hr.id as room_id,
    hr.room_number,
    hb.name as hostel_name,
    hr.capacity,
    COALESCE(ra.allocated_count, 0) as allocated,
    (hr.capacity - COALESCE(ra.allocated_count, 0)) as available
  FROM public.hostel_rooms hr
  JOIN public.hostel_blocks hb ON hr.hostel_block_id = hb.id
  JOIN public.session_hostel_blocks shb ON hb.id = shb.hostel_block_id
  LEFT JOIN (
    SELECT 
      room_id,
      COUNT(*) as allocated_count
    FROM public.room_allocations
    WHERE session_id = p_session_id AND status = 'confirmed'
    GROUP BY room_id
  ) ra ON hr.id = ra.room_id
  WHERE shb.session_id = p_session_id 
    AND shb.is_active = true
    AND hr.is_available = true
    AND (hr.capacity - COALESCE(ra.allocated_count, 0)) > 0
  ORDER BY hb.name, hr.room_number;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Function to notify eligible students about allocation session
CREATE OR REPLACE FUNCTION public.notify_students_for_allocation_session(p_session_id UUID)
RETURNS INTEGER AS $$
DECLARE
  session_record RECORD;
  student_record RECORD;
  notification_count INTEGER := 0;
BEGIN
  -- Get session details
  SELECT * INTO session_record
  FROM public.hostel_allocation_sessions
  WHERE id = p_session_id;
  
  -- Notify eligible students who don't already have an allocation
  FOR student_record IN
    SELECT p.id, p.full_name, p.user_id_custom
    FROM public.profiles p
    WHERE p.role = 'student'
      AND p.branch = session_record.target_branch
      AND p.year = session_record.target_year
      AND (session_record.target_gender = 'mixed' OR p.gender = session_record.target_gender)
      AND NOT EXISTS (
        SELECT 1 FROM public.room_allocations ra
        WHERE ra.session_id = p_session_id AND ra.student_id = p.id AND ra.status = 'confirmed'
      )
  LOOP
    INSERT INTO public.hostel_allocation_notifications (
      session_id, user_id, notification_type, title, message
    ) VALUES (
      p_session_id,
      student_record.id,
      'registration_open',
      'Hostel Registration Open',
      format('Hostel registration is now open for %s %s year students. Please register before %s.',
        session_record.target_branch,
        session_record.target_year,
        COALESCE(session_record.registration_end_date::TEXT, 'the deadline')
      )
    );
    
    notification_count := notification_count + 1;
  END LOOP;
  
  RETURN notification_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;