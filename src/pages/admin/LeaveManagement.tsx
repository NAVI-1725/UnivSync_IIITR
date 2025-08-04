import React, { useState, useEffect } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/hooks/use-toast';
import { Calendar, CheckCircle, XCircle, Clock, Plus, Settings, Users, FileText, Edit, Trash2 } from 'lucide-react';

interface LeavePolicy {
  id: string;
  leave_type: string;
  role_type: string;
  max_days_per_year: number;
  max_days_per_month?: number;
  is_transferable: boolean;
  requires_document: boolean;
  approver_role: string;
  is_active: boolean;
  created_at: string;
}

interface LeaveStats {
  pending: number;
  approved_today: number;
  rejected_month: number;
  on_leave: number;
}

const LeaveManagement = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState<LeaveStats>({ pending: 0, approved_today: 0, rejected_month: 0, on_leave: 0 });
  const [policies, setPolicies] = useState<LeavePolicy[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCreatePolicyOpen, setIsCreatePolicyOpen] = useState(false);
  const [editingPolicy, setEditingPolicy] = useState<LeavePolicy | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [newPolicy, setNewPolicy] = useState({
    leave_type: '',
    role_type: '',
    max_days_per_year: 0,
    max_days_per_month: '',
    is_transferable: false,
    requires_document: false,
    approver_role: ''
  });

  useEffect(() => {
    if (user) {
      fetchStats();
      fetchPolicies();
    }
  }, [user]);

  const fetchStats = async () => {
    try {
      // Fetch pending requests
      const { data: pending } = await supabase
        .from('leave_requests')
        .select('id')
        .eq('status', 'pending');

      // Fetch approved today
      const today = new Date().toISOString().split('T')[0];
      const { data: approvedToday } = await supabase
        .from('leave_requests')
        .select('id')
        .eq('status', 'approved')
        .gte('created_at', `${today}T00:00:00Z`)
        .lt('created_at', `${today}T23:59:59Z`);

      // Fetch rejected this month
      const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString();
      const { data: rejectedMonth } = await supabase
        .from('leave_requests')
        .select('id')
        .eq('status', 'rejected')
        .gte('created_at', monthStart);

      // Fetch currently on leave
      const currentDate = new Date().toISOString().split('T')[0];
      const { data: onLeave } = await supabase
        .from('leave_requests')
        .select('id')
        .eq('status', 'approved')
        .lte('start_date', currentDate)
        .gte('end_date', currentDate);

      setStats({
        pending: pending?.length || 0,
        approved_today: approvedToday?.length || 0,
        rejected_month: rejectedMonth?.length || 0,
        on_leave: onLeave?.length || 0
      });
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  };

  const fetchPolicies = async () => {
    try {
      const { data, error } = await supabase
        .from('leave_policies')
        .select('*')
        .order('role_type', { ascending: true })
        .order('leave_type', { ascending: true });

      if (error) throw error;
      setPolicies(data || []);
    } catch (error) {
      console.error('Error fetching policies:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch leave policies',
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };

  const createOrUpdatePolicy = async () => {
    if (!newPolicy.leave_type || !newPolicy.role_type || !newPolicy.approver_role || newPolicy.max_days_per_year <= 0) {
      toast({
        title: 'Error',
        description: 'Please fill in all required fields',
        variant: 'destructive'
      });
      return;
    }

    setSubmitting(true);
    try {
      const policyData = {
        leave_type: newPolicy.leave_type,
        role_type: newPolicy.role_type as any,
        max_days_per_year: newPolicy.max_days_per_year,
        max_days_per_month: newPolicy.max_days_per_month ? parseInt(newPolicy.max_days_per_month) : null,
        is_transferable: newPolicy.is_transferable,
        requires_document: newPolicy.requires_document,
        approver_role: newPolicy.approver_role as any,
        created_by: user?.id
      };

      let error;
      if (editingPolicy) {
        const { error: updateError } = await supabase
          .from('leave_policies')
          .update(policyData)
          .eq('id', editingPolicy.id);
        error = updateError;
      } else {
        const { error: insertError } = await supabase
          .from('leave_policies')
          .insert(policyData);
        error = insertError;
      }

      if (error) throw error;

      toast({
        title: 'Success',
        description: `Leave policy ${editingPolicy ? 'updated' : 'created'} successfully`
      });

      setIsCreatePolicyOpen(false);
      setEditingPolicy(null);
      setNewPolicy({
        leave_type: '',
        role_type: '',
        max_days_per_year: 0,
        max_days_per_month: '',
        is_transferable: false,
        requires_document: false,
        approver_role: ''
      });
      
      fetchPolicies();
    } catch (error) {
      console.error('Error saving policy:', error);
      toast({
        title: 'Error',
        description: `Failed to ${editingPolicy ? 'update' : 'create'} leave policy`,
        variant: 'destructive'
      });
    } finally {
      setSubmitting(false);
    }
  };

  const togglePolicyStatus = async (policyId: string, isActive: boolean) => {
    try {
      const { error } = await supabase
        .from('leave_policies')
        .update({ is_active: !isActive })
        .eq('id', policyId);

      if (error) throw error;
      
      toast({
        title: 'Success',
        description: `Policy ${!isActive ? 'activated' : 'deactivated'} successfully`
      });
      
      fetchPolicies();
    } catch (error) {
      console.error('Error updating policy status:', error);
      toast({
        title: 'Error',
        description: 'Failed to update policy status',
        variant: 'destructive'
      });
    }
  };

  const editPolicy = (policy: LeavePolicy) => {
    setEditingPolicy(policy);
    setNewPolicy({
      leave_type: policy.leave_type,
      role_type: policy.role_type,
      max_days_per_year: policy.max_days_per_year,
      max_days_per_month: policy.max_days_per_month?.toString() || '',
      is_transferable: policy.is_transferable,
      requires_document: policy.requires_document,
      approver_role: policy.approver_role
    });
    setIsCreatePolicyOpen(true);
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Leave Management</h1>
          <p className="text-muted-foreground">
            Manage leave policies and track requests across the organization
          </p>
        </div>

        {/* Quick Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Pending Requests</CardTitle>
              <Clock className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.pending}</div>
              <p className="text-xs text-muted-foreground">Awaiting approval</p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Approved Today</CardTitle>
              <CheckCircle className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.approved_today}</div>
              <p className="text-xs text-muted-foreground">This month: {stats.approved_today * 20}</p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Rejected</CardTitle>
              <XCircle className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.rejected_month}</div>
              <p className="text-xs text-muted-foreground">This month</p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">On Leave</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.on_leave}</div>
              <p className="text-xs text-muted-foreground">Currently absent</p>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="policies" className="space-y-6">
          <TabsList>
            <TabsTrigger value="policies">Leave Policies</TabsTrigger>
            <TabsTrigger value="requests">All Requests</TabsTrigger>
          </TabsList>

          <TabsContent value="policies">
            <Card>
              <CardHeader>
                <div className="flex justify-between items-center">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Settings className="h-5 w-5" />
                      Leave Policies
                    </CardTitle>
                    <CardDescription>
                      Configure leave types, balances, and approval workflows for each role
                    </CardDescription>
                  </div>
                  
                  <Dialog open={isCreatePolicyOpen} onOpenChange={setIsCreatePolicyOpen}>
                    <DialogTrigger asChild>
                      <Button onClick={() => setEditingPolicy(null)}>
                        <Plus className="h-4 w-4 mr-2" />
                        Add Policy
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-2xl">
                      <DialogHeader>
                        <DialogTitle>
                          {editingPolicy ? 'Edit Leave Policy' : 'Create Leave Policy'}
                        </DialogTitle>
                        <DialogDescription>
                          Configure leave type settings for a specific role
                        </DialogDescription>
                      </DialogHeader>
                      
                      <div className="grid gap-6 py-4">
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label htmlFor="leave_type">Leave Type</Label>
                            <Select value={newPolicy.leave_type} onValueChange={(value) => setNewPolicy(prev => ({ ...prev, leave_type: value }))}>
                              <SelectTrigger>
                                <SelectValue placeholder="Select leave type" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="casual">Casual Leave</SelectItem>
                                <SelectItem value="medical">Medical Leave</SelectItem>
                                <SelectItem value="academic">Academic Leave</SelectItem>
                                <SelectItem value="earned">Earned Leave</SelectItem>
                                <SelectItem value="emergency">Emergency Leave</SelectItem>
                                <SelectItem value="maternity">Maternity Leave</SelectItem>
                                <SelectItem value="paternity">Paternity Leave</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>

                          <div className="space-y-2">
                            <Label htmlFor="role_type">Role Type</Label>
                            <Select value={newPolicy.role_type} onValueChange={(value) => setNewPolicy(prev => ({ ...prev, role_type: value }))}>
                              <SelectTrigger>
                                <SelectValue placeholder="Select role" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="student">Student</SelectItem>
                                <SelectItem value="faculty">Faculty</SelectItem>
                                <SelectItem value="staff">Staff</SelectItem>
                                <SelectItem value="hod">HOD</SelectItem>
                                <SelectItem value="dean">Dean</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label htmlFor="max_days_per_year">Max Days Per Year</Label>
                            <Input
                              id="max_days_per_year"
                              type="number"
                              min="1"
                              value={newPolicy.max_days_per_year}
                              onChange={(e) => setNewPolicy(prev => ({ ...prev, max_days_per_year: parseInt(e.target.value) || 0 }))}
                            />
                          </div>

                          <div className="space-y-2">
                            <Label htmlFor="max_days_per_month">Max Days Per Month (Optional)</Label>
                            <Input
                              id="max_days_per_month"
                              type="number"
                              min="1"
                              value={newPolicy.max_days_per_month}
                              onChange={(e) => setNewPolicy(prev => ({ ...prev, max_days_per_month: e.target.value }))}
                            />
                          </div>
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="approver_role">Approver Role</Label>
                          <Select value={newPolicy.approver_role} onValueChange={(value) => setNewPolicy(prev => ({ ...prev, approver_role: value }))}>
                            <SelectTrigger>
                              <SelectValue placeholder="Select approver role" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="faculty">Faculty Advisor</SelectItem>
                              <SelectItem value="hod">Head of Department</SelectItem>
                              <SelectItem value="dean">Dean</SelectItem>
                              <SelectItem value="admin">Admin</SelectItem>
                              <SelectItem value="sub_admin">Sub Admin</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="grid grid-cols-2 gap-6">
                          <div className="flex items-center space-x-2">
                            <Switch
                              id="is_transferable"
                              checked={newPolicy.is_transferable}
                              onCheckedChange={(checked) => setNewPolicy(prev => ({ ...prev, is_transferable: checked }))}
                            />
                            <Label htmlFor="is_transferable">Transferable</Label>
                          </div>

                          <div className="flex items-center space-x-2">
                            <Switch
                              id="requires_document"
                              checked={newPolicy.requires_document}
                              onCheckedChange={(checked) => setNewPolicy(prev => ({ ...prev, requires_document: checked }))}
                            />
                            <Label htmlFor="requires_document">Requires Document</Label>
                          </div>
                        </div>
                      </div>
                      
                      <DialogFooter>
                        <Button variant="outline" onClick={() => setIsCreatePolicyOpen(false)}>
                          Cancel
                        </Button>
                        <Button onClick={createOrUpdatePolicy} disabled={submitting}>
                          {submitting ? 'Saving...' : editingPolicy ? 'Update Policy' : 'Create Policy'}
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                </div>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="text-center py-8">Loading policies...</div>
                ) : policies.length === 0 ? (
                  <div className="text-center py-8">
                    <Settings className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                    <h3 className="text-lg font-semibold mb-2">No Leave Policies</h3>
                    <p className="text-muted-foreground">Create your first leave policy to get started</p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Leave Type</TableHead>
                        <TableHead>Role</TableHead>
                        <TableHead>Max Days/Year</TableHead>
                        <TableHead>Max Days/Month</TableHead>
                        <TableHead>Approver</TableHead>
                        <TableHead>Features</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {policies.map((policy) => (
                        <TableRow key={policy.id}>
                          <TableCell>
                            <div className="font-medium">
                              {policy.leave_type.replace('_', ' ').toUpperCase()}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">
                              {policy.role_type.replace('_', ' ').toUpperCase()}
                            </Badge>
                          </TableCell>
                          <TableCell>{policy.max_days_per_year}</TableCell>
                          <TableCell>{policy.max_days_per_month || 'No limit'}</TableCell>
                          <TableCell>
                            <div className="text-sm">
                              {policy.approver_role.replace('_', ' ').toUpperCase()}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex gap-1">
                              {policy.is_transferable && (
                                <Badge variant="secondary" className="text-xs">Transferable</Badge>
                              )}
                              {policy.requires_document && (
                                <Badge variant="secondary" className="text-xs">
                                  <FileText className="h-3 w-3 mr-1" />
                                  Doc Required
                                </Badge>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center space-x-2">
                              <Switch
                                checked={policy.is_active}
                                onCheckedChange={() => togglePolicyStatus(policy.id, policy.is_active)}
                              />
                              <span className="text-sm text-muted-foreground">
                                {policy.is_active ? 'Active' : 'Inactive'}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => editPolicy(policy)}
                              >
                                <Edit className="h-4 w-4" />
                              </Button>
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

          <TabsContent value="requests">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Calendar className="h-5 w-5" />
                  All Leave Requests
                </CardTitle>
                <CardDescription>
                  View and manage all leave requests across the organization
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-center py-8">
                  <Calendar className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">Leave Requests View</h3>
                  <p className="text-muted-foreground mb-4">
                    This section will show all leave requests with advanced filtering options
                  </p>
                  <div className="space-y-2 text-sm text-muted-foreground">
                    <p>• Filter by status, role, date range</p>
                    <p>• Bulk approval/rejection capabilities</p>
                    <p>• Export functionality</p>
                    <p>• Advanced search and sorting</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
};

export default LeaveManagement;