import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface MaintenanceNotificationRequest {
  issueId: string;
  status: string;
  notes?: string;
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

    const { issueId, status, notes }: MaintenanceNotificationRequest = await req.json();

    console.log(`Sending maintenance ${status} notification for issue ${issueId}`);

    // Get issue and student details
    const { data: issue, error: issueError } = await supabaseAdmin
      .from('maintenance_issues')
      .select(`
        *,
        hostel_rooms!inner(
          room_number,
          hostel_blocks!inner(name)
        ),
        reported_by_profile:profiles!reported_by(full_name, email)
      `)
      .eq('id', issueId)
      .single();

    if (issueError) throw issueError;

    // Determine recipient based on status
    let recipientEmail = issue.reported_by_profile.email;
    let recipientName = issue.reported_by_profile.full_name;

    // For escalations, find the appropriate warden
    if (status === 'escalated_warden' || status === 'escalated_head') {
      const { data: wardenAssignment } = await supabaseAdmin
        .from('hostel_staff_assignments')
        .select(`
          profiles!inner(email, full_name)
        `)
        .eq('hostel_block_id', issue.hostel_rooms.hostel_block_id)
        .eq('is_head_warden', status === 'escalated_head')
        .single();

      if (wardenAssignment) {
        recipientEmail = wardenAssignment.profiles.email;
        recipientName = wardenAssignment.profiles.full_name;
      }
    }

    // Prepare email content based on status
    let emailContent;

    switch (status) {
      case 'resolved':
        emailContent = {
          to: recipientEmail,
          subject: "🔧 Maintenance Issue Resolved",
          html: `
            <h2 style="color: #22c55e;">✅ Maintenance Issue Resolved</h2>
            <p>Dear ${recipientName},</p>
            <p>Your maintenance issue has been resolved by our maintenance team.</p>
            <div style="background-color: #f0fdf4; border-left: 4px solid #22c55e; padding: 15px; margin: 10px 0; border-radius: 5px;">
              <p><strong>Issue:</strong> ${issue.title}</p>
              <p><strong>Room:</strong> ${issue.hostel_rooms.hostel_blocks.name} - Room ${issue.hostel_rooms.room_number}</p>
              <p><strong>Resolution:</strong> ${notes || 'Issue has been fixed'}</p>
              <p><strong>Resolved At:</strong> ${new Date().toLocaleString()}</p>
            </div>
            <p>Please confirm that the issue has been resolved to your satisfaction by logging into your student portal.</p>
            <p>If you have any concerns, please don't hesitate to contact us.</p>
            <p>Best regards,<br>UnivSync Maintenance Team</p>
          `
        };
        break;

      case 'escalated_warden':
        emailContent = {
          to: recipientEmail,
          subject: "⚠️ Maintenance Issue Escalated - Requires Attention",
          html: `
            <h2 style="color: #f59e0b;">⚠️ Maintenance Issue Escalated</h2>
            <p>Dear ${recipientName},</p>
            <p>A maintenance issue has been escalated for your immediate attention.</p>
            <div style="background-color: #fef3c7; border-left: 4px solid #f59e0b; padding: 15px; margin: 10px 0; border-radius: 5px;">
              <p><strong>Issue:</strong> ${issue.title}</p>
              <p><strong>Room:</strong> ${issue.hostel_rooms.hostel_blocks.name} - Room ${issue.hostel_rooms.room_number}</p>
              <p><strong>Reported:</strong> ${new Date(issue.created_at).toLocaleDateString()}</p>
              <p><strong>Escalation Reason:</strong> Student hasn't confirmed resolution after 3 days</p>
              ${notes ? `<p><strong>Notes:</strong> ${notes}</p>` : ''}
            </div>
            <p>Please review this issue and take appropriate action through the hostel management portal.</p>
            <p>Best regards,<br>UnivSync Hostel Management System</p>
          `
        };
        break;

      case 'escalated_head':
        emailContent = {
          to: recipientEmail,
          subject: "🚨 URGENT: Maintenance Issue Escalated to Head Warden",
          html: `
            <h2 style="color: #dc2626;">🚨 URGENT: Maintenance Issue Escalated</h2>
            <p>Dear Head Warden ${recipientName},</p>
            <p>A critical maintenance issue has been escalated for urgent attention.</p>
            <div style="background-color: #fef2f2; border-left: 4px solid #dc2626; padding: 15px; margin: 10px 0; border-radius: 5px;">
              <p><strong>Issue:</strong> ${issue.title}</p>
              <p><strong>Room:</strong> ${issue.hostel_rooms.hostel_blocks.name} - Room ${issue.hostel_rooms.room_number}</p>
              <p><strong>Reported:</strong> ${new Date(issue.created_at).toLocaleDateString()}</p>
              <p><strong>Escalation Reason:</strong> Issue pending for more than 7 days without resolution</p>
              <p><strong>Escalation Notes:</strong> ${notes || 'No additional notes provided'}</p>
            </div>
            <p><strong>This requires immediate action to ensure student welfare and hostel maintenance standards.</strong></p>
            <p>Please log into the admin portal to review and assign appropriate resources.</p>
            <p>Best regards,<br>UnivSync Hostel Management System</p>
          `
        };
        break;

      default:
        emailContent = {
          to: recipientEmail,
          subject: "Maintenance Issue Update",
          html: `
            <h2>Maintenance Issue Update</h2>
            <p>Dear ${recipientName},</p>
            <p>This is an update regarding your maintenance request:</p>
            <div style="background-color: #f5f5f5; padding: 15px; margin: 10px 0; border-radius: 5px;">
              <p><strong>Issue:</strong> ${issue.title}</p>
              <p><strong>Room:</strong> ${issue.hostel_rooms.hostel_blocks.name} - Room ${issue.hostel_rooms.room_number}</p>
              <p><strong>Status:</strong> ${status.replace('_', ' ').toUpperCase()}</p>
              ${notes ? `<p><strong>Notes:</strong> ${notes}</p>` : ''}
            </div>
            <p>We will keep you updated on the progress.</p>
            <p>Best regards,<br>UnivSync Maintenance Team</p>
          `
        };
    }

    console.log('Maintenance notification email prepared:', emailContent);

    // TODO: Replace with actual email service integration
    // For now, we'll just return success
    return new Response(
      JSON.stringify({ 
        success: true, 
        message: `Maintenance ${status} notification queued for delivery`,
        emailContent 
      }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      }
    );

  } catch (error: any) {
    console.error('Error in send-maintenance-notification function:', error);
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