import React, { useState, useEffect } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AlertTriangle, Clock, CheckCircle, User, Settings, Send, TrendingUp } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useRoleTheme } from '@/hooks/useRoleTheme';
import { toast } from '@/hooks/use-toast';

interface MaintenanceIssue {
  id: string;
  title: string;
  description: string;
  issue_type: string;
  priority: string;
  status: string;
  created_at: string;
  resolved_at: string | null;
  resolution_notes: string | null;
  assigned_to: string | null;
  student_confirmed_at: string | null;
  escalated_at: string | null;
  hostel_rooms: {
    room_number: string;
    hostel_blocks: {
      name: string;
    };
  };
  reported_by_profile: {
    full_name: string;
    user_id_custom: string;
  };
  assigned_to_profile?: {
    full_name: string;
    user_id_custom: string;
  };
}

interface AttenderProfile {
  id: string;
  full_name: string;
  user_id_custom: string;
}

const WardenMaintenanceIssues = () => {
  useRoleTheme();
  const { userProfile } = useAuth();
  const [issues, setIssues] = useState<MaintenanceIssue[]>([]);
  const [attenders, setAttenders] = useState<AttenderProfile[]>([]);
  const [selectedIssue, setSelectedIssue] = useState<MaintenanceIssue | null>(null);
  const [assigneeId, setAssigneeId] = useState('');
  const [escalationNotes, setEscalationNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState<string | null>(null);

  useEffect(() => {
    fetchIssues();
    fetchAttenders();
  }, []);

  const fetchAttenders = async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, full_name, user_id_custom')
        .eq('role', 'attender')
        .eq('is_active', true);

      if (error) throw error;
      setAttenders(data || []);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const fetchIssues = async () => {
    try {
      const { data, error } = await supabase
        .from('maintenance_issues')
        .select(`
          *,
          hostel_rooms!inner(
            room_number,
            hostel_blocks!inner(name)
          )
        `)
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Get reported_by and assigned_to profiles separately
      const issuesWithProfiles = await Promise.all((data || []).map(async (issue) => {
        const [reportedByResult, assignedToResult] = await Promise.all([
          supabase.from('profiles').select('full_name, user_id_custom').eq('id', issue.reported_by).single(),
          issue.assigned_to ? supabase.from('profiles').select('full_name, user_id_custom').eq('id', issue.assigned_to).single() : Promise.resolve({ data: null })
        ]);
        
        return {
          ...issue,
          reported_by_profile: reportedByResult.data || { full_name: 'Unknown', user_id_custom: 'N/A' },
          assigned_to_profile: assignedToResult.data || undefined
        };
      }));

      setIssues(issuesWithProfiles);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleAssignIssue = async (issueId: string, attenderId: string) => {
    try {
      setProcessing(issueId);
      
      const { error } = await supabase
        .from('maintenance_issues')
        .update({
          assigned_to: attenderId,
          status: 'assigned',
          updated_at: new Date().toISOString()
        })
        .eq('id', issueId);

      if (error) throw error;

      toast({
        title: "Success",
        description: "Issue assigned to attender successfully.",
      });

      fetchIssues();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setProcessing(null);
    }
  };

  const handleEscalateToHead = async (issueId: string, notes: string) => {
    try {
      setProcessing(issueId);
      
      const { error } = await supabase
        .from('maintenance_issues')
        .update({
          status: 'escalated_head',
          escalated_at: new Date().toISOString(),
          escalation_notes: notes,
          updated_at: new Date().toISOString()
        })
        .eq('id', issueId);

      if (error) throw error;

      // Trigger notification to head warden
      await supabase.functions.invoke('send-maintenance-notification', {
        body: {
          issueId,
          status: 'escalated_head',
          notes
        }
      });

      toast({
        title: "Success",
        description: "Issue escalated to Head Warden successfully.",
      });

      fetchIssues();
      setSelectedIssue(null);
      setEscalationNotes('');
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setProcessing(null);
    }
  };

  const getStatusBadge = (status: string) => {
    const variants: { [key: string]: "default" | "destructive" | "secondary" | "outline" } = {
      reported: 'outline',
      assigned: 'default',
      in_progress: 'default',
      resolved: 'secondary',
      escalated_warden: 'destructive',
      escalated_head: 'destructive'
    };
    
    const colors = {
      reported: 'bg-yellow-100 text-yellow-800 border-yellow-300',
      assigned: 'bg-blue-100 text-blue-800 border-blue-300',
      in_progress: 'bg-blue-100 text-blue-800 border-blue-300',
      resolved: 'bg-green-100 text-green-800 border-green-300',
      escalated_warden: 'bg-red-100 text-red-800 border-red-300',
      escalated_head: 'bg-red-100 text-red-800 border-red-300'
    };

    return (
      <Badge variant={variants[status] || 'secondary'} className={colors[status as keyof typeof colors]}>
        {status.replace('_', ' ').toUpperCase()}
      </Badge>
    );
  };

  const getPriorityBadge = (priority: string) => {
    const colors = {
      low: 'bg-gray-100 text-gray-800 border-gray-300',
      medium: 'bg-yellow-100 text-yellow-800 border-yellow-300',
      high: 'bg-red-100 text-red-800 border-red-300',
      urgent: 'bg-red-200 text-red-900 border-red-400'
    };

    return (
      <Badge variant="outline" className={colors[priority as keyof typeof colors]}>
        {priority.toUpperCase()}
      </Badge>
    );
  };

  const canManageIssues = userProfile?.role === 'hostel_warden' || userProfile?.role === 'admin' || userProfile?.role === 'sub_admin';

  if (!canManageIssues) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <h2 className="text-xl font-semibold mb-2">Access Denied</h2>
            <p className="text-muted-foreground">You don't have permission to manage maintenance issues.</p>
          </div>
        </div>
      </AppLayout>
    );
  }

  const unassignedIssues = issues.filter(issue => issue.status === 'reported');
  const assignedIssues = issues.filter(issue => ['assigned', 'in_progress'].includes(issue.status));
  const resolvedIssues = issues.filter(issue => issue.status === 'resolved');
  const escalatedIssues = issues.filter(issue => issue.status.includes('escalated'));

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Maintenance Oversight</h1>
          <p className="text-muted-foreground">Assign issues to attenders and manage escalations</p>
        </div>

        {/* Statistics Cards */}
        <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Unassigned</CardTitle>
              <Clock className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-yellow-600">{unassignedIssues.length}</div>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">In Progress</CardTitle>
              <Settings className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-600">{assignedIssues.length}</div>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Resolved</CardTitle>
              <CheckCircle className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{resolvedIssues.length}</div>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Escalated</CardTitle>
              <AlertTriangle className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-red-600">{escalatedIssues.length}</div>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="unassigned" className="space-y-4">
          <TabsList>
            <TabsTrigger value="unassigned">
              Unassigned
              {unassignedIssues.length > 0 && (
                <Badge variant="destructive" className="ml-2">
                  {unassignedIssues.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="assigned">
              Assigned
              {assignedIssues.length > 0 && (
                <Badge variant="default" className="ml-2">
                  {assignedIssues.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="resolved">Resolved ({resolvedIssues.length})</TabsTrigger>
            <TabsTrigger value="escalated">
              Escalated
              {escalatedIssues.length > 0 && (
                <Badge variant="destructive" className="ml-2">
                  {escalatedIssues.length}
                </Badge>
              )}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="unassigned" className="space-y-4">
            {unassignedIssues.map((issue) => (
              <Card key={issue.id} className="hover:shadow-lg transition-shadow border-yellow-200">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2">
                      <Clock className="h-5 w-5 text-yellow-500" />
                      {issue.title}
                    </CardTitle>
                    <div className="flex gap-2">
                      {getPriorityBadge(issue.priority)}
                      {getStatusBadge(issue.status)}
                    </div>
                  </div>
                  <CardDescription>
                    {issue.hostel_rooms.hostel_blocks.name} - Room {issue.hostel_rooms.room_number} • 
                    Reported by {issue.reported_by_profile.full_name} • 
                    {new Date(issue.created_at).toLocaleDateString()}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Issue Type:</p>
                    <p className="text-sm capitalize">{issue.issue_type}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Description:</p>
                    <p className="text-sm">{issue.description}</p>
                  </div>
                  
                  <div className="flex gap-4 pt-2">
                    <div className="flex-1">
                      <Label htmlFor={`assignee-${issue.id}`}>Assign to Attender</Label>
                      <Select 
                        value={assigneeId} 
                        onValueChange={setAssigneeId}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select attender..." />
                        </SelectTrigger>
                        <SelectContent>
                          {attenders.map((attender) => (
                            <SelectItem key={attender.id} value={attender.id}>
                              {attender.full_name} ({attender.user_id_custom})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex items-end">
                      <Button 
                        onClick={() => handleAssignIssue(issue.id, assigneeId)}
                        disabled={!assigneeId || processing === issue.id}
                        size="sm"
                      >
                        <User className="h-4 w-4 mr-1" />
                        Assign
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
            {unassignedIssues.length === 0 && (
              <Card>
                <CardContent className="text-center py-8">
                  <CheckCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">All Issues Assigned</h3>
                  <p className="text-muted-foreground">Great job! All maintenance issues have been assigned to attenders</p>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="assigned" className="space-y-4">
            {assignedIssues.map((issue) => (
              <Card key={issue.id} className="hover:shadow-lg transition-shadow">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2">
                      <Settings className="h-5 w-5 text-blue-500" />
                      {issue.title}
                    </CardTitle>
                    <div className="flex gap-2">
                      {getPriorityBadge(issue.priority)}
                      {getStatusBadge(issue.status)}
                    </div>
                  </div>
                  <CardDescription>
                    Assigned to {issue.assigned_to_profile?.full_name || 'Unknown'} • 
                    {issue.hostel_rooms.hostel_blocks.name} - Room {issue.hostel_rooms.room_number}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Description:</p>
                    <p className="text-sm">{issue.description}</p>
                  </div>
                  
                  {/* Check if issue is overdue (more than 3 days) */}
                  {new Date().getTime() - new Date(issue.created_at).getTime() > 3 * 24 * 60 * 60 * 1000 && (
                    <div className="flex gap-2 pt-2">
                      <Dialog>
                        <DialogTrigger asChild>
                          <Button 
                            onClick={() => setSelectedIssue(issue)}
                            size="sm"
                            variant="destructive"
                          >
                            <TrendingUp className="h-4 w-4 mr-1" />
                            Escalate to Head
                          </Button>
                        </DialogTrigger>
                        <DialogContent>
                          <DialogHeader>
                            <DialogTitle>Escalate to Head Warden</DialogTitle>
                            <DialogDescription>
                              This issue has been pending for more than 3 days. Escalate to Head Warden for urgent attention.
                            </DialogDescription>
                          </DialogHeader>
                          <div className="space-y-4">
                            <div>
                              <Label htmlFor="escalation">Escalation Notes</Label>
                              <Textarea
                                id="escalation"
                                value={escalationNotes}
                                onChange={(e) => setEscalationNotes(e.target.value)}
                                placeholder="Explain why this issue needs escalation..."
                                rows={4}
                              />
                            </div>
                            <div className="flex justify-between">
                              <Button variant="outline" onClick={() => setSelectedIssue(null)}>
                                Cancel
                              </Button>
                              <Button 
                                onClick={() => handleEscalateToHead(issue.id, escalationNotes)}
                                disabled={!escalationNotes.trim() || processing === issue.id}
                                variant="destructive"
                              >
                                <Send className="h-4 w-4 mr-1" />
                                Escalate Issue
                              </Button>
                            </div>
                          </div>
                        </DialogContent>
                      </Dialog>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
            {assignedIssues.length === 0 && (
              <Card>
                <CardContent className="text-center py-8">
                  <Settings className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No Issues In Progress</h3>
                  <p className="text-muted-foreground">Assigned issues will appear here once attenders start working</p>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="resolved" className="space-y-4">
            {resolvedIssues.map((issue) => (
              <Card key={issue.id} className="hover:shadow-lg transition-shadow">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2">
                      <CheckCircle className="h-5 w-5 text-green-500" />
                      {issue.title}
                    </CardTitle>
                    <div className="flex gap-2">
                      {getPriorityBadge(issue.priority)}
                      {getStatusBadge(issue.status)}
                    </div>
                  </div>
                  <CardDescription>
                    Resolved by {issue.assigned_to_profile?.full_name || 'Unknown'} on {new Date(issue.resolved_at!).toLocaleDateString()} • 
                    {issue.student_confirmed_at ? ' Student Confirmed' : ' Awaiting Student Confirmation'}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Resolution Notes:</p>
                    <p className="text-sm">{issue.resolution_notes}</p>
                  </div>
                  {!issue.student_confirmed_at && (
                    <Badge variant="outline" className="bg-yellow-50 text-yellow-700 border-yellow-200">
                      Awaiting student confirmation
                    </Badge>
                  )}
                </CardContent>
              </Card>
            ))}
          </TabsContent>

          <TabsContent value="escalated" className="space-y-4">
            {escalatedIssues.map((issue) => (
              <Card key={issue.id} className="hover:shadow-lg transition-shadow border-red-200">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2">
                      <AlertTriangle className="h-5 w-5 text-red-500" />
                      {issue.title}
                    </CardTitle>
                    <div className="flex gap-2">
                      {getPriorityBadge(issue.priority)}
                      {getStatusBadge(issue.status)}
                    </div>
                  </div>
                  <CardDescription>
                    Escalated on {new Date(issue.escalated_at!).toLocaleDateString()} • 
                    {issue.hostel_rooms.hostel_blocks.name} - Room {issue.hostel_rooms.room_number}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="bg-red-50 border border-red-200 rounded p-3">
                    <p className="text-sm text-red-800">
                      This issue has been escalated and requires immediate attention from higher authorities.
                    </p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
};

export default WardenMaintenanceIssues;