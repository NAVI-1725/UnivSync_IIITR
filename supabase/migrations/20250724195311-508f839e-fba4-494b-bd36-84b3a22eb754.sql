-- Create Super Admin user via proper Auth signUp flow
-- Note: This needs to be done via the client-side signUp, not via SQL

-- First, let's ensure we have the proper structure for admin creation
-- Check if we need to configure auto-confirm for signups
UPDATE auth.config 
SET value = 'true' 
WHERE parameter = 'enable_signup';

-- Also ensure email confirmation is disabled for testing
UPDATE auth.config 
SET value = 'false' 
WHERE parameter = 'enable_confirmations';