import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Calendar, Clock, AlertCircle } from 'lucide-react';

interface LeaveBalance {
  id: string;
  leave_type: string;
  total_allocated: number;
  used_days: number;
  remaining_days: number;
  academic_year: number;
}

interface LeavePolicy {
  leave_type: string;
  max_days_per_year: number;
  max_days_per_month?: number;
  is_transferable: boolean;
  requires_document: boolean;
}

const LeaveBalanceCard = () => {
  const { user } = useAuth();
  const [balances, setBalances] = useState<LeaveBalance[]>([]);
  const [policies, setPolicies] = useState<LeavePolicy[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      fetchLeaveBalances();
      fetchLeavePolicies();
    }
  }, [user]);

  const fetchLeaveBalances = async () => {
    try {
      const { data, error } = await supabase
        .from('leave_balances')
        .select('*')
        .eq('user_id', user?.id)
        .eq('academic_year', new Date().getFullYear());

      if (error) throw error;
      setBalances(data || []);
    } catch (error) {
      console.error('Error fetching leave balances:', error);
    }
  };

  const fetchLeavePolicies = async () => {
    try {
      // Get user role first
      const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user?.id)
        .single();

      if (!profile) return;

      const { data, error } = await supabase
        .from('leave_policies')
        .select('leave_type, max_days_per_year, max_days_per_month, is_transferable, requires_document')
        .eq('role_type', profile.role)
        .eq('is_active', true);

      if (error) throw error;
      setPolicies(data || []);
    } catch (error) {
      console.error('Error fetching leave policies:', error);
    } finally {
      setLoading(false);
    }
  };

  const getLeaveTypeLabel = (type: string) => {
    const labels = {
      casual: 'Casual Leave',
      medical: 'Medical Leave',
      academic: 'Academic Leave',
      earned: 'Earned Leave',
      emergency: 'Emergency Leave',
      maternity: 'Maternity Leave',
      paternity: 'Paternity Leave'
    };
    return labels[type as keyof typeof labels] || type;
  };

  const getProgressColor = (remaining: number, total: number) => {
    const percentage = (remaining / total) * 100;
    if (percentage > 60) return 'bg-green-500';
    if (percentage > 30) return 'bg-yellow-500';
    return 'bg-red-500';
  };

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5" />
            Leave Balance
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-4">Loading leave balances...</div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Calendar className="h-5 w-5" />
          Leave Balance
        </CardTitle>
        <CardDescription>
          Your available leave days for {new Date().getFullYear()}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {balances.length === 0 ? (
          <div className="text-center py-6">
            <AlertCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground">No leave balances found</p>
            <p className="text-sm text-muted-foreground mt-1">
              Contact admin to initialize your leave balances
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {balances.map((balance) => {
              const policy = policies.find(p => p.leave_type === balance.leave_type);
              const usagePercentage = ((balance.total_allocated - balance.remaining_days) / balance.total_allocated) * 100;
              
              return (
                <div key={balance.id} className="space-y-2">
                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">
                        {getLeaveTypeLabel(balance.leave_type)}
                      </span>
                      {policy?.requires_document && (
                        <Badge variant="outline" className="text-xs">
                          Doc Required
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Clock className="h-4 w-4" />
                      {balance.remaining_days} / {balance.total_allocated} days
                    </div>
                  </div>
                  
                  <Progress 
                    value={usagePercentage} 
                    className="h-2"
                  />
                  
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>Used: {balance.used_days} days</span>
                    <span>
                      {policy?.max_days_per_month && 
                        `Max per month: ${policy.max_days_per_month}`
                      }
                    </span>
                  </div>
                </div>
              );
            })}
            
            <div className="pt-2 mt-4 border-t">
              <div className="text-xs text-muted-foreground">
                <p>• Academic year: {new Date().getFullYear()}</p>
                <p>• Balances reset annually</p>
                {policies.some(p => p.is_transferable) && (
                  <p>• Some leave types are transferable</p>
                )}
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default LeaveBalanceCard;