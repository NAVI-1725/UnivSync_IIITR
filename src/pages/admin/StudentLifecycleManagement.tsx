import React, { useState, useEffect } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from '@/hooks/use-toast';
import { 
  GraduationCap, 
  Users, 
  Calendar, 
  AlertTriangle, 
  CheckCircle, 
  Archive,
  User,
  BookOpen,
  Clock
} from 'lucide-react';
import { 
  Dialog, 
  DialogContent, 
  DialogDescription, 
  DialogHeader, 
  DialogTitle, 
  DialogTrigger 
} from '@/components/ui/dialog';
import { 
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

interface BatchData {
  branch: 'cs' | 'ece' | 'ee' | 'me' | 'ce' | 'it' | 'bt' | 'ch';
  joining_year: number;
  student_count: number;
  should_graduate: boolean;
  current_year: number;
}

interface BatchLifecycle {
  id: string;
  branch: 'cs' | 'ece' | 'ee' | 'me' | 'ce' | 'it' | 'bt' | 'ch';
  joining_year: number;
  graduation_year: number | null;
  total_students: number;
  graduated_students: number;
  status: string;
  finalized_by: string | null;
  finalized_at: string | null;
  created_at: string;
}

interface AlumniStats {
  total_alumni: number;
  recent_graduates: number;
  batches_graduated: number;
}

const StudentLifecycleManagement = () => {
  const { userProfile } = useAuth();
  const [eligibleBatches, setEligibleBatches] = useState<BatchData[]>([]);
  const [batchLifecycles, setBatchLifecycles] = useState<BatchLifecycle[]>([]);
  const [alumniStats, setAlumniStats] = useState<AlumniStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [graduatingBatch, setGraduatingBatch] = useState<BatchData | null>(null);
  const [customGradYear, setCustomGradYear] = useState<string>('');
  const [currentAcademicYear, setCurrentAcademicYear] = useState<number>(2025);

  useEffect(() => {
    if (userProfile) {
      fetchData();
    }
  }, [userProfile]);

  const fetchData = async () => {
    try {
      setLoading(true);
      
      // Get current academic year
      const { data: settings } = await supabase
        .from('system_settings')
        .select('value')
        .eq('key', 'current_academic_year')
        .single();
      
      if (settings) {
        const year = typeof settings.value === 'string' ? parseInt(settings.value) : settings.value as number;
        setCurrentAcademicYear(year);
        setCustomGradYear(year.toString());
      }

      // Get graduation eligible batches
      const { data: eligibleData, error: eligibleError } = await supabase
        .rpc('get_graduation_eligible_batches');

      if (eligibleError) throw eligibleError;
      setEligibleBatches(eligibleData || []);

      // Get batch lifecycle records
      const { data: lifecycleData, error: lifecycleError } = await supabase
        .from('batch_lifecycle')
        .select('*')
        .order('joining_year', { ascending: false });

      if (lifecycleError) throw lifecycleError;
      setBatchLifecycles((lifecycleData || []) as BatchLifecycle[]);

      // Get alumni statistics
      const { data: alumniData, error: alumniError } = await supabase
        .from('profiles')
        .select('is_alumni, graduation_year, created_at')
        .eq('role', 'student');

      if (alumniError) throw alumniError;
      
      const alumni = alumniData?.filter(p => p.is_alumni) || [];
      const thisYear = new Date().getFullYear();
      const recentGrads = alumni.filter(a => a.graduation_year === thisYear);
      const graduatedBatches = new Set(alumni.map(a => a.graduation_year)).size;

      setAlumniStats({
        total_alumni: alumni.length,
        recent_graduates: recentGrads.length,
        batches_graduated: graduatedBatches
      });

    } catch (error) {
      console.error('Error fetching data:', error);
      toast({
        title: "Error",
        description: "Failed to fetch lifecycle data",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleGraduateBatch = async (batch: BatchData, graduationYear?: number) => {
    try {
      const gradYear = graduationYear || currentAcademicYear;
      
      const { data, error } = await supabase
        .rpc('mark_batch_graduated', {
          p_branch: batch.branch as any,
          p_joining_year: batch.joining_year,
          p_graduation_year: gradYear
        });

      if (error) throw error;

      const result = data as any;
      toast({
        title: "Batch Graduated Successfully",
        description: `${result.graduated_students} students from ${batch.branch} ${batch.joining_year} batch have been marked as alumni.`,
      });

      // Refresh data
      await fetchData();
      setGraduatingBatch(null);
      setCustomGradYear(currentAcademicYear.toString());

    } catch (error) {
      console.error('Error graduating batch:', error);
      toast({
        title: "Error",
        description: "Failed to graduate batch",
        variant: "destructive",
      });
    }
  };

  const getBatchStatus = (batch: BatchData) => {
    if (batch.should_graduate) {
      return <Badge variant="destructive"><AlertTriangle className="w-3 h-3 mr-1" />Should Graduate</Badge>;
    }
    return <Badge variant="secondary"><Clock className="w-3 h-3 mr-1" />Year {batch.current_year}</Badge>;
  };

  const getLifecycleStatus = (lifecycle: BatchLifecycle) => {
    switch (lifecycle.status) {
      case 'graduated':
        return <Badge variant="default"><GraduationCap className="w-3 h-3 mr-1" />Graduated</Badge>;
      case 'archived':
        return <Badge variant="secondary"><Archive className="w-3 h-3 mr-1" />Archived</Badge>;
      default:
        return <Badge variant="outline"><Users className="w-3 h-3 mr-1" />Active</Badge>;
    }
  };

  if (loading) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center min-h-screen">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
            <p className="mt-2 text-muted-foreground">Loading lifecycle data...</p>
          </div>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Student Lifecycle Management</h1>
          <p className="text-muted-foreground">Manage student batches, graduation, and alumni status</p>
        </div>
        <Button variant="outline" onClick={fetchData}>
          <BookOpen className="w-4 h-4 mr-2" />
          Refresh Data
        </Button>
      </div>

      {/* Statistics Cards */}
      {alumniStats && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center space-x-2">
                <GraduationCap className="w-8 h-8 text-primary" />
                <div>
                  <p className="text-2xl font-bold">{alumniStats.total_alumni}</p>
                  <p className="text-sm text-muted-foreground">Total Alumni</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center space-x-2">
                <User className="w-8 h-8 text-green-600" />
                <div>
                  <p className="text-2xl font-bold">{alumniStats.recent_graduates}</p>
                  <p className="text-sm text-muted-foreground">Recent Graduates ({new Date().getFullYear()})</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center space-x-2">
                <Calendar className="w-8 h-8 text-blue-600" />
                <div>
                  <p className="text-2xl font-bold">{alumniStats.batches_graduated}</p>
                  <p className="text-sm text-muted-foreground">Batches Graduated</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <Tabs defaultValue="eligible" className="space-y-4">
        <TabsList>
          <TabsTrigger value="eligible">Graduation Eligible</TabsTrigger>
          <TabsTrigger value="lifecycle">Batch History</TabsTrigger>
        </TabsList>

        <TabsContent value="eligible" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Batches Eligible for Graduation</CardTitle>
              <CardDescription>
                Batches that have completed 4+ years and are eligible for graduation marking
              </CardDescription>
            </CardHeader>
            <CardContent>
              {eligibleBatches.length === 0 ? (
                <div className="text-center py-8">
                  <GraduationCap className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">No batches eligible for graduation</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {eligibleBatches.map((batch) => (
                    <div
                      key={`${batch.branch}-${batch.joining_year}`}
                      className="flex items-center justify-between p-4 border rounded-lg"
                    >
                      <div className="flex items-center space-x-4">
                        <div>
                          <h3 className="font-semibold">
                            {batch.branch.toUpperCase()} - {batch.joining_year} Batch
                          </h3>
                          <p className="text-sm text-muted-foreground">
                            {batch.student_count} students • Currently in Year {batch.current_year}
                          </p>
                        </div>
                        {getBatchStatus(batch)}
                      </div>

                      <div className="flex items-center space-x-2">
                        <Dialog>
                          <DialogTrigger asChild>
                            <Button 
                              variant="outline" 
                              size="sm"
                              onClick={() => setGraduatingBatch(batch)}
                            >
                              <GraduationCap className="w-4 h-4 mr-2" />
                              Graduate Batch
                            </Button>
                          </DialogTrigger>
                          <DialogContent>
                            <DialogHeader>
                              <DialogTitle>Graduate Batch</DialogTitle>
                              <DialogDescription>
                                Mark {batch.branch.toUpperCase()} {batch.joining_year} batch as graduated
                              </DialogDescription>
                            </DialogHeader>
                            
                            <div className="space-y-4">
                              <div className="space-y-2">
                                <Label htmlFor="graduation-year">Graduation Year</Label>
                                <Input
                                  id="graduation-year"
                                  type="number"
                                  value={customGradYear}
                                  onChange={(e) => setCustomGradYear(e.target.value)}
                                  placeholder="2024"
                                />
                              </div>
                              
                              <div className="bg-muted p-4 rounded-lg">
                                <p className="text-sm">
                                  <strong>Batch:</strong> {batch.branch.toUpperCase()} {batch.joining_year}<br />
                                  <strong>Students:</strong> {batch.student_count}<br />
                                  <strong>Current Year:</strong> {batch.current_year}
                                </p>
                              </div>

                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <Button className="w-full">
                                    <GraduationCap className="w-4 h-4 mr-2" />
                                    Confirm Graduation
                                  </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                  <AlertDialogHeader>
                                    <AlertDialogTitle>Confirm Batch Graduation</AlertDialogTitle>
                                    <AlertDialogDescription>
                                      This will mark all {batch.student_count} students in {batch.branch.toUpperCase()} {batch.joining_year} batch as alumni. 
                                      They will have restricted access and their academic records will be frozen. This action cannot be undone.
                                    </AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <AlertDialogFooter>
                                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                                    <AlertDialogAction
                                      onClick={() => handleGraduateBatch(batch, parseInt(customGradYear))}
                                    >
                                      Graduate Batch
                                    </AlertDialogAction>
                                  </AlertDialogFooter>
                                </AlertDialogContent>
                              </AlertDialog>
                            </div>
                          </DialogContent>
                        </Dialog>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="lifecycle" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Batch Lifecycle History</CardTitle>
              <CardDescription>
                Complete history of all batches and their graduation status
              </CardDescription>
            </CardHeader>
            <CardContent>
              {batchLifecycles.length === 0 ? (
                <div className="text-center py-8">
                  <Archive className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">No batch lifecycle records found</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {batchLifecycles.map((lifecycle) => (
                    <div
                      key={lifecycle.id}
                      className="flex items-center justify-between p-4 border rounded-lg"
                    >
                      <div className="flex items-center space-x-4">
                        <div>
                          <h3 className="font-semibold">
                            {lifecycle.branch.toUpperCase()} - {lifecycle.joining_year} Batch
                          </h3>
                          <p className="text-sm text-muted-foreground">
                            {lifecycle.graduated_students}/{lifecycle.total_students} graduated
                            {lifecycle.graduation_year && ` • Graduated in ${lifecycle.graduation_year}`}
                            {lifecycle.finalized_at && (
                              <> • Finalized on {new Date(lifecycle.finalized_at).toLocaleDateString()}</>
                            )}
                          </p>
                        </div>
                        {getLifecycleStatus(lifecycle)}
                      </div>

                      <div className="flex items-center space-x-2">
                        <Badge variant="outline">
                          {lifecycle.graduated_students} / {lifecycle.total_students}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
      </div>
    </AppLayout>
  );
};

export default StudentLifecycleManagement;