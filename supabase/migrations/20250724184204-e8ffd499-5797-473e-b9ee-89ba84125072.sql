-- Add new roles to user_role enum
ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'hostel_warden';
ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'attender';

-- Create hostel_blocks table
CREATE TABLE public.hostel_blocks (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  total_floors INTEGER NOT NULL DEFAULT 1,
  rooms_per_floor INTEGER NOT NULL DEFAULT 10,
  created_by UUID REFERENCES auth.users(id) NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  gender_type TEXT NOT NULL DEFAULT 'mixed' CHECK (gender_type IN ('male', 'female', 'mixed')),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create hostel_rooms table
CREATE TABLE public.hostel_rooms (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  hostel_block_id UUID REFERENCES public.hostel_blocks(id) ON DELETE CASCADE NOT NULL,
  room_number TEXT NOT NULL,
  floor_number INTEGER NOT NULL,
  capacity INTEGER NOT NULL DEFAULT 2,
  current_occupancy INTEGER NOT NULL DEFAULT 0,
  is_available BOOLEAN NOT NULL DEFAULT true,
  room_type TEXT NOT NULL DEFAULT 'standard' CHECK (room_type IN ('standard', 'premium', 'suite')),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(hostel_block_id, room_number)
);

-- Create room_allocations table
CREATE TABLE public.room_allocations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  student_id UUID REFERENCES auth.users(id) NOT NULL,
  room_id UUID REFERENCES public.hostel_rooms(id) ON DELETE CASCADE NOT NULL,
  allocated_by UUID REFERENCES auth.users(id) NOT NULL,
  allocation_type TEXT NOT NULL DEFAULT 'manual' CHECK (allocation_type IN ('random', 'manual', 'preference')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'pending')),
  allocated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  valid_until DATE,
  notes TEXT,
  UNIQUE(student_id, status) -- One active allocation per student
);

-- Create room_requests table
CREATE TABLE public.room_requests (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  student_id UUID REFERENCES auth.users(id) NOT NULL,
  request_type TEXT NOT NULL CHECK (request_type IN ('preference', 'change')),
  priority_rooms UUID[] DEFAULT ARRAY[]::UUID[], -- Array of room IDs in priority order
  preferred_roommates UUID[] DEFAULT ARRAY[]::UUID[], -- Array of student IDs
  current_room_id UUID REFERENCES public.hostel_rooms(id),
  reason TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'processed')),
  submitted_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  processed_at TIMESTAMP WITH TIME ZONE,
  processed_by UUID REFERENCES auth.users(id),
  rejection_reason TEXT,
  academic_year INTEGER NOT NULL DEFAULT EXTRACT(YEAR FROM NOW())
);

-- Create maintenance_issues table
CREATE TABLE public.maintenance_issues (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  room_id UUID REFERENCES public.hostel_rooms(id) NOT NULL,
  reported_by UUID REFERENCES auth.users(id) NOT NULL,
  issue_type TEXT NOT NULL CHECK (issue_type IN ('plumbing', 'electrical', 'internet', 'furniture', 'cleaning', 'other')),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  status TEXT NOT NULL DEFAULT 'reported' CHECK (status IN ('reported', 'assigned', 'in_progress', 'resolved', 'confirmed', 'escalated_warden', 'escalated_head')),
  assigned_to UUID REFERENCES auth.users(id),
  resolved_at TIMESTAMP WITH TIME ZONE,
  student_confirmed_at TIMESTAMP WITH TIME ZONE,
  escalated_at TIMESTAMP WITH TIME ZONE,
  resolution_notes TEXT,
  attachments TEXT[], -- Array of file URLs
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create hostel_staff_assignments table
CREATE TABLE public.hostel_staff_assignments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  hostel_block_id UUID REFERENCES public.hostel_blocks(id) ON DELETE CASCADE NOT NULL,
  staff_id UUID REFERENCES auth.users(id) NOT NULL,
  role_type TEXT NOT NULL CHECK (role_type IN ('warden', 'attender')),
  is_head_warden BOOLEAN NOT NULL DEFAULT false, -- For overall warden
  assigned_by UUID REFERENCES auth.users(id) NOT NULL,
  assigned_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  is_active BOOLEAN NOT NULL DEFAULT true,
  UNIQUE(hostel_block_id, staff_id, role_type)
);

-- Enable RLS on all tables
ALTER TABLE public.hostel_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hostel_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maintenance_issues ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hostel_staff_assignments ENABLE ROW LEVEL SECURITY;

-- RLS Policies for hostel_blocks
CREATE POLICY "Admins can manage hostel blocks" ON public.hostel_blocks
FOR ALL USING (
  has_role(auth.uid(), 'admin') OR 
  has_role(auth.uid(), 'sub_admin')
);

CREATE POLICY "Wardens can view their hostel blocks" ON public.hostel_blocks
FOR SELECT USING (
  has_role(auth.uid(), 'admin') OR 
  has_role(auth.uid(), 'sub_admin') OR
  has_role(auth.uid(), 'hostel_warden') OR
  has_role(auth.uid(), 'attender') OR
  has_role(auth.uid(), 'student')
);

-- RLS Policies for hostel_rooms
CREATE POLICY "Admins can manage hostel rooms" ON public.hostel_rooms
FOR ALL USING (
  has_role(auth.uid(), 'admin') OR 
  has_role(auth.uid(), 'sub_admin')
);

CREATE POLICY "Staff can view hostel rooms" ON public.hostel_rooms
FOR SELECT USING (
  has_role(auth.uid(), 'admin') OR 
  has_role(auth.uid(), 'sub_admin') OR
  has_role(auth.uid(), 'hostel_warden') OR
  has_role(auth.uid(), 'attender') OR
  has_role(auth.uid(), 'student')
);

-- RLS Policies for room_allocations
CREATE POLICY "Students can view their allocations" ON public.room_allocations
FOR SELECT USING (
  student_id = auth.uid() OR
  has_role(auth.uid(), 'admin') OR 
  has_role(auth.uid(), 'sub_admin') OR
  has_role(auth.uid(), 'hostel_warden')
);

CREATE POLICY "Admins and wardens can manage allocations" ON public.room_allocations
FOR ALL USING (
  has_role(auth.uid(), 'admin') OR 
  has_role(auth.uid(), 'sub_admin') OR
  has_role(auth.uid(), 'hostel_warden')
);

-- RLS Policies for room_requests
CREATE POLICY "Students can manage their requests" ON public.room_requests
FOR ALL USING (
  student_id = auth.uid() OR
  has_role(auth.uid(), 'admin') OR 
  has_role(auth.uid(), 'sub_admin') OR
  has_role(auth.uid(), 'hostel_warden')
);

-- RLS Policies for maintenance_issues
CREATE POLICY "Users can view relevant maintenance issues" ON public.maintenance_issues
FOR SELECT USING (
  reported_by = auth.uid() OR
  assigned_to = auth.uid() OR
  has_role(auth.uid(), 'admin') OR 
  has_role(auth.uid(), 'sub_admin') OR
  has_role(auth.uid(), 'hostel_warden')
);

CREATE POLICY "Students can create maintenance issues" ON public.maintenance_issues
FOR INSERT WITH CHECK (reported_by = auth.uid());

CREATE POLICY "Staff can update maintenance issues" ON public.maintenance_issues
FOR UPDATE USING (
  assigned_to = auth.uid() OR
  has_role(auth.uid(), 'admin') OR 
  has_role(auth.uid(), 'sub_admin') OR
  has_role(auth.uid(), 'hostel_warden')
);

-- RLS Policies for hostel_staff_assignments
CREATE POLICY "Admins can manage staff assignments" ON public.hostel_staff_assignments
FOR ALL USING (
  has_role(auth.uid(), 'admin') OR 
  has_role(auth.uid(), 'sub_admin')
);

CREATE POLICY "Staff can view their assignments" ON public.hostel_staff_assignments
FOR SELECT USING (
  staff_id = auth.uid() OR
  has_role(auth.uid(), 'admin') OR 
  has_role(auth.uid(), 'sub_admin') OR
  has_role(auth.uid(), 'hostel_warden')
);

-- Create functions for business logic
CREATE OR REPLACE FUNCTION public.bulk_create_rooms(
  p_hostel_block_id UUID,
  p_floors INTEGER,
  p_rooms_per_floor INTEGER,
  p_capacity INTEGER DEFAULT 2
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  room_count INTEGER := 0;
  floor_num INTEGER;
  room_num INTEGER;
  room_number TEXT;
BEGIN
  FOR floor_num IN 1..p_floors LOOP
    FOR room_num IN 1..p_rooms_per_floor LOOP
      room_number := floor_num || LPAD(room_num::TEXT, 2, '0');
      
      INSERT INTO public.hostel_rooms (
        hostel_block_id,
        room_number,
        floor_number,
        capacity
      ) VALUES (
        p_hostel_block_id,
        room_number,
        floor_num,
        p_capacity
      );
      
      room_count := room_count + 1;
    END LOOP;
  END LOOP;
  
  RETURN room_count;
END;
$$;

-- Function to handle maintenance issue escalation
CREATE OR REPLACE FUNCTION public.check_maintenance_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Check if issue should be escalated to warden (3 days)
  IF NEW.status = 'resolved' AND OLD.status != 'resolved' THEN
    -- Set a reminder to check for student confirmation
    -- This would typically be handled by a cron job
    NULL;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Create trigger for maintenance escalation
CREATE TRIGGER maintenance_escalation_trigger
  AFTER UPDATE ON public.maintenance_issues
  FOR EACH ROW
  EXECUTE FUNCTION public.check_maintenance_escalation();

-- Create indexes for performance
CREATE INDEX idx_hostel_rooms_block_id ON public.hostel_rooms(hostel_block_id);
CREATE INDEX idx_room_allocations_student_id ON public.room_allocations(student_id);
CREATE INDEX idx_room_allocations_room_id ON public.room_allocations(room_id);
CREATE INDEX idx_room_requests_student_id ON public.room_requests(student_id);
CREATE INDEX idx_maintenance_issues_room_id ON public.maintenance_issues(room_id);
CREATE INDEX idx_maintenance_issues_assigned_to ON public.maintenance_issues(assigned_to);
CREATE INDEX idx_hostel_staff_assignments_hostel_id ON public.hostel_staff_assignments(hostel_block_id);
CREATE INDEX idx_hostel_staff_assignments_staff_id ON public.hostel_staff_assignments(staff_id);