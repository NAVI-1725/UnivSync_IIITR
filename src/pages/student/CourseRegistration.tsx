import React, { useState, useEffect } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Checkbox } from '@/components/ui/checkbox';
import { Progress } from '@/components/ui/progress';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/hooks/use-toast';
import { sendNotification } from '@/lib/notifications';
import { BookOpen, Clock, CheckCircle, XCircle, AlertCircle, Calendar, Users, Target, Award, AlertTriangle } from 'lucide-react';
import { Label } from '@/components/ui/label';

interface SessionCourse {
  id: string;
  course_id: string;
  course_type: string;
  max_enrollment: number;
  assigned_faculty: string[];
  courses: {
    id: string;
    course_code: string;
    course_name: string;
    credits: number;
    branch: string;
  };
}

interface RegistrationSession {
  id: string;
  session_name: string;
  academic_year: number;
  semester: number[];
  branches: string[];
  deadline: string;
  status: string;
  session_courses: SessionCourse[];
}

interface CreditLimits {
  id: string;
  min_total_credits: number;
  max_total_credits: number;
  min_branch_credits: number;
  min_free_elective_credits: number;
  min_liberal_arts_credits: number;
}

interface CourseRegistration {
  id: string;
  course_id: string;
  session_id: string;
  status: string;
  registration_date: string;
  courses: {
    course_code: string;
    course_name: string;
    credits: number;
  };
}

const CourseRegistration = () => {
  const { user, userProfile } = useAuth();
  const [activeSessions, setActiveSessions] = useState<RegistrationSession[]>([]);
  const [selectedSession, setSelectedSession] = useState<RegistrationSession | null>(null);
  const [creditLimits, setCreditLimits] = useState<CreditLimits | null>(null);
  const [myRegistrations, setMyRegistrations] = useState<CourseRegistration[]>([]);
  const [selectedCourses, setSelectedCourses] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Credit calculation state
  const [currentCredits, setCurrentCredits] = useState({
    total: 0,
    branch: 0,
    free_elective: 0,
    liberal_arts: 0
  });

  useEffect(() => {
    if (user) {
      fetchActiveSessions();
      fetchMyRegistrations();
    }
  }, [user]);

  useEffect(() => {
    if (selectedSession) {
      fetchCreditLimits(selectedSession.id);
    }
  }, [selectedSession]);

  useEffect(() => {
    calculateCurrentCredits();
  }, [selectedCourses, selectedSession]);

  const fetchActiveSessions = async () => {
    try {
      const userIdCustom = userProfile?.user_id_custom;
      if (!userIdCustom) return;
      
      // Parse branch from ID (e.g., CS22B1001 -> branch: cs)
      const branchMatch = userIdCustom.match(/^([A-Z]+)/);
      if (!branchMatch) return;
      
      const branch = branchMatch[1].toLowerCase();
      
      // Get published courses directly instead of using complex joins
      const { data: sessionData, error: sessionError } = await supabase
        .from('registration_sessions')
        .select('*')
        .eq('status', 'active')
        .contains('branches', [branch])
        .order('created_at', { ascending: false });

      if (sessionError) throw sessionError;

      let sessions = [];
      
      // For each session, get available courses
      for (const session of sessionData || []) {
        const { data: courseData, error: courseError } = await supabase
          .from('courses')
          .select('*')
          .eq('is_active', true)
          .eq('is_published', true)
          .contains('target_years', [new Date().getFullYear() - (userProfile?.joining_year || 2022) + 1]);

        if (!courseError && courseData) {
          sessions.push({
            ...session,
            session_courses: courseData.map(course => ({
              id: course.id,
              course_id: course.id,
              course_type: course.course_type || 'branch',
              max_enrollment: 50, // Default value
              assigned_faculty: [course.faculty_id].filter(Boolean),
              courses: course
            }))
          });
        }
      }
      
      setActiveSessions(sessions);
      
      if (sessions.length > 0 && !selectedSession) {
        setSelectedSession(sessions[0]);
      }
    } catch (error) {
      console.error('Error fetching sessions:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch registration sessions',
        variant: 'destructive'
      });
    }
  };

  const fetchCreditLimits = async (sessionId: string) => {
    try {
      const { data, error } = await supabase
        .from('session_credit_limits')
        .select('*')
        .eq('session_id', sessionId)
        .eq('is_active', true)
        .single();

      if (error && error.code !== 'PGRST116') throw error;
      setCreditLimits(data);
    } catch (error) {
      console.error('Error fetching credit limits:', error);
    }
  };

  const fetchMyRegistrations = async () => {
    try {
      const { data, error } = await supabase
        .from('course_registrations')
        .select(`
          *,
          courses:course_id (course_code, course_name, credits)
        `)
        .eq('student_id', user?.id)
        .order('registration_date', { ascending: false });

      if (error) throw error;
      setMyRegistrations((data as any) || []);
    } catch (error) {
      console.error('Error fetching registrations:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch your registrations',
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };

  const calculateCurrentCredits = () => {
    if (!selectedSession) return;

    let total = 0;
    let branch = 0;
    let free_elective = 0;
    let liberal_arts = 0;

    selectedCourses.forEach(courseId => {
      const sessionCourse = selectedSession.session_courses.find(sc => sc.course_id === courseId);
      if (sessionCourse) {
        const credits = sessionCourse.courses.credits;
        total += credits;
        
        switch (sessionCourse.course_type) {
          case 'branch':
            branch += credits;
            break;
          case 'free_elective':
            free_elective += credits;
            break;
          case 'liberal_arts':
            liberal_arts += credits;
            break;
        }
      }
    });

    setCurrentCredits({ total, branch, free_elective, liberal_arts });
  };

  const handleCourseSelection = (courseId: string, checked: boolean) => {
    if (checked) {
      setSelectedCourses([...selectedCourses, courseId]);
    } else {
      setSelectedCourses(selectedCourses.filter(id => id !== courseId));
    }
  };

  const validateCreditConstraints = () => {
    if (!creditLimits) return { valid: true, message: '' };

    const { total, branch, free_elective, liberal_arts } = currentCredits;

    if (total < creditLimits.min_total_credits) {
      return { 
        valid: false, 
        message: `Total credits (${total}) must be at least ${creditLimits.min_total_credits}` 
      };
    }

    if (total > creditLimits.max_total_credits) {
      return { 
        valid: false, 
        message: `Total credits (${total}) cannot exceed ${creditLimits.max_total_credits}` 
      };
    }

    if (branch < creditLimits.min_branch_credits) {
      return { 
        valid: false, 
        message: `Branch credits (${branch}) must be at least ${creditLimits.min_branch_credits}` 
      };
    }

    if (free_elective < creditLimits.min_free_elective_credits) {
      return { 
        valid: false, 
        message: `Free elective credits (${free_elective}) must be at least ${creditLimits.min_free_elective_credits}` 
      };
    }

    if (liberal_arts < creditLimits.min_liberal_arts_credits) {
      return { 
        valid: false, 
        message: `Liberal arts credits (${liberal_arts}) must be at least ${creditLimits.min_liberal_arts_credits}` 
      };
    }

    return { valid: true, message: '' };
  };

  const submitRegistrations = async () => {
    if (selectedCourses.length === 0) {
      toast({
        title: 'Error',
        description: 'Please select at least one course',
        variant: 'destructive'
      });
      return;
    }

    if (!selectedSession) {
      toast({
        title: 'Error',
        description: 'No active session selected',
        variant: 'destructive'
      });
      return;
    }

    const validation = validateCreditConstraints();
    if (!validation.valid) {
      toast({
        title: 'Credit Requirements Not Met',
        description: validation.message,
        variant: 'destructive'
      });
      return;
    }

    setSubmitting(true);
    try {
      const registrations = selectedCourses.map(courseId => ({
        student_id: user?.id,
        course_id: courseId,
        session_id: selectedSession.id,
        status: 'pending' as const
      }));

      const { error } = await supabase
        .from('course_registrations')
        .insert(registrations);

      if (error) throw error;

      // Get the student's faculty advisor
      const { data: faAssignment } = await supabase
        .from('faculty_advisor_assignments')
        .select('faculty_id')
        .eq('branch', userProfile?.branch)
        .eq('joining_year', userProfile?.joining_year)
        .eq('is_active', true)
        .single();

      if (faAssignment?.faculty_id) {
        // Notify the specific faculty advisor
        await sendNotification({
          userId: faAssignment.faculty_id,
          title: 'New Course Registration',
          message: `${userProfile?.full_name} (${userProfile?.user_id_custom}) has submitted course registration for review`,
          type: 'info',
          actionUrl: '/faculty/course-approvals',
          sendEmail: true,
          emailSubject: 'Course Registration Submitted - Approval Required',
          emailContent: `A student has submitted course registration that requires your approval. Student: ${userProfile?.full_name} (${userProfile?.user_id_custom}). Please login to review and approve.`
        });
      } else {
        // Fallback: notify all faculty members
        const { data: faUsers } = await supabase
          .from('user_role_assignments')
          .select('user_id')
          .eq('role', 'faculty')
          .eq('is_active', true);

        if (faUsers) {
          for (const faUser of faUsers) {
            await sendNotification({
              userId: faUser.user_id,
              title: 'New Course Registration',
              message: `${userProfile?.full_name} (${userProfile?.user_id_custom}) has submitted course registration for review`,
              type: 'info',
              actionUrl: '/faculty/course-approvals',
              sendEmail: true,
              emailSubject: 'Course Registration Submitted',
              emailContent: `A student has submitted course registration that requires your approval. Please login to review.`
            });
          }
        }
      }

      toast({
        title: 'Success',
        description: `${selectedCourses.length} course(s) submitted for approval`,
      });

      setSelectedCourses([]);
      fetchMyRegistrations();
    } catch (error) {
      console.error('Error submitting registrations:', error);
      toast({
        title: 'Error',
        description: 'Failed to submit course registrations',
        variant: 'destructive'
      });
    } finally {
      setSubmitting(false);
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'pending':
        return <Clock className="h-4 w-4 text-yellow-500" />;
      case 'fa_approved':
        return <AlertCircle className="h-4 w-4 text-blue-500" />;
      case 'hod_approved':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'rejected':
        return <XCircle className="h-4 w-4 text-red-500" />;
      default:
        return <Clock className="h-4 w-4 text-gray-500" />;
    }
  };

  const getStatusBadge = (status: string) => {
    const variants: { [key: string]: string } = {
      'pending': 'bg-yellow-100 text-yellow-800',
      'fa_approved': 'bg-blue-100 text-blue-800',
      'hod_approved': 'bg-green-100 text-green-800',
      'rejected': 'bg-red-100 text-red-800'
    };

    const labels: { [key: string]: string } = {
      'pending': 'Pending',
      'fa_approved': 'FA Approved',
      'hod_approved': 'HoD Approved',
      'rejected': 'Rejected'
    };

    return (
      <Badge className={variants[status] || 'bg-gray-100 text-gray-800'}>
        {labels[status] || status}
      </Badge>
    );
  };

  const isAlreadyRegistered = (courseId: string) => {
    return myRegistrations.some(reg => reg.course_id === courseId);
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
          <h1 className="text-3xl font-bold text-foreground">Course Registration</h1>
          <p className="text-muted-foreground">
            Register for courses and track your approval status
          </p>
        </div>

        <Tabs defaultValue="available" className="space-y-6">
          <TabsList>
            <TabsTrigger value="available">Available Courses</TabsTrigger>
            <TabsTrigger value="my-registrations">My Registrations</TabsTrigger>
          </TabsList>

          <TabsContent value="available" className="space-y-6">
            {/* Session Selector */}
            {activeSessions.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>Active Registration Sessions</CardTitle>
                  <CardDescription>
                    Select a registration session to view available courses
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {activeSessions.map((session) => (
                      <Card 
                        key={session.id} 
                        className={`cursor-pointer transition-colors ${
                          selectedSession?.id === session.id ? 'ring-2 ring-primary' : ''
                        }`}
                        onClick={() => setSelectedSession(session)}
                      >
                        <CardContent className="p-4">
                          <div className="flex justify-between items-start mb-2">
                            <h3 className="font-medium">{session.session_name}</h3>
                            <Badge variant="outline">{session.academic_year}</Badge>
                          </div>
                          <p className="text-sm text-muted-foreground mb-2">
                            Deadline: {new Date(session.deadline).toLocaleDateString()}
                          </p>
                          <div className="flex gap-2 flex-wrap">
                            <Badge variant="secondary">
                              Sem: {(session.semester || []).join(', ')}
                            </Badge>
                            <Badge variant="secondary">
                              {session.session_courses?.length || 0} Courses
                            </Badge>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Credit Requirements Display */}
            {selectedSession && creditLimits && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Target className="h-5 w-5" />
                    Credit Requirements
                  </CardTitle>
                  <CardDescription>
                    Meet these credit requirements to complete registration
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="space-y-2">
                      <Label className="text-sm">Total Credits</Label>
                      <div className="flex items-center gap-2">
                        <Progress 
                          value={(currentCredits.total / creditLimits.max_total_credits) * 100} 
                          className="flex-1"
                        />
                        <span className="text-sm font-mono">
                          {currentCredits.total}/{creditLimits.min_total_credits}-{creditLimits.max_total_credits}
                        </span>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-sm">Branch Credits</Label>
                      <div className="flex items-center gap-2">
                        <Progress 
                          value={(currentCredits.branch / creditLimits.min_branch_credits) * 100} 
                          className="flex-1"
                        />
                        <span className="text-sm font-mono">
                          {currentCredits.branch}/{creditLimits.min_branch_credits}+
                        </span>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-sm">Free Elective</Label>
                      <div className="flex items-center gap-2">
                        <Progress 
                          value={(currentCredits.free_elective / creditLimits.min_free_elective_credits) * 100} 
                          className="flex-1"
                        />
                        <span className="text-sm font-mono">
                          {currentCredits.free_elective}/{creditLimits.min_free_elective_credits}+
                        </span>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-sm">Liberal Arts</Label>
                      <div className="flex items-center gap-2">
                        <Progress 
                          value={(currentCredits.liberal_arts / creditLimits.min_liberal_arts_credits) * 100} 
                          className="flex-1"
                        />
                        <span className="text-sm font-mono">
                          {currentCredits.liberal_arts}/{creditLimits.min_liberal_arts_credits}+
                        </span>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Available Courses */}
            <Card>
              <CardHeader>
                <CardTitle>Available Courses</CardTitle>
                <CardDescription>
                  {selectedSession ? `Courses available in ${selectedSession.session_name}` : 'Select a session to view courses'}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {!selectedSession ? (
                  <div className="text-center py-8">
                    <Calendar className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                    <p className="text-muted-foreground">No active registration session</p>
                    <p className="text-sm text-muted-foreground">
                      Wait for registration sessions to be opened by administration
                    </p>
                  </div>
                ) : selectedSession.session_courses?.length === 0 ? (
                  <div className="text-center py-8">
                    <BookOpen className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                    <p className="text-muted-foreground">No courses available</p>
                    <p className="text-sm text-muted-foreground">
                      No courses have been added to this session
                    </p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-12">Select</TableHead>
                          <TableHead>Course Details</TableHead>
                          <TableHead>Type</TableHead>
                          <TableHead>Credits</TableHead>
                          <TableHead>Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {selectedSession.session_courses.map((sessionCourse) => {
                          const isRegistered = isAlreadyRegistered(sessionCourse.course_id);
                          const isSelected = selectedCourses.includes(sessionCourse.course_id);
                          
                          return (
                            <TableRow key={sessionCourse.id}>
                              <TableCell>
                                <Checkbox
                                  checked={isSelected}
                                  onCheckedChange={(checked) => handleCourseSelection(sessionCourse.course_id, checked as boolean)}
                                  disabled={isRegistered}
                                />
                              </TableCell>
                              <TableCell>
                                <div>
                                  <div className="font-mono text-sm">{sessionCourse.courses.course_code}</div>
                                  <div className="font-medium">{sessionCourse.courses.course_name}</div>
                                </div>
                              </TableCell>
                              <TableCell>
                                <Badge variant="outline">
                                  {sessionCourse.course_type.replace('_', ' ')}
                                </Badge>
                              </TableCell>
                              <TableCell>{sessionCourse.courses.credits}</TableCell>
                              <TableCell>
                                {isRegistered ? (
                                  <Badge variant="secondary">Registered</Badge>
                                ) : (
                                  <Badge variant="outline">Available</Badge>
                                )}
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                    
                    {selectedCourses.length > 0 && (
                      <div className="bg-accent/50 p-4 rounded-lg space-y-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Award className="h-4 w-4" />
                            <span className="font-medium">
                              {selectedCourses.length} course(s) selected ({currentCredits.total} credits)
                            </span>
                          </div>
                        </div>
                        
                        {/* Validation Status */}
                        {(() => {
                          const validation = validateCreditConstraints();
                          return !validation.valid ? (
                            <div className="flex items-center gap-2 text-amber-600">
                              <AlertTriangle className="h-4 w-4" />
                              <span className="text-sm">{validation.message}</span>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2 text-green-600">
                              <CheckCircle className="h-4 w-4" />
                              <span className="text-sm">All credit requirements met</span>
                            </div>
                          );
                        })()}
                        
                        <Button 
                          onClick={submitRegistrations}
                          disabled={submitting || !validateCreditConstraints().valid}
                          className="w-full"
                        >
                          {submitting ? (
                            <>
                              <Clock className="h-4 w-4 mr-2 animate-spin" />
                              Submitting...
                            </>
                          ) : (
                            'Submit Registration'
                          )}
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="my-registrations" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>My Course Registrations</CardTitle>
                <CardDescription>
                  Track the status of your course registrations
                </CardDescription>
              </CardHeader>
              <CardContent>
                {myRegistrations.length === 0 ? (
                  <div className="text-center py-8">
                    <BookOpen className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                    <p className="text-muted-foreground">No registrations found</p>
                    <p className="text-sm text-muted-foreground">
                      Register for courses from the Available Courses tab
                    </p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Course</TableHead>
                        <TableHead>Credits</TableHead>
                        <TableHead>Registration Date</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Progress</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {myRegistrations.map((registration) => (
                        <TableRow key={registration.id}>
                          <TableCell>
                            <div>
                              <div className="font-mono text-sm">
                                {registration.courses?.course_code || 'N/A'}
                              </div>
                              <div className="font-medium">
                                {registration.courses?.course_name || 'Course not found'}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>{registration.courses?.credits || 0}</TableCell>
                          <TableCell>
                            {new Date(registration.registration_date).toLocaleDateString()}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              {getStatusIcon(registration.status)}
                              {getStatusBadge(registration.status)}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2 text-sm">
                              <div className="flex items-center gap-1">
                                <div className={`w-2 h-2 rounded-full ${
                                  registration.status !== 'pending' ? 'bg-green-500' : 'bg-gray-300'
                                }`} />
                                <span className="text-xs">FA</span>
                              </div>
                              <div className="w-4 h-px bg-gray-300" />
                              <div className="flex items-center gap-1">
                                <div className={`w-2 h-2 rounded-full ${
                                  registration.status === 'hod_approved' ? 'bg-green-500' : 'bg-gray-300'
                                }`} />
                                <span className="text-xs">HoD</span>
                              </div>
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

export default CourseRegistration;