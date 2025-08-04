-- Add policy to allow anonymous users to read profiles for demo purposes
CREATE POLICY "Allow anonymous users to read profiles for demo" 
ON public.profiles 
FOR SELECT 
TO anon 
USING (true);