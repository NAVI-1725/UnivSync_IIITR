import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { GraduationCap, Save, Users, BookOpen } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/contexts/AuthContext';

interface Course {
  id: string;
  course_name: string;
  course_code: string;
  credits: number;
  target_years: number[];
  branch: string;
}

interface Student {
  id: string;
  full_name: string;
  user_id_custom: string;
  branch: string;
  year: number;
}

interface GradeEntry {
  student_id: string;
  grade: string;
  grade_numeric: number;
  component_type: string;
  weightage: number;
  remarks?: string;
}

const GRADES = [
  { grade: 'A+', numeric: 10, points: 10 },
  { grade: 'A', numeric: 9, points: 9 },
  { grade: 'B+', numeric: 8, points: 8 },
  { grade: 'B', numeric: 7, points: 7 },
  { grade: 'C+', numeric: 6, points: 6 },
  { grade: 'C', numeric: 5, points: 5 },
  { grade: 'D', numeric: 4, points: 4 },
  { grade: 'F', numeric: 0, points: 0 }
];

export default function GradeGenerator() {
  const { userProfile } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [selectedCourse, setSelectedCourse] = useState<string>('');
  const [gradeEntries, setGradeEntries] = useState<Record<string, GradeEntry>>({});
  const [loading, setLoading] = useState(true);
  const [studentsLoading, setStudentsLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchFacultyCourses();
  }, [userProfile]);

  const fetchFacultyCourses = async () => {
    if (!userProfile?.id) return;

    try {
      const { data, error } = await supabase
        .from('course_faculty_assignments')
        .select(`
          course_id,
          courses!inner (
            id,
            course_name,
            course_code,
            credits,
            target_years,
            branch
          )
        `)
        .eq('faculty_id', userProfile.id)
        .eq('is_active', true);

      if (error) throw error;

      const coursesData = data?.map(item => ({
        id: item.courses.id,
        course_name: item.courses.course_name,
        course_code: item.courses.course_code,
        credits: item.courses.credits,
        target_years: item.courses.target_years,
        branch: item.courses.branch
      })) || [];

      setCourses(coursesData);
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

  const fetchEnrolledStudents = async (courseId: string) => {
    setStudentsLoading(true);
    try {
      const { data, error } = await supabase
        .from('course_registrations')
        .select(`
          student_id,
          profiles!student_id (
            id,
            full_name,
            user_id_custom,
            branch,
            year
          )
        `)
        .eq('course_id', courseId)
        .eq('status', 'admin_approved');

      if (error) throw error;

      const studentsData = data?.map(item => ({
        id: item.student_id,
        full_name: (item.profiles as any)?.full_name || 'Unknown',
        user_id_custom: (item.profiles as any)?.user_id_custom || 'Unknown',
        branch: (item.profiles as any)?.branch || 'Unknown',
        year: (item.profiles as any)?.year || 0
      })) || [];

      setStudents(studentsData);
      
      // Initialize grade entries
      const initialGrades: Record<string, GradeEntry> = {};
      studentsData.forEach(student => {
        initialGrades[student.id] = {
          student_id: student.id,
          grade: '',
          grade_numeric: 0,
          component_type: 'overall',
          weightage: 1.0,
          remarks: ''
        };
      });
      setGradeEntries(initialGrades);

    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setStudentsLoading(false);
    }
  };

  const updateGradeEntry = (studentId: string, field: keyof GradeEntry, value: any) => {
    setGradeEntries(prev => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        [field]: value,
        ...(field === 'grade' && {
          grade_numeric: GRADES.find(g => g.grade === value)?.numeric || 0
        })
      }
    }));
  };

  const submitGrades = async () => {
    if (!selectedCourse || !userProfile?.id) return;

    const validEntries = Object.values(gradeEntries).filter(entry => entry.grade);
    
    if (validEntries.length === 0) {
      toast({
        title: "Error",
        description: "Please enter at least one grade",
        variant: "destructive",
      });
      return;
    }

    setSubmitting(true);
    try {
      const gradesToInsert = validEntries.map(entry => ({
        student_id: entry.student_id,
        course_id: selectedCourse,
        faculty_id: userProfile.id,
        grade: entry.grade as any,
        grade_numeric: entry.grade_numeric,
        component_type: entry.component_type,
        weightage: entry.weightage,
        remarks: entry.remarks,
        semester: new Date().getFullYear()
      }));

      const { error } = await supabase
        .from('grades')
        .upsert(gradesToInsert, {
          onConflict: 'student_id,course_id,faculty_id,component_type'
        });

      if (error) throw error;

      toast({
        title: "Success",
        description: `Grades submitted for ${validEntries.length} students`,
      });

      // Reset entries
      setGradeEntries({});
      setStudents([]);
      setSelectedCourse('');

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

  if (loading) {
    return (
      <div className="container mx-auto p-6 space-y-6">
        <div className="flex items-center gap-2">
          <GraduationCap className="h-6 w-6" />
          <h1 className="text-3xl font-bold">Grade Generator</h1>
        </div>
        <Card>
          <CardContent className="p-6">
            <div className="space-y-4">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center gap-2">
        <GraduationCap className="h-6 w-6" />
        <h1 className="text-3xl font-bold">Grade Generator</h1>
      </div>

      <Card className="bg-background/60 backdrop-blur-sm border-border/50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BookOpen className="h-5 w-5" />
            Select Course
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Select value={selectedCourse} onValueChange={(value) => {
            setSelectedCourse(value);
            fetchEnrolledStudents(value);
          }}>
            <SelectTrigger>
              <SelectValue placeholder="Choose a course to grade..." />
            </SelectTrigger>
            <SelectContent>
              {courses.map(course => (
                <SelectItem key={course.id} value={course.id}>
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{course.course_code}</span>
                    <span>-</span>
                    <span>{course.course_name}</span>
                    <Badge variant="secondary">{course.credits} Credits</Badge>
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {selectedCourse && (
        <Card className="bg-background/60 backdrop-blur-sm border-border/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Enrolled Students ({students.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {studentsLoading ? (
              <div className="space-y-4">
                {[...Array(5)].map((_, i) => (
                  <Skeleton key={i} className="h-16 w-full" />
                ))}
              </div>
            ) : students.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No students enrolled in this course
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {students.map(student => (
                    <div key={student.id} className="p-4 border rounded-lg bg-card/50">
                      <div className="space-y-3">
                        <div>
                          <div className="font-medium">{student.full_name}</div>
                          <div className="text-sm text-muted-foreground">
                            {student.user_id_custom} • {student.branch} {student.year}
                          </div>
                        </div>
                        
                        <div className="space-y-2">
                          <Select
                            value={gradeEntries[student.id]?.grade || ''}
                            onValueChange={(value) => updateGradeEntry(student.id, 'grade', value)}
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="Select grade..." />
                            </SelectTrigger>
                            <SelectContent>
                              {GRADES.map(grade => (
                                <SelectItem key={grade.grade} value={grade.grade}>
                                  <div className="flex items-center gap-2">
                                    <span className="font-medium">{grade.grade}</span>
                                    <span className="text-sm text-muted-foreground">
                                      ({grade.points} pts)
                                    </span>
                                  </div>
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>

                          <Input
                            placeholder="Remarks (optional)"
                            value={gradeEntries[student.id]?.remarks || ''}
                            onChange={(e) => updateGradeEntry(student.id, 'remarks', e.target.value)}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex justify-end pt-6">
                  <Button 
                    onClick={submitGrades} 
                    disabled={submitting || Object.values(gradeEntries).every(entry => !entry.grade)}
                    size="lg"
                  >
                    <Save className="h-4 w-4 mr-2" />
                    {submitting ? 'Submitting...' : 'Submit Grades'}
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}