import React, { useState, useEffect } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/hooks/use-toast';
import { 
  Users, 
  BookOpen, 
  Clock, 
  CheckCircle, 
  XCircle, 
  AlertCircle,
  TrendingUp,
  GraduationCap,
  Calendar,
  Award,
  UserCheck,
  FileCheck,
  Send
} from 'lucide-react';

interface AssignedBatch {
  branch: string;
  joining_year: number;
  student_count: number;
  assigned_at: string;
}

interface StudentRegistration {
  id: string;
  student_id: string;
  status: string;
  registration_date: string;
  course_count: number;
  profiles: {
    full_name: string;
    user_id_custom: string;
    branch: string;
    joining_year: number;
  };
}

interface BatchStats {
  total_students: number;
  registered_students: number;
  pending_approvals: number;
  approved_registrations: number;
  rejected_registrations: number;
}

const FacultyAdvisorDashboard = () => {
  const { user } = useAuth();
  const [assignedBatches, setAssignedBatches] = useState<AssignedBatch[]>([]);
  const [selectedBatch, setSelectedBatch] = useState<AssignedBatch | null>(null);
  const [registrations, setRegistrations] = useState<StudentRegistration[]>([]);
  const [batchStats, setBatchStats] = useState<BatchStats>({
    total_students: 0,
    registered_students: 0,
    pending_approvals: 0,
    approved_registrations: 0,
    rejected_registrations: 0
  });
  const [loading, setLoading] = useState(true);
  
  // Action modal state
  const [actionDialog, setActionDialog] = useState<{
    isOpen: boolean;
    registration: StudentRegistration | null;
    action: 'approve' | 'reject';
    comments: string;
  }>({
    isOpen: false,
    registration: null,
    action: 'approve',
    comments: ''
  });

  useEffect(() => {
    if (user) {
      fetchAssignedBatches();
    }
  }, [user]);

  useEffect(() => {
    if (selectedBatch) {
      fetchBatchRegistrations();
      fetchBatchStats();
    }
  }, [selectedBatch]);

  const fetchAssignedBatches = async () => {
    try {
      const { data, error } = await supabase
        .from('faculty_advisor_assignments')
        .select('branch, joining_year, assigned_at')
        .eq('faculty_id', user?.id)
        .eq('is_active', true);

      if (error) throw error;

      // Get student counts for each batch
      const batchesWithCounts = await Promise.all(
        (data || []).map(async (batch) => {
          const { count } = await supabase
            .from('profiles')
            .select('*', { count: 'exact', head: true })
            .eq('role', 'student')
            .eq('branch', batch.branch as any)
            .eq('joining_year', batch.joining_year)
            .eq('is_alumni', false);

          return {
            ...batch,
            student_count: count || 0
          };
        })
      );

      setAssignedBatches(batchesWithCounts);
      if (batchesWithCounts.length > 0) {
        setSelectedBatch(batchesWithCounts[0]);
      }
    } catch (error) {
      console.error('Error fetching assigned batches:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch assigned batches',
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchBatchRegistrations = async () => {
    if (!selectedBatch) return;

    try {
      // Get current active session
      const { data: sessions, error: sessionError } = await supabase
        .from('registration_sessions')
        .select('id')
        .eq('status', 'active')
        .contains('target_joining_years', [selectedBatch.joining_year])
        .contains('branches', [selectedBatch.branch])
        .limit(1);

      if (sessionError) throw sessionError;

      if (!sessions || sessions.length === 0) {
        setRegistrations([]);
        return;
      }

      const sessionId = sessions[0].id;

      // Get registrations for this batch
      const { data, error } = await supabase
        .from('course_registrations')
        .select(`
          id,
          student_id,
          status,
          registration_date,
          profiles:student_id (
            full_name,
            user_id_custom,
            branch,
            joining_year
          )
        `)
        .eq('session_id', sessionId)
        .eq('status', 'pending'); // Only pending approvals for FA

      if (error) throw error;

      // Group by student and count courses
      const studentRegistrations = new Map();
      data?.forEach(reg => {
        const studentId = reg.student_id;
        if (!studentRegistrations.has(studentId)) {
          studentRegistrations.set(studentId, {
            ...reg,
            course_count: 1
          });
        } else {
          const existing = studentRegistrations.get(studentId);
          existing.course_count += 1;
        }
      });

      const processedRegistrations = Array.from(studentRegistrations.values())
        .filter(reg => 
          reg.profiles?.branch === selectedBatch.branch && 
          reg.profiles?.joining_year === selectedBatch.joining_year
        );

      setRegistrations(processedRegistrations);

    } catch (error) {
      console.error('Error fetching batch registrations:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch registration data',
        variant: 'destructive'
      });
    }
  };

  const fetchBatchStats = async () => {
    if (!selectedBatch) return;

    try {
      // Get total students in batch
      const { count: totalStudents } = await supabase
        .from('profiles')
        .select('*', { count: 'exact', head: true })
        .eq('role', 'student')
        .eq('branch', selectedBatch.branch as any)
        .eq('joining_year', selectedBatch.joining_year)
        .eq('is_alumni', false);

      // Get current session
      const { data: sessions } = await supabase
        .from('registration_sessions')
        .select('id')
        .eq('status', 'active')
        .contains('target_joining_years', [selectedBatch.joining_year])
        .contains('branches', [selectedBatch.branch])
        .limit(1);

      if (!sessions || sessions.length === 0) {
        setBatchStats({
          total_students: totalStudents || 0,
          registered_students: 0,
          pending_approvals: 0,
          approved_registrations: 0,
          rejected_registrations: 0
        });
        return;
      }

      const sessionId = sessions[0].id;

      // Get all registrations for this batch
      const { data: allRegistrations } = await supabase
        .from('course_registrations')
        .select(`
          student_id,
          status,
          profiles:student_id (branch, joining_year)
        `)
        .eq('session_id', sessionId);

      const batchRegistrations = allRegistrations?.filter((reg: any) => 
        reg.profiles?.branch === selectedBatch.branch && 
        reg.profiles?.joining_year === selectedBatch.joining_year
      ) || [];

      // Group by student
      const uniqueStudents = new Map();
      batchRegistrations.forEach(reg => {
        if (!uniqueStudents.has(reg.student_id)) {
          uniqueStudents.set(reg.student_id, reg.status);
        }
      });

      const registeredStudents = uniqueStudents.size;
      const statusCounts = Array.from(uniqueStudents.values()).reduce((acc, status) => {
        acc[status] = (acc[status] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      setBatchStats({
        total_students: totalStudents || 0,
        registered_students: registeredStudents,
        pending_approvals: statusCounts.pending || 0,
        approved_registrations: (statusCounts.fa_approved || 0) + (statusCounts.hod_approved || 0),
        rejected_registrations: statusCounts.rejected || 0
      });

    } catch (error) {
      console.error('Error fetching batch stats:', error);
    }
  };

  const handleApprovalAction = async () => {
    if (!actionDialog.registration) return;

    try {
      const { error } = await supabase
        .from('course_registrations')
        .update({
          status: actionDialog.action === 'approve' ? 'fa_approved' : 'rejected',
          fa_approved_by: actionDialog.action === 'approve' ? user?.id : null,
          fa_approved_at: actionDialog.action === 'approve' ? new Date().toISOString() : null,
          rejection_reason: actionDialog.action === 'reject' ? actionDialog.comments : null
        })
        .eq('student_id', actionDialog.registration.student_id)
        .eq('status', 'pending');

      if (error) throw error;

      toast({
        title: 'Success',
        description: `Registration ${actionDialog.action === 'approve' ? 'approved' : 'rejected'} successfully`,
      });

      setActionDialog({
        isOpen: false,
        registration: null,
        action: 'approve',
        comments: ''
      });

      // Refresh data
      fetchBatchRegistrations();
      fetchBatchStats();

    } catch (error) {
      console.error('Error updating registration:', error);
      toast({
        title: 'Error',
        description: 'Failed to update registration',
        variant: 'destructive'
      });
    }
  };

  const getStatusBadge = (status: string) => {
    const variants = {
      'pending': { variant: 'secondary' as const, label: 'Pending', icon: Clock },
      'fa_approved': { variant: 'default' as const, label: 'Approved', icon: CheckCircle },
      'hod_approved': { variant: 'default' as const, label: 'Final Approved', icon: CheckCircle },
      'rejected': { variant: 'destructive' as const, label: 'Rejected', icon: XCircle }
    };
    
    const config = variants[status as keyof typeof variants] || variants.pending;
    const IconComponent = config.icon;
    
    return (
      <Badge variant={config.variant} className="flex items-center gap-1">
        <IconComponent className="h-3 w-3" />
        {config.label}
      </Badge>
    );
  };

  if (loading) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center h-96">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary"></div>
        </div>
      </AppLayout>
    );
  }

  if (assignedBatches.length === 0) {
    return (
      <AppLayout>
        <div className="space-y-6">
          <div className="text-center py-12">
            <Users className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-xl font-semibold mb-2">No Assigned Batches</h3>
            <p className="text-muted-foreground max-w-md mx-auto">
              You haven't been assigned as a faculty advisor to any student batches yet. 
              Please contact the administration for batch assignments.
            </p>
          </div>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Faculty Advisor Dashboard</h1>
          <p className="text-muted-foreground">
            Manage course registrations for your assigned student batches
          </p>
        </div>

        {/* Batch Selector */}
        <Card>
          <CardHeader>
            <CardTitle>Assigned Batches</CardTitle>
            <CardDescription>Select a batch to view course registration details</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {assignedBatches.map((batch) => (
                <Card 
                  key={`${batch.branch}-${batch.joining_year}`}
                  className={`cursor-pointer transition-colors ${
                    selectedBatch?.branch === batch.branch && selectedBatch?.joining_year === batch.joining_year 
                      ? 'ring-2 ring-primary border-primary' 
                      : 'hover:border-primary/50'
                  }`}
                  onClick={() => setSelectedBatch(batch)}
                >
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between mb-2">
                      <Badge variant="outline" className="text-sm">
                        {batch.branch.toUpperCase()} - {batch.joining_year}
                      </Badge>
                      <Users className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <p className="text-2xl font-bold">{batch.student_count}</p>
                    <p className="text-sm text-muted-foreground">Students</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Assigned: {new Date(batch.assigned_at).toLocaleDateString()}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </CardContent>
        </Card>

        {selectedBatch && (
          <>
            {/* Statistics Overview */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Students</CardTitle>
                  <Users className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{batchStats.total_students}</div>
                  <p className="text-xs text-muted-foreground">
                    {selectedBatch.branch.toUpperCase()} - {selectedBatch.joining_year}
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Registered</CardTitle>
                  <UserCheck className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-success">{batchStats.registered_students}</div>
                  <p className="text-xs text-muted-foreground">
                    {batchStats.total_students > 0 
                      ? `${((batchStats.registered_students / batchStats.total_students) * 100).toFixed(1)}%`
                      : '0%'
                    } completion
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Pending Approval</CardTitle>
                  <Clock className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-warning">{batchStats.pending_approvals}</div>
                  <p className="text-xs text-muted-foreground">
                    Awaiting your review
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Approved</CardTitle>
                  <CheckCircle className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-success">{batchStats.approved_registrations}</div>
                  <p className="text-xs text-muted-foreground">
                    Ready for HOD review
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Rejected</CardTitle>
                  <XCircle className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-destructive">{batchStats.rejected_registrations}</div>
                  <p className="text-xs text-muted-foreground">
                    Need revision
                  </p>
                </CardContent>
              </Card>
            </div>

            {/* Pending Approvals */}
            <Card>
              <CardHeader>
                <CardTitle>Pending Course Registration Approvals</CardTitle>
                <CardDescription>
                  Review and approve course registrations for {selectedBatch.branch.toUpperCase()} - {selectedBatch.joining_year} students
                </CardDescription>
              </CardHeader>
              <CardContent>
                {registrations.length === 0 ? (
                  <div className="text-center py-8">
                    <FileCheck className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                    <h3 className="text-lg font-semibold mb-2">No Pending Approvals</h3>
                    <p className="text-muted-foreground">
                      All course registrations for this batch have been processed.
                    </p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Student</TableHead>
                        <TableHead>Courses</TableHead>
                        <TableHead>Registration Date</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {registrations.map((registration) => (
                        <TableRow key={registration.id}>
                          <TableCell>
                            <div>
                              <div className="font-medium">{registration.profiles?.full_name}</div>
                              <div className="text-sm text-muted-foreground">
                                {registration.profiles?.user_id_custom}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">
                              {registration.course_count} courses
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {new Date(registration.registration_date).toLocaleDateString()}
                          </TableCell>
                          <TableCell>
                            {getStatusBadge(registration.status)}
                          </TableCell>
                          <TableCell>
                            <div className="flex gap-2">
                              <Button
                                size="sm"
                                onClick={() => setActionDialog({
                                  isOpen: true,
                                  registration,
                                  action: 'approve',
                                  comments: ''
                                })}
                              >
                                <CheckCircle className="h-4 w-4 mr-1" />
                                Approve
                              </Button>
                              <Button
                                size="sm"
                                variant="destructive"
                                onClick={() => setActionDialog({
                                  isOpen: true,
                                  registration,
                                  action: 'reject',
                                  comments: ''
                                })}
                              >
                                <XCircle className="h-4 w-4 mr-1" />
                                Reject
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

            {/* Action Dialog */}
            <Dialog open={actionDialog.isOpen} onOpenChange={(open) => 
              setActionDialog(prev => ({ ...prev, isOpen: open }))
            }>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>
                    {actionDialog.action === 'approve' ? 'Approve' : 'Reject'} Course Registration
                  </DialogTitle>
                  <DialogDescription>
                    {actionDialog.action === 'approve' 
                      ? 'Approve this student\'s course registration'
                      : 'Reject this registration and provide feedback'
                    }
                  </DialogDescription>
                </DialogHeader>
                
                {actionDialog.registration && (
                  <div className="space-y-4">
                    <div className="p-4 bg-muted/50 rounded-lg">
                      <h4 className="font-medium">{actionDialog.registration.profiles?.full_name}</h4>
                      <p className="text-sm text-muted-foreground">
                        {actionDialog.registration.profiles?.user_id_custom}
                      </p>
                      <p className="text-sm">
                        {actionDialog.registration.course_count} courses selected
                      </p>
                    </div>
                    
                    {actionDialog.action === 'reject' && (
                      <div>
                        <Label htmlFor="comments">Rejection Reason</Label>
                        <Textarea
                          id="comments"
                          value={actionDialog.comments}
                          onChange={(e) => setActionDialog(prev => ({
                            ...prev,
                            comments: e.target.value
                          }))}
                          placeholder="Please provide a clear reason for rejection..."
                          rows={4}
                        />
                      </div>
                    )}
                    
                    <div className="flex justify-end gap-2">
                      <Button 
                        variant="outline" 
                        onClick={() => setActionDialog(prev => ({ ...prev, isOpen: false }))}
                      >
                        Cancel
                      </Button>
                      <Button 
                        onClick={handleApprovalAction}
                        variant={actionDialog.action === 'approve' ? 'default' : 'destructive'}
                      >
                        {actionDialog.action === 'approve' ? 'Approve' : 'Reject'}
                      </Button>
                    </div>
                  </div>
                )}
              </DialogContent>
            </Dialog>
          </>
        )}
      </div>
    </AppLayout>
  );
};

export default FacultyAdvisorDashboard;