import React, { useState, useEffect } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/hooks/use-toast';
import { useYearLogic } from '@/hooks/useYearLogic';
import { CheckCircle, XCircle, Clock, Settings, BookOpen, Users, Calendar, Target } from 'lucide-react';

interface CourseProposal {
  id: string;
  session_id: string;
  course_id: string;
  course_type: string;
  max_enrollment: number;
  assigned_faculty: string[];
  status: string;
  created_at: string;
  rejection_reason?: string;
  courses: {
    course_code: string;
    course_name: string;
    credits: number;
    branch: string;
  };
  registration_sessions: {
    session_name: string;
    target_joining_years: number[];
    branches: string[];
  };
}

interface CreditLimits {
  min_total_credits: number;
  max_total_credits: number;
  min_branch_credits: number;
  min_free_elective_credits: number;
  min_liberal_arts_credits: number;
}

const CourseProposalReview = () => {
  const { user, userProfile } = useAuth();
  const { getYearBatch } = useYearLogic();
  const [proposals, setProposals] = useState<CourseProposal[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionDialog, setActionDialog] = useState<{
    isOpen: boolean;
    proposal: CourseProposal | null;
    action: 'approve' | 'reject' | 'publish';
  }>({
    isOpen: false,
    proposal: null,
    action: 'approve'
  });
  const [publishDialog, setPublishDialog] = useState({
    isOpen: false,
    sessionId: '',
    autoApproval: false,
    creditLimits: {
      min_total_credits: 18,
      max_total_credits: 24,
      min_branch_credits: 12,
      min_free_elective_credits: 3,
      min_liberal_arts_credits: 3
    } as CreditLimits
  });
  const [comments, setComments] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user) {
      fetchProposals();
    }
  }, [user]);

  const fetchProposals = async () => {
    try {
      const { data, error } = await supabase
        .from('session_course_proposals')
        .select(`
          *,
          courses (course_code, course_name, credits, branch),
          registration_sessions (session_name, target_joining_years, branches)
        `)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setProposals(data || []);
    } catch (error) {
      console.error('Error fetching proposals:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch course proposals',
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };

  const handleApproveReject = async () => {
    if (!actionDialog.proposal) return;

    setSubmitting(true);
    try {
      const { error } = await supabase
        .from('session_course_proposals')
        .update({
          status: actionDialog.action === 'approve' ? 'fa_approved' : 'rejected',
          fa_approved_by: actionDialog.action === 'approve' ? user?.id : null,
          fa_approved_at: actionDialog.action === 'approve' ? new Date().toISOString() : null,
          rejection_reason: actionDialog.action === 'reject' ? comments : null
        })
        .eq('id', actionDialog.proposal.id);

      if (error) throw error;

      toast({
        title: 'Success',
        description: `Course proposal ${actionDialog.action}d successfully`,
      });

      setActionDialog({ isOpen: false, proposal: null, action: 'approve' });
      setComments('');
      fetchProposals();
    } catch (error) {
      console.error('Error updating proposal:', error);
      toast({
        title: 'Error',
        description: 'Failed to update proposal',
        variant: 'destructive'
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handlePublishSession = async () => {
    if (!publishDialog.sessionId) return;

    setSubmitting(true);
    try {
      // Set credit limits
      await supabase
        .from('session_credit_limits')
        .upsert({
          session_id: publishDialog.sessionId,
          ...publishDialog.creditLimits,
          set_by: user?.id
        });

      // Update approved proposals to published
      const { error: updateError } = await supabase
        .from('session_course_proposals')
        .update({ status: 'published' })
        .eq('session_id', publishDialog.sessionId)
        .eq('status', 'fa_approved');

      if (updateError) throw updateError;

      // Create session_courses entries for published proposals
      const { data: publishedProposals, error: fetchError } = await supabase
        .from('session_course_proposals')
        .select('*')
        .eq('session_id', publishDialog.sessionId)
        .eq('status', 'published');

      if (fetchError) throw fetchError;

      if (publishedProposals) {
        const sessionCourses = publishedProposals.map(proposal => ({
          session_id: proposal.session_id,
          course_id: proposal.course_id,
          course_type: proposal.course_type,
          max_enrollment: proposal.max_enrollment,
          assigned_faculty: proposal.assigned_faculty,
          proposal_id: proposal.id
        }));

        await supabase
          .from('session_courses')
          .upsert(sessionCourses);
      }

      // Update session status to active
      await supabase
        .from('registration_sessions')
        .update({ 
          status: 'active',
          // Set auto-approval mode in metadata
          // This would need to be implemented in the registration logic
        })
        .eq('id', publishDialog.sessionId);

      toast({
        title: 'Success',
        description: 'Course session published successfully. Students can now register.',
      });

      setPublishDialog(prev => ({ ...prev, isOpen: false }));
      fetchProposals();
    } catch (error) {
      console.error('Error publishing session:', error);
      toast({
        title: 'Error',
        description: 'Failed to publish course session',
        variant: 'destructive'
      });
    } finally {
      setSubmitting(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const variants: { [key: string]: string } = {
      'pending': 'bg-yellow-100 text-yellow-800',
      'fa_approved': 'bg-blue-100 text-blue-800',
      'published': 'bg-green-100 text-green-800',
      'rejected': 'bg-red-100 text-red-800'
    };

    return (
      <Badge className={variants[status] || 'bg-gray-100 text-gray-800'}>
        {status.replace('_', ' ').toUpperCase()}
      </Badge>
    );
  };

  const getBranchBadgeColor = (branch: string) => {
    const colors: { [key: string]: string } = {
      'cs': 'bg-blue-100 text-blue-800',
      'ece': 'bg-green-100 text-green-800',
      'ee': 'bg-yellow-100 text-yellow-800',
      'me': 'bg-purple-100 text-purple-800',
      'ce': 'bg-red-100 text-red-800',
      'it': 'bg-indigo-100 text-indigo-800',
      'bt': 'bg-pink-100 text-pink-800',
      'ch': 'bg-cyan-100 text-cyan-800'
    };
    return colors[branch] || 'bg-gray-100 text-gray-800';
  };

  const getSessionsForPublish = () => {
    const sessions = new Map();
    proposals.forEach(proposal => {
      if (proposal.status === 'fa_approved' && proposal.registration_sessions) {
        sessions.set(proposal.session_id, proposal.registration_sessions);
      }
    });
    return Array.from(sessions, ([id, session]) => ({ id, ...session }));
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Course Proposal Review</h1>
            <p className="text-muted-foreground">
              Review course proposals and set registration parameters
            </p>
          </div>
          
          {getSessionsForPublish().length > 0 && (
            <Button onClick={() => setPublishDialog(prev => ({ ...prev, isOpen: true }))}>
              <Calendar className="h-4 w-4 mr-2" />
              Publish Sessions
            </Button>
          )}
        </div>

        {/* Quick Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Pending Review</CardTitle>
              <Clock className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {proposals.filter(p => p.status === 'pending').length}
              </div>
              <p className="text-xs text-muted-foreground">Awaiting approval</p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Approved</CardTitle>
              <CheckCircle className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {proposals.filter(p => p.status === 'fa_approved').length}
              </div>
              <p className="text-xs text-muted-foreground">Ready to publish</p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Published</CardTitle>
              <BookOpen className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {proposals.filter(p => p.status === 'published').length}
              </div>
              <p className="text-xs text-muted-foreground">Available for registration</p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Rejected</CardTitle>
              <XCircle className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {proposals.filter(p => p.status === 'rejected').length}
              </div>
              <p className="text-xs text-muted-foreground">This period</p>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Course Proposals</CardTitle>
            <CardDescription>
              Review and approve course proposals from administrators
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
              </div>
            ) : proposals.length === 0 ? (
              <div className="text-center py-8">
                <BookOpen className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-semibold mb-2">No Course Proposals</h3>
                <p className="text-muted-foreground">No course proposals available for review</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Course</TableHead>
                    <TableHead>Session</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Branch</TableHead>
                    <TableHead>Max Enrollment</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {proposals.map((proposal) => (
                    <TableRow key={proposal.id}>
                      <TableCell>
                        <div className="font-medium">{proposal.courses.course_name}</div>
                        <div className="text-sm text-muted-foreground font-mono">
                          {proposal.courses.course_code} • {proposal.courses.credits} credits
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="font-medium">{proposal.registration_sessions.session_name}</div>
                        <div className="text-sm text-muted-foreground">
                          Years: {proposal.registration_sessions.target_joining_years.map(year => getYearBatch(year, 'general')).join(', ')}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {proposal.course_type.replace('_', ' ')}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge className={getBranchBadgeColor(proposal.courses.branch)}>
                          {proposal.courses.branch?.toUpperCase()}
                        </Badge>
                      </TableCell>
                      <TableCell>{proposal.max_enrollment || 'No limit'}</TableCell>
                      <TableCell>{getStatusBadge(proposal.status)}</TableCell>
                      <TableCell>
                        {proposal.status === 'pending' && (
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              onClick={() => setActionDialog({
                                isOpen: true,
                                proposal,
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
                                proposal,
                                action: 'reject'
                              })}
                            >
                              <XCircle className="h-4 w-4 mr-1" />
                              Reject
                            </Button>
                          </div>
                        )}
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
                {actionDialog.action === 'approve' ? 'Approve' : 'Reject'} Course Proposal
              </DialogTitle>
              <DialogDescription>
                {actionDialog.action === 'approve' 
                  ? 'Approve this course proposal for the session'
                  : 'Provide a reason for rejecting this proposal'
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
              <Button variant="outline" onClick={() => setActionDialog({ isOpen: false, proposal: null, action: 'approve' })}>
                Cancel
              </Button>
              <Button onClick={handleApproveReject} disabled={submitting}>
                {submitting ? 'Processing...' : (actionDialog.action === 'approve' ? 'Approve' : 'Reject')}
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Publish Dialog */}
        <Dialog open={publishDialog.isOpen} onOpenChange={(open) => setPublishDialog(prev => ({ ...prev, isOpen: open }))}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Publish Course Registration Sessions</DialogTitle>
              <DialogDescription>
                Set credit limits and registration parameters before making courses available to students
              </DialogDescription>
            </DialogHeader>
            
            <div className="space-y-6">
              <div className="grid gap-2">
                <Label>Session to Publish</Label>
                <select 
                  className="w-full p-2 border rounded-md"
                  value={publishDialog.sessionId}
                  onChange={(e) => setPublishDialog(prev => ({ ...prev, sessionId: e.target.value }))}
                >
                  <option value="">Select a session</option>
                  {getSessionsForPublish().map((session: any) => (
                    <option key={session.id} value={session.id}>
                      {session.session_name} - {session.target_joining_years.map(year => getYearBatch(year, 'general')).join(', ')}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-4">
                <h3 className="text-lg font-medium">Credit Limits</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div className="grid gap-2">
                    <Label>Min Total Credits</Label>
                    <Input
                      type="number"
                      value={publishDialog.creditLimits.min_total_credits}
                      onChange={(e) => setPublishDialog(prev => ({
                        ...prev,
                        creditLimits: { ...prev.creditLimits, min_total_credits: parseInt(e.target.value) }
                      }))}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label>Max Total Credits</Label>
                    <Input
                      type="number"
                      value={publishDialog.creditLimits.max_total_credits}
                      onChange={(e) => setPublishDialog(prev => ({
                        ...prev,
                        creditLimits: { ...prev.creditLimits, max_total_credits: parseInt(e.target.value) }
                      }))}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label>Min Branch Credits</Label>
                    <Input
                      type="number"
                      value={publishDialog.creditLimits.min_branch_credits}
                      onChange={(e) => setPublishDialog(prev => ({
                        ...prev,
                        creditLimits: { ...prev.creditLimits, min_branch_credits: parseInt(e.target.value) }
                      }))}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label>Min Free Elective Credits</Label>
                    <Input
                      type="number"
                      value={publishDialog.creditLimits.min_free_elective_credits}
                      onChange={(e) => setPublishDialog(prev => ({
                        ...prev,
                        creditLimits: { ...prev.creditLimits, min_free_elective_credits: parseInt(e.target.value) }
                      }))}
                    />
                  </div>
                  <div className="grid gap-2 col-span-2">
                    <Label>Min Liberal Arts Credits</Label>
                    <Input
                      type="number"
                      value={publishDialog.creditLimits.min_liberal_arts_credits}
                      onChange={(e) => setPublishDialog(prev => ({
                        ...prev,
                        creditLimits: { ...prev.creditLimits, min_liberal_arts_credits: parseInt(e.target.value) }
                      }))}
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <Switch
                  id="auto-approval"
                  checked={publishDialog.autoApproval}
                  onCheckedChange={(checked) => setPublishDialog(prev => ({ ...prev, autoApproval: checked }))}
                />
                <Label htmlFor="auto-approval">
                  Enable Auto-Approval (students' registrations are automatically approved)
                </Label>
              </div>
            </div>
            
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setPublishDialog(prev => ({ ...prev, isOpen: false }))}>
                Cancel
              </Button>
              <Button onClick={handlePublishSession} disabled={submitting || !publishDialog.sessionId}>
                {submitting ? 'Publishing...' : 'Publish Session'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </AppLayout>
  );
};

export default CourseProposalReview;