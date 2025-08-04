import React, { useState, useEffect } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { 
  Download, 
  FileText, 
  Award, 
  GraduationCap, 
  Calendar, 
  User, 
  Eye,
  TrendingUp,
  BarChart3,
  CheckCircle,
  Trophy,
  Shield,
  Printer,
  Filter
} from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useStudentRanking } from '@/hooks/useStudentRanking';
import { useYearLogic } from '@/hooks/useYearLogic';
import { useAlumniRestrictions } from '@/hooks/useAlumniRestrictions';
import { generateEnhancedTranscriptPDF } from '@/components/transcript/EnhancedTranscriptPDF';
import jsPDF from 'jspdf';
import 'jspdf-autotable';

// Extend jsPDF to include autoTable
declare module 'jspdf' {
  interface jsPDF {
    autoTable: (options: any) => jsPDF;
  }
}

interface Grade {
  id: string;
  grade: string;
  grade_numeric: number;
  semester: number;
  is_final: boolean;
  created_at: string;
  courses: {
    course_code: string;
    course_name: string;
    credits: number;
  };
}

interface SemesterData {
  semester: number;
  courses: Grade[];
  totalCredits: number;
  semesterGPA: number;
  year: string;
}

interface GradeValueMap {
  grade: string;
  grade_point: number;
  numeric_value: number;
  description: string;
}

const StudentTranscript = () => {
  const { user, userProfile } = useAuth();
  const { myRanking, loading: rankingLoading } = useStudentRanking();
  const { isAlumni } = useAlumniRestrictions();
  const [grades, setGrades] = useState<Grade[]>([]);
  const [semesterData, setSemesterData] = useState<SemesterData[]>([]);
  const [overallStats, setOverallStats] = useState({
    totalCredits: 0,
    cgpa: 0,
    totalSemesters: 0,
    highestGPA: 0,
    lowestGPA: 0,
    totalCourses: 0
  });
  const [loading, setLoading] = useState(false);
  const [gradeValueMap, setGradeValueMap] = useState<GradeValueMap[]>([]);
  const [selectedSemester, setSelectedSemester] = useState<number | 'all'>('all');

  useEffect(() => {
    if (user) {
      fetchTranscriptData();
    }
  }, [user]);

  const fetchTranscriptData = async () => {
    if (!user) return;

    setLoading(true);
    try {
      // Get final grades only
      const { data: studentGrades, error } = await supabase
        .from('grades')
        .select(`
          *,
          courses (
            course_code,
            course_name,
            credits
          )
        `)
        .eq('student_id', user.id)
        .eq('is_final', true)
        .order('semester', { ascending: true })
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Get grade value mappings
      const { data: gradeValues, error: gradeError } = await supabase
        .from('grade_value_map')
        .select('*')
        .order('numeric_value', { ascending: false });

      if (gradeError) throw gradeError;

      setGrades(studentGrades || []);
      setGradeValueMap(gradeValues || []);
      processTranscriptData(studentGrades || [], gradeValues || []);
    } catch (error) {
      console.error('Error fetching transcript:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch transcript data',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const processTranscriptData = (gradeData: Grade[], gradeValues: GradeValueMap[]) => {
    // Group by semester
    const semesterGroups: { [key: number]: Grade[] } = {};
    
    gradeData.forEach(grade => {
      if (!semesterGroups[grade.semester]) {
        semesterGroups[grade.semester] = [];
      }
      semesterGroups[grade.semester].push(grade);
    });

    // Calculate semester-wise GPA
    const semesterResults: SemesterData[] = [];
    let totalCreditsEarned = 0;
    let totalGradePoints = 0;
    let gpaValues: number[] = [];

    Object.keys(semesterGroups).forEach(semKey => {
      const semester = parseInt(semKey);
      const courses = semesterGroups[semester];
      
      let semesterCredits = 0;
      let semesterGradePoints = 0;

      courses.forEach(course => {
        const credits = course.courses?.credits || 0;
        const gradeValue = gradeValues.find(gv => gv.grade === course.grade);
        
        if (gradeValue && credits > 0) {
          semesterCredits += credits;
          semesterGradePoints += gradeValue.grade_point * credits;
          
          totalCreditsEarned += credits;
          totalGradePoints += gradeValue.grade_point * credits;
        }
      });

      const semesterGPA = semesterCredits > 0 ? semesterGradePoints / semesterCredits : 0;
      gpaValues.push(semesterGPA);

      semesterResults.push({
        semester,
        courses,
        totalCredits: semesterCredits,
        semesterGPA: Math.round(semesterGPA * 100) / 100,
        year: getAcademicYear(semester)
      });
    });

    // Sort by semester
    semesterResults.sort((a, b) => a.semester - b.semester);

    const cgpa = totalCreditsEarned > 0 ? totalGradePoints / totalCreditsEarned : 0;
    const highestGPA = gpaValues.length > 0 ? Math.max(...gpaValues) : 0;
    const lowestGPA = gpaValues.length > 0 ? Math.min(...gpaValues) : 0;

    setSemesterData(semesterResults);
    setOverallStats({
      totalCredits: totalCreditsEarned,
      cgpa: Math.round(cgpa * 100) / 100,
      totalSemesters: semesterResults.length,
      highestGPA: Math.round(highestGPA * 100) / 100,
      lowestGPA: Math.round(lowestGPA * 100) / 100,
      totalCourses: gradeData.length
    });
  };

  const getAcademicYear = (semester: number) => {
    const yearNum = Math.ceil(semester / 2);
    const baseYear = new Date().getFullYear() - yearNum + 1;
    return `${baseYear}-${baseYear + 1}`;
  };

  const getGradeColor = (grade: string) => {
    switch (grade) {
      case 'A+':
        return 'default';
      case 'A':
        return 'default';
      case 'A-':
        return 'secondary';
      case 'B+':
        return 'secondary';
      case 'B':
        return 'outline';
      case 'B-':
        return 'outline';
      default:
        return 'destructive';
    }
  };

  const getPerformanceLevel = (gpa: number) => {
    if (gpa >= 9.0) return { level: 'Outstanding', color: 'text-green-600', bgColor: 'bg-green-50' };
    if (gpa >= 8.0) return { level: 'Excellent', color: 'text-blue-600', bgColor: 'bg-blue-50' };
    if (gpa >= 7.0) return { level: 'Good', color: 'text-yellow-600', bgColor: 'bg-yellow-50' };
    if (gpa >= 6.0) return { level: 'Average', color: 'text-orange-600', bgColor: 'bg-orange-50' };
    return { level: 'Below Average', color: 'text-red-600', bgColor: 'bg-red-50' };
  };

  const generatePDF = (exportType: 'all' | 'year' = 'all', selectedSemester?: number, selectedYear?: number) => {
    if (!userProfile) return;

    const transcriptData = {
      student: {
        full_name: userProfile.full_name || '',
        user_id_custom: userProfile.user_id_custom || '',
        branch: userProfile.branch || '',
        year: userProfile.year || 1,
        joining_year: userProfile.joining_year || 2025,
        graduation_year: userProfile.graduation_year,
        is_alumni: isAlumni
      },
      stats: overallStats,
      ranking: myRanking,
      semesters: semesterData.map(s => ({
        ...s,
        courses: s.courses.map(c => ({
          course_code: c.courses?.course_code || '',
          course_name: c.courses?.course_name || '',
          credits: c.courses?.credits || 0,
          grade: c.grade
        }))
      }))
    };

    const options = {
      selectedSemester,
      exportType,
      selectedYear
    };

    const { doc, filename } = generateEnhancedTranscriptPDF(transcriptData, options);
    doc.save(filename);
    
    toast({
      title: 'Success',
      description: 'Enhanced transcript downloaded successfully',
    });
  };

  const filteredSemesters = selectedSemester === 'all' 
    ? semesterData 
    : semesterData.filter(s => s.semester === selectedSemester);

  const performance = getPerformanceLevel(overallStats.cgpa);

  if (loading) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center h-96">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary"></div>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Academic Transcript</h1>
            <p className="text-muted-foreground">
              Official academic record and grade report
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => generatePDF()}>
              <Download className="h-4 w-4 mr-2" />
              Full Transcript
            </Button>
            <Button onClick={() => generatePDF()}>
              <Eye className="h-4 w-4 mr-2" />
              Quick View
            </Button>
          </div>
        </div>

        {/* Student Information Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5" />
              Student Information
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <span className="text-sm font-medium text-muted-foreground">Full Name</span>
                <p className="font-semibold text-lg">{userProfile?.full_name}</p>
              </div>
              <div>
                <span className="text-sm font-medium text-muted-foreground">Student ID</span>
                <p className="font-semibold text-lg">{userProfile?.user_id_custom}</p>
              </div>
              <div>
                <span className="text-sm font-medium text-muted-foreground">Branch</span>
                <p className="font-semibold text-lg">{userProfile?.branch?.toUpperCase()}</p>
              </div>
              <div>
                <span className="text-sm font-medium text-muted-foreground">Current Year</span>
                <p className="font-semibold text-lg">{userProfile?.year}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Academic Performance Summary */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center space-x-2">
                <GraduationCap className="h-5 w-5 text-primary" />
                <div>
                  <p className="text-2xl font-bold text-primary">{overallStats.cgpa}</p>
                  <p className="text-xs text-muted-foreground">CGPA</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center space-x-2">
                <Award className="h-5 w-5 text-green-600" />
                <div>
                  <p className="text-2xl font-bold text-green-600">{overallStats.totalCredits}</p>
                  <p className="text-xs text-muted-foreground">Credits Earned</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center space-x-2">
                <Calendar className="h-5 w-5 text-blue-600" />
                <div>
                  <p className="text-2xl font-bold text-blue-600">{overallStats.totalSemesters}</p>
                  <p className="text-xs text-muted-foreground">Semesters</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center space-x-2">
                <FileText className="h-5 w-5 text-purple-600" />
                <div>
                  <p className="text-2xl font-bold text-purple-600">{overallStats.totalCourses}</p>
                  <p className="text-xs text-muted-foreground">Courses</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center space-x-2">
                <TrendingUp className="h-5 w-5 text-orange-600" />
                <div>
                  <p className="text-2xl font-bold text-orange-600">{overallStats.highestGPA}</p>
                  <p className="text-xs text-muted-foreground">Best GPA</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className={`glass-card ${performance.bgColor} border-l-4 border-l-primary`}>
            <CardContent className="p-4">
              <div className="flex items-center space-x-2">
                <CheckCircle className={`h-5 w-5 ${performance.color}`} />
                <div>
                  <p className={`text-sm font-bold ${performance.color}`}>{performance.level}</p>
                  <p className="text-xs text-muted-foreground">Performance</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Academic Ranking Section */}
        {myRanking && (
          <Card className="glass-card border border-primary/20">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Trophy className="h-5 w-5 text-primary" />
                Academic Rankings
              </CardTitle>
              <CardDescription>
                Your academic standing among peers
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="text-center space-y-2">
                  <div className="p-4 rounded-lg bg-primary/5 border border-primary/10">
                    <div className="text-3xl font-bold text-primary">#{myRanking.rank_in_branch}</div>
                    <div className="text-sm font-medium">Branch Rank</div>
                    <div className="text-xs text-muted-foreground">
                      of {myRanking.total_students_branch} in {myRanking.branch.toUpperCase()}
                    </div>
                  </div>
                </div>
                
                <div className="text-center space-y-2">
                  <div className="p-4 rounded-lg bg-success/5 border border-success/10">
                    <div className="text-3xl font-bold text-success">#{myRanking.rank_in_batch}</div>
                    <div className="text-sm font-medium">Batch Rank</div>
                    <div className="text-xs text-muted-foreground">
                      of {myRanking.total_students_batch} in your batch
                    </div>
                  </div>
                </div>
                
                <div className="text-center space-y-2">
                  <div className="p-4 rounded-lg bg-info/5 border border-info/10">
                    <div className="text-3xl font-bold text-info">#{myRanking.rank_in_year}</div>
                    <div className="text-sm font-medium">Year Rank</div>
                    <div className="text-xs text-muted-foreground">
                      of {myRanking.total_students_year} in Year {myRanking.year}
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Semester Selection and Transcript */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5" />
                Academic Record
              </CardTitle>
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">View:</span>
                <select
                  value={selectedSemester}
                  onChange={(e) => setSelectedSemester(e.target.value === 'all' ? 'all' : parseInt(e.target.value))}
                  className="px-3 py-1 border rounded-md text-sm"
                >
                  <option value="all">All Semesters</option>
                  {semesterData.map(sem => (
                    <option key={sem.semester} value={sem.semester}>
                      Semester {sem.semester}
                    </option>
                  ))}
                </select>
                {selectedSemester !== 'all' && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => generatePDF('all', selectedSemester as number)}
                  >
                    <Download className="h-4 w-4 mr-1" />
                    PDF
                  </Button>
                )}
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {semesterData.length === 0 ? (
              <div className="text-center py-12">
                <FileText className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-xl font-semibold mb-2">No Transcript Available</h3>
                <p className="text-muted-foreground max-w-md mx-auto">
                  Your transcript will be generated once final grades are submitted by faculty members. 
                  Please check back after grade finalization.
                </p>
              </div>
            ) : (
              <Tabs defaultValue="table" className="space-y-4">
                <TabsList>
                  <TabsTrigger value="table">Table View</TabsTrigger>
                  <TabsTrigger value="detailed">Detailed View</TabsTrigger>
                </TabsList>

                <TabsContent value="table" className="space-y-6">
                  {filteredSemesters.map((semester) => (
                    <Card key={semester.semester} className="overflow-hidden">
                      <CardHeader className="bg-gradient-to-r from-primary/10 to-primary/5">
                        <div className="flex items-center justify-between">
                          <CardTitle className="flex items-center gap-2">
                            <Calendar className="h-5 w-5" />
                            Semester {semester.semester} ({semester.year})
                          </CardTitle>
                          <div className="flex items-center gap-4 text-sm">
                            <div className="text-right">
                              <p className="font-semibold">GPA: {semester.semesterGPA}</p>
                              <p className="text-muted-foreground">Credits: {semester.totalCredits}</p>
                            </div>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent className="p-0">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Course Code</TableHead>
                              <TableHead>Course Name</TableHead>
                              <TableHead className="text-center">Credits</TableHead>
                              <TableHead className="text-center">Grade</TableHead>
                              <TableHead className="text-center">Grade Points</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {semester.courses.map((course) => {
                              const gradeValue = gradeValueMap.find(gv => gv.grade === course.grade);
                              return (
                                <TableRow key={course.id}>
                                  <TableCell className="font-medium">
                                    {course.courses?.course_code}
                                  </TableCell>
                                  <TableCell className="max-w-xs">
                                    {course.courses?.course_name}
                                  </TableCell>
                                  <TableCell className="text-center">
                                    {course.courses?.credits}
                                  </TableCell>
                                  <TableCell className="text-center">
                                    <Badge variant={getGradeColor(course.grade)}>
                                      {course.grade}
                                    </Badge>
                                  </TableCell>
                                  <TableCell className="text-center font-medium">
                                    {gradeValue?.grade_point || 0}
                                  </TableCell>
                                </TableRow>
                              );
                            })}
                          </TableBody>
                        </Table>
                      </CardContent>
                    </Card>
                  ))}
                </TabsContent>

                <TabsContent value="detailed" className="space-y-6">
                  {filteredSemesters.map((semester) => (
                    <Card key={semester.semester}>
                      <CardHeader>
                        <CardTitle className="flex items-center justify-between">
                          <span>Semester {semester.semester} - Detailed Analysis</span>
                          <Badge variant="outline" className="text-lg px-3 py-1">
                            GPA: {semester.semesterGPA}
                          </Badge>
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                          <div className="text-center p-4 bg-blue-50 rounded-lg">
                            <p className="text-2xl font-bold text-blue-600">{semester.courses.length}</p>
                            <p className="text-sm text-muted-foreground">Courses</p>
                          </div>
                          <div className="text-center p-4 bg-green-50 rounded-lg">
                            <p className="text-2xl font-bold text-green-600">{semester.totalCredits}</p>
                            <p className="text-sm text-muted-foreground">Credits</p>
                          </div>
                          <div className="text-center p-4 bg-purple-50 rounded-lg">
                            <p className="text-2xl font-bold text-purple-600">{semester.semesterGPA}</p>
                            <p className="text-sm text-muted-foreground">GPA</p>
                          </div>
                        </div>

                        <div className="grid gap-4">
                          {semester.courses.map((course) => {
                            const gradeValue = gradeValueMap.find(gv => gv.grade === course.grade);
                            return (
                              <div key={course.id} className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50">
                                <div className="flex-1">
                                  <h4 className="font-semibold">{course.courses?.course_name}</h4>
                                  <p className="text-sm text-muted-foreground">{course.courses?.course_code}</p>
                                </div>
                                <div className="flex items-center gap-4">
                                  <div className="text-center">
                                    <p className="text-sm font-medium">{course.courses?.credits}</p>
                                    <p className="text-xs text-muted-foreground">Credits</p>
                                  </div>
                                  <div className="text-center">
                                    <Badge variant={getGradeColor(course.grade)} className="mb-1">
                                      {course.grade}
                                    </Badge>
                                    <p className="text-xs text-muted-foreground">
                                      {gradeValue?.description}
                                    </p>
                                  </div>
                                  <div className="text-center">
                                    <p className="text-sm font-medium">{gradeValue?.grade_point || 0}</p>
                                    <p className="text-xs text-muted-foreground">Points</p>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </TabsContent>
              </Tabs>
            )}
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
};

export default StudentTranscript;