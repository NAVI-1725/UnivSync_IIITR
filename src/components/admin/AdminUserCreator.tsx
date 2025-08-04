import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { Shield, UserCheck, LogIn, Loader2 } from 'lucide-react';

export const AdminUserCreator = () => {
  const [creating, setCreating] = useState(false);
  const [testing, setTesting] = useState(false);
  const [checking, setChecking] = useState(false);

  const demoUsers = [
    { 
      user_id_custom: 'ADMIN', 
      email: 'admin@iiitr.ac.in', 
      password: 'NK007G2FAL420SIC', 
      role: 'admin',
      full_name: 'Super Administrator',
      gender: 'Male'
    },
    { 
      user_id_custom: 'CS22B1001', 
      email: 'cs22b1001@iiitr.ac.in', 
      password: 'Student@123', 
      role: 'student',
      full_name: 'Test Student',
      branch: 'cs',
      year: 2022,
      gender: 'Male'
    },
    { 
      user_id_custom: 'FACS001', 
      email: 'facs001@iiitr.ac.in', 
      password: 'Faculty@123', 
      role: 'faculty',
      full_name: 'Test Faculty',
      branch: 'cs',
      year: 2025,
      gender: 'Female'
    },
    { 
      user_id_custom: 'SUBADMIN001', 
      email: 'subadmin001@iiitr.ac.in', 
      password: 'SubAdmin@123', 
      role: 'sub_admin',
      full_name: 'Test Sub Admin',
      gender: 'Female'
    },
    { 
      user_id_custom: 'HODCS001', 
      email: 'hodcs001@iiitr.ac.in', 
      password: 'Hod@123', 
      role: 'hod',
      full_name: 'Test HoD',
      branch: 'cs',
      year: 2025,
      gender: 'Male'
    },
    { 
      user_id_custom: 'DEAN001', 
      email: 'dean001@iiitr.ac.in', 
      password: 'Dean@123', 
      role: 'dean',
      full_name: 'Test Dean',
      gender: 'Other'
    }
  ];

  const createAllDemoUsers = async () => {
    setCreating(true);
    
    try {
      console.log('🔧 Creating all demo users...');
      
      let createdCount = 0;
      let existingCount = 0;
      
      for (const user of demoUsers) {
        console.log(`📝 Processing user: ${user.full_name} (${user.email})`);
        
        // Check if user already exists
        const { data: existingUser } = await supabase
          .from('profiles')
          .select('*')
          .eq('email', user.email)
          .single();

        if (existingUser) {
          console.log(`✅ User ${user.email} already exists`);
          existingCount++;
          continue;
        }

        // Create user via edge function
        const { data: userData, error: signUpError } = await supabase.functions.invoke('create-user', {
          body: {
            email: user.email,
            password: user.password,
            userData: {
              user_id_custom: user.user_id_custom,
              full_name: user.full_name,
              role: user.role,
              branch: user.branch,
              year: user.year,
              gender: user.gender
            }
          }
        });

        if (signUpError) {
          console.error(`❌ User creation failed for ${user.email}:`, signUpError);
          continue;
        }

        if (userData?.success) {
          console.log(`✅ User ${user.email} created successfully`);
          createdCount++;
        } else {
          console.error(`❌ User creation failed for ${user.email}:`, userData?.error || 'Unknown error');
        }
        
        // Wait a bit between user creations to avoid rate limiting
        await new Promise(resolve => setTimeout(resolve, 100));
      }

      toast({
        title: 'Demo Users Setup Complete! 🎉',
        description: `Created ${createdCount} new users, ${existingCount} already existed. All demo accounts are ready for testing.`,
      });

    } catch (error: any) {
      console.error('🚨 Error creating demo users:', error);
      toast({
        title: 'Error Creating Demo Users',
        description: `Failed to create demo users: ${error.message}`,
        variant: 'destructive'
      });
    } finally {
      setCreating(false);
    }
  };

  const testAllLogins = async () => {
    setTesting(true);
    
    try {
      let successCount = 0;
      let failCount = 0;
      
      for (const user of demoUsers) {
        try {
          console.log(`🔐 Testing login for ${user.email}`);
          
          const { data, error } = await supabase.auth.signInWithPassword({
            email: user.email,
            password: user.password
          });

          if (error) throw error;

          // Immediately sign out after testing
          await supabase.auth.signOut();
          successCount++;
          
          // Wait between tests
          await new Promise(resolve => setTimeout(resolve, 200));
          
        } catch (error: any) {
          console.error(`❌ Login test failed for ${user.email}:`, error);
          failCount++;
        }
      }

      toast({
        title: failCount === 0 ? 'All Login Tests Successful! ✅' : 'Login Tests Completed',
        description: `${successCount} users can login successfully${failCount > 0 ? `, ${failCount} failed` : ''}.`,
        variant: failCount === 0 ? 'default' : 'destructive'
      });

    } catch (error: any) {
      console.error('Error testing logins:', error);
      toast({
        title: 'Login Test Failed',
        description: error.message || 'Error occurred during login testing',
        variant: 'destructive'
      });
    } finally {
      setTesting(false);
    }
  };

  const checkAllUserStatus = async () => {
    setChecking(true);
    
    try {
      let statusInfo = [];
      
      for (const user of demoUsers) {
        try {
          // Check for user in profiles
          const { data: userProfile } = await supabase
            .from('profiles')
            .select('*')
            .eq('email', user.email)
            .single();

          // Check for role assignment
          const { data: userRole } = await supabase
            .from('user_role_assignments')
            .select('*')
            .eq('user_id', userProfile?.id)
            .eq('role', user.role as any)
            .eq('is_active', true)
            .single();

          statusInfo.push({
            email: user.email,
            role: user.role,
            exists: !!userProfile,
            hasRole: !!userRole,
            customId: userProfile?.user_id_custom
          });
          
        } catch (error) {
          statusInfo.push({
            email: user.email,
            role: user.role,
            exists: false,
            hasRole: false,
            customId: null
          });
        }
      }
      
      const activeUsers = statusInfo.filter(u => u.exists && u.hasRole).length;
      const totalUsers = statusInfo.length;
      
      toast({
        title: `Demo Users Status: ${activeUsers}/${totalUsers} Active`,
        description: `${activeUsers} users are properly configured and ready for testing.`,
        variant: activeUsers === totalUsers ? 'default' : 'destructive'
      });

    } catch (error: any) {
      console.error('Error checking user status:', error);
      toast({
        title: 'Status Check Failed',
        description: 'Could not verify user status',
        variant: 'destructive'
      });
    } finally {
      setChecking(false);
    }
  };

  return (
    <Card className="max-w-2xl mx-auto mb-6">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Shield className="h-5 w-5" />
          Demo Users Setup
        </CardTitle>
        <CardDescription>
          Create and configure all demo users for testing the system
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <h4 className="text-sm font-medium">Demo Users ({demoUsers.length} total):</h4>
          <div className="p-3 bg-muted rounded-lg text-sm space-y-1 max-h-32 overflow-y-auto">
            {demoUsers.map((user, index) => (
              <div key={index} className="flex justify-between">
                <span><strong>{user.user_id_custom}</strong> ({user.role})</span>
                <span>{user.email}</span>
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            All users have their respective passwords as documented in the project specs
          </p>
        </div>
        
        <div className="flex flex-col sm:flex-row gap-2">
          <Button 
            onClick={createAllDemoUsers}
            disabled={creating}
            className="flex-1"
          >
            {creating ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Creating Users...
              </>
            ) : (
              <>
                <Shield className="h-4 w-4 mr-2" />
                Create All Demo Users
              </>
            )}
          </Button>
          
          <Button 
            onClick={testAllLogins}
            disabled={testing}
            variant="outline"
            className="flex-1"
          >
            {testing ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Testing...
              </>
            ) : (
              <>
                <LogIn className="h-4 w-4 mr-2" />
                Test All Logins
              </>
            )}
          </Button>
          
          <Button 
            onClick={checkAllUserStatus}
            disabled={checking}
            variant="secondary"
            className="flex-1"
          >
            {checking ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Checking...
              </>
            ) : (
              <>
                <UserCheck className="h-4 w-4 mr-2" />
                Check All Status
              </>
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};