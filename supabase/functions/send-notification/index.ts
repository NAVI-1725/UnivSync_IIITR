import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.4";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface NotificationRequest {
  userId: string;
  title: string;
  message: string;
  type?: 'info' | 'success' | 'warning' | 'error';
  actionUrl?: string;
  sendEmail?: boolean;
  emailSubject?: string;
  emailContent?: string;
  metadata?: any;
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
      userId,
      title,
      message,
      type = 'info',
      actionUrl,
      sendEmail = false,
      emailSubject,
      emailContent,
      metadata
    }: NotificationRequest = await req.json();

    console.log('Creating notification for user:', userId);

    // Create notification in database
    const { error: notificationError } = await supabase
      .from('notifications')
      .insert({
        user_id: userId,
        title,
        message,
        type,
        action_url: actionUrl,
        metadata
      });

    if (notificationError) {
      console.error('Error creating notification:', notificationError);
      throw notificationError;
    }

    console.log('Notification created successfully');

    // Send email if requested
    if (sendEmail && emailSubject && emailContent) {
      try {
        // Get user email
        const { data: profile } = await supabase
          .from('profiles')
          .select('email, full_name')
          .eq('id', userId)
          .single();

        if (profile?.email) {
          console.log('Sending email to:', profile.email);
          
          // Call email edge function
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
            console.log('Email sent successfully');
          }
        }
      } catch (emailError) {
        console.error('Error in email sending process:', emailError);
        // Don't fail the entire function if email fails
      }
    }

    return new Response(
      JSON.stringify({ success: true, message: 'Notification sent successfully' }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      }
    );

  } catch (error) {
    console.error('Error in send-notification function:', error);
    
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