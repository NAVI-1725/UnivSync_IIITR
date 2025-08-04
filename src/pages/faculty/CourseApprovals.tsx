import React, { useState, useEffect } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/hooks/use-toast';
import { FileCheck, Clock, CheckCircle, XCircle, Users, BookOpen, Eye } from 'lucide-react';

interface CourseRegistration {
  id: string;
  student_id: string;
  course_id: string;
  status: string;
  registration_date: string;
  profiles: any;
  courses: any;
}

const CourseApprovals = () => {
  const { user } = useAuth();
  const [registrations, setRegistrations] = useState<CourseRegistration[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionDialog, setActionDialog] = useState<{
    isOpen: boolean;
    registration: CourseRegistration | null;
    action: 'approve' | 'reject';
  }>({
    isOpen: false,
    registration: null,
    action: 'approve'
  });
  const [comments, setComments] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user) {
      fetchPendingRegistrations();
    }
  }, [user]);

  const fetchPendingRegistrations = async () => {
    try {
      const { data, error } = await supabase
        .from('course_registrations')
        .select(`
          *,
          profiles:student_id (full_name, user_id_custom, email),
          courses:course_id (course_name, course_code, credits)
        `)
        .eq('status', 'pending')
        .order('registration_date', { ascending: false });

      if (error) throw error;
      setRegistrations(data || []);
    } catch (error) {
      console.error('Error fetching registrations:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch course registrations',
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };

  const handleAction = async () => {
    if (!actionDialog.registration) return;

    setSubmitting(true);

    try {
      const { error } = await supabase
        .from('course_registrations')
        .update({
          status: actionDialog.action === 'approve' ? 'fa_approved' : 'rejected',
          fa_approved_by: actionDialog.action === 'approve' ? user?.id : null,
          fa_approved_at: actionDialog.action === 'approve' ? new Date().toISOString() : null,
          rejection_reason: actionDialog.action === 'reject' ? comments : null
        })
        .eq('id', actionDialog.registration.id);

      if (error) throw error;

      toast({
        title: 'Success',
        description: `Registration ${actionDialog.action === 'approve' ? 'approved' : 'rejected'} successfully`,
      });

      setActionDialog({ isOpen: false, registration: null, action: 'approve' });
      setComments('');
      fetchPendingRegistrations();
    } catch (error) {
      console.error('Error updating registration:', error);
      toast({
        title: 'Error',
        description: 'Failed to update registration',
        variant: 'destructive'
      });
    } finally {
      setSubmitting(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const config = {
      pending: { variant: 'secondary' as const, label: 'Pending FA' },
      fa_approved: { variant: 'default' as const, label: 'FA Approved' },
      hod_approved: { variant: 'default' as const, label: 'HOD Approved' },
      rejected: { variant: 'destructive' as const, label: 'Rejected' }
    };
    
    const { variant, label } = config[status as keyof typeof config] || config.pending;
    return <Badge variant={variant}>{label}</Badge>;
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Course Approvals</h1>
          <p className="text-muted-foreground">
            Review and approve student course registrations
          </p>
        </div>

        {/* Quick Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Pending Approvals</CardTitle>
              <Clock className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">12</div>
              <p className="text-xs text-muted-foreground">Awaiting your review</p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Approved Today</CardTitle>
              <CheckCircle className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">8</div>
              <p className="text-xs text-muted-foreground">This week: 24</p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Rejected</CardTitle>
              <XCircle className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">2</div>
              <p className="text-xs text-muted-foreground">This week</p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Students</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">156</div>
              <p className="text-xs text-muted-foreground">In your courses</p>
            </CardContent>
          </Card>
        </div>

        {/* Approval Workflow */}
        <Card>
          <CardHeader>
            <CardTitle>Approval Workflow</CardTitle>
            <CardDescription>Understanding the course registration approval process</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="text-center p-4 border rounded-lg">
                <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-3">
                  <Users className="h-6 w-6 text-blue-600" />
                </div>
                <h3 className="font-medium mb-2">1. Student Applies</h3>
                <p className="text-sm text-muted-foreground">
                  Student submits course registration request
                </p>
              </div>
              
              <div className="text-center p-4 border rounded-lg bg-primary/5">
                <div className="w-12 h-12 bg-primary/20 rounded-full flex items-center justify-center mx-auto mb-3">
                  <FileCheck className="h-6 w-6 text-primary" />
                </div>
                <h3 className="font-medium mb-2">2. Faculty Review</h3>
                <p className="text-sm text-muted-foreground">
                  You review and approve/reject the request
                </p>
              </div>
              
              <div className="text-center p-4 border rounded-lg">
                <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-3">
                  <CheckCircle className="h-6 w-6 text-green-600" />
                </div>
                <h3 className="font-medium mb-2">3. HoD Approval</h3>
                <p className="text-sm text-muted-foreground">
                  Final approval from Head of Department
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Pending Course Registrations</CardTitle>
            <CardDescription>Review and approve student course registrations</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="text-center py-8">Loading...</div>
            ) : registrations.length === 0 ? (
              <div className="text-center py-8">
                <FileCheck className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-semibold mb-2">No Pending Registrations</h3>
                <p className="text-muted-foreground">All course registrations have been processed</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student</TableHead>
                    <TableHead>Course</TableHead>
                    <TableHead>Registration Date</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {registrations.map((registration) => (
                    <TableRow key={registration.id}>
                      <TableCell>
                        <div className="font-medium">{registration.profiles?.full_name || 'N/A'}</div>
                        <div className="text-sm text-muted-foreground">{registration.profiles?.user_id_custom || 'N/A'}</div>
                      </TableCell>
                      <TableCell>
                        <div className="font-medium">{registration.courses?.course_name || 'N/A'}</div>
                        <div className="text-sm text-muted-foreground">{registration.courses?.course_code || 'N/A'}</div>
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
                              action: 'approve'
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
                              action: 'reject'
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
        <Dialog open={actionDialog.isOpen} onOpenChange={(open) => setActionDialog(prev => ({ ...prev, isOpen: open }))}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {actionDialog.action === 'approve' ? 'Approve' : 'Reject'} Registration
              </DialogTitle>
              <DialogDescription>
                {actionDialog.action === 'approve' 
                  ? 'Approve this course registration request'
                  : 'Provide a reason for rejecting this registration'
                }
              </DialogDescription>
            </DialogHeader>
            
            {actionDialog.action === 'reject' && (
              <div className="grid gap-2">
                <Label htmlFor="comments">Rejection Reason</Label>
                <Textarea
                  id="comments"
                  value={comments}
                  onChange={(e) => setComments(e.target.value)}
                  placeholder="Please provide a reason for rejection"
                  rows={3}
                />
              </div>
            )}
            
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setActionDialog({ isOpen: false, registration: null, action: 'approve' })}>
                Cancel
              </Button>
              <Button onClick={handleAction} disabled={submitting}>
                {submitting ? 'Processing...' : (actionDialog.action === 'approve' ? 'Approve' : 'Reject')}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </AppLayout>
  );
};

export default CourseApprovals;