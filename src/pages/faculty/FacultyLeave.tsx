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
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/hooks/use-toast';
import { Calendar, Plus, FileText, Clock, CheckCircle, XCircle, Upload, AlertCircle, Trash2 } from 'lucide-react';
import LeaveBalanceCard from '@/components/leave/LeaveBalanceCard';

interface LeaveRequest {
  id: string;
  leave_type: string;
  start_date: string;
  end_date: string;
  reason: string;
  status: string;
  created_at: string;
  document_required: boolean;
  document_uploaded: boolean;
  leave_category?: string;
}

interface LeavePolicy {
  leave_type: string;
  max_days_per_year: number;
  max_days_per_month?: number;
  is_transferable: boolean;
  requires_document: boolean;
  approver_role: string;
}

const FacultyLeave = () => {
  const { user } = useAuth();
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [leavePolicies, setLeavePolicies] = useState<LeavePolicy[]>([]);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [deletingRequest, setDeletingRequest] = useState<string | null>(null);

  const [newLeave, setNewLeave] = useState({
    leave_type: '',
    start_date: '',
    end_date: '',
    reason: '',
    leave_category: 'general'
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
      // Get faculty profile to determine branch for routing logic
      const { data: facultyProfile } = await supabase
        .from('profiles')
        .select('branch')
        .eq('id', user?.id)
        .single();

      // Validate leave request against policies and balance
      const { data: validation } = await supabase.rpc('validate_leave_request', {
        p_user_id: user?.id,
        p_leave_type: newLeave.leave_type,
        p_start_date: newLeave.start_date,
        p_end_date: newLeave.end_date
      });

      const validationResult = validation as any;
      const policy = leavePolicies.find(p => p.leave_type === newLeave.leave_type);
      
      // Calculate days requested
      const daysRequested = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 3600 * 24)) + 1;
      
      let finalStatus = 'pending';
      let leaveCategory = newLeave.leave_category;
      let currentApproverRole = policy?.approver_role || 'hod';

      // CSE Department Routing Logic: Route CS faculty requests to HOD
      if (facultyProfile?.branch === 'cs') {
        currentApproverRole = 'hod';
      }
      
      // Smart Auto-Approval Logic for Extra Leave
      if (!validationResult?.valid && validationResult?.message?.includes('Insufficient leave balance')) {
        finalStatus = 'auto_approved';
        leaveCategory = 'extra_leave';
        
        toast({
          title: 'Auto-Approved as Extra Leave',
          description: 'Request exceeds balance but auto-approved. HOD will be notified for future adjustments.',
        });
      } else if (!validationResult?.valid) {
        toast({
          title: 'Error',
          description: validationResult?.message || 'Invalid leave request',
          variant: 'destructive'
        });
        return;
      }

      const { data: insertedRequest, error } = await supabase
        .from('leave_requests')
        .insert({
          user_id: user?.id,
          leave_type: newLeave.leave_type,
          start_date: newLeave.start_date,
          end_date: newLeave.end_date,
          reason: newLeave.reason,
          status: finalStatus,
          current_approver_role: currentApproverRole as any,
          document_required: policy?.requires_document || false,
          leave_category: leaveCategory
        })
        .select()
        .single();

      if (error) throw error;

      // Send notification to approver
      if (insertedRequest) {
        await supabase.functions.invoke('send-leave-notification', {
          body: {
            type: 'leave_submitted',
            leave_request_id: insertedRequest.id,
            title: finalStatus === 'auto_approved' ? 'Extra Leave Auto-Approved' : 'New Leave Request',
            message: finalStatus === 'auto_approved' 
              ? `Extra leave request (${daysRequested} days) has been auto-approved and needs HOD review.`
              : `A new ${newLeave.leave_type} leave request has been submitted.`
          }
        });
      }

      toast({
        title: 'Success',
        description: finalStatus === 'auto_approved' 
          ? 'Leave auto-approved as extra leave. HOD notified for future adjustments.'
          : 'Leave request submitted successfully. You will be notified when reviewed.',
      });

      setIsCreateDialogOpen(false);
      setNewLeave({
        leave_type: '',
        start_date: '',
        end_date: '',
        reason: '',
        leave_category: 'general'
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

  const getStatusBadge = (status: string, leaveCategory?: string) => {
    const statusConfig = {
      pending: { variant: 'secondary' as const, icon: Clock, label: 'Pending' },
      auto_approved: { variant: 'default' as const, icon: CheckCircle, label: 'Auto-Approved (Extra)' },
      approved: { variant: 'default' as const, icon: CheckCircle, label: 'Approved' },
      rejected: { variant: 'destructive' as const, icon: XCircle, label: 'Rejected' }
    };

    if (leaveCategory === 'extra_leave') {
      return (
        <Badge variant="outline" className="flex items-center gap-1 border-orange-500 text-orange-700">
          <AlertCircle className="h-3 w-3" />
          Extra Leave - Auto Approved
        </Badge>
      );
    }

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
      on_duty: 'On Duty Leave',
      emergency: 'Emergency Leave',
      maternity: 'Maternity Leave',
      paternity: 'Paternity Leave'
    };
    return types[type as keyof typeof types] || type;
  };

  const deleteLeaveRequest = async (requestId: string) => {
    setDeletingRequest(requestId);
    
    try {
      const { error } = await supabase
        .from('leave_requests')
        .delete()
        .eq('id', requestId)
        .eq('user_id', user?.id) // Security: Ensure user can only delete their own requests
        .eq('status', 'pending'); // Security: Only allow deletion of pending requests

      if (error) throw error;

      toast({
        title: 'Success',
        description: 'Leave request deleted successfully',
      });

      fetchLeaveRequests();
    } catch (error) {
      console.error('Error deleting leave request:', error);
      toast({
        title: 'Error',
        description: 'Failed to delete leave request',
        variant: 'destructive'
      });
    } finally {
      setDeletingRequest(null);
    }
  };

  const canDeleteRequest = (request: LeaveRequest) => {
    return request.status === 'pending';
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold text-foreground">My Leave</h1>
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
                          {policy.max_days_per_month && ` (Max ${policy.max_days_per_month}/month)`}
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

                {newLeave.leave_type && leavePolicies.find(p => p.leave_type === newLeave.leave_type)?.requires_document && (
                  <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
                    <div className="flex items-center gap-2 text-blue-800">
                      <FileText className="h-4 w-4" />
                      <span className="text-sm font-medium">Document Required</span>
                    </div>
                    <p className="text-xs text-blue-600 mt-1">
                      You'll need to upload supporting documents after submitting this request.
                    </p>
                  </div>
                )}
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

        {/* Leave Balance Card */}
        <LeaveBalanceCard />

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
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {leaveRequests.map((request) => (
                    <TableRow key={request.id}>
                      <TableCell>
                        <div className="font-medium">{getLeaveTypeLabel(request.leave_type)}</div>
                        {request.document_required && !request.document_uploaded && (
                          <div className="text-xs text-orange-600 flex items-center gap-1 mt-1">
                            <Upload className="h-3 w-3" />
                            Document required
                          </div>
                        )}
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
                        {getStatusBadge(request.status, request.leave_category)}
                      </TableCell>
                      <TableCell>
                        <div className="text-sm text-muted-foreground">
                          {new Date(request.created_at).toLocaleDateString()}
                        </div>
                      </TableCell>
                      <TableCell>
                        {canDeleteRequest(request) && (
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button 
                                variant="outline" 
                                size="sm"
                                className="text-destructive hover:text-destructive"
                                disabled={deletingRequest === request.id}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Delete Leave Request</AlertDialogTitle>
                                <AlertDialogDescription>
                                  Are you sure you want to delete this leave request? This action cannot be undone.
                                  You can only delete pending requests.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction
                                  onClick={() => deleteLeaveRequest(request.id)}
                                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                >
                                  {deletingRequest === request.id ? 'Deleting...' : 'Delete'}
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        )}
                        {!canDeleteRequest(request) && (
                          <span className="text-xs text-muted-foreground">
                            Cannot delete
                          </span>
                        )}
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

export default FacultyLeave;