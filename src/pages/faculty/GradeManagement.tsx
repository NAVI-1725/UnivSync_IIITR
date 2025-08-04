import React, { useState, useEffect } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Progress } from '@/components/ui/progress';
import { Switch } from '@/components/ui/switch';
import { Upload, FileSpreadsheet, BarChart3, Users, Award, CheckCircle, AlertTriangle, Edit2, Eye, Download } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import * as XLSX from 'xlsx';

const GRADE_OPTIONS = ['A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D+', 'D', 'F'] as const;

type GradeStats = {
  total: number;
  graded: number;
  finalized: number;
  distribution: Record<string, number>;
};

type BulkUploadRow = {
  student_id: string;
  grade: string;
};

const GradeManagement = () => {
  const { toast } = useToast();
  const { user } = useAuth();
  const [courses, setCourses] = useState<any[]>([]);
  const [selectedCourse, setSelectedCourse] = useState('');
  const [students, setStudents] = useState<any[]>([]);
  const [grades, setGrades] = useState<any[]>([]);
  const [gradeStats, setGradeStats] = useState<GradeStats>({
    total: 0,
    graded: 0,
    finalized: 0,
    distribution: {}
  });
  const [loading, setLoading] = useState(false);
  const [bulkUploadData, setBulkUploadData] = useState<BulkUploadRow[]>([]);
  const [showBulkUpload, setShowBulkUpload] = useState(false);

  useEffect(() => {
    fetchCourses();
  }, [user]);

  useEffect(() => {
    if (selectedCourse) {
      fetchStudentsAndGrades();
    }
  }, [selectedCourse]);

  const fetchCourses = async () => {
    if (!user) return;

    try {
      // Get courses assigned to this faculty
      const { data: facultyCourses, error } = await supabase
        .from('course_faculty_assignments')
        .select(`
          course_id,
          courses (
            id,
            course_name,
            course_code,
            semester,
            branch
          )
        `)
        .eq('faculty_id', user.id)
        .eq('is_active', true);

      if (error) throw error;
      setCourses(facultyCourses?.map(fc => fc.courses) || []);
    } catch (error) {
      console.error('Error fetching courses:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch courses',
        variant: 'destructive',
      });
    }
  };

  const fetchStudentsAndGrades = async () => {
    if (!selectedCourse) return;

    setLoading(true);
    try {
      // Get students enrolled in the course
      const { data: enrolledStudents, error: studentsError } = await supabase
        .from('course_registrations')
        .select(`
          student_id,
          profiles!inner (
            id,
            full_name,
            user_id_custom,
            email,
            branch,
            year
          )
        `)
        .eq('course_id', selectedCourse)
        .eq('status', 'admin_approved');

      if (studentsError) throw studentsError;

      // Get existing grades for these students
      const { data: existingGrades, error: gradesError } = await supabase
        .from('grades')
        .select(`
          *,
          profiles!student_id (
            full_name,
            user_id_custom
          )
        `)
        .eq('course_id', selectedCourse)
        .eq('faculty_id', user.id);

      if (gradesError) throw gradesError;

      setStudents(enrolledStudents || []);
      setGrades(existingGrades || []);
      calculateGradeStats(existingGrades || []);
    } catch (error) {
      console.error('Error fetching students and grades:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch student data',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const calculateGradeStats = (gradeData) => {
    const stats = {
      total: gradeData.length,
      graded: gradeData.filter(g => g.grade).length,
      finalized: gradeData.filter(g => g.is_final).length,
      distribution: {}
    };

    // Calculate grade distribution
    GRADE_OPTIONS.forEach(grade => {
      stats.distribution[grade] = gradeData.filter(g => g.grade === grade).length;
    });

    setGradeStats(stats);
  };

  const handleGradeSubmit = async (studentId: string, gradeValue: string, remarks = '') => {
    if (!selectedCourse || !gradeValue) return;

    try {
      const { error } = await supabase
        .from('grades')
        .upsert({
          student_id: studentId,
          course_id: selectedCourse,
          faculty_id: user.id,
          grade: gradeValue as any,
          component_type: 'overall',
          remarks: remarks,
          semester: new Date().getFullYear(),
          grade_numeric: 0 // Will be auto-calculated by trigger
        }, {
          onConflict: 'student_id,course_id,faculty_id,component_type'
        });

      if (error) throw error;

      toast({
        title: 'Success',
        description: 'Grade submitted successfully',
      });

      // Refresh grades
      fetchStudentsAndGrades();
    } catch (error) {
      console.error('Error submitting grade:', error);
      toast({
        title: 'Error',
        description: 'Failed to submit grade',
        variant: 'destructive',
      });
    }
  };

  const handleBulkUpload = async () => {
    if (bulkUploadData.length === 0) return;

    setLoading(true);
    try {
      const gradesToInsert = bulkUploadData.map(row => ({
        student_id: row.student_id,
        course_id: selectedCourse,
        faculty_id: user.id,
        grade: row.grade as any,
        component_type: 'overall',
        semester: new Date().getFullYear(),
        grade_numeric: 0 // Will be auto-calculated by trigger
      }));

      const { error } = await supabase
        .from('grades')
        .upsert(gradesToInsert, {
          onConflict: 'student_id,course_id,faculty_id,component_type'
        });

      if (error) throw error;

      toast({
        title: 'Success',
        description: `${gradesToInsert.length} grades uploaded successfully`,
      });

      setBulkUploadData([]);
      setShowBulkUpload(false);
      fetchStudentsAndGrades();
    } catch (error) {
      console.error('Error uploading grades:', error);
      toast({
        title: 'Error',
        description: 'Failed to upload grades',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const workbook = XLSX.read(e.target?.result, { type: 'binary' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const data = XLSX.utils.sheet_to_json(worksheet) as any[];

        // Validate and process data
        const processedData = data.filter((row: any) => 
          row.student_id && row.grade && GRADE_OPTIONS.includes(row.grade as any)
        ).map((row: any) => ({
          student_id: row.student_id,
          grade: row.grade
        })) as BulkUploadRow[];

        setBulkUploadData(processedData);
        setShowBulkUpload(true);
      } catch (error) {
        toast({
          title: 'Error',
          description: 'Failed to process Excel file',
          variant: 'destructive',
        });
      }
    };
    reader.readAsBinaryString(file);
  };

  const downloadTemplate = () => {
    const templateData = students.map(student => ({
      student_id: student.profiles.id,
      student_name: student.profiles.full_name,
      user_id_custom: student.profiles.user_id_custom,
      grade: ''
    }));

    const worksheet = XLSX.utils.json_to_sheet(templateData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Grades');
    XLSX.writeFile(workbook, 'grade_template.xlsx');
  };

  const finalizeGrades = async () => {
    try {
      const { error } = await supabase
        .from('grades')
        .update({ is_final: true })
        .eq('course_id', selectedCourse)
        .eq('faculty_id', user.id);

      if (error) throw error;

      toast({
        title: 'Success',
        description: 'All grades have been finalized',
      });

      fetchStudentsAndGrades();
    } catch (error) {
      console.error('Error finalizing grades:', error);
      toast({
        title: 'Error',
        description: 'Failed to finalize grades',
        variant: 'destructive',
      });
    }
  };

  const getStudentGrade = (studentId) => {
    return grades.find(g => g.student_id === studentId);
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Grade Management</h1>
          <p className="text-muted-foreground">
            Manage student grades with manual entry and bulk upload options
          </p>
        </div>

        {/* Course Selection */}
        <Card>
          <CardHeader>
            <CardTitle>Select Course</CardTitle>
            <CardDescription>Choose a course to manage grades</CardDescription>
          </CardHeader>
          <CardContent>
            <Select value={selectedCourse} onValueChange={setSelectedCourse}>
              <SelectTrigger>
                <SelectValue placeholder="Select a course" />
              </SelectTrigger>
              <SelectContent>
                {courses.map((course) => (
                  <SelectItem key={course.id} value={course.id}>
                    {course.course_code} - {course.course_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardContent>
        </Card>

        {selectedCourse && (
          <>
            {/* Grade Statistics */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Students</CardTitle>
                  <Users className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{students.length}</div>
                  <p className="text-xs text-muted-foreground">Enrolled students</p>
                </CardContent>
              </Card>
              
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Graded</CardTitle>
                  <CheckCircle className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{gradeStats.graded || 0}</div>
                  <Progress value={(gradeStats.graded / students.length) * 100} className="mt-2" />
                </CardContent>
              </Card>
              
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Finalized</CardTitle>
                  <Award className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{gradeStats.finalized || 0}</div>
                  <p className="text-xs text-muted-foreground">Final grades</p>
                </CardContent>
              </Card>
              
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Progress</CardTitle>
                  <BarChart3 className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">
                    {Math.round((gradeStats.graded / students.length) * 100) || 0}%
                  </div>
                  <p className="text-xs text-muted-foreground">Completion rate</p>
                </CardContent>
              </Card>
            </div>

            {/* Grade Management Tabs */}
            <Tabs defaultValue="manual" className="space-y-6">
              <div className="flex justify-between items-center">
                <TabsList>
                  <TabsTrigger value="manual">Manual Entry</TabsTrigger>
                  <TabsTrigger value="bulk">Bulk Upload</TabsTrigger>
                  <TabsTrigger value="analytics">Analytics</TabsTrigger>
                </TabsList>
                
                <div className="flex gap-2">
                  <Button onClick={downloadTemplate} variant="outline">
                    <Download className="h-4 w-4 mr-2" />
                    Download Template
                  </Button>
                  <Button onClick={finalizeGrades} variant="default">
                    <Award className="h-4 w-4 mr-2" />
                    Finalize All Grades
                  </Button>
                </div>
              </div>

              <TabsContent value="manual">
                <Card>
                  <CardHeader>
                    <CardTitle>Student Grades</CardTitle>
                    <CardDescription>Enter grades manually for each student</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Student ID</TableHead>
                          <TableHead>Student Name</TableHead>
                          <TableHead>Branch/Year</TableHead>
                          <TableHead>Current Grade</TableHead>
                          <TableHead>Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {students.map((student) => {
                          const currentGrade = getStudentGrade(student.profiles.id);
                          return (
                            <TableRow key={student.profiles.id}>
                              <TableCell className="font-medium">
                                {student.profiles.user_id_custom}
                              </TableCell>
                              <TableCell>{student.profiles.full_name}</TableCell>
                              <TableCell>
                                {student.profiles.branch} - Year {student.profiles.year}
                              </TableCell>
                              <TableCell>
                                {currentGrade ? (
                                  <div className="flex items-center gap-2">
                                    <Badge variant={currentGrade.is_final ? "default" : "secondary"}>
                                      {currentGrade.grade}
                                    </Badge>
                                    {currentGrade.is_final && (
                                      <CheckCircle className="h-4 w-4 text-green-500" />
                                    )}
                                  </div>
                                ) : (
                                  <Badge variant="outline">Not Graded</Badge>
                                )}
                              </TableCell>
                              <TableCell>
                                <GradeEntryDialog
                                  student={student.profiles}
                                  currentGrade={currentGrade}
                                  onSubmit={(grade, remarks) => 
                                    handleGradeSubmit(student.profiles.id, grade, remarks)
                                  }
                                />
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="bulk">
                <Card>
                  <CardHeader>
                    <CardTitle>Bulk Grade Upload</CardTitle>
                    <CardDescription>Upload grades using Excel file</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
                      <Upload className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                      <p className="text-lg font-medium">Upload Excel File</p>
                      <p className="text-sm text-muted-foreground mb-4">
                        File should contain student_id and grade columns
                      </p>
                      <Input
                        type="file"
                        accept=".xlsx,.xls"
                        onChange={handleFileUpload}
                        className="max-w-sm mx-auto"
                      />
                    </div>

                    {bulkUploadData.length > 0 && (
                      <div className="space-y-4">
                        <h3 className="text-lg font-medium">Preview Upload Data</h3>
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Student ID</TableHead>
                              <TableHead>Grade</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {bulkUploadData.slice(0, 5).map((row, index) => (
                              <TableRow key={index}>
                                <TableCell>{row.student_id}</TableCell>
                                <TableCell>
                                  <Badge>{row.grade}</Badge>
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                        {bulkUploadData.length > 5 && (
                          <p className="text-sm text-muted-foreground">
                            ... and {bulkUploadData.length - 5} more rows
                          </p>
                        )}
                        <Button onClick={handleBulkUpload} disabled={loading}>
                          {loading ? 'Uploading...' : `Upload ${bulkUploadData.length} Grades`}
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="analytics">
                <Card>
                  <CardHeader>
                    <CardTitle>Grade Distribution</CardTitle>
                    <CardDescription>Analysis of grade distribution</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
                      {GRADE_OPTIONS.map(grade => (
                        <div key={grade} className="text-center p-4 border rounded-lg">
                          <div className="text-2xl font-bold text-primary">
                            {gradeStats.distribution?.[grade] || 0}
                          </div>
                          <div className="text-sm font-medium">{grade}</div>
                          <div className="text-xs text-muted-foreground">
                            {Math.round(((gradeStats.distribution?.[grade] || 0) / gradeStats.total) * 100) || 0}%
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </>
        )}
      </div>
    </AppLayout>
  );
};

const GradeEntryDialog = ({ student, currentGrade, onSubmit }) => {
  const [grade, setGrade] = useState(currentGrade?.grade || '');
  const [remarks, setRemarks] = useState(currentGrade?.remarks || '');
  const [open, setOpen] = useState(false);

  const handleSubmit = () => {
    if (!grade) return;
    onSubmit(grade, remarks);
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          {currentGrade ? <Edit2 className="h-4 w-4" /> : 'Add Grade'}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {currentGrade ? 'Edit Grade' : 'Add Grade'} - {student.full_name}
          </DialogTitle>
          <DialogDescription>
            Student ID: {student.user_id_custom}
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-4">
          <div>
            <Label htmlFor="grade">Grade</Label>
            <Select value={grade} onValueChange={setGrade}>
              <SelectTrigger>
                <SelectValue placeholder="Select grade" />
              </SelectTrigger>
              <SelectContent>
                {GRADE_OPTIONS.map((option) => (
                  <SelectItem key={option} value={option}>
                    {option}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          
          <div>
            <Label htmlFor="remarks">Remarks (Optional)</Label>
            <Textarea
              id="remarks"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Additional comments..."
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={!grade}>
            {currentGrade ? 'Update Grade' : 'Add Grade'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default GradeManagement;