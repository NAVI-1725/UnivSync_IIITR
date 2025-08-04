import React, { useState, useEffect } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { 
  CheckCircle, 
  XCircle, 
  Clock, 
  User, 
  Calendar, 
  FileText,
  Shield,
  TrendingUp,
  AlertTriangle,
  Search,
  Filter,
  RotateCcw,
  Eye,
  Settings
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

const AdminLeaveOverride = () => {
  const { user, userProfile } = useAuth();
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [filteredRequests, setFilteredRequests] = useState<LeaveRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<LeaveRequest | null>(null);
  const [isOverrideDialogOpen, setIsOverrideDialogOpen] = useState(false);
  const [isDetailsDialogOpen, setIsDetailsDialogOpen] = useState(false);
  const [actionType, setActionType] = useState<'approve' | 'reject' | 'reassign'>('approve');
  const [comments, setComments] = useState('');
  const [reassignTo, setReassignTo] = useState('');
  
  // Filters
  const [filters, setFilters] = useState({
    search: '',
    status: '',
    leaveType: '',
    branch: '',
    role: ''
  });

  const [stats, setStats] = useState({
    total: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
    needsOverride: 0
  });

  useEffect(() => {
    if (user) {
      fetchLeaveRequests();
    }
  }, [user]);

  useEffect(() => {
    applyFilters();
  }, [leaveRequests, filters]);

  const fetchLeaveRequests = async () => {
    if (!user) return;

    setLoading(true);
    try {
      // Admin can see ALL leave requests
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
        .order('created_at', { ascending: false });

      if (error) throw error;

      const requests = (data || []) as any[];
      setLeaveRequests(requests);

      // Calculate stats
      setStats({
        total: requests.length,
        pending: requests.filter(r => r.status === 'pending' || r.status === 'faculty_approved' || r.status === 'hod_approved').length,
        approved: requests.filter(r => r.status === 'approved' || r.status === 'dean_approved').length,
        rejected: requests.filter(r => r.status === 'rejected').length,
        needsOverride: requests.filter(r => 
          r.status === 'pending' &&
          new Date(r.created_at) < new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) // Older than 7 days
        ).length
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

  const applyFilters = () => {
    let filtered = [...leaveRequests];

    // Search filter
    if (filters.search) {
      const searchLower = filters.search.toLowerCase();
      filtered = filtered.filter(request => 
        request.profiles.full_name.toLowerCase().includes(searchLower) ||
        request.profiles.user_id_custom.toLowerCase().includes(searchLower) ||
        request.leave_type.toLowerCase().includes(searchLower) ||
        request.reason.toLowerCase().includes(searchLower)
      );
    }

    // Status filter
    if (filters.status) {
      filtered = filtered.filter(request => request.status === filters.status);
    }

    // Leave type filter
    if (filters.leaveType) {
      filtered = filtered.filter(request => request.leave_type === filters.leaveType);
    }

    // Branch filter
    if (filters.branch) {
      filtered = filtered.filter(request => request.profiles.branch === filters.branch);
    }

    // Role filter
    if (filters.role) {
      filtered = filtered.filter(request => request.profiles.role === filters.role);
    }

    setFilteredRequests(filtered);
  };

  const handleOverrideAction = async () => {
    if (!selectedRequest) return;

    setLoading(true);
    try {
      let newStatus = selectedRequest.status;
      let nextApproverRole = selectedRequest.current_approver_role;

      if (actionType === 'approve') {
        newStatus = 'approved';
        nextApproverRole = '';
      } else if (actionType === 'reject') {
        newStatus = 'rejected';
        nextApproverRole = '';
      } else if (actionType === 'reassign') {
        nextApproverRole = reassignTo as any;
        // Keep current status but change approver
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
          status: actionType === 'reassign' ? 'reassigned' : newStatus,
          approved_by: user.id,
          comments: `Admin Override: ${comments}${actionType === 'reassign' ? ` - Reassigned to ${reassignTo}` : ''}`
        });

      if (historyError) throw historyError;

      // Send notification
      try {
        let notificationType = 'leave_approved';
        let title = 'Leave Request Updated';
        let message = '';

        if (actionType === 'approve') {
          notificationType = 'leave_approved';
          title = 'Leave Request Approved (Admin Override)';
          message = 'Your leave request has been approved by administrator override.';
        } else if (actionType === 'reject') {
          notificationType = 'leave_rejected';
          title = 'Leave Request Rejected (Admin Override)';
          message = `Your leave request has been rejected by administrator override. ${comments ? `Reason: ${comments}` : ''}`;
        } else {
          title = 'Leave Request Reassigned';
          message = `Your leave request has been reassigned for review by ${reassignTo}.`;
        }

        await supabase.functions.invoke('send-leave-notification', {
          body: {
            type: notificationType,
            leave_request_id: selectedRequest.id,
            title,
            message,
            metadata: { 
              comments,
              approver_role: 'admin',
              approver_name: userProfile?.full_name,
              override: true,
              action: actionType,
              reassigned_to: actionType === 'reassign' ? reassignTo : null
            }
          }
        });
      } catch (notificationError) {
        console.warn('Notification failed:', notificationError);
      }

      toast({
        title: 'Success',
        description: `Leave request ${actionType}${actionType === 'reassign' ? 'ed' : 'd'} successfully`,
      });

      setIsOverrideDialogOpen(false);
      setSelectedRequest(null);
      setComments('');
      setReassignTo('');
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
      'hod_approved': { variant: 'secondary' as const, label: 'Pending Dean', icon: AlertTriangle },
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

  const getApprovalFlow = (request: LeaveRequest) => {
    const flow = ['Student', 'FA', 'HOD'];
    
    // Check if it needs dean approval based on leave type
    const majorLeaveTypes = ['medical', 'emergency', 'long_term'];
    if (majorLeaveTypes.includes(request.leave_type.toLowerCase())) {
      flow.push('Dean');
    }
    
    return flow;
  };

  const getCurrentFlowStep = (request: LeaveRequest) => {
    const statusToStep = {
      'pending': 1,
      'faculty_approved': 2,
      'hod_approved': 3,
      'dean_approved': 4,
      'approved': 4,
      'rejected': -1
    };
    
    return statusToStep[request.status as keyof typeof statusToStep] || 0;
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

  const openOverrideDialog = (request: LeaveRequest, action: 'approve' | 'reject' | 'reassign') => {
    setSelectedRequest(request);
    setActionType(action);
    setIsOverrideDialogOpen(true);
    setComments('');
    setReassignTo('');
  };

  const openDetailsDialog = (request: LeaveRequest) => {
    setSelectedRequest(request);
    setIsDetailsDialogOpen(true);
  };

  const clearFilters = () => {
    setFilters({
      search: '',
      status: '',
      leaveType: '',
      branch: '',
      role: ''
    });
  };

  // Get unique values for filter dropdowns
  const uniqueStatuses = [...new Set(leaveRequests.map(r => r.status).filter(Boolean))];
  const uniqueLeaveTypes = [...new Set(leaveRequests.map(r => r.leave_type).filter(Boolean))];
  const uniqueBranches = [...new Set(leaveRequests.map(r => r.profiles?.branch).filter(Boolean))];
  const uniqueRoles = [...new Set(leaveRequests.map(r => r.profiles?.role).filter(Boolean))];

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
            <h1 className="text-3xl font-bold text-foreground">Admin Leave Override</h1>
            <p className="text-muted-foreground">
              Complete administrative control over all leave requests
            </p>
          </div>
          <Badge variant="outline" className="text-sm">
            <Shield className="h-4 w-4 mr-1" />
            Administrator Override
          </Badge>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center space-x-2">
                <FileText className="h-5 w-5 text-blue-600" />
                <div>
                  <p className="text-2xl font-bold text-blue-600">{stats.total}</p>
                  <p className="text-xs text-muted-foreground">Total Requests</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center space-x-2">
                <Clock className="h-5 w-5 text-yellow-600" />
                <div>
                  <p className="text-2xl font-bold text-yellow-600">{stats.pending}</p>
                  <p className="text-xs text-muted-foreground">Pending</p>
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
                <AlertTriangle className="h-5 w-5 text-orange-600" />
                <div>
                  <p className="text-2xl font-bold text-orange-600">{stats.needsOverride}</p>
                  <p className="text-xs text-muted-foreground">Needs Override</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Filter className="h-5 w-5" />
              Filters & Search
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-6 gap-4">
              <div>
                <Input
                  placeholder="Search..."
                  value={filters.search}
                  onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value }))}
                  className="w-full"
                />
              </div>
              
              <Select value={filters.status} onValueChange={(value) => setFilters(prev => ({ ...prev, status: value }))}>
                <SelectTrigger>
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">All Statuses</SelectItem>
                  {uniqueStatuses.map(status => (
                    <SelectItem key={status} value={status}>
                      {status.replace('_', ' ').toUpperCase()}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={filters.leaveType} onValueChange={(value) => setFilters(prev => ({ ...prev, leaveType: value }))}>
                <SelectTrigger>
                  <SelectValue placeholder="Leave Type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">All Types</SelectItem>
                  {uniqueLeaveTypes.map(type => (
                    <SelectItem key={type} value={type}>
                      {type.replace('_', ' ').toUpperCase()}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={filters.branch} onValueChange={(value) => setFilters(prev => ({ ...prev, branch: value }))}>
                <SelectTrigger>
                  <SelectValue placeholder="Branch" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">All Branches</SelectItem>
                  {uniqueBranches.map(branch => (
                    <SelectItem key={branch} value={branch}>
                      {branch?.toUpperCase()}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={filters.role} onValueChange={(value) => setFilters(prev => ({ ...prev, role: value }))}>
                <SelectTrigger>
                  <SelectValue placeholder="Role" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">All Roles</SelectItem>
                  {uniqueRoles.map(role => (
                    <SelectItem key={role} value={role}>
                      {role?.toUpperCase()}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Button variant="outline" onClick={clearFilters}>
                <RotateCcw className="h-4 w-4 mr-1" />
                Clear
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Leave Requests Table */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Settings className="h-5 w-5" />
              All Leave Requests ({filteredRequests.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Employee</TableHead>
                    <TableHead>Leave Details</TableHead>
                    <TableHead>Duration</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Approval Flow</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredRequests.map((request) => {
                    const flow = getApprovalFlow(request);
                    const currentStep = getCurrentFlowStep(request);
                    
                    return (
                      <TableRow key={request.id}>
                        <TableCell>
                          <div>
                            <div className="font-medium">{request.profiles.full_name}</div>
                            <div className="text-sm text-muted-foreground">
                              {request.profiles.user_id_custom}
                            </div>
                            <div className="flex gap-1 mt-1">
                              <Badge variant="outline" className="text-xs">
                                {request.profiles.role?.toUpperCase()}
                              </Badge>
                              <Badge variant="outline" className="text-xs">
                                {request.profiles.branch?.toUpperCase()}
                              </Badge>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div>
                            <div className="font-medium">{request.leave_type}</div>
                            <div className="text-sm text-muted-foreground max-w-xs truncate">
                              {request.reason}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              Applied: {formatDate(request.created_at)}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="text-sm">
                            {formatDate(request.start_date)} - {formatDate(request.end_date)}
                          </div>
                          <div className="text-sm font-medium">
                            {calculateDays(request.start_date, request.end_date)} days
                          </div>
                        </TableCell>
                        <TableCell>
                          {getStatusBadge(request.status)}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            {flow.map((step, index) => (
                              <React.Fragment key={step}>
                                <Badge 
                                  variant={
                                    index < currentStep ? 'default' : 
                                    index === currentStep ? 'secondary' : 
                                    'outline'
                                  }
                                  className="text-xs"
                                >
                                  {step}
                                </Badge>
                                {index < flow.length - 1 && <span className="text-xs">→</span>}
                              </React.Fragment>
                            ))}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => openDetailsDialog(request)}
                            >
                              <Eye className="h-3 w-3" />
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => openOverrideDialog(request, 'approve')}
                              disabled={loading}
                            >
                              <CheckCircle className="h-3 w-3" />
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => openOverrideDialog(request, 'reject')}
                              disabled={loading}
                            >
                              <XCircle className="h-3 w-3" />
                            </Button>
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => openOverrideDialog(request, 'reassign')}
                              disabled={loading}
                            >
                              <RotateCcw className="h-3 w-3" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            {filteredRequests.length === 0 && (
              <div className="text-center py-8">
                <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground">No leave requests found matching your filters</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Override Dialog */}
        <Dialog open={isOverrideDialogOpen} onOpenChange={setIsOverrideDialogOpen}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>
                Admin Override - {actionType === 'approve' ? 'Approve' : actionType === 'reject' ? 'Reject' : 'Reassign'} Leave Request
              </DialogTitle>
              <DialogDescription>
                You are about to {actionType} this leave request with administrative override.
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

                {actionType === 'reassign' && (
                  <div>
                    <label className="text-sm font-medium">Reassign to *</label>
                    <Select value={reassignTo} onValueChange={setReassignTo}>
                      <SelectTrigger className="mt-1">
                        <SelectValue placeholder="Select approver role" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="faculty">Faculty Advisor</SelectItem>
                        <SelectItem value="hod">Head of Department</SelectItem>
                        <SelectItem value="dean">Dean</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                )}

                <div>
                  <label className="text-sm font-medium">
                    Admin Comments {(actionType === 'reject' || actionType === 'reassign') && '*'}
                  </label>
                  <Textarea
                    value={comments}
                    onChange={(e) => setComments(e.target.value)}
                    placeholder={`Enter your ${actionType} reason/notes...`}
                    className="mt-1"
                    rows={3}
                  />
                </div>

                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={() => setIsOverrideDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button
                    onClick={handleOverrideAction}
                    disabled={
                      loading || 
                      (actionType === 'reject' && !comments.trim()) ||
                      (actionType === 'reassign' && (!comments.trim() || !reassignTo))
                    }
                    variant={
                      actionType === 'approve' ? 'default' : 
                      actionType === 'reject' ? 'destructive' : 
                      'secondary'
                    }
                  >
                    {loading ? 'Processing...' : `${actionType === 'approve' ? 'Approve' : actionType === 'reject' ? 'Reject' : 'Reassign'} Request`}
                  </Button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Details Dialog */}
        <Dialog open={isDetailsDialogOpen} onOpenChange={setIsDetailsDialogOpen}>
          <DialogContent className="max-w-4xl">
            <DialogHeader>
              <DialogTitle>Leave Request Details</DialogTitle>
              <DialogDescription>
                Complete information and approval history
              </DialogDescription>
            </DialogHeader>

            {selectedRequest && (
              <div className="space-y-6">
                {/* Employee and Leave Info */}
                <div className="grid grid-cols-2 gap-6">
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg">Employee Information</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      <div>
                        <p className="text-sm font-medium">Name</p>
                        <p className="text-sm">{selectedRequest.profiles.full_name}</p>
                      </div>
                      <div>
                        <p className="text-sm font-medium">ID</p>
                        <p className="text-sm">{selectedRequest.profiles.user_id_custom}</p>
                      </div>
                      <div>
                        <p className="text-sm font-medium">Role</p>
                        <Badge variant="outline">{selectedRequest.profiles.role?.toUpperCase()}</Badge>
                      </div>
                      <div>
                        <p className="text-sm font-medium">Branch</p>
                        <Badge variant="outline">{selectedRequest.profiles.branch?.toUpperCase()}</Badge>
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg">Leave Information</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      <div>
                        <p className="text-sm font-medium">Type</p>
                        <p className="text-sm">{selectedRequest.leave_type}</p>
                      </div>
                      <div>
                        <p className="text-sm font-medium">Duration</p>
                        <p className="text-sm">
                          {formatDate(selectedRequest.start_date)} - {formatDate(selectedRequest.end_date)}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {calculateDays(selectedRequest.start_date, selectedRequest.end_date)} days
                        </p>
                      </div>
                      <div>
                        <p className="text-sm font-medium">Status</p>
                        {getStatusBadge(selectedRequest.status)}
                      </div>
                      <div>
                        <p className="text-sm font-medium">Applied</p>
                        <p className="text-sm">{formatDate(selectedRequest.created_at)}</p>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Reason */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Reason</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm">{selectedRequest.reason}</p>
                  </CardContent>
                </Card>

                {/* Approval History */}
                {selectedRequest.leave_request_history && selectedRequest.leave_request_history.length > 0 && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg">Approval History</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-3">
                        {selectedRequest.leave_request_history.map((history, index) => (
                          <div key={index} className="flex items-start gap-3 p-3 border rounded-lg">
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-1">
                                <Badge variant="outline" className="text-xs">
                                  {history.status.replace('_', ' ').toUpperCase()}
                                </Badge>
                                <span className="text-sm font-medium">
                                  {history.profiles?.full_name}
                                </span>
                                <span className="text-xs text-muted-foreground">
                                  ({history.profiles?.role?.toUpperCase()})
                                </span>
                              </div>
                              <p className="text-xs text-muted-foreground mb-1">
                                {formatDate(history.created_at)}
                              </p>
                              {history.comments && (
                                <p className="text-sm">{history.comments}</p>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Documents */}
                {selectedRequest.leave_documents && selectedRequest.leave_documents.length > 0 && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg">Attached Documents</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2">
                        {selectedRequest.leave_documents.map((doc, index) => (
                          <div key={index} className="flex items-center gap-2 p-2 border rounded">
                            <FileText className="h-4 w-4" />
                            <span className="text-sm">{doc.file_name}</span>
                            <Badge variant="outline" className="text-xs">{doc.document_type}</Badge>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </AppLayout>
  );
};

export default AdminLeaveOverride;
