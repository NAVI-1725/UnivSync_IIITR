import React, { useState, useEffect } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Progress } from '@/components/ui/progress';
import { BarChart3, Award, TrendingUp, BookOpen, CheckCircle, Clock } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

const StudentGrades = () => {
  const { toast } = useToast();
  const { user } = useAuth();
  const [grades, setGrades] = useState<any[]>([]);
  const [gradeStats, setGradeStats] = useState({
    totalCourses: 0,
    gradedCourses: 0,
    finalizedCourses: 0,
    averageGPA: 0,
    gradeDistribution: {} as Record<string, number>
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user) {
      fetchStudentGrades();
    }
  }, [user]);

  const fetchStudentGrades = async () => {
    if (!user) return;

    setLoading(true);
    try {
      // Get all grades for this student with course and faculty details
      const { data: studentGrades, error } = await supabase
        .from('grades')
        .select(`
          *,
          courses (
            id,
            course_name,
            course_code,
            semester,
            branch,
            credits
          ),
          profiles!faculty_id (
            full_name,
            user_id_custom
          )
        `)
        .eq('student_id', user.id)
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Get grade value mappings for GPA calculation
      const { data: gradeValues, error: gradeError } = await supabase
        .from('grade_value_map')
        .select('*');

      if (gradeError) throw gradeError;

      setGrades(studentGrades || []);
      calculateGradeStatistics(studentGrades || [], gradeValues || []);
    } catch (error) {
      console.error('Error fetching grades:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch grades',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const calculateGradeStatistics = (gradeData: any[], gradeValues: any[]) => {
    const totalCourses = gradeData.length;
    const gradedCourses = gradeData.filter(g => g.grade).length;
    const finalizedCourses = gradeData.filter(g => g.is_final).length;

    // Calculate GPA
    let totalGradePoints = 0;
    let totalCredits = 0;
    const gradeDistribution: Record<string, number> = {};

    gradeData.forEach(grade => {
      if (grade.grade && grade.courses?.credits) {
        const gradeValue = gradeValues.find(gv => gv.grade === grade.grade);
        if (gradeValue) {
          totalGradePoints += gradeValue.grade_point * grade.courses.credits;
          totalCredits += grade.courses.credits;
        }
      }

      // Count grade distribution
      if (grade.grade) {
        gradeDistribution[grade.grade] = (gradeDistribution[grade.grade] || 0) + 1;
      }
    });

    const averageGPA = totalCredits > 0 ? totalGradePoints / totalCredits : 0;

    setGradeStats({
      totalCourses,
      gradedCourses,
      finalizedCourses,
      averageGPA: Math.round(averageGPA * 100) / 100,
      gradeDistribution
    });
  };

  const getGradeColor = (grade: string, isFinal: boolean) => {
    if (!isFinal) return 'secondary';
    
    switch (grade) {
      case 'A+':
      case 'A':
        return 'default';
      case 'A-':
      case 'B+':
        return 'secondary';
      case 'B':
      case 'B-':
        return 'outline';
      default:
        return 'destructive';
    }
  };

  const getPerformanceLevel = (gpa: number) => {
    if (gpa >= 9.0) return { level: 'Outstanding', color: 'text-green-600' };
    if (gpa >= 8.0) return { level: 'Excellent', color: 'text-blue-600' };
    if (gpa >= 7.0) return { level: 'Good', color: 'text-yellow-600' };
    if (gpa >= 6.0) return { level: 'Average', color: 'text-orange-600' };
    return { level: 'Below Average', color: 'text-red-600' };
  };

  const performance = getPerformanceLevel(gradeStats.averageGPA);

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-foreground">My Grades</h1>
          <p className="text-muted-foreground">
            View your academic performance and grade reports
          </p>
        </div>

        {/* Grade Statistics */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Courses</CardTitle>
              <BookOpen className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{gradeStats.totalCourses}</div>
              <p className="text-xs text-muted-foreground">Enrolled courses</p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Graded</CardTitle>
              <CheckCircle className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{gradeStats.gradedCourses}</div>
              <Progress 
                value={gradeStats.totalCourses > 0 ? (gradeStats.gradedCourses / gradeStats.totalCourses) * 100 : 0} 
                className="mt-2" 
              />
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Current GPA</CardTitle>
              <Award className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{gradeStats.averageGPA}</div>
              <p className={`text-xs ${performance.color}`}>{performance.level}</p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Finalized</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{gradeStats.finalizedCourses}</div>
              <p className="text-xs text-muted-foreground">Final grades</p>
            </CardContent>
          </Card>
        </div>

        {/* Grade Distribution */}
        <Card>
          <CardHeader>
            <CardTitle>Grade Distribution</CardTitle>
            <CardDescription>Your performance breakdown</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
              {['A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D+', 'D', 'F'].map(grade => (
                <div key={grade} className="text-center p-3 border rounded-lg">
                  <div className="text-xl font-bold text-primary">
                    {gradeStats.gradeDistribution[grade] || 0}
                  </div>
                  <div className="text-sm font-medium">{grade}</div>
                  <div className="text-xs text-muted-foreground">
                    {gradeStats.totalCourses > 0 
                      ? Math.round(((gradeStats.gradeDistribution[grade] || 0) / gradeStats.totalCourses) * 100) 
                      : 0}%
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Detailed Grades Table */}
        <Card>
          <CardHeader>
            <CardTitle>Course Grades</CardTitle>
            <CardDescription>Detailed view of all your course grades</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="text-center py-8">
                <div className="text-lg">Loading grades...</div>
              </div>
            ) : grades.length === 0 ? (
              <div className="text-center py-8">
                <BarChart3 className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-semibold mb-2">No Grades Available</h3>
                <p className="text-muted-foreground">
                  Your grades will appear here once faculty submit them
                </p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Course Code</TableHead>
                    <TableHead>Course Name</TableHead>
                    <TableHead>Faculty</TableHead>
                    <TableHead>Credits</TableHead>
                    <TableHead>Grade</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Remarks</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {grades.map((grade) => (
                    <TableRow key={grade.id}>
                      <TableCell className="font-medium">
                        {grade.courses?.course_code}
                      </TableCell>
                      <TableCell>{grade.courses?.course_name}</TableCell>
                      <TableCell>
                        {grade.profiles?.full_name}
                        <div className="text-xs text-muted-foreground">
                          {grade.profiles?.user_id_custom}
                        </div>
                      </TableCell>
                      <TableCell>{grade.courses?.credits}</TableCell>
                      <TableCell>
                        {grade.grade ? (
                          <Badge variant={getGradeColor(grade.grade, grade.is_final)}>
                            {grade.grade}
                          </Badge>
                        ) : (
                          <Badge variant="outline">Pending</Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          {grade.is_final ? (
                            <>
                              <CheckCircle className="h-4 w-4 text-green-500" />
                              <span className="text-sm text-green-600">Final</span>
                            </>
                          ) : grade.grade ? (
                            <>
                              <Clock className="h-4 w-4 text-yellow-500" />
                              <span className="text-sm text-yellow-600">Provisional</span>
                            </>
                          ) : (
                            <>
                              <Clock className="h-4 w-4 text-gray-400" />
                              <span className="text-sm text-gray-500">Not Graded</span>
                            </>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm text-muted-foreground">
                          {grade.remarks || '-'}
                        </span>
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

export default StudentGrades;