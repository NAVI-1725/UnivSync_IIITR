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
  UserCheck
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

const HodLeaveApproval = () => {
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
      // HOD can see requests from their department that need HOD approval or have been processed
      const { data, error } = await supabase
        .from('leave_requests')
        .select(`
          *,
          profiles!inner (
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
        .order('created_at', { ascending: false });

      if (error) throw error;

      const requests = (data || []) as any[];
      setLeaveRequests(requests);

      // Calculate stats - filter only requests from user's department
      const hodRequests = requests.filter(r => 
        r.profiles?.branch === userProfile?.branch
      );

      setStats({
        pending: hodRequests.filter(r => 
          (r.status === 'pending' && r.current_approver_role === 'hod') || 
          r.status === 'faculty_approved'
        ).length,
        approved: hodRequests.filter(r => 
          r.status === 'hod_approved' || 
          r.status === 'approved'
        ).length,
        rejected: hodRequests.filter(r => r.status === 'rejected').length,
        total: hodRequests.length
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
      let newStatus = '';
      let nextApproverRole = '';

      if (actionType === 'approve') {
        // For major leave types, send to Dean; for minor ones, final approval
        const majorLeaveTypes = ['medical', 'emergency', 'long_term'];
        if (majorLeaveTypes.includes(selectedRequest.leave_type.toLowerCase())) {
          newStatus = 'hod_approved';
          nextApproverRole = 'dean';
        } else {
          newStatus = 'approved';
          nextApproverRole = '';
        }
      } else {
        newStatus = 'rejected';
        nextApproverRole = '';
      }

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
            leave_request_id: selectedRequest.id,
            action: actionType,
            approver_name: userProfile?.full_name,
            approver_role: 'HOD',
            student_id: selectedRequest.user_id,
            comments: comments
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
      'faculty_approved': { variant: 'secondary' as const, label: 'Pending HOD Review', icon: AlertTriangle },
      'hod_approved': { variant: 'secondary' as const, label: 'Pending Dean', icon: UserCheck },
      'approved': { variant: 'default' as const, label: 'Final Approved', icon: CheckCircle },
      'dean_approved': { variant: 'default' as const, label: 'Dean Approved', icon: CheckCircle },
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

  const pendingForHOD = leaveRequests.filter(r => 
    r.profiles?.branch === userProfile?.branch && (
      (r.status === 'pending' && r.current_approver_role === 'hod') || 
      r.status === 'faculty_approved'
    )
  );
  const processedByHOD = leaveRequests.filter(r => 
    r.profiles?.branch === userProfile?.branch && (
      r.status === 'hod_approved' || 
      r.status === 'approved' || 
      (r.status === 'rejected' && r.leave_request_history?.some(h => h.approved_by === user?.id))
    )
  );
  const allDepartmentRequests = leaveRequests.filter(r => 
    r.profiles.branch === userProfile?.branch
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
            <h1 className="text-3xl font-bold text-foreground">HOD Leave Management</h1>
            <p className="text-muted-foreground">
              Review department leave requests as Head of Department
            </p>
          </div>
          <Badge variant="outline" className="text-sm">
            <Users className="h-4 w-4 mr-1" />
            {userProfile?.branch?.toUpperCase()} Department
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
                  <p className="text-xs text-muted-foreground">Pending Review</p>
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
                  <p className="text-xs text-muted-foreground">Approved</p>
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
                  <p className="text-xs text-muted-foreground">Rejected</p>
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
                  <p className="text-xs text-muted-foreground">Total Processed</p>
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
              Department Leave Requests
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="pending" className="space-y-4">
              <TabsList>
                <TabsTrigger value="pending">
                  Pending HOD Review ({pendingForHOD.length})
                </TabsTrigger>
                <TabsTrigger value="processed">
                  Processed by HOD ({processedByHOD.length})
                </TabsTrigger>
                <TabsTrigger value="all">
                  All Department ({allDepartmentRequests.length})
                </TabsTrigger>
              </TabsList>
              
              <TabsContent value="pending">
                <div className="space-y-4">
                  {pendingForHOD.length === 0 ? (
                    <div className="text-center py-8">
                      <Clock className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                      <p className="text-muted-foreground">No pending leave requests for HOD review</p>
                    </div>
                  ) : (
                    pendingForHOD.map(request => (
                      <Card key={request.id} className="border-l-4 border-l-yellow-500">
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
                                {request.profiles.role === 'student' && (
                                  <Badge variant="outline" className="text-xs">
                                    Year {request.profiles.year}
                                  </Badge>
                                )}
                              </div>
                              
                              <div className="flex items-center gap-2">
                                <h4 className="font-semibold">{request.leave_type}</h4>
                                {getStatusBadge(request.status)}
                                <Badge variant="secondary" className="text-xs">
                                  Faculty Approved ✓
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

                              {/* Show Faculty Approval History */}
                              {request.leave_request_history && request.leave_request_history.length > 0 && (
                                <div className="mt-2 p-2 bg-muted rounded-md">
                                  <p className="text-sm font-medium">Faculty Review:</p>
                                  {request.leave_request_history
                                    .filter(h => h.status === 'faculty_approved')
                                    .map((history, index) => (
                                    <div key={index} className="text-sm text-muted-foreground">
                                      Approved by {history.profiles?.full_name} on {formatDate(history.created_at)}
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
                  {processedByHOD.length === 0 ? (
                    <div className="text-center py-8">
                      <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                      <p className="text-muted-foreground">No processed requests found</p>
                    </div>
                  ) : (
                    processedByHOD.map(request => (
                      <Card key={request.id} className={`border-l-4 ${
                        request.status === 'rejected' ? 'border-l-red-500' : 'border-l-green-500'
                      }`}>
                        <CardContent className="p-4">
                          <div className="flex items-start justify-between">
                            <div className="space-y-2">
                              <div className="flex items-center gap-2">
                                <User className="h-4 w-4 text-muted-foreground" />
                                <span className="font-semibold">{request.profiles.full_name}</span>
                                <span className="text-sm text-muted-foreground">
                                  ({request.profiles.user_id_custom})
                                </span>
                                <Badge variant="outline" className="text-xs">
                                  {request.profiles.role?.toUpperCase()}
                                </Badge>
                              </div>
                              
                              <div className="flex items-center gap-2">
                                <h4 className="font-semibold">{request.leave_type}</h4>
                                {getStatusBadge(request.status)}
                              </div>
                              
                              <div className="flex items-center gap-4 text-sm">
                                <div className="flex items-center gap-1">
                                  <Calendar className="h-4 w-4" />
                                  <span>{formatDate(request.start_date)} - {formatDate(request.end_date)}</span>
                                </div>
                                <span>{calculateDays(request.start_date, request.end_date)} days</span>
                              </div>
                            </div>
                            <div className="text-right text-sm text-muted-foreground">
                              <p>Processed by HOD</p>
                              <p>{formatDate(request.created_at)}</p>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))
                  )}
                </div>
              </TabsContent>
              
              <TabsContent value="all">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Leave Type</TableHead>
                      <TableHead>Duration</TableHead>
                      <TableHead>Days</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Submitted</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {allDepartmentRequests.map(request => (
                      <TableRow key={request.id}>
                        <TableCell>
                          <div>
                            <p className="font-medium">{request.profiles.full_name}</p>
                            <p className="text-sm text-muted-foreground">
                              {request.profiles.user_id_custom}
                            </p>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-xs">
                            {request.profiles.role?.toUpperCase()}
                          </Badge>
                        </TableCell>
                        <TableCell>{request.leave_type}</TableCell>
                        <TableCell>
                          <div className="text-sm">
                            <p>{formatDate(request.start_date)}</p>
                            <p className="text-muted-foreground">to {formatDate(request.end_date)}</p>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">
                            {calculateDays(request.start_date, request.end_date)} days
                          </Badge>
                        </TableCell>
                        <TableCell>{getStatusBadge(request.status)}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {formatDate(request.created_at)}
                        </TableCell>
                        <TableCell>
                          {request.status === 'faculty_approved' ? (
                            <div className="flex items-center gap-1">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => openApprovalDialog(request, 'approve')}
                                disabled={loading}
                              >
                                Approve
                              </Button>
                              <Button
                                size="sm"
                                variant="destructive"
                                onClick={() => openApprovalDialog(request, 'reject')}
                                disabled={loading}
                              >
                                Reject
                              </Button>
                            </div>
                          ) : (
                            <span className="text-sm text-muted-foreground">
                              {request.status === 'pending' ? 'Pending FA' : 'Processed'}
                            </span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        {/* Approval Dialog */}
        <Dialog open={isApprovalDialogOpen} onOpenChange={setIsApprovalDialogOpen}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>
                {actionType === 'approve' ? 'Approve' : 'Reject'} Leave Request (HOD Review)
              </DialogTitle>
              <DialogDescription>
                {selectedRequest && (
                  <>
                    {actionType === 'approve' ? 'Approve' : 'Reject'} leave request from{' '}
                    <strong>{selectedRequest.profiles.full_name}</strong> for{' '}
                    <strong>{selectedRequest.leave_type}</strong>
                  </>
                )}
              </DialogDescription>
            </DialogHeader>
            
            {selectedRequest && (
              <div className="space-y-4">
                <div className="bg-muted p-4 rounded-lg">
                  <h4 className="font-semibold mb-2">Request Details</h4>
                  <div className="space-y-2 text-sm">
                    <p><strong>Name:</strong> {selectedRequest.profiles.full_name} ({selectedRequest.profiles.user_id_custom})</p>
                    <p><strong>Role:</strong> {selectedRequest.profiles.role?.toUpperCase()}</p>
                    <p><strong>Leave Type:</strong> {selectedRequest.leave_type}</p>
                    <p><strong>Duration:</strong> {formatDate(selectedRequest.start_date)} - {formatDate(selectedRequest.end_date)}</p>
                    <p><strong>Days:</strong> {calculateDays(selectedRequest.start_date, selectedRequest.end_date)} days</p>
                    <p><strong>Reason:</strong> {selectedRequest.reason}</p>
                    {selectedRequest.document_uploaded && (
                      <p><strong>Documents:</strong> {selectedRequest.leave_documents?.length || 0} file(s) attached</p>
                    )}
                  </div>
                </div>

                {/* Faculty Approval History */}
                {selectedRequest.leave_request_history && selectedRequest.leave_request_history.length > 0 && (
                  <div className="bg-green-50 p-4 rounded-lg">
                    <h4 className="font-semibold mb-2 text-green-800">Faculty Approval History</h4>
                    <div className="space-y-2">
                      {selectedRequest.leave_request_history
                        .filter(h => h.status === 'faculty_approved')
                        .map((history, index) => (
                        <div key={index} className="text-sm">
                          <p className="text-green-700">
                            <strong>Approved by:</strong> {history.profiles?.full_name} ({history.profiles?.role})
                          </p>
                          <p className="text-green-600">
                            <strong>Date:</strong> {formatDate(history.created_at)}
                          </p>
                          {history.comments && (
                            <p className="text-green-600">
                              <strong>Comments:</strong> "{history.comments}"
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                
                <div>
                  <label className="text-sm font-medium">HOD Comments</label>
                  <Textarea
                    placeholder={actionType === 'approve' ? 'Add HOD approval notes...' : 'Please provide reason for rejection...'}
                    value={comments}
                    onChange={(e) => setComments(e.target.value)}
                    className="mt-1"
                    rows={3}
                  />
                  {actionType === 'approve' && (
                    <p className="text-sm text-muted-foreground mt-1">
                      {['medical', 'emergency', 'long_term'].includes(selectedRequest.leave_type.toLowerCase()) 
                        ? 'This request will be forwarded to Dean for final approval.' 
                        : 'This request will be given final approval.'}
                    </p>
                  )}
                </div>
                
                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={() => setIsApprovalDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button
                    onClick={handleApprovalAction}
                    disabled={loading}
                    variant={actionType === 'approve' ? 'default' : 'destructive'}
                  >
                    {loading ? 'Processing...' : (actionType === 'approve' ? 'Approve as HOD' : 'Reject')}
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

export default HodLeaveApproval;