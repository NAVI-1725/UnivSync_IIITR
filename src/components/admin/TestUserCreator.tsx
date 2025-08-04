import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { UserPlus, Users, Loader2 } from 'lucide-react';

export const TestUserCreator = () => {
  const [creating, setCreating] = useState(false);

  const testUsers = [
    {
      name: 'Navi',
      email: 'navi@gmail.com',
      password: 'Password@1020',
      role: 'admin',
      branch: null,
      year: null
    },
    {
      name: 'Test Student',
      email: 'student@univsync.com',
      password: 'Student@123',
      role: 'student',
      branch: 'cs',
      year: 2024
    },
    {
      name: 'Test Faculty',
      email: 'faculty@univsync.com',
      password: 'Faculty@123',
      role: 'faculty',
      branch: 'cs',
      year: null
    },
    {
      name: 'Test Sub Admin',
      email: 'subadmin@univsync.com',
      password: 'SubAdmin@123',
      role: 'sub_admin',
      branch: null,
      year: null
    },
    {
      name: 'Test HoD',
      email: 'hod@univsync.com',
      password: 'Hod@123',
      role: 'hod',
      branch: 'cs',
      year: null
    },
    {
      name: 'Test Dean',
      email: 'dean@univsync.com',
      password: 'Dean@123',
      role: 'dean',
      branch: null,
      year: null
    }
  ];

  const createAllTestUsers = async () => {
    setCreating(true);
    
    try {
      let successCount = 0;
      let errorCount = 0;

      for (const user of testUsers) {
        try {
          // Check if user already exists
          const { data: existingUser } = await supabase
            .from('profiles')
            .select('*')
            .eq('email', user.email)
            .single();

          if (existingUser) {
            console.log(`User ${user.email} already exists, skipping...`);
            continue;
          }

          // Generate custom ID
          const generatedId = await supabase.rpc('generate_user_id', {
            p_role: user.role as any,
            p_branch: user.branch as any,
            p_year: user.year
          });

          if (generatedId.error) throw generatedId.error;

          // Create auth user
          const { data: authData, error: authError } = await supabase.auth.admin.createUser({
            email: user.email,
            password: user.password,
            email_confirm: true,
            user_metadata: {
              full_name: user.name,
              role: user.role
            }
          });

          if (authError) throw authError;

          // Create profile
          const { error: profileError } = await supabase
            .from('profiles')
            .insert({
              id: authData.user.id,
              user_id_custom: generatedId.data,
              email: user.email,
              full_name: user.name,
              role: user.role as any,
              branch: user.branch as any,
              year: user.year,
              phone: '9999999999'
            });

          if (profileError) throw profileError;

          // Assign role
          const { error: roleError } = await supabase
            .from('user_role_assignments')
            .insert({
              user_id: authData.user.id,
              role: user.role as any,
              assigned_by: authData.user.id,
              is_active: true
            });

          if (roleError) throw roleError;

          successCount++;
          console.log(`Created user: ${user.email}`);

        } catch (error) {
          console.error(`Error creating user ${user.email}:`, error);
          errorCount++;
        }
      }

      toast({
        title: 'Test Users Creation Complete!',
        description: `Successfully created ${successCount} users. ${errorCount} failed or already existed.`,
      });

    } catch (error) {
      console.error('Error creating test users:', error);
      toast({
        title: 'Error',
        description: 'Failed to create test users',
        variant: 'destructive'
      });
    } finally {
      setCreating(false);
    }
  };

  return (
    <Card className="max-w-2xl mx-auto mb-6">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Users className="h-5 w-5" />
          Test Users Setup
        </CardTitle>
        <CardDescription>
          Create all test users for system demonstration
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">
            This will create the following test users:
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm">
            {testUsers.map((user, index) => (
              <div key={index} className="p-2 border rounded text-xs">
                <div className="font-medium">{user.name} ({user.role})</div>
                <div className="text-muted-foreground">{user.email}</div>
                <div className="text-muted-foreground">{user.password}</div>
              </div>
            ))}
          </div>
        </div>
        
        <Button 
          onClick={createAllTestUsers}
          disabled={creating}
          className="w-full"
        >
          {creating ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Creating Test Users...
            </>
          ) : (
            <>
              <UserPlus className="h-4 w-4 mr-2" />
              Create All Test Users
            </>
          )}
        </Button>
      </CardContent>
    </Card>
  );
};