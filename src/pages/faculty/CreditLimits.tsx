import React, { useState, useEffect } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/hooks/use-toast';
import { useYearLogic } from '@/hooks/useYearLogic';
import { sendNotification } from '@/lib/notifications';
import { Settings, CheckCircle, Clock, Users, AlertTriangle } from 'lucide-react';

interface RegistrationSession {
  id: string;
  session_name: string;
  academic_year: number;
  target_joining_years: number[];
  branches: string[];
  deadline: string;
  withdrawal_deadline: string;
  status: string;
  is_active: boolean;
  created_at: string;
}

interface CreditLimits {
  id: string;
  session_id: string;
  min_total_credits: number;
  max_total_credits: number;
  min_branch_credits: number;
  min_free_elective_credits: number;
  min_liberal_arts_credits: number;
  set_by: string;
  set_at: string;
  is_active: boolean;
}

const CreditLimits = () => {
  const { user } = useAuth();
  const { getYearBatch } = useYearLogic();
  const [sessions, setSessions] = useState<RegistrationSession[]>([]);
  const [creditLimits, setCreditLimits] = useState<CreditLimits[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedSession, setSelectedSession] = useState<RegistrationSession | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Form state
  const [formData, setFormData] = useState({
    min_total_credits: 18,
    max_total_credits: 24,
    min_branch_credits: 12,
    min_free_elective_credits: 3,
    min_liberal_arts_credits: 3
  });

  useEffect(() => {
    if (user) {
      fetchPendingSessions();
      fetchCreditLimits();
    }
  }, [user]);

  const fetchPendingSessions = async () => {
    try {
      const { data, error } = await supabase
        .from('registration_sessions')
        .select('*')
        .eq('status', 'fa_pending')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setSessions(data || []);
    } catch (error) {
      console.error('Error fetching sessions:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch pending sessions',
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchCreditLimits = async () => {
    try {
      const { data, error } = await supabase
        .from('session_credit_limits')
        .select(`
          *,
          registration_sessions:session_id (session_name, academic_year, status)
        `)
        .eq('set_by', user?.id)
        .order('set_at', { ascending: false });

      if (error) throw error;
      setCreditLimits(data || []);
    } catch (error) {
      console.error('Error fetching credit limits:', error);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!selectedSession) return;

    setSubmitting(true);

    try {
      // Insert credit limits
      const { error: limitsError } = await supabase
        .from('session_credit_limits')
        .insert({
          session_id: selectedSession.id,
          min_total_credits: formData.min_total_credits,
          max_total_credits: formData.max_total_credits,
          min_branch_credits: formData.min_branch_credits,
          min_free_elective_credits: formData.min_free_elective_credits,
          min_liberal_arts_credits: formData.min_liberal_arts_credits,
          set_by: user?.id
        });

      if (limitsError) throw limitsError;

      // Update session status to active
      const { error: sessionError } = await supabase
        .from('registration_sessions')
        .update({ status: 'active' })
        .eq('id', selectedSession.id);

      if (sessionError) throw sessionError;

      // Notify all students
      const students = await supabase
        .from('user_role_assignments')
        .select('user_id')
        .eq('role', 'student')
        .eq('is_active', true);

      if (students.data) {
        for (const student of students.data) {
          await sendNotification({
            userId: student.user_id,
            title: 'Course Registration Open',
            message: `Course registration for ${selectedSession.session_name} is now open!`,
            type: 'success',
            actionUrl: '/student/course-registration',
            sendEmail: true,
            emailSubject: 'Course Registration Now Available',
            emailContent: `Course registration for ${selectedSession.session_name} is now open. Please login to your dashboard to register for courses before the deadline: ${new Date(selectedSession.deadline).toLocaleDateString()}.`
          });
        }
      }

      toast({
        title: 'Success',
        description: 'Credit limits set successfully. Students have been notified.',
      });

      setIsDialogOpen(false);
      setSelectedSession(null);
      resetForm();
      fetchPendingSessions();
      fetchCreditLimits();
    } catch (error) {
      console.error('Error setting credit limits:', error);
      toast({
        title: 'Error',
        description: 'Failed to set credit limits',
        variant: 'destructive'
      });
    } finally {
      setSubmitting(false);
    }
  };

  const openDialog = (session: RegistrationSession) => {
    setSelectedSession(session);
    setIsDialogOpen(true);
  };

  const resetForm = () => {
    setFormData({
      min_total_credits: 18,
      max_total_credits: 24,
      min_branch_credits: 12,
      min_free_elective_credits: 3,
      min_liberal_arts_credits: 3
    });
  };

  const getStatusBadge = (status: string) => {
    const config = {
      fa_pending: { variant: 'outline' as const, label: 'Awaiting Credit Limits' },
      active: { variant: 'default' as const, label: 'Active' },
      closed: { variant: 'destructive' as const, label: 'Closed' }
    };
    
    const { variant, label } = config[status as keyof typeof config] || config.fa_pending;
    return <Badge variant={variant}>{label}</Badge>;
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

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Credit Limits Management</h1>
          <p className="text-muted-foreground">
            Set credit requirements and limits for student course registrations
          </p>
        </div>

        {/* Pending Actions */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              Pending Actions Required
            </CardTitle>
            <CardDescription>
              Registration sessions waiting for credit limits to be set
            </CardDescription>
          </CardHeader>
          <CardContent>
            {sessions.length === 0 ? (
              <div className="text-center py-8">
                <CheckCircle className="h-12 w-12 text-green-500 mx-auto mb-4" />
                <p className="text-muted-foreground">All sessions have credit limits set</p>
                <p className="text-sm text-muted-foreground">
                  No pending actions required
                </p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Session Details</TableHead>
                    <TableHead>Academic Year</TableHead>
                    <TableHead>Deadline</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sessions.map((session) => (
                    <TableRow key={session.id}>
                      <TableCell>
                        <div>
                          <div className="font-medium">{session.session_name}</div>
                          <div className="text-sm text-muted-foreground">
                            Years: {session.target_joining_years.map(year => getYearBatch(year, 'general')).join(', ')} | 
                            Branches: {session.branches.map(b => b.toUpperCase()).join(', ')}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>{session.academic_year}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Clock className="h-4 w-4 text-muted-foreground" />
                          {new Date(session.deadline).toLocaleDateString()}
                        </div>
                      </TableCell>
                      <TableCell>
                        {getStatusBadge(session.status)}
                      </TableCell>
                      <TableCell>
                        <Button
                          size="sm"
                          onClick={() => openDialog(session)}
                        >
                          <Settings className="h-4 w-4 mr-1" />
                          Set Limits
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {/* Previously Set Limits */}
        <Card>
          <CardHeader>
            <CardTitle>Previously Set Credit Limits</CardTitle>
            <CardDescription>
              Credit limits you have configured for registration sessions
            </CardDescription>
          </CardHeader>
          <CardContent>
            {creditLimits.length === 0 ? (
              <div className="text-center py-8">
                <Settings className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground">No credit limits set yet</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Session</TableHead>
                    <TableHead>Total Credits</TableHead>
                    <TableHead>Branch Credits</TableHead>
                    <TableHead>Free Elective</TableHead>
                    <TableHead>Liberal Arts</TableHead>
                    <TableHead>Set Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {creditLimits.map((limit) => (
                    <TableRow key={limit.id}>
                      <TableCell>
                        <div className="font-medium">
                          {(limit as any).registration_sessions?.session_name || 'N/A'}
                        </div>
                        <div className="text-sm text-muted-foreground">
                          {(limit as any).registration_sessions?.academic_year || 'N/A'}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {limit.min_total_credits} - {limit.max_total_credits}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          Min: {limit.min_branch_credits}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          Min: {limit.min_free_elective_credits}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          Min: {limit.min_liberal_arts_credits}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {new Date(limit.set_at).toLocaleDateString()}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {/* Set Credit Limits Dialog */}
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Set Credit Limits</DialogTitle>
              <DialogDescription>
                Configure credit requirements for {selectedSession?.session_name}
              </DialogDescription>
            </DialogHeader>
            
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="min_total">Minimum Total Credits</Label>
                  <Input
                    id="min_total"
                    type="number"
                    min="0"
                    max="30"
                    value={formData.min_total_credits}
                    onChange={(e) => setFormData({ ...formData, min_total_credits: parseInt(e.target.value) })}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="max_total">Maximum Total Credits</Label>
                  <Input
                    id="max_total"
                    type="number"
                    min="0"
                    max="30"
                    value={formData.max_total_credits}
                    onChange={(e) => setFormData({ ...formData, max_total_credits: parseInt(e.target.value) })}
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="min_branch">Minimum Branch Credits</Label>
                <Input
                  id="min_branch"
                  type="number"
                  min="0"
                  max="24"
                  value={formData.min_branch_credits}
                  onChange={(e) => setFormData({ ...formData, min_branch_credits: parseInt(e.target.value) })}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="min_free">Minimum Free Elective Credits</Label>
                  <Input
                    id="min_free"
                    type="number"
                    min="0"
                    max="12"
                    value={formData.min_free_elective_credits}
                    onChange={(e) => setFormData({ ...formData, min_free_elective_credits: parseInt(e.target.value) })}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="min_liberal">Minimum Liberal Arts Credits</Label>
                  <Input
                    id="min_liberal"
                    type="number"
                    min="0"
                    max="12"
                    value={formData.min_liberal_arts_credits}
                    onChange={(e) => setFormData({ ...formData, min_liberal_arts_credits: parseInt(e.target.value) })}
                    required
                  />
                </div>
              </div>
              
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? 'Setting Limits...' : 'Set Credit Limits & Activate'}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </AppLayout>
  );
};

export default CreditLimits;