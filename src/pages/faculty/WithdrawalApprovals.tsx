import React, { useState, useEffect } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CheckCircle, XCircle, Clock, FileText, User, BookOpen, MessageSquare } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/hooks/use-toast';

interface WithdrawalRequest {
  id: string;
  student_id: string;
  course_id: string;
  reason: string;
  status: string;
  requested_at: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  remarks: string | null;
  student_profile: {
    full_name: string;
    user_id_custom: string;
    branch: string;
    year: number;
  };
  course: {
    course_code: string;
    course_name: string;
    credits: number;
    course_type: string;
  };
}

const WithdrawalApprovals = () => {
  const { user, userProfile } = useAuth();
  const [requests, setRequests] = useState<WithdrawalRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState<string | null>(null);
  const [selectedRequest, setSelectedRequest] = useState<WithdrawalRequest | null>(null);
  const [remarks, setRemarks] = useState('');
  const [action, setAction] = useState<'approve' | 'reject' | null>(null);

  useEffect(() => {
    if (user) {
      fetchWithdrawalRequests();
    }
  }, [user]);

  const fetchWithdrawalRequests = async () => {
    try {
      // Fetch withdrawal requests for students in faculty's branch
      const { data, error } = await supabase
        .from('withdrawal_requests')
        .select(`
          *,
          student_profile:profiles!withdrawal_requests_student_id_fkey (
            full_name,
            user_id_custom,
            branch,
            year
          ),
          course:courses!withdrawal_requests_course_id_fkey (
            course_code,
            course_name,
            credits,
            course_type
          )
        `)
        .order('requested_at', { ascending: false });

      if (error) throw error;

      // Filter requests based on faculty's branch/role
      let filteredRequests = data || [];
      
      if (userProfile?.role === 'faculty') {
        // Faculty can only see requests from their branch
        filteredRequests = filteredRequests.filter((req: any) => 
          req.student_profile?.branch === userProfile.branch
        );
      }

      setRequests(filteredRequests as any);
    } catch (error) {
      console.error('Error fetching withdrawal requests:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch withdrawal requests',
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };

  const handleRequestAction = async () => {
    if (!selectedRequest || !action) return;

    setProcessing(selectedRequest.id);
    try {
      // Update withdrawal request status
      const { error: updateError } = await supabase
        .from('withdrawal_requests')
        .update({
          status: action === 'approve' ? 'approved' : 'rejected',
          reviewed_by: user?.id,
          reviewed_at: new Date().toISOString(),
          remarks: remarks.trim() || null
        })
        .eq('id', selectedRequest.id);

      if (updateError) throw updateError;

      if (action === 'approve') {
        // Remove the course from course_registrations
        const { error: deleteError } = await supabase
          .from('course_registrations')
          .delete()
          .eq('student_id', selectedRequest.student_id)
          .eq('course_id', selectedRequest.course_id);

        if (deleteError) {
          console.error('Error removing course registration:', deleteError);
          // Don't fail the entire operation, just log the error
        }
      }

      // Send notification to student using the send-notification edge function
      try {
        await supabase.functions.invoke('send-notification', {
          body: {
            userId: selectedRequest.student_id,
            title: `Course Withdrawal ${action === 'approve' ? 'Approved' : 'Rejected'}`,
            message: `Your withdrawal request for ${selectedRequest.course.course_name} has been ${action === 'approve' ? 'approved' : 'rejected'}.${remarks ? ` Remarks: ${remarks}` : ''}`,
            type: action === 'approve' ? 'success' : 'warning',
            sendEmail: true,
            emailSubject: `Course Withdrawal ${action === 'approve' ? 'Approved' : 'Rejected'}`,
            emailContent: `Dear Student,\n\nYour withdrawal request for ${selectedRequest.course.course_name} (${selectedRequest.course.course_code}) has been ${action === 'approve' ? 'approved' : 'rejected'}.\n\n${remarks ? `Remarks: ${remarks}\n\n` : ''}Please log in to your dashboard for more details.\n\nBest regards,\nAcademic Office`
          }
        });
      } catch (notificationError) {
        console.error('Error sending notification:', notificationError);
        // Don't fail the operation if notification fails
      }

      toast({
        title: 'Request Processed',
        description: `Withdrawal request has been ${action === 'approve' ? 'approved' : 'rejected'} successfully.`,
      });

      // Refresh data and reset form
      fetchWithdrawalRequests();
      setSelectedRequest(null);
      setRemarks('');
      setAction(null);
    } catch (error) {
      console.error('Error processing withdrawal request:', error);
      toast({
        title: 'Error',
        description: 'Failed to process withdrawal request',
        variant: 'destructive'
      });
    } finally {
      setProcessing(null);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <Badge className="bg-yellow-100 text-yellow-800">Pending</Badge>;
      case 'approved':
        return <Badge className="bg-green-100 text-green-800">Approved</Badge>;
      case 'rejected':
        return <Badge className="bg-red-100 text-red-800">Rejected</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'pending':
        return <Clock className="h-4 w-4 text-yellow-500" />;
      case 'approved':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'rejected':
        return <XCircle className="h-4 w-4 text-red-500" />;
      default:
        return <Clock className="h-4 w-4 text-gray-500" />;
    }
  };

  const openActionDialog = (request: WithdrawalRequest, actionType: 'approve' | 'reject') => {
    setSelectedRequest(request);
    setAction(actionType);
    setRemarks('');
  };

  if (loading) {
    return (
      <AppLayout>
        <div className="flex justify-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </AppLayout>
    );
  }

  const pendingRequests = requests.filter(r => r.status === 'pending');
  const processedRequests = requests.filter(r => r.status !== 'pending');

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Course Withdrawal Approvals</h1>
          <p className="text-muted-foreground">Review and approve student course withdrawal requests</p>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Pending Requests</CardTitle>
              <Clock className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{pendingRequests.length}</div>
              <p className="text-xs text-muted-foreground">Awaiting review</p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Approved</CardTitle>
              <CheckCircle className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {requests.filter(r => r.status === 'approved').length}
              </div>
              <p className="text-xs text-muted-foreground">This semester</p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Rejected</CardTitle>
              <XCircle className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {requests.filter(r => r.status === 'rejected').length}
              </div>
              <p className="text-xs text-muted-foreground">This semester</p>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="pending" className="space-y-6">
          <TabsList>
            <TabsTrigger value="pending">Pending Requests ({pendingRequests.length})</TabsTrigger>
            <TabsTrigger value="processed">Processed Requests ({processedRequests.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="pending">
            <Card>
              <CardHeader>
                <CardTitle>Pending Withdrawal Requests</CardTitle>
                <CardDescription>
                  Course withdrawal requests awaiting your approval
                </CardDescription>
              </CardHeader>
              <CardContent>
                {pendingRequests.length === 0 ? (
                  <div className="text-center py-8">
                    <CheckCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                    <h3 className="text-lg font-semibold mb-2">No Pending Requests</h3>
                    <p className="text-muted-foreground">All withdrawal requests have been processed.</p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Student</TableHead>
                        <TableHead>Course</TableHead>
                        <TableHead>Reason</TableHead>
                        <TableHead>Requested</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {pendingRequests.map((request) => (
                        <TableRow key={request.id}>
                          <TableCell>
                            <div className="space-y-1">
                              <div className="font-medium">{request.student_profile.full_name}</div>
                              <div className="text-sm text-muted-foreground">
                                {request.student_profile.user_id_custom} • {request.student_profile.branch} • Year {request.student_profile.year}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="space-y-1">
                              <div className="font-medium">{request.course.course_name}</div>
                              <div className="text-sm text-muted-foreground font-mono">
                                {request.course.course_code} • {request.course.credits} credits
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="max-w-xs">
                              <p className="text-sm line-clamp-2">{request.reason}</p>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="text-sm">
                              {new Date(request.requested_at).toLocaleDateString()}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex gap-2">
                              <Dialog>
                                <DialogTrigger asChild>
                                  <Button
                                    size="sm"
                                    onClick={() => openActionDialog(request, 'approve')}
                                    disabled={processing === request.id}
                                  >
                                    <CheckCircle className="h-4 w-4 mr-1" />
                                    Approve
                                  </Button>
                                </DialogTrigger>
                                <DialogContent>
                                  <DialogHeader>
                                    <DialogTitle>Approve Withdrawal Request</DialogTitle>
                                    <DialogDescription>
                                      You are about to approve the withdrawal request from {request.student_profile.full_name} 
                                      for {request.course.course_name}. This will remove the course from their registration.
                                    </DialogDescription>
                                  </DialogHeader>
                                  <div className="space-y-4 py-4">
                                    <div className="p-4 bg-muted rounded-lg">
                                      <h4 className="font-semibold mb-2">Student's Reason:</h4>
                                      <p className="text-sm">{request.reason}</p>
                                    </div>
                                    <div>
                                      <Label htmlFor="remarks">Approval Remarks (Optional)</Label>
                                      <Textarea
                                        id="remarks"
                                        placeholder="Add any remarks or comments..."
                                        value={remarks}
                                        onChange={(e) => setRemarks(e.target.value)}
                                        className="mt-1"
                                      />
                                    </div>
                                  </div>
                                  <DialogFooter>
                                    <Button
                                      type="button"
                                      variant="outline"
                                      onClick={() => {
                                        setSelectedRequest(null);
                                        setAction(null);
                                        setRemarks('');
                                      }}
                                    >
                                      Cancel
                                    </Button>
                                    <Button
                                      type="button"
                                      onClick={handleRequestAction}
                                      disabled={processing === request.id}
                                    >
                                      {processing === request.id ? 'Processing...' : 'Approve Request'}
                                    </Button>
                                  </DialogFooter>
                                </DialogContent>
                              </Dialog>

                              <Dialog>
                                <DialogTrigger asChild>
                                  <Button
                                    size="sm"
                                    variant="destructive"
                                    onClick={() => openActionDialog(request, 'reject')}
                                    disabled={processing === request.id}
                                  >
                                    <XCircle className="h-4 w-4 mr-1" />
                                    Reject
                                  </Button>
                                </DialogTrigger>
                                <DialogContent>
                                  <DialogHeader>
                                    <DialogTitle>Reject Withdrawal Request</DialogTitle>
                                    <DialogDescription>
                                      You are about to reject the withdrawal request from {request.student_profile.full_name} 
                                      for {request.course.course_name}.
                                    </DialogDescription>
                                  </DialogHeader>
                                  <div className="space-y-4 py-4">
                                    <div className="p-4 bg-muted rounded-lg">
                                      <h4 className="font-semibold mb-2">Student's Reason:</h4>
                                      <p className="text-sm">{request.reason}</p>
                                    </div>
                                    <div>
                                      <Label htmlFor="remarks">Rejection Reason *</Label>
                                      <Textarea
                                        id="remarks"
                                        placeholder="Please provide a reason for rejecting this request..."
                                        value={remarks}
                                        onChange={(e) => setRemarks(e.target.value)}
                                        className="mt-1"
                                        required
                                      />
                                    </div>
                                  </div>
                                  <DialogFooter>
                                    <Button
                                      type="button"
                                      variant="outline"
                                      onClick={() => {
                                        setSelectedRequest(null);
                                        setAction(null);
                                        setRemarks('');
                                      }}
                                    >
                                      Cancel
                                    </Button>
                                    <Button
                                      type="button"
                                      variant="destructive"
                                      onClick={handleRequestAction}
                                      disabled={processing === request.id || !remarks.trim()}
                                    >
                                      {processing === request.id ? 'Processing...' : 'Reject Request'}
                                    </Button>
                                  </DialogFooter>
                                </DialogContent>
                              </Dialog>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="processed">
            <Card>
              <CardHeader>
                <CardTitle>Processed Withdrawal Requests</CardTitle>
                <CardDescription>
                  Previously approved or rejected withdrawal requests
                </CardDescription>
              </CardHeader>
              <CardContent>
                {processedRequests.length === 0 ? (
                  <div className="text-center py-8">
                    <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                    <h3 className="text-lg font-semibold mb-2">No Processed Requests</h3>
                    <p className="text-muted-foreground">No withdrawal requests have been processed yet.</p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Student</TableHead>
                        <TableHead>Course</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Processed</TableHead>
                        <TableHead>Remarks</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {processedRequests.map((request) => (
                        <TableRow key={request.id}>
                          <TableCell>
                            <div className="space-y-1">
                              <div className="font-medium">{request.student_profile.full_name}</div>
                              <div className="text-sm text-muted-foreground">
                                {request.student_profile.user_id_custom}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="space-y-1">
                              <div className="font-medium">{request.course.course_name}</div>
                              <div className="text-sm text-muted-foreground font-mono">
                                {request.course.course_code}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              {getStatusIcon(request.status)}
                              {getStatusBadge(request.status)}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="text-sm">
                              {request.reviewed_at ? new Date(request.reviewed_at).toLocaleDateString() : '-'}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="max-w-xs">
                              <p className="text-sm line-clamp-2">{request.remarks || '-'}</p>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
};

export default WithdrawalApprovals;