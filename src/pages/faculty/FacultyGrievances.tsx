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
import { CheckCircle, XCircle, Clock, MessageSquare, Filter, Search } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useRoleTheme } from '@/hooks/useRoleTheme';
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
  profiles?: {
    full_name: string;
    user_id_custom: string;
    email: string;
  };
}

const FacultyGrievances = () => {
  useRoleTheme();
  const { userProfile } = useAuth();
  const [activeTab, setActiveTab] = useState('pending');
  const [grievances, setGrievances] = useState<Grievance[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedGrievance, setSelectedGrievance] = useState<Grievance | null>(null);
  const [isActionDialogOpen, setIsActionDialogOpen] = useState(false);
  const [actionType, setActionType] = useState<'resolve' | 'reject'>('resolve');
  const [actionNotes, setActionNotes] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');

  useEffect(() => {
    fetchGrievances();
  }, [userProfile?.id]);

  const fetchGrievances = async () => {
    if (!userProfile?.id) return;
    
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('grievances')
        .select(`
          *,
          profiles(full_name, user_id_custom, email)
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

  const handleAction = async () => {
    if (!selectedGrievance || !actionNotes.trim()) {
      toast({
        title: "Error",
        description: "Please provide resolution notes",
        variant: "destructive",
      });
      return;
    }

    try {
      setLoading(true);
      
      const updates: any = {
        status: actionType === 'resolve' ? 'resolved' : 'rejected',
        updated_at: new Date().toISOString()
      };

      if (actionType === 'resolve') {
        updates.resolved_by = userProfile?.id;
        updates.resolved_at = new Date().toISOString();
        updates.resolution_notes = actionNotes;
      } else {
        updates.rejection_reason = actionNotes;
      }

      const { error } = await supabase
        .from('grievances')
        .update(updates)
        .eq('id', selectedGrievance.id);

      if (error) throw error;

      toast({
        title: "Success",
        description: `Grievance ${actionType === 'resolve' ? 'resolved' : 'rejected'} successfully`,
      });

      setIsActionDialogOpen(false);
      setSelectedGrievance(null);
      setActionNotes('');
      fetchGrievances();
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
          <h1 className="text-3xl font-bold text-foreground">Faculty Grievances</h1>
          <p className="text-muted-foreground">Review and resolve student grievances</p>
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
                <CardTitle>Grievances</CardTitle>
                <CardDescription>Manage student grievances</CardDescription>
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
                            {['submitted', 'under_review'].includes(grievance.status) && (
                              <div className="flex gap-2">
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
                                        {actionType === 'resolve' ? 'Resolve Grievance' : 'Reject Grievance'}
                                      </DialogTitle>
                                      <DialogDescription>
                                        Provide {actionType === 'resolve' ? 'resolution notes' : 'rejection reason'}
                                      </DialogDescription>
                                    </DialogHeader>
                                    <div className="space-y-4">
                                      <div>
                                        <Label htmlFor="notes">
                                          {actionType === 'resolve' ? 'Resolution Notes' : 'Rejection Reason'}
                                        </Label>
                                        <Textarea
                                          id="notes"
                                          value={actionNotes}
                                          onChange={(e) => setActionNotes(e.target.value)}
                                          placeholder={`Provide detailed ${actionType === 'resolve' ? 'resolution' : 'rejection'} information...`}
                                          rows={4}
                                        />
                                      </div>
                                      <div className="flex justify-between pt-4">
                                        <Button variant="outline" onClick={() => setIsActionDialogOpen(false)}>
                                          Cancel
                                        </Button>
                                        <Button onClick={handleAction} disabled={loading}>
                                          {actionType === 'resolve' ? 'Resolve' : 'Reject'}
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
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
};

export default FacultyGrievances;