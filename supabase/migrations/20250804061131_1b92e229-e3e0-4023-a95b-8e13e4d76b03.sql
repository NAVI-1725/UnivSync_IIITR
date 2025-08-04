-- Create hostel allocation sessions table
CREATE TABLE IF NOT EXISTS public.hostel_allocation_sessions (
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

-- Create hostel allocation notifications table
CREATE TABLE IF NOT EXISTS public.hostel_allocation_notifications (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  session_id UUID REFERENCES public.hostel_allocation_sessions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  notification_type TEXT NOT NULL CHECK (notification_type IN ('registration_open', 'allocation_confirmed', 'waitlisted', 'new_hostel_available')),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  read_at TIMESTAMP WITH TIME ZONE,
  sent_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create allocation session hostels junction table
CREATE TABLE IF NOT EXISTS public.session_hostel_blocks (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  session_id UUID NOT NULL REFERENCES public.hostel_allocation_sessions(id) ON DELETE CASCADE,
  hostel_block_id UUID NOT NULL REFERENCES public.hostel_blocks(id) ON DELETE CASCADE,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(session_id, hostel_block_id)
);

-- Create bulk upload logs table
CREATE TABLE IF NOT EXISTS public.hostel_bulk_upload_logs (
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
ALTER TABLE public.hostel_allocation_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.session_hostel_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hostel_bulk_upload_logs ENABLE ROW LEVEL SECURITY;

-- Update existing room_allocations table to add session_id if missing
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'room_allocations' AND column_name = 'session_id') THEN
    ALTER TABLE public.room_allocations ADD COLUMN session_id UUID REFERENCES public.hostel_allocation_sessions(id) ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'room_allocations' AND column_name = 'allocation_type') THEN
    ALTER TABLE public.room_allocations ADD COLUMN allocation_type TEXT DEFAULT 'self_selected' CHECK (allocation_type IN ('self_selected', 'admin_assigned', 'bulk_upload'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'room_allocations' AND column_name = 'bed_number') THEN
    ALTER TABLE public.room_allocations ADD COLUMN bed_number INTEGER DEFAULT 1;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'room_allocations' AND column_name = 'allocated_by') THEN
    ALTER TABLE public.room_allocations ADD COLUMN allocated_by UUID;
  END IF;
END $$;