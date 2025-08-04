import React, { useState, useEffect } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { BarChart3, Download, AlertTriangle, CheckCircle, Clock, TrendingUp } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useRoleTheme } from '@/hooks/useRoleTheme';
import { toast } from '@/hooks/use-toast';

interface Grievance {
  id: string;
  title: string;
  category: string;
  priority: string;
  status: string;
  created_at: string;
  resolved_at?: string;
  profiles?: {
    full_name: string;
    user_id_custom: string;
  };
}

interface GrievanceStats {
  total: number;
  pending: number;
  resolved: number;
  rejected: number;
  avgResolutionDays: number;
  overdueCases: number;
}

const HodGrievances = () => {
  useRoleTheme();
  const { userProfile } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [grievances, setGrievances] = useState<Grievance[]>([]);
  const [stats, setStats] = useState<GrievanceStats>({
    total: 0,
    pending: 0,
    resolved: 0,
    rejected: 0,
    avgResolutionDays: 0,
    overdueCases: 0
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchGrievances();
  }, [userProfile?.id]);

  const fetchGrievances = async () => {
    if (!userProfile?.id) return;
    
    try {
      setLoading(true);
      
      // For HOD: get grievances from students in their department/branch
      const { data, error } = await supabase
        .from('grievances')
        .select(`
          *,
          profiles!inner(full_name, user_id_custom, branch, role)
        `)
        .eq('profiles.branch', userProfile.branch)
        .order('created_at', { ascending: false });

      if (error) throw error;
      
      const validGrievances = data?.filter(grievance => 
        grievance.profiles && !('error' in grievance.profiles)
      ) || [];
      
      setGrievances(validGrievances as any[]);
      calculateStats(validGrievances);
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

  const calculateStats = (grievanceList: any[]) => {
    const total = grievanceList.length;
    const pending = grievanceList.filter(g => ['submitted', 'under_review'].includes(g.status)).length;
    const resolved = grievanceList.filter(g => g.status === 'resolved').length;
    const rejected = grievanceList.filter(g => g.status === 'rejected').length;
    
    // Calculate average resolution time
    const resolvedGrievances = grievanceList.filter(g => g.status === 'resolved' && g.resolved_at);
    const avgResolutionDays = resolvedGrievances.length > 0 
      ? resolvedGrievances.reduce((sum, g) => {
          const created = new Date(g.created_at);
          const resolved = new Date(g.resolved_at);
          const days = Math.ceil((resolved.getTime() - created.getTime()) / (1000 * 60 * 60 * 24));
          return sum + days;
        }, 0) / resolvedGrievances.length
      : 0;
    
    // Calculate overdue cases (>7 days pending)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const overdueCases = grievanceList.filter(g => 
      ['submitted', 'under_review'].includes(g.status) && 
      new Date(g.created_at) < sevenDaysAgo
    ).length;

    setStats({
      total,
      pending,
      resolved,
      rejected,
      avgResolutionDays: Math.round(avgResolutionDays * 10) / 10,
      overdueCases
    });
  };

  const exportCSV = () => {
    const csvContent = [
      ['Title', 'Category', 'Priority', 'Status', 'Student', 'Created Date', 'Resolved Date'],
      ...grievances.map(g => [
        g.title,
        g.category,
        g.priority,
        g.status,
        g.profiles?.full_name || '',
        new Date(g.created_at).toLocaleDateString(),
        g.resolved_at ? new Date(g.resolved_at).toLocaleDateString() : ''
      ])
    ].map(row => row.join(',')).join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `grievances_${userProfile?.branch}_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);

    toast({
      title: "Success",
      description: "Grievance report exported successfully",
    });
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
      'under_review': <TrendingUp className="h-3 w-3 mr-1" />,
      'resolved': <CheckCircle className="h-3 w-3 mr-1" />,
      'rejected': <AlertTriangle className="h-3 w-3 mr-1" />
    };

    return (
      <Badge variant={variants[status] || 'default'} className="flex items-center">
        {icons[status]}
        {status.replace('_', ' ').toUpperCase()}
      </Badge>
    );
  };

  const getOverdueGrievances = () => {
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    return grievances.filter(g => 
      ['submitted', 'under_review'].includes(g.status) && 
      new Date(g.created_at) < sevenDaysAgo
    );
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Department Grievances</h1>
            <p className="text-muted-foreground">Track and oversee department grievance resolution</p>
          </div>
          <Button onClick={exportCSV} variant="outline">
            <Download className="h-4 w-4 mr-2" />
            Export CSV
          </Button>
        </div>

        {/* Stats Overview */}
        <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
          <Card>
            <CardContent className="p-4">
              <div className="text-2xl font-bold">{stats.total}</div>
              <p className="text-xs text-muted-foreground">Total Grievances</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-2xl font-bold text-orange-600">{stats.pending}</div>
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
              <div className="text-2xl font-bold">{stats.avgResolutionDays}</div>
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

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="pending">Pending ({stats.pending})</TabsTrigger>
            <TabsTrigger value="overdue">Overdue ({stats.overdueCases})</TabsTrigger>
            <TabsTrigger value="all">All Grievances</TabsTrigger>
          </TabsList>

          <TabsContent value="overview">
            <div className="grid md:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>Category Distribution</CardTitle>
                </CardHeader>
                <CardContent>
                  {['academic', 'hostel', 'mess', 'exam', 'other'].map(category => {
                    const count = grievances.filter(g => g.category === category).length;
                    const percentage = grievances.length > 0 ? (count / grievances.length * 100).toFixed(1) : 0;
                    return (
                      <div key={category} className="flex justify-between items-center py-2">
                        <span className="capitalize">{category}</span>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline">{count}</Badge>
                          <span className="text-sm text-muted-foreground">{percentage}%</span>
                        </div>
                      </div>
                    );
                  })}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Resolution Trends</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex justify-between">
                      <span>Resolution Rate</span>
                      <span className="font-medium">
                        {stats.total > 0 ? ((stats.resolved / stats.total) * 100).toFixed(1) : 0}%
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Avg Resolution Time</span>
                      <span className="font-medium">{stats.avgResolutionDays} days</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Overdue Cases</span>
                      <span className="font-medium text-red-600">{stats.overdueCases}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="pending">
            <Card>
              <CardHeader>
                <CardTitle>Pending Grievances</CardTitle>
                <CardDescription>Grievances awaiting resolution</CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Student</TableHead>
                      <TableHead>Title</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Priority</TableHead>
                      <TableHead>Days Pending</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {grievances.filter(g => ['submitted', 'under_review'].includes(g.status)).map((grievance) => {
                      const daysPending = Math.ceil((new Date().getTime() - new Date(grievance.created_at).getTime()) / (1000 * 60 * 60 * 24));
                      return (
                        <TableRow key={grievance.id}>
                          <TableCell>
                            <div>
                              <p className="font-medium">{grievance.profiles?.full_name}</p>
                              <p className="text-sm text-muted-foreground">{grievance.profiles?.user_id_custom}</p>
                            </div>
                          </TableCell>
                          <TableCell className="font-medium">{grievance.title}</TableCell>
                          <TableCell className="capitalize">{grievance.category}</TableCell>
                          <TableCell>
                            <Badge variant={grievance.priority === 'high' || grievance.priority === 'urgent' ? 'destructive' : 'secondary'}>
                              {grievance.priority}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <span className={daysPending > 7 ? 'text-red-600 font-medium' : ''}>{daysPending}</span>
                          </TableCell>
                          <TableCell>{getStatusBadge(grievance.status)}</TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="overdue">
            <Card>
              <CardHeader>
                <CardTitle>Overdue Grievances</CardTitle>
                <CardDescription>Grievances pending for more than 7 days</CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Student</TableHead>
                      <TableHead>Title</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Priority</TableHead>
                      <TableHead>Days Overdue</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {getOverdueGrievances().map((grievance) => {
                      const daysOverdue = Math.ceil((new Date().getTime() - new Date(grievance.created_at).getTime()) / (1000 * 60 * 60 * 24));
                      return (
                        <TableRow key={grievance.id}>
                          <TableCell>
                            <div>
                              <p className="font-medium">{grievance.profiles?.full_name}</p>
                              <p className="text-sm text-muted-foreground">{grievance.profiles?.user_id_custom}</p>
                            </div>
                          </TableCell>
                          <TableCell className="font-medium">{grievance.title}</TableCell>
                          <TableCell className="capitalize">{grievance.category}</TableCell>
                          <TableCell>
                            <Badge variant="destructive">{grievance.priority}</Badge>
                          </TableCell>
                          <TableCell>
                            <span className="text-red-600 font-medium">{daysOverdue}</span>
                          </TableCell>
                          <TableCell>{getStatusBadge(grievance.status)}</TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="all">
            <Card>
              <CardHeader>
                <CardTitle>All Department Grievances</CardTitle>
                <CardDescription>Complete grievance history</CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Student</TableHead>
                      <TableHead>Title</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Priority</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Created</TableHead>
                      <TableHead>Resolved</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {grievances.map((grievance) => (
                      <TableRow key={grievance.id}>
                        <TableCell>
                          <div>
                            <p className="font-medium">{grievance.profiles?.full_name}</p>
                            <p className="text-sm text-muted-foreground">{grievance.profiles?.user_id_custom}</p>
                          </div>
                        </TableCell>
                        <TableCell className="font-medium">{grievance.title}</TableCell>
                        <TableCell className="capitalize">{grievance.category}</TableCell>
                        <TableCell>
                          <Badge variant={grievance.priority === 'high' || grievance.priority === 'urgent' ? 'destructive' : 'secondary'}>
                            {grievance.priority}
                          </Badge>
                        </TableCell>
                        <TableCell>{getStatusBadge(grievance.status)}</TableCell>
                        <TableCell>{new Date(grievance.created_at).toLocaleDateString()}</TableCell>
                        <TableCell>
                          {grievance.resolved_at ? new Date(grievance.resolved_at).toLocaleDateString() : '-'}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
};

export default HodGrievances;