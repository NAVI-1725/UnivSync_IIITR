
import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2, Users, RefreshCw } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';

interface DemoUser {
  id: string;
  email: string;
  name: string;
  role: string;
  user_id_custom: string;
}

interface GroupedUsers {
  [role: string]: DemoUser[];
}

export const QuickLoginDemo = () => {
  const [selectedUser, setSelectedUser] = useState('');
  const [isLogging, setIsLogging] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [demoUsers, setDemoUsers] = useState<DemoUser[]>([]);
  const [groupedUsers, setGroupedUsers] = useState<GroupedUsers>({});
  const [loading, setLoading] = useState(true);
  const { signIn } = useAuth();

  useEffect(() => {
    fetchDemoUsers();
  }, []);

  const fetchDemoUsers = async () => {
    try {
      const { data: profiles, error } = await supabase
        .from('profiles')
        .select('id, email, full_name, role, user_id_custom')
        .order('role', { ascending: true });

      if (error) throw error;

      const formattedUsers: DemoUser[] = (profiles || []).map(profile => ({
        id: profile.id,
        email: profile.email,
        name: profile.full_name,
        role: profile.role,
        user_id_custom: profile.user_id_custom
      }));

      setDemoUsers(formattedUsers);

      // Group users by role and sort by priority
      const grouped = formattedUsers.reduce((acc, user) => {
        if (!acc[user.role]) {
          acc[user.role] = [];
        }
        acc[user.role].push(user);
        return acc;
      }, {} as GroupedUsers);

      // Sort roles by priority
      const sortedGrouped: GroupedUsers = {};
      Object.keys(grouped)
        .sort((a, b) => getRolePriority(a) - getRolePriority(b))
        .forEach(role => {
          sortedGrouped[role] = grouped[role].sort((a, b) => a.name.localeCompare(b.name));
        });

      setGroupedUsers(sortedGrouped);
    } catch (error) {
      console.error('Failed to fetch demo users:', error);
    } finally {
      setLoading(false);
    }
  };

  const getRoleDisplayName = (role: string) => {
    const roleNames: { [key: string]: string } = {
      'admin': 'Admin',
      'sub_admin': 'Sub Admin', 
      'dean': 'Dean',
      'hod': 'HOD',
      'faculty': 'Faculty',
      'hostel_warden': 'Warden',
      'attender': 'Attender',
      'staff': 'Staff',
      'student': 'Student'
    };
    return roleNames[role] || role;
  };

  const getRolePriority = (role: string): number => {
    const priorities: { [key: string]: number } = {
      'admin': 1,
      'sub_admin': 2,
      'dean': 3,
      'hod': 4,
      'faculty': 5,
      'hostel_warden': 6,
      'attender': 7,
      'staff': 8,
      'student': 9
    };
    return priorities[role] || 999;
  };

  const handleQuickLogin = async (userId?: string) => {
    const targetUserId = userId || selectedUser;
    if (!targetUserId) return;
    
    setIsLogging(true);
    const user = demoUsers.find(u => u.id === targetUserId);
    if (!user) return;
    
    console.log('🚀 Quick login attempt:', user.name, user.email);
    
    try {
      // All demo users use Password@123 as requested
      const password = "Password@123";
      const { error } = await signIn(user.email, password);
      if (error) {
        console.error('❌ Quick login failed:', error);
        toast({
          title: "Login Failed",
          description: "The demo user credentials may be out of sync. Try resetting the demo system first.",
          variant: "destructive",
        });
      } else {
        console.log('✅ Quick login successful');
      }
    } catch (error) {
      console.error('🚨 Quick login error:', error);
    } finally {
      setIsLogging(false);
    }
  };

  const handleResetDemoSystem = async () => {
    setIsResetting(true);
    
    try {
      console.log('🔄 Starting demo system reset...');
      
      // First reset the system
      const { data: resetData, error: resetError } = await supabase.functions.invoke('reset-and-seed-system', {
        body: { action: 'reset' }
      });

      if (resetError) throw resetError;
      console.log('✅ System reset complete');

      // Wait a moment for cleanup to complete
      await new Promise(resolve => setTimeout(resolve, 2000));

      // Then seed with demo users
      const { data: seedData, error: seedError } = await supabase.functions.invoke('reset-and-seed-system', {
        body: { action: 'seed' }
      });

      if (seedError) throw seedError;
      
      console.log('✅ Demo users seeded:', seedData);
      
      toast({
        title: "Demo System Reset Complete!",
        description: `Created ${seedData.usersCreated || 0} demo users. All passwords are set to Password@123`,
      });

      // Refresh the user list
      setTimeout(() => {
        fetchDemoUsers();
      }, 1000);

    } catch (error: any) {
      console.error('❌ Demo system reset failed:', error);
      toast({
        title: "Reset Failed",
        description: error.message || "Failed to reset demo system",
        variant: "destructive",
      });
    } finally {
      setIsResetting(false);
    }
  };

  if (loading) {
    return (
      <Card className="bg-card/80 dark:bg-card/90 backdrop-blur-sm border-border/50">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2 text-card-foreground">
            <Users className="h-5 w-5" />
            Quick Demo Login
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex justify-center py-4">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-card/80 dark:bg-card/90 backdrop-blur-sm border-border/50">
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2 text-card-foreground">
          <Users className="h-4 w-4" />
          Quick Demo Login
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {demoUsers.length > 0 && (
          <div className="space-y-2">
            {Object.entries(groupedUsers).map(([role, users]) => (
              <div key={role} className="space-y-1">
                <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  {getRoleDisplayName(role)}
                </h4>
                <div className="flex flex-wrap gap-1">
                  {users.map((user) => (
                    <Button
                      key={user.id}
                      variant="outline"
                      size="sm"
                      className="h-8 px-3 text-xs bg-background/50 hover:bg-primary/10 border-border/50"
                      onClick={() => {
                        setSelectedUser(user.id);
                        handleQuickLogin(user.id);
                      }}
                      disabled={isLogging || isResetting}
                    >
                      {user.name}
                    </Button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
        
        {demoUsers.length === 0 && (
          <div className="text-center py-3">
            <p className="text-sm text-muted-foreground mb-2">No demo users available</p>
            <p className="text-xs text-muted-foreground mb-3">
              Click below to create demo users
            </p>
          </div>
        )}

        {/* Reset Demo System Button */}
        <div className="border-t pt-3">
          <Button 
            variant="outline" 
            size="sm"
            onClick={handleResetDemoSystem}
            disabled={isResetting || isLogging}
            className="w-full h-8"
          >
            {isResetting ? (
              <>
                <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                Resetting...
              </>
            ) : (
              <>
                <RefreshCw className="mr-1 h-3 w-3" />
                Reset Demo System
              </>
            )}
          </Button>
        </div>
        
        {(isLogging || isResetting) && (
          <div className="flex items-center justify-center py-1">
            <Loader2 className="mr-1 h-3 w-3 animate-spin" />
            <span className="text-xs text-muted-foreground">
              {isResetting ? 'Resetting...' : 'Logging in...'}
            </span>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
