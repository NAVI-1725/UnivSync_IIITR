import React, { useState, useEffect } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CheckCircle, XCircle, Clock, MessageSquare, Filter, Search, Users, TrendingUp } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/hooks/use-toast';

interface Grievance {
  id: string;
  title: string;
  description: string;
  category: string;
  priority: string;
  status: string;
  created_at: string;
  user_id: string;
  assigned_to?: string;
  resolved_by?: string;
  resolved_at?: string;
  resolution_notes?: string;
  rejection_reason?: string;
  profiles?: {
    full_name: string;
    user_id_custom: string;
    email: string;
    branch?: string;
  };
}

const GrievanceManagement = () => {
  const { userProfile } = useAuth();
  const [activeTab, setActiveTab] = useState('pending');
  const [grievances, setGrievances] = useState<Grievance[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedGrievance, setSelectedGrievance] = useState<Grievance | null>(null);
  const [isActionDialogOpen, setIsActionDialogOpen] = useState(false);
  const [actionType, setActionType] = useState<'resolve' | 'reject' | 'reassign'>('resolve');
  const [actionNotes, setActionNotes] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [assignToFaculty, setAssignToFaculty] = useState('');
  
  const [stats, setStats] = useState({
    total: 0,
    pending: 0,
    resolved: 0,
    rejected: 0,
    avgResolutionDays: 0,
    overdueCases: 0
  });

  useEffect(() => {
    fetchGrievances();
    calculateStats();
  }, [userProfile?.id]);

  const fetchGrievances = async () => {
    if (!userProfile?.id) return;
    
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('grievances')
        .select(`
          *,
          profiles!profile_id(full_name, user_id_custom, email, branch)
        `)
        .order('created_at', { ascending: false });

      if (error) throw error;
      
      const validGrievances = data?.filter(grievance => 
        grievance.profiles && !('error' in grievance.profiles)
      ) || [];
      
      setGrievances(validGrievances as any[]);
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

  const calculateStats = async () => {
    try {
      const { data, error } = await supabase
        .from('grievances')
        .select('status, created_at, resolved_at');

      if (error) throw error;

      const total = data?.length || 0;
      const pending = data?.filter(g => ['submitted', 'under_review'].includes(g.status)).length || 0;
      const resolved = data?.filter(g => g.status === 'resolved').length || 0;
      const rejected = data?.filter(g => g.status === 'rejected').length || 0;
      
      const resolvedGrievances = data?.filter(g => g.status === 'resolved' && g.resolved_at) || [];
      const avgResolutionDays = resolvedGrievances.length > 0 
        ? resolvedGrievances.reduce((acc, g) => {
            const days = Math.ceil((new Date(g.resolved_at!).getTime() - new Date(g.created_at).getTime()) / (1000 * 60 * 60 * 24));
            return acc + days;
          }, 0) / resolvedGrievances.length
        : 0;
      
      const overdueCases = data?.filter(g => 
        ['submitted', 'under_review'].includes(g.status) && 
        Math.ceil((new Date().getTime() - new Date(g.created_at).getTime()) / (1000 * 60 * 60 * 24)) > 7
      ).length || 0;

      setStats({
        total,
        pending,
        resolved,
        rejected,
        avgResolutionDays: Math.round(avgResolutionDays * 10) / 10,
        overdueCases
      });
    } catch (error) {
      console.error('Error calculating stats:', error);
    }
  };

  const handleAction = async () => {
    if (!selectedGrievance) return;

    if ((actionType === 'resolve' || actionType === 'reject') && !actionNotes.trim()) {
      toast({
        title: "Error",
        description: "Please provide notes",
        variant: "destructive",
      });
      return;
    }

    if (actionType === 'reassign' && !assignToFaculty) {
      toast({
        title: "Error",
        description: "Please select a faculty member",
        variant: "destructive",
      });
      return;
    }

    try {
      setLoading(true);
      
      let updates: any = {
        updated_at: new Date().toISOString()
      };

      if (actionType === 'resolve') {
        updates = {
          ...updates,
          status: 'resolved',
          resolved_by: userProfile?.id,
          resolved_at: new Date().toISOString(),
          resolution_notes: actionNotes
        };
      } else if (actionType === 'reject') {
        updates = {
          ...updates,
          status: 'rejected',
          rejection_reason: actionNotes
        };
      } else if (actionType === 'reassign') {
        updates = {
          ...updates,
          assigned_to: assignToFaculty,
          status: 'under_review'
        };
      }

      const { error } = await supabase
        .from('grievances')
        .update(updates)
        .eq('id', selectedGrievance.id);

      if (error) throw error;

      toast({
        title: "Success",
        description: `Grievance ${actionType}d successfully`,
      });

      setIsActionDialogOpen(false);
      setSelectedGrievance(null);
      setActionNotes('');
      setAssignToFaculty('');
      fetchGrievances();
      calculateStats();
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

  const getStatusBadge = (status: string) => {
    const variants: Record<string, "default" | "destructive" | "outline" | "secondary"> = {
      'submitted': 'secondary',
      'under_review': 'outline',
      'resolved': 'default',
      'rejected': 'destructive'
    };

    const icons: Record<string, React.ReactNode> = {
      'submitted': <Clock className="h-3 w-3 mr-1" />,
      'under_review': <MessageSquare className="h-3 w-3 mr-1" />,
      'resolved': <CheckCircle className="h-3 w-3 mr-1" />,
      'rejected': <XCircle className="h-3 w-3 mr-1" />
    };

    return (
      <Badge variant={variants[status] || 'default'} className="flex items-center">
        {icons[status]}
        {status.replace('_', ' ').toUpperCase()}
      </Badge>
    );
  };

  const filteredGrievances = grievances.filter(grievance => {
    const matchesTab = activeTab === 'all' || 
      (activeTab === 'pending' && ['submitted', 'under_review'].includes(grievance.status)) ||
      (activeTab === 'resolved' && grievance.status === 'resolved') ||
      (activeTab === 'rejected' && grievance.status === 'rejected');
    
    const matchesSearch = !searchQuery || 
      grievance.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      grievance.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      grievance.profiles?.full_name.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesCategory = categoryFilter === 'all' || grievance.category === categoryFilter;
    
    return matchesTab && matchesSearch && matchesCategory;
  });

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Admin Grievance Management</h1>
          <p className="text-muted-foreground">Global oversight and management of all grievances</p>
        </div>

        {/* Quick Stats */}
        <div className="grid grid-cols-1 md:grid-cols-6 gap-4">
          <Card>
            <CardContent className="p-4">
              <div className="text-2xl font-bold text-blue-600">{stats.total}</div>
              <p className="text-xs text-muted-foreground">Total</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-2xl font-bold text-yellow-600">{stats.pending}</div>
              <p className="text-xs text-muted-foreground">Pending</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-2xl font-bold text-green-600">{stats.resolved}</div>
              <p className="text-xs text-muted-foreground">Resolved</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-2xl font-bold text-red-600">{stats.rejected}</div>
              <p className="text-xs text-muted-foreground">Rejected</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-2xl font-bold text-purple-600">{stats.avgResolutionDays}</div>
              <p className="text-xs text-muted-foreground">Avg Days</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-2xl font-bold text-red-600">{stats.overdueCases}</div>
              <p className="text-xs text-muted-foreground">Overdue (&gt; 7 days)</p>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <Card>
          <CardContent className="pt-6">
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search grievances..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="px-3 py-2 border rounded-md"
              >
                <option value="all">All Categories</option>
                <option value="academic">Academic</option>
                <option value="hostel">Hostel</option>
                <option value="mess">Mess</option>
                <option value="exam">Exam</option>
                <option value="other">Other</option>
              </select>
            </div>
          </CardContent>
        </Card>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="pending">
              Pending ({filteredGrievances.filter(g => ['submitted', 'under_review'].includes(g.status)).length})
            </TabsTrigger>
            <TabsTrigger value="resolved">
              Resolved ({filteredGrievances.filter(g => g.status === 'resolved').length})
            </TabsTrigger>
            <TabsTrigger value="rejected">
              Rejected ({filteredGrievances.filter(g => g.status === 'rejected').length})
            </TabsTrigger>
            <TabsTrigger value="all">All ({filteredGrievances.length})</TabsTrigger>
          </TabsList>

          <TabsContent value={activeTab}>
            <Card>
              <CardHeader>
                <CardTitle>All Grievances</CardTitle>
                <CardDescription>Manage all student grievances across departments</CardDescription>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="text-center py-8">Loading...</div>
                ) : filteredGrievances.length === 0 ? (
                  <div className="text-center py-8">
                    <MessageSquare className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                    <h3 className="text-lg font-semibold mb-2">No Grievances</h3>
                    <p className="text-muted-foreground">No grievances found matching your criteria</p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Student</TableHead>
                        <TableHead>Title</TableHead>
                        <TableHead>Category</TableHead>
                        <TableHead>Priority</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Date</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredGrievances.map((grievance) => (
                        <TableRow key={grievance.id}>
                          <TableCell>
                            <div>
                              <p className="font-medium">{grievance.profiles?.full_name}</p>
                              <p className="text-sm text-muted-foreground">{grievance.profiles?.user_id_custom}</p>
                              {grievance.profiles?.branch && (
                                <p className="text-xs text-muted-foreground">{grievance.profiles.branch}</p>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div>
                              <p className="font-medium">{grievance.title}</p>
                              <p className="text-sm text-muted-foreground max-w-xs truncate">{grievance.description}</p>
                            </div>
                          </TableCell>
                          <TableCell className="capitalize">{grievance.category}</TableCell>
                          <TableCell>
                            <Badge variant={grievance.priority === 'high' || grievance.priority === 'urgent' ? 'destructive' : 'secondary'}>
                              {grievance.priority}
                            </Badge>
                          </TableCell>
                          <TableCell>{getStatusBadge(grievance.status)}</TableCell>
                          <TableCell>{new Date(grievance.created_at).toLocaleDateString()}</TableCell>
                          <TableCell>
                            <div className="flex gap-2">
                              {['submitted', 'under_review'].includes(grievance.status) && (
                                <>
                                  <Dialog open={isActionDialogOpen} onOpenChange={setIsActionDialogOpen}>
                                    <DialogTrigger asChild>
                                      <Button
                                        size="sm"
                                        onClick={() => {
                                          setSelectedGrievance(grievance);
                                          setActionType('resolve');
                                        }}
                                      >
                                        <CheckCircle className="h-4 w-4 mr-1" />
                                        Resolve
                                      </Button>
                                    </DialogTrigger>
                                    <DialogContent className="max-w-md">
                                      <DialogHeader>
                                        <DialogTitle>
                                          {actionType === 'resolve' ? 'Resolve Grievance' : 
                                           actionType === 'reject' ? 'Reject Grievance' : 'Reassign Grievance'}
                                        </DialogTitle>
                                        <DialogDescription>
                                          {actionType === 'resolve' ? 'Provide resolution notes' : 
                                           actionType === 'reject' ? 'Provide rejection reason' : 'Assign to faculty member'}
                                        </DialogDescription>
                                      </DialogHeader>
                                      <div className="space-y-4">
                                        {actionType === 'reassign' ? (
                                          <div>
                                            <Label htmlFor="faculty">Assign to Faculty</Label>
                                            <Select value={assignToFaculty} onValueChange={setAssignToFaculty}>
                                              <SelectTrigger>
                                                <SelectValue placeholder="Select faculty member" />
                                              </SelectTrigger>
                                              <SelectContent>
                                                <SelectItem value="faculty1">Dr. John Smith</SelectItem>
                                                <SelectItem value="faculty2">Dr. Jane Doe</SelectItem>
                                                <SelectItem value="faculty3">Prof. Mike Johnson</SelectItem>
                                              </SelectContent>
                                            </Select>
                                          </div>
                                        ) : (
                                          <div>
                                            <Label htmlFor="notes">
                                              {actionType === 'resolve' ? 'Resolution Notes' : 'Rejection Reason'}
                                            </Label>
                                            <Textarea
                                              id="notes"
                                              value={actionNotes}
                                              onChange={(e) => setActionNotes(e.target.value)}
                                              placeholder={`Provide detailed ${actionType} information...`}
                                              rows={4}
                                            />
                                          </div>
                                        )}
                                        <div className="flex justify-between pt-4">
                                          <Button variant="outline" onClick={() => setIsActionDialogOpen(false)}>
                                            Cancel
                                          </Button>
                                          <Button onClick={handleAction} disabled={loading}>
                                            {actionType === 'resolve' ? 'Resolve' : 
                                             actionType === 'reject' ? 'Reject' : 'Reassign'}
                                          </Button>
                                        </div>
                                      </div>
                                    </DialogContent>
                                  </Dialog>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => {
                                      setSelectedGrievance(grievance);
                                      setActionType('reject');
                                      setIsActionDialogOpen(true);
                                    }}
                                  >
                                    <XCircle className="h-4 w-4 mr-1" />
                                    Reject
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => {
                                      setSelectedGrievance(grievance);
                                      setActionType('reassign');
                                      setIsActionDialogOpen(true);
                                    }}
                                  >
                                    <Users className="h-4 w-4 mr-1" />
                                    Reassign
                                  </Button>
                                </>
                              )}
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
        </Tabs>
      </div>
    </AppLayout>
  );
};

export default GrievanceManagement;