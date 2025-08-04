import React, { useState, useEffect } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { 
  CheckCircle, 
  XCircle, 
  Clock, 
  User, 
  Calendar, 
  FileText,
  Users,
  TrendingUp,
  AlertTriangle,
  UserCheck,
  Building2
} from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

interface LeaveRequest {
  id: string;
  leave_type: string;
  reason: string;
  start_date: string;
  end_date: string;
  status: string;
  created_at: string;
  document_required: boolean;
  document_uploaded: boolean;
  current_approver_role: string;
  user_id: string;
  profiles: {
    full_name: string;
    user_id_custom: string;
    branch: string;
    year: number;
    role: string;
  };
  leave_documents: {
    file_name: string;
    file_url: string;
    document_type: string;
  }[];
  leave_request_history: {
    status: string;
    comments: string;
    created_at: string;
    approved_by: string;
    profiles: {
      full_name: string;
      role: string;
    };
  }[];
}

const DeanLeaveApproval = () => {
  const { user, userProfile } = useAuth();
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<LeaveRequest | null>(null);
  const [isApprovalDialogOpen, setIsApprovalDialogOpen] = useState(false);
  const [actionType, setActionType] = useState<'approve' | 'reject'>('approve');
  const [comments, setComments] = useState('');
  const [stats, setStats] = useState({
    pending: 0,
    approved: 0,
    rejected: 0,
    total: 0
  });

  useEffect(() => {
    if (user) {
      fetchLeaveRequests();
    }
  }, [user]);

  const fetchLeaveRequests = async () => {
    if (!user) return;

    setLoading(true);
    try {
      // Dean can see all requests that have been approved by HOD
      const { data, error } = await supabase
        .from('leave_requests')
        .select(`
          *,
          profiles!leave_requests_user_id_fkey (
            full_name,
            user_id_custom,
            branch,
            year,
            role
          ),
          leave_documents (
            file_name,
            file_url,
            document_type
          ),
          leave_request_history (
            status,
            comments,
            created_at,
            approved_by,
            profiles:approved_by (
              full_name,
              role
            )
          )
        `)
        .in('current_approver_role', ['dean', 'admin']) // Filter requests that need or have had Dean review
        .in('status', ['hod_approved', 'dean_approved', 'approved', 'rejected'])
        .order('created_at', { ascending: false });

      if (error) throw error;

      const requests = (data || []) as any[];
      setLeaveRequests(requests);

      // Calculate stats
      const deanRequests = requests.filter(r => 
        r.status === 'hod_approved' || 
        r.status === 'dean_approved' || 
        r.status === 'approved' || 
        (r.status === 'rejected' && r.leave_request_history?.some(h => h.profiles?.role === 'dean'))
      );

      setStats({
        pending: deanRequests.filter(r => r.status === 'hod_approved').length,
        approved: deanRequests.filter(r => r.status === 'dean_approved' || r.status === 'approved').length,
        rejected: deanRequests.filter(r => 
          r.status === 'rejected' && 
          r.leave_request_history?.some(h => h.profiles?.role === 'dean')
        ).length,
        total: deanRequests.length
      });
    } catch (error) {
      console.error('Error fetching leave requests:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch leave requests',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleApprovalAction = async () => {
    if (!selectedRequest) return;

    setLoading(true);
    try {
      let newStatus = actionType === 'approve' ? 'dean_approved' : 'rejected';
      let nextApproverRole = actionType === 'approve' ? '' : '';

      // Update leave request
      const { error: updateError } = await supabase
        .from('leave_requests')
        .update({
          status: newStatus,
          current_approver_role: nextApproverRole as any
        })
        .eq('id', selectedRequest.id);

      if (updateError) throw updateError;

      // Add to history
      const { error: historyError } = await supabase
        .from('leave_request_history')
        .insert({
          leave_request_id: selectedRequest.id,
          status: newStatus,
          approved_by: user.id,
          comments: comments
        });

      if (historyError) throw historyError;

      // Send notification
      try {
        await supabase.functions.invoke('send-leave-notification', {
          body: {
            type: actionType === 'approve' ? 'leave_approved' : 'leave_rejected',
            leave_request_id: selectedRequest.id,
            title: `Leave ${actionType === 'approve' ? 'Approved by Dean' : 'Rejected by Dean'}`,
            message: actionType === 'approve' 
              ? 'Your leave request has been approved by the Dean.'
              : `Your leave request has been rejected by the Dean. ${comments ? `Reason: ${comments}` : ''}`,
            metadata: { 
              comments,
              approver_role: 'dean',
              approver_name: userProfile?.full_name 
            }
          }
        });
      } catch (notificationError) {
        console.warn('Notification failed:', notificationError);
      }

      toast({
        title: 'Success',
        description: `Leave request ${actionType}d successfully`,
      });

      setIsApprovalDialogOpen(false);
      setSelectedRequest(null);
      setComments('');
      fetchLeaveRequests();
    } catch (error) {
      console.error('Error processing leave request:', error);
      toast({
        title: 'Error',
        description: 'Failed to process leave request',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const statusMap = {
      'pending': { variant: 'outline' as const, label: 'Pending FA', icon: Clock },
      'faculty_approved': { variant: 'secondary' as const, label: 'Pending HOD', icon: AlertTriangle },
      'hod_approved': { variant: 'secondary' as const, label: 'Pending Dean Review', icon: AlertTriangle },
      'dean_approved': { variant: 'default' as const, label: 'Dean Approved', icon: CheckCircle },
      'approved': { variant: 'default' as const, label: 'Final Approved', icon: CheckCircle },
      'rejected': { variant: 'destructive' as const, label: 'Rejected', icon: XCircle }
    };

    const config = statusMap[status as keyof typeof statusMap] || { 
      variant: 'outline' as const, 
      label: status, 
      icon: Clock 
    };
    
    const IconComponent = config.icon;
    
    return (
      <Badge variant={config.variant} className="flex items-center gap-1">
        <IconComponent className="h-3 w-3" />
        {config.label}
      </Badge>
    );
  };

  const calculateDays = (startDate: string, endDate: string) => {
    const start = new Date(startDate);
    const end = new Date(endDate);
    return Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const openApprovalDialog = (request: LeaveRequest, action: 'approve' | 'reject') => {
    setSelectedRequest(request);
    setActionType(action);
    setIsApprovalDialogOpen(true);
    setComments('');
  };

  const pendingForDean = leaveRequests.filter(r => r.status === 'hod_approved');
  const processedByDean = leaveRequests.filter(r => 
    r.status === 'dean_approved' || 
    r.status === 'approved' || 
    (r.status === 'rejected' && r.leave_request_history?.some(h => h.profiles?.role === 'dean'))
  );

  if (loading && leaveRequests.length === 0) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center h-96">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary"></div>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Dean Leave Management</h1>
            <p className="text-muted-foreground">
              Review and approve institutional leave requests as Dean
            </p>
          </div>
          <Badge variant="outline" className="text-sm">
            <Building2 className="h-4 w-4 mr-1" />
            Dean Level Approval
          </Badge>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center space-x-2">
                <AlertTriangle className="h-5 w-5 text-yellow-600" />
                <div>
                  <p className="text-2xl font-bold text-yellow-600">{stats.pending}</p>
                  <p className="text-xs text-muted-foreground">Pending Dean Review</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center space-x-2">
                <CheckCircle className="h-5 w-5 text-green-600" />
                <div>
                  <p className="text-2xl font-bold text-green-600">{stats.approved}</p>
                  <p className="text-xs text-muted-foreground">Approved by Dean</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center space-x-2">
                <XCircle className="h-5 w-5 text-red-600" />
                <div>
                  <p className="text-2xl font-bold text-red-600">{stats.rejected}</p>
                  <p className="text-xs text-muted-foreground">Rejected by Dean</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center space-x-2">
                <TrendingUp className="h-5 w-5 text-blue-600" />
                <div>
                  <p className="text-2xl font-bold text-blue-600">{stats.total}</p>
                  <p className="text-xs text-muted-foreground">Total Reviewed</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Leave Requests */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Dean Level Leave Requests
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="pending" className="space-y-4">
              <TabsList>
                <TabsTrigger value="pending">
                  Pending Dean Review ({pendingForDean.length})
                </TabsTrigger>
                <TabsTrigger value="processed">
                  Processed by Dean ({processedByDean.length})
                </TabsTrigger>
              </TabsList>
              
              <TabsContent value="pending">
                <div className="space-y-4">
                  {pendingForDean.length === 0 ? (
                    <div className="text-center py-8">
                      <Clock className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                      <p className="text-muted-foreground">No pending leave requests for Dean review</p>
                    </div>
                  ) : (
                    pendingForDean.map(request => (
                      <Card key={request.id} className="border-l-4 border-l-blue-500">
                        <CardContent className="p-4">
                          <div className="flex items-start justify-between">
                            <div className="space-y-2 flex-1">
                              <div className="flex items-center gap-2">
                                <User className="h-4 w-4 text-muted-foreground" />
                                <span className="font-semibold">{request.profiles.full_name}</span>
                                <span className="text-sm text-muted-foreground">
                                  ({request.profiles.user_id_custom})
                                </span>
                                <Badge variant="outline" className="text-xs">
                                  {request.profiles.role?.toUpperCase()}
                                </Badge>
                                <Badge variant="outline" className="text-xs">
                                  {request.profiles.branch?.toUpperCase()}
                                </Badge>
                              </div>
                              
                              <div className="flex items-center gap-2">
                                <h4 className="font-semibold">{request.leave_type}</h4>
                                {getStatusBadge(request.status)}
                                <Badge variant="secondary" className="text-xs">
                                  HOD Approved ✓
                                </Badge>
                              </div>
                              
                              <p className="text-sm text-muted-foreground">{request.reason}</p>
                              
                              <div className="flex items-center gap-4 text-sm">
                                <div className="flex items-center gap-1">
                                  <Calendar className="h-4 w-4" />
                                  <span>{formatDate(request.start_date)} - {formatDate(request.end_date)}</span>
                                </div>
                                <span className="font-medium">
                                  {calculateDays(request.start_date, request.end_date)} days
                                </span>
                                {request.document_uploaded && (
                                  <Badge variant="secondary" className="text-xs">
                                    <FileText className="h-3 w-3 mr-1" />
                                    Document Attached
                                  </Badge>
                                )}
                              </div>

                              {/* Show Approval History */}
                              {request.leave_request_history && request.leave_request_history.length > 0 && (
                                <div className="mt-2 p-2 bg-muted rounded-md">
                                  <p className="text-sm font-medium">Approval History:</p>
                                  {request.leave_request_history
                                    .filter(h => h.status === 'faculty_approved' || h.status === 'hod_approved')
                                    .map((history, index) => (
                                    <div key={index} className="text-sm text-muted-foreground">
                                      {history.status === 'faculty_approved' ? 'FA' : 'HOD'} approved by {history.profiles?.full_name} on {formatDate(history.created_at)}
                                      {history.comments && <span> - "{history.comments}"</span>}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                            
                            <div className="flex items-center gap-2 ml-4">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => openApprovalDialog(request, 'approve')}
                                disabled={loading}
                              >
                                <CheckCircle className="h-4 w-4 mr-1" />
                                Approve
                              </Button>
                              <Button
                                size="sm"
                                variant="destructive"
                                onClick={() => openApprovalDialog(request, 'reject')}
                                disabled={loading}
                              >
                                <XCircle className="h-4 w-4 mr-1" />
                                Reject
                              </Button>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))
                  )}
                </div>
              </TabsContent>

              <TabsContent value="processed">
                <div className="space-y-4">
                  {processedByDean.length === 0 ? (
                    <div className="text-center py-8">
                      <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                      <p className="text-muted-foreground">No processed requests by Dean yet</p>
                    </div>
                  ) : (
                    processedByDean.map(request => (
                      <Card key={request.id} className={`border-l-4 ${
                        request.status === 'dean_approved' || request.status === 'approved' ? 'border-l-green-500' : 'border-l-red-500'
                      }`}>
                        <CardContent className="p-4">
                          <div className="flex items-start justify-between">
                            <div className="space-y-2 flex-1">
                              <div className="flex items-center gap-2">
                                <User className="h-4 w-4 text-muted-foreground" />
                                <span className="font-semibold">{request.profiles.full_name}</span>
                                <span className="text-sm text-muted-foreground">
                                  ({request.profiles.user_id_custom})
                                </span>
                                <Badge variant="outline" className="text-xs">
                                  {request.profiles.role?.toUpperCase()}
                                </Badge>
                                <Badge variant="outline" className="text-xs">
                                  {request.profiles.branch?.toUpperCase()}
                                </Badge>
                              </div>
                              
                              <div className="flex items-center gap-2">
                                <h4 className="font-semibold">{request.leave_type}</h4>
                                {getStatusBadge(request.status)}
                              </div>
                              
                              <p className="text-sm text-muted-foreground">{request.reason}</p>
                              
                              <div className="flex items-center gap-4 text-sm">
                                <div className="flex items-center gap-1">
                                  <Calendar className="h-4 w-4" />
                                  <span>{formatDate(request.start_date)} - {formatDate(request.end_date)}</span>
                                </div>
                                <span className="font-medium">
                                  {calculateDays(request.start_date, request.end_date)} days
                                </span>
                              </div>

                              {/* Show Dean Decision */}
                              {request.leave_request_history && request.leave_request_history.length > 0 && (
                                <div className="mt-2 p-2 bg-muted rounded-md">
                                  <p className="text-sm font-medium">Dean Decision:</p>
                                  {request.leave_request_history
                                    .filter(h => h.profiles?.role === 'dean')
                                    .map((history, index) => (
                                    <div key={index} className="text-sm text-muted-foreground">
                                      {history.status === 'dean_approved' ? 'Approved' : 'Rejected'} by {history.profiles?.full_name} on {formatDate(history.created_at)}
                                      {history.comments && <span> - "{history.comments}"</span>}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))
                  )}
                </div>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        {/* Approval Dialog */}
        <Dialog open={isApprovalDialogOpen} onOpenChange={setIsApprovalDialogOpen}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>
                {actionType === 'approve' ? 'Approve' : 'Reject'} Leave Request - Dean Level
              </DialogTitle>
              <DialogDescription>
                You are about to {actionType} this leave request as Dean. This is a high-level approval.
              </DialogDescription>
            </DialogHeader>

            {selectedRequest && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm font-medium">Employee</p>
                    <p className="text-sm">{selectedRequest.profiles.full_name}</p>
                    <p className="text-xs text-muted-foreground">
                      {selectedRequest.profiles.user_id_custom} | {selectedRequest.profiles.role?.toUpperCase()}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm font-medium">Leave Type</p>
                    <p className="text-sm">{selectedRequest.leave_type}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium">Duration</p>
                    <p className="text-sm">{formatDate(selectedRequest.start_date)} - {formatDate(selectedRequest.end_date)}</p>
                    <p className="text-xs text-muted-foreground">
                      {calculateDays(selectedRequest.start_date, selectedRequest.end_date)} days
                    </p>
                  </div>
                  <div>
                    <p className="text-sm font-medium">Current Status</p>
                    {getStatusBadge(selectedRequest.status)}
                  </div>
                </div>

                <div>
                  <p className="text-sm font-medium">Reason</p>
                  <p className="text-sm text-muted-foreground">{selectedRequest.reason}</p>
                </div>

                <div>
                  <label className="text-sm font-medium">Dean Comments {actionType === 'reject' && '*'}</label>
                  <Textarea
                    value={comments}
                    onChange={(e) => setComments(e.target.value)}
                    placeholder={`Enter your ${actionType === 'approve' ? 'approval notes' : 'rejection reason'}...`}
                    className="mt-1"
                    rows={3}
                  />
                </div>

                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={() => setIsApprovalDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button
                    onClick={handleApprovalAction}
                    disabled={loading || (actionType === 'reject' && !comments.trim())}
                    variant={actionType === 'approve' ? 'default' : 'destructive'}
                  >
                    {loading ? 'Processing...' : `${actionType === 'approve' ? 'Approve' : 'Reject'} Request`}
                  </Button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </AppLayout>
  );
};

export default DeanLeaveApproval;