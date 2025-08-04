import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface RoomNotificationRequest {
  studentId: string;
  action: 'approve' | 'reject';
  rejectionReason?: string;
}

const handler = async (req: Request): Promise<Response> => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const { studentId, action, rejectionReason }: RoomNotificationRequest = await req.json();

    console.log(`Sending room ${action} notification to student ${studentId}`);

    // Get student details
    const { data: student, error: studentError } = await supabaseAdmin
      .from('profiles')
      .select('full_name, email')
      .eq('id', studentId)
      .single();

    if (studentError) throw studentError;

    // Prepare email content based on action
    const emailContent = {
      to: student.email,
      subject: action === 'approve' ? "Room Request Approved" : "Room Request Update",
      html: action === 'approve' 
        ? `
          <h2>Room Request Approved</h2>
          <p>Dear ${student.full_name},</p>
          <p>Great news! Your room request has been approved by the hostel warden.</p>
          <p>You will receive further details about your room allocation shortly.</p>
          <p>Best regards,<br>Hostel Management Team</p>
        `
        : `
          <h2>Room Request Update</h2>
          <p>Dear ${student.full_name},</p>
          <p>Your room request has been reviewed. Unfortunately, we were unable to approve it at this time.</p>
          ${rejectionReason ? `<p><strong>Reason:</strong> ${rejectionReason}</p>` : ''}
          <p>You may submit a new request with different preferences.</p>
          <p>Best regards,<br>Hostel Management Team</p>
        `
    };

    console.log('Room notification email prepared:', emailContent);

    // TODO: Replace with actual email service integration
    // For now, we'll just return success
    return new Response(
      JSON.stringify({ 
        success: true, 
        message: `Room ${action} notification queued for delivery`,
        emailContent 
      }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      }
    );

  } catch (error: any) {
    console.error('Error in send-room-notification function:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      }
    );
  }
};

serve(handler);