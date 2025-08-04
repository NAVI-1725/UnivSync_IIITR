-- Create hostel registration sessions table
CREATE TABLE IF NOT EXISTS public.hostel_registration_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_name TEXT NOT NULL,
  hostel_block_id UUID REFERENCES public.hostel_blocks(id) ON DELETE CASCADE,
  target_branches branch_type[] NOT NULL DEFAULT ARRAY['cs', 'ece', 'ee', 'me', 'ce']::branch_type[],
  target_gender TEXT NOT NULL CHECK (target_gender IN ('male', 'female', 'all')),
  target_joining_years INTEGER[] NOT NULL DEFAULT ARRAY[2024, 2025],
  registration_start TIMESTAMP WITH TIME ZONE NOT NULL,
  registration_end TIMESTAMP WITH TIME ZONE NOT NULL,
  allow_self_selection BOOLEAN NOT NULL DEFAULT true,
  max_students INTEGER,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'closed', 'completed')),
  created_by UUID NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create room allocations table
CREATE TABLE IF NOT EXISTS public.room_allocations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID REFERENCES public.hostel_rooms(id) ON DELETE CASCADE,
  student_id UUID NOT NULL,
  session_id UUID REFERENCES public.hostel_registration_sessions(id) ON DELETE SET NULL,
  allocation_type TEXT NOT NULL DEFAULT 'auto' CHECK (allocation_type IN ('auto', 'self_selected', 'manual')),
  allocated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  allocated_by UUID,
  valid_until TIMESTAMP WITH TIME ZONE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'expired', 'cancelled')),
  priority_score INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(room_id, student_id, status)
);

-- Create room requests table  
CREATE TABLE IF NOT EXISTS public.room_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL,
  session_id UUID REFERENCES public.hostel_registration_sessions(id) ON DELETE SET NULL,
  request_type TEXT NOT NULL DEFAULT 'new_allocation' CHECK (request_type IN ('new_allocation', 'change_room', 'change_block')),
  current_room_id UUID REFERENCES public.hostel_rooms(id) ON DELETE SET NULL,
  preferred_room_id UUID REFERENCES public.hostel_rooms(id) ON DELETE SET NULL,
  preferred_block_id UUID REFERENCES public.hostel_blocks(id) ON DELETE SET NULL,
  priority_rooms UUID[] DEFAULT ARRAY[]::UUID[],
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'processed')),
  rejection_reason TEXT,
  processed_by UUID,
  processed_at TIMESTAMP WITH TIME ZONE,
  submitted_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create student bulk upload tracking table
CREATE TABLE IF NOT EXISTS public.hostel_bulk_uploads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  file_name TEXT NOT NULL,
  uploaded_by UUID NOT NULL,
  total_records INTEGER NOT NULL DEFAULT 0,
  processed_records INTEGER NOT NULL DEFAULT 0,
  failed_records INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'processing' CHECK (status IN ('processing', 'completed', 'failed')),
  error_log JSONB DEFAULT '[]'::jsonb,
  success_log JSONB DEFAULT '[]'::jsonb,
  uploaded_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  completed_at TIMESTAMP WITH TIME ZONE
);

-- Add RLS policies for hostel_registration_sessions
ALTER TABLE public.hostel_registration_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage registration sessions" ON public.hostel_registration_sessions
FOR ALL USING (
  has_role(auth.uid(), 'admin') OR 
  has_role(auth.uid(), 'sub_admin') OR 
  has_role(auth.uid(), 'hostel_warden')
);

CREATE POLICY "Students can view active sessions" ON public.hostel_registration_sessions
FOR SELECT USING (
  status = 'active' AND 
  now() BETWEEN registration_start AND registration_end
);

-- Add RLS policies for room_allocations
ALTER TABLE public.room_allocations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Students can view their allocations" ON public.room_allocations
FOR SELECT USING (
  student_id = auth.uid() OR 
  has_role(auth.uid(), 'admin') OR 
  has_role(auth.uid(), 'sub_admin') OR 
  has_role(auth.uid(), 'hostel_warden')
);

CREATE POLICY "Admins can manage allocations" ON public.room_allocations
FOR ALL USING (
  has_role(auth.uid(), 'admin') OR 
  has_role(auth.uid(), 'sub_admin') OR 
  has_role(auth.uid(), 'hostel_warden')
);

CREATE POLICY "Students can create self-selected allocations" ON public.room_allocations
FOR INSERT WITH CHECK (
  student_id = auth.uid() AND 
  allocation_type = 'self_selected' AND
  EXISTS (
    SELECT 1 FROM public.hostel_registration_sessions hrs
    WHERE hrs.id = room_allocations.session_id 
    AND hrs.status = 'active'
    AND hrs.allow_self_selection = true
    AND now() BETWEEN hrs.registration_start AND hrs.registration_end
  )
);

-- Add RLS policies for room_requests
ALTER TABLE public.room_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Students can manage their requests" ON public.room_requests
FOR ALL USING (
  student_id = auth.uid()
);

CREATE POLICY "Admins can manage all requests" ON public.room_requests
FOR ALL USING (
  has_role(auth.uid(), 'admin') OR 
  has_role(auth.uid(), 'sub_admin') OR 
  has_role(auth.uid(), 'hostel_warden')
);

-- Add RLS policies for hostel_bulk_uploads
ALTER TABLE public.hostel_bulk_uploads ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage bulk uploads" ON public.hostel_bulk_uploads
FOR ALL USING (
  has_role(auth.uid(), 'admin') OR 
  has_role(auth.uid(), 'sub_admin')
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_room_allocations_student_status ON public.room_allocations(student_id, status);
CREATE INDEX IF NOT EXISTS idx_room_allocations_room_status ON public.room_allocations(room_id, status);
CREATE INDEX IF NOT EXISTS idx_room_requests_student_status ON public.room_requests(student_id, status);
CREATE INDEX IF NOT EXISTS idx_registration_sessions_status_dates ON public.hostel_registration_sessions(status, registration_start, registration_end);

-- Update room occupancy trigger
CREATE OR REPLACE FUNCTION public.update_room_occupancy_on_allocation()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.status = 'active' THEN
    UPDATE public.hostel_rooms 
    SET current_occupancy = current_occupancy + 1,
        updated_at = now()
    WHERE id = NEW.room_id;
  ELSIF TG_OP = 'UPDATE' THEN
    IF OLD.status = 'active' AND NEW.status != 'active' THEN
      -- Allocation deactivated
      UPDATE public.hostel_rooms 
      SET current_occupancy = current_occupancy - 1,
          updated_at = now()
      WHERE id = OLD.room_id;
    ELSIF OLD.status != 'active' AND NEW.status = 'active' THEN
      -- Allocation activated
      UPDATE public.hostel_rooms 
      SET current_occupancy = current_occupancy + 1,
          updated_at = now()
      WHERE id = NEW.room_id;
    ELSIF OLD.room_id != NEW.room_id AND NEW.status = 'active' THEN
      -- Room changed
      UPDATE public.hostel_rooms 
      SET current_occupancy = current_occupancy - 1,
          updated_at = now()
      WHERE id = OLD.room_id;
      
      UPDATE public.hostel_rooms 
      SET current_occupancy = current_occupancy + 1,
          updated_at = now()
      WHERE id = NEW.room_id;
    END IF;
  ELSIF TG_OP = 'DELETE' AND OLD.status = 'active' THEN
    UPDATE public.hostel_rooms 
    SET current_occupancy = current_occupancy - 1,
        updated_at = now()
    WHERE id = OLD.room_id;
  END IF;
  
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger for room occupancy updates
DROP TRIGGER IF EXISTS trigger_update_room_occupancy ON public.room_allocations;
CREATE TRIGGER trigger_update_room_occupancy
  AFTER INSERT OR UPDATE OR DELETE ON public.room_allocations
  FOR EACH ROW EXECUTE FUNCTION public.update_room_occupancy_on_allocation();

-- Function to get available rooms for a session
CREATE OR REPLACE FUNCTION public.get_available_rooms_for_session(p_session_id UUID)
RETURNS TABLE(
  room_id UUID,
  room_number TEXT,
  floor_number INTEGER,
  capacity INTEGER,
  current_occupancy INTEGER,
  available_spots INTEGER,
  block_name TEXT,
  block_id UUID
) 
LANGUAGE plpgsql
STABLE SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    hr.id as room_id,
    hr.room_number,
    hr.floor_number,
    hr.capacity,
    hr.current_occupancy,
    (hr.capacity - hr.current_occupancy) as available_spots,
    hb.name as block_name,
    hb.id as block_id
  FROM public.hostel_rooms hr
  JOIN public.hostel_blocks hb ON hr.hostel_block_id = hb.id
  JOIN public.hostel_registration_sessions hrs ON hb.id = hrs.hostel_block_id
  WHERE hrs.id = p_session_id
    AND hr.is_available = true
    AND hr.current_occupancy < hr.capacity
    AND hb.is_active = true
  ORDER BY hr.floor_number, hr.room_number;
END;
$$;

-- Function to auto-allocate rooms based on algorithm
CREATE OR REPLACE FUNCTION public.auto_allocate_rooms(p_session_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  session_rec RECORD;
  student_rec RECORD;
  room_rec RECORD;
  allocation_count INTEGER := 0;
  failed_count INTEGER := 0;
  result JSONB;
BEGIN
  -- Get session details
  SELECT * INTO session_rec
  FROM public.hostel_registration_sessions
  WHERE id = p_session_id AND status = 'active';
  
  IF NOT FOUND THEN
    RETURN jsonb_build_object('error', 'Session not found or not active');
  END IF;
  
  -- Get eligible students who don't have allocations
  FOR student_rec IN
    SELECT p.id, p.full_name, p.branch, p.joining_year, p.gender
    FROM public.profiles p
    WHERE p.role = 'student'
      AND p.branch = ANY(session_rec.target_branches)
      AND p.joining_year = ANY(session_rec.target_joining_years)
      AND (session_rec.target_gender = 'all' OR p.gender = session_rec.target_gender)
      AND NOT EXISTS (
        SELECT 1 FROM public.room_allocations ra 
        WHERE ra.student_id = p.id AND ra.status = 'active'
      )
    ORDER BY p.joining_year DESC, p.user_id_custom -- Prioritize senior students
  LOOP
    -- Find available room
    SELECT hr.id INTO room_rec
    FROM public.hostel_rooms hr
    JOIN public.hostel_blocks hb ON hr.hostel_block_id = hb.id
    WHERE hb.id = session_rec.hostel_block_id
      AND hr.is_available = true
      AND hr.current_occupancy < hr.capacity
    ORDER BY hr.floor_number, hr.room_number
    LIMIT 1;
    
    IF FOUND THEN
      -- Create allocation
      INSERT INTO public.room_allocations (
        room_id, student_id, session_id, allocation_type, allocated_by
      ) VALUES (
        room_rec.id, student_rec.id, p_session_id, 'auto', auth.uid()
      );
      
      allocation_count := allocation_count + 1;
    ELSE
      failed_count := failed_count + 1;
    END IF;
  END LOOP;
  
  result := jsonb_build_object(
    'success', true,
    'allocated_students', allocation_count,
    'failed_allocations', failed_count
  );
  
  RETURN result;
END;
$$;