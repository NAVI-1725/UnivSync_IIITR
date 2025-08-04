import React, { useState, useEffect } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { BookOpen, Calendar, Clock, MapPin, Users, CheckCircle } from 'lucide-react';
import { format } from 'date-fns';

interface ExamSession {
  id: string;
  session_name: string;
  session_type: string;
  academic_year: number;
  target_joining_years: number[];
  start_date: string;
  end_date: string;
  registration_deadline: string;
  status: string;
}

interface Exam {
  id: string;
  exam_name: string;
  exam_code: string;
  exam_date: string;
  start_time: string;
  end_time: string;
  venue_name: string;
  venue_code: string;
  course_name: string;
  course_code: string;
}

interface Registration {
  id: string;
  session_id: string;
  student_id: string;
  exams: any;
  status: string;
  registration_date: string;
}

export default function ExamRegistration() {
  const [sessions, setSessions] = useState<ExamSession[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [registrations, setRegistrations] = useState<Registration[]>([]);
  const [selectedSession, setSelectedSession] = useState<string>('');
  const [selectedExams, setSelectedExams] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    if (selectedSession) {
      fetchExamsForSession(selectedSession);
    }
  }, [selectedSession]);

  const fetchData = async () => {
    try {
      const user = await supabase.auth.getUser();
      if (!user.data.user) return;

      const [sessionsResult, registrationsResult] = await Promise.all([
        supabase
          .from('exam_sessions')
          .select('*')
          .in('status', ['active', 'published'])
          .gte('registration_deadline', new Date().toISOString())
          .order('registration_deadline', { ascending: true }),
        supabase
          .from('exam_registrations')
          .select('*')
          .eq('student_id', user.data.user.id)
      ]);

      if (sessionsResult.error) throw sessionsResult.error;
      if (registrationsResult.error) throw registrationsResult.error;

      setSessions(sessionsResult.data || []);
      setRegistrations(registrationsResult.data || []);

      if (sessionsResult.data && sessionsResult.data.length > 0) {
        setSelectedSession(sessionsResult.data[0].id);
      }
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

  const fetchExamsForSession = async (sessionId: string) => {
    try {
      const { data, error } = await supabase
        .from('exams')
        .select(`
          id,
          exam_name,
          exam_code,
          exam_date,
          start_time,
          end_time,
          courses(course_name, course_code),
          exam_venues(venue_name, venue_code)
        `)
        .eq('session_id', sessionId)
        .eq('status', 'scheduled')
        .order('exam_date', { ascending: true });

      if (error) throw error;

      const formattedExams = (data || []).map((exam: any) => ({
        id: exam.id,
        exam_name: exam.exam_name,
        exam_code: exam.exam_code,
        exam_date: exam.exam_date,
        start_time: exam.start_time,
        end_time: exam.end_time,
        venue_name: exam.exam_venues?.venue_name || 'TBA',
        venue_code: exam.exam_venues?.venue_code || 'TBA',
        course_name: exam.courses?.course_name || 'Unknown',
        course_code: exam.courses?.course_code || 'Unknown'
      }));

      setExams(formattedExams);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const handleExamToggle = (examId: string, checked: boolean) => {
    if (checked) {
      setSelectedExams([...selectedExams, examId]);
    } else {
      setSelectedExams(selectedExams.filter(id => id !== examId));
    }
  };

  const submitRegistration = async () => {
    if (selectedExams.length === 0) {
      toast({
        title: "Error",
        description: "Please select at least one exam to register",
        variant: "destructive",
      });
      return;
    }

    setSubmitting(true);
    try {
      const user = await supabase.auth.getUser();
      if (!user.data.user) return;

      // Check if already registered for this session
      const existingRegistration = registrations.find(r => r.session_id === selectedSession);
      
      if (existingRegistration) {
        toast({
          title: "Error",
          description: "You have already registered for this exam session",
          variant: "destructive",
        });
        return;
      }

      const { error } = await supabase
        .from('exam_registrations')
        .insert({
          session_id: selectedSession,
          student_id: user.data.user.id,
          exams: selectedExams,
          status: 'registered'
        });

      if (error) throw error;

      // Send notification about successful registration
      await supabase.functions.invoke('send-notification', {
        body: {
          user_id: user.data.user.id,
          title: 'Exam Registration Successful',
          message: `You have successfully registered for ${selectedExams.length} exam(s)`,
          type: 'success'
        }
      });

      toast({
        title: "Success",
        description: "Exam registration submitted successfully",
      });

      await fetchData();
      setSelectedExams([]);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const isRegisteredForSession = (sessionId: string) => {
    return registrations.some(r => r.session_id === sessionId);
  };

  const getRegistrationStatus = (sessionId: string) => {
    const registration = registrations.find(r => r.session_id === sessionId);
    return registration?.status || 'not_registered';
  };

  if (loading) {
    return (
      <AppLayout>
        <div className="container mx-auto p-6">
          <div className="flex items-center gap-2 mb-6">
            <BookOpen className="h-6 w-6" />
            <h1 className="text-3xl font-bold">Exam Registration</h1>
          </div>
          <div className="text-center py-8">Loading...</div>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="container mx-auto p-6 space-y-6">
        <div className="flex items-center gap-2">
          <BookOpen className="h-6 w-6" />
          <h1 className="text-3xl font-bold">Exam Registration</h1>
        </div>

      {/* Session Selection */}
      <Card className="bg-background/60 backdrop-blur-sm border-border/50">
        <CardHeader>
          <CardTitle>Available Exam Sessions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4">
            {sessions.map((session) => (
              <div
                key={session.id}
                className={`p-4 border rounded-lg cursor-pointer transition-colors ${
                  selectedSession === session.id
                    ? 'border-primary bg-primary/5'
                    : 'border-border hover:border-primary/50'
                }`}
                onClick={() => !isRegisteredForSession(session.id) && setSelectedSession(session.id)}
              >
                <div className="flex justify-between items-start">
                  <div className="space-y-2">
                    <div className="flex items-center gap-3">
                      <h3 className="font-semibold">{session.session_name}</h3>
                      <Badge variant={session.session_type === 'regular' ? 'default' : 'secondary'}>
                        {session.session_type}
                      </Badge>
                      {isRegisteredForSession(session.id) && (
                        <Badge variant="secondary" className="bg-green-100 text-green-800">
                          <CheckCircle className="h-3 w-3 mr-1" />
                          Registered
                        </Badge>
                      )}
                    </div>
                    <div className="text-sm text-muted-foreground grid grid-cols-1 md:grid-cols-3 gap-2">
                      <div className="flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        AY {session.academic_year} | Years {session.target_joining_years.join(', ')}
                      </div>
                      <div className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {format(new Date(session.start_date), 'MMM dd')} - {format(new Date(session.end_date), 'MMM dd, yyyy')}
                      </div>
                      <div className="flex items-center gap-1">
                        <Users className="h-3 w-3" />
                        Register by: {format(new Date(session.registration_deadline), 'MMM dd, yyyy HH:mm')}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Exam Selection */}
      {selectedSession && !isRegisteredForSession(selectedSession) && (
        <Card className="bg-background/60 backdrop-blur-sm border-border/50">
          <CardHeader>
            <div className="flex justify-between items-center">
              <CardTitle>Available Exams</CardTitle>
              <Button 
                onClick={submitRegistration} 
                disabled={selectedExams.length === 0 || submitting}
              >
                {submitting ? 'Registering...' : `Register for ${selectedExams.length} Exam(s)`}
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {exams.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No exams available for this session
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-12">Select</TableHead>
                      <TableHead>Course</TableHead>
                      <TableHead>Exam</TableHead>
                      <TableHead>Date & Time</TableHead>
                      <TableHead>Venue</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {exams.map((exam) => (
                      <TableRow key={exam.id}>
                        <TableCell>
                          <Checkbox
                            checked={selectedExams.includes(exam.id)}
                            onCheckedChange={(checked) => handleExamToggle(exam.id, checked as boolean)}
                          />
                        </TableCell>
                        <TableCell>
                          <div>
                            <div className="font-medium">{exam.course_code}</div>
                            <div className="text-sm text-muted-foreground">{exam.course_name}</div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div>
                            <div className="font-medium">{exam.exam_name}</div>
                            <div className="text-sm text-muted-foreground">{exam.exam_code}</div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div>
                            <div className="font-medium">{format(new Date(exam.exam_date), 'MMM dd, yyyy')}</div>
                            <div className="text-sm text-muted-foreground">
                              {exam.start_time} - {exam.end_time}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <MapPin className="h-3 w-3" />
                            <span className="text-sm">{exam.venue_code}</span>
                          </div>
                          <div className="text-xs text-muted-foreground">{exam.venue_name}</div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Registration Status */}
      {registrations.length > 0 && (
        <Card className="bg-background/60 backdrop-blur-sm border-border/50">
          <CardHeader>
            <CardTitle>My Registrations</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {registrations.map((registration) => {
                const session = sessions.find(s => s.id === registration.session_id);
                return (
                  <div key={registration.id} className="p-4 border rounded-lg">
                    <div className="flex justify-between items-start">
                      <div>
                        <h4 className="font-medium">{session?.session_name || 'Unknown Session'}</h4>
                        <p className="text-sm text-muted-foreground">
                          Registered on: {format(new Date(registration.registration_date), 'MMM dd, yyyy HH:mm')}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          Exams: {Array.isArray(registration.exams) ? registration.exams.length : 0} selected
                        </p>
                      </div>
                      <Badge 
                        variant={registration.status === 'registered' ? 'default' : 'secondary'}
                      >
                        {registration.status}
                      </Badge>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}
      </div>
    </AppLayout>
  );
}