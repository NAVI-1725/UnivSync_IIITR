import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { 
  BarChart3, 
  Download, 
  Filter,
  Users,
  BookOpen,
  Calendar,
  TrendingUp,
  TrendingDown,
  FileText,
  Search,
  Loader2
} from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { toast } from '@/hooks/use-toast';

interface StudentPerformanceData {
  id: string;
  full_name: string;
  user_id_custom: string;
  year: number | null;
  gpa: number;
  attendance_percentage: number;
  courses_enrolled: number;
  credits_completed: number;
  performance_trend: 'improving' | 'declining' | 'stable';
}

interface FacultyWorkloadData {
  id: string;
  full_name: string;
  user_id_custom: string;
  courses_assigned: number;
  total_students: number;
  workload_status: 'heavy' | 'moderate' | 'light';
  leave_days_taken: number;
}

interface CourseStatusData {
  id: string;
  course_code: string;
  course_name: string;
  credits: number;
  enrollment_count: number;
  max_enrollment: number;
  faculty_assigned: string[];
  completion_rate: number;
  average_grade: number;
}

interface AttendanceTrendData {
  date: string;
  overall_percentage: number;
  year_wise_data: {
    year: number;
    percentage: number;
    total_students: number;
  }[];
}

export default function HodReports() {
  const { userProfile } = useAuth();
  const [studentPerformance, setStudentPerformance] = useState<StudentPerformanceData[]>([]);
  const [facultyWorkload, setFacultyWorkload] = useState<FacultyWorkloadData[]>([]);
  const [courseStatus, setCourseStatus] = useState<CourseStatusData[]>([]);
  const [attendanceTrends, setAttendanceTrends] = useState<AttendanceTrendData[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [semesterFilter, setSemesterFilter] = useState<string>('all');

  useEffect(() => {
    if (userProfile?.branch) {
      fetchReportData();
    }
  }, [userProfile]);

  const fetchReportData = async () => {
    if (!userProfile?.branch) return;

    try {
      setLoading(true);
      
      // Fetch student performance data
      const { data: studentsData, error: studentsError } = await supabase
        .from('profiles')
        .select('*')
        .eq('branch', userProfile.branch)
        .eq('role', 'student')
        .eq('is_active', true);

      if (studentsError) throw studentsError;

      // Process student performance data
      const studentPerformanceData = await Promise.all(
        (studentsData || []).map(async (student) => {
          // Get grades
          const { data: grades } = await supabase
            .from('grades')
            .select('grade_numeric')
            .eq('student_id', student.id)
            .eq('is_final', true);

          // Get attendance
          const { data: attendance } = await supabase
            .from('attendance_records')
            .select('present')
            .eq('student_id', student.id);

          // Get course registrations
          const { data: enrollments } = await supabase
            .from('course_registrations')
            .select('course_id')
            .eq('student_id', student.id)
            .in('status', ['admin_approved', 'hod_approved']);

          const gpa = grades && grades.length > 0 
            ? grades.reduce((sum, g) => sum + g.grade_numeric, 0) / grades.length 
            : 0;

          const attendancePercentage = attendance && attendance.length > 0
            ? (attendance.filter(a => a.present).length / attendance.length) * 100
            : 0;

          return {
            id: student.id,
            full_name: student.full_name,
            user_id_custom: student.user_id_custom,
            year: student.year,
            gpa: Math.round(gpa * 100) / 100,
            attendance_percentage: Math.round(attendancePercentage),
            courses_enrolled: enrollments?.length || 0,
            credits_completed: (grades?.length || 0) * 3,
            performance_trend: (gpa > 7.5 ? 'improving' : gpa < 6.0 ? 'declining' : 'stable') as 'improving' | 'declining' | 'stable'
          };
        })
      );

      setStudentPerformance(studentPerformanceData);

      // Fetch faculty workload data
      const { data: facultyData, error: facultyError } = await supabase
        .from('profiles')
        .select('*')
        .eq('branch', userProfile.branch)
        .in('role', ['faculty', 'hod'])
        .eq('is_active', true);

      if (facultyError) throw facultyError;

      const facultyWorkloadData = await Promise.all(
        (facultyData || []).map(async (faculty) => {
          // Get course assignments
          const { data: assignments } = await supabase
            .from('course_faculty_assignments')
            .select(`
              course_id,
              courses!course_faculty_assignments_course_id_fkey(*)
            `)
            .eq('faculty_id', faculty.id)
            .eq('is_active', true);

          // Get total students taught
          const courseIds = assignments?.map(a => a.course_id) || [];
          let totalStudents = 0;
          
          if (courseIds.length > 0) {
            const { data: studentCounts } = await supabase
              .from('course_registrations')
              .select('student_id')
              .in('course_id', courseIds)
              .in('status', ['admin_approved', 'hod_approved']);
            
            totalStudents = new Set(studentCounts?.map(s => s.student_id)).size;
          }

          // Get leave days taken
          const { data: leaveRequests } = await supabase
            .from('leave_requests')
            .select('start_date, end_date')
            .eq('user_id', faculty.id)
            .in('status', ['hod_approved', 'dean_approved']);

          const leaveDaysTaken = leaveRequests?.reduce((total, leave) => {
            const days = Math.ceil((new Date(leave.end_date).getTime() - new Date(leave.start_date).getTime()) / (1000 * 60 * 60 * 24)) + 1;
            return total + days;
          }, 0) || 0;

          const coursesAssigned = assignments?.length || 0;

          return {
            id: faculty.id,
            full_name: faculty.full_name,
            user_id_custom: faculty.user_id_custom,
            courses_assigned: coursesAssigned,
            total_students: totalStudents,
            workload_status: (coursesAssigned >= 4 ? 'heavy' : coursesAssigned >= 2 ? 'moderate' : 'light') as 'heavy' | 'moderate' | 'light',
            leave_days_taken: leaveDaysTaken
          };
        })
      );

      setFacultyWorkload(facultyWorkloadData);

      // Fetch course status data
      const { data: coursesData, error: coursesError } = await supabase
        .from('courses')
        .select('*')
        .eq('branch', userProfile.branch)
        .eq('is_active', true);

      if (coursesError) throw coursesError;

      const courseStatusData = await Promise.all(
        (coursesData || []).map(async (course) => {
          // Get faculty assignments
          const { data: facultyAssignments } = await supabase
            .from('course_faculty_assignments')
            .select(`
              faculty_id,
              profiles!course_faculty_assignments_faculty_id_fkey(full_name)
            `)
            .eq('course_id', course.id)
            .eq('is_active', true);

          // Get enrollment count
          const { data: enrollments } = await supabase
            .from('course_registrations')
            .select('student_id')
            .eq('course_id', course.id)
            .in('status', ['admin_approved', 'hod_approved']);

          // Get average grade for the course
          const { data: courseGrades } = await supabase
            .from('grades')
            .select('grade_numeric')
            .eq('course_id', course.id)
            .eq('is_final', true);

          const averageGrade = courseGrades && courseGrades.length > 0
            ? courseGrades.reduce((sum, g) => sum + g.grade_numeric, 0) / courseGrades.length
            : 0;

          const facultyNames = facultyAssignments?.map(fa => (fa.profiles as any)?.full_name).filter(Boolean) || [];

          return {
            id: course.id,
            course_code: course.course_code,
            course_name: course.course_name,
            credits: course.credits,
            enrollment_count: enrollments?.length || 0,
            max_enrollment: 50, // Default value
            faculty_assigned: facultyNames,
            completion_rate: 85, // This would need more complex calculation
            average_grade: Math.round(averageGrade * 100) / 100
          };
        })
      );

      setCourseStatus(courseStatusData);

      // Generate mock attendance trends (would be calculated from actual data)
      const last7Days = Array.from({ length: 7 }, (_, i) => {
        const date = new Date();
        date.setDate(date.getDate() - i);
        return {
          date: date.toISOString().split('T')[0],
          overall_percentage: Math.floor(Math.random() * 20) + 75, // Mock data
          year_wise_data: [
            { year: 2021, percentage: Math.floor(Math.random() * 20) + 70, total_students: 50 },
            { year: 2022, percentage: Math.floor(Math.random() * 20) + 75, total_students: 48 },
            { year: 2023, percentage: Math.floor(Math.random() * 20) + 80, total_students: 52 },
            { year: 2024, percentage: Math.floor(Math.random() * 20) + 78, total_students: 45 }
          ]
        };
      });

      setAttendanceTrends(last7Days.reverse());
    } catch (error: any) {
      console.error('Error fetching report data:', error);
      toast({
        title: "Error",
        description: "Failed to load report data",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const exportReport = (reportType: string) => {
    // This would generate and download the report
    toast({
      title: "Export Started",
      description: `${reportType} report is being generated...`,
    });
  };

  const getPerformanceTrendIcon = (trend: string) => {
    switch (trend) {
      case 'improving':
        return <TrendingUp className="h-4 w-4 text-green-600" />;
      case 'declining':
        return <TrendingDown className="h-4 w-4 text-red-600" />;
      default:
        return <BarChart3 className="h-4 w-4 text-blue-600" />;
    }
  };

  const getWorkloadColor = (status: string) => {
    switch (status) {
      case 'heavy':
        return 'bg-red-100 text-red-800';
      case 'moderate':
        return 'bg-yellow-100 text-yellow-800';
      case 'light':
        return 'bg-green-100 text-green-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getGPAColor = (gpa: number) => {
    if (gpa >= 8.5) return 'bg-green-100 text-green-800';
    if (gpa >= 7.0) return 'bg-yellow-100 text-yellow-800';
    if (gpa >= 5.5) return 'bg-orange-100 text-orange-800';
    return 'bg-red-100 text-red-800';
  };

  const filteredStudents = studentPerformance.filter(student => {
    const matchesSearch = student.full_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         student.user_id_custom.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesYear = yearFilter === 'all' || (student.year && student.year.toString() === yearFilter);
    return matchesSearch && matchesYear;
  });

  const uniqueYears = [...new Set(studentPerformance.map(s => s.year).filter(Boolean))].sort();

  if (loading) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="flex items-center space-x-2">
            <Loader2 className="h-6 w-6 animate-spin" />
            <span>Loading report data...</span>
          </div>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="p-4 md:p-6 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold">Department Reports</h1>
            <p className="text-muted-foreground">
              Comprehensive reports for {userProfile?.branch?.toUpperCase()} department
            </p>
          </div>
          <div className="flex flex-col sm:flex-row space-y-2 sm:space-y-0 sm:space-x-2 w-full sm:w-auto">
            <Button variant="outline" className="w-full sm:w-auto">
              <FileText className="w-4 h-4 mr-2" />
              Generate Custom Report
            </Button>
            <Button className="w-full sm:w-auto">
              <Download className="w-4 h-4 mr-2" />
              Export All
            </Button>
          </div>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center">
                <Users className="h-4 w-4 text-muted-foreground" />
                <div className="ml-2">
                  <p className="text-xl md:text-2xl font-bold">{studentPerformance.length}</p>
                  <p className="text-xs text-muted-foreground">Total Students</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center">
                <BookOpen className="h-4 w-4 text-muted-foreground" />
                <div className="ml-2">
                  <p className="text-xl md:text-2xl font-bold">{courseStatus.length}</p>
                  <p className="text-xs text-muted-foreground">Active Courses</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center">
                <Users className="h-4 w-4 text-muted-foreground" />
                <div className="ml-2">
                  <p className="text-xl md:text-2xl font-bold">{facultyWorkload.length}</p>
                  <p className="text-xs text-muted-foreground">Faculty Members</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center">
                <TrendingUp className="h-4 w-4 text-muted-foreground" />
                <div className="ml-2">
                  <p className="text-xl md:text-2xl font-bold">
                    {studentPerformance.length > 0 
                      ? Math.round(studentPerformance.reduce((sum, s) => sum + s.gpa, 0) / studentPerformance.length * 100) / 100 
                      : 0}
                  </p>
                  <p className="text-xs text-muted-foreground">Avg GPA</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center space-y-2 md:space-y-0 md:space-x-4">
          <div className="flex items-center space-x-2 flex-1">
            <Search className="h-4 w-4" />
            <Input
              placeholder="Search..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="flex-1"
            />
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <Select value={yearFilter} onValueChange={setYearFilter}>
              <SelectTrigger className="w-full sm:w-32">
                <SelectValue placeholder="Year" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Years</SelectItem>
                {uniqueYears.map(year => (
                  <SelectItem key={year} value={year.toString()}>
                    {year}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={semesterFilter} onValueChange={setSemesterFilter}>
              <SelectTrigger className="w-full sm:w-36">
                <SelectValue placeholder="Semester" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Semesters</SelectItem>
                <SelectItem value="1">Semester 1</SelectItem>
                <SelectItem value="2">Semester 2</SelectItem>
                <SelectItem value="3">Semester 3</SelectItem>
                <SelectItem value="4">Semester 4</SelectItem>
                <SelectItem value="5">Semester 5</SelectItem>
                <SelectItem value="6">Semester 6</SelectItem>
                <SelectItem value="7">Semester 7</SelectItem>
                <SelectItem value="8">Semester 8</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Report Tabs */}
        <Tabs defaultValue="students">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="students">Student Performance</TabsTrigger>
            <TabsTrigger value="faculty">Faculty Workload</TabsTrigger>
            <TabsTrigger value="courses">Course Status</TabsTrigger>
            <TabsTrigger value="attendance">Attendance Trends</TabsTrigger>
          </TabsList>

          <TabsContent value="students">
            <Card>
              <CardHeader>
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div>
                    <CardTitle>Student Performance Report</CardTitle>
                    <CardDescription>Academic performance analysis of students</CardDescription>
                  </div>
                  <Button onClick={() => exportReport('Student Performance')} className="w-full sm:w-auto">
                    <Download className="h-4 w-4 mr-2" />
                    Export
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {filteredStudents.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    No student performance data found.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Student</TableHead>
                          <TableHead className="hidden sm:table-cell">Year</TableHead>
                          <TableHead>GPA</TableHead>
                          <TableHead className="hidden md:table-cell">Attendance</TableHead>
                          <TableHead className="hidden lg:table-cell">Courses</TableHead>
                          <TableHead className="hidden xl:table-cell">Credits</TableHead>
                          <TableHead>Trend</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredStudents.map((student) => (
                          <TableRow key={student.id}>
                            <TableCell>
                              <div>
                                <div className="font-medium">{student.full_name}</div>
                                <div className="text-sm text-muted-foreground">{student.user_id_custom}</div>
                              </div>
                            </TableCell>
                            <TableCell className="hidden sm:table-cell">
                              <Badge variant="outline">{student.year}</Badge>
                            </TableCell>
                            <TableCell>
                              <Badge className={getGPAColor(student.gpa)}>
                                {student.gpa}
                              </Badge>
                            </TableCell>
                            <TableCell className="hidden md:table-cell">
                              <Badge variant="outline">
                                {student.attendance_percentage}%
                              </Badge>
                            </TableCell>
                            <TableCell className="hidden lg:table-cell">
                              {student.courses_enrolled}
                            </TableCell>
                            <TableCell className="hidden xl:table-cell">
                              {student.credits_completed}
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center space-x-1">
                                {getPerformanceTrendIcon(student.performance_trend)}
                                <span className="text-sm capitalize">{student.performance_trend}</span>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="faculty">
            <Card>
              <CardHeader>
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div>
                    <CardTitle>Faculty Workload Report</CardTitle>
                    <CardDescription>Faculty course assignments and workload analysis</CardDescription>
                  </div>
                  <Button onClick={() => exportReport('Faculty Workload')} className="w-full sm:w-auto">
                    <Download className="h-4 w-4 mr-2" />
                    Export
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {facultyWorkload.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    No faculty workload data found.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {facultyWorkload.map((faculty) => (
                      <div key={faculty.id} className="border rounded-lg p-4">
                        <div className="flex justify-between items-start">
                          <div className="flex-1">
                            <div className="font-medium">{faculty.full_name}</div>
                            <div className="text-sm text-muted-foreground">{faculty.user_id_custom}</div>
                            <div className="flex items-center space-x-4 mt-2">
                              <div className="text-sm">
                                <span className="font-medium">Courses:</span> {faculty.courses_assigned}
                              </div>
                              <div className="text-sm">
                                <span className="font-medium">Students:</span> {faculty.total_students}
                              </div>
                              <div className="text-sm">
                                <span className="font-medium">Leave Days:</span> {faculty.leave_days_taken}
                              </div>
                            </div>
                          </div>
                          <Badge className={getWorkloadColor(faculty.workload_status)}>
                            {faculty.workload_status.toUpperCase()}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="courses">
            <Card>
              <CardHeader>
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div>
                    <CardTitle>Course Status Report</CardTitle>
                    <CardDescription>Course enrollment and performance metrics</CardDescription>
                  </div>
                  <Button onClick={() => exportReport('Course Status')} className="w-full sm:w-auto">
                    <Download className="h-4 w-4 mr-2" />
                    Export
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {courseStatus.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    No course status data found.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {courseStatus.map((course) => (
                      <div key={course.id} className="border rounded-lg p-4">
                        <div className="flex justify-between items-start">
                          <div className="flex-1">
                            <div className="font-medium">{course.course_code} - {course.course_name}</div>
                            <div className="text-sm text-muted-foreground">
                              Faculty: {course.faculty_assigned.join(', ') || 'None assigned'}
                            </div>
                            <div className="flex items-center space-x-4 mt-2">
                              <div className="text-sm">
                                <span className="font-medium">Enrolled:</span> {course.enrollment_count}/{course.max_enrollment}
                              </div>
                              <div className="text-sm">
                                <span className="font-medium">Credits:</span> {course.credits}
                              </div>
                              <div className="text-sm">
                                <span className="font-medium">Avg Grade:</span> {course.average_grade}
                              </div>
                            </div>
                          </div>
                          <Badge variant="outline">
                            {Math.round((course.enrollment_count / course.max_enrollment) * 100)}% Full
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="attendance">
            <Card>
              <CardHeader>
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div>
                    <CardTitle>Attendance Trends Report</CardTitle>
                    <CardDescription>Weekly attendance patterns and trends</CardDescription>
                  </div>
                  <Button onClick={() => exportReport('Attendance Trends')} className="w-full sm:w-auto">
                    <Download className="h-4 w-4 mr-2" />
                    Export
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {attendanceTrends.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    No attendance trend data found.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {attendanceTrends.map((trend, index) => (
                      <div key={index} className="border rounded-lg p-4">
                        <div className="flex justify-between items-start">
                          <div className="flex-1">
                            <div className="font-medium">{new Date(trend.date).toLocaleDateString()}</div>
                            <div className="text-sm text-muted-foreground">
                              Overall: {trend.overall_percentage}%
                            </div>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mt-2">
                              {trend.year_wise_data.map((yearData) => (
                                <div key={yearData.year} className="text-sm">
                                  <span className="font-medium">Year {yearData.year}:</span> {yearData.percentage}%
                                </div>
                              ))}
                            </div>
                          </div>
                          <Badge 
                            className={trend.overall_percentage >= 85 ? 'bg-green-100 text-green-800' : 
                                      trend.overall_percentage >= 75 ? 'bg-yellow-100 text-yellow-800' : 
                                      'bg-red-100 text-red-800'}
                          >
                            {trend.overall_percentage}%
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
}