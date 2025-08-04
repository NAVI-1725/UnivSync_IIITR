import React, { useState, useEffect } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Wrench, Clock, CheckCircle, AlertTriangle, FileText, Send } from 'lucide-react';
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
}

const AttenderMaintenanceIssues = () => {
  useRoleTheme();
  const { userProfile } = useAuth();
  const [issues, setIssues] = useState<MaintenanceIssue[]>([]);
  const [selectedIssue, setSelectedIssue] = useState<MaintenanceIssue | null>(null);
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState<string | null>(null);

  useEffect(() => {
    fetchIssues();
  }, []);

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
        .eq('assigned_to', userProfile?.id)
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Get reported_by profiles separately due to RLS
      const issuesWithProfiles = await Promise.all((data || []).map(async (issue) => {
        const { data: profile } = await supabase
          .from('profiles')
          .select('full_name, user_id_custom')
          .eq('id', issue.reported_by)
          .single();
        
        return {
          ...issue,
          reported_by_profile: profile || { full_name: 'Unknown', user_id_custom: 'N/A' }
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

  const handleStatusUpdate = async (issueId: string, newStatus: string, notes?: string) => {
    try {
      setProcessing(issueId);
      
      const updateData: any = {
        status: newStatus,
        updated_at: new Date().toISOString()
      };

      if (newStatus === 'resolved' && notes) {
        updateData.resolution_notes = notes;
        updateData.resolved_at = new Date().toISOString();
      }

      const { error } = await supabase
        .from('maintenance_issues')
        .update(updateData)
        .eq('id', issueId);

      if (error) throw error;

      // If marking as resolved, trigger notification to student
      if (newStatus === 'resolved') {
        await supabase.functions.invoke('send-maintenance-notification', {
          body: {
            issueId,
            status: 'resolved',
            notes
          }
        });
      }

      toast({
        title: "Success",
        description: `Issue marked as ${newStatus}.`,
      });

      fetchIssues();
      setSelectedIssue(null);
      setResolutionNotes('');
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
      in_progress: 'default',
      resolved: 'secondary',
      escalated_warden: 'destructive',
      escalated_head: 'destructive'
    };
    
    const colors = {
      reported: 'bg-yellow-100 text-yellow-800',
      in_progress: 'bg-blue-100 text-blue-800',
      resolved: 'bg-green-100 text-green-800',
      escalated_warden: 'bg-red-100 text-red-800',
      escalated_head: 'bg-red-100 text-red-800'
    };

    return (
      <Badge variant={variants[status] || 'secondary'} className={colors[status as keyof typeof colors]}>
        {status.replace('_', ' ').toUpperCase()}
      </Badge>
    );
  };

  const getPriorityBadge = (priority: string) => {
    const colors = {
      low: 'bg-gray-100 text-gray-800',
      medium: 'bg-yellow-100 text-yellow-800',
      high: 'bg-red-100 text-red-800',
      urgent: 'bg-red-200 text-red-900'
    };

    return (
      <Badge variant="outline" className={colors[priority as keyof typeof colors]}>
        {priority.toUpperCase()}
      </Badge>
    );
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'reported':
        return <Clock className="h-4 w-4 text-yellow-500" />;
      case 'in_progress':
        return <Wrench className="h-4 w-4 text-blue-500" />;
      case 'resolved':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'escalated_warden':
      case 'escalated_head':
        return <AlertTriangle className="h-4 w-4 text-red-500" />;
      default:
        return <Clock className="h-4 w-4 text-gray-500" />;
    }
  };

  const canManageIssues = userProfile?.role === 'attender' || userProfile?.role === 'admin' || userProfile?.role === 'sub_admin';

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

  const pendingIssues = issues.filter(issue => issue.status === 'reported');
  const inProgressIssues = issues.filter(issue => issue.status === 'in_progress');
  const resolvedIssues = issues.filter(issue => issue.status === 'resolved');
  const escalatedIssues = issues.filter(issue => issue.status.includes('escalated'));

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Maintenance Issues</h1>
          <p className="text-muted-foreground">Manage and resolve assigned maintenance requests</p>
        </div>

        <Tabs defaultValue="pending" className="space-y-4">
          <TabsList>
            <TabsTrigger value="pending">
              Pending
              {pendingIssues.length > 0 && (
                <Badge variant="destructive" className="ml-2">
                  {pendingIssues.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="in-progress">
              In Progress
              {inProgressIssues.length > 0 && (
                <Badge variant="default" className="ml-2">
                  {inProgressIssues.length}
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

          <TabsContent value="pending" className="space-y-4">
            {pendingIssues.map((issue) => (
              <Card key={issue.id} className="hover:shadow-lg transition-shadow">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2">
                      {getStatusIcon(issue.status)}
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
                    <p className="text-sm">{issue.issue_type}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Description:</p>
                    <p className="text-sm">{issue.description}</p>
                  </div>
                  <div className="flex gap-2 pt-2">
                    <Button 
                      onClick={() => handleStatusUpdate(issue.id, 'in_progress')}
                      disabled={processing === issue.id}
                      size="sm"
                    >
                      <Wrench className="h-4 w-4 mr-1" />
                      Start Work
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
            {pendingIssues.length === 0 && (
              <Card>
                <CardContent className="text-center py-8">
                  <Clock className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No Pending Issues</h3>
                  <p className="text-muted-foreground">All issues are being worked on or resolved</p>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="in-progress" className="space-y-4">
            {inProgressIssues.map((issue) => (
              <Card key={issue.id} className="hover:shadow-lg transition-shadow">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2">
                      {getStatusIcon(issue.status)}
                      {issue.title}
                    </CardTitle>
                    <div className="flex gap-2">
                      {getPriorityBadge(issue.priority)}
                      {getStatusBadge(issue.status)}
                    </div>
                  </div>
                  <CardDescription>
                    {issue.hostel_rooms.hostel_blocks.name} - Room {issue.hostel_rooms.room_number} • 
                    Reported by {issue.reported_by_profile.full_name}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Description:</p>
                    <p className="text-sm">{issue.description}</p>
                  </div>
                  <div className="flex gap-2 pt-2">
                    <Dialog>
                      <DialogTrigger asChild>
                        <Button 
                          onClick={() => setSelectedIssue(issue)}
                          size="sm"
                          className="bg-green-600 hover:bg-green-700"
                        >
                          <CheckCircle className="h-4 w-4 mr-1" />
                          Mark Resolved
                        </Button>
                      </DialogTrigger>
                      <DialogContent>
                        <DialogHeader>
                          <DialogTitle>Mark Issue as Resolved</DialogTitle>
                          <DialogDescription>
                            Add resolution notes and mark this issue as resolved. The student will be notified.
                          </DialogDescription>
                        </DialogHeader>
                        <div className="space-y-4">
                          <div>
                            <Label htmlFor="resolution">Resolution Notes</Label>
                            <Textarea
                              id="resolution"
                              value={resolutionNotes}
                              onChange={(e) => setResolutionNotes(e.target.value)}
                              placeholder="Describe what was done to resolve the issue..."
                              rows={4}
                            />
                          </div>
                          <div className="flex justify-between">
                            <Button variant="outline" onClick={() => setSelectedIssue(null)}>
                              Cancel
                            </Button>
                            <Button 
                              onClick={() => handleStatusUpdate(issue.id, 'resolved', resolutionNotes)}
                              disabled={!resolutionNotes.trim() || processing === issue.id}
                              className="bg-green-600 hover:bg-green-700"
                            >
                              <Send className="h-4 w-4 mr-1" />
                              Submit Resolution
                            </Button>
                          </div>
                        </div>
                      </DialogContent>
                    </Dialog>
                  </div>
                </CardContent>
              </Card>
            ))}
            {inProgressIssues.length === 0 && (
              <Card>
                <CardContent className="text-center py-8">
                  <Wrench className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No Issues In Progress</h3>
                  <p className="text-muted-foreground">Start working on pending issues to see them here</p>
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
                      {getStatusIcon(issue.status)}
                      {issue.title}
                    </CardTitle>
                    <div className="flex gap-2">
                      {getPriorityBadge(issue.priority)}
                      {getStatusBadge(issue.status)}
                    </div>
                  </div>
                  <CardDescription>
                    Resolved on {new Date(issue.resolved_at!).toLocaleDateString()} • 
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
                      {getStatusIcon(issue.status)}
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
                      This issue has been escalated and is now being handled by higher authority.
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

export default AttenderMaintenanceIssues;