import React, { useState, useEffect } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/hooks/use-toast';
import { FileText, Plus, AlertCircle, CheckCircle, Clock, ArrowUp } from 'lucide-react';

interface Grievance {
  id: string;
  title: string;
  description: string;
  category: string;
  priority: string;
  status: string;
  created_at: string;
}

const StudentGrievances = () => {
  const { user } = useAuth();
  const [grievances, setGrievances] = useState<Grievance[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [newGrievance, setNewGrievance] = useState({
    title: '',
    description: '',
    category: '',
    priority: 'medium'
  });

  useEffect(() => {
    if (user) {
      fetchGrievances();
    }
  }, [user]);

  const fetchGrievances = async () => {
    try {
      const { data, error } = await supabase
        .from('grievances')
        .select('*')
        .eq('user_id', user?.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setGrievances(data || []);
    } catch (error) {
      console.error('Error fetching grievances:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch grievances',
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };

  const submitGrievance = async () => {
    if (!newGrievance.title || !newGrievance.description || !newGrievance.category) {
      toast({
        title: 'Error',
        description: 'Please fill in all required fields',
        variant: 'destructive'
      });
      return;
    }

    setSubmitting(true);

    try {
      const { error } = await supabase
        .from('grievances')
        .insert({
          user_id: user?.id,
          title: newGrievance.title,
          description: newGrievance.description,
          category: newGrievance.category,
          priority: newGrievance.priority,
          status: 'submitted'
        });

      if (error) throw error;

      toast({
        title: 'Success',
        description: 'Grievance submitted successfully',
      });

      setIsCreateDialogOpen(false);
      setNewGrievance({
        title: '',
        description: '',
        category: '',
        priority: 'medium'
      });
      
      fetchGrievances();
    } catch (error) {
      console.error('Error submitting grievance:', error);
      toast({
        title: 'Error',
        description: 'Failed to submit grievance',
        variant: 'destructive'
      });
    } finally {
      setSubmitting(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const statusConfig = {
      submitted: { variant: 'secondary' as const, icon: Clock, label: 'Submitted' },
      under_review: { variant: 'default' as const, icon: FileText, label: 'Under Review' },
      resolved: { variant: 'default' as const, icon: CheckCircle, label: 'Resolved' },
      escalated: { variant: 'destructive' as const, icon: ArrowUp, label: 'Escalated' }
    };

    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.submitted;
    const Icon = config.icon;

    return (
      <Badge variant={config.variant} className="flex items-center gap-1">
        <Icon className="h-3 w-3" />
        {config.label}
      </Badge>
    );
  };

  const getPriorityBadge = (priority: string) => {
    const priorityConfig = {
      low: { variant: 'outline' as const, label: 'Low' },
      medium: { variant: 'secondary' as const, label: 'Medium' },
      high: { variant: 'destructive' as const, label: 'High' },
      urgent: { variant: 'destructive' as const, label: 'Urgent' }
    };

    const config = priorityConfig[priority as keyof typeof priorityConfig] || priorityConfig.medium;

    return (
      <Badge variant={config.variant}>
        {config.label}
      </Badge>
    );
  };

  const getCategoryLabel = (category: string) => {
    const categories = {
      academic: 'Academic',
      financial: 'Financial',
      hostel: 'Hostel',
      mess: 'Mess',
      library: 'Library',
      transport: 'Transport',
      other: 'Other'
    };
    return categories[category as keyof typeof categories] || category;
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold text-foreground">My Grievances</h1>
            <p className="text-muted-foreground">Submit and track your grievances</p>
          </div>
          
          <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                Submit Grievance
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Submit Grievance</DialogTitle>
                <DialogDescription>
                  Submit a complaint or concern for resolution
                </DialogDescription>
              </DialogHeader>
              
              <div className="grid gap-4 py-4">
                <div className="grid gap-2">
                  <Label htmlFor="title">Title</Label>
                  <Input
                    id="title"
                    value={newGrievance.title}
                    onChange={(e) => setNewGrievance(prev => ({ ...prev, title: e.target.value }))}
                    placeholder="Brief description of the issue"
                  />
                </div>
                
                <div className="grid gap-2">
                  <Label htmlFor="category">Category</Label>
                  <Select value={newGrievance.category} onValueChange={(value) => setNewGrievance(prev => ({ ...prev, category: value }))}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="academic">Academic</SelectItem>
                      <SelectItem value="financial">Financial</SelectItem>
                      <SelectItem value="hostel">Hostel</SelectItem>
                      <SelectItem value="mess">Mess</SelectItem>
                      <SelectItem value="library">Library</SelectItem>
                      <SelectItem value="transport">Transport</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                
                <div className="grid gap-2">
                  <Label htmlFor="priority">Priority</Label>
                  <Select value={newGrievance.priority} onValueChange={(value) => setNewGrievance(prev => ({ ...prev, priority: value }))}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">Low</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="high">High</SelectItem>
                      <SelectItem value="urgent">Urgent</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                
                <div className="grid gap-2">
                  <Label htmlFor="description">Description</Label>
                  <Textarea
                    id="description"
                    value={newGrievance.description}
                    onChange={(e) => setNewGrievance(prev => ({ ...prev, description: e.target.value }))}
                    placeholder="Provide detailed information about your grievance"
                    rows={4}
                  />
                </div>
              </div>
              
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={submitGrievance} disabled={submitting}>
                  {submitting ? 'Submitting...' : 'Submit Grievance'}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>My Grievances</CardTitle>
            <CardDescription>Track the status of your submitted grievances</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="text-center py-8">Loading...</div>
            ) : grievances.length === 0 ? (
              <div className="text-center py-8">
                <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-semibold mb-2">No Grievances</h3>
                <p className="text-muted-foreground">You haven't submitted any grievances yet</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Title</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Priority</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Submitted Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {grievances.map((grievance) => (
                    <TableRow key={grievance.id}>
                      <TableCell>
                        <div className="font-medium">{grievance.title}</div>
                        <div className="text-sm text-muted-foreground max-w-xs truncate">
                          {grievance.description}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm">{getCategoryLabel(grievance.category)}</div>
                      </TableCell>
                      <TableCell>
                        {getPriorityBadge(grievance.priority)}
                      </TableCell>
                      <TableCell>
                        {getStatusBadge(grievance.status)}
                      </TableCell>
                      <TableCell>
                        <div className="text-sm text-muted-foreground">
                          {new Date(grievance.created_at).toLocaleDateString()}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
};

export default StudentGrievances;