import React, { useState, useEffect } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/hooks/use-toast';
import { Calendar, CheckCircle, XCircle, Clock, Users, FileText, AlertCircle, Eye } from 'lucide-react';

interface LeaveRequest {
  id: string;
  leave_type: string;
  start_date: string;
  end_date: string;
  reason: string;
  status: string;
  created_at: string;
  leave_category?: string;
  user_id: string;
  profiles: {
    full_name: string;
    user_id_custom: string;
    role: string;
  };
}

interface LeaveStats {
  pending: number;
  approved_today: number;
  rejected_month: number;
  extra_leave_requests: number;
}

const LeaveApproval = () => {
  const { user } = useAuth();
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedRequest, setSelectedRequest] = useState<LeaveRequest | null>(null);
  const [comments, setComments] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [stats, setStats] = useState<LeaveStats>({ 
    pending: 0, 
    approved_today: 0, 
    rejected_month: 0, 
    extra_leave_requests: 0 
  });

  useEffect(() => {
    if (user) {
      fetchLeaveRequests();
      fetchStats();
    }
  }, [user]);

  const fetchStats = async () => {
    try {
      // Get user profile to determine what they can approve
      const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user?.id)
        .single();

      if (!profile) return;

      // Determine which roles this user can approve for
      let whereClause: any = {};
      if (profile.role === 'hod') {
        whereClause = { 'profiles.role': 'in.(faculty,staff)' };
      } else if (profile.role === 'dean') {
        whereClause = { 'profiles.role': 'eq.hod' };
      } else if (profile.role === 'sub_admin') {
        whereClause = { 'profiles.role': 'eq.staff' };
      } else {
        return; // No approval permissions
      }

      // Fetch pending requests
      const pendingQuery = supabase
        .from('leave_requests')
        .select(`
          id,
          profiles:user_id!inner (role)
        `)
        .eq('status', 'pending');
      
      if (profile.role === 'hod') {
        pendingQuery.or('profiles.role.eq.faculty,profiles.role.eq.staff');
      } else if (profile.role === 'dean') {
        pendingQuery.eq('profiles.role', 'hod');
      } else if (profile.role === 'sub_admin') {
        pendingQuery.eq('profiles.role', 'staff');
      }
      
      const { data: pending } = await pendingQuery;

      // Fetch approved today
      const today = new Date().toISOString().split('T')[0];
      const approvedQuery = supabase
        .from('leave_requests')
        .select(`
          id,
          profiles:user_id!inner (role)
        `)
        .eq('status', 'approved')
        .gte('created_at', `${today}T00:00:00Z`)
        .lt('created_at', `${today}T23:59:59Z`);
        
      if (profile.role === 'hod') {
        approvedQuery.or('profiles.role.eq.faculty,profiles.role.eq.staff');
      } else if (profile.role === 'dean') {
        approvedQuery.eq('profiles.role', 'hod');
      } else if (profile.role === 'sub_admin') {
        approvedQuery.eq('profiles.role', 'staff');
      }
      
      const { data: approvedToday } = await approvedQuery;

      // Fetch extra leave requests
      const extraQuery = supabase
        .from('leave_requests')
        .select(`
          id,
          profiles:user_id!inner (role)
        `)
        .eq('leave_category', 'extra_leave')
        .in('status', ['auto_approved', 'pending']);
        
      if (profile.role === 'hod') {
        extraQuery.or('profiles.role.eq.faculty,profiles.role.eq.staff');
      } else if (profile.role === 'dean') {
        extraQuery.eq('profiles.role', 'hod');
      } else if (profile.role === 'sub_admin') {
        extraQuery.eq('profiles.role', 'staff');
      }
      
      const { data: extraLeave } = await extraQuery;

      setStats({
        pending: pending?.length || 0,
        approved_today: approvedToday?.length || 0,
        rejected_month: 0, // Calculate if needed
        extra_leave_requests: extraLeave?.length || 0
      });
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  };

  const fetchLeaveRequests = async () => {
    try {
      // Get user profile to determine what they can approve
      const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user?.id)
        .single();

      if (!profile) return;

      // Build query based on user role
      let query = supabase
        .from('leave_requests')
        .select(`
          *,
          profiles:user_id!inner (
            full_name,
            user_id_custom,
            role
          )
        `)
        .order('created_at', { ascending: false });

      // Apply role-based filtering
      if (profile.role === 'hod') {
        query = query.or('profiles.role.eq.faculty,profiles.role.eq.staff');
      } else if (profile.role === 'dean') {
        query = query.eq('profiles.role', 'hod');
      } else if (profile.role === 'sub_admin') {
        query = query.eq('profiles.role', 'staff');
      } else {
        setLeaveRequests([]);
        setLoading(false);
        return;
      }

      const { data, error } = await query;

      if (error) throw error;
      
      // Cast the data to our expected type (supabase typing can be complex)
      setLeaveRequests((data || []) as any);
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

  const handleApproval = async (requestId: string, action: 'approve' | 'reject') => {
    if (!selectedRequest) return;

    setSubmitting(true);
    try {
      const newStatus = action === 'approve' ? 'approved' : 'rejected';
      
      const { error } = await supabase
        .from('leave_requests')
        .update({ 
          status: newStatus,
          // You might want to add approved_by, approved_at fields
        })
        .eq('id', requestId);

      if (error) throw error;

      // Add to history
      await supabase
        .from('leave_request_history')
        .insert({
          leave_request_id: requestId,
          status: newStatus,
          approved_by: user?.id,
          comments: comments || null
        });

      // Update leave balance if approved
      if (action === 'approve') {
        await supabase.rpc('update_leave_balance', {
          p_leave_request_id: requestId
        });
      }

      // Send notification
      await supabase.functions.invoke('send-leave-notification', {
        body: {
          type: action === 'approve' ? 'leave_approved' : 'leave_rejected',
          leave_request_id: requestId,
          title: `Leave ${action === 'approve' ? 'Approved' : 'Rejected'}`,
          message: action === 'approve' 
            ? 'Your leave request has been approved.'
            : `Your leave request has been rejected. ${comments ? `Reason: ${comments}` : ''}`,
          metadata: { comments }
        }
      });

      toast({
        title: 'Success',
        description: `Leave request ${action === 'approve' ? 'approved' : 'rejected'} successfully`
      });

      setSelectedRequest(null);
      setComments('');
      fetchLeaveRequests();
      fetchStats();
    } catch (error) {
      console.error('Error processing leave request:', error);
      toast({
        title: 'Error',
        description: `Failed to ${action} leave request`,
        variant: 'destructive'
      });
    } finally {
      setSubmitting(false);
    }
  };

  const getStatusBadge = (status: string, leaveCategory?: string) => {
    const statusConfig = {
      pending: { variant: 'secondary' as const, icon: Clock, label: 'Pending' },
      auto_approved: { variant: 'default' as const, icon: CheckCircle, label: 'Auto-Approved' },
      approved: { variant: 'default' as const, icon: CheckCircle, label: 'Approved' },
      rejected: { variant: 'destructive' as const, icon: XCircle, label: 'Rejected' }
    };

    if (leaveCategory === 'extra_leave') {
      return (
        <Badge variant="outline" className="flex items-center gap-1 border-orange-500 text-orange-700">
          <AlertCircle className="h-3 w-3" />
          Extra Leave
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

  const calculateDays = (startDate: string, endDate: string) => {
    const start = new Date(startDate);
    const end = new Date(endDate);
    return Math.ceil((end.getTime() - start.getTime()) / (1000 * 3600 * 24)) + 1;
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Leave Approval</h1>
          <p className="text-muted-foreground">
            Review and approve leave requests from faculty and staff
          </p>
        </div>

        {/* Quick Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Pending Reviews</CardTitle>
              <Clock className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.pending}</div>
              <p className="text-xs text-muted-foreground">Awaiting your approval</p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Approved Today</CardTitle>
              <CheckCircle className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.approved_today}</div>
              <p className="text-xs text-muted-foreground">Processed today</p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Extra Leave</CardTitle>
              <AlertCircle className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.extra_leave_requests}</div>
              <p className="text-xs text-muted-foreground">Auto-approved cases</p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Team Members</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{leaveRequests.length}</div>
              <p className="text-xs text-muted-foreground">Total requests</p>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="pending" className="space-y-6">
          <TabsList>
            <TabsTrigger value="pending">Pending ({stats.pending})</TabsTrigger>
            <TabsTrigger value="extra">Extra Leave ({stats.extra_leave_requests})</TabsTrigger>
            <TabsTrigger value="all">All Requests</TabsTrigger>
          </TabsList>

          <TabsContent value="pending">
            <Card>
              <CardHeader>
                <CardTitle>Pending Leave Requests</CardTitle>
                <CardDescription>Review and approve pending leave applications</CardDescription>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="text-center py-8">Loading...</div>
                ) : leaveRequests.filter(r => r.status === 'pending').length === 0 ? (
                  <div className="text-center py-8">
                    <CheckCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                    <h3 className="text-lg font-semibold mb-2">No Pending Requests</h3>
                    <p className="text-muted-foreground">All leave requests have been processed</p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Employee</TableHead>
                        <TableHead>Leave Type</TableHead>
                        <TableHead>Duration</TableHead>
                        <TableHead>Days</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {leaveRequests.filter(r => r.status === 'pending').map((request) => (
                        <TableRow key={request.id}>
                          <TableCell>
                            <div>
                              <div className="font-medium">{request.profiles.full_name}</div>
                              <div className="text-sm text-muted-foreground">{request.profiles.user_id_custom}</div>
                              <Badge variant="outline" className="text-xs mt-1">
                                {request.profiles.role.toUpperCase()}
                              </Badge>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="font-medium">{getLeaveTypeLabel(request.leave_type)}</div>
                          </TableCell>
                          <TableCell>
                            <div className="text-sm">
                              {new Date(request.start_date).toLocaleDateString()} - {new Date(request.end_date).toLocaleDateString()}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="text-sm font-medium">
                              {calculateDays(request.start_date, request.end_date)} days
                            </div>
                          </TableCell>
                          <TableCell>
                            {getStatusBadge(request.status, request.leave_category)}
                          </TableCell>
                          <TableCell>
                            <Dialog>
                              <DialogTrigger asChild>
                                <Button 
                                  variant="outline" 
                                  size="sm"
                                  onClick={() => setSelectedRequest(request)}
                                >
                                  <Eye className="h-4 w-4 mr-1" />
                                  Review
                                </Button>
                              </DialogTrigger>
                              <DialogContent className="max-w-2xl">
                                <DialogHeader>
                                  <DialogTitle>Review Leave Request</DialogTitle>
                                  <DialogDescription>
                                    Approve or reject this leave application
                                  </DialogDescription>
                                </DialogHeader>
                                
                                {selectedRequest && (
                                  <div className="space-y-4">
                                    <div className="grid grid-cols-2 gap-4">
                                      <div>
                                        <Label className="text-sm font-medium">Employee</Label>
                                        <p className="text-sm">{selectedRequest.profiles.full_name}</p>
                                        <p className="text-xs text-muted-foreground">{selectedRequest.profiles.user_id_custom}</p>
                                      </div>
                                      <div>
                                        <Label className="text-sm font-medium">Leave Type</Label>
                                        <p className="text-sm">{getLeaveTypeLabel(selectedRequest.leave_type)}</p>
                                      </div>
                                    </div>
                                    
                                    <div className="grid grid-cols-2 gap-4">
                                      <div>
                                        <Label className="text-sm font-medium">Start Date</Label>
                                        <p className="text-sm">{new Date(selectedRequest.start_date).toLocaleDateString()}</p>
                                      </div>
                                      <div>
                                        <Label className="text-sm font-medium">End Date</Label>
                                        <p className="text-sm">{new Date(selectedRequest.end_date).toLocaleDateString()}</p>
                                      </div>
                                    </div>
                                    
                                    <div>
                                      <Label className="text-sm font-medium">Total Days</Label>
                                      <p className="text-sm font-semibold">{calculateDays(selectedRequest.start_date, selectedRequest.end_date)} days</p>
                                    </div>
                                    
                                    <div>
                                      <Label className="text-sm font-medium">Reason</Label>
                                      <p className="text-sm">{selectedRequest.reason}</p>
                                    </div>
                                    
                                    <div>
                                      <Label htmlFor="comments">Comments (Optional)</Label>
                                      <Textarea
                                        id="comments"
                                        value={comments}
                                        onChange={(e) => setComments(e.target.value)}
                                        placeholder="Add any comments or feedback..."
                                        rows={3}
                                      />
                                    </div>
                                    
                                    <div className="flex justify-end gap-2 pt-4">
                                      <Button 
                                        variant="outline" 
                                        onClick={() => handleApproval(selectedRequest.id, 'reject')}
                                        disabled={submitting}
                                      >
                                        <XCircle className="h-4 w-4 mr-2" />
                                        Reject
                                      </Button>
                                      <Button 
                                        onClick={() => handleApproval(selectedRequest.id, 'approve')}
                                        disabled={submitting}
                                      >
                                        <CheckCircle className="h-4 w-4 mr-2" />
                                        {submitting ? 'Processing...' : 'Approve'}
                                      </Button>
                                    </div>
                                  </div>
                                )}
                              </DialogContent>
                            </Dialog>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="extra">
            <Card>
              <CardHeader>
                <CardTitle>Extra Leave Requests</CardTitle>
                <CardDescription>Auto-approved requests that exceed leave balance - review for future adjustments</CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Employee</TableHead>
                      <TableHead>Leave Type</TableHead>
                      <TableHead>Duration</TableHead>
                      <TableHead>Days</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Applied</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {leaveRequests.filter(r => r.leave_category === 'extra_leave').map((request) => (
                      <TableRow key={request.id}>
                        <TableCell>
                          <div>
                            <div className="font-medium">{request.profiles.full_name}</div>
                            <div className="text-sm text-muted-foreground">{request.profiles.user_id_custom}</div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="font-medium">{getLeaveTypeLabel(request.leave_type)}</div>
                        </TableCell>
                        <TableCell>
                          <div className="text-sm">
                            {new Date(request.start_date).toLocaleDateString()} - {new Date(request.end_date).toLocaleDateString()}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="text-sm font-medium">
                            {calculateDays(request.start_date, request.end_date)} days
                          </div>
                        </TableCell>
                        <TableCell>
                          {getStatusBadge(request.status, request.leave_category)}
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
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="all">
            <Card>
              <CardHeader>
                <CardTitle>All Leave Requests</CardTitle>
                <CardDescription>Complete history of leave requests</CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Employee</TableHead>
                      <TableHead>Leave Type</TableHead>
                      <TableHead>Duration</TableHead>
                      <TableHead>Days</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Applied</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {leaveRequests.map((request) => (
                      <TableRow key={request.id}>
                        <TableCell>
                          <div>
                            <div className="font-medium">{request.profiles.full_name}</div>
                            <div className="text-sm text-muted-foreground">{request.profiles.user_id_custom}</div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="font-medium">{getLeaveTypeLabel(request.leave_type)}</div>
                        </TableCell>
                        <TableCell>
                          <div className="text-sm">
                            {new Date(request.start_date).toLocaleDateString()} - {new Date(request.end_date).toLocaleDateString()}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="text-sm font-medium">
                            {calculateDays(request.start_date, request.end_date)} days
                          </div>
                        </TableCell>
                        <TableCell>
                          {getStatusBadge(request.status, request.leave_category)}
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
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
};

export default LeaveApproval;