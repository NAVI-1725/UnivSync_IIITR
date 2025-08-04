import React, { useState, useEffect } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/hooks/use-toast';
import { sendNotification, NotificationTemplates } from '@/lib/notifications';
import { useYearLogic } from '@/hooks/useYearLogic';
import { Plus, Calendar, Clock, Users, BookOpen, Send, Trash2, AlertTriangle } from 'lucide-react';

interface Course {
  id: string;
  course_code: string;
  course_name: string;
  credits: number;
  branch: string;
  target_years: number[];
  is_active: boolean;
}

interface RegistrationSession {
  id: string;
  session_name: string;
  description?: string;
  academic_year: number;
  start_date: string;
  end_date: string;
  target_joining_years: number[];
  status: string;
  instructions?: string;
  created_by: string;
  created_at: string;
  updated_at: string;
}

const RegistrationSessions = () => {
  const { user, userProfile } = useAuth();
  const { getYearBatch, getStudentYearDisplay } = useYearLogic();
  const [sessions, setSessions] = useState<RegistrationSession[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedCourses, setSelectedCourses] = useState<{
    [key: string]: { courseType: string; faculty: string[]; maxEnrollment?: number }
  }>({});

  // Form state
  const [formData, setFormData] = useState({
    session_name: '',
    description: '',
    academic_year: new Date().getFullYear(),
    start_date: '',
    end_date: '',
    target_joining_years: [] as string[],
    instructions: ''
  });

  useEffect(() => {
    if (user) {
      fetchSessions();
      fetchCourses();
    }
  }, [user]);

  const fetchSessions = async () => {
    try {
      const { data, error } = await supabase
        .from('course_registration_sessions')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setSessions(data as RegistrationSession[] || []);
    } catch (error) {
      console.error('Error fetching sessions:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch registration sessions',
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchCourses = async () => {
    try {
      const { data, error } = await supabase
        .from('courses')
        .select('*')
        .eq('is_active', true)
        .order('course_code');

      if (error) throw error;
      setCourses(data || []);
    } catch (error) {
      console.error('Error fetching courses:', error);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (formData.target_joining_years.length === 0) {
      toast({
        title: 'Error',
        description: 'Please select at least one joining year',
        variant: 'destructive'
      });
      return;
    }

    if (!formData.start_date || !formData.end_date) {
      toast({
        title: 'Error',
        description: 'Please set start and end dates',
        variant: 'destructive'
      });
      return;
    }

    if (Object.keys(selectedCourses).length === 0) {
      toast({
        title: 'Error',
        description: 'Please select at least one course',
        variant: 'destructive'
      });
      return;
    }

    try {
      // Create registration session
      const { data: sessionData, error: sessionError } = await supabase
        .from('course_registration_sessions')
        .insert({
          session_name: formData.session_name,
          description: formData.description,
          academic_year: formData.academic_year,
          start_date: formData.start_date,
          end_date: formData.end_date,
          target_joining_years: formData.target_joining_years.map(y => parseInt(y)),
          status: 'draft',
          instructions: formData.instructions,
          created_by: user?.id
        })
        .select()
        .single();

      if (sessionError) throw sessionError;

      // Add session course proposals instead of direct session courses
      const courseProposals = Object.entries(selectedCourses).map(([courseId, config]) => ({
        session_id: sessionData.id,
        course_id: courseId,
        course_type: config.courseType,
        assigned_faculty: config.faculty,
        max_enrollment: config.maxEnrollment,
        proposed_by: user?.id,
        status: 'pending'
      }));

      const { error: coursesError } = await supabase
        .from('session_course_proposals')
        .insert(courseProposals);

      if (coursesError) throw coursesError;

      // Get faculty advisors for the target joining years
      const { data: facultyAdvisors, error: faError } = await supabase
        .from('faculty_advisor_assignments')
        .select(`
          faculty_id,
          profiles!faculty_advisor_assignments_faculty_id_fkey(
            id,
            full_name,
            email
          )
        `)
        .in('joining_year', formData.target_joining_years.map(y => parseInt(y)))
        .eq('is_active', true);

      if (faError) {
        console.error('Error getting faculty advisors:', faError);
      } else if (facultyAdvisors && facultyAdvisors.length > 0) {
        // Notify specific faculty advisors for those batches
        for (const fa of facultyAdvisors) {
          try {
            await supabase.functions.invoke('send-course-assignment-notification', {
              body: {
                facultyId: fa.faculty_id,
                sessionName: formData.session_name,
                courseCount: Object.keys(selectedCourses).length,
                messageType: 'course_proposals_created'
              }
            });
          } catch (notificationError) {
            console.warn('Failed to send notification to faculty advisor:', notificationError);
          }
        }
      } else {
        // Fallback: notify all faculty if no specific advisors found
        const { data: allFaculty } = await supabase
          .from('user_role_assignments')
          .select('user_id')
          .eq('role', 'faculty')
          .eq('is_active', true);

        if (allFaculty) {
          for (const faculty of allFaculty) {
            try {
              await supabase.functions.invoke('send-course-assignment-notification', {
                body: {
                  facultyId: faculty.user_id,
                  sessionName: formData.session_name,
                  courseCount: Object.keys(selectedCourses).length,
                  messageType: 'course_proposals_created'
                }
              });
            } catch (notificationError) {
              console.warn('Failed to send notification to faculty:', notificationError);
            }
          }
        }
      }

      toast({
        title: 'Success',
        description: 'Registration session created successfully. Course proposals sent to faculty advisors for approval.',
      });

      resetForm();
      setIsDialogOpen(false);
      fetchSessions();
    } catch (error) {
      console.error('Error creating session:', error);
      toast({
        title: 'Error',
        description: 'Failed to create registration session',
        variant: 'destructive'
      });
    }
  };

  const activateSession = async (sessionId: string) => {
    try {
      const { error } = await supabase
        .from('course_registration_sessions')
        .update({ status: 'published' })
        .eq('id', sessionId);

      if (error) throw error;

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
            message: 'Course registration is now open. Register before the deadline!',
            type: 'info',
            actionUrl: '/student/course-registration',
            sendEmail: true,
            emailSubject: 'Course Registration Now Available',
            emailContent: 'Course registration is now open. Please login to your dashboard to register for courses before the deadline.'
          });
        }
      }

      toast({
        title: 'Success',
        description: 'Session activated successfully. Students have been notified.',
      });

      fetchSessions();
    } catch (error) {
      console.error('Error activating session:', error);
      toast({
        title: 'Error',
        description: 'Failed to activate session',
        variant: 'destructive'
      });
    }
  };

  const handleDeleteSession = async (sessionId: string) => {
    try {
      // Check if session has any course registrations
      const { data: registrations } = await supabase
        .from('course_registrations')
        .select('id')
        .eq('session_id', sessionId);

      if (registrations && registrations.length > 0) {
        toast({
          title: "Cannot Delete",
          description: "This session has existing course registrations. Cannot delete.",
          variant: "destructive",
        });
        return;
      }

      // Delete course proposals first
      await supabase
        .from('session_course_proposals')
        .delete()
        .eq('session_id', sessionId);

      // Delete the session
      const { error } = await supabase
        .from('course_registration_sessions')
        .delete()
        .eq('id', sessionId);

      if (error) throw error;

      toast({
        title: "Success",
        description: "Registration session deleted successfully",
      });

      fetchSessions();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const handleCourseSelection = (courseId: string, checked: boolean) => {
    if (checked) {
      setSelectedCourses(prev => ({
        ...prev,
        [courseId]: { courseType: 'branch', faculty: [] }
      }));
    } else {
      setSelectedCourses(prev => {
        const newSelected = { ...prev };
        delete newSelected[courseId];
        return newSelected;
      });
    }
  };

  const updateCourseConfig = (courseId: string, field: string, value: any) => {
    setSelectedCourses(prev => ({
      ...prev,
      [courseId]: { ...prev[courseId], [field]: value }
    }));
  };

  const resetForm = () => {
    setFormData({
      session_name: '',
      description: '',
      academic_year: new Date().getFullYear(),
      start_date: '',
      end_date: '',
      target_joining_years: [],
      instructions: ''
    });
    setSelectedCourses({});
  };

  const getStatusBadge = (status: string) => {
    const config = {
      draft: { variant: 'secondary' as const, label: 'Draft' },
      published: { variant: 'default' as const, label: 'Published' },
      active: { variant: 'default' as const, label: 'Active' },
      closed: { variant: 'destructive' as const, label: 'Closed' }
    };
    
    const { variant, label } = config[status as keyof typeof config] || config.draft;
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
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Registration Sessions</h1>
            <p className="text-muted-foreground">
              Create and manage course registration windows for students
            </p>
          </div>
          
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button onClick={resetForm}>
                <Plus className="h-4 w-4 mr-2" />
                Create Session
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Create Registration Session</DialogTitle>
                <DialogDescription>
                  Set up a new course registration window for students
                </DialogDescription>
              </DialogHeader>
              
              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="session_name">Session Name</Label>
                    <Input
                      id="session_name"
                      value={formData.session_name}
                      onChange={(e) => setFormData({ ...formData, session_name: e.target.value })}
                      placeholder="Fall 2024 Registration"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="academic_year">Academic Year</Label>
                    <Input
                      id="academic_year"
                      type="number"
                      value={formData.academic_year}
                      onChange={(e) => setFormData({ ...formData, academic_year: parseInt(e.target.value) })}
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Target Joining Years</Label>
                    <div className="grid grid-cols-3 gap-2">
                      {[2025, 2024, 2023, 2022, 2021, 2020].map(year => (
                        <div key={year} className="flex items-center space-x-2">
                          <Checkbox
                            id={`year-${year}`}
                            checked={formData.target_joining_years.includes(year.toString())}
                            onCheckedChange={(checked) => {
                              if (checked) {
                                setFormData(prev => ({
                                  ...prev,
                                  target_joining_years: [...prev.target_joining_years, year.toString()]
                                }));
                              } else {
                                setFormData(prev => ({
                                  ...prev,
                                  target_joining_years: prev.target_joining_years.filter(y => y !== year.toString())
                                }));
                              }
                            }}
                          />
                          <Label htmlFor={`year-${year}`} className="text-sm">{getYearBatch(year, 'general')}</Label>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="description">Description</Label>
                    <Input
                      id="description"
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      placeholder="Optional description for this session"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="start_date">Registration Start Date</Label>
                    <Input
                      id="start_date"
                      type="date"
                      value={formData.start_date}
                      onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="end_date">Registration End Date</Label>
                    <Input
                      id="end_date"
                      type="date"
                      value={formData.end_date}
                      onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <div className="space-y-4">
                  <Label>Select Courses</Label>
                  <div className="max-h-96 overflow-y-auto border rounded-lg">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-12">Select</TableHead>
                          <TableHead>Course</TableHead>
                          <TableHead>Type</TableHead>
                          <TableHead>Max Enrollment</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {courses.map((course) => (
                          <TableRow key={course.id}>
                            <TableCell>
                              <Checkbox
                                checked={!!selectedCourses[course.id]}
                                onCheckedChange={(checked) => handleCourseSelection(course.id, checked as boolean)}
                              />
                            </TableCell>
                            <TableCell>
                              <div>
                                <div className="font-mono text-sm">{course.course_code}</div>
                                <div className="font-medium">{course.course_name}</div>
                                <div className="text-sm text-muted-foreground">{course.credits} Credits</div>
                              </div>
                            </TableCell>
                            <TableCell>
                              {selectedCourses[course.id] && (
                                <Select
                                  value={selectedCourses[course.id].courseType}
                                  onValueChange={(value) => updateCourseConfig(course.id, 'courseType', value)}
                                >
                                  <SelectTrigger>
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="branch">Branch Course</SelectItem>
                                    <SelectItem value="free_elective">Free Elective</SelectItem>
                                    <SelectItem value="liberal_arts">Liberal Arts</SelectItem>
                                  </SelectContent>
                                </Select>
                              )}
                            </TableCell>
                            <TableCell>
                              {selectedCourses[course.id] && (
                                <Input
                                  type="number"
                                  placeholder="Max students"
                                  value={selectedCourses[course.id].maxEnrollment || ''}
                                  onChange={(e) => updateCourseConfig(course.id, 'maxEnrollment', parseInt(e.target.value))}
                                />
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>
                
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit">
                    Create Session
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Registration Sessions</CardTitle>
            <CardDescription>
              Manage course registration windows and their status
            </CardDescription>
          </CardHeader>
          <CardContent>
            {sessions.length === 0 ? (
              <div className="text-center py-8">
                <Calendar className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground">No registration sessions created yet</p>
                <p className="text-sm text-muted-foreground">
                  Create your first session to start course registrations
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
                            Years: {session.target_joining_years.map(year => getYearBatch(year, 'general')).join(', ')}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>{session.academic_year}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Clock className="h-4 w-4 text-muted-foreground" />
                          {new Date(session.end_date).toLocaleDateString()}
                        </div>
                      </TableCell>
                      <TableCell>
                        {getStatusBadge(session.status)}
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-2">
                          {session.status === 'fa_pending' && (
                            <Button
                              size="sm"
                              onClick={() => activateSession(session.id)}
                            >
                              <Send className="h-4 w-4 mr-1" />
                              Activate
                            </Button>
                          )}
                          {/* Delete button visible only to admin/subadmin regardless of session status */}
                          {(userProfile?.role === 'admin' || userProfile?.role === 'sub_admin') && (
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button variant="outline" size="sm" className="text-destructive hover:bg-destructive hover:text-destructive-foreground">
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle className="flex items-center gap-2">
                                    <AlertTriangle className="h-5 w-5 text-destructive" />
                                    Delete Registration Session
                                  </AlertDialogTitle>
                                  <AlertDialogDescription>
                                    Are you sure you want to delete "{session.session_name}"? This will also delete all associated course proposals and registrations. This action cannot be undone and will impact all faculty and students.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                                  <AlertDialogAction 
                                    onClick={() => handleDeleteSession(session.id)}
                                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                  >
                                    Delete Session
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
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
      </div>
    </AppLayout>
  );
};

export default RegistrationSessions;