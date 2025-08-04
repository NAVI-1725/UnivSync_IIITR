import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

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

    console.log('Starting maintenance escalation check...');

    const now = new Date();
    const threeDaysAgo = new Date(now.getTime() - (3 * 24 * 60 * 60 * 1000));
    const sevenDaysAgo = new Date(now.getTime() - (7 * 24 * 60 * 60 * 1000));

    // Check for issues resolved but not confirmed by student after 3 days
    const { data: resolvedIssues, error: resolvedError } = await supabaseAdmin
      .from('maintenance_issues')
      .select('*')
      .eq('status', 'resolved')
      .is('student_confirmed_at', null)
      .lt('resolved_at', threeDaysAgo.toISOString());

    if (resolvedError) {
      console.error('Error fetching resolved issues:', resolvedError);
    } else {
      console.log(`Found ${resolvedIssues?.length || 0} resolved issues to escalate to warden`);
      
      // Escalate to warden
      for (const issue of resolvedIssues || []) {
        try {
          await supabaseAdmin
            .from('maintenance_issues')
            .update({
              status: 'escalated_warden',
              escalated_at: now.toISOString(),
              escalation_notes: 'Auto-escalated: Student has not confirmed resolution after 3 days'
            })
            .eq('id', issue.id);

          // Send notification to warden
          await supabaseAdmin.functions.invoke('send-maintenance-notification', {
            body: {
              issueId: issue.id,
              status: 'escalated_warden',
              notes: 'Auto-escalated: Student has not confirmed resolution after 3 days'
            }
          });

          console.log(`Escalated issue ${issue.id} to warden`);
        } catch (error) {
          console.error(`Failed to escalate issue ${issue.id} to warden:`, error);
        }
      }
    }

    // Check for issues escalated to warden but still unresolved after 7 days total
    const { data: wardenIssues, error: wardenError } = await supabaseAdmin
      .from('maintenance_issues')
      .select('*')
      .eq('status', 'escalated_warden')
      .lt('created_at', sevenDaysAgo.toISOString());

    if (wardenError) {
      console.error('Error fetching warden escalated issues:', wardenError);
    } else {
      console.log(`Found ${wardenIssues?.length || 0} warden issues to escalate to head warden`);
      
      // Escalate to head warden
      for (const issue of wardenIssues || []) {
        try {
          await supabaseAdmin
            .from('maintenance_issues')
            .update({
              status: 'escalated_head',
              escalated_at: now.toISOString(),
              escalation_notes: 'Auto-escalated: Issue unresolved for more than 7 days'
            })
            .eq('id', issue.id);

          // Send notification to head warden
          await supabaseAdmin.functions.invoke('send-maintenance-notification', {
            body: {
              issueId: issue.id,
              status: 'escalated_head',
              notes: 'Auto-escalated: Issue unresolved for more than 7 days'
            }
          });

          console.log(`Escalated issue ${issue.id} to head warden`);
        } catch (error) {
          console.error(`Failed to escalate issue ${issue.id} to head warden:`, error);
        }
      }
    }

    // Check for high priority issues that need immediate escalation
    const oneDayAgo = new Date(now.getTime() - (24 * 60 * 60 * 1000));
    const { data: urgentIssues, error: urgentError } = await supabaseAdmin
      .from('maintenance_issues')
      .select('*')
      .eq('priority', 'urgent')
      .in('status', ['reported', 'assigned', 'in_progress'])
      .lt('created_at', oneDayAgo.toISOString());

    if (urgentError) {
      console.error('Error fetching urgent issues:', urgentError);
    } else {
      console.log(`Found ${urgentIssues?.length || 0} urgent issues to escalate immediately`);
      
      // Escalate urgent issues immediately to head warden
      for (const issue of urgentIssues || []) {
        try {
          await supabaseAdmin
            .from('maintenance_issues')
            .update({
              status: 'escalated_head',
              escalated_at: now.toISOString(),
              escalation_notes: 'Auto-escalated: Urgent priority issue unresolved for more than 24 hours'
            })
            .eq('id', issue.id);

          // Send notification to head warden
          await supabaseAdmin.functions.invoke('send-maintenance-notification', {
            body: {
              issueId: issue.id,
              status: 'escalated_head',
              notes: 'Auto-escalated: Urgent priority issue unresolved for more than 24 hours'
            }
          });

          console.log(`Escalated urgent issue ${issue.id} to head warden`);
        } catch (error) {
          console.error(`Failed to escalate urgent issue ${issue.id}:`, error);
        }
      }
    }

    const totalEscalated = (resolvedIssues?.length || 0) + (wardenIssues?.length || 0) + (urgentIssues?.length || 0);

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: `Maintenance escalation check completed`,
        escalated_count: totalEscalated,
        details: {
          resolved_to_warden: resolvedIssues?.length || 0,
          warden_to_head: wardenIssues?.length || 0,
          urgent_to_head: urgentIssues?.length || 0
        }
      }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      }
    );

  } catch (error: any) {
    console.error('Error in maintenance-escalation-check function:', error);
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