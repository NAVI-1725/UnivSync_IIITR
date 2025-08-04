-- Hall Ticket Generator Module Tables

-- Exam venues/centers table
CREATE TABLE public.exam_venues (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  venue_name TEXT NOT NULL,
  venue_code TEXT NOT NULL UNIQUE,
  address TEXT NOT NULL,
  total_capacity INTEGER NOT NULL DEFAULT 0,
  rooms_count INTEGER NOT NULL DEFAULT 1,
  facilities TEXT[] DEFAULT ARRAY[]::TEXT[],
  is_active BOOLEAN NOT NULL DEFAULT true,
  contact_person TEXT,
  contact_phone TEXT,
  created_by UUID NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Exam sessions table
CREATE TABLE public.exam_sessions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  session_name TEXT NOT NULL,
  session_type TEXT NOT NULL DEFAULT 'regular', -- regular, supplementary, special
  academic_year INTEGER NOT NULL DEFAULT EXTRACT(year FROM now()),
  semester INTEGER NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  registration_deadline TIMESTAMP WITH TIME ZONE NOT NULL,
  hall_ticket_release_date TIMESTAMP WITH TIME ZONE,
  status TEXT NOT NULL DEFAULT 'draft', -- draft, active, published, completed, cancelled
  instructions TEXT,
  created_by UUID NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Individual exams within a session
CREATE TABLE public.exams (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  session_id UUID NOT NULL,
  course_id UUID NOT NULL,
  exam_name TEXT NOT NULL,
  exam_code TEXT NOT NULL,
  exam_date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 180,
  exam_type TEXT NOT NULL DEFAULT 'theory', -- theory, practical, viva
  venue_id UUID NOT NULL,
  max_students INTEGER,
  instructions TEXT,
  materials_allowed TEXT[] DEFAULT ARRAY[]::TEXT[],
  status TEXT NOT NULL DEFAULT 'scheduled', -- scheduled, ongoing, completed, cancelled
  created_by UUID NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Student exam registrations
CREATE TABLE public.exam_registrations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  session_id UUID NOT NULL,
  student_id UUID NOT NULL,
  exams JSONB NOT NULL DEFAULT '[]'::JSONB, -- Array of exam IDs student is registered for
  registration_date TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  status TEXT NOT NULL DEFAULT 'registered', -- registered, confirmed, cancelled
  fee_paid BOOLEAN NOT NULL DEFAULT false,
  fee_amount NUMERIC(10,2) DEFAULT 0,
  payment_reference TEXT,
  remarks TEXT,
  registered_by UUID,
  UNIQUE(session_id, student_id)
);

-- Seat allocations
CREATE TABLE public.seat_allocations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  exam_id UUID NOT NULL,
  student_id UUID NOT NULL,
  venue_id UUID NOT NULL,
  room_number TEXT NOT NULL,
  seat_number TEXT NOT NULL,
  row_number TEXT,
  column_number TEXT,
  allocated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  allocated_by UUID NOT NULL,
  status TEXT NOT NULL DEFAULT 'allocated', -- allocated, confirmed, changed, cancelled
  UNIQUE(exam_id, student_id),
  UNIQUE(exam_id, venue_id, room_number, seat_number)
);

-- Hall tickets
CREATE TABLE public.hall_tickets (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  session_id UUID NOT NULL,
  student_id UUID NOT NULL,
  ticket_number TEXT NOT NULL UNIQUE,
  generated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  generated_by UUID NOT NULL,
  pdf_url TEXT,
  is_downloaded BOOLEAN NOT NULL DEFAULT false,
  download_count INTEGER NOT NULL DEFAULT 0,
  last_downloaded_at TIMESTAMP WITH TIME ZONE,
  status TEXT NOT NULL DEFAULT 'active', -- active, cancelled, reissued
  UNIQUE(session_id, student_id)
);

-- Add foreign key constraints
ALTER TABLE public.exams 
  ADD CONSTRAINT fk_exams_session_id FOREIGN KEY (session_id) REFERENCES public.exam_sessions(id) ON DELETE CASCADE,
  ADD CONSTRAINT fk_exams_venue_id FOREIGN KEY (venue_id) REFERENCES public.exam_venues(id);

ALTER TABLE public.exam_registrations
  ADD CONSTRAINT fk_exam_registrations_session_id FOREIGN KEY (session_id) REFERENCES public.exam_sessions(id) ON DELETE CASCADE;

ALTER TABLE public.seat_allocations
  ADD CONSTRAINT fk_seat_allocations_exam_id FOREIGN KEY (exam_id) REFERENCES public.exams(id) ON DELETE CASCADE,
  ADD CONSTRAINT fk_seat_allocations_venue_id FOREIGN KEY (venue_id) REFERENCES public.exam_venues(id);

ALTER TABLE public.hall_tickets
  ADD CONSTRAINT fk_hall_tickets_session_id FOREIGN KEY (session_id) REFERENCES public.exam_sessions(id) ON DELETE CASCADE;

-- Enable RLS
ALTER TABLE public.exam_venues ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seat_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hall_tickets ENABLE ROW LEVEL SECURITY;

-- RLS Policies for exam_venues
CREATE POLICY "Admins can manage exam venues" ON public.exam_venues
  FOR ALL USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'sub_admin'));

CREATE POLICY "Faculty can view exam venues" ON public.exam_venues
  FOR SELECT USING (
    has_role(auth.uid(), 'admin') OR 
    has_role(auth.uid(), 'sub_admin') OR 
    has_role(auth.uid(), 'faculty') OR 
    has_role(auth.uid(), 'hod') OR
    has_role(auth.uid(), 'student')
  );

-- RLS Policies for exam_sessions
CREATE POLICY "Admins can manage exam sessions" ON public.exam_sessions
  FOR ALL USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'sub_admin'));

CREATE POLICY "Faculty and students can view published sessions" ON public.exam_sessions
  FOR SELECT USING (
    status = 'published' OR 
    has_role(auth.uid(), 'admin') OR 
    has_role(auth.uid(), 'sub_admin') OR 
    has_role(auth.uid(), 'faculty') OR 
    has_role(auth.uid(), 'hod')
  );

-- RLS Policies for exams
CREATE POLICY "Admins can manage exams" ON public.exams
  FOR ALL USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'sub_admin'));

CREATE POLICY "Faculty and students can view exams" ON public.exams
  FOR SELECT USING (
    has_role(auth.uid(), 'admin') OR 
    has_role(auth.uid(), 'sub_admin') OR 
    has_role(auth.uid(), 'faculty') OR 
    has_role(auth.uid(), 'hod') OR
    has_role(auth.uid(), 'student')
  );

-- RLS Policies for exam_registrations
CREATE POLICY "Students can view their registrations" ON public.exam_registrations
  FOR SELECT USING (
    student_id = auth.uid() OR 
    has_role(auth.uid(), 'admin') OR 
    has_role(auth.uid(), 'sub_admin') OR
    has_role(auth.uid(), 'faculty') OR 
    has_role(auth.uid(), 'hod')
  );

CREATE POLICY "Students can register for exams" ON public.exam_registrations
  FOR INSERT WITH CHECK (student_id = auth.uid());

CREATE POLICY "Admins can manage exam registrations" ON public.exam_registrations
  FOR ALL USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'sub_admin'));

-- RLS Policies for seat_allocations
CREATE POLICY "Students can view their seat allocations" ON public.seat_allocations
  FOR SELECT USING (
    student_id = auth.uid() OR 
    has_role(auth.uid(), 'admin') OR 
    has_role(auth.uid(), 'sub_admin') OR
    has_role(auth.uid(), 'faculty') OR 
    has_role(auth.uid(), 'hod')
  );

CREATE POLICY "Admins can manage seat allocations" ON public.seat_allocations
  FOR ALL USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'sub_admin'));

-- RLS Policies for hall_tickets
CREATE POLICY "Students can view their hall tickets" ON public.hall_tickets
  FOR SELECT USING (
    student_id = auth.uid() OR 
    has_role(auth.uid(), 'admin') OR 
    has_role(auth.uid(), 'sub_admin') OR
    has_role(auth.uid(), 'faculty') OR 
    has_role(auth.uid(), 'hod')
  );

CREATE POLICY "Students can update their hall ticket download info" ON public.hall_tickets
  FOR UPDATE USING (student_id = auth.uid());

CREATE POLICY "Admins can manage hall tickets" ON public.hall_tickets
  FOR ALL USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'sub_admin'));

-- Create functions for hall ticket generation
CREATE OR REPLACE FUNCTION public.generate_hall_ticket_number(p_session_id UUID, p_student_id UUID)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  session_year INTEGER;
  student_profile RECORD;
  ticket_number TEXT;
  counter INTEGER;
BEGIN
  -- Get session year
  SELECT academic_year INTO session_year
  FROM exam_sessions WHERE id = p_session_id;
  
  -- Get student profile
  SELECT user_id_custom, branch, year INTO student_profile
  FROM profiles WHERE id = p_student_id;
  
  -- Generate counter
  SELECT COUNT(*) + 1 INTO counter
  FROM hall_tickets ht
  JOIN exam_sessions es ON ht.session_id = es.id
  WHERE es.academic_year = session_year;
  
  -- Format: HT{YEAR}{BRANCH}{COUNTER}
  ticket_number := 'HT' || session_year || UPPER(COALESCE(student_profile.branch::TEXT, 'GEN')) || LPAD(counter::TEXT, 4, '0');
  
  RETURN ticket_number;
END;
$$;

-- Function to auto-allocate seats
CREATE OR REPLACE FUNCTION public.auto_allocate_seats(p_exam_id UUID)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  exam_record RECORD;
  venue_record RECORD;
  student_record RECORD;
  seat_counter INTEGER := 1;
  allocated_count INTEGER := 0;
BEGIN
  -- Get exam details
  SELECT e.*, v.total_capacity INTO exam_record
  FROM exams e
  JOIN exam_venues v ON e.venue_id = v.id
  WHERE e.id = p_exam_id;
  
  IF NOT FOUND THEN
    RETURN 0;
  END IF;
  
  -- Get venue details
  SELECT * INTO venue_record FROM exam_venues WHERE id = exam_record.venue_id;
  
  -- Clear existing allocations for this exam
  DELETE FROM seat_allocations WHERE exam_id = p_exam_id;
  
  -- Get students registered for this exam
  FOR student_record IN
    SELECT DISTINCT er.student_id, p.user_id_custom, p.full_name
    FROM exam_registrations er
    JOIN profiles p ON er.student_id = p.id
    WHERE er.session_id = exam_record.session_id
    AND er.exams::JSONB ? p_exam_id::TEXT
    ORDER BY p.user_id_custom
  LOOP
    -- Calculate room and seat
    DECLARE
      room_number TEXT;
      seat_number TEXT;
      row_letter TEXT;
    BEGIN
      room_number := 'R' || LPAD(((seat_counter - 1) / 50 + 1)::TEXT, 2, '0');
      row_letter := CHR(65 + ((seat_counter - 1) % 50) / 10); -- A-E for rows
      seat_number := row_letter || LPAD(((seat_counter - 1) % 10 + 1)::TEXT, 2, '0');
      
      -- Insert seat allocation
      INSERT INTO seat_allocations (
        exam_id, student_id, venue_id, room_number, seat_number,
        row_number, column_number, allocated_by
      ) VALUES (
        p_exam_id, student_record.student_id, exam_record.venue_id,
        room_number, seat_number, row_letter, 
        ((seat_counter - 1) % 10 + 1)::TEXT, auth.uid()
      );
      
      allocated_count := allocated_count + 1;
      seat_counter := seat_counter + 1;
    END;
  END LOOP;
  
  RETURN allocated_count;
END;
$$;

-- Create triggers for updated_at columns
CREATE TRIGGER update_exam_venues_updated_at
  BEFORE UPDATE ON public.exam_venues
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_exam_sessions_updated_at
  BEFORE UPDATE ON public.exam_sessions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_exams_updated_at
  BEFORE UPDATE ON public.exams
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();