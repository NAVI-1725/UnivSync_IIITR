import React, { useState, useEffect } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/hooks/use-toast';
import { Calendar, Plus, FileText, Clock, CheckCircle, XCircle } from 'lucide-react';


interface LeaveRequest {
  id: string;
  leave_type: string;
  start_date: string;
  end_date: string;
  reason: string;
  status: string;
  created_at: string;
}

const StudentLeave = () => {
  const { user } = useAuth();
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [leavePolicies, setLeavePolicies] = useState<any[]>([]);

  const [newLeave, setNewLeave] = useState({
    leave_type: '',
    start_date: '',
    end_date: '',
    reason: ''
  });

  useEffect(() => {
    if (user) {
      fetchLeaveRequests();
      fetchLeavePolicies();
    }
  }, [user]);

  const fetchLeaveRequests = async () => {
    try {
      const { data, error } = await supabase
        .from('leave_requests')
        .select('*')
        .eq('user_id', user?.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setLeaveRequests(data || []);
    } catch (error) {
      console.error('Error fetching leave requests:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch leave requests',
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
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
        .select('*')
        .eq('role_type', profile.role)
        .eq('is_active', true);

      if (error) throw error;
      setLeavePolicies(data || []);
    } catch (error) {
      console.error('Error fetching leave policies:', error);
    }
  };

  const submitLeaveRequest = async () => {
    if (!newLeave.leave_type || !newLeave.start_date || !newLeave.end_date || !newLeave.reason) {
      toast({
        title: 'Error',
        description: 'Please fill in all required fields',
        variant: 'destructive'
      });
      return;
    }

    // Validate dates
    const startDate = new Date(newLeave.start_date);
    const endDate = new Date(newLeave.end_date);
    const today = new Date();
    
    if (startDate < today) {
      toast({
        title: 'Error',
        description: 'Start date cannot be in the past',
        variant: 'destructive'
      });
      return;
    }

    if (endDate < startDate) {
      toast({
        title: 'Error',
        description: 'End date cannot be before start date',
        variant: 'destructive'
      });
      return;
    }

    setSubmitting(true);

    try {
      // Validate leave request against policies and balance
      const { data: validation } = await supabase.rpc('validate_leave_request', {
        p_user_id: user?.id,
        p_leave_type: newLeave.leave_type,
        p_start_date: newLeave.start_date,
        p_end_date: newLeave.end_date
      });

      const validationResult = validation as any;
      if (!validationResult?.valid) {
        toast({
          title: 'Error',
          description: validationResult?.message || 'Invalid leave request',
          variant: 'destructive'
        });
        return;
      }

      const policy = leavePolicies.find(p => p.leave_type === newLeave.leave_type);
      
      const { data: insertedRequest, error } = await supabase
        .from('leave_requests')
        .insert({
          user_id: user?.id,
          leave_type: newLeave.leave_type,
          start_date: newLeave.start_date,
          end_date: newLeave.end_date,
          reason: newLeave.reason,
          status: 'pending',
          current_approver_role: (policy?.approver_role || 'faculty') as any,
          document_required: policy?.requires_document || false
        })
        .select()
        .single();

      if (error) throw error;

      // Send notification to faculty/approver
      if (insertedRequest) {
        await supabase.functions.invoke('send-leave-notification', {
          body: {
            type: 'leave_submitted',
            leave_request_id: insertedRequest.id,
            title: 'New Leave Request',
            message: `A new ${newLeave.leave_type} leave request has been submitted.`
          }
        });
      }

      toast({
        title: 'Success',
        description: 'Leave request submitted successfully. You will be notified when reviewed.',
      });

      setIsCreateDialogOpen(false);
      setNewLeave({
        leave_type: '',
        start_date: '',
        end_date: '',
        reason: ''
      });
      
      fetchLeaveRequests();
    } catch (error) {
      console.error('Error submitting leave request:', error);
      toast({
        title: 'Error',
        description: 'Failed to submit leave request',
        variant: 'destructive'
      });
    } finally {
      setSubmitting(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const statusConfig = {
      pending: { variant: 'secondary' as const, icon: Clock, label: 'Pending' },
      fa_approved: { variant: 'default' as const, icon: CheckCircle, label: 'FA Approved' },
      hod_approved: { variant: 'default' as const, icon: CheckCircle, label: 'HOD Approved' },
      dean_approved: { variant: 'default' as const, icon: CheckCircle, label: 'Approved' },
      approved: { variant: 'default' as const, icon: CheckCircle, label: 'Approved' },
      rejected: { variant: 'destructive' as const, icon: XCircle, label: 'Rejected' }
    };

    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.pending;
    const Icon = config.icon;

    return (
      <Badge variant={config.variant} className="flex items-center gap-1">
        <Icon className="h-3 w-3" />
        {config.label}
      </Badge>
    );
  };

  const getLeaveTypeLabel = (type: string) => {
    const types = {
      casual: 'Casual Leave',
      medical: 'Medical Leave',
      academic: 'Academic Leave',
      earned: 'Earned Leave',
      emergency: 'Emergency Leave',
      maternity: 'Maternity Leave',
      paternity: 'Paternity Leave'
    };
    return types[type as keyof typeof types] || type;
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Leave Requests</h1>
            <p className="text-muted-foreground">Apply for leave and track approval status</p>
          </div>
          
          <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                Apply for Leave
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Apply for Leave</DialogTitle>
                <DialogDescription>
                  Submit a new leave request for approval
                </DialogDescription>
              </DialogHeader>
              
              <div className="grid gap-4 py-4">
                <div className="grid gap-2">
                  <Label htmlFor="leave_type">Leave Type</Label>
                  <Select value={newLeave.leave_type} onValueChange={(value) => setNewLeave(prev => ({ ...prev, leave_type: value }))}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select leave type" />
                    </SelectTrigger>
                    <SelectContent>
                      {leavePolicies.map((policy) => (
                        <SelectItem key={policy.leave_type} value={policy.leave_type}>
                          {getLeaveTypeLabel(policy.leave_type)}
                          {policy.requires_document && ' (Doc Required)'}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                
                <div className="grid grid-cols-2 gap-2">
                  <div className="grid gap-2">
                    <Label htmlFor="start_date">Start Date</Label>
                    <Input
                      id="start_date"
                      type="date"
                      value={newLeave.start_date}
                      onChange={(e) => setNewLeave(prev => ({ ...prev, start_date: e.target.value }))}
                    />
                  </div>
                  
                  <div className="grid gap-2">
                    <Label htmlFor="end_date">End Date</Label>
                    <Input
                      id="end_date"
                      type="date"
                      value={newLeave.end_date}
                      onChange={(e) => setNewLeave(prev => ({ ...prev, end_date: e.target.value }))}
                    />
                  </div>
                </div>
                
                <div className="grid gap-2">
                  <Label htmlFor="reason">Reason</Label>
                  <Textarea
                    id="reason"
                    value={newLeave.reason}
                    onChange={(e) => setNewLeave(prev => ({ ...prev, reason: e.target.value }))}
                    placeholder="Provide details about your leave request"
                    rows={3}
                  />
                </div>
              </div>
              
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={submitLeaveRequest} disabled={submitting}>
                  {submitting ? 'Submitting...' : 'Submit Request'}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>


        <Card>
          <CardHeader>
            <CardTitle>My Leave Requests</CardTitle>
            <CardDescription>Track the status of your leave applications</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="text-center py-8">Loading...</div>
            ) : leaveRequests.length === 0 ? (
              <div className="text-center py-8">
                <Calendar className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-semibold mb-2">No Leave Requests</h3>
                <p className="text-muted-foreground">You haven't submitted any leave requests yet</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Leave Type</TableHead>
                    <TableHead>Duration</TableHead>
                    <TableHead>Reason</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Applied Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {leaveRequests.map((request) => (
                    <TableRow key={request.id}>
                      <TableCell>
                        <div className="font-medium">{getLeaveTypeLabel(request.leave_type)}</div>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm">
                          {new Date(request.start_date).toLocaleDateString()} - {new Date(request.end_date).toLocaleDateString()}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm max-w-xs truncate">{request.reason}</div>
                      </TableCell>
                      <TableCell>
                        {getStatusBadge(request.status)}
                      </TableCell>
                      <TableCell>
                        <div className="text-sm text-muted-foreground">
                          {new Date(request.created_at).toLocaleDateString()}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
};

export default StudentLeave;