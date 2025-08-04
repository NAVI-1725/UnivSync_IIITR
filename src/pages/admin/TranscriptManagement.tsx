import React, { useState, useEffect } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { 
  Search, 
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
  Users,
  Filter
} from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import jsPDF from 'jspdf';
import 'jspdf-autotable';

// Extend jsPDF to include autoTable
declare module 'jspdf' {
  interface jsPDF {
    autoTable: (options: any) => jsPDF;
  }
}

interface Profile {
  id: string;
  full_name: string;
  user_id_custom: string;
  email: string;
  branch: string;
  year: number;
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

interface StudentStats {
  totalCredits: number;
  cgpa: number;
  totalSemesters: number;
  highestGPA: number;
  lowestGPA: number;
  totalCourses: number;
}

const TranscriptManagement = () => {
  const { userProfile } = useAuth();
  const [students, setStudents] = useState<Profile[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStudent, setSelectedStudent] = useState<Profile | null>(null);
  const [studentGrades, setStudentGrades] = useState<Grade[]>([]);
  const [semesterData, setSemesterData] = useState<SemesterData[]>([]);
  const [studentStats, setStudentStats] = useState<StudentStats>({
    totalCredits: 0,
    cgpa: 0,
    totalSemesters: 0,
    highestGPA: 0,
    lowestGPA: 0,
    totalCourses: 0
  });
  const [loading, setLoading] = useState(false);
  const [gradeValueMap, setGradeValueMap] = useState<GradeValueMap[]>([]);
  const [isTranscriptDialogOpen, setIsTranscriptDialogOpen] = useState(false);
  const [branchFilter, setBranchFilter] = useState('all');
  const [yearFilter, setYearFilter] = useState('all');

  useEffect(() => {
    fetchStudents();
    fetchGradeValueMap();
  }, []);

  useEffect(() => {
    if (selectedStudent) {
      fetchStudentTranscript(selectedStudent.id);
    }
  }, [selectedStudent]);

  const fetchStudents = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('role', 'student')
        .order('full_name', { ascending: true });

      if (error) throw error;
      setStudents(data || []);
    } catch (error) {
      console.error('Error fetching students:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch students',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchGradeValueMap = async () => {
    try {
      const { data, error } = await supabase
        .from('grade_value_map')
        .select('*')
        .order('numeric_value', { ascending: false });

      if (error) throw error;
      setGradeValueMap(data || []);
    } catch (error) {
      console.error('Error fetching grade value map:', error);
    }
  };

  const fetchStudentTranscript = async (studentId: string) => {
    try {
      setLoading(true);
      
      const { data: grades, error } = await supabase
        .from('grades')
        .select(`
          *,
          courses (
            course_code,
            course_name,
            credits
          )
        `)
        .eq('student_id', studentId)
        .eq('is_final', true)
        .order('semester', { ascending: true })
        .order('created_at', { ascending: false });

      if (error) throw error;

      setStudentGrades(grades || []);
      processTranscriptData(grades || []);
    } catch (error) {
      console.error('Error fetching student transcript:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch student transcript',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const processTranscriptData = (gradeData: Grade[]) => {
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
        const gradeValue = gradeValueMap.find(gv => gv.grade === course.grade);
        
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
    setStudentStats({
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
    if (gpa >= 9.0) return { level: 'Outstanding', color: 'text-green-600', bgColor: 'bg-green-50' };
    if (gpa >= 8.0) return { level: 'Excellent', color: 'text-blue-600', bgColor: 'bg-blue-50' };
    if (gpa >= 7.0) return { level: 'Good', color: 'text-yellow-600', bgColor: 'bg-yellow-50' };
    if (gpa >= 6.0) return { level: 'Average', color: 'text-orange-600', bgColor: 'bg-orange-50' };
    return { level: 'Below Average', color: 'text-red-600', bgColor: 'bg-red-50' };
  };

  const generateStudentPDF = (student: Profile, semester?: number) => {
    const doc = new jsPDF();
    
    // Official Header with Logo placeholder
    doc.setFontSize(20);
    doc.setFont("helvetica", "bold");
    doc.text('INDIAN INSTITUTE OF INFORMATION TECHNOLOGY', 105, 20, { align: 'center' });
    
    doc.setFontSize(16);
    doc.text('RAICHUR', 105, 30, { align: 'center' });
    
    doc.setFontSize(14);
    doc.text('OFFICIAL TRANSCRIPT', 105, 45, { align: 'center' });
    
    // Add a line separator
    doc.line(20, 50, 190, 50);
    
    // Student Information Section
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text('STUDENT INFORMATION', 20, 65);
    
    doc.setFont("helvetica", "normal");
    doc.text(`Name: ${student.full_name}`, 20, 75);
    doc.text(`Student ID: ${student.user_id_custom}`, 20, 85);
    doc.text(`Branch: ${student.branch?.toUpperCase()}`, 20, 95);
    doc.text(`Year: ${student.year}`, 20, 105);
    
    // Academic Summary
    doc.text(`CGPA: ${studentStats.cgpa}`, 120, 75);
    doc.text(`Total Credits: ${studentStats.totalCredits}`, 120, 85);
    doc.text(`Performance: ${getPerformanceLevel(studentStats.cgpa).level}`, 120, 95);
    doc.text(`Generated By: ${userProfile?.full_name}`, 120, 105);
    
    let yPosition = 120;
    
    const dataToShow = semester ? semesterData.filter(s => s.semester === semester) : semesterData;
    
    dataToShow.forEach((semData, index) => {
      // Check if we need a new page
      if (yPosition > 240) {
        doc.addPage();
        yPosition = 20;
      }
      
      // Semester Header
      doc.setFont("helvetica", "bold");
      doc.setFontSize(14);
      doc.text(`Semester ${semData.semester} (${semData.year})`, 20, yPosition);
      doc.text(`GPA: ${semData.semesterGPA}`, 120, yPosition);
      doc.text(`Credits: ${semData.totalCredits}`, 150, yPosition);
      
      yPosition += 10;
      
      // Course Table
      const tableData = semData.courses.map(course => {
        const gradeValue = gradeValueMap.find(gv => gv.grade === course.grade);
        return [
          course.courses?.course_code || '',
          course.courses?.course_name || '',
          course.courses?.credits?.toString() || '',
          course.grade,
          gradeValue?.grade_point?.toString() || ''
        ];
      });
      
      doc.autoTable({
        startY: yPosition,
        head: [['Code', 'Course Name', 'Credits', 'Grade', 'Points']],
        body: tableData,
        margin: { left: 20, right: 20 },
        styles: { fontSize: 9 },
        headStyles: { fillColor: [71, 85, 105], textColor: 255 },
        columnStyles: {
          0: { cellWidth: 25 },
          1: { cellWidth: 75 },
          2: { cellWidth: 20, halign: 'center' },
          3: { cellWidth: 20, halign: 'center' },
          4: { cellWidth: 20, halign: 'center' }
        },
        didDrawPage: (data: any) => {
          yPosition = data.cursor.y + 15;
        }
      });
    });
    
    // Signature Section (on last page)
    const lastPageY = yPosition + 20;
    if (lastPageY > 220) {
      doc.addPage();
    }
    
    const signatureY = lastPageY > 220 ? 40 : lastPageY;
    
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    
    // Signature blocks
    doc.text('_______________________', 30, signatureY + 20);
    doc.text('Head of Department', 30, signatureY + 30);
    doc.text(`Department of ${student.branch?.toUpperCase()}`, 30, signatureY + 35);
    
    doc.text('_______________________', 120, signatureY + 20);
    doc.text('Controller of Examinations', 120, signatureY + 30);
    doc.text('IIIT Raichur', 120, signatureY + 35);
    
    // Footer
    const pageCount = doc.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFontSize(8);
      doc.text(`Generated on: ${new Date().toLocaleDateString()} by ${userProfile?.full_name}`, 20, 280);
      doc.text(`Page ${i} of ${pageCount}`, 105, 280, { align: 'center' });
      doc.text('Official Transcript - IIIT Raichur ERP System', 105, 287, { align: 'center' });
    }
    
    const filename = semester 
      ? `transcript_${student.user_id_custom}_sem${semester}.pdf`
      : `transcript_${student.user_id_custom}_full.pdf`;
    
    doc.save(filename);
    
    toast({
      title: 'Success',
      description: `Transcript generated for ${student.full_name}`,
    });
  };

  const filteredStudents = students.filter(student => {
    const matchesSearch = !searchQuery || 
      student.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      student.user_id_custom.toLowerCase().includes(searchQuery.toLowerCase()) ||
      student.email.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesBranch = branchFilter === 'all' || student.branch === branchFilter;
    const matchesYear = yearFilter === 'all' || student.year.toString() === yearFilter;
    
    return matchesSearch && matchesBranch && matchesYear;
  });

  const branches = Array.from(new Set(students.map(s => s.branch).filter(Boolean)));
  const years = Array.from(new Set(students.map(s => s.year).filter(Boolean))).sort();

  return (
    <AppLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Transcript Management</h1>
            <p className="text-muted-foreground">
              Generate and manage student transcripts
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="text-sm">
              <Users className="h-4 w-4 mr-1" />
              {filteredStudents.length} Students
            </Badge>
          </div>
        </div>

        {/* Search and Filters */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Search className="h-5 w-5" />
              Student Search
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="md:col-span-2">
                <div className="relative">
                  <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search by name, ID, or email..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>
              <div>
                <select
                  value={branchFilter}
                  onChange={(e) => setBranchFilter(e.target.value)}
                  className="w-full px-3 py-2 border rounded-md"
                >
                  <option value="all">All Branches</option>
                  {branches.map(branch => (
                    <option key={branch} value={branch}>
                      {branch?.toUpperCase()}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <select
                  value={yearFilter}
                  onChange={(e) => setYearFilter(e.target.value)}
                  className="w-full px-3 py-2 border rounded-md"
                >
                  <option value="all">All Years</option>
                  {years.map(year => (
                    <option key={year} value={year.toString()}>
                      Year {year}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Students Table */}
        <Card>
          <CardHeader>
            <CardTitle>Students List</CardTitle>
            <CardDescription>Select a student to view and generate their transcript</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="text-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
                <p className="mt-2 text-muted-foreground">Loading students...</p>
              </div>
            ) : filteredStudents.length === 0 ? (
              <div className="text-center py-8">
                <Users className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-semibold mb-2">No Students Found</h3>
                <p className="text-muted-foreground">
                  {searchQuery ? 'No students match your search criteria' : 'No students available'}
                </p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student ID</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Branch</TableHead>
                    <TableHead>Year</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredStudents.map((student) => (
                    <TableRow key={student.id}>
                      <TableCell className="font-medium">
                        {student.user_id_custom}
                      </TableCell>
                      <TableCell>{student.full_name}</TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {student.branch?.toUpperCase()}
                        </Badge>
                      </TableCell>
                      <TableCell>{student.year}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {student.email}
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-2">
                          <Dialog open={isTranscriptDialogOpen} onOpenChange={setIsTranscriptDialogOpen}>
                            <DialogTrigger asChild>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setSelectedStudent(student)}
                              >
                                <Eye className="h-4 w-4 mr-1" />
                                View
                              </Button>
                            </DialogTrigger>
                            <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto">
                              <DialogHeader>
                                <DialogTitle>
                                  Academic Transcript - {selectedStudent?.full_name}
                                </DialogTitle>
                                <DialogDescription>
                                  Official academic record for {selectedStudent?.user_id_custom}
                                </DialogDescription>
                              </DialogHeader>
                              
                              {selectedStudent && (
                                <div className="space-y-6">
                                  {/* Student Info and Actions */}
                                  <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                                    <div className="grid grid-cols-2 gap-4">
                                      <div>
                                        <p className="text-sm font-medium text-muted-foreground">Student</p>
                                        <p className="font-semibold">{selectedStudent.full_name}</p>
                                        <p className="text-sm text-muted-foreground">{selectedStudent.user_id_custom}</p>
                                      </div>
                                      <div>
                                        <p className="text-sm font-medium text-muted-foreground">Academic Details</p>
                                        <p className="font-semibold">{selectedStudent.branch?.toUpperCase()} - Year {selectedStudent.year}</p>
                                        <p className="text-sm text-muted-foreground">CGPA: {studentStats.cgpa}</p>
                                      </div>
                                    </div>
                                    <div className="flex flex-col gap-2">
                                      <Button
                                        size="sm"
                                        onClick={() => generateStudentPDF(selectedStudent)}
                                      >
                                        <Download className="h-4 w-4 mr-2" />
                                        Full Transcript
                                      </Button>
                                    </div>
                                  </div>

                                  {/* Performance Summary */}
                                  <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
                                    <div className="text-center p-3 bg-blue-50 rounded-lg">
                                      <p className="text-xl font-bold text-blue-600">{studentStats.cgpa}</p>
                                      <p className="text-xs text-muted-foreground">CGPA</p>
                                    </div>
                                    <div className="text-center p-3 bg-green-50 rounded-lg">
                                      <p className="text-xl font-bold text-green-600">{studentStats.totalCredits}</p>
                                      <p className="text-xs text-muted-foreground">Credits</p>
                                    </div>
                                    <div className="text-center p-3 bg-purple-50 rounded-lg">
                                      <p className="text-xl font-bold text-purple-600">{studentStats.totalSemesters}</p>
                                      <p className="text-xs text-muted-foreground">Semesters</p>
                                    </div>
                                    <div className="text-center p-3 bg-orange-50 rounded-lg">
                                      <p className="text-xl font-bold text-orange-600">{studentStats.totalCourses}</p>
                                      <p className="text-xs text-muted-foreground">Courses</p>
                                    </div>
                                    <div className="text-center p-3 bg-teal-50 rounded-lg">
                                      <p className="text-xl font-bold text-teal-600">{studentStats.highestGPA}</p>
                                      <p className="text-xs text-muted-foreground">Best GPA</p>
                                    </div>
                                    <div className="text-center p-3 bg-gray-50 rounded-lg">
                                      <p className="text-xs font-bold text-gray-600">{getPerformanceLevel(studentStats.cgpa).level}</p>
                                      <p className="text-xs text-muted-foreground">Performance</p>
                                    </div>
                                  </div>

                                  {/* Semester-wise Records */}
                                  {semesterData.length === 0 ? (
                                    <div className="text-center py-8">
                                      <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                                      <h3 className="text-lg font-semibold mb-2">No Transcript Available</h3>
                                      <p className="text-muted-foreground">
                                        No final grades found for this student
                                      </p>
                                    </div>
                                  ) : (
                                    <div className="space-y-4">
                                      {semesterData.map((semester) => (
                                        <Card key={semester.semester} className="overflow-hidden">
                                          <CardHeader className="bg-gradient-to-r from-primary/10 to-primary/5 pb-3">
                                            <div className="flex items-center justify-between">
                                              <CardTitle className="text-lg">
                                                Semester {semester.semester} ({semester.year})
                                              </CardTitle>
                                              <div className="flex items-center gap-4">
                                                <div className="text-right text-sm">
                                                  <p className="font-semibold">GPA: {semester.semesterGPA}</p>
                                                  <p className="text-muted-foreground">Credits: {semester.totalCredits}</p>
                                                </div>
                                                <Button
                                                  size="sm"
                                                  variant="outline"
                                                  onClick={() => generateStudentPDF(selectedStudent, semester.semester)}
                                                >
                                                  <Download className="h-4 w-4 mr-1" />
                                                  PDF
                                                </Button>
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
                                                  <TableHead className="text-center">Points</TableHead>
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
                                    </div>
                                  )}
                                </div>
                              )}
                            </DialogContent>
                          </Dialog>

                          <Button
                            size="sm"
                            onClick={() => {
                              setSelectedStudent(student);
                              setTimeout(() => generateStudentPDF(student), 1000);
                            }}
                          >
                            <Download className="h-4 w-4 mr-1" />
                            PDF
                          </Button>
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

export default TranscriptManagement;