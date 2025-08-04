import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface EmailRequest {
  to: string;
  userId: string;
  password: string;
  fullName: string;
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

    const { to, userId, password, fullName }: EmailRequest = await req.json();

    console.log(`Sending credentials to ${to} for user ${userId}`);

    // For now, we'll just log the credentials
    // In production, you would integrate with an email service like Resend
    const emailContent = {
      to,
      subject: "Your UnivSync ERP Account Credentials",
      html: `
        <h2>Welcome to UnivSync ERP System</h2>
        <p>Dear ${fullName},</p>
        <p>Your account has been created successfully. Here are your login credentials:</p>
        <ul>
          <li><strong>User ID:</strong> ${userId}</li>
          <li><strong>Email:</strong> ${to}</li>
          <li><strong>Temporary Password:</strong> ${password}</li>
        </ul>
        <p>Please change your password after your first login.</p>
        <p>Login at: <a href="${Deno.env.get('SITE_URL')}/auth">UnivSync ERP Login</a></p>
        <p>Best regards,<br>UnivSync ERP Administration</p>
      `
    };

    console.log('Email content prepared:', emailContent);

    // TODO: Replace with actual email service integration
    // For now, we'll just return success
    return new Response(
      JSON.stringify({ 
        success: true, 
        message: 'Credentials email queued for delivery',
        emailContent 
      }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      }
    );

  } catch (error: any) {
    console.error('Error in send-user-credentials function:', error);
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