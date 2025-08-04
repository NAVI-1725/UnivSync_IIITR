import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.4";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface CourseAssignmentRequest {
  facultyId: string;
  courseCode?: string;
  courseName?: string;
  semesters?: number[];
  branches?: string[];
  sessionName?: string;
  courseCount?: number;
  messageType: 'course_created' | 'course_proposals_created' | 'course_registration_submitted';
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const {
      facultyId,
      courseCode,
      courseName,
      semesters,
      branches,
      sessionName,
      courseCount,
      messageType
    }: CourseAssignmentRequest = await req.json();

    console.log('Sending course assignment notification to faculty:', facultyId);

    let title = '';
    let message = '';
    let emailSubject = '';
    let emailContent = '';

    switch (messageType) {
      case 'course_created':
        title = 'New Course Assignment';
        message = `You have been assigned to teach ${courseCode} - ${courseName}`;
        emailSubject = 'Course Assignment Notification';
        emailContent = `Dear Faculty,\n\nYou have been assigned to teach the following course:\n\nCourse: ${courseCode} - ${courseName}\nSemesters: ${semesters?.join(', ')}\nBranches: ${branches?.join(', ')}\n\nPlease log in to your dashboard for more details.\n\nBest regards,\nAcademic Office`;
        break;
        
      case 'course_proposals_created':
        title = 'Course Proposals for Review';
        message = `${courseCount} course proposals for "${sessionName}" are awaiting your approval`;
        emailSubject = 'Course Proposals Ready for Review';
        emailContent = `Dear Faculty Advisor,\n\n${courseCount} course proposals for the session "${sessionName}" have been submitted and are awaiting your approval.\n\nPlease log in to your dashboard to review and approve these proposals.\n\nBest regards,\nAcademic Office`;
        break;
        
      case 'course_registration_submitted':
        title = 'New Course Registration';
        message = 'A student has submitted course registration for your review';
        emailSubject = 'Course Registration Submitted';
        emailContent = `Dear Faculty Advisor,\n\nA student has submitted course registration that requires your approval.\n\nPlease log in to your dashboard to review the registration.\n\nBest regards,\nAcademic Office`;
        break;
        
      default:
        throw new Error('Invalid message type');
    }

    // Create notification
    const { error: notificationError } = await supabase
      .from('notifications')
      .insert({
        user_id: facultyId,
        title,
        message,
        type: 'info',
        action_url: messageType === 'course_proposals_created' ? '/faculty/course-proposals' : '/faculty/course-approvals'
      });

    if (notificationError) {
      console.error('Error creating notification:', notificationError);
      throw notificationError;
    }

    // Send email notification
    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select('email, full_name')
        .eq('id', facultyId)
        .single();

      if (profile?.email) {
        console.log('Sending email to faculty:', profile.email);
        
        const { error: emailError } = await supabase.functions.invoke('send-email-notification', {
          body: {
            to: profile.email,
            subject: emailSubject,
            content: emailContent,
            userName: profile.full_name
          }
        });

        if (emailError) {
          console.error('Error sending email:', emailError);
        } else {
          console.log('Email sent successfully to faculty');
        }
      }
    } catch (emailError) {
      console.error('Error in email sending process:', emailError);
      // Don't fail the entire function if email fails
    }

    return new Response(
      JSON.stringify({ success: true, message: 'Course assignment notification sent successfully' }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      }
    );

  } catch (error) {
    console.error('Error in send-course-assignment-notification function:', error);
    
    return new Response(
      JSON.stringify({ 
        error: error.message || 'Internal server error',
        success: false 
      }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      }
    );
  }
};

serve(handler);