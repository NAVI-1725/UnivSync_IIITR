import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface LeaveNotificationRequest {
  type: 'leave_submitted' | 'leave_approved' | 'leave_rejected' | 'auto_attendance_marked';
  leave_request_id: string;
  user_id?: string;
  approver_id?: string;
  title: string;
  message: string;
  metadata?: any;
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const body: LeaveNotificationRequest = await req.json();
    console.log('Processing leave notification:', body);

    // Get leave request details
    const { data: leaveRequest, error: leaveError } = await supabaseClient
      .from('leave_requests')
      .select(`
        *,
        profiles:user_id (
          full_name,
          email,
          user_id_custom,
          role
        )
      `)
      .eq('id', body.leave_request_id)
      .single();

    if (leaveError || !leaveRequest) {
      console.error('Error fetching leave request:', leaveError);
      throw new Error('Leave request not found');
    }

    const notifications = [];

    switch (body.type) {
      case 'leave_submitted':
        // Notify faculty advisor/approver
        const { data: facultyAdvisors } = await supabaseClient
          .from('profiles')
          .select('id, full_name, email')
          .eq('role', leaveRequest.current_approver_role)
          .eq('is_active', true);

        if (facultyAdvisors) {
          for (const faculty of facultyAdvisors) {
            notifications.push({
              user_id: faculty.id,
              type: 'leave_request',
              title: 'New Leave Request',
              message: `${leaveRequest.profiles.full_name} has submitted a ${leaveRequest.leave_type} leave request.`,
              metadata: {
                leave_request_id: body.leave_request_id,
                student_name: leaveRequest.profiles.full_name,
                leave_type: leaveRequest.leave_type,
                start_date: leaveRequest.start_date,
                end_date: leaveRequest.end_date
              }
            });
          }
        }
        break;

      case 'leave_approved':
        // Notify student
        notifications.push({
          user_id: leaveRequest.user_id,
          type: 'leave_approved',
          title: body.title,
          message: body.message,
          metadata: body.metadata
        });

        // Notify relevant faculty for attendance sync
        if (leaveRequest.leave_type === 'medical' || leaveRequest.leave_type === 'academic') {
          const { data: courseFaculty } = await supabaseClient
            .from('course_faculty_assignments')
            .select(`
              faculty_id,
              profiles:faculty_id (full_name, email)
            `)
            .eq('is_active', true);

          if (courseFaculty) {
            for (const faculty of courseFaculty) {
              notifications.push({
                user_id: faculty.faculty_id,
                type: 'student_on_leave',
                title: 'Student Leave Notification',
                message: `${leaveRequest.profiles.full_name} is on ${leaveRequest.leave_type} leave from ${leaveRequest.start_date} to ${leaveRequest.end_date}. Auto-attendance will be marked.`,
                metadata: {
                  student_id: leaveRequest.user_id,
                  student_name: leaveRequest.profiles.full_name,
                  leave_type: leaveRequest.leave_type,
                  start_date: leaveRequest.start_date,
                  end_date: leaveRequest.end_date
                }
              });
            }
          }
        }

        // Notify hostel staff
        const { data: hostelStaff } = await supabaseClient
          .from('hostel_staff_assignments')
          .select(`
            staff_id,
            profiles:staff_id (full_name, email)
          `)
          .eq('is_active', true);

        if (hostelStaff) {
          for (const staff of hostelStaff) {
            notifications.push({
              user_id: staff.staff_id,
              type: 'student_leave_hostel',
              title: 'Student Leave - Hostel Notification',
              message: `${leaveRequest.profiles.full_name} will be on leave from ${leaveRequest.start_date} to ${leaveRequest.end_date}.`,
              metadata: {
                student_id: leaveRequest.user_id,
                student_name: leaveRequest.profiles.full_name,
                leave_type: leaveRequest.leave_type,
                start_date: leaveRequest.start_date,
                end_date: leaveRequest.end_date
              }
            });
          }
        }
        break;

      case 'leave_rejected':
        // Notify student
        notifications.push({
          user_id: leaveRequest.user_id,
          type: 'leave_rejected',
          title: body.title,
          message: body.message,
          metadata: body.metadata
        });
        break;

      case 'auto_attendance_marked':
        // Notify student and faculty about auto-attendance
        notifications.push({
          user_id: leaveRequest.user_id,
          type: 'auto_attendance',
          title: 'Auto-Attendance Marked',
          message: `Attendance has been automatically marked for your classes during your leave period.`,
          metadata: body.metadata
        });
        break;
    }

    // Insert all notifications
    if (notifications.length > 0) {
      const { error: notificationError } = await supabaseClient
        .from('notifications')
        .insert(notifications);

      if (notificationError) {
        console.error('Error inserting notifications:', notificationError);
        throw notificationError;
      }

      console.log(`Inserted ${notifications.length} notifications`);
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        notifications_sent: notifications.length 
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );

  } catch (error: any) {
    console.error('Error in send-leave-notification function:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500,
      }
    );
  }
};

serve(handler);