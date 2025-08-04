import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { 
  Calendar, 
  Search, 
  Filter,
  CheckCircle,
  XCircle,
  Clock,
  Users,
  FileText,
  AlertCircle,
  Loader2
} from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { toast } from '@/hooks/use-toast';

interface LeaveRequest {
  id: string;
  user_id: string;
  leave_type: string;
  start_date: string;
  end_date: string;
  reason: string;
  status: string;
  created_at: string;
  document_required: boolean;
  document_uploaded: boolean;
  user_profile: {
    full_name: string;
    user_id_custom: string;
    role: string;
    branch: string;
  };
  days_count: number;
  leave_balance?: {
    remaining_days: number;
    total_allocated: number;
  };
}

interface LeaveBalance {
  id: string;
  user_id: string;
  leave_type: string;
  total_allocated: number;
  used_days: number;
  remaining_days: number;
  academic_year: number;
  user_profile: {
    full_name: string;
    user_id_custom: string;
    role: string;
  };
}

export default function HodLeave() {
  const { userProfile } = useAuth();
  const [pendingRequests, setPendingRequests] = useState<LeaveRequest[]>([]);
  const [approvedRequests, setApprovedRequests] = useState<LeaveRequest[]>([]);
  const [leaveBalances, setLeaveBalances] = useState<LeaveBalance[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selectedRequest, setSelectedRequest] = useState<LeaveRequest | null>(null);
  const [actionType, setActionType] = useState<'approve' | 'reject' | null>(null);
  const [comments, setComments] = useState('');

  useEffect(() => {
    if (userProfile?.branch) {
      fetchLeaveData();
    }
  }, [userProfile]);

  const fetchLeaveData = async () => {
    if (!userProfile?.branch) return;

    try {
      setLoading(true);
      
      // Fetch pending leave requests for faculty in the same branch
      const { data: pendingData, error: pendingError } = await supabase
        .from('leave_requests')
        .select(`
          *,
          profiles!leave_requests_user_id_fkey(full_name, user_id_custom, role, branch)
        `)
        .eq('status', 'pending')
        .order('created_at', { ascending: false });

      if (pendingError) throw pendingError;

      // Filter by branch and role
      const branchFilteredPending = (pendingData || [])
        .filter(request => 
          (request.profiles as any)?.branch === userProfile.branch && 
          ['faculty', 'staff'].includes((request.profiles as any)?.role)
        )
        .map(request => ({
          ...request,
          user_profile: {
            full_name: (request.profiles as any)?.full_name || 'Unknown',
            user_id_custom: (request.profiles as any)?.user_id_custom || 'Unknown',
            role: (request.profiles as any)?.role || 'Unknown',
            branch: (request.profiles as any)?.branch || 'Unknown'
          },
          days_count: Math.ceil((new Date(request.end_date).getTime() - new Date(request.start_date).getTime()) / (1000 * 60 * 60 * 24)) + 1
        }));

      setPendingRequests(branchFilteredPending);

      // Fetch approved/processed requests
      const { data: approvedData, error: approvedError } = await supabase
        .from('leave_requests')
        .select(`
          *,
          profiles!leave_requests_user_id_fkey(full_name, user_id_custom, role, branch)
        `)
        .in('status', ['hod_approved', 'dean_approved', 'rejected'])
        .order('created_at', { ascending: false })
        .limit(50);

      if (approvedError) throw approvedError;

      // Filter by branch and role
      const branchFilteredApproved = (approvedData || [])
        .filter(request => 
          (request.profiles as any)?.branch === userProfile.branch && 
          ['faculty', 'staff'].includes((request.profiles as any)?.role)
        )
        .map(request => ({
          ...request,
          user_profile: {
            full_name: (request.profiles as any)?.full_name || 'Unknown',
            user_id_custom: (request.profiles as any)?.user_id_custom || 'Unknown',
            role: (request.profiles as any)?.role || 'Unknown',
            branch: (request.profiles as any)?.branch || 'Unknown'
          },
          days_count: Math.ceil((new Date(request.end_date).getTime() - new Date(request.start_date).getTime()) / (1000 * 60 * 60 * 24)) + 1
        }));

      setApprovedRequests(branchFilteredApproved);

      // Fetch leave balances for faculty
      const { data: balanceData, error: balanceError } = await supabase
        .from('leave_balances')
        .select(`
          *,
          profiles!leave_balances_user_id_fkey(full_name, user_id_custom, role, branch)
        `)
        .eq('academic_year', new Date().getFullYear());

      if (balanceError) throw balanceError;

      // Filter by branch and role
      const branchFilteredBalances = (balanceData || [])
        .filter(balance => 
          (balance.profiles as any)?.branch === userProfile.branch && 
          ['faculty', 'staff'].includes((balance.profiles as any)?.role)
        )
        .map(balance => ({
          ...balance,
          user_profile: {
            full_name: (balance.profiles as any)?.full_name || 'Unknown',
            user_id_custom: (balance.profiles as any)?.user_id_custom || 'Unknown',
            role: (balance.profiles as any)?.role || 'Unknown'
          }
        }));

      setLeaveBalances(branchFilteredBalances);
    } catch (error: any) {
      console.error('Error fetching leave data:', error);
      toast({
        title: "Error",
        description: "Failed to load leave data",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleLeaveAction = async (requestId: string, action: 'approve' | 'reject') => {
    try {
      const newStatus = action === 'approve' ? 'hod_approved' : 'rejected';
      
      const { error: updateError } = await supabase
        .from('leave_requests')
        .update({
          status: newStatus,
          updated_at: new Date().toISOString()
        })
        .eq('id', requestId);

      if (updateError) throw updateError;

      // Add to leave request history
      const { error: historyError } = await supabase
        .from('leave_request_history')
        .insert({
          leave_request_id: requestId,
          status: newStatus,
          approved_by: userProfile?.id,
          comments: comments || null
        });

      if (historyError) throw historyError;

      // If approved, update leave balance
      if (action === 'approve') {
        const request = pendingRequests.find(r => r.id === requestId);
        if (request) {
          await supabase.rpc('update_leave_balance', {
            p_leave_request_id: requestId
          });
        }
      }

      toast({
        title: "Success",
        description: `Leave request ${action}d successfully`,
      });

      setSelectedRequest(null);
      setActionType(null);
      setComments('');
      fetchLeaveData();
    } catch (error: any) {
      console.error('Error updating leave request:', error);
      toast({
        title: "Error",
        description: `Failed to ${action} leave request`,
        variant: "destructive",
      });
    }
  };

  const filteredPendingRequests = pendingRequests.filter(request =>
    request.user_profile.full_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    request.user_profile.user_id_custom.toLowerCase().includes(searchTerm.toLowerCase()) ||
    request.leave_type.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredApprovedRequests = approvedRequests.filter(request => {
    const matchesSearch = request.user_profile.full_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         request.user_profile.user_id_custom.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesStatus = statusFilter === 'all' || request.status === statusFilter;
    
    return matchesSearch && matchesStatus;
  });

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending':
        return 'bg-orange-100 text-orange-800';
      case 'hod_approved':
        return 'bg-blue-100 text-blue-800';
      case 'dean_approved':
        return 'bg-green-100 text-green-800';
      case 'rejected':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'dean_approved':
        return <CheckCircle className="h-4 w-4" />;
      case 'rejected':
        return <XCircle className="h-4 w-4" />;
      case 'hod_approved':
        return <Clock className="h-4 w-4" />;
      default:
        return <Clock className="h-4 w-4" />;
    }
  };

  const getLeaveTypeColor = (leaveType: string) => {
    switch (leaveType.toLowerCase()) {
      case 'sick':
      case 'medical':
        return 'bg-red-100 text-red-800';
      case 'casual':
        return 'bg-blue-100 text-blue-800';
      case 'earned':
      case 'privilege':
        return 'bg-green-100 text-green-800';
      case 'maternity':
      case 'paternity':
        return 'bg-purple-100 text-purple-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getBalanceStatus = (remaining: number, total: number) => {
    const percentage = (remaining / total) * 100;
    if (percentage > 50) return 'bg-green-100 text-green-800';
    if (percentage > 25) return 'bg-yellow-100 text-yellow-800';
    return 'bg-red-100 text-red-800';
  };

  if (loading) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="flex items-center space-x-2">
            <Loader2 className="h-6 w-6 animate-spin" />
            <span>Loading leave data...</span>
          </div>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="p-4 md:p-6 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold">Leave Management</h1>
            <p className="text-muted-foreground">
              Manage faculty leave requests for {userProfile?.branch?.toUpperCase()} department
            </p>
          </div>
          <Button className="w-full sm:w-auto">
            <FileText className="w-4 h-4 mr-2" />
            Export Report
          </Button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center">
                <Clock className="h-4 w-4 text-muted-foreground" />
                <div className="ml-2">
                  <p className="text-xl md:text-2xl font-bold">{pendingRequests.length}</p>
                  <p className="text-xs text-muted-foreground">Pending Requests</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center">
                <CheckCircle className="h-4 w-4 text-muted-foreground" />
                <div className="ml-2">
                  <p className="text-xl md:text-2xl font-bold">
                    {approvedRequests.filter(r => r.status === 'hod_approved' || r.status === 'dean_approved').length}
                  </p>
                  <p className="text-xs text-muted-foreground">Approved</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center">
                <XCircle className="h-4 w-4 text-muted-foreground" />
                <div className="ml-2">
                  <p className="text-xl md:text-2xl font-bold">
                    {approvedRequests.filter(r => r.status === 'rejected').length}
                  </p>
                  <p className="text-xs text-muted-foreground">Rejected</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center">
                <Users className="h-4 w-4 text-muted-foreground" />
                <div className="ml-2">
                  <p className="text-xl md:text-2xl font-bold">{leaveBalances.length}</p>
                  <p className="text-xs text-muted-foreground">Faculty Tracked</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Search and Filter */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center space-y-2 sm:space-y-0 sm:space-x-2">
          <div className="flex items-center space-x-2 flex-1">
            <Search className="h-4 w-4" />
            <Input
              placeholder="Search by name, ID, or leave type..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="flex-1"
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-full sm:w-40">
              <SelectValue placeholder="Filter by status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="hod_approved">HOD Approved</SelectItem>
              <SelectItem value="dean_approved">Dean Approved</SelectItem>
              <SelectItem value="rejected">Rejected</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="pending">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="pending">Pending Requests ({pendingRequests.length})</TabsTrigger>
            <TabsTrigger value="processed">Processed ({approvedRequests.length})</TabsTrigger>
            <TabsTrigger value="balances">Leave Balances ({leaveBalances.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="pending">
            <Card>
              <CardHeader>
                <CardTitle>Pending Leave Requests</CardTitle>
                <CardDescription>Faculty leave requests awaiting your approval</CardDescription>
              </CardHeader>
              <CardContent>
                {filteredPendingRequests.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    No pending leave requests found.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Faculty</TableHead>
                          <TableHead className="hidden sm:table-cell">Leave Type</TableHead>
                          <TableHead className="hidden md:table-cell">Duration</TableHead>
                          <TableHead className="hidden lg:table-cell">Reason</TableHead>
                          <TableHead className="hidden xl:table-cell">Documents</TableHead>
                          <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredPendingRequests.map((request) => (
                          <TableRow key={request.id}>
                            <TableCell>
                              <div>
                                <div className="font-medium">{request.user_profile.full_name}</div>
                                <div className="text-sm text-muted-foreground">
                                  {request.user_profile.user_id_custom} • {request.user_profile.role}
                                </div>
                              </div>
                            </TableCell>
                            <TableCell className="hidden sm:table-cell">
                              <Badge className={getLeaveTypeColor(request.leave_type)}>
                                {request.leave_type}
                              </Badge>
                            </TableCell>
                            <TableCell className="hidden md:table-cell">
                              <div>
                                <div className="font-medium">{request.days_count} days</div>
                                <div className="text-sm text-muted-foreground">
                                  {new Date(request.start_date).toLocaleDateString()} - {new Date(request.end_date).toLocaleDateString()}
                                </div>
                              </div>
                            </TableCell>
                            <TableCell className="hidden lg:table-cell">
                              <div className="max-w-xs truncate" title={request.reason}>
                                {request.reason}
                              </div>
                            </TableCell>
                            <TableCell className="hidden xl:table-cell">
                              <div className="flex items-center space-x-1">
                                {request.document_required ? (
                                  request.document_uploaded ? (
                                    <Badge className="bg-green-100 text-green-800">
                                      <FileText className="h-3 w-3 mr-1" />
                                      Uploaded
                                    </Badge>
                                  ) : (
                                    <Badge className="bg-red-100 text-red-800">
                                      <AlertCircle className="h-3 w-3 mr-1" />
                                      Required
                                    </Badge>
                                  )
                                ) : (
                                  <Badge variant="outline">Not Required</Badge>
                                )}
                              </div>
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="flex space-x-1">
                                <Dialog>
                                  <DialogTrigger asChild>
                                    <Button 
                                      size="sm"
                                      onClick={() => {
                                        setSelectedRequest(request);
                                        setActionType('approve');
                                      }}
                                    >
                                      <CheckCircle className="h-4 w-4 mr-1" />
                                      Approve
                                    </Button>
                                  </DialogTrigger>
                                  <DialogContent>
                                    <DialogHeader>
                                      <DialogTitle>Approve Leave Request</DialogTitle>
                                      <DialogDescription>
                                        Are you sure you want to approve this leave request for {selectedRequest?.user_profile.full_name}?
                                      </DialogDescription>
                                    </DialogHeader>
                                    <div className="space-y-4">
                                      <Textarea
                                        placeholder="Add comments (optional)"
                                        value={comments}
                                        onChange={(e) => setComments(e.target.value)}
                                      />
                                    </div>
                                    <DialogFooter>
                                      <Button variant="outline" onClick={() => setSelectedRequest(null)}>
                                        Cancel
                                      </Button>
                                      <Button onClick={() => selectedRequest && handleLeaveAction(selectedRequest.id, 'approve')}>
                                        Approve
                                      </Button>
                                    </DialogFooter>
                                  </DialogContent>
                                </Dialog>
                                <Dialog>
                                  <DialogTrigger asChild>
                                    <Button 
                                      size="sm" 
                                      variant="outline"
                                      onClick={() => {
                                        setSelectedRequest(request);
                                        setActionType('reject');
                                      }}
                                    >
                                      <XCircle className="h-4 w-4 mr-1" />
                                      Reject
                                    </Button>
                                  </DialogTrigger>
                                  <DialogContent>
                                    <DialogHeader>
                                      <DialogTitle>Reject Leave Request</DialogTitle>
                                      <DialogDescription>
                                        Are you sure you want to reject this leave request for {selectedRequest?.user_profile.full_name}?
                                      </DialogDescription>
                                    </DialogHeader>
                                    <div className="space-y-4">
                                      <Textarea
                                        placeholder="Reason for rejection (required)"
                                        value={comments}
                                        onChange={(e) => setComments(e.target.value)}
                                      />
                                    </div>
                                    <DialogFooter>
                                      <Button variant="outline" onClick={() => setSelectedRequest(null)}>
                                        Cancel
                                      </Button>
                                      <Button 
                                        variant="destructive" 
                                        onClick={() => selectedRequest && handleLeaveAction(selectedRequest.id, 'reject')}
                                      >
                                        Reject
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
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="processed">
            <Card>
              <CardHeader>
                <CardTitle>Processed Leave Requests</CardTitle>
                <CardDescription>Recently processed leave requests</CardDescription>
              </CardHeader>
              <CardContent>
                {filteredApprovedRequests.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    No processed leave requests found.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {filteredApprovedRequests.map((request) => (
                      <div key={request.id} className="border rounded-lg p-4">
                        <div className="flex justify-between items-start">
                          <div className="flex-1">
                            <div className="flex items-center space-x-2">
                              <div className="font-medium">{request.user_profile.full_name}</div>
                              <Badge className={getLeaveTypeColor(request.leave_type)}>
                                {request.leave_type}
                              </Badge>
                              <Badge className={getStatusColor(request.status)}>
                                {getStatusIcon(request.status)}
                                <span className="ml-1">{request.status.replace('_', ' ').toUpperCase()}</span>
                              </Badge>
                            </div>
                            <div className="text-sm text-muted-foreground mt-1">
                              {request.user_profile.user_id_custom} • {request.days_count} days
                            </div>
                            <div className="text-sm mt-2">{request.reason}</div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="balances">
            <Card>
              <CardHeader>
                <CardTitle>Faculty Leave Balances</CardTitle>
                <CardDescription>Current leave balance status for faculty members</CardDescription>
              </CardHeader>
              <CardContent>
                {leaveBalances.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    No leave balance data found.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {leaveBalances.map((balance) => (
                      <div key={balance.id} className="border rounded-lg p-4">
                        <div className="flex justify-between items-start">
                          <div className="flex-1">
                            <div className="font-medium">{balance.user_profile.full_name}</div>
                            <div className="text-sm text-muted-foreground">
                              {balance.user_profile.user_id_custom} • {balance.leave_type}
                            </div>
                            <div className="flex items-center space-x-4 mt-2">
                              <div className="text-sm">
                                <span className="font-medium">Remaining:</span> {balance.remaining_days} days
                              </div>
                              <div className="text-sm">
                                <span className="font-medium">Used:</span> {balance.used_days} days
                              </div>
                              <div className="text-sm">
                                <span className="font-medium">Total:</span> {balance.total_allocated} days
                              </div>
                            </div>
                          </div>
                          <Badge className={getBalanceStatus(balance.remaining_days, balance.total_allocated)}>
                            {Math.round((balance.remaining_days / balance.total_allocated) * 100)}%
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
}