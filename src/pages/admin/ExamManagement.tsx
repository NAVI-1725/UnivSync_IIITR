import React, { useState, useEffect } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { BookOpen, Clock, MapPin, Plus, Edit, Users, Settings } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { format } from 'date-fns';

interface Exam {
  id: string;
  session_id: string;
  course_id: string;
  exam_name: string;
  exam_code: string;
  exam_date: string;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  exam_type: string;
  venue_id: string;
  max_students?: number;
  instructions?: string;
  materials_allowed: string[];
  status: string;
  courses?: { course_name: string; course_code: string } | null;
  exam_venues?: { venue_name: string; venue_code: string } | null;
  exam_sessions?: { session_name: string } | null;
}

interface Course {
  id: string;
  course_name: string;
  course_code: string;
}

interface ExamSession {
  id: string;
  session_name: string;
}

interface ExamVenue {
  id: string;
  venue_name: string;
  venue_code: string;
  total_capacity: number;
}

const examSchema = z.object({
  session_id: z.string().min(1, 'Session is required'),
  course_id: z.string().min(1, 'Course is required'),
  exam_name: z.string().min(1, 'Exam name is required'),
  exam_code: z.string().min(1, 'Exam code is required'),
  exam_date: z.string().min(1, 'Exam date is required'),
  start_time: z.string().min(1, 'Start time is required'),
  end_time: z.string().min(1, 'End time is required'),
  exam_type: z.string().min(1, 'Exam type is required'),
  venue_id: z.string().min(1, 'Venue is required'),
  max_students: z.number().optional(),
  instructions: z.string().optional(),
  materials_allowed: z.string().optional(),
});

type ExamFormData = z.infer<typeof examSchema>;

export default function ExamManagement() {
  const [exams, setExams] = useState<Exam[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [sessions, setSessions] = useState<ExamSession[]>([]);
  const [venues, setVenues] = useState<ExamVenue[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingExam, setEditingExam] = useState<Exam | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const form = useForm<ExamFormData>({
    resolver: zodResolver(examSchema),
    defaultValues: {
      session_id: '',
      course_id: '',
      exam_name: '',
      exam_code: '',
      exam_date: '',
      start_time: '',
      end_time: '',
      exam_type: 'theory',
      venue_id: '',
      max_students: undefined,
      instructions: '',
      materials_allowed: '',
    },
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [examsResult, coursesResult, sessionsResult, venuesResult] = await Promise.all([
        supabase
          .from('exams')
          .select(`
            *,
            courses(course_name, course_code),
            exam_venues(venue_name, venue_code),
            exam_sessions(session_name)
          `)
          .order('exam_date', { ascending: true }),
        supabase
          .from('courses')
          .select('id, course_name, course_code')
          .eq('is_active', true),
        supabase
          .from('exam_sessions')
          .select('id, session_name')
          .in('status', ['active', 'published']),
        supabase
          .from('exam_venues')
          .select('id, venue_name, venue_code, total_capacity')
          .eq('is_active', true)
      ]);

      if (examsResult.error) throw examsResult.error;
      if (coursesResult.error) throw coursesResult.error;
      if (sessionsResult.error) throw sessionsResult.error;
      if (venuesResult.error) throw venuesResult.error;

      setExams((examsResult.data || []) as unknown as Exam[]);
      setCourses(coursesResult.data || []);
      setSessions(sessionsResult.data || []);
      setVenues(venuesResult.data || []);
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

  const onSubmit = async (data: ExamFormData) => {
    try {
      const user = await supabase.auth.getUser();
      const materialsArray = data.materials_allowed ? data.materials_allowed.split(',').map(m => m.trim()) : [];
      
      // Calculate duration in minutes
      const startTime = new Date(`2000-01-01T${data.start_time}`);
      const endTime = new Date(`2000-01-01T${data.end_time}`);
      const durationMinutes = (endTime.getTime() - startTime.getTime()) / (1000 * 60);
      
      const examData = {
        session_id: data.session_id,
        course_id: data.course_id,
        exam_name: data.exam_name,
        exam_code: data.exam_code,
        exam_date: data.exam_date,
        start_time: data.start_time,
        end_time: data.end_time,
        duration_minutes: durationMinutes,
        exam_type: data.exam_type,
        venue_id: data.venue_id,
        max_students: data.max_students || null,
        instructions: data.instructions || null,
        materials_allowed: materialsArray,
        created_by: user.data.user?.id || '',
      };

      let result;
      if (editingExam) {
        result = await supabase
          .from('exams')
          .update(examData)
          .eq('id', editingExam.id);
      } else {
        result = await supabase
          .from('exams')
          .insert(examData);
      }

      if (result.error) throw result.error;

      toast({
        title: "Success",
        description: `Exam ${editingExam ? 'updated' : 'created'} successfully`,
      });

      await fetchData();
      setIsDialogOpen(false);
      setEditingExam(null);
      form.reset();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const handleEdit = (exam: Exam) => {
    setEditingExam(exam);
    form.reset({
      session_id: exam.session_id,
      course_id: exam.course_id,
      exam_name: exam.exam_name,
      exam_code: exam.exam_code,
      exam_date: exam.exam_date,
      start_time: exam.start_time,
      end_time: exam.end_time,
      exam_type: exam.exam_type,
      venue_id: exam.venue_id,
      max_students: exam.max_students || undefined,
      instructions: exam.instructions || '',
      materials_allowed: exam.materials_allowed.join(', '),
    });
    setIsDialogOpen(true);
  };

  const handleAutoAllocateSeats = async (examId: string) => {
    try {
      const { data, error } = await supabase.rpc('auto_allocate_seats', {
        p_exam_id: examId
      });

      if (error) throw error;

      toast({
        title: "Success",
        description: `${data} seats allocated successfully`,
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const getStatusColor = (status: string) => {
    const colorMap: Record<string, string> = {
      scheduled: 'bg-blue-100 text-blue-800',
      ongoing: 'bg-yellow-100 text-yellow-800',
      completed: 'bg-green-100 text-green-800',
      cancelled: 'bg-red-100 text-red-800',
    };
    return colorMap[status] || 'bg-gray-100 text-gray-800';
  };

  return (
    <AppLayout>
      <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <BookOpen className="h-6 w-6" />
          <h1 className="text-3xl font-bold">Exam Management</h1>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={() => {
              setEditingExam(null);
              form.reset();
            }}>
              <Plus className="h-4 w-4 mr-2" />
              Schedule Exam
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-3xl">
            <DialogHeader>
              <DialogTitle>
                {editingExam ? 'Edit Exam' : 'Schedule New Exam'}
              </DialogTitle>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="session_id"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Exam Session</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select session" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {sessions.map(session => (
                              <SelectItem key={session.id} value={session.id}>
                                {session.session_name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="course_id"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Course</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select course" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {courses.map(course => (
                              <SelectItem key={course.id} value={course.id}>
                                {course.course_code} - {course.course_name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="exam_name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Exam Name</FormLabel>
                        <FormControl>
                          <Input placeholder="End Semester Examination" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="exam_code"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Exam Code</FormLabel>
                        <FormControl>
                          <Input placeholder="ESE2024001" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <FormField
                    control={form.control}
                    name="exam_date"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Exam Date</FormLabel>
                        <FormControl>
                          <Input type="date" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="start_time"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Start Time</FormLabel>
                        <FormControl>
                          <Input type="time" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="end_time"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>End Time</FormLabel>
                        <FormControl>
                          <Input type="time" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <FormField
                    control={form.control}
                    name="exam_type"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Exam Type</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select type" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="theory">Theory</SelectItem>
                            <SelectItem value="practical">Practical</SelectItem>
                            <SelectItem value="viva">Viva</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="venue_id"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Venue</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select venue" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {venues.map(venue => (
                              <SelectItem key={venue.id} value={venue.id}>
                                {venue.venue_code} - {venue.venue_name} ({venue.total_capacity})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="max_students"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Max Students</FormLabel>
                        <FormControl>
                          <Input 
                            type="number" 
                            placeholder="Optional"
                            {...field}
                            onChange={(e) => field.onChange(e.target.value ? parseInt(e.target.value) : undefined)}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="materials_allowed"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Materials Allowed (comma-separated)</FormLabel>
                      <FormControl>
                        <Input placeholder="Calculator, Graph sheets, Pen" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="instructions"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Special Instructions</FormLabel>
                      <FormControl>
                        <Textarea 
                          placeholder="Any special instructions for this exam"
                          className="min-h-[80px]"
                          {...field} 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="flex justify-end gap-2 pt-4">
                  <Button 
                    type="button" 
                    variant="outline" 
                    onClick={() => setIsDialogOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit">
                    {editingExam ? 'Update' : 'Schedule'}
                  </Button>
                </div>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card className="bg-background/60 backdrop-blur-sm border-border/50">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Exams</CardTitle>
            <BookOpen className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{exams.length}</div>
          </CardContent>
        </Card>
        
        <Card className="bg-background/60 backdrop-blur-sm border-border/50">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Scheduled</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {exams.filter(e => e.status === 'scheduled').length}
            </div>
          </CardContent>
        </Card>
        
        <Card className="bg-background/60 backdrop-blur-sm border-border/50">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Completed</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {exams.filter(e => e.status === 'completed').length}
            </div>
          </CardContent>
        </Card>
        
        <Card className="bg-background/60 backdrop-blur-sm border-border/50">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Venues</CardTitle>
            <MapPin className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{venues.length}</div>
          </CardContent>
        </Card>
      </div>

      <Card className="bg-background/60 backdrop-blur-sm border-border/50">
        <CardHeader>
          <CardTitle>Scheduled Exams</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Exam</TableHead>
                  <TableHead>Course</TableHead>
                  <TableHead>Session</TableHead>
                  <TableHead>Date & Time</TableHead>
                  <TableHead>Venue</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {exams.map((exam) => (
                  <TableRow key={exam.id}>
                    <TableCell>
                      <div>
                        <div className="font-medium">{exam.exam_name}</div>
                        <div className="text-sm text-muted-foreground">{exam.exam_code}</div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div>
                        <div className="font-medium">{exam.courses?.course_code}</div>
                        <div className="text-sm text-muted-foreground">{exam.courses?.course_name}</div>
                      </div>
                    </TableCell>
                    <TableCell className="text-sm">{exam.exam_sessions?.session_name}</TableCell>
                    <TableCell>
                      <div className="text-sm">
                        <div>{format(new Date(exam.exam_date), 'MMM dd, yyyy')}</div>
                        <div className="text-muted-foreground">
                          {exam.start_time} - {exam.end_time}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="text-sm">
                        <div className="font-medium">{exam.exam_venues?.venue_code}</div>
                        <div className="text-muted-foreground">{exam.exam_venues?.venue_name}</div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{exam.exam_type}</Badge>
                    </TableCell>
                    <TableCell>
                      <Badge className={getStatusColor(exam.status)}>
                        {exam.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleEdit(exam)}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleAutoAllocateSeats(exam.id)}
                          title="Auto-allocate seats"
                        >
                          <Settings className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
      </div>
    </AppLayout>
  );
}