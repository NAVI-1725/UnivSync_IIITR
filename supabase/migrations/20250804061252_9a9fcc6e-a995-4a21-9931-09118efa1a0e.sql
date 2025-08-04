-- Add capacity tracking to hostel_rooms if not exists
ALTER TABLE public.hostel_rooms 
ADD COLUMN IF NOT EXISTS allocated_capacity INTEGER DEFAULT 0;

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
  WHERE room_id = p_room_id AND session_id = p_session_id;
  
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
    WHERE session_id = p_session_id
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
        WHERE ra.session_id = p_session_id AND ra.student_id = p.id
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

-- Function to allocate room to student with race condition protection
CREATE OR REPLACE FUNCTION public.allocate_room_to_student(
  p_session_id UUID,
  p_student_id UUID,
  p_room_id UUID,
  p_allocation_type TEXT DEFAULT 'self_selected'
) RETURNS JSONB AS $$
DECLARE
  room_capacity INTEGER;
  current_allocated INTEGER;
  new_bed_number INTEGER;
  result JSONB;
BEGIN
  -- Lock the room for update to prevent race conditions
  SELECT capacity INTO room_capacity
  FROM public.hostel_rooms
  WHERE id = p_room_id
  FOR UPDATE;
  
  -- Check current allocations
  SELECT COUNT(*) INTO current_allocated
  FROM public.room_allocations
  WHERE room_id = p_room_id AND session_id = p_session_id;
  
  -- Check if student already has allocation in this session
  IF EXISTS (
    SELECT 1 FROM public.room_allocations 
    WHERE student_id = p_student_id AND session_id = p_session_id
  ) THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', 'Student already has a room allocation in this session'
    );
  END IF;
  
  -- Check if room has capacity
  IF current_allocated >= room_capacity THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', 'Room is full'
    );
  END IF;
  
  -- Calculate next bed number
  new_bed_number := current_allocated + 1;
  
  -- Allocate the room
  INSERT INTO public.room_allocations (
    session_id, student_id, room_id, bed_number, 
    allocation_type, allocated_by
  ) VALUES (
    p_session_id, p_student_id, p_room_id, new_bed_number,
    p_allocation_type, auth.uid()
  );
  
  -- Send confirmation notification
  INSERT INTO public.hostel_allocation_notifications (
    session_id, user_id, notification_type, title, message
  ) VALUES (
    p_session_id, p_student_id, 'allocation_confirmed',
    'Room Allocated Successfully',
    format('You have been allocated bed %s in room %s. Please check your hostel details.',
      new_bed_number, 
      (SELECT room_number FROM public.hostel_rooms WHERE id = p_room_id)
    )
  );
  
  RETURN jsonb_build_object(
    'success', true,
    'message', 'Room allocated successfully',
    'bed_number', new_bed_number
  );
  
EXCEPTION 
  WHEN unique_violation THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', 'Allocation failed due to concurrent booking. Please try again.'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;